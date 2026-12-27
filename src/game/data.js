import {has,TIERS,burstSize,towerSteps} from './skills.js'
// Simulation units are tiles and seconds. All authored locations use the reactor as origin.
export const R = 18
export const SIZE = R * 2 + 1
export const TOTAL = SIZE * SIZE
export const RANGE = 6.5
export const TARGET_WAVE = 15
export const TICK = 1 / 30
export const BURST_GAP=.095
export const COOLDOWN_EPS=1e-8
// Each gap is rounded separately by the fixed-step combat loop.
const ticks=seconds=>Math.ceil((seconds-COOLDOWN_EPS)/TICK)
const intervalScale=b=>has(b,'pierce') ? .62 : has(b,'charger') ? .68 : 1
export const burstGap=b=>BURST_GAP*intervalScale(b)
export const volleyTime=b=>TICK*(ticks(fireRate(b))+(burstSize(b)-1)*ticks(burstGap(b)))
export const CORE_CAPACITY=40
export const CORE_BONUS=1
export const expandCapacity=(base,level)=>Math.round(base*(100+(level-1)*CORE_CAPACITY)/100)
export const FIRST_PREP = 90
export const PREP = 40
export const earlyReward=seconds=>Math.floor(Math.max(0,seconds??0)*50/60+1e-9)
export const REPAIR = {base:100,increment:50,amount:200,cooldown:20}
export const MAX_HP = 1000
// Extend the saved 37×37 tile numbering with an outer band. Map textures use
// ordinary row-major texels, so saves and previews never need their IDs rewritten.
export const DUNE_R=21, GRID=DUNE_R*2+1, MAX_TILES=GRID*GRID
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

