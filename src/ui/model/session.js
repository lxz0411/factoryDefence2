import {enemyRoster,byEnemy} from './reference.js'
import {Game} from '../../game/sim.js'
import {Progress,STAGES} from '../../game/progress.js'

const slots={
  academy:'ashen-orbit:north-pass-v1',range:'ashen-orbit:twin-ridge-v1',
  campaign:'ashen-orbit:campaign-v5',dunes:'ashen-orbit:dunes-v1'
}
const progressKey='ashen-orbit:progress-v1'
const optionsKey='ashen-orbit:preferences'

// The domain model owns simulation time. A session owns UI selection,
// persistent options and the references to each playable save. No DOM or
// renderer is needed to load progress, change tabs or choose a campaign.
export function preferences(saved,reduced=false){
  const base={quality:'auto',labels:true,paths:true,grid:true,sound:true,music:25,sfx:56,folded:false,dockHidden:false,reduced}
  if(!saved||typeof saved!=='object')return base
  for(const [key,value] of Object.entries(base)){
    if(typeof value==='boolean'&&typeof saved[key]==='boolean')base[key]=saved[key]
    if(typeof value==='number'&&Number.isFinite(saved[key]))base[key]=Math.round(Math.max(0,Math.min(100,saved[key])))
  }
  if(['auto','high','low'].includes(saved.quality))base.quality=saved.quality
  return base
}

export class Session {
  constructor(store,reduced=false){
    this.store=store
    this.storage=true
    this.prefs=preferences(this.read(optionsKey),reduced)
    this.savePrefs()
    this.saves={}
    for(const mode of STAGES){
      let value=this.read(slots[mode])
      if(mode==='campaign')value??=this.read('ashen-orbit:campaign-v4')??this.read('ashen-orbit:campaign-v3')
      this.saves[mode]=null
      if(!value)continue
      try{
        if(mode!=='campaign'&&value.mode!==mode)continue
        const g=Game.from(value)
        if(g.mode===mode)this.saves[mode]=g
      }catch{
        if(mode==='academy'||mode==='range')this.invalidCourse=true
        else this.invalidSave=true
      }
    }
    this.progress=new Progress(this.read(progressKey),...STAGES.map(key=>this.saves[key]))
    this.saveProgress()
    this.vista=new Game()
    this.game=this.vista
    this.inMenu=true
    this.inLevels=false
    this.gm=false
    this.training=null
    this.coursePrefs=null
    this.modal=null
    this.modalPage=0
    this.atlasEntry=enemyRoster[0].type
    this.speed=1
    this.paused=false
    this.watch=false
    this.selected=null
    this.panel=null
    this.panelTouches=new Set()
    this.tool=null
    this.pointer=null
    this.preview=null
    this.hover=null
    this.drag=null
    this.lastMotion=0
    this.underground=false
    this.pipeAnchor=null
    this.erasing=false
    this.vertical=false
  }
  read(key){
    try{return JSON.parse(this.store.getItem(key))}catch{return null}
  }
  write(key,value){
    try{this.store.setItem(key,JSON.stringify(value));return true}
    catch{this.storage=false;return false}
  }
  savePrefs(){
    // Training may temporarily expand the dock. Preserve the player's layout.
    const training=this.training
    this.write(optionsKey,{...this.prefs,...(training?{folded:training.folded,dockHidden:training.dockHidden}:null),...this.coursePrefs})
  }
  saveProgress(){this.write(progressKey,this.progress)}
  save(){
    if(this.inMenu||this.training)return
    const game=this.game
    this.saves[game.mode]=game
    if(this.progress.finish(game))this.saveProgress()
    if(this.storage)return this.write(slots[game.mode],game.save())
  }
  enter(game,menu=false,resume=false){
    this.game=game
    this.watch=false
    this.inMenu=menu
    this.gm=false
    if(!menu)this.inLevels=false
    this.paused=resume&&game.phase==='combat'
    this.speed=1
  }
  showLevels(show){
    this.inLevels=show
    this.gm=false
  }
  selectEnemy(type){
    if(this.modal!=='manual'||this.modalPage!==3||!Object.hasOwn(byEnemy,type))return false
    this.atlasEntry=type
    return true
  }
  setDialog(name,page=0){
    this.modal=name
    this.modalPage=page
    if(name==='result')this.watch=false
  }
  get currentStage(){return STAGES[Math.min(this.progress.cleared,STAGES.length-1)]}
  resumeSlot(mode){
    const slot=this.saves[mode]
    return slot&&(!slot.teaching||slot.lesson!=='complete'||slot.guidePending)?slot:null
  }
}
