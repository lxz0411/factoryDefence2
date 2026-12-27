import {
  TYPES,ORES,MAX_HP,TICK,TARGET_WAVE,NESTS,BUGS,CORE,HOME,WEAPONS,R,DUNE_R,DUNE_NESTS,DESERT_TERRAIN,TERRAIN,isBoss,isElite,
  X,Z,levelCost,rangeOf,fireRate,wavePlan,clamp,idOf,PRIORITIES,CHAIN_TIME,FIRST_PREP,PREP,
  volleyTime,burstGap,COOLDOWN_EPS,CORE_BONUS,expandCapacity,REPAIR,
  CLEARABLE,DEPOT_SPACE,earlyReward,damageType,reduction,maxLevelFor
} from './data.js'
import {terrainFor,desertFor,visionFor,flowField,nextTile,approach} from './map.js'

import {buildingMaxHp,syncHull,shock,sandAttack,maintain,reconcileHull} from './structures.js'
import {kitFor,equipped} from './deployment.js'
import {planPipe,rebuildPipes,shipment,productionRates,PIPE_SPEED,storage,rawKeys,validEdge} from './pipes.js'

import {has,upgradeTime,damageScale,burstSize,blastRadius,choicesFor,killsNeeded,TOWER_LIMIT} from './skills.js'

import {GATE,POSTS,INTAKE,passTerrain,passVision,passWave,rangeWave,canRefit,academyGoal,changeOrder,nextOrder,checkOrders,afterBuild,afterWave} from './academy.js'

import {catalog} from '../config/catalog.js'
const {rules,recipes,effects}=catalog

const starter=idOf(5,-2),smelter=idOf(3,-2)

export {buildingMaxHp}
const newBuilding=(i,type,core=1)=>({i,type,level:1,hp:buildingMaxHp(1,type,core),maxHp:buildingMaxHp(1,type,core),spent:TYPES[type].cost,progress:0,cd:0,burst:0,done:0,kills:0,off:false,yaw:0,...(TYPES[type].resource?{skills:[],xp:0}:null)})
function promote(b){
  b.level++
  syncHull(b,1)
}
const newStock=()=>Object.fromEntries(Object.keys(catalog.stock).map(key=>[key,0]))
const distance=(x,z,e)=>(x-e.x)**2+(z-e.z)**2
const moveSpeed=e=>e.speed*(e.slow>0?effects.frost.speed:1)
const elite=e=>isElite(e.type)||isBoss(e.type)
// Only build an index for the density-based targeting policy in a crowd.
// Keep candidate order unchanged, including ties for distance to the core.
function packCounter(game,radius){
  const buckets=new Map()
  for(const e of game.enemies){
    if(!game.visible(e))continue
    const tile=128*Math.floor(e.z/radius)+Math.floor(e.x/radius)
    let bucket=buckets.get(tile)
    if(!bucket)buckets.set(tile,bucket=[])
    bucket.push(e)
  }
  const r2=radius*radius
  return e=>{
    const x=Math.floor(e.x/radius),z=Math.floor(e.z/radius)
    let n=0
    for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++){
      const nearby=buckets.get(128*b+a)
      if(!nearby)continue
      for(const other of nearby)if(distance(e.x,e.z,other)<=r2)n++
    }
    return n
  }
}
const clone=obj=>JSON.parse(JSON.stringify(obj))
const SAVE_VERSION=11
const precise=value=>Math.round(value*1e8)/1e8

export class Game {
  static academy(kit){return new Game(712,true,kit)}
  static range(kit){return new Game(712,'range',kit)}
  static dunes(seed=2137,kit){return new Game(seed,'dunes',kit)}
  constructor(seed=712,mode=false,kit=null,{classic=false}={}) {
    this.mode=mode===true?'academy':['academy','range','dunes'].includes(mode)?mode:'campaign'
    const academy=this.teaching
    this.loadout=kitFor(this.mode,kit)
    this.seed=seed
    this.classic=classic&&this.mode==='campaign'
    this.terrain=academy?passTerrain(this.mode==='range'):this.desert?desertFor(seed):terrainFor(seed,{classic:this.classic})
    this.time=0
    this.wave=0
    this.hp=MAX_HP
    this.coreLevel=1
    this.repairCD=0
    this.repairs=0
    this.phase='prep'
    this.lesson=this.mode==='range'?'munitions':academy?'opening':null
    if(academy){
      this.guideRead=null
      this.guidePending=null
    }
    this.endless=false
    this.kills=0
    this.chain=0
    this.lastKill=-1
    this.bestStreak=0
    this.waveStreak=0
    this.stock={...newStock(),metal:catalog.stages[this.mode].metal??INTAKE}
    this.buildings=new Map()
    this.pipes=new Set()
    this.enemies=[]
    this.shells=[]
    this.packets=[]
    this.known=new Set()
    this.bonus=0
    this.collected=[]
    this.cleared=[]
    this.sightings={}
    this.elapsed=0
    this.spawned=0
    this.startedWith=0
    this.lost=0
    this.eid=0
    this.strikeCD=0
    this.events=[]
    this.revision=0
    this.visionRevision=0
    this.nextIn=academy?null:FIRST_PREP
    this.plan=this.planFor(1)
    this.updateWorld(true)
    this.checkpoint=null
  }

  get ended(){return this.phase==='defeat'||this.phase==='victory'}
  get teaching(){return this.mode==='academy'||this.mode==='range'}
  get desert(){return this.mode==='dunes'}
  get radius(){return this.desert?DUNE_R:R}
  get terrainInfo(){return this.desert?DESERT_TERRAIN:TERRAIN}
  get nests(){return this.teaching?[GATE]:this.desert?DUNE_NESTS:NESTS}
  equipped(type){return equipped(this.loadout,type)}
  shock(x,z,radius,damage,heavy=false){shock(this,x,z,radius,damage,heavy)}
  get canDismantle(){return !this.teaching}
  planFor(n){
    if(!this.teaching)return wavePlan(n,this.seed,this.desert)
    return (this.mode==='range'?rangeWave:passWave)(Math.min(3,n))
  }
  advanceGuide(){if(this.teaching)return nextOrder(this)}
  // A chest can only be recovered once. Deriving the balance also credits
  // already opened chests in older campaigns and keeps checkpoints atomic.
  get matrices(){return this.collected.length-(this.coreLevel-1)}
  get coreCost(){return rules.corePrice+(this.coreLevel-1)*rules.coreIncrement}
  get repairCost(){return REPAIR.base+this.repairs*REPAIR.increment}
  get coreMultiplier(){return 1+(this.coreLevel-1)*CORE_BONUS/100}
  get hasPower(){return this.plants.some(b=>b.type==='power')}
  get streak(){return this.phase==='combat'&&this.time-this.lastKill<CHAIN_TIME?this.chain:0}

