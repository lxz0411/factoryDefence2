import {HOME,X,Z,clamp} from '../../game/data.js'
import {GATE} from '../../game/academy.js'
import {PIPE_PLANE} from '../../view/transport.js'

export function targetBox(a,hud,target){
  const w=hud.world,s=hud.scale
  if(typeof target==='string'){
    const rect=document.getElementById(target)?.getBoundingClientRect()
    if(!rect||!rect.width||!rect.height)return null
    return {x:(rect.left+rect.width/2)/s,y:(rect.top+rect.height/2)/s,width:rect.width/s+10,height:rect.height/s+10}
  }
  const core=target===HOME,nest=target===GATE.i,pipe=a.underground,scale=w.scale/s
  const height=core?2.18:nest?.7:a.game.buildings.has(target)||a.game.terrain[target]?1.05:0
  const base=pipe?PIPE_PLANE:0,top=pipe?0:height
  const p=w.project(X(target),(base+top)*.5,Z(target))
  const width=(core?3:nest?2.35:pipe?.98:1.24)*scale
  const span=(core?3:nest?2.1:pipe?.94:1.13)*Math.sin(w.pitch)+(top-base)*w.up.y
  return {x:p.x/s,y:p.y/s,width:Math.max(44,width+7),height:Math.max(40,span*scale+7)}
}

export function moveFocus(hud){
  const a=hud.model,cue=hud.cue,box=document.getElementById('focusTarget')
  const edge=document.getElementById('edgeHint')
  hud.mapFocus=null
  if(!cue||cue.target==null||a.modal||a.watch||a.panel){
    if(!box.hidden)box.hidden=true
    if(!edge.hidden)edge.hidden=true
    return
  }
  const {target,caption}=cue
  const onMap=typeof target==='number',r=targetBox(a,hud,target)
  if(!r){box.hidden=edge.hidden=true;return}
  const {x,y,width,height}=r
  const nav=hud.width<770?129:72
  if(box.dataset.target!==String(target))box.dataset.target=String(target)
  if(onMap&&document.elementFromPoint(x*hud.scale,y*hud.scale)!==hud.world.canvas){
    box.hidden=true
    edge.hidden=false
    edge.firstElementChild.style.transform='rotate('+Math.atan2(y-hud.height*.42,x-hud.width*.5)+'rad)'
    const msg=caption+'　·　'+(matchMedia('(pointer:coarse)').matches?'双指拖动地图':a.underground||a.tool==='wall'?'Shift + 左键拖动地图':'左键拖动地图')
    if(edge.lastElementChild.textContent!==msg)edge.lastElementChild.textContent=msg
    return
  }
  box.hidden=false
  edge.hidden=true
  if(onMap){
    const s=hud.scale
    hud.mapFocus={target,x:x*s,y:y*s,halfWidth:width*s*.5,halfHeight:height*s*.5}
  }
  box.classList.toggle('onMap',onMap)
  box.classList.toggle('below',y-height*.5<nav+45)
  Object.assign(box.style,{width:width+'px',height:height+'px',left:x+'px',top:y+'px'})
  const label=box.firstElementChild
  if(label.textContent!==caption)label.textContent=caption
  label.style.left=(width/2+clamp(x,69,hud.width-69)-x)+'px'
}
