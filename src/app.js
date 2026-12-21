import {Game,objective} from './game/sim.js'
import {ORDER,STOCK,ORES,CORE,HOME,R,TYPES,X,Z,TICK,clamp,inside,idOf} from './game/data.js'
import {World} from './view/world.js'
import {PipeCamera} from './view/pipe-camera.js'
import {HUD,byId} from './hud.js'
import {Sound} from './audio.js'
import {moveOnMap} from './radar.js'
import {gesturePath,processor} from './game/pipes.js'

import {SKILLS,choicesFor} from './game/skills.js'

const KEY='ashen-orbit:campaign-v5'
const OPTIONS='ashen-orbit:preferences'
const read=(name)=>{try{return JSON.parse(localStorage.getItem(name))}catch{return null}}
const defaultPrefs=()=>({
  quality:'auto',labels:true,paths:true,grid:true,sound:true,music:25,sfx:56,folded:false,dockHidden:false,
  reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches
})

export class Application {
  constructor(){
    this.storage=true
    this.prefs={...defaultPrefs(),...read(OPTIONS)}
    this.savePrefs()
    const save=read(KEY)??read('ashen-orbit:campaign-v4')??read('ashen-orbit:campaign-v3')
    this.game=new Game()
    if(save){
      try{this.game=Game.from(save)}catch{this.invalidSave=true}
    }
    if(this.game.teaching&&(!save||save.version<7))this.prefs.folded=false
    this.canvas=byId('world')
    this.world=new World(this.canvas,this.game,this.prefs)
    this.pipeCamera=new PipeCamera(this.world)
    this.sound=new Sound(this.prefs)
    this.speed=1
    this.paused=!!save&&this.game.phase==='combat'
    this.modal=null
    this.training=null
    this.selected=null
    this.panel=null
    this.tool=null
    this.pointer=null
    this.preview=null
    this.hover=null
    this.keys=new Set()
    this.pointers=new Map()
    this.drag=null
    this.cameraDrag=false
    this.watch=false
    this.lastMotion=0
    this.acc=0
    this.last=performance.now()
    this.lastSave=this.last
    this.hud=new HUD(this)
    this.underground=false
    this.pipeAnchor=null
    this.events()
    if(this.game.ended)this.dialog('result')
    if(this.invalidSave)this.hud.notify('旧存档无法读取，已新建远征。','warn',4600)
    else if(save?.version===3&&this.game.phase!=='tutorial')this.hud.notify('旧存档已升级　·　补发 60 合金，请按 P 接通管线','info',7200)
    if(!this.storage)this.hud.notify('本地存储不可用，本次进度不会保存。','warn',5000)
    this.frame(this.last)
  }