  emit(kind,more={}) { this.events.push({kind,...more}) }
  drain(){ const list=this.events; this.events=[]; return list }
  count(type){let n=0; for(const b of this.buildings.values()) if(b.type===type) n++; return n}
  routes(field=this.field){return this.plan.sources.map(n=>approach(n.i,field))}
  damageOf(b) {
    const t=TYPES[b.type]
    const damage=t.damage*damageScale(b)*this.coreMultiplier
    // Retain the calibrated DPS ratios at level one. Refits grant integer attack.
    return b.level===1?damage:Math.round(damage)
  }
  // In-flight cargo already owns a slot. Rewards and refunds only get the rest.
  freeSpace(key){return Math.max(0,precise(this.cap[key]-this.transit[key]-this.stock[key]))}
  credit(key,n){
    const accepted=Math.min(n,this.freeSpace(key))
    this.stock[key]=Math.min(this.cap[key]-this.transit[key],precise(this.stock[key]+accepted))
    return accepted
  }
  capacity(){
    const bank={...catalog.capacity}
    bank.metal=Math.max(bank.metal,catalog.stages[this.mode].metal??INTAKE)
    const buffers=Object.fromEntries(rawKeys.map(key=>[key,[]]))
    for(const b of this.buildings.values()){
      const input=TYPES[b.type].input
      if(input)buffers[input].push(b)
      if(b.type==='depot'&&Object.hasOwn(DEPOT_SPACE,b.cargo))bank[b.cargo]+=DEPOT_SPACE[b.cargo]*(b.legacyBins||1)
      if(input)bank[recipes[b.type].output]+=recipes[b.type].capacity*b.level
    }
    for(const key in bank)bank[key]=expandCapacity(bank[key],this.coreLevel)
    // Keep occupied bins at their original plant when another one is built.
    // Divide the remaining space in input batches among the plants.
    const incoming=new Map()
    for(const p of this.packets)if(rawKeys.includes(p.key)&&p.path?.length&&p.n>0){
      const i=p.path.at(-1)
      incoming.set(i,(incoming.get(i)||0)+p.n)
    }
    for(const key of rawKeys){
      const plants=buffers[key]
      const {buffer,required}=recipes[catalog.processors[key]]
      let available=bank[key]
      for(const b of plants)bank[key]+=expandCapacity(buffer*b.level,this.coreLevel)
      // Preserve an existing allocation across unrelated construction and loads.
      // Otherwise reloading a full bin could give it extra space on every retry.
      if(plants.every(b=>Number.isSafeInteger(b.extra)&&b.extra>=0&&b.extra%required===0)&&
        plants.reduce((sum,b)=>sum+b.extra,0)===available)continue
      for(const b of plants){
        const base=expandCapacity(buffer*b.level,this.coreLevel)
        const used=(b.buffer||0)+(incoming.get(b.i)||0)
        b.extra=Math.min(available,Math.max(0,required*Math.ceil((used-base)/required)))
        available-=b.extra
      }
      for(const [index,b] of plants.entries()){
        const share=Math.min(available,required*Math.ceil(available/required/(plants.length-index)))
        b.extra+=share
        available-=share
      }
    }
    return bank
  }
  setCargo(i,key){
    const b=this.buildings.get(i)
    if(this.ended||b?.type!=='depot'||!Object.hasOwn(DEPOT_SPACE,key))return '请选择仓库和储存物资'
    if(b.hp<=0)return '仓库已被摧毁，请先维修'
    if(b.cargo===key)return null
    b.cargo=key
    this.cap=this.capacity()
    rebuildPipes(this)
    this.revision++
    this.emit('cargo',{i,key,amount:expandCapacity(DEPOT_SPACE[key]*(b.legacyBins||1),this.coreLevel)})
    return null
  }

  updateWorld(vision=false) {
    this.field=flowField(this.terrain,this.buildings)
    if(vision){
      this.seen=this.teaching?passVision(this.buildings):visionFor(this.buildings,-1,undefined,this.radius)
      this.visionRevision++
      for(const n of this.nests) if(this.seen[n.i]&&!this.known.has(n.i)){
        this.known.add(n.i)
        this.emit('discover',{i:n.i,nest:n})
      }
    }
    this.cap=this.capacity()
    this.plants=[]
    this.guns=[]
    this.stations=[]
    for(const b of this.buildings.values()){
      const t=TYPES[b.type]
      if(t.group===0)this.plants.push(b)
      if(t.resource)this.guns.push(b)
      if(b.type==='repair')this.stations.push(b)
    }
    rebuildPipes(this)
    this.revision++
  }

  previewPipe(path,erase=false){return planPipe(this,path,erase)}
  layPipe(path,erase=false){
    const plan=planPipe(this,path,erase)
    if(plan.error||!plan.changes.length)return plan
    if(plan.price>0)this.stock.metal-=plan.price
    for(const key of plan.changes){
      if(erase)this.pipes.delete(key)
      else this.pipes.add(key)
    }
    rebuildPipes(this)
    if(plan.price<0)plan.price=-this.credit('metal',-plan.price)||0
    this.revision++
    this.emit('pipe',{price:plan.price,i:path.at(-1)})
    return plan
  }

  // Steady state excludes existing reserves, salvage crates and idle time.
  supply(){
    const rate=()=>({output:0,capacity:0,input:0,required:0,usage:0})
    const rates={ammo:rate(),power:rate()}
    productionRates(this,rates)
    for(const b of this.guns){
      if(b.off||b.hp<=0||b.upgrade)continue
      const t=TYPES[b.type],burst=burstSize(b)
      rates[t.resource].usage+=t.consume*burst/volleyTime(b)
    }
    return rates
  }

