import {FIRST_PREP,HOME,CORE,TYPES,X,Z,clamp} from './game/data.js'
import {objective} from './game/sim.js'
import {PIPE_PLANE} from './view/transport.js'

// Dialogue and spotlight are a single decision. Re-evaluate from the real
// campaign after a reload, a cancellation, or a player-built alternative route.
export function guideCue(a,goal=objective(a.game)){
  const g=a.game
  const cue=(target,caption,text)=>({target,caption,text})
  if(g.phase!=='tutorial'){
    if(g.phase==='prep'&&!g.wave&&g.nextIn>FIRST_PREP-20&&goal.num===1){
      const dir=g.plan.sources[0].dir
      return {alert:true,text:`指挥官！侦测到${dir}侧敌袭！请用「赤铁矿」生产弹药，沿红线部署机枪塔！`}
    }
    return null
  }
  const dock=()=>cue('dockToggle','展开设施','点一下「展开设施」，我把要用的设备标出来了。')
  if(goal.num===5){
    const f=g.plants.find(b=>b.type==='foundry')
    const m=g.plants.find(b=>b.type==='mine')
    // A short route may take less than a second. Keep the dialogue readable
    // as only the map highlight and its short caption follow the first batch.
    const text='管线接通了！每「2 份钛金矿」能炼出「3 份合金」，再运回核心。'
    if(g.transit.metal)return cue(HOME,'合金回运',text)
    if(f.loaded)return cue(f.i,'冶炼中',text)
    if(g.transit.titanium||f.buffer)return cue(f.i,'矿石运输',text)
    return cue(m.i,'开采中',text)
  }
  if(goal.tool!=='pipe'){
    if(a.underground)return cue('surface','返回地表','先点「返回地表」，我们得把地面设施架好。')
    if(a.tool===goal.tool){
      return goal.tool==='mine'
        ?cue(goal.at,'部署采矿机','这片金色晶簇是「钛金矿」。点一下发光的矿脉，放下采矿机。')
        :cue(goal.at,'部署合金炉','点亮框里的「空地」放下合金炉。离矿机近，送料管线也能短一些。')
    }
    if(a.prefs.dockHidden)return dock()
    return goal.tool==='mine'
      ?cue('card-mine','选择设施','指挥官，我是工程副官岚。请先选下方的「采矿机」，我们来炼第一批合金。')
      :cue('card-foundry','选择设施','矿机就位！再选「合金炉」，把矿石炼成建造用的合金。')
  }
  if(!a.underground){
    if(a.prefs.dockHidden)return dock()
    return cue('pipeLayer','进入地下','接下来要运货。点生产设施里的「地下管线」，跟我到地下看看。')
  }
  if(a.erasing)return cue('pipeRemove','退出拆管','现在是拆管模式。再点一次「拆管」，切回铺设。')
  const from=a.pipeAnchor??a.drag?.pipeStart
  const returning=goal.to===HOME
  if(from==null){
    return returning
      ?cue(goal.from,'回传起点','原料有着落了。点「合金炉」下方的接口，准备接出成品。')
      :cue(goal.from,'管线起点','我标出了「采矿机」的接口。点一下发光的圆环，选它做起点。')
  }
  if(from===goal.from){
    return returning
      ?cue(HOME,'接回核心','已选中合金炉。点「核心基地」，管线会接到最近的外缘接口。')
      :cue(goal.to,'接入合金炉','再点「合金炉」的接口。接通这段管线，矿石就能送进炉里。')
  }
  if(from===goal.to||(returning&&CORE.includes(from))){
    const name=TYPES[g.buildings.get(goal.from).type].name
    return cue(goal.from,'连接'+name,'从这头接也行。点「'+name+'」的接口，把两端接起来。')
  }
  return cue('pipeCancel','取消起点','起点选偏了。点一下下方的「×」，我们重新选。')
}

// Project the actual model, socket or empty tile through the same camera that
// handles picking. Coordinates below are unscaled HUD pixels.
export function targetBox(a,hud,target){
  const w=a.world,s=hud.scale
  if(typeof target==='string'){
    const rect=document.getElementById(target).getBoundingClientRect()
    return {x:(rect.left+rect.width/2)/s,y:(rect.top+rect.height/2)/s,width:rect.width/s+10,height:rect.height/s+10}
  }
  const core=target===HOME,pipe=a.underground,scale=w.scale/s
  const built=a.game.buildings.has(target)
  const height=core?2.7:built||a.game.terrain[target]?1.05:0
  const base=pipe?PIPE_PLANE:0,top=pipe?0:height
  const p=w.project(X(target),(base+top)*.5,Z(target))
  const width=(core?3.5:pipe?.98:1.43)*scale
  const span=(core?3.18:pipe?.83:1.33)*Math.sin(w.pitch)+(top-base)*w.up.y
  return {x:p.x/s,y:p.y/s,width:Math.max(47,width+9),height:Math.max(42,span*scale+9)}
}
export function moveFocus(hud){
  const a=hud.app,cue=hud.cue,box=document.getElementById('focusTarget')
  const back=document.getElementById('guideLocate')
  const inactive=!cue||cue.target==null||a.modal||a.watch||a.paused||a.panel||a.selected!=null
  if(inactive){
    if(!box.hidden)box.hidden=true
    if(!back.hidden)back.hidden=true
    return
  }
  const {target,caption}=cue,{width,height,x,y}=targetBox(a,hud,target)
  const onMap=typeof target==='number'
  const nav=hud.width<770?134:75
  if(onMap&&(x<10||x>hud.width-10||y<nav+8||y>hud.height-10||
      document.elementFromPoint(x*hud.scale,y*hud.scale)!==a.canvas)){
    box.hidden=true
    back.hidden=false
    return
  }
  box.hidden=false
  back.hidden=true
  box.dataset.target=String(target)
  box.classList.toggle('onMap',onMap)
  box.classList.toggle('below',y-height*.5<nav+48||onMap&&a.underground&&target!==HOME&&y+height*.5<hud.height-345)
  Object.assign(box.style,{width:width+'px',height:height+'px',left:x+'px',top:y+'px'})
  const label=box.firstElementChild
  if(label.textContent!==caption)label.textContent=caption
  label.style.left=(width/2+clamp(x,69,hud.width-69)-x)+'px'
}
