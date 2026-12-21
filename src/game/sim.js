import {
  TYPES,STOCK,ORES,MAX_HP,TICK,TARGET_WAVE,NESTS,BUGS,CORE,HOME,WEAPONS,TOTAL,
  X,Z,levelCost,rangeOf,fireRate,wavePlan,clamp,idOf,dist2,PRIORITIES,CHAIN_TIME,FIRST_PREP,PREP,
  volleyTime,BURST_GAP,COOLDOWN_EPS,CORE_BONUS,expandCapacity
} from './data.js'
import {terrainFor,visionFor,flowField,nextTile,approach} from './map.js'

import {planPipe,rebuildPipes,shipment,productionRates,PIPE_SPEED,storage,rawKeys,validEdge,processor} from './pipes.js'

import {has,upgradeTime,damageScale,burstSize,blastRadius,choicesFor} from './skills.js'

const starter=idOf(5,-2),smelter=idOf(3,-2)
const newBuilding=(i,type)=>({i,type,level:1,spent:TYPES[type].cost,progress:0,cd:0,burst:0,done:0,kills:0,off:false,yaw:0,...(TYPES[type].resource?{skills:[]}:null)})
const newStock=()=>({metal:0,iron:0,crystal:0,titanium:0,ammo:0,power:0})
const distance=(x,z,e)=>(x-e.x)**2+(z-e.z)**2
const clone=obj=>JSON.parse(JSON.stringify(obj))
const SAVE_VERSION=6
const precise=value=>Math.round(value*1e8)/1e8

export class Game {
  constructor(seed=712) {
    this.seed=seed
    this.terrain=terrainFor(seed)
    this.time=0
    this.wave=0
    this.hp=MAX_HP
    this.coreLevel=1
    this.phase='tutorial'
    this.endless=false
    this.kills=0
    this.chain=0
    this.lastKill=-1
    this.bestStreak=0
    this.waveStreak=0
    this.stock={...newStock(),metal:415}
    this.buildings=new Map()
    this.pipes=new Set()
    this.enemies=[]
    this.shells=[]
    this.packets=[]
    this.known=new Set()
    this.bonus=0
    this.collected=[]
    this.elapsed=0
    this.spawned=0
    this.startedWith=0
    this.lost=0
    this.eid=0
    this.strikeCD=0
    this.events=[]
    this.revision=0
    this.visionRevision=0
    this.nextIn=null
    this.plan=wavePlan(1)
    this.updateWorld(true)
    this.checkpoint=null
  }

  get ended(){return this.phase==='defeat'||this.phase==='victory'}
  // A chest can only be recovered once. Deriving the balance also credits
  // already opened chests in older campaigns and keeps checkpoints atomic.
  get matrices(){return this.collected.length-(this.coreLevel-1)}
  get coreCost(){return 100+(this.coreLevel-1)*50}
  get coreMultiplier(){return 1+(this.coreLevel-1)*CORE_BONUS/100}
  get hasPower(){return this.plants.some(b=>b.type==='power')}
  get streak(){return this.phase==='combat'&&this.time-this.lastKill<CHAIN_TIME?this.chain:0}

  emit(kind,more={}) { this.events.push({kind,...more}) }
  drain(){ const list=this.events; this.events=[]; return list }
  count(type){let n=0; for(const b of this.buildings.values()) if(b.type===type) n++; return n}
  routes(field=this.field){return this.phase==='tutorial'?[]:this.plan.sources.map(n=>approach(n.i,field))}
  damageOf(b) {
    const t=TYPES[b.type]
    return precise(t.damage*damageScale(b)*this.coreMultiplier*(t.resource==='power'&&this.violet?1.25:1))
  }
  capacity(){
    const bank={metal:450,iron:0,crystal:0,titanium:0,ammo:36,power:60}
    for(const b of this.buildings.values()){
      const input=TYPES[b.type].input
      if(input) bank[input]+=storage(b,this.coreLevel)
      if(b.type==='foundry') bank.metal+=30*b.level
      if(b.type==='ammo') bank.ammo+=84*b.level
      if(b.type==='power') bank.power+=140*b.level
    }
    for(const key of ['metal','ammo','power'])bank[key]=expandCapacity(bank[key],this.coreLevel)
    return bank
  }