  preview(i,type,buildings=this.buildings,available=this.stock.metal) {
    const t=TYPES[type]
    if(!t || !(Number.isInteger(i)&&i>=0&&i<this.terrain.length)) return {error:'超出地图范围'}
    if(this.ended) return {error:'战役已结束'}
    if(!this.seen[i]) return {error:'战争迷雾中，请先部署视野塔'}
    if(!this.equipped(type))return {error:'本次作战未携带'+t.name}
    const mounted=type==='repair'&&buildings.get(i)?.type==='wall'
    if(CORE.includes(i)||buildings.has(i)&&!mounted) return {error:'该地块已有建筑'}
    const terrain=this.terrain[i]
    if(this.teaching){
      const goal=academyGoal(this,buildings)
      if(type!==goal.tool||goal.at==null)return {error:goal.title}
      if(i!==goal.at)return {error:'请在高亮的地块部署'+t.name}
    }
    if(mounted)return available<t.cost?{error:'合金不足，还需要 '+Math.ceil(t.cost-available)}:{field:this.field,mounted:true}
    if(type==='charge'){
      if(!CLEARABLE.includes(terrain))return {error:'只能清除岩石、废墟或水域'}
      if(available<t.cost)return {error:'合金不足，还需要 '+Math.ceil(t.cost-available)}
      const ground=this.terrain.slice()
      ground[i]=null
      return {field:flowField(ground,buildings),clearing:i}
    }
    if(type==='mine'&&!ORES[terrain]) return {error:'采矿机只能放在矿脉上'}
    if(type!=='mine'&&terrain) return {error:ORES[terrain]?'这里是矿脉，请使用采矿机':terrain==='cache'?'先回收补给箱':'地形不可建造'}
    if(available<t.cost) return {error:'合金不足，还需要 '+Math.ceil(t.cost-available)}
    if(type==='mine') return {field:this.field}
    if(this.enemies.some(e=>e.from===i||e.to===i)) return {error:'虫群正在经过此处'}
    const field=flowField(this.terrain,buildings,i)
    if(this.nests.some(s=>field[s.i]<0)||this.enemies.some(e=>field[e.from]<0||field[e.to]<0)){
      return {error:'不能封死通路，请为虫群留出缺口'}
    }
    return {field}
  }

  detour(field){
    return Math.max(0,...this.plan.sources.map(n=>field[n.i]-this.field[n.i]))
  }
  wallPlan(path) {
    const buildings=new Map(this.buildings)
    const filled=[],skipped=[]
    let price=0,field=this.field,reason=''
    for(const i of new Set(path)){
      if(i==null)continue
      const check=this.preview(i,'wall',buildings,this.stock.metal-price)
      if(check.error){
        skipped.push(i)
        if(!reason||/封死|不足/.test(check.error))reason=check.error
        continue
      }
      price+=TYPES.wall.cost
      field=check.field
      filled.push(i)
      buildings.set(i,{i,type:'wall'})
    }
    return {filled,skipped,price,field,reason,detour:this.detour(field),error:filled.length?null:reason}
  }
  layWalls(path){
    // Enemies and production keep moving while the cursor is held. Resolve
    // from the current world, never commit the hover-time copy of the field.
    const plan=this.wallPlan(path)
    for(const i of plan.filled){
      this.buildings.set(i,newBuilding(i,'wall',this.coreLevel))
      this.emit('build',{i,type:'wall'})
    }
    if(plan.filled.length){
      this.stock.metal-=plan.price
      this.updateWorld()
      if(this.teaching)afterBuild(this)
    }
    return plan
  }

