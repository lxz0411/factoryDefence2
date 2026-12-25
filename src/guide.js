import {HOME,TYPES,X,Z,clamp,levelCost} from './game/data.js'
import {POSTS,GATE} from './game/academy.js'
import {guideKey} from './game/progress.js'
import {objective} from './game/sim.js'
import {PIPE_PLANE} from './view/transport.js'

// A delivery, refit or wave can finish while its commentary is still being
// read. Only the following player order needs to wait. Store one stable ID,
// not the translated text, so a reload can render the same line again.
function liveLine(g){
  if(g.guideRead===guideKey(g))return null
  if(g.lesson==='battle'){
    const type=['','crawler','brute','swift'][g.wave]
    return g.mode==='academy'||g.sightings[type]?guideKey(g):null
  }
  if(g.guns[0]?.upgrade)return guideKey(g)
  if(['opening','munitions','energy','alloy'].includes(g.lesson)&&!objective(g).tool)return guideKey(g)
  return null
}
export function rememberLine(g){
  if(g.teaching)g.guidePending??=liveLine(g)
}
export function acknowledgeLine(g,key){
  if(!key||key!==g.guidePending)return false
  g.guideRead=key
  g.guidePending=null
  return true
}

// The order follows the machines, their real ports and their delivered
// inventory. Screens and cancelled tools never advance the lesson.
export function guideCue(a,goal=objective(a.game)){
  const g=a.game
  if(!g.teaching)return null
  const cue=(target,caption,text,advance=false,alert=false)=>({target,caption,text,advance,alert})
  const readKey=g.guidePending??liveLine(g)
  const note=(title,text,alert=false)=>({...cue(null,'',text,true,alert),title,readKey})
  const b=g.guns[0],at=goal.at
  const range=g.mode==='range',iron=g.lesson==='opening'||g.lesson==='munitions'
  const wall=g.lesson==='gaps'
  const plant=iron?'弹药厂':range?'发电站':'合金炉',ore=iron?'赤铜矿':range?'蓝晶矿':'钛金矿'
  const combat=['ready','detour','last'].includes(g.lesson)
  if(a.underground&&goal.tool!=='pipe')return cue('surface','返回地表','管线接通了。点「返回地表」，我们去看看生产线的运转情况。')
  const timed=g.lesson==='battle'||b?.upgrade||(!goal.tool&&(iron||g.lesson==='alloy'||g.lesson==='energy'))
  if(a.paused&&(combat||timed))
    return cue('pauseNote','恢复行动','时间已暂停。点「战术暂停」继续，生产、施工和战斗也会随之恢复。')
  if(readKey){
    const [lesson,wave]=readKey.split(':')
    if(lesson==='opening'||lesson==='munitions')return note('等待弹药入库','赤铜矿送往弹药厂后，第一批弹药会沿「回传管线」进入核心，供炮塔使用。')
    if(lesson==='alloy')return note('合金冶炼中','合金炉开工了。每批「2 份钛金矿」能炼成 3 合金。攒够 '+levelCost(b)+' 合金，就能升级机枪塔。')
    if(lesson==='energy')return note('等待电能入库','蓝晶矿送到发电站后，首批「电能」会沿管线回到核心，给电弧塔供电。')
    if(lesson==='upgrade'||lesson==='elite')return note('机枪塔施工中','升级期间机枪塔会「暂停射击」，尽量把施工安排在两波敌人之间。')
    if(lesson==='battle'&&range){
      if(wave==='1')return {...cue('contacts','查看敌人情报','点右侧带「红色叹号」的噬铁虫头像，查看它的特性和抗性。'),title:'迎击先锋',readKey}
      if(wave==='2')return note('击穿重甲','厚甲能挡住子弹，电弧却能直击甲壳之下。银盾越多，换用「法术火力」就越有效。')
      return note('交叉火力','疾行兽有「三面蓝盾」。满血时它能扛住一发磁轨炮，榴弹却能一炮打掉一群！')
    }
    if(lesson==='battle'){
      if(wave==='1')return note('扼守直道','它们沿着「直道」逼近。敌人一旦进入射程，机枪塔就会自动开火。')
      if(wave==='2')return note('迂回拦截','虫群被迫穿过整条岩廊。它们绕路的这段时间，机枪塔可以多打好几轮。')
      return note('迎战巢母','「巢母」现身了！它的甲壳能抵挡部分子弹。看看新装上的特化能发挥多大作用。',true)
    }
  }
  if(timed)return null
  if(range){
    switch(g.lesson){
      case 'ready':return cue(null,'','第一队是没有抗性的「噬铁虫」。观察机枪塔的短点射，看看它们能跑多远。',true)
      case 'armor':return cue(null,'','接下来是「重甲虫」！三面银盾代表高物抗，子弹很难打穿它的外壳。我们得用电弧绕过这层甲。',true,true)
      case 'detour':return cue(null,'','电弧塔已接入电网。重甲虫的「法抗为零」，这次让它们尝尝放电的滋味！',true)
      case 'types':return cue(null,'','记住这两组搭配。「机枪塔、榴弹炮」消耗弹药，造成物理伤害。「电弧塔、磁轨炮」消耗电能，造成法术伤害。',true)
      case 'last':return cue(null,'','银盾挡实弹，蓝盾挡法术。让榴弹覆盖成群的疾行兽，再用磁轨炮贯穿重甲虫。指挥官，准备迎敌！',true,true)
      case 'complete':return cue(null,'','峡谷守住了！两次训练都已完成。指挥官，您可以前往「灰烬盆地」接管防线了。',true)
    }
  }
  if(g.lesson==='supply')return cue('stock-ammo','核心弹药库','第一批弹药入库了！核心会把「弹药」自动分配给所有使用实弹的防御塔。现在来检查机枪塔的升级费用。',true)
  if(g.lesson==='shortage')return cue('stock-metal','合金不足','升级要「'+levelCost(b)+' 合金」，仓库只剩 '+g.stock.metal+'。我调来了一批建材，刚好够建矿机和合金炉。我们自己炼合金。',true)
  if(g.lesson==='forged')return cue('stock-metal','合金入库','有合金了！「建造设施和防御塔、升级设备、修复核心」都要用到它。现在可以给机枪塔升级了。',true)
  if(['estimate','upgrade','elite'].includes(g.lesson)){
    const elite=g.lesson==='elite',estimate=g.lesson==='estimate'
    if(a.selected!==POSTS.gun)return cue(POSTS.gun,'选中机枪塔',estimate
      ?'点一下刚才建好的「机枪塔」，在设备面板里查看升级费用。'
      :elite?'最后一波发现高威胁目标，精英「巢母」！点选机枪塔，'+(b.level===3?'给它装上特化。':'升到 3 级，解锁第一次特化。')
      :'点选「机枪塔」，用刚炼好的合金加强火力。',null,elite)
    if(b.level===3)return cue('skillOptions','选择一项特化','两种特化都能迎战巢母。「五连速射」增加每轮弹数，「钢化弹链」缩短射击间隔。选一项装上吧。')
    return cue('upgrade','升级机枪塔',estimate
      ?'点一下底部的「升至 Lv.2」，看看我们还缺多少材料。'
      :'点击「升至 Lv.'+(b.level+1)+'」。升级会占用施工时间，完工后才能开火。')
  }
  if(g.lesson==='ready')return cue(null,'','机枪塔已升到 2 级。北面岩壁留下了一条「笔直的通道」，虫群会从这里直冲核心。准备好就迎战！',true)
  if(g.lesson==='located'){
    const count=g.count('wall')
    const plan=count===2?'两道防护墙正好挡住了它们的去路。':'我们可以用「防护墙」堵住'+(count?'剩下的缺口':'这两处缺口')+'，逼它们绕路。'
    return cue(at,'北侧虫巢','找到虫巢了！看，它正对着两排岩石的缺口。下一波有「'+g.plan.count+' 只」敌人。'+plan,true)
  }
  if(g.lesson==='detour')return cue(null,'','两处缺口都堵住了！路线从「12 格」延长到「'+g.field[GATE.i]+' 格」。虫群要绕过两排岩石，我们有更充足的时间开火了。',true)
  if(g.lesson==='last')return cue(null,'','特化已就绪！北部虫巢传来一阵强烈的震动。指挥官，准备迎战最后一波！',true,true)
  if(g.lesson==='complete')return cue(null,'','巢母已被击退，北隘安全了！指挥官，今天的基础训练到此结束。',true)
  if(a.prefs.dockHidden&&a.tool!==goal.tool&&!a.underground)return cue('dockToggle','展开设施','点「展开设施」，我把接下来要用的设备标出来了。')
  if(goal.tool==='pipe'){
    if(!a.underground)return cue('pipeLayer','地下管线','选择「地下管线」，把'+ore+'从采矿机送到'+plant+'，再把成品送进核心。')
    const anchor=a.pipeAnchor??a.drag?.pipeStart
    const back=goal.to===HOME
    if(anchor==null)return cue(goal.from,'管线起点',back?'点击「'+plant+'」的发光接口，铺设成品回传管。':'点击「'+ore+'采矿机」下方的发光接口，选定管线起点。')
    if(anchor===goal.from)return cue(goal.to,back?'接回核心':'接入'+plant,back?'点击「核心基地」，让'+(iron?'弹药':range?'电能':'合金')+'沿管线送回仓库。':'再点「'+plant+'」的发光接口，把矿石送进工厂。')
    return cue(goal.from,'接通管线','反过来接也可以。点一下另一端发光的接口。')
  }
  const name=TYPES[goal.tool].name
  if(range){
    const orders={
      mine:iron?['指挥官，欢迎来到双脊峡谷。先选「采矿机」，让我们给防线备好弹药。','点击核心左侧的「赤铜矿」，部署采矿机。']
        :['电弧塔需要电能。选「采矿机」，这次去采集发光的蓝晶矿。','点击核心右侧的「蓝晶矿」，部署第二台采矿机。'],
      ammo:['选择「弹药厂」，把刚采出的赤铜矿制成弹药。','把弹药厂放在矿机和核心之间的「高亮空地」。'],
      power:['选「发电站」，把蓝晶矿转化成电能。','点击蓝晶矿机旁的「高亮空地」，建造发电站。'],
      gun:['弹药已入库！选「机枪塔」，它的实弹能对虫群造成物理伤害。','在峡谷右侧的「高亮空地」部署机枪塔，守住直道。'],
      arc:['电能已入库。选「电弧塔」，用法术伤害对付这批重甲虫。','把电弧塔放在机枪塔对面，两座塔就能同时攻击峡谷中的目标。'],
      mortar:['大群敌人来了！「疾行兽」有三面蓝盾，法抗很高。选「榴弹炮」，用物理爆炸成片消灭它们。','点击右侧空地部署「榴弹炮」，让爆炸覆盖密集的虫群。'],
      rail:['队伍里还有重甲虫。选「磁轨炮」，一道法术射束就能贯穿一整列敌人。','点击核心前的空地部署「磁轨炮」，让它沿着峡谷纵向开火。']
    }
    const placing=a.tool===goal.tool
    return cue(placing?at:'card-'+goal.tool,(placing?'部署':'选择')+name,orders[goal.tool][placing?1:0])
  }
  if(a.tool===goal.tool){
    const text={
      gun:'点击两排岩石之间的「高亮空地」。机枪塔能从这里覆盖中间的直道。',
      mine:iron?'点击「橙色的赤铜矿」，放下采矿机。':'点击金黄色的「钛金矿」，放下第二台采矿机。',
      ammo:'点击矿机和核心之间的「空地」，建一座弹药厂。',
      foundry:'点击钛金矿机旁的「空地」，建一座合金炉。',
      beacon:'点击北侧雾边的「高亮空地」。视野塔能驱散周围的迷雾，让我们看清虫群从哪里来。',
      wall:g.count('wall')?'再封住「靠近核心」的缺口。两排岩石的外侧各有一条通道，虫群可以绕行。':'先点「靠近虫巢」的那排岩石正中的缺口，筑起第一段墙。留意红线怎么变。'
    }
    return cue(at,wall?'封住缺口':'部署'+name,text[goal.tool])
  }
  const text={
    gun:'指挥官，我是工程副官岚。北侧雾区侦测到虫群，正向核心逼近！请先选择「机枪塔」。',
    mine:iron?'机枪塔上亮起了红色叹号，它还没有弹药。选「采矿机」，我们先开采赤铜矿。':'选择「采矿机」。这次要开采炼制合金的钛金矿。',
    ammo:'光有矿石还不能开火。选择「弹药厂」，把赤铜矿加工成子弹。',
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