export const STOCK = {
  metal: {name:'合金', color:'#daecff', info:'用于铺管、建造、升级和修复。将钛金矿送入合金炉，或击退敌人获得。'},
  iron: {name:'赤铜矿', color:'#ff9859', info:'弹药厂内的赤铜矿总量。用地下管线从橙色矿机送入。'},
  crystal: {name:'蓝晶矿', color:'#69deff', info:'各发电站的原料总量。用地下管线送入蓝晶矿。'},
  titanium:{name:'钛金矿',color:'#ffda60',info:'合金炉内储存的钛金矿。加工成合金后运回核心。'},
  ammo: {name:'弹药', color:'#ffd56f', info:'弹药厂消耗赤铜矿制造。机枪塔、榴弹炮和轨道打击共用。'},
  power: {name:'电能', color:'#60f1d2', info:'发电站消耗蓝晶矿生产。电弧塔、磁轨炮和轨道打击共用。'}
}
export const ORES = {
  iron: {name:'赤铜矿', color:'#ff9651', product:'iron', amount:2, cycle:.8, use:'供弹药厂制造弹药'},
  crystal: {name:'蓝晶矿', color:'#5fddff', product:'crystal', amount:2, cycle:.8, use:'为发电站提供原料'},
  titanium: {name:'钛金矿', color:'#ffda60', product:'titanium', amount:2, cycle:1.3, use:'送入合金炉，冶炼建造合金'},
}
export const TERRAIN = {
  ridge:{name:'玄武岩脊', desc:'不可建造。引导虫群绕行的天然屏障。'},
  pool:{name:'腐蚀池', desc:'强腐蚀地表，虫群和建筑都无法通行。'},
  ruins:{name:'旧城残骸', desc:'塌陷的工业遗址，不可通行或建造。'},
  nest:{name:'虫巢裂隙',desc:'敌人从裂隙中涌出，只能通过布防阻挡。'},
  cache:{name:'遗落补给箱',desc:'回收矩阵核心、合金和弹药。'}
}
export const CLEARABLE=['ridge','ruins','pool']
// A depot dedicates its whole volume to one kind of cargo.
export const DEPOT_SPACE={metal:120,iron:80,crystal:80,titanium:80,ammo:120,power:200}
// Preserve the original single-target DPS ratios using actual 30 Hz reloads.
// Burst size and the gun/arc timing did not change, so their factors cancel.
const MORTAR_CYCLE=3,RAIL_CYCLE=3.5
const GUN_DAMAGE=13*ticks(1.85)/ticks(MORTAR_CYCLE)
const ARC_DAMAGE=42*ticks(2.05)/ticks(RAIL_CYCLE)
export const TYPES = {
  mine: {name:'采矿机', group:0, cost:40, color:'#ffc15d', desc:'放在矿脉上。按 P 铺设地下管线，把矿石送入对应的工厂。', detail:'矿石 → 对应工厂'},
  ammo: {name:'弹药厂', group:0, cost:55, color:'#ff995c', desc:'为机枪塔和榴弹炮制造弹药。缩短原料管线可加快生产。', detail:'2 赤铜矿 → 12 弹药', input:'iron', output:'ammo', amount:12},
  power:{name:'发电站', group:0, cost:55, color:'#69edec', desc:'将蓝晶矿转化为电能，为电弧塔、磁轨炮和轨道打击供电。', detail:'2 蓝晶矿 → 20 电能', input:'crystal', output:'power', amount:20},
  gun:{name:'机枪塔',group:1,maxLevel:TIERS.at(-1),cost:60,color:'#ffbe6a',desc:'短点射拦截高速目标，适合守住缺口。',detail:'连射 · 实弹',range:3.65,cycle:.86,damage:GUN_DAMAGE,resource:'ammo',consume:1},
  mortar:{name:'榴弹炮',group:1,maxLevel:TIERS.at(-1),cost:95,color:'#ff8456',desc:'高爆弹覆盖半径 1.65 格，适合轰击弯道上聚集的虫群。',detail:'范围爆破 · 实弹',range:5.4,cycle:MORTAR_CYCLE,damage:54,resource:'ammo',consume:5},
  arc:{name:'电弧塔',group:1,maxLevel:TIERS.at(-1),cost:85,color:'#52eafa',desc:'聚焦电弧，精准打击逼近防线的敌人。',detail:'聚焦放电 · 电能',range:3.4,cycle:1.1,damage:ARC_DAMAGE,resource:'power',consume:6},
  rail:{name:'磁轨炮',group:1,maxLevel:TIERS.at(-1),cost:125,color:'#cf9dff',desc:'磁轨射束贯穿重甲和整列目标，沿长直道部署效果最佳。',detail:'直线穿透 · 电能',range:4.4,cycle:RAIL_CYCLE,damage:70,resource:'power',consume:12},
  wall:{name:'防护墙',group:2,cost:5,color:'#fad591',desc:'拖动预览新的路线，松开铺设，按 Esc 取消。自动跳过封路的格子。仓位充足时拆除全额返还。',detail:'引导虫群绕行'},
  beacon:{name:'视野塔',group:2,cost:40,color:'#77f1bd',desc:'沿迷雾边缘接力部署，寻找新矿藏、补给箱和虫巢。',detail:'视野半径 6.5 格',range:6.5},
  foundry:{name:'合金炉',group:0,cost:50,color:'#ffcc65',desc:'熔炼钛金矿。将合金运回核心，供建造与升级使用。',detail:'2 钛金矿 → 3 合金',input:'titanium',output:'metal',amount:3},
  depot:{name:'扩展仓库',group:2,cost:30,color:'#8bffd5',desc:'建成后选择一种物资扩容。多座仓库可叠加，核心升级可扩大仓容。',detail:'专用仓位 · 可调整物资'},
  charge:{name:'爆破单元',group:2,maxLevel:1,cost:80,color:'#ff9655',desc:'清除一格岩石、水域或废墟，腾出部署空间。',detail:'一次性 · 不损伤地下管线'},
  repair:{name:'维修站',group:2,cost:70,color:'#68ffbd',range:4.5,desc:'派出 3 架无人机修复周边设施，每架每秒恢复 2 点生命。可架设在防护墙上。',detail:'半径 4.5 格 · 可修复残骸'}
}
export const ORDER = Object.keys(TYPES)
export const toolKeys=Object.fromEntries(ORDER.map((name,i)=>[name,'1234567890KLN'[i]]))
export const DEFENSE = ORDER.filter(k=>TYPES[k].resource)
export const PRIORITIES={
  auto:['自动','拦截即将突破的敌人，磁轨炮偏向高生命目标'],
  strong:['高血量','优先攻击当前生命最高的目标'],
  swift:['高速','优先拦截移动速度快的虫群'],
  pack:['密集','优先瞄准身边敌人最多的目标']
}
export const CHAIN_TIME=.85
export const facilityLimit=coreLevel=>coreLevel+2
export const maxLevelFor=(b,coreLevel)=>TYPES[b.type].group===2?1:TYPES[b.type].maxLevel??facilityLimit(coreLevel)
// Preserve the original 1×, 1.72×, 2.65× outputs, then keep the last increment.
export const productionFactor=level=>level===1?1:(172+93*(level-2))/100
export function levelCost(b){
  const t=TYPES[b.type]
  const factor=t.resource ? .15+.025*towerSteps(b.level) : (85+45*(b.level-1))/100
  return Math.ceil(t.cost*factor/5)*5
}
export const radius = type => TYPES[type]?.range??0
export const rangeOf = b => b.type==='beacon'
  ? (b.legacyRange??radius('beacon'))
  : radius(b.type)+(has(b,'optic')?2:0)