  savePrefs(){
    try{localStorage.setItem(OPTIONS,JSON.stringify(this.training?{...this.prefs,folded:this.training.folded,dockHidden:this.training.dockHidden}:this.prefs))}
    catch{this.storage=false}
  }
  save(){
    if(!this.storage||this.training)return
    try{
      localStorage.setItem(KEY,JSON.stringify(this.game.save()))
      this.lastSave=performance.now()
    }catch{
      this.storage=false
      this.hud.notify('存档写入失败，请检查本地存储。','warn',4000)
    }
  }
  replace(game) {
    this.watch=false
    this.game=game
    this.paused=false
    this.acc=0
    this.speed=1
    this.last=performance.now()
    this.cancel()
    this.dialog(null)
    this.world.reset(game)
    this.pipeCamera.reset()
    this.world.center()
    byId('notifications').replaceChildren()
    this.save()
    this.hud.update(true)
  }
  startPractice(guide=false){
    const w=this.world
    if(!this.training) {
      this.save()
      this.training={game:this.game,paused:this.paused,speed:this.speed,folded:this.prefs.folded,
        dockHidden:this.prefs.dockHidden,zoom:w.zoom,yaw:w.yaw,pitch:w.pitch,x:w.focusX,z:w.focusZ}
    }
    this.training.guide=guide
    this.training.kills=guide?0:__DRILL__.kills
    this.prefs.folded=false
    if(guide){
      this.prefs.dockHidden=false
      this.replace(new Game())
      return
    }
    this.replace(Game.from(__DRILL__))
    w.overview(this.hud.scale)
    this.activateWave()
    this.hud.update(true)
  }
  endPractice(){
    const s=this.training
    if(!s)return
    this.training=null
    this.prefs.folded=s.folded
    this.prefs.dockHidden=s.dockHidden
    this.replace(s.game)
    this.paused=s.paused
    this.speed=s.speed
    const w=this.world
    w.zoom=s.zoom;w.yaw=s.yaw;w.pitch=s.pitch
    w.panTo(s.x,s.z)
    this.hud.update(true)
  }
  cancel(){
    if(this.underground)this.exitDeck()
    if(this.drag?.wallPath)this.drag=null
    this.selected=null
    this.panel=null
    this.tool=null
    this.preview=null
    this.canvas.classList.remove('building')
  }
  enterDeck(anchor=null){
    this.watch=false
    this.cancel()
    this.underground=true
    this.pipeCamera.enter()
    this.pipeAnchor=anchor
    this.erasing=false
    this.vertical=false
    this.drag=null
    this.pointer=null
    this.hover=null
    this.canvas.classList.add('building')
    this.hud.dismissTip()
    this.hud.update(true)
  }
  exitDeck(){
    this.underground=false
    this.pipeCamera.exit()
    this.drag=null
    this.pipeAnchor=null
    this.pointer=null
    this.hover=null
    this.preview=null
    this.canvas.classList.remove('building')
  }
  cancelPipe(){
    this.drag=null
    if(this.pipeAnchor===null)this.exitDeck()
    else this.pipeAnchor=null
    this.refreshHover(true)
  }
  editPipe(a,b){
    const g=this.game
    if(a==null||b==null||!g.seen[a]||!g.seen[b])return this.warn('请在已探索区域选择管线端点')
    if(a===b){
      this.pipeAnchor=this.pipeAnchor===a?null:a
      return
    }
    const before=g.violet
    const result=g.layPipe(gesturePath(g,a,b,this.vertical,this.erasing),this.erasing)
    if(result.error)return this.warn(result.error)
    const count=result.changes.length
    if(!count){
      this.pipeAnchor=null
      return this.hud.notify(this.erasing?'这里没有可拆的管线':'管段已铺设，无需重复施工')
    }
    const station=g.buildings.get(b)
    const unserved=[g.buildings.get(a),station].find(b=>b?.type==='mine'&&!b.routes.length)
    // Continue a mine → processor → reactor gesture at the input port.
    this.pipeAnchor=!this.erasing&&station?.fed&&!station.route.length?b:null
    if(!this.erasing&&unserved&&(CORE.includes(a)||CORE.includes(b)))this.hud.notify('核心只收成品，请把矿机接到'+TYPES[processor[unserved.output]].name,'warn',3000)
    else if(!before&&g.violet)this.hud.notify('紫晶回路接通　·　能量塔伤害提升 25%','success')
    else if(!g.teaching||this.erasing){
      if(this.pipeAnchor!=null)this.hud.notify('原料已接通　·　再点核心铺设回传管','success',2050)
      else this.hud.notify((this.erasing?'拆除 ':'铺设 ')+count+' 段管线　'+(this.erasing?'+':'−')+Math.abs(result.price)+' 合金','success',1450)
    }
    this.save()
    this.handleEvents()
  }
  setTool(t) {
    if(t==='pipe')return this.command('pipeLayer')
    if(t==='sell'&&!this.game.canDismantle)return
    if(this.game.teaching&&t!=='sell'&&t!==objective(this.game).tool){
      this.warn('请按指引操作　·　'+objective(this.game).title)
      return
    }
    this.watch=false
    const prev=this.tool
    this.cancel()
    if(prev!==t){
      if(t==='pulse') {
        const message=this.game.strikeIssue()
        if(message)return this.warn(message)
      }
      this.tool=t
      this.canvas.classList.add('building')
    }
    this.refreshHover(true)
    this.hud.update(true)
  }
  select(i) {
    this.cancel()
    this.selected=i
    this.hud.update(true)
  }
  dialog(name,page=0){
    this.keys.clear()
    this.cameraDrag=false
    this.pinch=null
    this.drag=null
    this.pointer=null
    this.hover=null
    this.preview=null
    this.pointers.clear()
    if(name==='result')this.watch=false
    this.canvas.classList.remove('drag')
    this.hud.dialog(name,page)
    this.hud.update(true)
  }
  toggleWatch(){
    this.cancel()
    this.watch=!this.watch
    this.lastMotion=performance.now()
    this.hud.dismissTip()
    this.refreshHover(true)
    this.hud.update(true)
  }
  closeDialog(){
    if(this.modal==='result')return
    if(this.modal==='new')return this.dialog(this.game.ended?'result':'settings')
    this.dialog(null)
  }
  warn(msg) {
    this.hud.notify(msg,'warn')
    this.sound.notice(true)
  }
  activateWave(){
    if(this.paused)return this.warn('请先继续游戏')
    if(this.game.teaching)return
    if(!this.game.startWave())return
    this.paused=false
    this.acc=0
    if(!this.underground)this.cancel()
    this.save()
  }
  handleEvents() {
    if(!this.game.events.length)return
    const list=this.game.drain()
    this.world.addEffects(list)
    for(const e of list){
      this.sound.play(e)
      switch(e.kind){
        case 'detected':
          this.cancel()
          this.prefs.folded=false
          this.hud.dismissTip()
          this.save()
          this.hud.update(true)
          break
        case 'construction':
          this.hud.notify('开始升级　·　停机 '+e.duration+' 秒','info',1250)
          break
        case 'upgrade':
          if(this.game.lesson==='debrief'){
            this.cancel()
            this.prefs.folded=false
            this.save()
            break
          }
          this.hud.notify((e.i===HOME?'核心基地':TYPES[this.game.buildings.get(e.i)?.type]?.name||'设施')+(e.automatic?' 击杀晋升 Lv.':' 已升至 Lv.')+e.level,'success',1450)
          this.save()
          break
        case 'specialize':
          this.hud.notify('已装配　·　'+SKILLS[e.id].name,'success',1750)
          break
        case 'discover':
          if(this.game.lesson==='found'){
            this.prefs.folded=false
            break
          }
          this.hud.notify('发现'+e.nest.dir+'部虫巢 '+e.nest.code+'　·　第 '+e.nest.start+' 波激活','warn',4100);break
        case 'collect':
          if(this.game.lesson==='matrix'){
            this.prefs.folded=false
            break
          }
          this.hud.notify('矩阵核心 +1　合金 +75　弹药 +30','success',3200);break
        case 'warning':
          this.hud.notify('距第 '+this.game.plan.wave+' 波入侵还有 10 秒','warn',2200)
          break
        case 'start':
          this.save()
          if(this.game.lesson==='battle'){
            this.cancel()
            this.prefs.folded=false
            this.hud.dismissTip()
            this.hud.update(true)
            break
          }
          if(!this.game.guns.length)this.hud.notify('第 '+e.wave+' 波来袭　·　尚未部署防御塔','warn')
          else this.hud.notify('第 '+e.wave+' 波虫群来袭','warn',1700)
          break
        case 'clear':
          if(this.game.lesson==='thanks'){
            this.cancel()
            this.prefs.folded=false
            this.hud.update(true)
          }
          this.hud.notify('第 '+e.wave+' 波'+(e.clean?'完美防守':'已击退')+'　+'+e.reward+' 合金','success',3300)
          this.save()
          if(this.game.ended)this.dialog('result')
          break
        case 'defeat':
          this.save()
          this.dialog('result')
          break
        case 'hitCore':
          if(!this.lastHit||performance.now()-this.lastHit>2300){
            this.hud.notify('核心受到攻击，请增援防线','warn',1800)
            this.lastHit=performance.now()
          }
          break
        case 'repair':this.hud.notify('核心装甲已修复','success');break
      }
    }
  }
  placed(i,type,keep=false,silent=false) {
    const msg=this.game.build(i,type)
    if(msg){if(!silent)this.warn(msg);return false}
    if((!keep||this.game.teaching)&&type!=='wall')this.cancel()
    if(this.game.teaching){
      this.toastPreview()
      return true
    }
    if(type==='beacon')this.hud.notify('视野塔上线　·　已扩展探索范围','success')
    if(type==='mine'&&this.game.wave===0&&this.game.terrain[i]==='iron')this.hud.notify('采矿机就位　·　在附近建造弹药厂','success')
    if(TYPES[type].input)this.hud.notify('按 P 铺管　·　矿机 → '+TYPES[type].name+' → 核心','success',2500)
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
    const g=this.game,t=this.tool
    if(i==null){this.cancel();return}
    if(t==='pulse')return this.paused?this.warn('恢复战斗后可发射'):this.action(()=>g.strike(i),true)
    if(t==='sell')return this.action(()=>g.sell(i))
    if(t){
      if(this.placed(i,t,keep))this.save()
      return
    }
    if(!g.seen[i]) {
      this.cancel()
      this.hud.notify('在亮区边缘放置视野塔来探索此处')
      return
    }
    if(g.lesson==='found'&&i===objective(g).at){this.command('guideAdvance');return}
    if(g.collect(i)){this.cancel();this.toastPreview();this.save();return}
    if(CORE.includes(i))i=HOME
    if(i===this.selected)this.cancel()
    else this.select((g.buildings.has(i)||g.terrain[i]||i===HOME)?i:null)
  }
  pick(x,y){
    const w=this.world,g=this.game
    const tile=w.tileAt(x,y)
    if(this.underground)return w.pipeAt(x,y,g)
    if(this.tool&&this.tool!=='mine'&&this.tool!=='sell')return tile
    if(this.tool==='mine'&&ORES[g.terrain[tile]]&&g.seen[tile]&&!g.buildings.has(tile))return tile
    if(this.drag?.line&&this.tool==='sell'&&g.buildings.get(tile)?.type==='wall')return tile
    return w.surfaceAt(x,y)??tile
  }
  refreshHover(force=false) {
    const p=this.pointer,g=this.game,t=this.tool
    const i=p&&!this.modal&&!this.watch&&!this.cameraDrag?this.pick(p.x,p.y):null
    if(this.underground){
      this.hover=i
      const from=this.pipeAnchor??this.drag?.pipeStart
      this.preview=from!=null&&i!=null&&i!==from?g.previewPipe(gesturePath(g,from,i,this.vertical,this.erasing),this.erasing):null
      return
    }
    const path=this.drag?.wallPath
    const affordable=path?Math.floor(g.stock.metal/TYPES.wall.cost):TYPES[t]?.cost<=g.stock.metal
    if(!force&&i===this.hover&&this.previewRev===g.revision&&
      this.previewAffordable===affordable&&this.previewLength===path?.length&&
      (!t||g.phase!=='combat'||performance.now()-this.lastPreview<130))return
    this.previewRev=g.revision
    this.previewLength=path?.length
    this.previewAffordable=affordable
    this.lastPreview=performance.now()
    this.hover=i
    this.preview=null
    if(!t||i===null&&!path)return
    if(t==='sell') this.preview=g.buildings.has(i)?{}:{error:'请选择可拆除的建筑'}
    else if(t==='pulse')this.preview=g.seen[i]?{}:{error:'目标位于战争迷雾中'}
    else {
      const check=path?g.wallPlan(path):g.preview(i,t)
      if(check.field){
        check.routes=g.routes(check.field)
        if(check.detour==null)check.detour=g.detour(check.field)
      }
      this.preview=check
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
      if(this.tool==='sell'){
        if(this.game.buildings.get(i)?.type==='wall')this.game.sell(i)
      }else if(this.drag?.wallPath&&!this.drag.wallPath.includes(i))this.drag.wallPath.push(i)
    }
  }

