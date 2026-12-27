import {Game,objective} from './game/sim.js'
import {worldReadout} from './ui/model/battle.js'
import {rememberLine} from './ui/model/tutorial.js'
import {Sortie} from './deploy.js'
import {POSTS} from './game/academy.js'
import {ORES,CORE,HOME,TYPES,X,Z,TICK,clamp,idOf} from './game/data.js'
import {World} from './view/world.js'
import {Outpost} from './view/outpost.js'
import {PipeCamera} from './view/pipe-camera.js'
import {HUD} from './hud.js'
import {byId} from './ui/view/dom.js'
import {Sound} from './audio.js'
import {gesturePath,processor} from './game/pipes.js'
import {catalog} from './config/catalog.js'
import {handleEvents} from './ui/controller/events.js'
import {Session} from './ui/model/session.js'
import {executeCommand} from './ui/controller/commands.js'
import {bindInputs} from './ui/controller/input.js'

export class Application {
  // Public read access for the game host. All mutations go through the model.
  get game(){return this.model.game}
  get prefs(){return this.model.prefs}
  get inMenu(){return this.model.inMenu}
  get training(){return this.model.training}
  get paused(){return this.model.paused}
  get modal(){return this.model.modal}
  get tool(){return this.model.tool}
  get underground(){return this.model.underground}
  get selected(){return this.model.selected}
  get pipeAnchor(){return this.model.pipeAnchor}

