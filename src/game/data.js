import {has,TIERS} from './skills.js'
// Simulation units are tiles and seconds. All authored locations use the reactor as origin.
export const R = 18
export const SIZE = R * 2 + 1
export const TOTAL = SIZE * SIZE
export const RANGE = 7.5
export const TARGET_WAVE = 15
export const TICK = 1 / 30
export const FIRST_PREP = 90
export const PREP = 30
export const MAX_HP = 1000
export const idOf = (x,z) => (z+R)*SIZE+x+R
export const X = i => (i%SIZE)-R
export const Z = i => Math.floor(i/SIZE)-R
export const inside = (x,z) => x>=-R && x<=R && z>=-R && z<=R
export const dist2 = (a,b) => (X(a)-X(b))**2 + (Z(a)-Z(b))**2
export const dist = (a,b) => Math.sqrt(dist2(a,b))
export const HOME = idOf(0,0)
export const CORE = Array.from({length:9}, (_, i) => idOf(i%3-1, Math.floor(i/3)-1))
export const clamp = (x,a,b) => Math.max(a, Math.min(b,x))
export const digits = n => String(n).padStart(2,'0')
export const DIRS = [1,SIZE,-1,-SIZE]
export const NEAR = Array.from({length:TOTAL},(_,i)=> DIRS.map(d=>i+d).filter(j=> j>=0 && j<TOTAL && Math.abs(X(i)-X(j))<=1))

