import {has,burstSize,towerSteps} from './skills.js'
import {catalog} from '../config/catalog.js'
const {rules,effects}=catalog
// Simulation units are tiles and seconds. All authored locations use the reactor as origin.
export const R = catalog.radius.campaign
export const SIZE = R * 2 + 1
export const TOTAL = SIZE * SIZE
export const RANGE = rules.vision
export const TARGET_WAVE = catalog.waves.length
export const TICK = 1 / 30
export const BURST_GAP=rules.burstGap
export const COOLDOWN_EPS=1e-8
// Each gap is rounded separately by the fixed-step combat loop.
const ticks=seconds=>Math.ceil((seconds-COOLDOWN_EPS)/TICK)
const intervalScale=b=>has(b,'pierce') ? effects.pierce.interval : has(b,'charger') ? effects.charger.interval : 1
export const burstGap=b=>BURST_GAP*intervalScale(b)
export const volleyTime=b=>TICK*(ticks(fireRate(b))+(burstSize(b)-1)*ticks(burstGap(b)))
export const CORE_CAPACITY=rules.coreCapacity
export const CORE_BONUS=rules.coreBonus
export const expandCapacity=(base,level)=>Math.round(base*(100+(level-1)*CORE_CAPACITY)/100)
export const FIRST_PREP = rules.firstPrep
export const PREP = rules.prep
export const earlyReward=seconds=>Math.floor(Math.max(0,seconds??0)*rules.earlyPerMinute/60+1e-9)
export const REPAIR = {base:rules.repairBase,increment:rules.repairIncrement,amount:rules.repairAmount,cooldown:rules.repairCooldown}
export const MAX_HP = rules.coreHP
// Extend the saved 37×37 tile numbering with an outer band. Map textures use
// ordinary row-major texels, so saves and previews never need their IDs rewritten.
export const DUNE_R=catalog.radius.dunes, GRID=DUNE_R*2+1, MAX_TILES=GRID*GRID
export const inside=(x,z,r=R)=>x>=-r&&x<=r&&z>=-r&&z<=r
const ids=new Int16Array(MAX_TILES),xs=new Int8Array(MAX_TILES),zs=new Int8Array(MAX_TILES)
const gridAt=(x,z)=>(z+DUNE_R)*GRID+x+DUNE_R
let outer=TOTAL
for(let z=-DUNE_R;z<=DUNE_R;z++)for(let x=-DUNE_R;x<=DUNE_R;x++){
  const i=inside(x,z)?(z+R)*SIZE+x+R:outer++
  ids[gridAt(x,z)]=i
  xs[i]=x
  zs[i]=z
}
export const idOf=(x,z)=>inside(x,z,DUNE_R)?ids[gridAt(x,z)]:-1
export const X=i=>xs[i]
export const Z=i=>zs[i]
export const texelOf=i=>gridAt(xs[i],zs[i])
export const dist2 = (a,b) => (X(a)-X(b))**2 + (Z(a)-Z(b))**2
export const dist = (a,b) => Math.sqrt(dist2(a,b))
export const HOME = idOf(0,0)
export const CORE = Array.from({length:9}, (_, i) => idOf(i%3-1, Math.floor(i/3)-1))
export const clamp = (x,a,b) => Math.max(a, Math.min(b,x))
export const digits = n => String(n).padStart(2,'0')
export const DIRS = [1,SIZE,-1,-SIZE]
export const NEAR = Array.from({length:MAX_TILES},(_,i)=>
  [[1,0],[0,1],[-1,0],[0,-1]].map(([dx,dz])=>idOf(X(i)+dx,Z(i)+dz)).filter(j=>j>=0))

export function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export const STOCK=catalog.stock
export const ORES=catalog.ores
export const TERRAIN=catalog.terrain
export const DESERT_TERRAIN=catalog.desertTerrain
export const CLEARABLE=catalog.clearable
export const DEPOT_SPACE=catalog.depotSpace
export const TYPES=catalog.units
export const ORDER=Object.keys(TYPES)
export const toolKeys=catalog.keys
export const DEFENSE=ORDER.filter(k=>TYPES[k].resource)
export const PRIORITIES=catalog.priorities
export const CHAIN_TIME=rules.chainTime
export const facilityLimit=coreLevel=>coreLevel+rules.factoryLimit
export const maxLevelFor=(b,coreLevel)=>TYPES[b.type].group===2?1:TYPES[b.type].maxLevel??facilityLimit(coreLevel)
export const productionFactor=level=>level===1?1:(rules.factoryOutput+rules.factoryStep*(level-2))/100
export function levelCost(b){
  const t=TYPES[b.type]
  const factor=t.resource?rules.towerPrice+rules.towerPriceStep*towerSteps(b.level)
    :(rules.factoryPrice+rules.factoryPriceStep*(b.level-1))/100
  return Math.ceil(t.cost*factor/5)*5
}
export const radius=type=>TYPES[type]?.range??0
export const rangeOf=b=>b.type==='beacon'
  ? (b.legacyRange??radius('beacon'))
  : radius(b.type)+(has(b,'optic')?effects.optic.range:0)
