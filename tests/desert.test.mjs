import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {
  X,Z,idOf as at,texelOf,dist2,HOME,CORE,NEAR,RANGE,TOTAL,GRID,MAX_TILES,ORES,TICK,
  BUGS,TYPES,DEFENSE,RESIST_VALUES,TARGET_WAVE,wavePlan,WEAPONS,DESERT_HP
} from '../src/game/data.js'
import {approach} from '../src/game/map.js'
import {pipeRuns,flowMarkers} from '../src/view/flow.js'
import {pipePath,edge,ends,validEdge} from '../src/game/pipes.js'
import {assignments,sandAttack,strongestTower} from '../src/game/structures.js'
import {kitFor,TACTICS} from '../src/game/deployment.js'
import {Progress,STAGES} from '../src/game/progress.js'
import {buildingDetail,signalsFor} from '../src/layout.js'

const time=(g,secs)=>{for(let i=0;i<Math.round(secs/TICK);i++)g.step()}
const add=(g,type,x,z)=>{
  const i=at(x,z)
  assert.equal(g.build(i,type),null,[type,x,z].join(' '))
  return g.buildings.get(i)
}
const emit=(g,type)=>{
  g.spawn({type,source:g.nests[0].i,offset:0,v:1})
  return g.enemies.at(-1)
}
test('both expeditions shuffle their near ores, retain three usable supply chains and restore exactly',()=>{
  assert.equal(RANGE,6.5)
  for(const mode of ['campaign','dunes']){
    const layouts=new Set()
    for(let seed=1;seed<=125;seed++){
      const g=new Game(seed,mode),minerals=g.terrain.flatMap((t,i)=>g.seen[i]&&ORES[t]?[i]:[])
      assert.equal(minerals.length,5)
      for(const t of Object.keys(ORES))assert.ok(minerals.some(i=>g.terrain[i]===t))
      for(const i of minerals){
        assert.ok(dist2(i,HOME)>=16&&dist2(i,HOME)<=36)
        assert.ok(NEAR[i].filter(n=>g.seen[n]&&!g.terrain[n]).length>=3)
        assert.ok(minerals.every(j=>j===i||dist2(i,j)>=8))
      }
      layouts.add(minerals.join(','))
      for(const n of g.nests){
        assert.equal(g.seen[n.i],0)
        const path=approach(n.i,g.field)
        assert.ok(CORE.includes(path.at(-1)))
        assert.ok(path.every((i,k)=>!k||NEAR[path[k-1]].includes(i)))
      }
      assert.equal(g.seen[at(6,2)],1)
      assert.equal(g.seen[at(7,0)],0)
      const titanium=minerals.find(i=>g.terrain[i]==='titanium')
      assert.equal(g.build(titanium,'mine'),null)
      const furnace=NEAR[titanium].find(i=>g.seen[i]&&!g.preview(i,'foundry').error)
      assert.equal(g.build(furnace,'foundry'),null)
      for(const path of [[titanium,furnace],pipePath(furnace,HOME)])assert.equal(g.layPipe(path).error,null)
      const before=g.stock.metal
      time(g,9)
      assert.ok(g.stock.metal>before)
      const h=Game.from(g.save())
      assert.deepEqual(h.terrain,g.terrain)
      assert.deepEqual(h.seen,g.seen)
      assert.deepEqual(h.pipes,g.pipes)
    }
    assert.ok(layouts.size>=122)
  }
  for(const mode of ['academy','range'])assert.deepEqual(new Game(3,mode).terrain,new Game(333,mode).terrain)
})
test('desert extends the old grid without aliasing tile IDs, texels or edges',()=>{
  const basin=new Game(),g=Game.dunes(),texels=new Set(),keys=new Set()
  assert.equal(basin.terrain.length,TOTAL)
  assert.equal(GRID,43)
  assert.equal(g.terrain.length,43**2)
  assert.equal(g.nests.length,4)
  assert.ok(g.nests.every((n,j)=>dist2(n.i,HOME)>dist2(basin.nests[j].i,HOME)))
  for(const i of g.terrain.keys()){
    assert.equal(at(X(i),Z(i)),i)
    if(i<TOTAL)assert.equal((Z(i)+18)*37+X(i)+18,i)
    texels.add(texelOf(i))
    for(const j of NEAR[i]){
      assert.equal(dist2(i,j),1)
      assert.ok(NEAR[j].includes(i))
      if(j<i)continue
      const k=edge(i,j)
      assert.equal(k,edge(j,i))
      assert.equal(validEdge(k),true)
      assert.deepEqual(ends(k),[i,j])
      assert.ok(!keys.has(k))
      keys.add(k)
    }
  }
  assert.equal(texels.size,MAX_TILES)
  assert.equal(keys.size,2*GRID*(GRID-1))
  assert.deepEqual(['ridge','pool','ruins'].map(t=>g.terrainInfo[t].name),['赤岩石柱','绿洲','荒废聚落'])
  const caches=g.terrain.flatMap((v,i)=>v==='cache'?[i]:[])
  assert.ok(caches.length>=8)
  for(const a of caches)assert.ok(caches.every(b=>a===b||dist2(a,b)>=49))
  const path=pipePath(at(16,0),at(21,0))
  assert.ok(basin.previewPipe(path).error)
  g.seen.fill(1)
  assert.equal(g.layPipe(path).price,5)
  assert.deepEqual(Game.from(g.save()).pipes,g.pipes)
})
test('transport arrows follow world coordinates across all four edges of the old basin',()=>{
  const g=Game.dunes()
  g.seen.fill(1)
  for(const [dx,dz] of [[1,0],[0,-1],[-1,0],[0,1]]){
    const route=pipePath(at(dx*16,dz*16),at(dx*21,dz*21))
    const plant={routes:[route],output:'ammo',hp:100}
    g.plants=[plant]
    const runs=pipeRuns(g)
    assert.equal(runs.length,1)
    assert.equal(runs[0].length,5)
    assert.equal(runs[0].pieces.some(p=>p.r),false)
    for(let t=0;t<1;t+=.05){
      let prev=16
      flowMarkers(runs[0],t,(x,z,yaw)=>{
        assert.ok(Math.abs(x*dz-z*dx)<1e-7)
        assert.ok(Math.abs(Math.sin(yaw)-dx)<1e-7&&Math.abs(Math.cos(yaw)-dz)<1e-7)
        const d=x*dx+z*dz
        assert.ok(d>prev&&d<21)
        prev=d
      })
    }
    plant.hp=0
    assert.deepEqual(pipeRuns(g),[])
  }
})
test('campaign HP grows more gently, lessons stay separate, only the desert finale spawns a devourer',()=>{
  for(let wave=1;wave<=TARGET_WAVE;wave++){
    const a=wavePlan(wave,703),d=wavePlan(wave,703,true)
    assert.ok(wave===1?a.hpFactor===1:a.hpFactor<DESERT_HP[wave])
    assert.equal(d.hpFactor,DESERT_HP[wave])
    assert.equal(d.list.filter(s=>s.type==='devourer').length,wave===15?1:0)
    assert.equal(!!d.mix.worm,wave>=3)
    assert.ok(!d.mix.boss&&!a.mix.worm&&!a.mix.devourer)
    assert.ok(d.list.every(s=>d.sources.some(n=>n.i===s.source)))
  }
  assert.equal(wavePlan(15).hpFactor,20.8)
  assert.equal(wavePlan(15,703,true).hpFactor,24.4)
  assert.equal(wavePlan(16,703,true).mix.devourer,undefined)
  assert.equal(BUGS.worm.speed,BUGS.queen.speed)
  assert.ok(BUGS.devourer.speed<BUGS.boss.speed)
  for(const [type,phys] of [['worm',0],['devourer',2]]){
    assert.equal(BUGS[type].physical,RESIST_VALUES[phys])
    assert.equal(BUGS[type].magic,RESIST_VALUES[2])
  }
})
test('worm shock hits every facility inside 1.5 tiles at exact ten second intervals',()=>{
  const g=Game.dunes()
  const a=add(g,'wall',-2,0),b=add(g,'gun',-3,-1),c=add(g,'power',-3,1),d=add(g,'wall',-2,2)
  const e=emit(g,'worm')
  e.x=-2;e.z=0
  g.drain()
  for(let j=0;j<299;j++)sandAttack(g,e,TICK)
  assert.deepEqual([a.hp,b.hp,c.hp,d.hp],[100,100,100,100])
  sandAttack(g,e,TICK)
  assert.deepEqual([a.hp,b.hp,c.hp,d.hp],[80,80,80,100])
  assert.equal(g.drain().filter(x=>x.kind==='shock'&&x.r===1.5).length,1)
  for(let j=0;j<300;j++)sandAttack(g,e,TICK)
  assert.deepEqual([a.hp,b.hp,c.hp,d.hp],[60,60,60,100])
})
test('the devourer targets the most powerful surviving gun and refreshes the lock after a kill or sale',()=>{
  const g=Game.dunes(),gun=add(g,'gun',2,0),rail=add(g,'rail',-2,0),c=add(g,'wall',-2,2),d=add(g,'wall',-3,2)
  const e=emit(g,'devourer')
  assert.equal(strongestTower(g),rail)
  for(let j=0;j<599;j++)sandAttack(g,e,TICK)
  assert.equal(rail.hp,100)
  assert.equal(e.lock,rail.i)
  sandAttack(g,e,TICK)
  assert.deepEqual([gun.hp,rail.hp,c.hp,d.hp],[100,40,40,100])
  assert.equal(e.pulseIn,20)
  sandAttack(g,e,20)
  assert.equal(rail.hp,0)
  assert.equal(strongestTower(g),gun)
  sandAttack(g,e,TICK)
  assert.equal(e.lock,gun.i)
  assert.equal(g.sell(gun.i),null)
  sandAttack(g,e,20)
  assert.equal(e.lock,null)
  assert.equal(g.drain().filter(x=>x.kind==='shock'&&x.heavy).length,2)
})
test('a completed refit redirects the devourer before the next shock',()=>{
  const g=Game.dunes(),mortar=add(g,'mortar',-2,0),rail=add(g,'rail',2,0)
  const e=emit(g,'devourer')
  sandAttack(g,e,1)
  assert.equal(e.lock,rail.i)
  assert.equal(g.upgrade(mortar.i),null)
  time(g,2)
  assert.ok(g.damageOf(mortar)>g.damageOf(rail))
  sandAttack(g,e,19)
  assert.equal(e.lock,mortar.i)
  assert.equal(mortar.hp,140)
  assert.equal(rail.hp,100)
})
test('worm speed aura and active shock timers persist through a combat save and expire with the boss',()=>{
  const g=Game.dunes()
  g.wave=14;g.plan=g.planFor(15)
  g.startWave()
  g.spawned=g.plan.count
  const worm=emit(g,'worm')
  emit(g,'devourer')
  time(g,2)
  assert.equal(worm.speed,BUGS.worm.speed*1.15)
  const h=Game.from(g.save())
  assert.equal(h.enemies[0].pulseIn,worm.pulseIn)
  assert.equal(h.enemies[1].pulseIn,g.enemies[1].pulseIn)
  h.enemies[1].hp=0
  h.step()
  assert.equal(h.enemies[0].speed,BUGS.worm.speed)
  assert.equal(h.enemies.length,1)
})
test('the three drones split 3, 2+1 or 1+1+1, with the extra drone sent to the lowest absolute health',()=>{
  const g=Game.dunes(),s=add(g,'repair',-2,0),a=add(g,'wall',-3,0),b=add(g,'gun',-3,1),c=add(g,'power',-2,1),far=add(g,'wall',3,0)
  far.hp=1
  assert.deepEqual(assignments(g,s),[])
  a.hp=54
  assert.deepEqual(assignments(g,s),[a.i,a.i,a.i])
  time(g,1)
  assert.equal(a.hp,60)
  b.hp=20
  time(g,1)
  assert.deepEqual([a.hp,b.hp],[62,24])
  c.hp=35
  time(g,1)
  assert.deepEqual([a.hp,b.hp,c.hp,far.hp],[64,26,37,1])
  a.hp=99;b.hp=b.maxHp;c.hp=c.maxHp
  time(g,1)
  assert.equal(a.hp,100)
  assert.deepEqual(s.drones,[])
})
test('a station can sit on a wall without double-blocking; both take damage and dismantle independently',()=>{
  const g=Game.dunes(),wall=add(g,'wall',-2,0),field=g.field.slice()
  const station=add(g,'repair',-2,0)
  assert.deepEqual(g.field,field)
  assert.equal(station.wall,wall)
  assert.ok(g.preview(wall.i,'repair').error)
  g.shock(-2,0,1,20)
  assert.equal(station.hp,80)
  assert.equal(wall.hp,80)
  time(g,.5)
  const h=Game.from(g.save())
  time(h,.5)
  const pad=h.buildings.get(station.i)
  assert.equal(pad.hp+pad.wall.hp,166)
  assert.ok(pad.wall.hp>80&&pad.hp>80)
  assert.equal(h.sell(pad.i),null)
  assert.equal(h.buildings.get(pad.i),pad.wall)
  assert.deepEqual(h.field,field)
})
test('all tower types become inactive wrecks, retain position and refit state, and can be restored by drones',()=>{
  for(const type of DEFENSE){
    const g=Game.dunes()
    const b=add(g,type,-2,0),field=g.field.slice()
    assert.equal(g.upgrade(b.i),null)
    const work=b.upgrade.remaining
    g.shock(-2,0,1,150)
    assert.equal(g.status(b),'wreck')
    assert.equal(b.hp,0)
    assert.equal(b.wreck,true)
    assert.ok(g.upgrade(b.i))
    assert.deepEqual(signalsFor(g,b),['fault'])
    assert.doesNotMatch(buildingDetail(g,b,{}).controls,/id="upgrade"/)
    const h=Game.from(g.save()),copy=h.buildings.get(b.i)
    time(h,4)
    assert.deepEqual(h.field,field)
    assert.equal(copy.upgrade.remaining,work)
    assert.equal(copy.hp,0)
    add(h,'repair',-3,0)
    time(h,1)
    assert.equal(copy.hp,6)
    assert.equal(copy.wreck,false)
    time(h,work+TICK)
    assert.equal(copy.level,2)
    assert.equal(copy.maxHp,200)
    assert.ok(copy.hp>100)
  }
})
test('a new tactical facility inherits current armor and follows core upgrades to the 1000 cap',()=>{
  const g=Game.dunes()
  const wall=add(g,'wall',-2,0),s=add(g,'repair',-2,0)
  const b=add(g,'beacon',2,0),d=add(g,'depot',0,2)
  g.shock(-2,0,1,25)
  const caches=g.terrain.flatMap((v,i)=>v==='cache'?[i]:[])
  for(let j=0;j<11;j++){
    const i=caches[j]
    g.seen[i]=1
    assert.ok(g.collect(i))
    g.stock.metal=g.cap.metal
    assert.equal(g.upgrade(HOME),null)
    for(const t of [s,b,d,wall]){
      assert.equal(t.level,1)
      assert.equal(t.maxHp,Math.min(1000,(j+2)*100))
      assert.equal(t.hp,t.maxHp-([wall,s].includes(t)?25:0))
      if(t!==wall){
        assert.match(g.upgrade(t.i),/战术设施/)
        assert.doesNotMatch(buildingDetail(g,t,{}).controls,/id="upgrade"/)
      }
    }
  }
  assert.equal(add(g,'wall',2,1).hp,1000)
  assert.equal(add(g,'gun',2,-1).hp,100)
  const h=Game.from(g.save())
  assert.equal(h.buildings.get(s.i).wall.hp,975)
})
test('a destroyed warehouse cannot change its allocation while waiting for repairs',()=>{
  const g=Game.dunes(),depot=add(g,'depot',-2,0)
  assert.equal(g.setCargo(depot.i,'ammo'),null)
  g.shock(-2,0,.5,100)
  assert.match(g.setCargo(depot.i,'power'),/维修/)
  assert.equal(depot.cargo,'ammo')
  assert.doesNotMatch(buildingDetail(g,depot,{}).body,/data-cargo/)
  add(g,'repair',-3,0)
  time(g,1)
  assert.equal(g.setCargo(depot.i,'power'),null)
})
test('an active v10 save retains its ores and outer beacon link while migrating health once',()=>{
  const g=new Game(797,'campaign',null,{classic:true})
  const relay=at(-7,0)
  g.seen[relay]=1
  const b=add(g,'beacon',-7,0)
  g.wave=13
  g.plan=g.planFor(14)
  g.startWave()
  time(g,.5)
  const s=g.save()
  delete s.classic
  delete s.loadout
  s.version=10
  Object.assign(s.buildings[0],{level:3,maxHp:120,hp:7})
  const e=s.enemies[0]
  e.max=BUGS[e.type].hp*24
  e.hp=e.max/2
  const h=Game.from(s)
  assert.equal(h.classic,true)
  assert.deepEqual(g.terrain,h.terrain)
  const relayAfter=h.buildings.get(b.i)
  assert.equal(relayAfter.hp,1)
  assert.equal(relayAfter.maxHp,100)
  assert.equal(relayAfter.legacyRange,7.5)
  assert.equal(h.seen[at(-14,0)],1)
  assert.equal(h.enemies[0].max,Math.round(BUGS[e.type].hp*18.73))
  assert.equal(h.enemies[0].hp,h.enemies[0].max/2)
  const twice=Game.from(h.save())
  assert.deepEqual(twice.enemies,h.enemies)
  assert.deepEqual(twice.seen,h.seen)
  assert.deepEqual(twice.terrain,h.terrain)
})
test('a paid orbital strike stays on cooldown through the next prep and wave, lasting exactly 90 seconds',()=>{
  const g=Game.dunes()
  add(g,'ammo',-2,0);add(g,'power',2,0)
  g.stock.power=100;g.stock.ammo=100
  g.startWave()
  assert.equal(g.strike(HOME),null)
  assert.equal(g.strikeCD,90)
  assert.equal(WEAPONS.pulse.cooldown,90)
  g.spawned=g.plan.count
  g.step()
  assert.equal(g.phase,'prep')
  time(g,10)
  g.startWave()
  const h=Game.from(g.save())
  assert.ok(h.strikeCD>79&&h.strikeCD<80)
  h.spawned=h.plan.count
  const worm=emit(h,'worm')
  worm.slow=1e6
  h.phase='prep'
  h.nextIn=100
  time(h,80-2*TICK)
  assert.ok(h.strikeCD>0)
  h.step()
  assert.equal(h.strikeCD,0)
})
test('a saved loadout is enforced by build and preview, excludes free items and protects mandatory training tools',()=>{
  assert.deepEqual(TACTICS,['beacon','depot','charge','repair'])
  const kit=kitFor('dunes',{towers:['gun','gun','depot'],tactics:['wall','repair','beacon','depot','charge']})
  assert.deepEqual(kit,{towers:['gun'],tactics:['repair','beacon','depot']})
  const g=Game.dunes(73,kit)
  for(const k of ['mine','ammo','power','foundry','wall','repair','gun'])assert.ok(g.equipped(k))
  for(const k of ['arc','mortar','rail','charge']){
    assert.equal(g.equipped(k),false)
    assert.match(g.preview(at(2,0),k).error,/未携带/)
    assert.match(g.build(at(2,0),k),/未携带/)
  }
  assert.deepEqual(Game.from(g.save()).loadout,kit)
  const empty={towers:[],tactics:[]}
  assert.equal(Game.academy(empty).equipped('beacon'),true)
  assert.deepEqual(Game.range(empty).loadout.towers,DEFENSE)
  const p=new Progress({cleared:2})
  assert.equal(p.allowed('dunes'),false)
  assert.equal(p.finish({mode:'campaign',phase:'victory'}),true)
  assert.equal(p.allowed('dunes'),true)
  assert.equal(p.finish({mode:'dunes',phase:'victory'}),true)
  assert.equal(p.cleared,STAGES.length)
  assert.ok(!p.encounter('devourer',100))
  assert.ok(p.encounter('worm',100))
})
