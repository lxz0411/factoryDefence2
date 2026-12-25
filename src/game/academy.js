import {idOf as at,X,Z,HOME,CORE,TOTAL,TYPES,levelCost} from './data.js'
import {visionFor} from './map.js'

// A small rectangular arena uses the same world coordinates and nine core
// sockets as the basin. Outside cells never belong to the navigation field.
export const PASS={left:-4,right:4,top:-14,bottom:2}
export const GATE={i:at(0,-13),x:0,z:-13,dir:'北',code:'N',start:1}
export const POSTS={
  gun:at(1,-5),iron:at(-3,-1),ammo:at(-2,-1),
  titanium:at(-2,-3),foundry:at(-1,-3),crystal:at(3,-2),
  beacon:at(1,-8),gaps:[at(0,-7),at(0,-4)]
}
export const RANGE_POSTS={
  iron:at(-3,-1),ammo:at(-2,-1),crystal:at(3,-1),power:at(2,-1),
  gun:at(1,-5),arc:at(-1,-5),mortar:at(2,-3),rail:at(-1,-2)
}
export const LESSON_NAMES={academy:'北境隘口',range:'双脊峡谷'}
export const MATERIALS=TYPES.mine.cost+TYPES.foundry.cost
// Two segments for the first line leave five alloy, short of a gun refit.
// The emergency shipment pays for the second mine and furnace only.
export const INTAKE=TYPES.gun.cost+TYPES.mine.cost+TYPES.ammo.cost+2+5
export function inPass(i){
  return X(i)>=PASS.left&&X(i)<=PASS.right&&Z(i)>=PASS.top&&Z(i)<=PASS.bottom
}
export function passTerrain(range=false){
  const a=Array.from({length:TOTAL},(_,i)=>inPass(i)?null:'outside')
  a[GATE.i]='nest'
  if(range){
    for(const key of ['iron','crystal'])a[RANGE_POSTS[key]]=key
    for(const side of [-1,1]){
      for(const z of [-3,-4,-6,-7])a[at(4*side,z)]='ridge'
      for(const z of [-4,-5,-7])a[at(3*side,z)]='ridge'
      a[at(2*side,-7)]='ridge'
    }
    return a
  }
  for(const key of ['iron','titanium','crystal'])a[POSTS[key]]=key
  for(let x=-4;x<=4;x++){
    if(x!==0&&x!==-4)a[at(x,-7)]='ridge'
    if(x!==0&&x!==4)a[at(x,-4)]='ridge'
  }
  return a
}
export function passVision(buildings){
  // Both ridges are in range of the core. Only connected beacons extend
  // coverage into the northern fog, just as in the campaign.
  const seen=visionFor(buildings,-1,8.25)
  for(let i=0;i<TOTAL;i++)if(!inPass(i))seen[i]=0
  return seen
}
export function passWave(wave){
  const count=[0,6,16,1][wave],interval=[0,1.06,.62,0][wave]
  const type=wave===3?'queen':'crawler'
  const list=Array.from({length:count},(_,k)=>({
    type,source:GATE.i,t:k*interval,v:1,offset:wave===2?(k%3-1)*.17:0
  }))
  return {wave,sources:[GATE],list,count,span:(count-1)*interval,mix:{[type]:count},hpFactor:wave===3?.21:1}
}
export function rangeWave(wave){
  const list=[],mix={}
  function deploy(type,t,offset=0){
    list.push({type,source:GATE.i,t,v:1,offset})
    mix[type]=(mix[type]||0)+1
  }
  if(wave===1)for(let j=0;j<5;j++)deploy('crawler',j*1.5)
  if(wave===2)for(let j=0;j<3;j++)deploy('brute',j*3.75)
  if(wave===3)for(let j=0;j<5;j++){
    const time=j*7
    deploy('brute',time,-.12)
    deploy('brute',time+.45,.12)
    for(let k=0;k<6;k++)deploy('swift',time+.6+.18*k,.22*(k%3-1))
  }
  // Give the level-one rail two cycles per group. These values affect only
  // the exercises, where construction and the weapon loadout are prescribed.
  return {wave,sources:[GATE],list,count:list.length,span:list.at(-1).t,mix,hpFactor:[0,1,.6,.9][wave]}
}
export function canRefit(g,i){
  return i===POSTS.gun&&['estimate','upgrade','elite'].includes(g.lesson)
}
export function academyGoal(g,buildings=g.buildings){
  const p=POSTS
  const place=(tool,at,title)=>({tool,at,title})
  const link=(from,to,title)=>({tool:'pipe',from,to,title})
  const info=(title,at)=>({title,at})
  if(g.mode==='range'){
    const q=RANGE_POSTS
    switch(g.lesson){
      case 'munitions':case 'energy':{
        const ammo=g.lesson==='munitions',ore=ammo?'iron':'crystal',plant=ammo?'ammo':'power'
        const oreName=ammo?'赤铜矿':'蓝晶矿',item=ammo?'弹药':'电能'
        if(!buildings.has(q[ore]))return place('mine',q[ore],'开采'+oreName)
        const factory=buildings.get(q[plant])
        if(!factory)return place(plant,q[plant],'建造'+TYPES[plant].name)
        if(!factory.fed)return link(q[ore],q[plant],'输送'+oreName)
        if(!factory.route.length)return link(q[plant],HOME,'接入核心')
        return info('等待'+item+'入库')
      }
      case 'ballistics':return place('gun',q.gun,'部署机枪塔')
      case 'electric':return place('arc',q.arc,'部署电弧塔')
      case 'salvo':return buildings.has(q.mortar)?place('rail',q.rail,'部署磁轨炮'):place('mortar',q.mortar,'部署榴弹炮')
      case 'ready':return info('迎战先锋')
      case 'armor':return info('重甲来袭')
      case 'detour':return info('迎战重甲虫')
      case 'types':return info('识别双抗')
      case 'last':return info('混合虫潮')
      case 'battle':return info(['','迎击先锋','击穿重甲','交叉火力'][g.wave])
      case 'complete':return info('峡谷已肃清')
    }
  }
  const b=buildings.get(p.gun)
  switch(g.lesson){
    case 'opening':
      if(!b)return place('gun',p.gun,'守住北隘')
      if(!buildings.has(p.iron))return place('mine',p.iron,'开采赤铜矿')
      if(!buildings.has(p.ammo))return place('ammo',p.ammo,'建造弹药厂')
      if(!buildings.get(p.ammo).fed)return link(p.iron,p.ammo,'输送赤铜矿')
      if(!buildings.get(p.ammo).route.length)return link(p.ammo,HOME,'接入核心弹药库')
      return info('等待弹药入库')
    case 'supply':return info('全线供弹')
    case 'estimate':return info('检查升级费用',p.gun)
    case 'shortage':return info('合金不足')
    case 'alloy':
      if(!buildings.has(p.titanium))return place('mine',p.titanium,'开采钛金矿')
      if(!buildings.has(p.foundry))return place('foundry',p.foundry,'建造合金炉')
      if(!buildings.get(p.foundry).fed)return link(p.titanium,p.foundry,'输送钛金矿')
      if(!buildings.get(p.foundry).route.length)return link(p.foundry,HOME,'运回合金')
      return info('合金冶炼中')
    case 'forged':return info('合金到位')
    case 'upgrade':return info(b?.upgrade?'机枪塔施工中':'升级机枪塔',p.gun)
    case 'ready':return info('迎战第一波')
    case 'battle':return info(['','扼守直道','迂回拦截','迎战巢母'][g.wave])
    case 'scout':return place('beacon',p.beacon,'侦察北侧雾区')
    case 'located':return info('锁定虫巢',GATE.i)
    case 'gaps':return place('wall',p.gaps.find(i=>!buildings.has(i)),'封住岩隙')
    case 'detour':return info('防线成形')
    case 'elite':return info(b?.upgrade?'机枪塔施工中':b?.level===3?'选择首次特化':'高威胁目标',p.gun)
    case 'last':return info('迎战巢母')
    case 'complete':return info('北隘守住了')
    default:throw Error('未知的北隘任务')
  }
}