  constructor(){
    let store
    try{store=window.localStorage}catch{/* A privacy policy can disable storage entirely. */}
    this.model=new Session(store,window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    this.sortie=null
    this.canvas=byId('world')
    this.world=new World(this.canvas,this.model.game,this.model.prefs)
    this.pipeCamera=new PipeCamera(this.world)
    this.sound=new Sound(this.model.prefs)
    this.keys=new Set()
    this.pointers=new Map()
    this.cameraDrag=false
    this.acc=0
    this.last=performance.now()
    this.lastSave=this.last
    this.hud=new HUD(this.model,this.world)
    bindInputs(this)
    this.hud.update(true)
    if(this.model.invalidSave)this.hud.notice('saveCorrupt')
    if(this.model.invalidCourse)this.hud.notice('courseCorrupt',{stage:catalog.stages.academy.name})
    if(!this.model.storage)this.hud.notice('saveDisabled')
    this.frame(this.last)
  }

  save(){
    const saved=this.model.save()
    if(saved)this.lastSave=performance.now()
    else if(saved===false)this.hud.notice('saveFailed')
  }
  command(id){return executeCommand(this,id)}
  replace(game,{menu=false,resume=false}={}){
    this.cancel()
    this.pipeCamera.reset()
    this.model.enter(game,menu,resume)
    rememberLine(game)
    this.acc=0
    this.last=performance.now()
    this.model.lastMotion=this.last
    this.cameraAdjusted=false
    this.world.reset(game)
    this.hud.resetView()
    if(!menu&&game.teaching)this.world.passView(this.hud.scale)
    else this.world.center()
    this.dialog(!menu&&game.ended?'result':null)
    this.save()
  }
  restoreDock(){
    if(!this.model.coursePrefs)return
    Object.assign(this.model.prefs,this.model.coursePrefs)
    this.model.coursePrefs=null
  }
  openMenu(levels=false){
    this.save()
    if(this.model.training){
      this.model.prefs.folded=this.model.training.folded
      this.model.prefs.dockHidden=this.model.training.dockHidden
      this.model.training=null
    }
    this.restoreDock()
    this.model.showLevels(levels)
    this.replace(this.model.vista,{menu:true})
  }
  sortieFor(mode,fresh=false){
    if(this.sortie||!this.model.progress.allowed(mode))return
    const active=!fresh&&this.model.resumeSlot(mode)
    if(active&&active.ended)return this.replace(active,{resume:true})
    this.keys.clear()
    this.hud.dismissTip()
    this.sortie=new Sortie(this,mode,active||null)
  }
  playCampaign(fresh=false,mode='campaign',kit){
    if(!this.model.progress.allowed(mode))return
    this.save()
    this.restoreDock()
    const slot=!fresh&&this.model.saves[mode]
    const campaign=slot||new Game(1+Math.floor(Math.random()*1e7),mode,kit)
    this.replace(campaign,{resume:!!slot})
  }
  playAcademy(restart=false,mode='academy',kit){
    if(!this.model.progress.allowed(mode))return
    this.save()
    this.model.coursePrefs??={folded:this.model.prefs.folded,dockHidden:this.model.prefs.dockHidden,paths:this.model.prefs.paths}
    this.model.prefs.folded=false
    this.model.prefs.dockHidden=false
    this.model.prefs.paths=true
    const slot=!restart&&this.model.resumeSlot(mode)
    this.replace(slot||(mode==='range'?Game.range(kit):Game.academy(kit)),{resume:!!slot})
  }
  startPractice(){
    if(!this.model.progress.allowed('campaign')||this.model.game.teaching)return
    const w=this.world
    if(!this.model.training){
      this.save()
      this.model.training={game:this.model.game,menu:this.model.inMenu,paused:this.model.paused,speed:this.model.speed,folded:this.model.prefs.folded,
        dockHidden:this.model.prefs.dockHidden,zoom:w.zoom,yaw:w.yaw,pitch:w.pitch,x:w.focusX,z:w.focusZ,kills:__DRILL__.kills}
    }
    this.model.prefs.folded=false
    const drill=Game.from(__DRILL__)
    // The exercise snapshot includes a simulated campaign. Only enemies
    // encountered by the player should be counted as seen.
    drill.sightings={}
    this.replace(drill)
    w.overview(this.hud.scale)
    this.activateWave()
    this.hud.update(true)
  }
  endPractice(){
    const s=this.model.training
    if(!s)return
    this.model.training=null
    this.model.prefs.folded=s.folded
    this.model.prefs.dockHidden=s.dockHidden
    this.replace(s.game,{menu:s.menu})
    if(s.menu)return
    this.model.paused=s.paused
    this.model.speed=s.speed
    const w=this.world
    w.zoom=s.zoom;w.yaw=s.yaw;w.pitch=s.pitch
    w.panTo(s.x,s.z)
    this.hud.update(true)
  }
  cancel(){
    if(this.model.underground)this.exitDeck()
    if(this.model.drag?.wallPath)this.model.drag=null
    this.model.selected=null
    this.model.panel=null
    this.model.tool=null
    this.model.preview=null
    this.canvas.classList.remove('building')
  }
  enterDeck(anchor=null){
    if(this.model.game.teaching&&objective(this.model.game).tool!=='pipe')return
    this.model.watch=false
    this.cancel()
    this.model.underground=true
    this.pipeCamera.enter()
    this.model.pipeAnchor=anchor
    this.model.erasing=false
    this.model.vertical=false
    this.model.drag=null
    this.model.pointer=null
    this.model.hover=null
    this.canvas.classList.add('building')
    this.hud.dismissTip()
    this.hud.update(true)
  }
  exitDeck(){
    this.model.underground=false
    this.pipeCamera.exit()
    this.model.drag=null
    this.model.pipeAnchor=null
    this.model.pointer=null
    this.model.hover=null
    this.model.preview=null
    this.canvas.classList.remove('building')
  }
  cancelPipe(){
    this.model.drag=null
    if(this.model.pipeAnchor===null)this.exitDeck()
    else this.model.pipeAnchor=null
    this.refreshHover(true)
  }
  editPipe(a,b){
    const g=this.model.game
    if(a==null||b==null||!g.seen[a]||!g.seen[b])return this.warn('请在已探索区域选择管线端点')
    if(g.teaching){
      const goal=objective(g)
      if(goal.tool!=='pipe')return
      if(a===b&&a!==goal.from&&a!==goal.to&&!(goal.to===HOME&&CORE.includes(a)))return this.warn('请先点选高亮的接口')
    }
    if(a===b){
      this.model.pipeAnchor=this.model.pipeAnchor===a?null:a
      return
    }
    const result=g.layPipe(gesturePath(g,a,b,this.model.vertical,this.model.erasing),this.model.erasing)
    if(result.error)return this.warn(result.error)
    const count=result.changes.length
    if(!count){
      this.model.pipeAnchor=null
      return this.hud.notice(this.model.erasing?'emptyRoute':'existingRoute')
    }
    const station=g.buildings.get(b)
    const unserved=[g.buildings.get(a),station].find(b=>b?.type==='mine'&&!b.routes.length)
    // Continue a mine → processor → reactor gesture at the input port.
    this.model.pipeAnchor=!this.model.erasing&&station?.fed&&!station.route.length?b:null
    if(!this.model.erasing&&unserved&&(CORE.includes(a)||CORE.includes(b)))this.hud.notice('rawRoute',{plant:TYPES[processor[unserved.output]].name})
    else if(!g.teaching||this.model.erasing){
      if(this.model.pipeAnchor!=null)this.hud.notice('feedRoute')
      else this.hud.notice(this.model.erasing?'pipeRemoved':'pipeBuilt',{length:count,amount:Number(Math.abs(result.price).toFixed(2))})
    }
    this.save()
    this.handleEvents()
  }
  setTool(t) {
    if(this.model.game.guidePending)return
    if(t==='pipe')return this.command('pipeLayer')
    if(t==='sell'&&!this.model.game.canDismantle)return
    if(TYPES[t]&&!this.model.game.equipped(t))return this.warn('本次作战未携带'+TYPES[t].name)
    if(this.model.game.teaching&&t!=='sell'&&t!==objective(this.model.game).tool){
      this.warn('请按指引操作　·　'+objective(this.model.game).title)
      return
    }
    this.model.watch=false
    const prev=this.model.tool
    this.cancel()
    if(prev!==t){
      if(t==='pulse') {
        const message=this.model.game.strikeIssue()
        if(message)return this.warn(message)
      }
      this.model.tool=t
      this.canvas.classList.add('building')
    }
    this.refreshHover(true)
    this.hud.update(true)
  }
  select(i) {
    this.cancel()
    this.model.selected=i
    this.hud.update(true)
  }
  dialog(name,page=0){
    this.keys.clear()
    this.cameraDrag=false
    this.pinch=null
    this.model.drag=null
    this.model.pointer=null
    this.model.hover=null
    this.model.preview=null
    this.pointers.clear()
    this.model.setDialog(name,page)
    this.canvas.classList.remove('drag')
    this.hud.dialog()
    this.hud.update(true)
  }
  toggleWatch(){
    this.cancel()
    this.model.watch=!this.model.watch
    this.model.lastMotion=performance.now()
    this.hud.dismissTip()
    this.refreshHover(true)
    this.hud.update(true)
  }
  closeDialog(){
    if(this.model.modal==='result')return
    if(this.model.modal==='new'&&!this.model.inMenu)return this.dialog(this.model.game.ended?'result':'settings')
    this.dialog(null)
  }
  warn(msg) {
    this.hud.notify(msg,'warn')
    this.sound.notice(true)
  }
  activateWave(){
    if(this.model.paused)return this.warn('请先继续游戏')
    if(this.model.game.teaching)return
    if(!this.model.game.startWave())return
    this.model.paused=false
    this.acc=0
    if(!this.model.underground)this.cancel()
    this.save()
  }
  handleEvents(){handleEvents(this)}
  placed(i,type,keep=false,silent=false) {
    const msg=this.model.game.build(i,type)
    if(msg){if(!silent)this.warn(msg);return false}
    if((!keep||this.model.game.teaching)&&type!=='wall')this.cancel()
    if(this.model.game.teaching){
      this.toastPreview()
      return true
    }
    if(type==='beacon')this.hud.notice('beacon')
    if(type==='depot')this.select(i)
    this.toastPreview()
    return true
  }
  toastPreview(){
    this.refreshHover(true)
    this.handleEvents()
    this.hud.update(true)
  }
  action(fn,close=false){
    const m=fn()
    if(m){this.warn(m);return false}
    if(close)this.cancel()
    this.toastPreview()
    this.save()
    return true
  }
  selectTile(i,keep=false) {
    const g=this.model.game,t=this.model.tool
    if(i==null){this.cancel();return}
    if(t==='pulse')return this.model.paused?this.warn('恢复战斗后可发射'):this.action(()=>g.strike(i),true)
    if(t==='sell')return this.action(()=>g.sell(i))
    if(t){
      if(this.placed(i,t,keep))this.save()
      return
    }
    if(!g.seen[i]) {
      this.cancel()
      this.hud.notice('fog')
      return
    }
    if(g.teaching&&!(i===POSTS.gun&&['estimate','upgrade','elite'].includes(g.lesson))){
      if(this.model.selected!=null)this.cancel()
      return
    }
    if(g.collect(i)){this.cancel();this.toastPreview();this.save();return}
    if(CORE.includes(i))i=HOME
    if(i===this.model.selected)this.cancel()
    else this.select((g.buildings.has(i)||g.terrain[i]||i===HOME)?i:null)
  }
  pick(x,y){
    const w=this.world,g=this.model.game
    // The highlighted object can project over a different tile at low
    // elevation. Resolve taps inside its visible cutout before ray casting.
    const focus=this.hud.mapFocus
    if(g.teaching&&focus&&!this.model.watch&&Math.abs(x-focus.x)<=focus.halfWidth&&Math.abs(y-focus.y)<=focus.halfHeight)
      return focus.target
    const tile=w.tileAt(x,y)
    if(this.model.underground)return w.pipeAt(x,y,g)
    if(this.model.tool&&this.model.tool!=='mine'&&this.model.tool!=='sell')return tile
    if(this.model.tool==='mine'&&ORES[g.terrain[tile]]&&g.seen[tile]&&!g.buildings.has(tile))return tile
    if(this.model.drag?.line&&this.model.tool==='sell'&&g.buildings.get(tile)?.type==='wall')return tile
    return w.surfaceAt(x,y)??tile
  }
  refreshHover(force=false) {
    const p=this.model.pointer,g=this.model.game,t=this.model.tool
    const i=p&&!this.model.modal&&!this.model.watch&&!this.cameraDrag?this.pick(p.x,p.y):null
    if(this.model.underground){
      this.model.hover=i
      const from=this.model.pipeAnchor??this.model.drag?.pipeStart
      this.model.preview=from!=null&&i!=null&&i!==from?g.previewPipe(gesturePath(g,from,i,this.model.vertical,this.model.erasing),this.model.erasing):null
      return
    }
    const path=this.model.drag?.wallPath
    const affordable=path?Math.floor(g.stock.metal/TYPES.wall.cost):TYPES[t]?.cost<=g.stock.metal
    if(!force&&i===this.model.hover&&this.previewRev===g.revision&&
      this.previewAffordable===affordable&&this.previewLength===path?.length&&
      (!t||g.phase!=='combat'||performance.now()-this.lastPreview<130))return
    this.previewRev=g.revision
    this.previewLength=path?.length
    this.previewAffordable=affordable
    this.lastPreview=performance.now()
    this.model.hover=i
    this.model.preview=null
    if(!t||i===null&&!path)return
    if(t==='sell') this.model.preview=g.buildings.has(i)?{}:{error:'请选择可拆除的建筑'}
    else if(t==='pulse')this.model.preview=g.seen[i]?{}:{error:'目标位于战争迷雾中'}
    else {
      const check=path?g.wallPlan(path):g.preview(i,t)
      if(check.field){
        check.routes=g.routes(check.field)
        if(check.detour==null)check.detour=g.detour(check.field)
      }
      this.model.preview=check
    }
  }
  drawWall(from,to) {
    if(from==null||to==null||from===to)return
    const dx=X(to)-X(from),dz=Z(to)-Z(from)
    const steps=Math.abs(dx)+Math.abs(dz)
    let x=X(from),z=Z(from)
    for(let k=1;k<=steps;k++){
      const q=Math.round(k*Math.abs(dx)/steps)
      if(Math.abs(x-X(from))<q)x+=Math.sign(dx)
      else z+=Math.sign(dz)
      const i=idOf(x,z)
      if(this.model.tool==='sell'){
        if(this.model.game.buildings.get(i)?.type==='wall')this.model.game.sell(i)
      }else if(this.model.drag?.wallPath&&!this.model.drag.wallPath.includes(i))this.model.drag.wallPath.push(i)
    }
  }

  pointerDown(e){
    if(this.model.inMenu||this.model.modal||this.model.game.ended)return
    this.model.lastMotion=performance.now()
    e.preventDefault()
    this.canvas.setPointerCapture(e.pointerId)
    this.hud.dismissTip()
    const p=this.model.pointer={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
    this.pointers.set(e.pointerId,p)
    if(this.pointers.size>=2){
      const [a,b]=[...this.pointers.values()]
      this.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2}
      this.model.drag=null
      this.model.hover=null
      return
    }
    this.refreshHover(true)
    const i=this.model.hover
    // A primary click selects; a primary drag pans except for tools with a
    // drawing gesture. Shift pans through those tools. Middle drag orbits.
    const alt=e.button===0&&e.altKey
    const pan=e.button===0&&e.shiftKey&&(this.model.underground||this.model.tool==='wall'||this.model.tool==='sell')
    const primary=e.button===0&&!alt&&!pan
    const wall=primary&&this.model.tool==='wall'
    const removal=primary&&this.model.tool==='sell'&&this.model.game.buildings.get(i)?.type==='wall'
    const orbit=alt||e.button===1
    this.model.drag={id:e.pointerId,button:e.button,x:p.x,y:p.y,px:p.x,py:p.y,i,moved:false,line:wall||removal,orbit,primary}
    if(primary&&this.hud.cue?.advance)this.model.drag.guideText=this.hud.cue.text
    if(this.model.underground&&primary)this.model.drag.pipeStart=this.model.pipeAnchor??i
    else if(wall){
      this.model.drag.wallPath=i==null?[]:[i]
      this.refreshHover(true)
    }else if(removal&&i!=null)this.model.game.sell(i)
  }
  pointerMove(e){
    if(this.model.modal)return
    this.model.lastMotion=performance.now()
    const p={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
    if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,p)
    if(this.pinch&&this.pointers.size>=2) {
      this.cameraAdjusted=true
      this.pipeCamera.interact('pan')
      const [a,b]=[...this.pointers.values()]
      const d=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x=(a.x+b.x)/2,y=(a.y+b.y)/2
      this.world.pan(this.pinch.x-x,this.pinch.y-y)
      this.world.zoomBy(d/Math.max(1,this.pinch.d),x,y)
      this.pinch={d,x,y}
      return
    }
    this.model.pointer=p
    const d=this.model.drag
    if(d&&d.id===e.pointerId){
      if(Math.hypot(d.x-p.x,d.y-p.y)>(p.touch?9:4))d.moved=true
      if(d.moved){
        if(d.pipeStart!=null){
          this.refreshHover(true)
        }else if(d.line) {
          const i=this.pick(p.x,p.y)
          this.drawWall(d.i,i)
          d.i=i
        }else if(d.button!==2){
          this.cameraAdjusted=true
          this.cameraDrag=true
          this.canvas.classList.add('drag')
          this.pipeCamera.interact(d.orbit&&d.py!==p.y?'tilt':'pan')
          if(d.orbit)this.world.orbit((d.px-p.x)*.007,(p.y-d.py)*.0046)
          else this.world.pan(d.px-p.x,d.py-p.y)
        }
        d.px=p.x;d.py=p.y
      }
    }
    this.refreshHover()
  }
  pointerUp(e,aborted=false) {
    const d=this.model.drag
    this.pointers.delete(e.pointerId)
    if(this.pointers.size<2)this.pinch=null
    this.cameraDrag=false
    this.canvas.classList.remove('drag')
    if(!d||d.id!==e.pointerId)return
    this.model.drag=null
    if(this.model.underground){
      if(!aborted&&!this.model.modal){
        if(d.button===2&&!d.moved)this.cancelPipe()
        else if(d.pipeStart!=null)this.editPipe(d.pipeStart,d.moved?this.pick(e.clientX,e.clientY):d.i)
      }
    }else if(d.wallPath){
      if(!aborted&&!this.model.modal&&this.model.tool==='wall'){
        const plan=this.model.game.layWalls(d.wallPath)
        if(!plan.filled.length&&plan.reason)this.warn(plan.reason)
        else if(!this.model.game.teaching){
          if(plan.skipped.length)this.hud.notice('skipped',{count:plan.skipped.length,reason:plan.reason})
          else if(plan.detour)this.hud.notice('detour',{steps:plan.detour})
        }
        this.handleEvents()
        this.save()
      }
    }else if(d.line)this.save()
    else if(!aborted&&!d.moved&&!this.model.modal){
      if(this.model.watch)this.model.lastMotion=performance.now()
      else if(d.button===2)this.cancel()
      else if(d.primary&&this.hud.cue?.advance){
        // A line appearing between pointer-down and release is still unread.
        if(d.guideText===this.hud.cue.text)this.command('guideAdvance')
      }
      else if(d.primary)this.selectTile(d.i,e.shiftKey)
    }
    if(e.pointerType==='touch'||e.clientX<0||e.clientY<0)this.model.pointer=null
    this.refreshHover(true)
    this.hud.update(true)
  }

  togglePref(key,value) {
    const s=this.model.prefs
    s[key]=value??!s[key]
    if(key==='quality'||key==='reduced')this.world.updateQuality(s)
    if(key==='sound'&&s.sound)this.sound.unlock()
    this.sound.apply()
    this.model.savePrefs()
    this.hud.update(true)
  }
  moveCamera(dt){
    if(!this.keys.size||this.model.modal)return
    this.cameraAdjusted=true
    this.pipeCamera.interact('pan')
    const held=(a,b)=>Number(this.keys.has(a)||this.keys.has(b))
    const pan=dt*674
    this.world.yaw+=(held('KeyE')-held('KeyQ'))*dt*1.81
    this.world.pan((held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'))*pan,(held('KeyS','ArrowDown')-held('KeyW','ArrowUp'))*pan)
  }
  frame(now) {
    const dt=clamp((now-this.last)*.001,0,.32)
    this.last=now
    if(this.sortie){
      if(!document.hidden&&!this.contextLost)this.sortie.frame(dt)
    }else if(!document.hidden&&!this.contextLost&&this.model.inMenu){
      const interval=this.model.inLevels||this.model.modal||this.model.prefs.reduced?150:this.world.software?65:30
      if(!this.menuFrame||now-this.menuFrame>=interval){
        const delta=Math.min(.08,(now-(this.menuFrame||now))/1000)
        this.menuFrame=now
        this.sound.update(false,!!this.model.modal)
        this.outpost??=new Outpost(this.world)
        this.outpost.draw(this.model.prefs.reduced?0:delta)
      }
    }else if(!document.hidden&&!this.contextLost){
      const g=this.model.game
      const frozen=!!this.model.modal||this.model.paused
      if(!this.model.modal&&(!this.model.drag||this.cameraDrag))this.pipeCamera.update(dt)
      this.moveCamera(dt)
      if(!frozen){
        this.acc+=dt*this.model.speed
        while(this.acc+1e-8>=TICK){g.step(TICK);this.acc-=TICK}
        if(now-this.lastSave>5800)this.save()
      }
      this.handleEvents()
      this.sound.update(g.phase==='combat',frozen)
      this.refreshHover()
      this.world.render(g,frozen?0:dt*Math.sqrt(this.model.speed),worldReadout(this.model,dt))
      this.hud.update()
    }
    if(this.model.modal&&!document.hidden)this.hud.animateDialog(now)
    requestAnimationFrame(t=>this.frame(t))
  }
}
