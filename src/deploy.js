import {clamp} from './game/data.js'
import {Loadout} from './ui/model/loadout.js'
import {Tablet} from './ui/view/tablet.js'
import {Descent} from './view/drop.js'

// The world stays frozen until the launch animation finishes or is skipped.
export class Sortie{
  constructor(app,mode,slot){
    this.app=app
    this.model=new Loadout(mode,slot)
    this.view=new Tablet(this.model,app.world.thumbnails,app.prefs.reduced,app.inMenu)
    const root=this.root=this.view.root
    app.hud.root.inert=true
    app.canvas.inert=true
    root.addEventListener('click',e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      app.sound.click()
      if(this.launched){if(btn.id==='skipEntry')this.finish();return}
      if(btn.id==='sortieBack')this.back()
      if(btn.dataset.unit){this.toggle(btn.dataset.unit);btn.blur()}
      if(btn.id==='startCampaign')this.start()
    })
    root.addEventListener('pointerover',e=>{
      const btn=e.target.closest('[data-unit]')
      if(!this.launched&&e.pointerType!=='touch'&&btn&&!btn.contains(e.relatedTarget))this.describe(btn.dataset.unit)
    })
    root.addEventListener('focusin',e=>{if(e.target.dataset.unit)this.describe(e.target.dataset.unit)})
    root.querySelector('article').addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')this.describe()})
  }
  describe(key){
    this.model.describe(key)
    this.view.describe()
  }
  toggle(key){
    this.model.toggle(key)
    this.view.draw()
  }
  keyDown(e){
    if(e.repeat)return
    if(!this.launched&&e.code.startsWith('Arrow')){
      const cards=this.view.cards,index=cards.indexOf(e.target)
      const origin=index<0?0:index
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.code]
      if(delta!=null){
        e.preventDefault()
        cards[index<0?0:(origin+delta+cards.length)%cards.length].focus()
      }
      return
    }
    if(e.code==='Escape'){
      e.preventDefault()
      if(this.launched)this.finish()
      else this.back()
    }else if(!this.launched&&e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault()
      this.root.querySelector('#startCampaign').click()
    }
  }
  release(){
    const a=this.app
    this.root.remove()
    a.hud.root.inert=false
    a.canvas.inert=false
    a.sortie=null
    a.blockTip=true
    a.acc=0
    a.last=performance.now()
    a.hud.update(true)
  }
  back(){
    this.release()
    if(this.app.modal==='new')this.app.closeDialog()
  }
  start(){
    const a=this.app
    this.launched=true
    this.view.launch()
    const {tutorial,resume,mode,kit}=this.model
    if(tutorial)a.playAcademy(!resume,mode,kit)
    else a.playCampaign(!resume,mode,kit)
    a.hud.root.style.visibility='hidden'
    this.resize()
    if(a.prefs.reduced)return this.finish()
    this.drop=new Descent(this.root,a.world,a.game)
    this.elapsed=0
  }
  resize(){
    const a=this.app
    a.hud.update(true)
    a.hud.frameStart()
    this.drop?.resize()
  }
  frame(dt){
    if(!this.launched)return
    const delta=clamp(dt,0,.2)
    this.elapsed+=delta
    if(this.drop.render(this.elapsed,delta,this.app.prefs.grid))this.finish()
  }
  finish(){
    const a=this.app
    if(this.drop)this.drop.land()
    a.hud.root.style.visibility=''
    a.world.render(a.game,0,{grid:a.prefs.grid,showPaths:a.prefs.paths,uiDelta:0,selected:null,hover:null,tool:null,preview:null})
    this.release()
  }
}