export function random(seed) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525,state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export const STOCK = {
  metal: {name:'合金', color:'#daecff', info:'用于铺管、建造、升级和修复。将钛金矿送入合金炉，或击退敌人获得。'},
  iron: {name:'赤铁矿', color:'#ff9859', info:'弹药厂内的赤铁矿总量。用地下管线从橙色矿机送入。'},
  crystal: {name:'蓝晶矿', color:'#69deff', info:'各发电站的原料总量。用地下管线送入蓝晶或紫晶。'},
  titanium:{name:'钛金矿',color:'#ffda60',info:'合金炉内储存的钛金矿。加工成合金后运回核心。'},
  ammo: {name:'弹药', color:'#ffd56f', info:'弹药厂消耗赤铁矿制造。机枪塔和榴弹炮共享弹药库存。'},
  power: {name:'电能', color:'#60f1d2', info:'发电站消耗蓝晶矿生产。电弧塔、磁轨炮和轨道打击共用。'}
}
export const ORES = {
  iron: {name:'赤铁矿', color:'#ff9651', product:'iron', amount:2, cycle:1.6, use:'供弹药厂制造弹药'},
  crystal: {name:'蓝晶矿', color:'#5fddff', product:'crystal', amount:2, cycle:1.6, use:'为发电站提供原料'},
  titanium: {name:'钛金矿', color:'#ffda60', product:'titanium', amount:2, cycle:2.6, use:'送入合金炉，冶炼建造合金'},
  violet: {name:'紫晶矿', color:'#d599ff', product:'crystal', amount:4, cycle:1.6, use:'产出双倍蓝晶，接通发电回路时能量塔增伤 25%（不叠加）'}
}
export const TERRAIN = {
  ridge:{name:'玄武岩脊', desc:'不可建造。引导虫群绕行的天然屏障。'},
  pool:{name:'腐蚀池', desc:'强腐蚀地表，虫群和建筑都无法通行。'},
  ruins:{name:'旧城残骸', desc:'塌陷的工业遗址，不可通行或建造。'},
  nest:{name:'虫巢裂隙',desc:'敌人从裂隙中涌出，只能通过布防阻挡。'},
  cache:{name:'遗落补给箱',desc:'点击回收遗迹中的合金与弹药。'}
}
export const TYPES = {
  mine: {name:'采矿机', group:0, cost:40, color:'#ffc15d', desc:'放在矿脉上。按 P 铺设地下管线，把矿石送入对应的工厂。', detail:'矿石 → 对应工厂'},
  ammo: {name:'弹药厂', group:0, cost:55, color:'#ff995c', desc:'每 2 秒将 2 赤铁矿制成 12 发弹药。接通矿机和核心，原料管线 ≤ 3 段加速 25%。', detail:'赤铁矿 → 弹药', input:'iron', output:'ammo', amount:12},
  power:{name:'发电站', group:0, cost:55, color:'#69edec', desc:'每 2 秒将 2 蓝晶矿转化为 20 电能。接通矿机和核心，原料管线 ≤ 3 段加速 25%。', detail:'蓝晶矿 → 电能', input:'crystal', output:'power', amount:20},
  gun:{name:'机枪塔',group:1,maxLevel:TIERS.at(-1),cost:60,color:'#ffbe6a',desc:'三连发，点杀高速单位。每发消耗 1 弹药，连射后短暂冷却。',detail:'连射 · 实弹',range:3.65,damage:16,cycle:0.86,resource:'ammo',consume:1},
  mortar:{name:'榴弹炮',group:1,maxLevel:TIERS.at(-1),cost:95,color:'#ff8456',desc:'抛射高爆弹，轰击半径 1.65 格内所有目标。每次消耗 5 弹药。',detail:'范围爆破 · 实弹',range:5.4,damage:64,cycle:1.85,resource:'ammo',consume:5},
  arc:{name:'电弧塔',group:1,maxLevel:TIERS.at(-1),cost:85,color:'#52eafa',desc:'单体放电，每次消耗 6 电能。5 级可选择范围减速或三目标连锁。',detail:'单体放电 · 电能',range:3.4,damage:52,cycle:1.1,resource:'power',consume:6},
  rail:{name:'磁轨炮',group:1,maxLevel:TIERS.at(-1),cost:125,color:'#cf9dff',desc:'锁定高血量目标，贯穿直线上的敌人，无视护甲。每次消耗 12 电能。',detail:'直线穿透 · 电能',range:6.4,damage:154,cycle:2.05,resource:'power',consume:12},
  wall:{name:'防护墙',group:2,cost:5,color:'#fad591',desc:'拖动预览新的路线，松开铺设，按 Esc 取消。自动跳过封路的格子。拆除全额返还。',detail:'改变进攻路线',maxLevel:1},
  beacon:{name:'视野塔',group:2,cost:40,color:'#77f1bd',desc:'驱散附近 6.5 格的迷雾，发现矿藏、补给箱和虫巢。可接力扩展。',detail:'探索战争迷雾',range:6.5},
  foundry:{name:'合金炉',group:0,cost:50,color:'#ffcc65',desc:'每 2 秒将 2 钛金矿熔炼成 3 合金。接通矿机和核心，原料管线 ≤ 3 段加速 25%。',detail:'钛金矿 → 合金',input:'titanium',output:'metal',amount:3}
}
export const ORDER = Object.keys(TYPES)
export const DEFENSE = ORDER.filter(k=>TYPES[k].resource)
export const PRIORITIES={
  auto:['自动','拦截即将突破的敌人，磁轨炮偏向高生命目标'],
  strong:['高血量','优先攻击当前生命最高的目标'],
  swift:['高速','优先拦截移动速度快的虫群'],
  pack:['密集','优先瞄准身边敌人最多的目标']
}
export const CHAIN_TIME=.85
export const LEVELS = [1,1.72,2.65]
export function levelCost(b){
  const t=TYPES[b.type]
  const factor=t.resource ? .15+.025*(b.level-1) : b.level===1 ? .85 : 1.3
  return Math.ceil(t.cost*factor/5)*5
}
export const radius = (type,lv=1) => TYPES[type]?.range ? TYPES[type].range+(lv-1)*(type==='beacon'?1.75:.095) : 0
export const rangeOf = b => radius(b.type,b.level)+(has(b,'reach')?1.6:has(b,'optic')?2:0)
export function fireRate(b){
  const reload=has(b,'rotor') ? .62 : has(b,'charger') ? .68 : 1
  return TYPES[b.type].cycle*reload/(1+.036*(b.level-1))
}
export const WEAPONS = {
  pulse:{name:'轨道打击',damage:350,radius:2.7,cost:40,cooldown:17}
}
export const NESTS = [
  {x:-13,z:0,start:1,dir:'西',code:'A'},
  {x:1,z:-14,start:4,dir:'北',code:'B'},
  {x:15,z:3,start:7,dir:'东',code:'C'},
  {x:-5,z:15,start:10,dir:'南',code:'D'}
].map(n=>({...n,i:idOf(n.x,n.z)}))
export const BUGS = {
  crawler:{name:'噬铁虫',hp:36,speed:1.25,hit:35,size:0.89,reward:1},
  swift:{name:'疾行兽',hp:25,speed:2.12,hit:25,size:0.77,reward:1},
  brute:{name:'重甲虫',hp:172,speed:1.035,hit:70,size:1.25,reward:3,armor:0.55},
  swarm:{name:'裂群虫',hp:17,speed:1.68,hit:17,size:0.65,reward:0.45},
  queen:{name:'巢母',hp:1275,speed:0.84,hit:300,size:2.15,reward:35,armor:0.38}
}
// Counts, deployment window and species mix. The last waves deliberately favor masses of light enemies.
const WAVES=[
  [12,11,0,0,0], [20,13,.25,0,0], [30,16,.18,.10,0],
  [38,17,.35,.08,0], [47,19,.1,.15,.2], [65,18,.16,.06,.55],
  [86,21,.2,.19,.2], [106,21,.35,.17,.22], [150,22,.24,.13,.44],
  [178,23,.19,.24,.29], [215,20,.16,.10,.65], [286,25,.21,.21,.38],
  [358,26,.23,.15,.41], [468,27,.18,.19,.44], [640,30,.12,.14,.56]
]
export function wavePlan(wave) {
  const endless = Math.max(0,wave-TARGET_WAVE)
  const [base,span,swift,brute,swarm]=WAVES[Math.min(wave,TARGET_WAVE)-1]
  const count=Math.min(860,base+endless*12)
  const sources=NESTS.filter(n=>wave>=n.start)
  const rnd=random(581+wave*93719)
  const list=[]
  const mix={}
  const bosses=wave%5===0 ? Math.min(sources.length,Math.floor(wave/5)):0
  const queenStart=Math.floor(count*.46)
  for(let k=0;k<count;k++){
    const r=rnd()
    const type= k>=queenStart&&k<queenStart+bosses?'queen': r<swarm?'swarm': r<swarm+swift?'swift': r<swarm+swift+brute?'brute':'crawler'
    const source=sources[(k+wave-1)%sources.length].i
    const f = k/count
    const surge=wave<4?.016:.043
    const t = (f - surge*Math.sin(f*6*Math.PI))*span
    list.push({type,source,t,offset:(rnd()-.5)*.68,v:0.93+rnd()*.14})
    mix[type]=(mix[type]||0)+1
  }
  const stage=Math.min(wave,TARGET_WAVE)
  return {wave,list,mix,sources,span,count,hpFactor: 1+(stage-1)*.108+Math.max(0,stage-4)**2*.033+endless*.82}
}
