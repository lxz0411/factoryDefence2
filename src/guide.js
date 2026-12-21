import {HOME,TYPES,X,Z,clamp,levelCost} from './game/data.js'
import {POSTS,MATERIALS,GATE} from './game/academy.js'
import {objective} from './game/sim.js'
import {PIPE_PLANE} from './view/transport.js'

// The order follows the machines, their real ports and their delivered
// inventory. Screens and cancelled tools never advance the lesson.
export function guideCue(a,goal=objective(a.game)){
  const g=a.game
  if(!g.teaching)return null
  const cue=(target,caption,text,advance,alert=false)=>({target,caption,text,advance,alert})
  const b=g.guns[0],at=goal.at
  const iron=g.lesson==='opening'
  const wall=g.lesson==='gaps'
  const plant=iron?'弹药厂':'合金炉',ore=iron?'赤铁矿':'钛金矿'
  const combat=['ready','detour','last'].includes(g.lesson)
  if(a.paused&&(combat||g.lesson==='battle'||b?.upgrade||(!goal.tool&&(iron||g.lesson==='alloy'))))
    return cue('pauseNote','恢复行动','时间已暂停。点「战术暂停」继续，生产、施工和战斗也会随之恢复。')
  if(a.underground&&goal.tool!=='pipe')return cue('surface','返回地表','管线接通了。点「返回地表」，我们去看看'+plant+'的运转情况。')
  if(g.lesson==='battle'){
    return cue(null,'',[
      '',
      '它们正沿着「直道」逼近。看，敌人一旦进入射程，机枪塔就会自动开火。',
      '虫群被迫穿过整条岩廊。它们绕路的这段时间，机枪塔可以多打好几轮。',
      '「巢母」现身了！它的甲壳能抵挡部分子弹。看看新装上的特化能发挥多大作用。'
    ][g.wave],null,g.wave===3)
  }
  if(g.lesson==='supply')return cue('stock-ammo','核心弹药库','第一批弹药入库了！核心会把「弹药」自动分配给所有使用实弹的防御塔。现在来检查机枪塔的升级费用。','检查机枪塔')
  if(g.lesson==='shortage')return cue('stock-metal','合金不足','升级要「'+levelCost(b)+' 合金」，仓库只剩 '+g.stock.metal+'。我调来了一批建材，刚好够建矿机和合金炉。我们自己炼合金。','接收 '+MATERIALS+' 合金')
  if(g.lesson==='forged')return cue('stock-metal','合金入库','有合金了！「建造设施和防御塔、升级设备、修复核心」都要用到它。现在可以给机枪塔升级了。','返回升级')
  if(['estimate','upgrade','elite'].includes(g.lesson)){
    const elite=g.lesson==='elite',estimate=g.lesson==='estimate'
    if(b.upgrade)return cue(null,'','机枪塔正在施工。升级期间它会「暂停射击」，尽量把施工安排在两波敌人之间。')
    if(a.selected!==POSTS.gun)return cue(POSTS.gun,'选中机枪塔',estimate
      ?'点一下刚才建好的「机枪塔」，在设备面板里查看升级费用。'
      :elite?'最后一波发现高威胁目标，精英「巢母」！点选机枪塔，'+(b.level===3?'给它装上特化。':'升到 3 级，解锁第一次特化。')
      :'点选「机枪塔」，用刚炼好的合金加强火力。',null,elite)
    if(b.level===3)return cue('skillOptions','选择一项特化','两种特化都能迎战巢母。「五连速射」增加每轮弹数，「钨芯穿甲」无视护甲。选一项装上吧。')
    return cue('upgrade','升级机枪塔',estimate
      ?'点一下底部的「升至 Lv.2」，看看我们还缺多少材料。'
      :'点击「升至 Lv.'+(b.level+1)+'」。升级会占用施工时间，完工后才能开火。')
  }
  if(g.lesson==='ready')return cue(null,'','机枪塔已升到 2 级。北面岩壁留下了一条「笔直的通道」，虫群会从这里直冲核心。准备好就迎战！','迎击第一波')
  if(g.lesson==='located'){
    const count=g.count('wall')
    const plan=count===2?'两道防护墙正好挡住了它们的去路。':'我们可以用「防护墙」堵住'+(count?'剩下的缺口':'这两处缺口')+'，逼它们绕路。'
    return cue(at,'北侧虫巢','找到虫巢了！看，它正对着两排岩石的缺口。下一波有「'+g.plan.count+' 只」敌人。'+plan,count===2?'查看防线':'布置防护墙')
  }
  if(g.lesson==='detour')return cue(null,'','两处缺口都堵住了！路线从「12 格」延长到「'+g.field[GATE.i]+' 格」。虫群要绕过两排岩石，我们有更充足的时间开火了。','迎击第二波')
  if(g.lesson==='last')return cue(null,'','特化已就绪！北部虫巢传来一阵强烈的震动。指挥官，准备迎战最后一波！','迎战巢母',true)
  if(g.lesson==='complete')return cue(null,'','巢母已被击退，北隘安全了！指挥官，灰烬盆地的防线就交给您了。','前往灰烬盆地')
  if(!goal.tool)return cue(null,'',iron?'赤铁矿正送往弹药厂。等第一批弹药沿着「回传管线」进入核心，炮塔就有弹药可用了。'
    :'合金炉开工了。每批「2 份钛金矿」能炼成 3 合金。等仓库攒够 '+levelCost(b)+' 合金，我们就去升级。')
  if(a.prefs.dockHidden&&a.tool!==goal.tool&&!a.underground)return cue('dockToggle','展开设施','点「展开设施」，我把接下来要用的设备标出来了。')
  if(goal.tool==='pipe'){
    if(!a.underground)return cue('pipeLayer','地下管线','选择「地下管线」，把'+ore+'从采矿机送到'+plant+'，再把成品送进核心。')
    const anchor=a.pipeAnchor??a.drag?.pipeStart
    const back=goal.to===HOME
    if(anchor==null)return cue(goal.from,'管线起点',back?'点击「'+plant+'」的发光接口，铺设成品回传管。':'点击「'+ore+'采矿机」下方的发光接口，选定管线起点。')
    if(anchor===goal.from)return cue(goal.to,back?'接回核心':'接入'+plant,back?'点击「核心基地」，让'+(iron?'弹药':'合金')+'沿管线送回仓库。':'再点「'+plant+'」的发光接口，把矿石送进工厂。')
    return cue(goal.from,'接通管线','反过来接也可以。点一下另一端发光的接口。')
  }
  const name=TYPES[goal.tool].name
  if(a.tool===goal.tool){
    const text={
      gun:'点击两排岩石之间的「高亮空地」。机枪塔能从这里覆盖中间的直道。',
      mine:iron?'点击「橙色的赤铁矿」，放下采矿机。':'点击金黄色的「钛金矿」，放下第二台采矿机。',
      ammo:'点击矿机和核心之间的「空地」，建一座弹药厂。',
      foundry:'点击钛金矿机旁的「空地」，建一座合金炉。',
      beacon:'点击北侧雾边的「高亮空地」。视野塔能驱散周围的迷雾，让我们看清虫群从哪里来。',
      wall:g.count('wall')?'再封住「靠近核心」的缺口。两排岩石的外侧各有一条通道，虫群可以绕行。':'先点「靠近虫巢」的那排岩石正中的缺口，筑起第一段墙。留意红线怎么变。'
    }
    return cue(at,wall?'封住缺口':'部署'+name,text[goal.tool])
  }
  const text={
    gun:'指挥官，我是工程副官岚。北侧雾区侦测到虫群，正向核心逼近！请先选择「机枪塔」。',
    mine:iron?'机枪塔上亮起了红色叹号，它还没有弹药。选「采矿机」，我们先开采赤铁矿。':'选择「采矿机」。这次要开采炼制合金的钛金矿。',
    ammo:'光有矿石还不能开火。选择「弹药厂」，把赤铁矿加工成子弹。',
    foundry:'有钛金矿了。选「合金炉」，用它把矿石炼成合金。',
    beacon:'第一波守住了，指挥官！虫群是从北侧的雾里冲出来的。选「视野塔」，我们去找出虫巢的位置。',
    wall:g.count('wall')?'选「防护墙」，封住靠近核心的最后一处缺口。':'选「防护墙」，先堵靠近虫巢的缺口，再堵靠近核心的缺口。留意红色路线的变化。'
  }
  return cue('card-'+goal.tool,'选择'+name,text[goal.tool],null,goal.tool==='gun')
}

export function targetBox(a,hud,target){
  const w=a.world,s=hud.scale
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
  const a=hud.app,cue=hud.cue,box=document.getElementById('focusTarget')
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
  if(onMap&&document.elementFromPoint(x*hud.scale,y*hud.scale)!==a.canvas){
    box.hidden=true
    edge.hidden=false
    edge.firstElementChild.style.transform='rotate('+Math.atan2(y-hud.height*.42,x-hud.width*.5)+'rad)'
    const msg=caption+'　·　'+(matchMedia('(pointer:coarse)').matches?'双指拖动地图':'中键拖动地图')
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