  build(i,type) {
    const {error}=this.preview(i,type)
    if(error) return error
    if(type==='charge'){
      this.stock.metal-=TYPES.charge.cost
      const terrain=this.terrain[i]
      this.terrain[i]=null
      this.cleared.push(i)
      this.updateWorld(true)
      this.emit('demolish',{i,terrain,x:X(i),z:Z(i),r:.85})
      return null
    }
    const b=newBuilding(i,type,this.coreLevel)
    if(type==='repair'&&this.buildings.has(i))b.wall=this.buildings.get(i)
    b.yaw=Math.atan2(X(i),Z(i))
    this.stock.metal-=b.spent
    this.buildings.set(i,b)
    this.updateWorld(type==='beacon')
    if(this.teaching)afterBuild(this)
    this.emit('build',{i,type})
    return null
  }
  refund(b){return this.teaching||b.type==='wall'?b.spent:Math.ceil(b.spent*rules.refund)}
  sell(i) {
    const b=this.buildings.get(i)
    if(!b||this.ended) return '此处没有可拆除的建筑'
    if(!this.canDismantle)return '请先完成副官指引'
    if(b.type==='beacon'){
      const light=visionFor(this.buildings,i,undefined,this.radius)
      for (const j of this.buildings.keys()) if(j!==i&&this.seen[j]&&!light[j]) return '此塔仍为其他建筑提供视野'
    }
    if(b.type==='mortar')for(const shot of this.shells)if(shot.i===i)shot.i=null
    for(const e of this.enemies)if(e.burn?.i===i)e.burn.i=null
    if(b.wall)this.buildings.set(i,b.wall)
    else this.buildings.delete(i)
    for(const s of this.stations)if(s.drones?.some(key=>key===i||key===-i-1))s.drones=[]
    this.updateWorld(b.type==='beacon')
    const value=this.credit('metal',this.refund(b))
    this.emit('sell',{i,value})
    return null
  }
  upgrade(i) {
    const b=this.buildings.get(i)
    if(this.ended||(!b&&i!==HOME)) return '无法升级'
    if(this.teaching&&!canRefit(this,i))return '按当前指令完成部署'
    if(i===HOME){
      if(this.matrices<1)return '请在补给箱中寻找矩阵核心'
      if(this.stock.metal<this.coreCost)return '合金不足，还需要 '+Math.ceil(this.coreCost-this.stock.metal)
      this.stock.metal-=this.coreCost
      this.coreLevel++
      for(const unit of this.buildings.values())if(TYPES[unit.type].group===2)syncHull(unit,this.coreLevel)
      this.cap=this.capacity()
      rebuildPipes(this)
      this.revision++
      this.emit('upgrade',{i,level:this.coreLevel})
      return null
    }
    if(TYPES[b.type].group===2)return '战术设施与核心共享装甲等级'
    if(b.hp<=0)return '设施已被摧毁，请先维修'
    if(b.upgrade)return '正在升级，请稍候'
    if(choicesFor(b).length)return '请先选择一项特化能力'
    if(b.level>=maxLevelFor(b,this.coreLevel))return TYPES[b.type].resource?'已达到最高等级':'已达到当前最高等级，请先升级核心'
    const cost=levelCost(b)
    if(this.stock.metal<cost){
      if(this.lesson==='estimate'){changeOrder(this,'shortage');return null}
      return '升级需要 '+cost+' 合金'
    }
    this.stock.metal-=cost
    b.spent+=cost
    const duration=upgradeTime(b)
    b.upgrade={remaining:duration,duration}
    if(TYPES[b.type].resource)b.upgrade.cost=cost
    b.burst=0
    if(TYPES[b.type].resource)this.revision++
    else this.updateWorld()
    this.emit('construction',{i,duration})
    return null
  }
  chooseSkill(i,id) {
    const b=this.buildings.get(i)
    if(this.ended||b?.hp<=0||!choicesFor(b).includes(id))return '该特化能力不可用'
    b.skills.push(id)
    if(this.lesson==='elite'&&i===POSTS.gun)changeOrder(this,'last')
    this.revision++
    this.emit('specialize',{i,id})
    return null
  }
  advanceWork(dt){
    let refresh=false,vision=false
    this.damaged??=[]
    this.damaged.length=0
    for(const b of this.buildings.values()){
      if(this.stations.length&&(b.hp<b.maxHp||b.wall&&b.wall.hp<b.wall.maxHp))this.damaged.push(b)
      if(b.wall&&reconcileHull(this,b.wall))refresh=true
      if(reconcileHull(this,b)){
        refresh=true
        if(b.type==='beacon')vision=true
      }
      if(b.hp<=0)continue
      if(b.cd>0)b.cd=b.cd<=dt+COOLDOWN_EPS?0:b.cd-dt
      if(!b.upgrade)continue
      b.upgrade.remaining-=dt
      if(b.upgrade.remaining>1e-7)continue
      delete b.upgrade
      promote(b)
      if(this.lesson==='upgrade'&&b.i===POSTS.gun)changeOrder(this,'ready')
      if(TYPES[b.type].resource){
        if(b.level===TOWER_LIMIT)b.xp=0
        this.revision++
      }else refresh=true
      this.emit('upgrade',{i:b.i,level:b.level,choice:!!choicesFor(b).length})
    }
    if(refresh)this.updateWorld(vision)
  }
  toggle(i) {
    const b=this.buildings.get(i)
    if(!b||b.hp<=0||TYPES[b.type].group===2||this.ended||b.upgrade||this.teaching) return
    b.off=!b.off
    this.updateWorld()
  }
  setPriority(i,key) {
    const b=this.buildings.get(i)
    if(!b||b.hp<=0||!TYPES[b.type].resource||this.ended||!Object.hasOwn(PRIORITIES,key))return '无法更改目标优先级'
    b.priority=key
    return null
  }
  collect(i) {
    if(!this.seen[i]||this.terrain[i]!=='cache'||this.ended)return false
    this.terrain[i]=null
    this.collected.push(i)
    const metal=this.credit('metal',rules.cacheMetal),ammo=this.credit('ammo',rules.cacheAmmo)
    this.updateWorld(true)
    this.emit('collect',{i,metal,ammo})
    return true
  }
  repair() {
    if(this.teaching)return '按当前指令完成部署'
    if(this.hp>=MAX_HP||this.ended) return '核心完整，无需修复'
    if(this.repairCD>0)return '维修冷却中，还需 '+Math.ceil(this.repairCD)+' 秒'
    if(this.stock.metal<this.repairCost)return '修复需要 '+this.repairCost+' 合金'
    this.stock.metal-=this.repairCost
    this.repairs++
    this.repairCD=REPAIR.cooldown
    this.hp=Math.min(MAX_HP,this.hp+REPAIR.amount)
    this.emit('repair',{i:HOME})
    return null
  }
  // Status is shared by the UI and the simulation. Committed ore stays committed while a
  // processor is running. Completed packets travel along a snapshot of the route.
  status(b){
    if(b.hp<=0)return 'wreck'
    if(b.upgrade)return 'upgrading'
    if(b.off) return 'off'
    const t=TYPES[b.type]
    if(b.type==='depot'&&!b.cargo)return 'unassigned'
    if(t.group===0){
      if(!b.route.length)return t.input?'return':'unlinked'
      if(!t.input){
        if(shipment(this,b))return 'running'
        return b.routes.every(p=>this.buildings.get(p.at(-1)).upgrade)?'waiting':'full'
      }
      if(b.amount>this.freeSpace(b.output))return 'full'
      if(!b.loaded&&b.buffer<recipes[b.type].required)return 'starved'
      return 'running'
    }
    if(t.resource) {
      if(this.stock[t.resource]<t.consume) return 'empty'
      return b.cd>0?'cool':'ready'
    }
    return 'online'
  }
  transit=newStock()
  get salvaging(){return !this.teaching&&!this.smelting && this.stock.metal<TYPES.mine.cost && this.phase==='prep'&&!this.plants.some(b=>b.upgrade&&(b.output===recipes.foundry.input||b.type==='foundry'))}
  factory(dt) {
    // Emergency scrap recovery prevents a soft lock after dismantling the last smelter.
    if(this.salvaging)this.credit('metal',Math.min(dt*rules.salvageRate,TYPES.mine.cost-this.stock.metal))
    for(let k=this.packets.length-1;k>=0;k--){
      const p=this.packets[k]
      p.d+=dt*PIPE_SPEED
      if(p.d>=p.path.length-1) {
        this.transit[p.key]-=p.n
        if(rawKeys.includes(p.key)){
          const target=this.buildings.get(p.path.at(-1))
          target.incoming-=p.n
          target.buffer+=p.n
        }
        this.credit(p.key,p.n)
        this.packets.splice(k,1)
      }
    }
    for(const b of this.plants){
      // A late-game mine can finish more than one batch in a simulation tick.
      // Recheck stock and the receiving bin before reserving each shipment.
      const work=dt/b.cycle,parts=Math.ceil(work),input=TYPES[b.type].input
      for(let j=0;j<parts;j++){
        if(this.status(b)!=='running')break
        if(input&&!b.loaded){
          const {required}=recipes[b.type]
          b.buffer-=required
          this.stock[input]-=required
          b.loaded=true
        }
        b.progress+=work/parts
        if(b.progress+1e-8<1)continue
        b.progress=Math.max(0,b.progress-1)
        b.loaded=false
        b.done+=b.amount
        const path=shipment(this,b)
        this.transit[b.output]+=b.amount
        if(!input)this.buildings.get(path.at(-1)).incoming+=b.amount
        this.packets.push({key:b.output,path,d:0,n:b.amount})
      }
    }
  }