  updateWorld(vision=false) {
    this.field=flowField(this.terrain,this.buildings)
    if(vision){
      this.seen=visionFor(this.buildings)
      this.visionRevision++
      for(const n of NESTS) if(this.seen[n.i]&&!this.known.has(n.i)){
        this.known.add(n.i)
        this.emit('discover',{i:n.i,nest:n})
      }
    }
    this.cap=this.capacity()
    this.plants=[]
    this.guns=[]
    for(const b of this.buildings.values()){
      const t=TYPES[b.type]
      if(t.group===0)this.plants.push(b)
      if(t.resource)this.guns.push(b)
    }
    rebuildPipes(this)
    this.revision++
  }

  previewPipe(path,erase=false){return planPipe(this,path,erase)}
  layPipe(path,erase=false){
    const plan=planPipe(this,path,erase)
    if(plan.error||!plan.changes.length)return plan
    this.stock.metal-=plan.price
    for(const key of plan.changes){
      if(erase)this.pipes.delete(key)
      else this.pipes.add(key)
    }
    rebuildPipes(this)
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
      if(b.off||b.upgrade)continue
      const t=TYPES[b.type],burst=burstSize(b)
      rates[t.resource].usage+=t.consume*burst/volleyTime(b)
    }
    return rates
  }

  preview(i,type,buildings=this.buildings,available=this.stock.metal) {
    const t=TYPES[type]
    if(!t || !(Number.isInteger(i)&&i>=0&&i<TOTAL)) return {error:'超出地图范围'}
    if(this.ended) return {error:'战役已结束'}
    if(!this.seen[i]) return {error:'战争迷雾中，请先部署视野塔'}
    if(CORE.includes(i)||buildings.has(i)) return {error:'该地块已有建筑'}
    const terrain=this.terrain[i]
    if(this.phase==='tutorial'){
      const mine=type==='mine'&&terrain==='titanium'&&!this.count('mine')
      const furnace=type==='foundry'&&this.count('mine')&&!this.count('foundry')
      if(!mine&&!furnace)return {error:'请先接通第一条合金产线'}
    }
    if(type==='mine'&&!ORES[terrain]) return {error:'采矿机只能放在矿脉上'}
    if(type!=='mine'&&terrain) return {error:ORES[terrain]?'这里是矿脉，请使用采矿机':terrain==='cache'?'先回收补给箱':'地形不可建造'}
    if(available<t.cost) return {error:'合金不足，还需要 '+Math.ceil(t.cost-available)}
    if(type==='mine') return {field:this.field}
    if(this.enemies.some(e=>e.from===i||e.to===i)) return {error:'虫群正在经过此处'}
    const field=flowField(this.terrain,buildings,i)
    if(NESTS.some(s=>field[s.i]<0)||this.enemies.some(e=>field[e.from]<0||field[e.to]<0)){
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
      this.buildings.set(i,newBuilding(i,'wall'))
      this.emit('build',{i,type:'wall'})
    }
    if(plan.filled.length){
      this.stock.metal-=plan.price
      this.updateWorld()
    }
    return plan
  }

  build(i,type) {
    const {error}=this.preview(i,type)
    if(error) return error
    const b=newBuilding(i,type)
    b.yaw=Math.atan2(X(i),Z(i))
    this.stock.metal-=b.spent
    this.buildings.set(i,b)
    this.updateWorld(type==='beacon')
    this.emit('build',{i,type})
    return null
  }
  refund(b){return this.phase==='tutorial'||b.type==='wall'?b.spent:Math.ceil(b.spent*.8)}
  sell(i) {
    const b=this.buildings.get(i)
    if(!b||this.ended) return '此处没有可拆除的建筑'
    if(b.type==='beacon'){
      const light=visionFor(this.buildings,i)
      for (const j of this.buildings.keys()) if(j!==i&&!light[j]) return '此塔仍为其他建筑提供视野'
    }
    this.stock.metal+=this.refund(b)
    this.buildings.delete(i)
    this.updateWorld(b.type==='beacon')
    this.emit('sell',{i,value:this.refund(b)})
    return null
  }
  upgrade(i) {
    const b=this.buildings.get(i)
    if(this.ended||(!b&&i!==HOME)) return '无法升级'
    if(this.phase==='tutorial')return '请先把合金产线接回核心'
    if(i===HOME){
      if(this.matrices<1)return '请在补给箱中寻找核心矩阵'
      if(this.stock.metal<this.coreCost)return '合金不足，还需要 '+Math.ceil(this.coreCost-this.stock.metal)
      this.stock.metal-=this.coreCost
      this.coreLevel++
      this.cap=this.capacity()
      rebuildPipes(this)
      this.revision++
      this.emit('upgrade',{i,level:this.coreLevel})
      return null
    }
    if(b.type==='beacon')return '在视野边缘部署另一座视野塔'
    if(b.upgrade)return '正在升级，请稍候'
    if(choicesFor(b).length)return '请先选择一项特化能力'
    if(b.level>=(TYPES[b.type].maxLevel||3)) return '已达到最高等级'
    const cost=levelCost(b)
    if(this.stock.metal<cost) return '升级需要 '+cost+' 合金'
    this.stock.metal-=cost
    b.spent+=cost
    const duration=upgradeTime(b)
    b.upgrade={remaining:duration,duration}
    b.burst=0
    if(TYPES[b.type].resource)this.revision++
    else this.updateWorld()
    this.emit('construction',{i,duration})
    return null
  }
  chooseSkill(i,id) {
    const b=this.buildings.get(i)
    if(this.ended||!choicesFor(b).includes(id))return '该特化能力不可用'
    b.skills.push(id)
    this.revision++
    this.emit('specialize',{i,id})
    return null
  }
  advanceWork(dt){
    let refresh=false
    for(const b of this.buildings.values()){
      if(b.cd>0)b.cd=b.cd<=dt+COOLDOWN_EPS?0:b.cd-dt
      if(!b.upgrade)continue
      b.upgrade.remaining-=dt
      if(b.upgrade.remaining>1e-7)continue
      delete b.upgrade
      b.level++
      if(TYPES[b.type].resource)this.revision++
      else refresh=true
      this.emit('upgrade',{i:b.i,level:b.level,choice:!!choicesFor(b).length})
    }
    if(refresh)this.updateWorld()
  }
  toggle(i) {
    const b=this.buildings.get(i)
    if(!b||b.type==='wall'||b.type==='beacon'||this.ended||b.upgrade||this.phase==='tutorial') return
    b.off=!b.off
    this.updateWorld()
  }
  setPriority(i,key) {
    const b=this.buildings.get(i)
    if(!b||!TYPES[b.type].resource||this.ended||!Object.hasOwn(PRIORITIES,key))return '无法更改目标优先级'
    b.priority=key
    return null
  }
  collect(i) {
    if(!this.seen[i]||this.terrain[i]!=='cache'||this.ended||this.phase==='tutorial') return false
    this.terrain[i]=null
    this.collected.push(i)
    this.stock.metal+=75
    this.stock.ammo+=30
    this.updateWorld(true)
    this.emit('collect',{i})
    return true
  }
  repair() {
    if(this.hp>=MAX_HP||this.ended) return '核心完整，无需修复'
    if(this.stock.metal<40) return '修复需要 40 合金'
    this.stock.metal-=40
    this.hp=Math.min(MAX_HP,this.hp+200)
    this.emit('repair',{i:HOME})
    return null
  }
  // Status is shared by the UI and the simulation. Committed ore stays committed while a
  // processor is running. Completed packets travel along a snapshot of the route.
  status(b){
    if(b.upgrade)return 'upgrading'
    if(b.off) return 'off'
    const t=TYPES[b.type]
    if(t.group===0){
      if(!b.route.length)return t.input?'return':'unlinked'
      if(!t.input){
        if(shipment(this,b))return 'running'
        return b.routes.every(p=>this.buildings.get(p.at(-1)).upgrade)?'waiting':'full'
      }
      if(this.stock[b.output]+this.transit[b.output]+b.amount>this.cap[b.output]+1e-5)return 'full'
      if(!b.loaded&&b.buffer<2)return 'starved'
      return 'running'
    }
    if(t.resource) {
      if(this.stock[t.resource]<t.consume) return 'empty'
      return b.cd>0?'cool':'ready'
    }
    return 'online'
  }
  transit=newStock()
  get salvaging(){return !this.smelting && this.stock.metal<TYPES.mine.cost && this.phase==='prep'&&!this.plants.some(b=>b.upgrade&&(b.output==='titanium'||b.type==='foundry'))}
  factory(dt) {
    // Emergency scrap recovery prevents a soft lock after dismantling the last smelter.
    if(this.salvaging)this.stock.metal=Math.min(TYPES.mine.cost,this.stock.metal+dt)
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
        this.stock[p.key]+=p.n
        if(p.key==='metal'&&this.phase==='tutorial'){
          this.phase='prep'
          this.nextIn=FIRST_PREP
          this.revision++
          this.emit('detected',{seconds:FIRST_PREP})
        }
        this.packets.splice(k,1)
      }
    }
    for(const b of this.plants){
      if(this.status(b)!=='running') continue
      const input=TYPES[b.type].input
      if(input&&!b.loaded){b.buffer-=2;this.stock[input]-=2;b.loaded=true}
      b.progress+=dt/b.cycle
      if(b.progress+1e-8>=1) {
        b.progress=Math.max(0,b.progress-1)
        b.loaded=false
        b.done+=b.amount
        this.transit[b.output]+=b.amount
        const path=shipment(this,b)
        if(!input)this.buildings.get(path.at(-1)).incoming+=b.amount
        this.packets.push({key:b.output,path,d:0,n:b.amount})
      }
    }
  }

  startWave() {
    if(this.phase!=='prep') return false
    this.checkpoint=this.save(false)
    this.checkpoint.nextIn=PREP
    this.phase='combat'
    this.elapsed=0
    this.chain=0
    this.waveStreak=0
    this.spawned=0
    this.wave++
    this.startedWith=this.hp
    this.strikeCD=0
    this.nextIn=0
    this.emit('start',{wave:this.wave})
    return true
  }

  spawn(s) {
    const cfg=BUGS[s.type]
    const max=Math.round(cfg.hp*this.plan.hpFactor)
    this.enemies.push({
      id:++this.eid, type:s.type, hp:max, max,
      x:X(s.source),z:Z(s.source), from:s.source,to:nextTile(s.source,this.field),
      speed:cfg.speed*s.v, progress:0, offset:s.offset, slow:0, hurt:0, yaw:0
    })
  }
  move(dt) {
    while(this.spawned<this.plan.count && this.plan.list[this.spawned].t<=this.elapsed){
      this.spawn(this.plan.list[this.spawned++])
    }
    for(const e of this.enemies){
      if(e.hp<=0) continue
      e.slow=Math.max(0,e.slow-dt)
      e.hurt=Math.max(0,e.hurt-dt)
      e.progress+=e.speed*(e.slow>0?(e.type==='queen'?.8:.58):1)*dt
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
    }
  }
  visible(e){return e.hp>0 && this.seen[e.progress<.5?e.from:e.to]===1}

  hit(e,dmg,b,ignore=false) {
    if(e.hp<=0) return
    const cfg=BUGS[e.type]
    const armor=ignore?0:(cfg.armor||0)*(b?.type==='gun'?1:.36)
    // Preserve fractional damage across shots. Rounding each hit to a whole
    // point would favor frequent attacks and distort armor and burst damage.
    e.hp=precise(e.hp-dmg*(1-armor))
    e.hurt=.1
    if(e.hp<=0){
      this.stock.metal+=cfg.reward
      this.kills++
      this.chain=this.streak+1
      this.lastKill=this.time
      this.waveStreak=Math.max(this.waveStreak,this.chain)
      this.bestStreak=Math.max(this.bestStreak,this.chain)
      if(b)b.kills++
      this.emit('kill',{x:e.x,z:e.z,type:e.type})
    }
  }
  blast(x,z,r,dmg,b,orbital=false,ignore=false,slow=0) {
    for(const e of this.enemies){
      if(!this.visible(e)||distance(x,z,e)>r*r) continue
      this.hit(e,dmg,b,orbital||ignore)
      if(slow)e.slow=Math.max(e.slow,slow)
    }
    this.emit('blast',{x,z,r,orbital,slow,plasma:b?.type==='arc'})
  }
  strike(i) {
    const w=WEAPONS.pulse
    if(this.phase!=='combat') return '开战后可呼叫轨道打击'
    if(this.strikeCD>0) return '轨道打击冷却中'
    if(!this.seen[i]) return '目标位于战争迷雾中'
    if(this.stock.power<w.cost) return '轨道打击需要 40 电能'
    this.stock.power-=w.cost
    this.strikeCD=w.cooldown
    this.blast(X(i),Z(i),w.radius,w.damage,null,true)
    return null
  }
  target(b,x,z,r) {
    let target=null,best=Infinity,rank=-Infinity
    const policy=b.priority||'auto'
    for(const e of this.enemies){
      if(!this.visible(e)||distance(x,z,e)>r*r) continue
      let value=0
      if(policy==='strong')value=e.hp
      if(policy==='swift')value=e.speed
      if(policy==='pack'){
        const d=b.type==='arc'?2.15:blastRadius(b)
        for(const other of this.enemies){
          if(this.visible(other)&&distance(e.x,e.z,other)<=d*d)value++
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
    if(b.off||b.upgrade||b.cd>0||this.stock[t.resource]<t.consume)return
    const dmg=this.damageOf(b)
    this.stock[t.resource]-=t.consume
    b.done++
    b.cd=fireRate(b)
    b.yaw=Math.atan2(e.x-x,e.z-z)
    const shot={type:b.type,i:b.i,x,z,tx:e.x,tz:e.z,level:b.level}
    switch(b.type) {
      case 'gun':{
        const piercing=has(b,'pierce')
        this.hit(e,has(b,'execute')&&e.hp<=e.max*.5?dmg*3:dmg,b,piercing)
        if(has(b,'ricochet')){
          const other=this.nearest(e,2,[e])
          if(other){
            this.hit(other,dmg*.75,b,piercing)
            shot.bounce=[other.x,other.z]
          }
        }
        if(has(b,'grenade'))this.blast(e.x,e.z,1.25,dmg*.45,b,false,piercing)
        b.burst=(b.burst+1)%burstSize(b)
        if(b.burst>0)b.cd=BURST_GAP
        break
      }
      case 'mortar':{
        const duration=.38
        const v=Math.min(1-e.progress,e.speed*(e.slow>0?.58:1)*duration)
        shot.tx+=v*(X(e.to)-X(e.from))
        shot.tz+=v*(Z(e.to)-Z(e.from))
        // Capture the payload at launch, including upgrades and aim, even
        // if the launcher changes level or is removed while it is in flight.
        this.shells.push({...shot,remaining:duration,duration,dmg,r:blastRadius(b),
          slow:has(b,'stasis')?2:0,echo:has(b,'echo'),cluster:has(b,'cluster'),ignore:has(b,'siege')})
        break
      }
      case 'arc':{
        const chain=[e]
        shot.chain=[[e.x,e.z]]
        this.hit(e,dmg,b)
        if(has(b,'frost')){
          for(const other of this.enemies)if(this.visible(other)&&distance(e.x,e.z,other)<=2.1**2)
            other.slow=Math.max(other.slow,1.6)
          shot.frost=2.1
        }else if(has(b,'chain')){
          while(chain.length<3){
            const next=this.nearest(chain.at(-1),2.15,chain)
            if(!next)break
            chain.push(next)
            shot.chain.push([next.x,next.z])
            this.hit(next,dmg,b)
          }
        }
        if(has(b,'nova'))this.blast(e.x,e.z,2,dmg*.85,b)
        if(has(b,'twin')){
          const other=this.nearest(e,3,[e])||e
          shot.twin=[other.x,other.z]
          this.hit(other,dmg*2,b)
        }
        break
      }
      case 'rail':{
        const dx=Math.sin(b.yaw),dz=Math.cos(b.yaw)
        const len=rangeOf(b)+.65,half=has(b,'wide')?.9:.49
        shot.tx=x+dx*len
        shot.tz=z+dz*len
        shot.wide=has(b,'wide')
        if(has(b,'fork'))shot.fork=[dz*1.06,-dx*1.06]
        for(const other of this.enemies){
          if(!this.visible(other))continue
          const px=other.x-x,pz=other.z-z,along=px*dx+pz*dz
          if(along<0||along>len)continue
          const offset=Math.abs(px*dz-pz*dx)
          const weight=offset<=half ? 1 : shot.fork&&Math.abs(offset-1.06)<=half ? .7 : 0
          if(weight)this.hit(other,dmg*weight*(has(b,'hunter')&&BUGS[other.type].armor?2:1),b,true)
        }
        if(has(b,'impact'))this.blast(e.x,e.z,2.3,dmg*1.15,b,false,true)
        break
      }
    }
    this.emit('shot',shot)
  }
  detonate(s){
    const b=this.buildings.get(s.i)
    const owner=b?.type==='mortar'?b:null
    this.blast(s.tx,s.tz,s.r??1.65,s.dmg,owner,false,s.ignore,s.slow)
    if(s.echo)this.shells.push({...s,remaining:.45,duration:.45,delayed:true,echo:false,cluster:false,dmg:s.dmg*.6})
    if(s.cluster){
      const angle=Math.atan2(s.tx-s.x,s.tz-s.z)
      for(const sign of [-1,1])this.blast(s.tx+sign*Math.cos(angle)*1.25,s.tz-sign*Math.sin(angle)*1.25,1.55,s.dmg*.65,owner,false,s.ignore,s.slow)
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
      if(b.off||b.upgrade||b.cd>0) continue
      const t=TYPES[b.type]
      if(this.stock[t.resource]<t.consume) continue
      const x=X(b.i),z=Z(b.i)
      const target=this.target(b,x,z,rangeOf(b))
      if(target) this.fire(b,target,x,z)
    }
    this.enemies=this.enemies.filter(e=>e.hp>0)
    if(this.hp<=0){
      this.phase='defeat'
      this.emit('defeat')
    } else if(!this.enemies.length && this.spawned===this.plan.count) {
      this.shells=[]
      const reward=65+this.wave*7
      this.stock.metal+=reward
      this.phase=this.wave===TARGET_WAVE&&!this.endless?'victory':'prep'
      this.nextIn=PREP
      this.plan=wavePlan(this.wave+1)
      this.emit('clear',{wave:this.wave,reward,clean:this.startedWith===this.hp})
    }
  }

  step(dt=TICK) {
    if(this.ended) return
    this.time+=dt
    const wasPreparing=this.phase==='prep'
    this.factory(dt)
    this.strikeCD=Math.max(0,this.strikeCD-dt)
    this.advanceWork(dt)
    if(this.phase==='combat') this.combat(dt)
    else if(wasPreparing&&this.phase==='prep'){
      const before=this.nextIn
      this.nextIn-=dt
      if(this.nextIn<=1e-7)this.startWave()
      else if(before>10+1e-7&&this.nextIn<=10+1e-7)this.emit('warning')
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
    const state={version:SAVE_VERSION,coreLevel:this.coreLevel,buildings,known:[...this.known],pipes:[...this.pipes]}
    for(const key of ['seed','time','wave','hp','phase','endless','kills','stock','enemies','shells','packets','collected','elapsed','spawned','startedWith','lost','eid','strikeCD','nextIn','chain','lastKill','bestStreak','waveStreak']) state[key]=this[key]
    if(withCheckpoint)state.checkpoint=this.checkpoint
    return clone(state)
  }
  static from(data) {
    if(!data||![3,4,5,SAVE_VERSION].includes(data.version)||!Array.isArray(data.buildings))throw Error('存档格式不支持')
    const s=clone(data)
    const g=new Game(s.seed)
    s.collected=[...new Set(s.collected||[])]
    // A damaged save must not create an unbounded number of matrix meshes.
    const spent=s.coreLevel-1
    if(!Number.isSafeInteger(spent)||spent<0||spent>s.collected.length)s.coreLevel=1
    // Restore genuine campaigns; an untouched legacy start gets the new onboarding.
    if(s.version<5&&!s.wave&&s.phase==='prep'&&!s.pipes?.length&&!s.collected.length&&
       s.buildings.length===2&&s.buildings.every(b=>b.level===1&&!b.off&&!b.done&&
         (b.type==='mine'&&b.i===starter||b.type==='foundry'&&b.i===smelter)))return g
    for(const b of s.buildings){
      if(TYPES[b.type].resource)b.skills??=[]
      if(b.type==='beacon'&&s.version<6){
        // Preserve coverage for structures already supported by a legacy
        // relay. Cancel and fully refund any scan extension still being built.
        if(b.upgrade){
          const cost=levelCost(b)
          s.stock.metal+=cost
          b.spent-=cost
          delete b.upgrade
        }
        if(b.level>1)b.legacyRange=TYPES.beacon.range+(b.level-1)*1.75
        b.level=1
      }
    }
    for(const k of Object.keys(s))if(k in g&&!['buildings','known','pipes'].includes(k))g[k]=s[k]
    g.buildings=new Map(s.buildings.map(b=>[b.i,b]))
    g.known=new Set(s.known)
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
      g.stock.metal+=60
    }
    g.updateWorld(true)
    g.plan=wavePlan(g.phase==='combat'||g.phase==='defeat'?g.wave:g.wave+1)
    g.events=[]
    return g
  }
}

// Each objective is derived from the live buildings and actual paid network.
// Either weapon family can carry the opening.
export function pipelineGoal(g,raw,num){
  const name=TYPES[processor[raw]].name
  const active=g.plants.filter(b=>!b.off)
  const mines=active.filter(b=>b.type==='mine'&&b.output===raw)
  if(mines.some(b=>b.linked))return null
  const plants=active.filter(b=>b.type===processor[raw])
  if(!mines.length)return {num,title:'开采'+STOCK[raw].name,text:'在'+ORES[raw].name+'上放置采矿机，为'+name+'备料',tool:'mine',ore:raw}
  if(!plants.length)return {num:num+1,title:'建造'+name,text:'选矿机旁的空地，缩短原料管线',tool:processor[raw]}
  const connected=plants.find(b=>b.fed)
  if(connected)return {num:num+2,title:'接回核心基地',text:'铺设成品管线，从'+name+'接到核心',tool:'pipe',from:connected.i,to:HOME}
  let d=Infinity,from,to
  for(const m of mines)for(const p of plants){
    const cost=dist2(m.i,p.i)
    if(cost<d){d=cost;from=m.i;to=p.i}
  }
  return {num:num+2,title:'铺设地下管线',text:'点此进入地下层，将矿机接到'+name,tool:'pipe',from,to}
}
export function tutorialGoal(g){
  const m=g.plants.find(b=>b.type==='mine')
  const f=g.plants.find(b=>b.type==='foundry')
  if(!m)return {num:1,title:'开采钛金矿',text:'把采矿机放在右侧金色矿脉上',tool:'mine',ore:'titanium',at:starter}
  if(!f)return {num:2,title:'建造合金炉',text:'在矿机和核心之间建一座合金炉',tool:'foundry',at:smelter}
  if(!f.fed)return {num:3,title:'铺设原料管线',text:'选地下管线，依次点采矿机和合金炉',tool:'pipe',from:m.i,to:f.i}
  if(!f.route.length)return {num:4,title:'将合金运回核心',text:'继续铺管，依次点合金炉和核心基地',tool:'pipe',from:f.i,to:HOME}
  const text=g.transit.metal?'合金正在运回核心':f.loaded||f.buffer?'合金炉正在冶炼，等待首批合金出炉':g.transit.titanium?'钛金矿正在运入合金炉':'矿机已启动，正在采集第一批钛金矿'
  return {num:5,title:'等待首批合金',text,tool:null}
}
export function objective(g){
  if(g.phase==='tutorial')return tutorialGoal(g)
  const bullets=g.guns.some(b=>TYPES[b.type].resource==='ammo')
  const energy=g.guns.some(b=>TYPES[b.type].resource==='power')
  const power=pipelineGoal(g,'crystal',1),ammo=pipelineGoal(g,'iron',1)
  const electric=(energy&&!bullets)||(!bullets&&ammo&&(!power||power.num>ammo.num))
  if(!(bullets&&!ammo)&&!(energy&&!power)){
    const goal=electric?power:ammo
    if(goal)return goal
    return {num:4,title:electric?'架设电弧塔':'架设机枪塔',text:'在红色进攻路线旁部署第一座防御塔',tool:electric?'arc':'gun'}
  }
  const metal=pipelineGoal(g,'titanium',3)
  if(metal?.tool==='pipe'&&g.wave<=3)return {...metal,num:5,title:'接通合金生产线',text:metal.to===HOME?'把合金炉连接到核心，回收建造合金':'在地下层把金色矿机连接到合金炉'}
  if(!g.wave)return {num:5,title:'准备迎击虫群',text:'倒计时结束自动开战，也可提前迎敌',tool:null}
  if(power&&g.wave<=4)return {...power,num:power.num+5}
  if(!g.count('beacon'))return {num:9,title:'向外探索',text:'在迷雾边缘部署视野塔，寻找虫巢和稀有矿',tool:'beacon'}
  if(!g.count('wall')&&g.wave<6)return {num:10,title:'构筑迷宫',text:'沿进攻路线拖动布墙，让虫群在火力下绕行',tool:'wall'}
  return {num:11,title:'坚守核心',text:'已发现虫巢 '+g.known.size+' / '+NESTS.length+'　·　累计歼敌 '+g.kills,tool:null}
}