export const fireRate=b=>TYPES[b.type].cycle*intervalScale(b)
export const WEAPONS=catalog.weapons
const locations=mode=>catalog.nests[mode].map(n=>({...n,i:idOf(n.x,n.z)}))
export const NESTS=locations('campaign')
export const DUNE_NESTS=locations('dunes')
export const isBoss=type=>catalog.ranks[type]==='首领'
export const isElite=type=>catalog.ranks[type]==='精英'
export const RESIST_K=rules.resistK
export const RESIST_VALUES=catalog.resistance
export const damageType=type=>TYPES[type]?.resource==='power'?'magic':'physical'
export const reduction=value=>value/(value+RESIST_K)
export const BUGS=catalog.enemies
export const DESERT_HP=[0,...catalog.waves.map(w=>w.desert)]

// Reserve a unique position for each special unit. Keep the normal rhythm
// of a wave, but leave enough space for the rest of a dense worm pack.
export function eliteSlots(count,queens,worms,boss){
  const first=Math.floor(count*.46),slots=new Map()
  if(boss)slots.set(first,boss)
  for(let i=0;i<queens&&slots.size<count;i++)slots.set((first+slots.size)%count,'queen')
  const packs=Math.min(worms,count-slots.size)
  if(!packs)return slots
  const free=[]
  for(let k=0;k<count;k++)if(!slots.has(k))free.push(k)
  let cursor=0
  for(let j=0;j<packs;j++){
    const target=Math.floor(count*(.16+.75*(j+.5)/packs))
    while(cursor<free.length-(packs-j)&&free[cursor]<target)cursor++
    slots.set(free[cursor++],'worm')
  }
  return slots
}

export function wavePlan(wave,seed=712,desert=false) {
  const endless = Math.max(0,wave-TARGET_WAVE)
  const stage=catalog.waves[Math.min(wave,TARGET_WAVE)-1]
  const {span,swift,brute,swarm}=stage
  const count=endless?Math.min(rules.endlessLimit,stage.count+endless*rules.endlessCount):stage.count
  const sources=(desert?DUNE_NESTS:NESTS).filter(n=>wave>=n.start)
  const rnd=random(581+wave*93719)
  const list=[]
  const mix={}
  const finale=wave===TARGET_WAVE
  const queens=endless?(wave%5===0?Math.min(sources.length,Math.floor(wave/5)):0):stage.queens
  const worms=endless?Math.min(9,1+Math.floor((wave-3)/2)):stage.worms
  const bossType=finale?catalog.stages[desert?'dunes':'campaign'].boss:null
  const slots=eliteSlots(count,queens,desert?worms:0,bossType)
  // A separate seeded draw keeps the lane stable across retries without
  // changing the positions or timings of the ordinary escort.
  const gate=finale?sources[Math.floor(random(Math.imul(seed,0x9e3779b1))()*sources.length)]:null
  for(let k=0;k<count;k++){
    const r=rnd()
    const type=slots.get(k)??(r<swarm?'swarm':r<swarm+swift?'swift':r<swarm+swift+brute?'brute':'crawler')
    const boss=type===bossType
    const source=boss?gate.i:sources[(k+wave-1)%sources.length].i
    const f = k/count
    const surge=wave<4?.016:.043
    const t = (f - surge*Math.sin(f*6*Math.PI))*span
    const offset=(rnd()-.5)*.68,v=0.93+rnd()*.14
    list.push({type,source,t,offset:boss?0:offset,v:boss||type==='worm'?1:v})
    mix[type]=(mix[type]||0)+1
  }
  return {wave,list,mix,sources,span,count,hpFactor:(desert?stage.desert:stage.basin)+endless*rules.endlessHP}
}
