import {idOf as at,X,Z,HOME,CORE,TOTAL,TYPES,levelCost} from './data.js'
import {visionFor} from './map.js'
import {catalog} from '../config/catalog.js'

// A small rectangular arena uses the same world coordinates and nine core
// sockets as the basin. Outside cells never belong to the navigation field.
export const PASS=catalog.pass
export const GATE={i:at(catalog.gate.x,catalog.gate.z),...catalog.gate}
const postsFor=({ridge,...posts})=>Object.fromEntries(Object.entries(posts).map(([key,p])=>[key,at(...p)]))
const {gapA,gapB,...stations}=postsFor(catalog.posts.academy)
export const POSTS={...stations,gaps:[gapA,gapB]}
export const RANGE_POSTS=postsFor(catalog.posts.range)
export const LESSON_NAMES={academy:catalog.stages.academy.name,range:catalog.stages.range.name}
// Derive the lesson budget from the same coordinates and costs as a player.
// Preserve the shortfall even after tuning the gun or moving a factory.
function linePrice(ore,factory){
  const feed=Math.abs(X(ore)-X(factory))+Math.abs(Z(ore)-Z(factory))
  const back=Math.max(0,Math.abs(X(factory))-1)+Math.max(0,Math.abs(Z(factory))-1)
  return (feed+back)*catalog.rules.pipePrice
}
const reserve=Math.max(0,Math.min(catalog.rules.trainingReserve,levelCost({type:'gun',level:1})-1))
export const INTAKE=TYPES.gun.cost+TYPES.mine.cost+TYPES.ammo.cost+linePrice(POSTS[catalog.recipes.ammo.input],POSTS.ammo)+reserve
export const MATERIALS=TYPES.mine.cost+TYPES.foundry.cost+Math.max(0,linePrice(POSTS[catalog.recipes.foundry.input],POSTS.foundry)-reserve)
export function inPass(i){
  return X(i)>=PASS.left&&X(i)<=PASS.right&&Z(i)>=PASS.top&&Z(i)<=PASS.bottom
}
export function passTerrain(range=false){
  const a=Array.from({length:TOTAL},(_,i)=>inPass(i)?null:'outside')
  a[GATE.i]='nest'
  const layout=range?catalog.posts.range:catalog.posts.academy
  for(const key of Object.keys(catalog.ores))if(layout[key])a[at(...layout[key])]=key
  for(const p of layout.ridge)a[at(...p)]='ridge'
  return a
}
export function passVision(buildings){
  // Both ridges are in range of the core. Only connected beacons extend
  // coverage into the northern fog, just as in the campaign.
  const seen=visionFor(buildings,-1,catalog.rules.trainingVision)
  for(let i=0;i<TOTAL;i++)if(!inPass(i))seen[i]=0
  return seen
}
function exercise(mode,wave){
  const {groups,gap,hpFactor,packs}=catalog.exercises[mode][wave-1]
  const list=[],mix={}
  for(let j=0;j<groups;j++){
    for(const pack of packs){
      const {type,at,count,interval,offset,spread}=pack
      mix[type]=(mix[type]||0)+count
      for(let k=0;k<count;k++){
        list.push({type,source:GATE.i,t:j*gap+at+k*interval,v:1,offset:offset+spread*(k%3-1)})
      }
    }
  }
  list.sort((a,b)=>a.t-b.t)
  return {wave,sources:[GATE],list,count:list.length,span:list.at(-1).t,mix,hpFactor}
}
export const passWave=wave=>exercise('academy',wave)
export const rangeWave=wave=>exercise('range',wave)
export function canRefit(g,i){
  return i===POSTS.gun&&['estimate','upgrade','elite'].includes(g.lesson)
}
export function academyGoal(g,buildings=g.buildings){
  const p=POSTS,q=RANGE_POSTS,range=g.mode==='range'
  const info=(script,at)=>({script,title:catalog.tutorial[script].title,at})
  const place=(script,tool,at)=>({...info(script,at),tool})
  const link=(from,to,plant)=>{
    const recipe=catalog.recipes[plant],script=to===HOME?'return':'feed'
    const title=catalog.tutorial[script].title.replaceAll('{ore}',catalog.stock[recipe.input].name)
      .replaceAll('{item}',catalog.stock[recipe.output].name).replaceAll('{plant}',TYPES[plant].name)
    return {script,tool:'pipe',from,to,title,plant}
  }
  const line=(cells,plant,mineOrder,plantOrder,delivery)=>{
    const ore=catalog.recipes[plant].input
    if(!buildings.has(cells[ore]))return place(mineOrder,'mine',cells[ore])
    const machine=buildings.get(cells[plant])
    if(!machine)return place(plantOrder,plant,cells[plant])
    if(!machine.fed)return link(cells[ore],cells[plant],plant)
    if(!machine.route.length)return link(cells[plant],HOME,plant)
    return info(delivery)
  }
  if(g.lesson==='battle')return info((range?'rangeWave':'passWave')+g.wave)
  if(range){
    switch(g.lesson){
      case 'munitions':return line(q,'ammo','rangeIron','rangeAmmo','loadingAmmo')
      case 'energy':return line(q,'power','rangeCrystal','rangePower','loadingPower')
      case 'ballistics':return place('rangeGun','gun',q.gun)
      case 'electric':return place('rangeArc','arc',q.arc)
      case 'salvo':return buildings.has(q.mortar)?place('rangeRail','rail',q.rail):place('rangeMortar','mortar',q.mortar)
      case 'ready':return info('rangeReady')
      case 'armor':return info('armor')
      case 'detour':return info('rangeDetour')
      case 'types':return info('types')
      case 'last':return info('rangeLast')
      case 'complete':return info('rangeComplete')
      default:throw Error('未知的峡谷任务 '+g.lesson)
    }
  }
  const b=buildings.get(p.gun)
  switch(g.lesson){
    case 'opening':
      if(!b)return place('passGun','gun',p.gun)
      return line(p,'ammo','passIron','passAmmo','loadingAmmo')
    case 'supply':case 'shortage':case 'forged':return info(g.lesson)
    case 'estimate':return info('estimate',p.gun)
    case 'alloy':return line(p,'foundry','passTitanium','passFoundry','loadingMetal')
    case 'upgrade':return info(b?.upgrade?'refitting':'upgrade',p.gun)
    case 'ready':return info('passReady')
    case 'scout':return place('passBeacon','beacon',p.beacon)
    case 'located':return info(['located','locatedOne','locatedBoth'][g.count('wall')],GATE.i)
    case 'gaps':return place(buildings.has(p.gaps[0])?'passWallTwo':'passWall','wall',p.gaps.find(i=>!buildings.has(i)))
    case 'detour':return info('passDetour')
    case 'elite':return info(b?.upgrade?'refitting':b?.level===catalog.tiers[0]?'specialize':'elite',p.gun)
    case 'last':return info('passLast')
    case 'complete':return info('passComplete')
    default:throw Error('未知的北隘任务 '+g.lesson)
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
  // can raise the reserve to the price of the first refit.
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