  startWave() {
    if(this.phase!=='prep'||this.teaching&&!['ready','detour','last'].includes(this.lesson))return false
    this.checkpoint=this.save(false)
    this.checkpoint.nextIn=this.teaching?null:PREP
    const reward=this.teaching?0:this.credit('metal',earlyReward(this.nextIn))
    if(this.teaching)this.lesson='battle'
    this.phase='combat'
    this.elapsed=0
    this.chain=0
    this.waveStreak=0
    this.spawned=0
    this.wave++
    this.startedWith=this.hp
    this.nextIn=0
    this.emit('start',{wave:this.wave,reward})
    return true
  }

  spawn(s) {
    const cfg=BUGS[s.type]
    const max=Math.round(cfg.hp*this.plan.hpFactor)
    this.enemies.push({
      id:++this.eid, type:s.type, hp:max, max,
      ...(isBoss(s.type)?{gate:s.source}:null),
      ...(cfg.pulse?{pulseIn:cfg.pulse.interval}:null),
      x:X(s.source),z:Z(s.source), from:s.source,to:nextTile(s.source,this.field),
      speed:cfg.pulse?cfg.speed:cfg.speed*s.v, progress:0, offset:s.offset, slow:0, hurt:0, yaw:0
    })
  }
  move(dt) {
    while(this.spawned<this.plan.count && this.plan.list[this.spawned].t<=this.elapsed){
      this.spawn(this.plan.list[this.spawned++])
    }
    const frenzy=this.desert&&this.enemies.some(e=>e.type==='devourer'&&e.hp>0)
    for(const e of this.enemies){
      if(e.hp<=0) continue
      if(e.type==='worm')e.speed=BUGS.worm.speed*(frenzy?1+rules.frenzyPercent/100:1)
      e.hurt=Math.max(0,e.hurt-dt)
      if(e.burn){
        const burn=e.burn
        this.hit(e,burn.dps*Math.min(dt,burn.remaining),this.buildings.get(burn.i),0,'magic')
        burn.remaining-=dt
        if(burn.remaining<=COOLDOWN_EPS)delete e.burn
        if(e.hp<=0)continue
      }
      e.progress+=moveSpeed(e)*dt
      e.slow=e.slow<=dt+COOLDOWN_EPS?0:e.slow-dt
      if(e.progress>=1){
        e.progress-=1
        const prev=e.from
        e.from=e.to
        if(this.field[e.from]===0) {
          e.hp=0
          this.hp=Math.max(0,this.hp-BUGS[e.type].hit)
          this.lost++
          this.emit('hitCore',{i:e.from,loss:BUGS[e.type].hit})
          continue
        }
        e.to=nextTile(e.from,this.field,prev)
      }
      const dx=X(e.to)-X(e.from), dz=Z(e.to)-Z(e.from)
      e.x=X(e.from)+dx*e.progress+dz*e.offset
      e.z=Z(e.from)+dz*e.progress-dx*e.offset
      e.yaw=Math.atan2(dx,dz)
      // Register first contact before gunfire, even for a one-shot kill.
      if(BUGS[e.type].pulse)sandAttack(this,e,dt)
      if(!isBoss(e.type)&&!this.sightings[e.type]&&this.visible(e)){
        this.sightings[e.type]=e.max
        this.emit('sighting',{type:e.type,max:e.max})
      }
    }
  }
  visible(e){return e.hp>0 && this.seen[e.progress<.5?e.from:e.to]===1}