  pointerDown(e){
    if(this.modal||this.game.ended)return
    this.lastMotion=performance.now()
    e.preventDefault()
    this.canvas.setPointerCapture(e.pointerId)
    this.hud.dismissTip()
    const p=this.pointer={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
    this.pointers.set(e.pointerId,p)
    if(this.pointers.size>=2){
      const [a,b]=[...this.pointers.values()]
      this.pinch={d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2}
      this.drag=null
      this.hover=null
      return
    }
    this.refreshHover(true)
    const i=this.hover
    const orbit=e.button===1||e.button===0&&e.altKey
    const pan=e.button===0&&e.shiftKey&&(this.underground||this.tool==='wall'||this.tool==='sell')
    const primary=e.button===0&&!orbit&&!pan
    const wall=primary&&this.tool==='wall'
    const removal=primary&&this.tool==='sell'&&this.game.buildings.get(i)?.type==='wall'
    this.drag={id:e.pointerId,button:e.button,x:p.x,y:p.y,px:p.x,py:p.y,i,moved:false,line:wall||removal,orbit,pan}
    if(this.underground&&primary)this.drag.pipeStart=this.pipeAnchor??i
    else if(wall){
      this.drag.wallPath=i==null?[]:[i]
      this.refreshHover(true)
    }else if(removal&&i!=null)this.game.sell(i)
  }
  pointerMove(e){
    if(this.modal)return
    this.lastMotion=performance.now()
    const p={x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'}
    if(this.pointers.has(e.pointerId))this.pointers.set(e.pointerId,p)
    if(this.pinch&&this.pointers.size>=2) {
      this.pipeCamera.interact('pan')
      const [a,b]=[...this.pointers.values()]
      const d=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x=(a.x+b.x)/2,y=(a.y+b.y)/2
      this.world.pan(this.pinch.x-x,this.pinch.y-y)
      this.world.zoomBy(d/Math.max(1,this.pinch.d),x,y)
      this.pinch={d,x,y}
      return
    }
    this.pointer=p
    const d=this.drag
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
    const d=this.drag
    this.pointers.delete(e.pointerId)
    if(this.pointers.size<2)this.pinch=null
    this.cameraDrag=false
    this.canvas.classList.remove('drag')
    if(!d||d.id!==e.pointerId)return
    this.drag=null
    if(this.underground){
      if(!aborted&&!this.modal){
        if(d.button===2&&!d.moved)this.cancelPipe()
        else if(d.pipeStart!=null)this.editPipe(d.pipeStart,this.pick(e.clientX,e.clientY))
      }
    }else if(d.wallPath){
      if(!aborted&&!this.modal&&this.tool==='wall'){
        const plan=this.game.layWalls(d.wallPath)
        if(!plan.filled.length&&plan.reason)this.warn(plan.reason)
        else if(plan.skipped.length)this.hud.notify('已跳过 '+plan.skipped.length+' 格　·　'+plan.reason,'warn')
        else if(plan.detour)this.hud.notify('进攻路线延长 '+plan.detour+' 格','success',1600)
        this.handleEvents()
        this.save()
      }
    }else if(d.line)this.save()
    else if(!aborted&&!d.moved&&!this.modal){
      if(this.watch)this.lastMotion=performance.now()
      else if(d.button===2)this.cancel()
      else if(d.button===0&&!d.orbit&&!d.pan)this.selectTile(this.pick(e.clientX,e.clientY),e.shiftKey)
    }
    if(e.pointerType==='touch'||e.clientX<0||e.clientY<0)this.pointer=null
    this.refreshHover(true)
    this.hud.update(true)
  }

  togglePref(key,value) {
    const s=this.prefs
    s[key]=value??!s[key]
    if(key==='quality'||key==='reduced')this.world.updateQuality(s)
    if(key==='sound'&&s.sound)this.sound.unlock()
    this.sound.apply()
    this.savePrefs()
    this.hud.update(true)
  }
  async command(id){
    const g=this.game,w=this.world,h=this.hud,i=this.selected
    this.lastMotion=performance.now()
    if(['home','overview','topView','pitch'].includes(id))this.pipeCamera.interact()
    switch(id){
      case 'topView':w.toggleTopView();break
      case 'pitch':
        w.orbit(0,(w.pitch>1.14?.56:w.pitch<.76?.936:1.362)-w.pitch)
        break
      case 'cinema':
      case 'viewBack':this.toggleWatch();break
      case 'watchPause':
      case 'pauseNote':
      case 'pause':
        this.paused=!this.paused
        this.acc=0
        this.last=performance.now()
        break
      case 'watchSpeed':
      case 'speed':this.speed=this.speed%3+1;break
      case 'home':w.center();break
      case 'overview':w.overview(h.scale);break
      case 'settings':this.dialog('settings');break
      case 'help':this.dialog('manual');break
      case 'sound':this.togglePref('sound');break
      case 'paths':this.togglePref('paths');break
      case 'pauseGrid':this.togglePref('grid');break
      case 'surface':this.exitDeck();break
      case 'connect':
      case 'pipeLayer':
        if(this.underground)this.exitDeck()
        else this.enterDeck(g.plants.some(b=>b.i===i)?i:null)
        break
      case 'pipeBend':this.vertical=!this.vertical;break
      case 'pipeCancel':this.cancelPipe();break
      case 'pipeRemove':
        this.erasing=id==='pipeRemove'&&!this.erasing
        this.vertical=false
        this.pipeAnchor=null
        this.drag=null
        break
      case 'startWave':this.activateWave();break
      case 'dockToggle':this.togglePref('dockHidden');break
      case 'guideAdvance':{
        if(!h.cue?.advance)return
        if(g.lesson==='debrief'&&this.training?.guide){this.endPractice();return}
        this.cancel()
        g.advanceGuide()
        this.save()
        break
      }
      case 'guideSkip':
        this.cancel()
        g.skipGuide()
        this.save()
        break
      case 'guideLocate':{
        this.pipeCamera.interact('pan')
        h.locateGuide()
        break
      }
      case 'missionHead':this.togglePref('folded');break
      case 'objective':{
        if(this.training&&!this.training.guide){this.endPractice();break}
        if(h.cue?.advance)return this.command('guideAdvance')
        if(g.lesson==='matrix'&&this.selected!==HOME){this.select(HOME);break}
        if(g.teaching&&typeof h.cue?.target==='number')break
        const goal=objective(g)
        if(goal.tool==='pipe'){
          this.enterDeck(goal.from)
          break
        }
        if(this.underground){this.exitDeck();break}
        if(goal.tool){
          this.cancel()
          this.setTool(goal.tool)
          if(goal.ore&&!g.teaching){
            const o=w.recommendedOre(goal.ore)
            if(o&&!w.onScreen(X(o.i),Z(o.i)))w.panTo(X(o.i),Z(o.i))
          }
        }else if(g.teaching)break
        else if(!g.wave)w.center()
        else this.dialog('manual',2)
        break
      }
      case 'coreAccess':
      case 'openCore':
      case 'reactorTag':this.select(HOME);break
      case 'foe':{
        const open=this.panel!=='wave'
        this.cancel()
        this.panel=open?'wave':null
        break
      }
      case 'dismiss':
      case 'resume':
      case 'cancelNew':
        if(this.modal)this.closeDialog()
        else this.cancel()
        break
      case 'placeMine':if(i!=null&&this.placed(i,'mine'))this.save();break
      case 'upgrade':if(i===HOME||g.buildings.has(i))this.action(()=>g.upgrade(i));break
      case 'recycle':this.action(()=>g.sell(i),true);break
      case 'switchB':g.toggle(i);this.save();break
      case 'repair':this.action(()=>g.repair());break
      case 'activeTool':this.cancel();break
      case 'newGame':this.dialog('new');break
      case 'confirmNew':this.prefs.folded=false;this.prefs.dockHidden=false;this.savePrefs();this.replace(new Game(1+Math.floor(Math.random()*1e7)));break
      case 'retry':{
        if(!g.checkpoint)return
        const retry=Game.from(g.checkpoint)
        this.replace(retry)
        h.notify('已返回第 '+(retry.wave+1)+' 波开战前')
        break
      }
      case 'endless':g.continueEndless();this.dialog(null);this.save();break
      case 'practice':this.startPractice();break
      case 'replay':this.startPractice(true);break
      case 'guideReturn':
      case 'returnGame':this.endPractice();break
      case 'fullscreen':
        try{
          if(document.fullscreenElement)await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
          this.dialog('settings')
        }catch{h.notify('当前浏览器不支持全屏','warn')}
        break
    }
    this.refreshHover(true)
    this.handleEvents()
    h.update(true)
  }
  button(e){
    const b=e.target.closest('button')
    if(!b||b.disabled)return
    this.sound.click()
    this.hud.dismissTip()
    if(b.dataset.tool)this.setTool(b.dataset.tool)
    else if(b.dataset.choice!=null){
      const i=Number(b.dataset.choice)
      if(choicesFor(this.game.buildings.get(i)).length)this.select(i)
    }
    else if(b.dataset.info){
      const skill=SKILLS[b.dataset.info]
      this.hud.notify(skill.name+'　·　'+skill.desc,'info',4000)
    }
    else if(b.dataset.skill)this.action(()=>this.game.chooseSkill(this.selected,b.dataset.skill))
    else if(b.dataset.priority)this.action(()=>this.game.setPriority(this.selected,b.dataset.priority))
    else if(b.dataset.stock) {
      const open=this.panel!=='inventory'
      this.cancel()
      this.panel=open?'inventory':null
      this.hud.update(true)
    }else if(b.dataset.manual!=null)this.dialog('manual',Number(b.dataset.manual))
    else this.command(b.id)
    b.blur()
  }
  keyDown(e){
    if(e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='Escape'){
      e.preventDefault()
      if(this.modal)this.closeDialog()
      else if(this.watch)this.toggleWatch()
      else if(this.underground)this.cancelPipe()
      else if(this.tool||this.panel||this.selected!=null)this.cancel()
      else this.dialog('settings')
      this.hud.update(true)
      return
    }
    if(this.modal){
      if(e.code==='KeyH'&&this.modal==='manual')this.closeDialog()
      return
    }
    if(e.target instanceof HTMLButtonElement&&(e.code==='Enter'||e.code==='Space'))return
    const k=e.code
    if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){
      e.preventDefault()
      this.keys.add(k)
      return
    }
    if(e.repeat)return
    const action={Space:'pause',Enter:'startWave',NumpadEnter:'startWave',KeyT:'speed',KeyV:'paths',KeyY:'topView',KeyG:'pauseGrid',KeyM:'sound',KeyF:'home',KeyH:'help',KeyU:'upgrade',KeyJ:'dockToggle',KeyC:'cinema',KeyP:'pipeLayer',KeyR:this.underground?'pipeBend':'pitch',KeyB:'overview',KeyX:this.underground?'pipeRemove':null}[k]
    if(action){e.preventDefault();this.command(action)}
    else if(/^(Digit|Numpad)[0-9]$/.test(k))this.setTool(ORDER[(+k.at(-1)+9)%10])
    else if(k==='KeyX')this.setTool('sell')
    else if(k==='KeyZ')this.setTool('pulse')
    else if(['Equal','NumpadAdd','Minus','NumpadSubtract'].includes(k)){
      this.pipeCamera.interact('zoom')
      this.world.zoomBy(k==='Equal'||k==='NumpadAdd'?1.17:1/1.17)
    }
  }
  events(){
    const c=this.canvas,h=this.hud,root=h.root
    c.addEventListener('contextmenu',e=>e.preventDefault())
    c.addEventListener('auxclick',e=>e.preventDefault())
    c.addEventListener('pointerdown',e=>this.pointerDown(e))
    c.addEventListener('pointermove',e=>this.pointerMove(e))
    c.addEventListener('pointerup',e=>this.pointerUp(e))
    c.addEventListener('pointercancel',e=>this.pointerUp(e,true))
    c.addEventListener('pointerleave',()=>{if(!this.drag){this.pointer=null;this.refreshHover(true)}})
    c.addEventListener('wheel',e=>{
      e.preventDefault()
      if(this.modal)return
      this.pipeCamera.interact('zoom')
      this.world.zoomBy(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?24:1),-340,340)*.00124),e.clientX,e.clientY)
      this.refreshHover(true)
    },{passive:false})
    c.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.contextLost=true
      this.save()
      this.canvas.style.visibility='hidden'
      this.hud.notify('正在恢复战场画面，进度已暂停','warn')
    })
    c.addEventListener('webglcontextrestored',()=>{
      this.contextLost=false
      this.canvas.style.visibility='visible'
      this.world.shadowDirty=true
      this.last=performance.now()
    })
    window.addEventListener('pointerdown',()=>this.sound.unlock(),{capture:true})
    window.addEventListener('keydown',e=>{this.sound.unlock();this.keyDown(e)})
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>this.keys.clear())
    window.addEventListener('resize',()=>{this.world.resize();h.resize();h.update(true)})
    window.addEventListener('pagehide',()=>this.save())
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now()
      this.keys.clear()
      this.sound.muted=document.hidden
      this.sound.apply()
      if(document.hidden)this.save()
    })
    root.addEventListener('click',e=>{
      if(e.target===byId('modal'))this.closeDialog()
      else this.button(e)
    })
    root.addEventListener('input',e=>{
      const node=e.target,key=node.dataset.setting
      if(key)this.togglePref(key,node.type==='checkbox'?node.checked:node.type==='range'?Number(node.value):node.value)
    })
    root.addEventListener('pointerover',e=>{
      if(e.pointerType==='touch')return
      const b=e.target.closest('button')
      if(b&&b!==h.tooltip)h.showTip(b)
    })
    root.addEventListener('pointerout',e=>{
      if(!e.relatedTarget||!h.tooltip?.contains(e.relatedTarget))h.dismissTip()
    })
    const mini=byId('minimap')
    mini.addEventListener('pointerdown',e=>{
      e.preventDefault()
      this.pipeCamera.interact('pan')
      mini.setPointerCapture(e.pointerId)
      moveOnMap(e,mini,this.world)
    })
    mini.addEventListener('pointermove',e=>{if(mini.hasPointerCapture(e.pointerId))moveOnMap(e,mini,this.world)})
  }
  moveCamera(dt){
    if(!this.keys.size||this.modal)return
    this.pipeCamera.interact('pan')
    const held=(a,b)=>Number(this.keys.has(a)||this.keys.has(b))
    const pan=dt*674
    this.world.yaw+=(held('KeyE')-held('KeyQ'))*dt*1.81
    this.world.pan((held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'))*pan,(held('KeyS','ArrowDown')-held('KeyW','ArrowUp'))*pan)
  }
  frame(now) {
    const dt=clamp((now-this.last)*.001,0,.32)
    this.last=now
    if(!document.hidden&&!this.contextLost){
      const g=this.game
      const frozen=!!this.modal||this.paused
      if(!this.modal&&(!this.drag||this.cameraDrag))this.pipeCamera.update(dt)
      this.moveCamera(dt)
      if(!frozen){
        this.acc+=dt*this.speed
        while(this.acc+1e-8>=TICK){g.step(TICK);this.acc-=TICK}
        if(now-this.lastSave>5800)this.save()
      }
      this.handleEvents()
      this.sound.update(g.phase==='combat',frozen)
      this.refreshHover()
      const guided=g.teaching&&!this.watch&&!this.underground&&this.tool?objective(g):null
      this.world.render(g,frozen?0:dt*Math.sqrt(this.speed),{
        hover:this.underground?null:this.hover,selected:this.selected,tool:this.tool,preview:this.underground?null:this.preview,
        underground:this.underground?{anchor:this.pipeAnchor??this.drag?.pipeStart,hover:this.hover,preview:this.preview,erasing:this.erasing}:null,
        grid:this.underground||(!this.watch&&this.prefs.grid),showPaths:!this.watch&&!this.underground&&this.prefs.paths,uiDelta:dt,
        logistics:this.panel==='inventory',
        guideTile:guided?.tool===this.tool?guided?.at:null,
        hintOre:this.watch||g.teaching||this.prefs.folded||this.underground?null:this.hud.hintOre
      })
      this.hud.update()
    }
    requestAnimationFrame(t=>this.frame(t))
  }
}
