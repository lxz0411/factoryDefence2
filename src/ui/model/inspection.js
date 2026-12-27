import {catalog} from '../../config/catalog.js'
import {TYPES,BUGS,STOCK,HOME,MAX_HP,levelCost,maxLevelFor,rangeOf,volleyTime,CLEARABLE,
  ORES,DEPOT_SPACE,expandCapacity,productionFactor,facilityLimit,CORE_CAPACITY,CORE_BONUS} from '../../game/data.js'
import {canRefit} from '../../game/academy.js'
import {buildingMaxHp} from '../../game/structures.js'
import {storage,processor} from '../../game/pipes.js'
import {choicesFor,upgradeTime,burstSize,killsNeeded} from '../../game/skills.js'

const faults=new Set(['starved','empty','unlinked','return','waiting','unassigned','wreck'])
export function signalsFor(g,b,st=g.status(b)){
  if(st==='full')return ['full']
  const signals=[]
  if(st!=='wreck'&&choicesFor(b).length)signals.push('choice')
  if(st==='off')signals.push('idle')
  else if(faults.has(st))signals.push('fault')
  return signals
}
export function statusText(g,b,st=g.status(b)){
  const t=TYPES[b.type]
  return {
    unassigned:'未指定物资',
    unlinked:'未接通'+(TYPES[processor[b.output]]?.name||'工厂'),return:'缺少回传管线',
    wreck:'已摧毁 · 等待维修',off:'手动停机',upgrading:'升级停机',waiting:'下游工厂升级中',running:'生产中',
    full:t.input?'核心'+STOCK[b.output].name+'仓空间不足':'工厂原料仓已满',starved:'等待'+(t.input?STOCK[t.input].name:'原料'),
    empty:t.resource==='ammo'?'缺少弹药':'电能不足',cool:'冷却中',ready:'已就绪',online:'运作中'
  }[st]
}
export function inspectionTarget({game:g,panel,selected:i}){
  if(panel==='inventory'||panel==='wave')return {kind:panel}
  if(i===HOME)return {kind:'core',machine:true}
  if(i==null)return null
  const b=g.buildings.get(i)
  if(b){
    const tower=!!TYPES[b.type].resource,choosing=tower&&choicesFor(b).length>0
    if(g.guidePending&&choosing)return null
    return {kind:b.type,machine:true,b,tower,choosing}
  }
  const type=g.terrain[i],ore=catalog.ores[type],ground=g.terrainInfo[type]
  if(ore)return {kind:'ore',ore,i}
  if(!ground)return null
  const nest=type==='nest'&&g.nests.find(n=>n.i===i)
  return {kind:'terrain',ground,i,nest,steps:g.field[i],clearable:g.equipped('charge')&&CLEARABLE.includes(type)}
}

function factoryReadout(g,b,t){
  return {
    required:t.input?catalog.recipes[b.type].required:0,buffer:t.input?storage(b,g.coreLevel):0,
    efficiency:productionFactor(b.level),nextEfficiency:productionFactor(b.level+1),perMinute:Math.round(b.amount*60/b.cycle),
    destination:t.input?'核心基地':TYPES[processor[b.output]].name,
    route:!b.route.length?'待铺管':b.routes.length>1?b.routes.length+' 座':(b.route.length-1)+' 段'
  }
}
function depotReadout(g,b){
  const options=Object.entries(DEPOT_SPACE).map(([key,n])=>({key,space:expandCapacity(n*(b.legacyBins||1),g.coreLevel)}))
  return {options,space:options.find(o=>o.key===b.cargo)?.space??0}
}
export function storageRows(g){
  return Object.entries(STOCK).map(([key,item])=>{
    const cap=g.cap[key],amount=Math.floor(g.stock[key])
    return {key,item,cap,amount,transit:g.transit[key],fill:cap?Math.min(1,g.stock[key]/cap):0}
  })
}
export function unitReadout(g,b){
  const t=TYPES[b.type],work=b.upgrade,training=g.teaching
  const cost=levelCost(b),choices=choicesFor(b),limit=maxLevelFor(b,g.coreLevel)
  const maxed=b.level>=limit,canWork=b.hp>0&&!maxed&&choices.length===0
  const duration=upgradeTime(b),time=work?.remaining??duration
  const crosses=canWork&&g.nextIn!=null&&g.phase==='prep'&&time>g.nextIn+.001
  const st=g.status(b),crossing=crosses?Math.ceil(time-g.nextIn-1e-7):0
  const preview=canWork&&(!!t.resource||!training)
  const ore=b.type==='mine'?ORES[g.terrain[b.i]]:null
  return {
    b,t,limit,work,training,maxed,choices,cost,preview,duration,crossing,
    health:{ratio:b.maxHp?b.hp/b.maxHp:0,next:preview?buildingMaxHp(b.level+1,b.type):null},
    factory:t.group===0?factoryReadout(g,b,t):null,depot:b.type==='depot'?depotReadout(g,b):null,
    description:ore?ore.name+' · '+ore.use:b.type==='depot'?'':t.desc,range:rangeOf(b),
    canToggle:t.group!==2&&!training&&b.hp>0,
    canUpgrade:canWork&&!work&&(!training||canRefit(g,b.i)),
    canDismantle:g.canDismantle,refund:g.refund(b),affordable:g.stock.metal>=cost,hasRepair:g.equipped('repair'),
    status:statusText(g,b,st),tone:st==='off'||st==='full'||faults.has(st)?'warn':st==='upgrading'?'work':'',
    cargoNeeded:t.input&&st==='full'?Math.ceil(g.stock[b.output]+g.transit[b.output]+b.amount-g.cap[b.output]):0,
    fire:t.resource?{burst:burstSize(b),nextXP:killsNeeded(b),attack:g.damageOf(b),range:rangeOf(b),interval:volleyTime(b),
      nextAttack:preview?g.damageOf({...b,level:b.level+1}):null}:null
  }
}

export function coreReadout(g){
  const level=g.coreLevel,cost=g.coreCost
  const ready=g.matrices>0&&g.stock.metal>=cost
  const tiles=g.seen.reduce((total,n)=>total+n,0)
  const bonuses=[['仓储容量',CORE_CAPACITY],['生产效率',CORE_BONUS],['防御塔攻击力',CORE_BONUS]]
    .map(([name,step])=>({name,current:(level-1)*step,next:level*step}))
  const tactical={current:buildingMaxHp(1,'wall',level),next:buildingMaxHp(1,'wall',level+1)}
  const factories={current:facilityLimit(level),next:facilityLimit(level+1)}
  return {level,cost,ready,hp:100*g.hp/MAX_HP,coverage:Math.round(100*tiles/g.seen.length),bonuses,tactical,factories}
}

export function supplyReport(g){
  const stats=g.supply()
  return ['ammo','power'].map(id=>{
    const s=stats[id],short=s.usage-s.output>.05
    const cause=s.input+.001<s.required?'优先补充'+STOCK[TYPES[id].input].name:'建议扩建'+TYPES[id].name
    const advice=short?cause:!s.usage?'无火力消耗':'持续供应充足'
    return {id,short,advice,used:s.usage,output:s.output,ratio:Math.min(1,s.usage>0?s.output/s.usage:s.output?1:0)}
  })
}
export function enemyManifest(g){
  const {mix,hpFactor}=g.plan
  return Object.entries(mix).map(([type,count])=>({type,count,enemy:BUGS[type],hp:Math.round(BUGS[type].hp*hpFactor)}))
}