  creditKill(b){
    b.kills++
    if(b.level>=TOWER_LIMIT||b.hp<=0)return
    b.xp=(b.xp||0)+1
    if(b.xp<killsNeeded(b))return
    b.xp-=killsNeeded(b)
    promote(b)
    // A shell can land after its launcher began a paid refit. A last
    // promotion refunds the redundant job, never the value of free levels.
    if(b.level===TOWER_LIMIT&&b.upgrade){
      const cost=b.upgrade.cost??levelCost({...b,level:b.level-1})
      this.credit('metal',cost)
      b.spent-=cost
      delete b.upgrade
    }
    this.revision++
    this.emit('upgrade',{i:b.i,level:b.level,choice:!!choicesFor(b).length,automatic:true})
  }
  hit(e,dmg,b,penetration=0,kind=damageType(b?.type),vulnerability=1) {
    if(e.hp<=0) return
    const cfg=BUGS[e.type],resist=cfg[kind]*(1-penetration)
    // Overlapping voltage fields apply the same debuff only once.
    const voltage=this.guns.some(t=>has(t,'reach')&&t.hp>0&&!t.off&&!t.upgrade&&distance(X(t.i),Z(t.i),e)<=rangeOf(t)**2)
    // Preserve fractional damage across shots. Rounding each hit to a whole
    // point would favor frequent attacks and distort armor and burst damage.
    e.hp=precise(e.hp-dmg*(1-reduction(resist))*vulnerability*(voltage?effects.reach.damage:1))
    e.hurt=.1
    if(e.hp<=0){
      this.credit('metal',cfg.reward)
      this.kills++
      this.chain=this.streak+1
      this.lastKill=this.time
      this.waveStreak=Math.max(this.waveStreak,this.chain)
      this.bestStreak=Math.max(this.bestStreak,this.chain)
      if(b)this.creditKill(b)
      this.emit('kill',{x:e.x,z:e.z,type:e.type})
    }
  }
  blast(x,z,r,dmg,b,orbital=false,penetration=0,burnDps=0) {
    for(const e of this.enemies){
      if(!this.visible(e)||distance(x,z,e)>r*r) continue
      this.hit(e,dmg,b,orbital?1:penetration)
      if(e.hp>0&&burnDps){
        // Refresh the original burn, even when another mortar lands the next hit.
        if(e.burn)e.burn.remaining=effects.stasis.duration
        else e.burn={remaining:effects.stasis.duration,dps:burnDps,i:b?.i??null}
      }
    }
    this.emit('blast',{x,z,r,orbital,plasma:b?.type==='arc'||b?.type==='rail'})
  }
  strikeIssue(){
    const w=WEAPONS.pulse
    if(this.phase!=='combat') return '开战后可呼叫'+w.name
    if(this.strikeCD>0) return w.name+'冷却中'
    if(this.stock.ammo<w.ammo||this.stock.power<w.power)return w.name+'需要 '+w.ammo+' 弹药和 '+w.power+' 电能'
    return null
  }
  strike(i) {
    const issue=this.strikeIssue()
    if(issue)return issue
    const w=WEAPONS.pulse
    if(!this.seen[i]) return '目标位于战争迷雾中'
    this.stock.ammo-=w.ammo
    this.stock.power-=w.power
    this.strikeCD=w.cooldown
    this.blast(X(i),Z(i),w.radius,w.damage,null,true)
    return null
  }
  target(b,x,z,r,laser=false) {
    let target=null,best=Infinity,rank=-Infinity,lock=-1
    const policy=b.priority||'auto'
    const packed=policy==='pack'
    const radius=packed?(b.type==='arc'?effects.chain.radius:blastRadius(b)):0
    let density
    for(const e of this.enemies){
      if(!this.visible(e)||distance(x,z,e)>r*r) continue
      // A laser keeps its lock until it loses sight, a higher class enters
      // range or the player changes the priority setting.
      if(laser){
        const weight=(elite(e)?2:0)+(b.laserTarget===e.id&&b.laserPolicy===policy?1:0)
        if(weight<lock)continue
        if(weight>lock){lock=weight;rank=-Infinity;best=Infinity}
      }
      let value=0
      if(policy==='strong')value=e.hp
      if(policy==='swift')value=e.speed
      if(packed){
        if(this.enemies.length>=64){
          density??=packCounter(this,radius)
          value=density(e)
        }else for(const other of this.enemies){
          if(this.visible(other)&&distance(e.x,e.z,other)<=radius*radius)value++
        }
      }
      // Prefer imminent breaches to break ties. In automatic mode railguns
      // also weight their targets by remaining health.
      const score=this.field[e.from]-e.progress-(policy==='auto'&&b.type==='rail'?e.hp*.065:0)
      if(value>rank||(value===rank&&score<best)){target=e;best=score;rank=value}
    }
    return target
  }
  nearest(enemy,r,exclude){
    let closest=null,d2=r*r
    for(const other of this.enemies){
      if(!this.visible(other)||exclude.includes(other))continue
      const d=distance(enemy.x,enemy.z,other)
      if(d<=d2){d2=d;closest=other}
    }
    return closest
  }
  fire(b,e,x,z) {
    const t=TYPES[b.type]
    if(b.hp<=0||b.off||b.upgrade||b.cd>0||this.stock[t.resource]<t.consume)return
    const dmg=this.damageOf(b)
    this.stock[t.resource]-=t.consume
    b.done++
    b.cd=fireRate(b)
    b.yaw=Math.atan2(e.x-x,e.z-z)
    const shot={type:b.type,i:b.i,x,z,tx:e.x,tz:e.z,level:b.level}
    switch(b.type) {
      case 'gun':{
        const piercing=has(b,'rotor')?effects.rotor.penetration:0
        const vulnerable=has(b,'execute')&&e.hp<=e.max*effects.execute.threshold
        this.hit(e,dmg,b,piercing,'physical',vulnerable?(elite(e)?effects.execute.elite:effects.execute.damage):1)
        if(has(b,'ricochet')){
          const other=this.nearest(e,effects.ricochet.radius,[e])
          if(other){
            this.hit(other,dmg*effects.ricochet.damage,b,piercing)
            shot.bounce=[other.x,other.z]
          }
        }
        if(has(b,'grenade'))this.blast(e.x,e.z,effects.grenade.radius,dmg*effects.grenade.damage,b,false,piercing)
        b.burst=(b.burst+1)%burstSize(b)
        if(b.burst>0)b.cd=burstGap(b)
        break
      }
      case 'mortar':{
        const duration=rules.shellFlight
        const v=Math.min(1-e.progress,moveSpeed(e)*duration)
        shot.tx+=v*(X(e.to)-X(e.from))
        shot.tz+=v*(Z(e.to)-Z(e.from))
        // Capture the payload at launch, including upgrades and aim, even
        // if the launcher changes level or is removed while it is in flight.
        this.shells.push({...shot,remaining:duration,duration,dmg,r:blastRadius(b),
          burnDps:has(b,'stasis')?dmg*effects.stasis.damage:0,echo:has(b,'echo'),cluster:has(b,'cluster'),penetration:has(b,'siege')?effects.siege.penetration:0})
        break
      }
      case 'arc':{
        if(has(b,'surge'))b.charge=((b.charge??0)+1)%effects.surge.shots
        const storm=has(b,'surge')&&b.charge===0
        shot.chain=storm?[]:[[e.x,e.z]]
        if(storm){
          const radius=rangeOf(b)
          this.blast(x,z,radius,dmg*effects.surge.damage,b)
          if(has(b,'frost'))for(const other of this.enemies){
            if(this.visible(other)&&distance(x,z,other)<=radius**2)other.slow=effects.frost.duration
          }
        }else{
          this.hit(e,dmg,b)
          if(has(b,'frost')){e.slow=effects.frost.duration;shot.frost=.58}
        }
        if(!storm&&has(b,'chain')){
          const chain=[e]
          while(chain.length<effects.chain.targets){
            const next=this.nearest(chain.at(-1),effects.chain.radius,chain)
            if(!next)break
            this.hit(next,dmg*effects.chain.damage**chain.length,b)
            chain.push(next)
            shot.chain.push([next.x,next.z])
          }
        }
        if(has(b,'nova'))this.blast(e.x,e.z,effects.nova.radius,dmg*effects.nova.damage,b)
        break
      }
      case 'rail':{
        const dx=Math.sin(b.yaw),dz=Math.cos(b.yaw)
        const len=rangeOf(b)+.65,half=(has(b,'wide')?effects.wide.width:rules.railWidth)/2
        shot.tx=x+dx*len
        shot.tz=z+dz*len
        shot.wide=has(b,'wide')
        if(has(b,'fork'))shot.fork=[dz*effects.fork.distance,-dx*effects.fork.distance]
        for(const other of this.enemies){
          if(!this.visible(other))continue
          const px=other.x-x,pz=other.z-z,along=px*dx+pz*dz
          if(along<0||along>len)continue
          const offset=Math.abs(px*dz-pz*dx)
          const weight=offset<=half ? 1 : shot.fork&&Math.abs(offset-effects.fork.distance)<=half ? effects.fork.damage : 0
          if(!weight)continue
          const hunter=has(b,'hunter')&&BUGS[other.type].physical?effects.hunter.damage:1
          const optic=has(b,'optic')?1+effects.optic.bonus*Math.min(1,Math.hypot(px,pz)/rangeOf(b)):1
          this.hit(other,dmg*weight*hunter*optic,b)
        }
        if(shot.fork)for(const tower of this.guns){
          if(tower===b||tower.hp<=0)continue
          const px=X(tower.i)-x,pz=Z(tower.i)-z,along=px*dx+pz*dz
          if(along>0&&along<=len&&Math.abs(px*dz-pz*dx)<=half)this.blast(X(tower.i),Z(tower.i),effects.fork.radius,dmg*effects.fork.blast,b)
        }
        if(has(b,'impact'))this.blast(e.x,e.z,effects.impact.radius,dmg*effects.impact.damage,b)
        break
      }
    }
    this.emit('shot',shot)
  }
  detonate(s){
    const b=this.buildings.get(s.i)
    const owner=b?.type==='mortar'?b:null
    // Shells already airborne in a legacy save carried boolean penetration and a slowing shell flag.
    const penetration=s.penetration??(s.ignore?effects.siege.penetration:0),burnDps=s.burnDps??(s.slow?s.dmg*effects.stasis.damage:0)
    this.blast(s.tx,s.tz,s.r??rules.blastRadius,s.dmg,owner,false,penetration,burnDps)
    if(s.echo)this.shells.push({...s,remaining:effects.echo.delay,duration:effects.echo.delay,delayed:true,echo:false,cluster:false,dmg:s.dmg*effects.echo.damage})
    if(s.cluster){
      const angle=Math.atan2(s.tx-s.x,s.tz-s.z)
      for(const sign of [-1,1])this.blast(s.tx+sign*Math.cos(angle)*effects.cluster.distance,s.tz-sign*Math.sin(angle)*effects.cluster.distance,effects.cluster.radius,s.dmg*effects.cluster.damage,owner,false,penetration,burnDps)
    }
  }