export function academyPipe(g,path,erase){
  const {tool,from,to}=academyGoal(g)
  if(erase||tool!=='pipe')return '按当前指令完成部署'
  const dest=i=>to===HOME?CORE.includes(i):i===to
  if(!((path[0]===from&&dest(path.at(-1)))||(path.at(-1)===from&&dest(path[0]))))return '请连接高亮的两个接口'
  const end=to===HOME?at(Math.max(-1,Math.min(1,X(from))),Math.max(-1,Math.min(1,Z(from)))):to
  if(path.length!==1+Math.abs(X(from)-X(end))+Math.abs(Z(from)-Z(end)))return '请直接连接两个接口'
  return null
}

export function changeOrder(g,lesson){
  if(g.lesson===lesson)return
  g.lesson=lesson
  g.revision++
  g.emit('order',{lesson})
}
export function nextOrder(g){
  switch(g.lesson){
    case 'armor':return changeOrder(g,'energy')
    case 'types':return changeOrder(g,'salvo')
    case 'supply':return changeOrder(g,'estimate')
    case 'shortage':
      g.credit('metal',MATERIALS)
      return changeOrder(g,'alloy')
    case 'forged':return changeOrder(g,'upgrade')
    case 'located':return changeOrder(g,g.count('wall')===2?'detour':'gaps')
    case 'ready':case 'detour':case 'last':return g.startWave()
  }
}
export function checkOrders(g){
  if(g.mode==='range'){
    if(g.lesson==='munitions'&&g.stock.ammo>=TYPES.ammo.amount)changeOrder(g,'ballistics')
    if(g.lesson==='energy'&&g.stock.power>=TYPES.power.amount)changeOrder(g,'electric')
    return
  }
  if(g.lesson==='opening'&&g.stock.ammo>=TYPES.ammo.amount)changeOrder(g,'supply')
  // Once both machines and the return pipe exist, only delivered batches
  // can raise the remaining two alloy to the price of the first refit.
  if(g.lesson==='alloy'&&g.smelting&&g.stock.metal>=levelCost(g.guns[0]))changeOrder(g,'forged')
}
export function afterBuild(g){
  if(g.mode==='range'){
    const p=RANGE_POSTS
    if(g.lesson==='ballistics'&&g.buildings.has(p.gun))changeOrder(g,'ready')
    if(g.lesson==='electric'&&g.buildings.has(p.arc))changeOrder(g,'detour')
    if(g.lesson==='salvo'&&g.buildings.has(p.rail))changeOrder(g,'last')
    return
  }
  if(g.lesson==='scout'&&g.seen[GATE.i])changeOrder(g,'located')
  if(g.lesson==='gaps'&&g.count('wall')===2)changeOrder(g,'detour')
}
export function afterWave(g){
  changeOrder(g,(g.mode==='range'?['','armor','types','complete']:['','scout','elite','complete'])[g.wave])
}
