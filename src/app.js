import {Game,objective} from './game/sim.js'
import {Progress,needsContact,STAGES} from './game/progress.js'
import {rememberLine,acknowledgeLine} from './guide.js'
import {titleWorld,frameTitle,sectors} from './title.js'
import {Sortie} from './deploy.js'
import {POSTS} from './game/academy.js'
import {toolKeys,STOCK,ORES,CORE,HOME,TYPES,X,Z,TICK,clamp,idOf} from './game/data.js'
import {World} from './view/world.js'
import {PipeCamera} from './view/pipe-camera.js'
import {HUD,byId} from './hud.js'
import {Sound} from './audio.js'
import {moveOnMap} from './radar.js'
import {gesturePath,processor} from './game/pipes.js'

import {SKILLS,choicesFor} from './game/skills.js'

const KEY='ashen-orbit:campaign-v5'
const ACADEMY_KEY='ashen-orbit:north-pass-v1'
const RANGE_KEY='ashen-orbit:twin-ridge-v1'
const DUNES_KEY='ashen-orbit:dunes-v1'
const PROGRESS_KEY='ashen-orbit:progress-v1'
const slots={academy:ACADEMY_KEY,range:RANGE_KEY,campaign:KEY,dunes:DUNES_KEY}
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
    this.campaign=null
    this.dunesSave=null
    this.sortie=null
    this.academySave=null
    this.rangeSave=null
    this.inMenu=true
    this.inLevels=false
    this.gm=false
    if(save)try{const g=Game.from(save);if(g.mode==='campaign')this.campaign=g}catch{this.invalidSave=true}
    const academy=read(ACADEMY_KEY)
    if(academy?.mode==='academy')try{this.academySave=Game.from(academy)}catch{this.invalidCourse=true}
    const range=read(RANGE_KEY)
    if(range?.mode==='range')try{this.rangeSave=Game.from(range)}catch{this.invalidCourse=true}
    const dunes=read(DUNES_KEY)
    if(dunes?.mode==='dunes')try{this.dunesSave=Game.from(dunes)}catch{this.invalidSave=true}
    this.progress=new Progress(read(PROGRESS_KEY),this.academySave,this.rangeSave,this.campaign,this.dunesSave)
    this.saveProgress()
    this.vista=titleWorld()
    this.game=this.vista
    this.canvas=byId('world')
    this.world=new World(this.canvas,this.game,this.prefs)
    this.pipeCamera=new PipeCamera(this.world)
    this.sound=new Sound(this.prefs)
    this.speed=1
    this.paused=false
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
    frameTitle(this.world)
    this.hud.update(true)
    if(this.invalidSave)this.hud.notify('本地战役无法读取，请先检查浏览器站点数据。','warn',4600)
    if(this.invalidCourse)this.hud.notify('教学存档无法读取，可以重新进入北境隘口。','warn',4600)
    if(!this.storage)this.hud.notify('本地存储不可用，本次进度不会保存。','warn',5000)
    this.frame(this.last)
  }

  savePrefs(){
    try{localStorage.setItem(OPTIONS,JSON.stringify({...this.prefs,...(this.training?{folded:this.training.folded,dockHidden:this.training.dockHidden}:null),...this.coursePrefs}))}
    catch{this.storage=false}
  }
  saveProgress(){
    try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(this.progress))}
    catch{this.storage=false}
  }
  save(){
    if(this.inMenu||this.training)return
    if(this.game.mode==='range')this.rangeSave=this.game
    else if(this.game.teaching)this.academySave=this.game
    else if(this.game.desert)this.dunesSave=this.game
    else this.campaign=this.game
    if(this.progress.finish(this.game))this.saveProgress()
    if(!this.storage)return
    try{
      localStorage.setItem(slots[this.game.mode],JSON.stringify(this.game.save()))
      this.lastSave=performance.now()
    }catch{
      this.storage=false
      this.hud.notify('存档写入失败，请检查本地存储。','warn',4000)
    }
  }
  replace(game,{menu=false,resume=false}={}){
    this.cancel()
    this.pipeCamera.reset()
    this.watch=false
    this.inMenu=menu
    this.gm=false
    if(!menu)this.inLevels=false
    this.game=game
    rememberLine(game)
    this.paused=resume&&game.phase==='combat'
    this.acc=0
    this.speed=1
    this.last=performance.now()
    this.lastMotion=this.last
    this.cameraAdjusted=false
    this.world.reset(game)
    this.hud.panelKey=null
    this.hud.cue=null
    if(menu)frameTitle(this.world)
    else if(game.teaching)this.world.passView(this.hud.scale)
    else this.world.center()
    byId('notifications').replaceChildren()
    this.dialog(!menu&&game.ended?'result':null)
    this.save()
  }
  restoreDock(){
    if(!this.coursePrefs)return
    Object.assign(this.prefs,this.coursePrefs)
    this.coursePrefs=null
  }
  openMenu(levels=false){
    this.save()
    if(this.training){
      this.prefs.folded=this.training.folded
      this.prefs.dockHidden=this.training.dockHidden
      this.training=null
    }
    this.restoreDock()
    this.inLevels=levels
    this.replace(this.vista,{menu:true})
  }
  slotFor(mode){
    return {campaign:this.campaign,dunes:this.dunesSave,academy:this.academySave,range:this.rangeSave}[mode]
  }
  sortieFor(mode,fresh=false){
    if(this.sortie||!this.progress.allowed(mode))return
    const slot=!fresh&&this.slotFor(mode)
    const active=slot&&(!slot.teaching||slot.lesson!=='complete'||slot.guidePending)
    if(active&&slot.ended)return this.replace(slot,{resume:true})
    this.keys.clear()
    this.hud.dismissTip()
    this.sortie=new Sortie(this,mode,active?slot:null)
  }
  playCampaign(fresh=false,mode='campaign',kit){
    if(!this.progress.allowed(mode))return
    this.save()
    this.restoreDock()
    const slot=!fresh&&this.slotFor(mode)
    const campaign=slot||new Game(1+Math.floor(Math.random()*1e7),mode,kit)
    this.replace(campaign,{resume:!!slot})
  }
  playAcademy(restart=false,mode='academy',kit){
    if(!this.progress.allowed(mode))return
    this.save()
    this.coursePrefs??={folded:this.prefs.folded,dockHidden:this.prefs.dockHidden,paths:this.prefs.paths}
    this.prefs.folded=false
    this.prefs.dockHidden=false
    this.prefs.paths=true
    const slot=mode==='range'?this.rangeSave:this.academySave
    const resume=!restart&&slot&&(slot.lesson!=='complete'||slot.guidePending)
    this.replace(resume?slot:mode==='range'?Game.range(kit):Game.academy(kit),{resume:!!resume})
  }
  startPractice(){
    if(!this.progress.allowed('campaign')||this.game.teaching)return
    const w=this.world
    if(!this.training){
      this.save()
      this.training={game:this.game,menu:this.inMenu,paused:this.paused,speed:this.speed,folded:this.prefs.folded,
        dockHidden:this.prefs.dockHidden,zoom:w.zoom,yaw:w.yaw,pitch:w.pitch,x:w.focusX,z:w.focusZ,kills:__DRILL__.kills}
    }
    this.prefs.folded=false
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
    const s=this.training
    if(!s)return
    this.training=null
    this.prefs.folded=s.folded
    this.prefs.dockHidden=s.dockHidden
    this.replace(s.game,{menu:s.menu})
    if(s.menu)return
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
    if(this.game.teaching&&objective(this.game).tool!=='pipe')return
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
    if(g.teaching){
      const goal=objective(g)
      if(goal.tool!=='pipe')return
      if(a===b&&a!==goal.from&&a!==goal.to&&!(goal.to===HOME&&CORE.includes(a)))return this.warn('请先点选高亮的接口')
    }
    if(a===b){
      this.pipeAnchor=this.pipeAnchor===a?null:a
      return
    }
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
    else if(!g.teaching||this.erasing){
      if(this.pipeAnchor!=null)this.hud.notify('原料已接通　·　再点核心铺设回传管','success',2050)
      else this.hud.notify((this.erasing?'拆除 ':'铺设 ')+count+' 段管线　'+(this.erasing?'+':'−')+Number(Math.abs(result.price).toFixed(2))+' 合金','success',1450)
    }
    this.save()
    this.handleEvents()
  }
  setTool(t) {
    if(this.game.guidePending)return
    if(t==='pipe')return this.command('pipeLayer')
    if(t==='sell'&&!this.game.canDismantle)return
    if(TYPES[t]&&!this.game.equipped(t))return this.warn('本次作战未携带'+TYPES[t].name)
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
    if(this.modal==='new'&&!this.inMenu)return this.dialog(this.game.ended?'result':'settings')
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
    rememberLine(this.game)
    const list=this.game.drain()
    this.world.addEffects(list)
    let refund=0,sold=false
    for(const e of list){
      this.sound.play(e)
      switch(e.kind){
        case 'sighting':
          if(this.game.mode==='academy')break
          if(this.progress.encounter(e.type,e.max)){
            this.saveProgress()
            this.save()
          }
          if(this.game.mode==='range'){
            this.watch=false
            this.hud.update(true)
          }
          break
        case 'sell':
          sold=true
          refund+=e.value
          break
        case 'cargo':
          this.hud.notify(STOCK[e.key].name+'容量 +'+e.amount,'success')
          break
        case 'demolish':
          this.hud.notify('地块已清理　·　可部署设施','success',1300)
          break
        case 'order':
          this.watch=false
          // Returning to the surface is a player action, even if the first
          // delivery has already arrived while the pipes are in view.
          if(!(this.underground&&this.game.guidePending))this.cancel()
          this.prefs.folded=false
          this.hud.dismissTip()
          this.save()
          this.hud.update(true)
          break
        case 'construction':
          this.hud.notify('开始升级　·　施工 '+e.duration+' 秒','info',1250)
          break
        case 'upgrade':
          if(this.game.teaching){this.save();break}
          this.hud.notify((e.i===HOME?'核心基地':TYPES[this.game.buildings.get(e.i)?.type]?.name||'设施')+(e.automatic?' 击杀晋升 Lv.':' 已升至 Lv.')+e.level,'success',1450)
          this.save()
          break
        case 'specialize':
          this.hud.notify('已装配　·　'+SKILLS[e.id].name,'success',1750)
          break
        case 'discover':
          if(this.game.teaching)break
          this.hud.notify('发现'+e.nest.dir+'部虫巢 '+e.nest.code+'　·　第 '+e.nest.start+' 波激活','warn',4100);break
        case 'collect':
          this.hud.notify('矩阵核心 +1　合金 +'+Number(e.metal.toFixed(2))+'　弹药 +'+e.ammo,'success',3200);break
        case 'warning':
          this.hud.notify('距第 '+this.game.plan.wave+' 波入侵还有 10 秒','warn',2200)
          break
        case 'start':
          this.save()
          if(e.reward&&!this.training)this.hud.notify('提前迎敌　·　合金 +'+Number(e.reward.toFixed(2)),'success')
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
          if(this.game.teaching){this.save();break}
          this.hud.notify('第 '+e.wave+' 波'+(e.clean?'完美防守':'已击退')+'　+'+Number(e.reward.toFixed(2))+' 合金','success',3300)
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
    if(sold)this.hud.notify('拆除回收　合金 +'+Number(refund.toFixed(2)),'success',1450)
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
    if(g.teaching&&!(i===POSTS.gun&&['estimate','upgrade','elite'].includes(g.lesson))){
      if(this.selected!=null)this.cancel()
      return
    }
    if(g.collect(i)){this.cancel();this.toastPreview();this.save();return}
    if(CORE.includes(i))i=HOME
    if(i===this.selected)this.cancel()
    else this.select((g.buildings.has(i)||g.terrain[i]||i===HOME)?i:null)
  }
  pick(x,y){
    const w=this.world,g=this.game
    // The highlighted object can project over a different tile at low
    // elevation. Resolve taps inside its visible cutout before ray casting.
    const focus=this.hud.mapFocus
    if(g.teaching&&focus&&!this.watch&&Math.abs(x-focus.x)<=focus.halfWidth&&Math.abs(y-focus.y)<=focus.halfHeight)
      return focus.target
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
    if(this.inMenu||this.modal||this.game.ended)return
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
    // A primary click selects; a primary drag pans except for tools with a
    // drawing gesture. Shift pans through those tools. Middle drag orbits.
    const alt=e.button===0&&e.altKey
    const pan=e.button===0&&e.shiftKey&&(this.underground||this.tool==='wall'||this.tool==='sell')
    const primary=e.button===0&&!alt&&!pan
    const wall=primary&&this.tool==='wall'
    const removal=primary&&this.tool==='sell'&&this.game.buildings.get(i)?.type==='wall'
    const orbit=alt||e.button===1
    this.drag={id:e.pointerId,button:e.button,x:p.x,y:p.y,px:p.x,py:p.y,i,moved:false,line:wall||removal,orbit,primary}
    if(primary&&this.hud.cue?.advance)this.drag.guideText=this.hud.cue.text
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
      this.cameraAdjusted=true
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
        else if(d.pipeStart!=null)this.editPipe(d.pipeStart,d.moved?this.pick(e.clientX,e.clientY):d.i)
      }
    }else if(d.wallPath){
      if(!aborted&&!this.modal&&this.tool==='wall'){
        const plan=this.game.layWalls(d.wallPath)
        if(!plan.filled.length&&plan.reason)this.warn(plan.reason)
        else if(!this.game.teaching){
          if(plan.skipped.length)this.hud.notify('已跳过 '+plan.skipped.length+' 格　·　'+plan.reason,'warn')
          else if(plan.detour)this.hud.notify('进攻路线延长 '+plan.detour+' 格','success',1600)
        }
        this.handleEvents()
        this.save()
      }
    }else if(d.line)this.save()
    else if(!aborted&&!d.moved&&!this.modal){
      if(this.watch)this.lastMotion=performance.now()
      else if(d.button===2)this.cancel()
      else if(d.primary&&this.hud.cue?.advance){
        // A line appearing between pointer-down and release is still unread.
        if(d.guideText===this.hud.cue.text)this.command('guideAdvance')
      }
      else if(d.primary)this.selectTile(d.i,e.shiftKey)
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
    if(this.sortie)return
    const g=this.game,w=this.world,h=this.hud,i=this.selected
    this.lastMotion=performance.now()
    if(['home','overview','topView','pitch'].includes(id)){
      this.pipeCamera.interact()
      this.cameraAdjusted=id!=='home'
    }
    switch(id){
      case 'menuLevels':this.inLevels=true;this.gm=false;break
      case 'levelsBack':this.inLevels=false;this.gm=false;break
      case 'gmToggle':if(this.inMenu&&this.inLevels)this.gm=!this.gm;break
      case 'menuAtlas':this.dialog('manual',3);break
      case 'menuAcademy':
      case 'menuRange':
      case 'menuCampaign':
      case 'menuDunes':this.sortieFor(STAGES[sectors.findIndex(([button])=>button===id)]);break
      case 'menuDrill':this.startPractice();break
      case 'menuNew':
      case 'menuDunesNew':
        this.restartMode=id==='menuDunesNew'?'dunes':'campaign'
        if(this.progress.allowed(this.restartMode))this.dialog('new')
        break
      case 'returnLevels':this.openMenu(true);break
      case 'returnTitle':this.openMenu();break
      case 'titleSettings':this.dialog('settings');break
      case 'titleSound':this.togglePref('sound');break
      case 'titleHelp':this.dialog('manual');break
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
      case 'home':g.teaching?w.passView(h.scale):w.center();break
      case 'overview':g.teaching?w.passView(h.scale):w.overview(h.scale);break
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
        if(g.teaching)break
        this.erasing=id==='pipeRemove'&&!this.erasing
        this.vertical=false
        this.pipeAnchor=null
        this.drag=null
        break
      case 'startWave':this.activateWave();break
      case 'dockToggle':this.togglePref('dockHidden');break
      case 'guideAdvance':{
        if(!g.teaching||!h.cue?.advance)break
        if(h.cue.readKey){
          acknowledgeLine(g,h.cue.readKey)
          this.save()
          break
        }
        if(g.lesson==='complete'){this.openMenu(true);break}
        if(this.paused&&['ready','detour','last'].includes(g.lesson))return this.warn('请先继续游戏')
        this.cancel()
        g.advanceGuide()
        this.save()
        break
      }
      case 'guideSkip':this.openMenu();break
      case 'missionHead':if(!g.teaching)this.togglePref('folded');break
      case 'objective':
        if(this.training)this.endPractice()
        break
      case 'coreAccess':
      case 'openCore':
      case 'reactorTag':if(!g.teaching)this.select(HOME);break
      case 'foe':{
        if(g.teaching)break
        const open=this.panel!=='wave'
        this.cancel()
        this.panel=open?'wave':null
        break
      }
      case 'dismissEnemy':
      case 'dismiss':
      case 'resume':
      case 'cancelNew':
        if(this.modal)this.closeDialog()
        else this.cancel()
        break
      case 'placeMine':if(i!=null&&this.placed(i,'mine'))this.save();break
      case 'placeCharge':if(i!=null&&this.placed(i,'charge'))this.save();break
      case 'upgrade':if(i===HOME||g.buildings.has(i))this.action(()=>g.upgrade(i));break
      case 'recycle':this.action(()=>g.sell(i),true);break
      case 'switchB':g.toggle(i);this.save();break
      case 'repair':this.action(()=>g.repair());break
      case 'activeTool':this.cancel();break
      case 'newGame':this.restartMode=g.mode;this.dialog('new');break
      case 'confirmNew':
        this.sortieFor(this.restartMode||g.mode,true)
        break
      case 'retry':{
        if(!g.checkpoint)return
        const retry=Game.from(g.checkpoint)
        this.replace(retry)
        h.notify('已返回第 '+(retry.wave+1)+' 波开战前')
        break
      }
      case 'endless':g.continueEndless();this.dialog(null);this.save();break
      case 'practice':this.startPractice();break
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
    else if(b.dataset.pass){
      if(this.inMenu&&this.inLevels&&this.gm&&this.progress.grantThrough(b.dataset.pass)){
        this.saveProgress()
        this.hud.update(true)
      }
    }
    else if(b.dataset.cache!=null){
      if(!this.tool&&!this.underground)this.selectTile(Number(b.dataset.cache))
    }
    else if(b.dataset.cargo)this.action(()=>this.game.setCargo(this.selected,b.dataset.cargo))
    else if(b.dataset.enemy){
      const type=b.dataset.enemy,entry=this.progress.contacts[type]
      if(entry){entry.read=true;this.saveProgress()}
      if(type==='crawler'&&needsContact(this.game)){
        acknowledgeLine(this.game,'battle:1')
        this.save()
      }
      this.dialog('enemy',type)
    }
    else if(b.dataset.choice!=null){
      const i=Number(b.dataset.choice)
      if(choicesFor(this.game.buildings.get(i)).length)this.select(i)
    }
    else if(b.dataset.info){
      const skill=SKILLS[b.dataset.info]
      this.hud.notify(skill.name+'　·　'+skill.desc,'info',4000)
    }
    else if(b.dataset.skill&&!this.game.guidePending)this.action(()=>this.game.chooseSkill(this.selected,b.dataset.skill))
    else if(b.dataset.priority)this.action(()=>this.game.setPriority(this.selected,b.dataset.priority))
    else if(b.dataset.stock) {
      if(this.game.teaching)return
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
    if(this.sortie)return this.sortie.keyDown(e)
    if(this.inMenu&&!this.modal){
      if(e.target instanceof HTMLButtonElement&&['Enter','Space'].includes(e.code))return
      if(e.repeat)return
      if(e.code==='Enter'){e.preventDefault();byId(this.inLevels?sectors[Math.min(this.progress.cleared,STAGES.length-1)][0]:'menuLevels').click()}
      else if(e.code==='KeyH')this.dialog('manual')
      else if(e.code==='KeyM')this.togglePref('sound')
      else if(e.code==='Escape'&&this.inLevels)this.command('levelsBack')
      else if(e.code==='Escape')this.dialog('settings')
      return
    }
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
    if(this.game.teaching&&(k==='Enter'||k==='NumpadEnter')){
      e.preventDefault()
      return
    }
    if(k==='Delete'&&!this.watch&&!this.game.teaching&&this.game.buildings.has(this.selected)){
      e.preventDefault()
      this.command('recycle')
      return
    }
    const action={Space:'pause',Enter:'startWave',NumpadEnter:'startWave',KeyT:'speed',KeyV:'paths',KeyY:'topView',KeyG:'pauseGrid',KeyM:'sound',KeyF:'home',KeyH:'help',KeyU:'upgrade',KeyJ:'dockToggle',KeyC:'cinema',KeyP:'pipeLayer',KeyR:this.underground?'pipeBend':'pitch',KeyB:'overview',KeyX:this.underground?'pipeRemove':null}[k]
    if(action){e.preventDefault();this.command(action)}
    else if(/^(Digit|Numpad)[0-9]$|^Key[KLN]$/.test(k))this.setTool(Object.keys(toolKeys).find(type=>toolKeys[type]===k.at(-1)))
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
      if(this.modal||this.inMenu)return
      this.cameraAdjusted=true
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
    window.addEventListener('pointerdown',e=>{
      this.sound.unlock()
      this.boardPointer=e.target===c
      if(!this.sortie)this.blockTip=false
    },{capture:true})
    window.addEventListener('keydown',e=>{this.sound.unlock();this.keyDown(e)})
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>this.keys.clear())
    window.addEventListener('resize',()=>{
      this.world.resize();h.resize()
      if(this.sortie?.launched){this.sortie.resize();return}
      if(this.inMenu)frameTitle(this.world)
      else if(this.game.teaching&&!this.cameraAdjusted&&!this.underground&&!this.pipeCamera.transition)this.world.passView(h.scale)
      h.update(true)
    })
    window.addEventListener('pagehide',()=>this.save())
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now()
      this.keys.clear()
      this.sound.muted=document.hidden
      this.sound.apply()
      if(document.hidden)this.save()
    })
    root.addEventListener('click',e=>{
      // A tap selects the structure at pointer-up. Some touch browsers
      // then dispatch a compatibility click to the newly opened panel.
      if(this.boardPointer&&e.detail)return
      if(e.target===byId('modal'))this.closeDialog()
      else this.button(e)
    })
    root.addEventListener('input',e=>{
      const node=e.target,key=node.dataset.setting
      if(key)this.togglePref(key,node.type==='checkbox'?node.checked:node.type==='range'?Number(node.value):node.value)
    })
    root.addEventListener('pointermove',e=>{
      if(!this.blockTip)return
      this.blockTip=false
      const btn=e.target.closest('button')
      if(btn&&e.pointerType!=='touch')h.showTip(btn)
    })
    root.addEventListener('pointerover',e=>{
      if(e.pointerType==='touch'||this.blockTip)return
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
    }else if(!document.hidden&&!this.contextLost&&this.inMenu){
      if(!this.menuFrame||now-this.menuFrame>=(this.world.software?65:30)){
        const delta=Math.min(.08,(now-(this.menuFrame||now))/1000)
        this.menuFrame=now
        this.sound.update(false,!!this.modal)
        this.world.render(this.vista,this.prefs.reduced?0:delta*.64,{grid:false,showPaths:false,uiDelta:0,selected:null,hover:null,tool:null,preview:null})
      }
    }else if(!document.hidden&&!this.contextLost){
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
        guideTile:guided?.tool===this.tool?guided?.at:null
      })
      this.hud.update()
    }
    requestAnimationFrame(t=>this.frame(t))
  }
}