  combat(dt) {
    this.elapsed+=dt
    this.move(dt)
    for(let k=this.shells.length-1;k>=0;k--){
      const s=this.shells[k]
      s.remaining-=dt
      if(s.remaining<=0){
        this.detonate(s)
        this.shells.splice(k,1)
      }
    }
    for(const b of this.guns) {
      if(b.off||b.hp<=0||b.upgrade) continue
      const t=TYPES[b.type]
      const laser=has(b,'twin')
      if(!laser&&(b.cd>0||this.stock[t.resource]<t.consume))continue
      const x=X(b.i),z=Z(b.i)
      if(b.cd<=0&&this.stock[t.resource]>=t.consume){
        const target=this.target(b,x,z,rangeOf(b))
        if(target)this.fire(b,target,x,z)
      }
      if(laser){
        // The regular discharge pays for the laser during the same cooldown.
        const locked=b.cd>0&&this.target(b,x,z,rangeOf(b),true)
        b.laserTarget=locked?.id??null
        b.laserPolicy=b.priority||'auto'
        if(locked)this.hit(locked,this.damageOf(b)*effects.twin.laser*dt,b)
      }
    }
    this.enemies=this.enemies.filter(e=>e.hp>0)
    if(this.hp<=0){
      this.phase='defeat'
      this.emit('defeat')
    } else if(!this.enemies.length && this.spawned===this.plan.count) {
      this.shells=[]
      const reward=this.credit('metal',rules.waveReward+this.wave*rules.waveIncrement)
      this.phase=this.wave===TARGET_WAVE&&!this.endless?'victory':'prep'
      if(this.teaching)afterWave(this)
      this.nextIn=this.teaching?null:PREP
      this.plan=this.planFor(this.wave+1)
      this.emit('clear',{wave:this.wave,reward,clean:this.startedWith===this.hp})
    }
  }

  step(dt=TICK) {
    if(this.ended) return
    this.time+=dt
    const wasPreparing=this.phase==='prep'
    this.factory(dt)
    this.strikeCD=this.strikeCD<=dt+COOLDOWN_EPS?0:this.strikeCD-dt
    this.repairCD=this.repairCD<=dt+COOLDOWN_EPS?0:this.repairCD-dt
    this.advanceWork(dt)
    if(this.stations.length&&(this.damaged.length||this.stations.some(s=>s.drones?.length)))maintain(this,dt)
    if(this.phase==='combat') this.combat(dt)
    else if(this.teaching)checkOrders(this)
    else if(wasPreparing&&this.phase==='prep'&&this.nextIn!=null){
      const before=this.nextIn
      this.nextIn-=dt
      if(this.nextIn<=1e-7)this.startWave()
      else if(before>rules.alertTime+1e-7&&this.nextIn<=rules.alertTime+1e-7)this.emit('warning',{seconds:rules.alertTime})
    }
    if(this.events.length>1600) this.events.splice(0,800)
  }
  continueEndless(){
    if(this.phase!=='victory') return
    this.phase='prep'
    this.endless=true
    this.nextIn=PREP
  }

