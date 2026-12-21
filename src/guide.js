import {HOME,CORE,TYPES,X,Z,clamp} from './game/data.js'
import {objective} from './game/sim.js'
import {PIPE_PLANE} from './view/transport.js'

// Dialogue and spotlight are a single decision. Re-evaluate from the real
// campaign after a reload, a cancellation, or a player-built alternative route.
export function guideCue(a,goal=objective(a.game)){
  const g=a.game
  if(!g.teaching)return null
  const cue=(target,caption,text,advance)=>({target,caption,text,advance})
  const surface=()=>cue('surface','返回地表','点「返回地表」，我们回到地面继续部署。')
  const dock=()=>cue('dockToggle','展开设施','点「展开设施」，我把要用的设备标出来了。')
  const iron=g.lesson==='defense'
  const gun=goal.tool==='gun'
  const alert=c=>gun?{...c,alert:true}:c
  if(a.underground&&goal.tool!=='pipe'&&(goal.tool||!iron&&g.lesson!=='alloy'))return surface()
  switch(g.lesson){
    case 'battle':
      return cue(null,'交战中','弹药到位！机枪塔会「自动开火」。留意红色路线，虫群正从西侧雾区向核心逼近。')
    case 'thanks':
      return cue('guideAdvance','防线稳固','守住了！多亏了您的指挥，第一波虫群已经退去。谢谢您，指挥官。我们去找它们的巢穴吧。','追踪虫巢')
    case 'found':
      return cue(goal.at,'西侧虫巢','找到了！这道「红色裂隙」就是虫群的巢穴。等等……附近还有个信号，像是旧营地的补给箱。','查看信号')
    case 'cache':
      return cue(goal.at,'回收补给箱','真有一只「遗落补给箱」！点一下箱子，看看里面有什么。')
    case 'matrix':
      return a.selected===HOME
        ?cue('upgrade','升级核心','材料齐了。点击「升至 Lv.2」，扩充仓库，也能提高生产效率和炮塔火力。')
        :cue(HOME,'查看核心','一枚「矩阵核心」！它能和合金一起用来扩建基地。请点地图中央的「核心基地」。')
    case 'debrief':
      return cue('guideAdvance','核心升级完成','生产设施和防御塔也能升级。施工需要时间，期间会「停产或停火」。建议趁两波敌人之间，轮流升级。','接管防线')
  }
  if(a.tool==='sell')return cue('sell','退出拆除','点一下「拆除」退出回收模式，我们继续。')
  if((gun||goal.tool==='beacon')&&a.prefs.paths===false){
    return alert(cue('paths','追踪路线',gun?'指挥官！侦测到西侧敌袭！先点右下角的「路径」，查看虫群的来袭方向。':'点右下角的「路径」，沿着红线追查虫群的来处。'))
  }
  if(!goal.tool){
    const key=iron?'ammo':'metal',raw=iron?'iron':'titanium'
    const f=g.plants.find(b=>b.output===key)
    const m=g.plants.find(b=>b.output===raw)
    const text=iron?'弹药厂开工了！每「2 份赤铁矿」能制成「12 发弹药」。送回核心后，机枪塔就能迎敌。'
      :'接通了！每「2 份钛金矿」能炼出「3 份合金」。运回核心后，就能用来建造新设施。'
    if(g.transit[key])return cue(HOME,'成品回运',text)
    if(f.loaded)return cue(f.i,iron?'装填弹药':'冶炼中',text)
    if(g.transit[raw]||f.buffer)return cue(f.i,'矿石运输',text)
    return cue(m.i,'开采中',text)
  }
  if(goal.tool!=='pipe'){
    const type=goal.tool,name=TYPES[type].name
    if(a.tool===type){
      const text={
        mine:iron?'这片橙色晶簇是「赤铁矿」。点击高亮框内的矿脉，放下第二台采矿机。':'金色的晶簇是「钛金矿」。点击高亮框内的矿脉，放下第一台采矿机。',
        foundry:'点击高亮框内的「空地」，在矿机和核心之间放下合金炉。靠近矿机，运料更快。',
        gun:'沿红线来的虫群会经过这里。点标记的「空地」，让机枪塔守住核心西侧。',
        ammo:'点矿机旁标出的「空地」，放下弹药厂。原料管线越短，工厂越快拿到矿石。',
        beacon:'点「西侧雾边」标出的高地。视野塔能驱散周围的迷雾，让我们看清红线通向哪里。'
      }
      return alert(cue(goal.at,'部署'+name,text[type]))
    }
    if(a.prefs.dockHidden)return gun?alert(cue('dockToggle','展开设施','指挥官！侦测到西侧敌袭！点「展开设施」，我们需要机枪塔。')):dock()
    const text={
      mine:iron?'机枪塔亮起了红色叹号，弹药库还是空的！选「采矿机」，先为弹药厂开采赤铁矿。':'指挥官，我是工程副官岚。建造防线需要合金。请选下方的「采矿机」，我们先开采钛金矿。',
      foundry:'矿机就位！矿石还不能直接用。选下方的「合金炉」，把钛金矿炼成建造用的合金。',
      gun:'指挥官！侦测到西侧敌袭！虫群正从雾中逼近。请立刻选择「机枪塔」，守住核心。',
      ammo:'赤铁矿有了。选下方的「弹药厂」，为机枪塔生产弹药。',
      beacon:'红线伸向西侧迷雾，巢穴还藏在深处。请选「视野塔」，我们沿着路线向外侦察。'
    }
    return alert(cue('card-'+type,'选择'+name,text[type]))
  }
  const plant=iron?'弹药厂':'合金炉'
  if(!a.underground){
    if(a.prefs.dockHidden)return dock()
    return cue('pipeLayer','进入地下',iron?'再选「地下管线」。这次我们要把赤铁矿送到弹药厂，再把弹药送回核心。':'还得把矿石运过去。选生产设施里的「地下管线」，我们到地下接通矿机和合金炉。')
  }
  if(a.erasing)return cue('pipeRemove','退出拆管','现在是拆管模式。再点一次「拆管」，切回铺设。')
  const from=a.pipeAnchor??a.drag?.pipeStart
  const returning=goal.to===HOME
  if(from==null){
    return returning
      ?cue(goal.from,'回传起点','原料有着落了。点「'+plant+'」下方的接口，准备接出成品。')
      :cue(goal.from,'管线起点','点一下发光的圆环，选「'+(iron?'赤铁矿':'钛金矿')+'采矿机」的接口做起点。')
  }
  if(from===goal.from){
    return returning
      ?cue(HOME,'接回核心','已选中'+plant+'。再点「核心基地」，把'+(iron?'弹药':'合金')+'送回仓库。')
      :cue(goal.to,'接入'+plant,'再点「'+plant+'」的接口。接通这段管线，矿石就能送进厂里。')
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
  const inactive=!cue||cue.target==null||a.modal||a.watch||a.panel||a.prefs.folded||
    (a.selected!=null&&!(a.selected===HOME&&cue.target==='upgrade'))
  if(inactive){
    if(!box.hidden)box.hidden=true
    if(!back.hidden)back.hidden=true
    return
  }
  const {target,caption}=cue
  if(box.dataset.target!==String(target))box.dataset.target=String(target)
  const onMap=typeof target==='number'
  const nav=hud.width<770?134:75
  const {width,height,x,y}=targetBox(a,hud,target)
  if(onMap){
    // Never move the player's camera on a new order. Offer a locate button
    // when the centre or its immediate tap area is hidden behind the HUD.
    const covered=()=>{
      const r=Math.max(10,Math.min(21,width*hud.scale*.27))
      for(const dx of [-r,0,r])for(const dy of [-r,0,r]){
        if(document.elementFromPoint(x*hud.scale+dx,y*hud.scale+dy)!==a.canvas)return true
      }
      return false
    }
    if(x<10||x>hud.width-10||y<nav+8||y>hud.height-10||covered()){
      box.hidden=true
      back.hidden=false
      back.firstElementChild.style.transform='rotate('+Math.atan2(y-hud.height*.45,x-hud.width*.5)+'rad)'
      return
    }
  }
  box.hidden=false
  back.hidden=true
  box.classList.toggle('onMap',onMap)
  box.classList.toggle('below',y-height*.5<nav+48||onMap&&a.underground&&target!==HOME&&y+height*.5<hud.height-345)
  Object.assign(box.style,{width:width+'px',height:height+'px',left:x+'px',top:y+'px'})
  const label=box.firstElementChild
  if(label.textContent!==caption)label.textContent=caption
  label.style.left=(width/2+clamp(x,69,hud.width-69)-x)+'px'
}