export function fireRate(b){
  return TYPES[b.type].cycle*intervalScale(b)
}
export const WEAPONS = {
  pulse:{name:'轨道打击',damage:3500,radius:2.7,ammo:100,power:100,cooldown:90}
}
export const NESTS = [
  {x:-13,z:0,start:1,dir:'西',code:'A'},
  {x:1,z:-14,start:4,dir:'北',code:'B'},
  {x:15,z:3,start:7,dir:'东',code:'C'},
  {x:-5,z:15,start:10,dir:'南',code:'D'}
].map(n=>({...n,i:idOf(n.x,n.z)}))
export const DUNE_NESTS=[
  {x:-19,z:-3,start:1,dir:'西',code:'A'},
  {x:3,z:-20,start:4,dir:'北',code:'B'},
  {x:20,z:4,start:7,dir:'东',code:'C'},
  {x:-4,z:20,start:10,dir:'南',code:'D'}
].map(n=>({...n,i:idOf(n.x,n.z)}))
export const DESERT_TERRAIN={
  ...TERRAIN,
  ridge:{name:'赤岩石柱',desc:'风化的红色砂岩。可以阻挡虫群。'},
  pool:{name:'绿洲',desc:'水下遍布流沙，设施和虫群都无法通过。'},
  ruins:{name:'荒废聚落',desc:'半埋在沙丘中的旧居，不可通行或建造。'}
}
export const isBoss=type=>type==='boss'||type==='devourer'
export const isElite=type=>type==='queen'||type==='worm'
export const RESIST_K=100
export const RESIST_VALUES=[0,25,100,900]
export const damageType=type=>TYPES[type]?.resource==='power'?'magic':'physical'
export const reduction=value=>value/(value+RESIST_K)
const shields=(physical,magic)=>({physical:RESIST_VALUES[physical],magic:RESIST_VALUES[magic]})
export const BUGS = {
  crawler:{name:'噬铁虫',hp:36,speed:1.25,hit:35,size:.89,reward:1,...shields(0,0),
    desc:'前锋工虫，沿着最短通道扑向核心。外壳尚未硬化，机枪塔的短点射就能击穿它。'},
  swift:{name:'疾行兽',hp:25,speed:2.12,hit:25,size:.77,reward:1,...shields(0,3),
    desc:'奔跑时会展开绝缘鳞片，能抵挡大半法术伤害。用机枪塔截击，或让榴弹炮在转角伏击成群的疾行兽。'},
  brute:{name:'重甲虫',hp:172,speed:1.035,hit:70,size:1.25,reward:3,...shields(3,0),
    desc:'厚重的金属甲片能弹开实弹，却很容易导电。用电弧塔集中放电，或让磁轨炮贯穿整列目标。'},
  swarm:{name:'裂群虫',hp:17,speed:1.68,hit:17,size:.65,reward:.45,...shields(1,1),
    desc:'体型小，成群涌入时很容易越过单体火力。把它们引入狭道，用榴弹炮覆盖密集区域。'},
  queen:{name:'巢母',hp:1275,speed:.84,hit:300,size:2.15,reward:35,...shields(2,1),
    desc:'带队进攻的精英，物抗高于法抗，可用电弧减速。让能量塔优先锁定高血量目标。'},
  worm:{name:'沙虫',hp:830,speed:.84,hit:120,size:1.7,reward:16,...shields(0,2),
    pulse:{interval:10,radius:1.5,damage:20},
    desc:'每隔 10 秒震击周围 1.5 格，范围内的设施损失 20 点生命。用实弹拦截它，避免防线遭到连续冲击。'},
  devourer:{name:'巨噬沙虫',hp:4000,speed:.34,hit:750,size:3.12,reward:120,...shields(2,2),
    pulse:{interval:20,radius:2,damage:60},
    desc:'锁定攻击力最高的防御塔，每隔 20 秒震击目标周围 2 格，造成 60 点伤害。它在场时，所有沙虫移动速度提升 15%。'},
  boss:{name:'蚀星暴君',hp:3300,speed:.58,hit:750,size:2.85,reward:105,...shields(3,2),
    desc:'统率虫潮的巨型首领，能抵挡两类伤害。用能量武器和轨道打击拦截，别让它接近核心。'}
}
// The first waves teach supply with a small battery. Once all four lanes
// open, layered kill zones and refits must keep pace with the larger swarms.
// Index zero is unused. Tutorial encounters have separate health budgets.
export const DESERT_HP=[0,1,1.11,1.23,1.45,1.8,2.5,3.5,4.8,6,9,12.5,16,20,24,27]
const BASIN_HP=[0,1,1.08,1.18,1.36,1.67,2.28,3.15,4.3,5.35,8,11,14,17.4,20.7,23]
// Counts, deployment window and species mix. The last waves deliberately favor masses of light enemies.
const WAVES=[
  [12,11,0,0,0], [20,13,.25,0,0], [30,16,.18,.10,0],
  [38,17,.35,.08,0], [47,19,.1,.15,.2], [65,18,.16,.06,.55],
  [86,21,.2,.19,.2], [106,21,.35,.17,.22], [150,22,.24,.13,.44],
  [178,23,.19,.24,.29], [215,20,.16,.10,.65], [286,25,.21,.21,.38],
  [358,26,.23,.15,.41], [468,27,.18,.19,.44], [640,30,.12,.14,.56]
]
export function wavePlan(wave,seed=712,desert=false) {
  const endless = Math.max(0,wave-TARGET_WAVE)
  const [base,span,swift,brute,swarm]=WAVES[Math.min(wave,TARGET_WAVE)-1]
  const count=Math.min(860,base+endless*12)
  const sources=(desert?DUNE_NESTS:NESTS).filter(n=>wave>=n.start)
  const rnd=random(581+wave*93719)
  const list=[]
  const mix={}
  const finale=wave===TARGET_WAVE
  const queens=!finale&&wave%5===0?Math.min(sources.length,Math.floor(wave/5)):0
  const queenStart=Math.floor(count*.46)
  const worms=new Set()
  if(desert&&wave>=3){
    const packs=Math.min(9,1+Math.floor((wave-3)/2))
    for(let j=0;j<packs;j++){
      let k=Math.floor(count*(.16+.75*(j+.5)/packs))
      if(k>=queenStart&&k<queenStart+Math.max(1,queens))k=queenStart+Math.max(1,queens)
      worms.add(k)
    }
  }
  // A separate seeded draw keeps the lane stable across retries without
  // changing the positions or timings of the ordinary escort.
  const gate=finale?sources[Math.floor(random(Math.imul(seed,0x9e3779b1))()*sources.length)]:null
  for(let k=0;k<count;k++){
    const r=rnd()
    const boss=finale&&k===queenStart
    const type=boss?(desert?'devourer':'boss'):worms.has(k)?'worm':k>=queenStart&&k<queenStart+queens?'queen':r<swarm?'swarm':r<swarm+swift?'swift':r<swarm+swift+brute?'brute':'crawler'
    const source=boss?gate.i:sources[(k+wave-1)%sources.length].i
    const f = k/count
    const surge=wave<4?.016:.043
    const t = (f - surge*Math.sin(f*6*Math.PI))*span
    const offset=(rnd()-.5)*.68,v=0.93+rnd()*.14
    list.push({type,source,t,offset:boss?0:offset,v:boss||type==='worm'?1:v})
    mix[type]=(mix[type]||0)+1
  }
  const stage=Math.min(wave,TARGET_WAVE)
  return {wave,list,mix,sources,span,count,hpFactor:(desert?DESERT_HP:BASIN_HP)[stage]+endless*3}
}