  save(withCheckpoint=true) {
    const buildings=Array.from(this.buildings.values(),({route,routes,incoming,boost,linked,fed,cycle,amount,output,...b})=>b)
    const state={version:SAVE_VERSION,mode:this.mode,classic:this.classic,loadout:this.loadout,lesson:this.lesson,coreLevel:this.coreLevel,buildings,known:[...this.known],pipes:[...this.pipes],
      repairs:this.repairs,repairCD:this.repairCD,cleared:this.cleared,sightings:this.sightings,
      cacheSites:this.terrain.flatMap((v,i)=>v==='cache'?[i]:[])}
    for(const key of ['seed','time','wave','hp','phase','endless','kills','stock','enemies','shells','packets','collected','elapsed','spawned','startedWith','lost','eid','strikeCD','nextIn','chain','lastKill','bestStreak','waveStreak']) state[key]=this[key]
    if(this.teaching){
      state.guideRead=this.guideRead
      state.guidePending=this.guidePending
    }
    if(withCheckpoint)state.checkpoint=this.checkpoint
    return clone(state)
  }
  static from(data) {
    if(!data||![3,4,5,6,7,8,9,10,SAVE_VERSION].includes(data.version)||!Array.isArray(data.buildings))throw Error('存档格式不支持')
    const s=clone(data)
    const g=new Game(s.seed,s.mode,s.loadout,{classic:s.version<11||s.classic})
    delete s.loadout
    delete s.classic
    if(!g.teaching){
      // Old basin tutorials become playable campaign positions, including
      // their paid machines and pipelines. No briefing is resumed here.
      s.lesson=null
      if(s.phase==='tutorial')s.phase='prep'
      if(s.phase==='prep'&&s.nextIn==null)s.nextIn=s.wave?PREP:FIRST_PREP
    }
    const cacheCount=g.terrain.filter(t=>t==='cache').length
    s.collected=[...new Set(s.collected||[])].filter(i=>Number.isInteger(i)&&i>=0&&i<g.terrain.length).slice(0,cacheCount)
    if(s.cacheSites)s.cacheSites=[...new Set(s.cacheSites)].filter(i=>!s.collected.includes(i)).slice(0,cacheCount-s.collected.length)
    let retrofit=0
    // A damaged save must not create an unbounded number of matrix meshes.
    const spent=s.coreLevel-1
    if(!Number.isSafeInteger(spent)||spent<0||spent>s.collected.length)s.coreLevel=1
    // Untouched legacy starters with free buildings are fresh campaigns.
    if(s.version<5&&!s.wave&&s.phase==='prep'&&!s.pipes?.length&&!s.collected.length&&
       s.buildings.length===2&&s.buildings.every(b=>b.level===1&&!b.off&&!b.done&&
         (b.type==='mine'&&b.i===starter||b.type==='foundry'&&b.i===smelter)))return g
    for(const b of s.buildings){
      if(b.type==='depot'&&!Object.hasOwn(DEPOT_SPACE,b.cargo))delete b.cargo
      if(TYPES[b.type].resource){
        b.skills??=[]
        b.xp??=0
        if(s.version<8)b.level=[0,1,2,2,2,3,4,4,5,5,6,7,8,8,9,10][b.level]??1
      }
      if(b.type==='beacon'&&s.version<6){
        // Preserve coverage for structures already supported by a legacy
        // relay. Cancel and fully refund any scan extension still being built.
        if(b.upgrade){
          const cost=levelCost(b)
          retrofit+=cost
          b.spent-=cost
          delete b.upgrade
        }
        if(b.level>1)b.legacyRange=TYPES.beacon.range+(b.level-1)*1.75
        b.level=1
      }
      if(TYPES[b.type].group===2&&s.version<11){
        if(b.upgrade){
          const cost=b.upgrade.cost??levelCost(b)
          retrofit+=cost
          b.spent=Math.max(TYPES[b.type].cost,b.spent-cost)
          delete b.upgrade
        }
        // Freeze the actual old allocation, so removing the upgrade action
        // neither shrinks a full depot nor strands buildings in a blind spot.
        if(b.type==='depot'&&b.level>1)b.legacyBins=b.level
        if(b.type==='beacon'&&Math.hypot(X(b.i),Z(b.i))<=7.5)b.legacyLink=true
        if(b.type==='beacon'&&b.level>1)b.legacyRange=(b.legacyRange??TYPES.beacon.range)+.5*(b.level-1)
        b.level=1
      }
      if(!TYPES[b.type].resource){
        const limit=maxLevelFor(b,s.coreLevel)
        b.level=Number.isSafeInteger(b.level)?clamp(b.level,1,limit):1
        if(b.level===limit)delete b.upgrade
      }
      syncHull(b,s.coreLevel,s.version>=11)
      if(b.hp<=0)b.wreck=true
      if(b.type==='repair'&&b.drones?.length)b.drones=b.drones.slice(0,3)
    }
    for(const k of Object.keys(s))if(k in g&&!['buildings','known','pipes'].includes(k))g[k]=s[k]
    g.buildings=new Map(s.buildings.map(b=>[b.i,b]))
    if(!g.teaching)g.terrain=(g.desert?desertFor:terrainFor)(g.seed,{classic:g.classic,cacheSites:s.cacheSites,occupied:g.buildings,collected:s.collected,
      seen:s.cacheSites?null:visionFor(g.buildings)})
    g.cleared=g.teaching?[]:[...new Set(g.cleared)].filter(i=>Number.isInteger(i)&&CLEARABLE.includes(g.terrain[i]))
    for(const i of g.cleared)g.terrain[i]=null
    g.known=new Set(s.known)
    // Earlier versions marked the gate as known at first contact. Keep
    // purchased walls and resume reconnaissance before the second wave.
    if(g.mode==='academy'&&!g.buildings.has(POSTS.beacon)){
      g.known.delete(GATE.i)
      if(['gaps','detour','located'].includes(g.lesson))g.lesson='scout'
    }
    g.pipes=new Set((s.pipes||[]).filter(validEdge))
    for(const i of s.collected)g.terrain[i]=null
    if(s.version===3){
      // Legacy belts weren't purchased. Keep reserves, plants and towers, move
      // old ore to compatible local buffers, and allow a one-time retrofit.
      g.stock.titanium=0
      g.packets=[]
      if(g.phase==='prep')g.nextIn=FIRST_PREP
      for(const b of g.buildings.values()){
        const input=TYPES[b.type].input
        if(!input)continue
        b.buffer=Math.min(g.stock[input],storage(b,g.coreLevel))
        g.stock[input]-=b.buffer
      }
      if(!g.buildings.has(smelter)&&!g.preview(smelter,'foundry',g.buildings,Infinity).error){
        g.buildings.set(smelter,newBuilding(smelter,'foundry'))
      }
      retrofit+=60
    }
    g.updateWorld(true)
    if(retrofit)g.credit('metal',retrofit)
    g.plan=g.planFor(g.phase==='combat'||g.phase==='defeat'?g.wave:g.wave+1)
    if(s.version<8&&g.wave===TARGET_WAVE&&g.phase==='combat'){
      // Retain progress and positions of a v7 finale already under way.
      // One living queen becomes the boss, the others join its escort.
      let changed=false
      for(const e of g.enemies)if(e.type==='queen'){
        const fraction=e.hp/e.max
        if(!changed){
          // v7 rotated entrances by spawn order. IDs keep that order even
          // if earlier queens have fallen or the player redirected the path.
          const k=e.id-(g.eid-g.spawned)-1
          const gates=g.plan.sources
          e.gate=gates[(k+g.wave-1)%gates.length]?.i
        }
        e.type=changed?'brute':'boss'
        const spec=BUGS[e.type]
        e.max=Math.round(spec.hp*g.plan.hpFactor)
        e.hp=e.max*fraction
        e.speed=spec.speed
        changed=true
      }
    }
    if(s.version<11&&g.phase==='combat'){
      for(const e of g.enemies){
        const max=Math.round(BUGS[e.type].hp*g.plan.hpFactor)
        if(e.max!==max&&e.max>0){e.hp=precise(max*e.hp/e.max);e.max=max}
      }
    }
    g.events=[]
    return g
  }
}

export function objective(g){
  return g.teaching?academyGoal(g):null
}
