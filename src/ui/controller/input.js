import {byId} from '../view/dom.js'
import {bindingFor} from '../model/controls.js'
import {clamp} from '../../game/data.js'
import {needsContact} from '../../game/progress.js'
import {choicesFor,SKILLS} from '../../game/skills.js'
import {stageButton} from '../model/menu.js'
import {acknowledgeLine} from '../model/tutorial.js'
import {moveOnMap} from '../../radar.js'

function button(app,e){
  const m=app.model
  const b=e.target.closest('button')
  if(!b||b.disabled)return
  app.sound.click()
  app.hud.dismissTip()
  if(b.dataset.tool)app.setTool(b.dataset.tool)
  else if(b.dataset.pass){
    if(m.inMenu&&m.inLevels&&m.gm&&m.progress.grantThrough(b.dataset.pass)){
      m.saveProgress()
      app.hud.update(true)
    }
  }
  else if(b.dataset.cache!=null){
    if(!m.tool&&!m.underground)app.selectTile(Number(b.dataset.cache))
  }
  else if(b.dataset.cargo)app.action(()=>m.game.setCargo(m.selected,b.dataset.cargo))
  else if(b.dataset.atlas){
    if(m.selectEnemy(b.dataset.atlas))app.hud.dialogs.focusEnemy(m.atlasEntry)
  }
  else if(b.dataset.enemy){
    const type=b.dataset.enemy,entry=m.progress.contacts[type]
    if(entry){entry.read=true;m.saveProgress()}
    if(type==='crawler'&&needsContact(m.game)){
      acknowledgeLine(m.game,'battle:1')
      app.save()
    }
    app.dialog('enemy',type)
  }
  else if(b.dataset.choice!=null){
    const i=Number(b.dataset.choice)
    if(choicesFor(m.game.buildings.get(i)).length)app.select(i)
  }
  else if(b.dataset.info){
    const skill=SKILLS[b.dataset.info]
    app.hud.notify(skill.name+'　·　'+skill.desc,'info',4000)
  }
  else if(b.dataset.skill&&!m.game.guidePending)app.action(()=>m.game.chooseSkill(m.selected,b.dataset.skill))
  else if(b.dataset.priority)app.action(()=>m.game.setPriority(m.selected,b.dataset.priority))
  else if(b.dataset.stock) {
    if(m.game.teaching)return
    const open=m.panel!=='inventory'
    app.cancel()
    m.panel=open?'inventory':null
    app.hud.update(true)
  }else if(b.dataset.manual!=null)app.dialog('manual',Number(b.dataset.manual))
  else app.command(b.id)
  b.blur()
}
function cycle(items,current,step){
  const buttons=Array.from(items).filter(b=>!b.disabled&&b.getClientRects().length)
  const index=buttons.indexOf(current)
  const next=index<0?buttons[step<0?buttons.length-1:0]:buttons[(index+step+buttons.length)%buttons.length]
  next?.focus()
  return next
}
function modalKeys(app,e,action){
  const m=app.model,card=app.hud.dialogs.card
  if(e.code==='Tab'){
    e.preventDefault()
    cycle(card.querySelectorAll('button,input,select,summary'),e.target,e.shiftKey?-1:1)
    return
  }
  if(m.modal!=='manual')return
  if(action==='help'){if(!e.repeat)app.closeDialog();return}
  const arrow={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[e.code]
  if(!arrow)return
  const roster=m.modalPage===3&&(!e.target.matches('[data-manual]')||e.code==='ArrowDown'||e.code==='ArrowUp')
  if(!roster&&(e.code==='ArrowUp'||e.code==='ArrowDown'))return
  e.preventDefault()
  const selector=roster?'[data-atlas]':'[data-manual]'
  const next=cycle(card.querySelectorAll(selector),card.querySelector(selector+'[aria-pressed=true]'),arrow)
  next?.click()
  if(roster)next?.focus({preventScroll:true})
  else card.querySelector('.tabs .on')?.focus({preventScroll:true})
}

function keyDown(app,e){
  const m=app.model
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(app.sortie)return app.sortie.keyDown(e)
  const {action,tool}=bindingFor(e.code,m.underground)
  if(m.inMenu&&!m.modal){
    if(e.target instanceof HTMLButtonElement&&['Enter','Space'].includes(e.code))return
    const arrow={ArrowUp:-1,ArrowDown:1,ArrowLeft:-1,ArrowRight:1}[e.code]
    if(arrow){
      e.preventDefault()
      const choices=m.inLevels?'.levelCard':'#menuLevels,#menuAtlas,#menuDrill'
      cycle(byId('titleScreen').querySelectorAll(choices),e.target,arrow)
      return
    }
    if(e.repeat)return
    if(e.code==='Enter'||e.code==='NumpadEnter'){e.preventDefault();byId(m.inLevels?stageButton(m.currentStage):'menuLevels').click()}
    else if(action==='help')app.dialog('manual')
    else if(action==='sound')app.togglePref('sound')
    else if(e.code==='Escape'&&m.inLevels)app.command('levelsBack')
    else if(e.code==='Escape')app.dialog('settings')
    return
  }
  if(e.code==='Escape'){
    e.preventDefault()
    if(m.modal)app.closeDialog()
    else if(m.watch)app.toggleWatch()
    else if(m.underground)app.cancelPipe()
    else if(m.tool||m.panel||m.selected!=null)app.cancel()
    else app.dialog('settings')
    app.hud.update(true)
    return
  }
  if(m.modal)return modalKeys(app,e,action)
  if(e.target instanceof HTMLButtonElement&&(e.code==='Enter'||e.code==='Space'))return
  const k=e.code
  if(['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){
    e.preventDefault()
    app.keys.add(k)
    return
  }
  if(e.repeat)return
  if(m.game.teaching&&action==='startWave'){
    e.preventDefault()
    return
  }
  if(action==='recycle'){
    e.preventDefault()
    if(!m.watch&&!m.game.teaching&&m.game.buildings.has(m.selected))app.command(action)
    return
  }
  if(tool||action==='sell'||action==='pulse'){
    e.preventDefault()
    app.setTool(tool||action)
  }else if(action){
    e.preventDefault()
    app.command(action)
  }else if(['Equal','NumpadAdd','Minus','NumpadSubtract'].includes(k)){
    app.pipeCamera.interact('zoom')
    app.world.zoomBy(k==='Equal'||k==='NumpadAdd'?1.17:1/1.17)
  }
}
export function bindInputs(app){
  const m=app.model
  const c=app.canvas,h=app.hud,root=h.root
  c.addEventListener('contextmenu',e=>e.preventDefault())
  c.addEventListener('auxclick',e=>e.preventDefault())
  c.addEventListener('pointerdown',e=>app.pointerDown(e))
  c.addEventListener('pointermove',e=>app.pointerMove(e))
  c.addEventListener('pointerup',e=>app.pointerUp(e))
  c.addEventListener('pointercancel',e=>app.pointerUp(e,true))
  c.addEventListener('pointerleave',()=>{if(!m.drag){m.pointer=null;app.refreshHover(true)}})
  c.addEventListener('wheel',e=>{
    e.preventDefault()
    if(m.modal||m.inMenu)return
    app.cameraAdjusted=true
    app.pipeCamera.interact('zoom')
    app.world.zoomBy(Math.exp(-clamp(e.deltaY*(e.deltaMode===1?24:1),-340,340)*.00124),e.clientX,e.clientY)
    app.refreshHover(true)
  },{passive:false})
  c.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    app.contextLost=true
    app.save()
    app.canvas.style.visibility='hidden'
    app.hud.notify('正在恢复战场画面，进度已暂停','warn')
  })
  c.addEventListener('webglcontextrestored',()=>{
    app.contextLost=false
    app.canvas.style.visibility='visible'
    app.world.shadowDirty=true
    app.last=performance.now()
  })
  window.addEventListener('pointerdown',e=>{
    app.sound.unlock()
    app.boardPointer=e.target===c
    if(e.target.closest?.('#inspect'))m.panelTouches.add(e.pointerId)
    if(!app.sortie)app.blockTip=false
  },{capture:true})
  window.addEventListener('keydown',e=>{app.sound.unlock();keyDown(app,e)})
  window.addEventListener('keyup',e=>app.keys.delete(e.code))
  const release=e=>m.panelTouches.delete(e.pointerId)
  window.addEventListener('pointerup',release,true)
  window.addEventListener('pointercancel',release,true)
  window.addEventListener('blur',()=>{app.keys.clear();m.panelTouches.clear()})
  window.addEventListener('resize',()=>{
    app.world.resize();h.resize()
    if(app.sortie?.launched){app.sortie.resize();return}
    if(!m.inMenu&&m.game.teaching&&!app.cameraAdjusted&&!m.underground&&!app.pipeCamera.transition)app.world.passView(h.scale)
    h.update(true)
  })
  window.addEventListener('pagehide',()=>app.save())
  document.addEventListener('visibilitychange',()=>{
    app.last=performance.now()
    app.keys.clear()
    m.panelTouches.clear()
    app.sound.muted=document.hidden
    app.sound.apply()
    if(document.hidden)app.save()
  })
  root.addEventListener('click',e=>{
    // A tap selects the structure at pointer-up. Some touch browsers
    // then dispatch a compatibility click to the newly opened panel.
    if(app.boardPointer&&e.detail)return
    if(e.target===byId('modal'))app.closeDialog()
    else button(app,e)
  })
  root.addEventListener('input',e=>{
    const node=e.target,key=node.dataset.setting
    if(key&&node.type==='range')h.dialogs.volume(node)
    if(key)app.togglePref(key,node.type==='checkbox'?node.checked:node.type==='range'?Number(node.value):node.value)
  })
  root.addEventListener('pointermove',e=>{
    if(!app.blockTip)return
    app.blockTip=false
    const btn=e.target.closest('button')
    if(btn&&e.pointerType!=='touch')h.showTip(btn)
  })
  root.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch'||app.blockTip)return
    const b=e.target.closest('button')
    if(b&&b!==h.tooltip)h.showTip(b)
  })
  root.addEventListener('pointerout',e=>{
    if(!e.relatedTarget||!h.tooltip?.contains(e.relatedTarget))h.dismissTip()
  })
  const mini=byId('minimap')
  mini.addEventListener('pointerdown',e=>{
    e.preventDefault()
    app.pipeCamera.interact('pan')
    mini.setPointerCapture(e.pointerId)
    moveOnMap(e,mini,app.world)
  })
  mini.addEventListener('pointermove',e=>{if(mini.hasPointerCapture(e.pointerId))moveOnMap(e,mini,app.world)})
}
