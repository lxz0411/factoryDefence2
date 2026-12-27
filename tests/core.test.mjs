import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {TICK,idOf as at,HOME,TYPES,rangeOf,dist2} from '../src/game/data.js'
import {pipePath,shipment} from '../src/game/pipes.js'
import {isolated,onboard,fixedBasin} from './start.mjs'

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected)
const chest=at(-7,-4)
function add(g,type,x,z){
  const i=at(x,z)
  assert.equal(g.build(i,type),null)
  return g.buildings.get(i)
}
function explore(g){
  assert.equal(g.collect(chest),false)
  add(g,'beacon',-6,0)
  assert.equal(g.collect(chest),true)
  assert.equal(g.collect(chest),false)
}

test('each recovered cache yields one matrix, spent exactly once with alloy, including combat and retries',()=>{
  const g=onboard()
  assert.equal(g.coreLevel,1)
  assert.equal(g.matrices,0)
  assert.match(g.upgrade(HOME),/矩阵/)
  explore(g)
  assert.equal(g.matrices,1)
  const price=g.coreCost
  g.stock.metal=price-1
  assert.match(g.upgrade(HOME),/合金/)
  assert.equal(g.matrices,1)
  assert.equal(g.stock.metal,price-1)
  g.stock.metal=price
  const early=Math.floor(g.nextIn*50/60)
  g.startWave()
  assert.equal(g.upgrade(HOME),null)
  assert.equal(g.coreLevel,2)
  assert.equal(g.stock.metal,early)
  assert.equal(g.matrices,0)
  assert.ok(g.coreCost>price)
  assert.ok(g.upgrade(HOME))
  const saved=Game.from(g.save())
  assert.equal(saved.coreLevel,2)
  assert.equal(saved.matrices,0)
  assert.deepEqual(saved.cap,g.cap)
  assert.equal(saved.collect(chest),false)
  const retry=Game.from(saved.checkpoint)
  assert.equal(retry.matrices,1)
  assert.equal(retry.coreLevel,1)
  assert.equal(retry.upgrade(HOME),null)
  assert.deepEqual(retry.cap,g.cap)
})
test('old campaigns credit recovered caches and keep the original explored area',()=>{
  const g=onboard()
  explore(g)
  const s=g.save()
  delete s.coreLevel
  s.version=5
  const b=s.buildings.find(b=>b.type==='beacon')
  b.level=2
  b.i=at(-7,0) // old campaign perimeter, outside the new survey radius
  const h=Game.from(s)
  assert.equal(h.coreLevel,1)
  assert.equal(h.matrices,1)
  assert.ok(h.seen[at(-15,0)])
  const beacon=h.buildings.get(b.i),oldRange=rangeOf(beacon)
  assert.ok(oldRange>=8)
  assert.match(h.upgrade(b.i),/战术设施/)
  assert.equal(beacon.upgrade,undefined)
  assert.equal(rangeOf(beacon),oldRange)
  assert.ok(h.seen[at(-15,0)])
  assert.equal(h.upgrade(HOME),null)
  assert.equal(Game.from(h.save()).matrices,0)
})
test('duplicate cache records and invalid levels cannot create new matrices or excessive render work',()=>{
  const g=onboard()
  explore(g)
  const save=g.save()
  save.collected.push(chest)
  save.coreLevel=1e16
  const h=Game.from(save)
  assert.equal(h.coreLevel,1)
  assert.equal(h.matrices,1)
  assert.equal(h.upgrade(HOME),null)
  assert.equal(h.matrices,0)
})
test('reactor bonus reaches every warehouse, active line, subsequent construction and in-flight reservations',()=>{
  const g=onboard()
  explore(g)
  g.stock.metal=g.cap.metal
  const m=add(g,'mine',-4,3),a=add(g,'ammo',-3,3)
  add(g,'mine',4,1)
  add(g,'power',3,2)
  for(const path of [pipePath(m.i,a.i),pipePath(a.i,HOME),pipePath(at(4,1),at(3,2)),pipePath(at(3,2),HOME)])
    assert.equal(g.layPipe(path).error,null)
  g.stock.metal=g.cap.metal
  const turrets=[add(g,'gun',-2,0),add(g,'arc',-3,0),add(g,'rail',2,0),add(g,'mortar',1,-2)]
  const bases=turrets.map(b=>g.damageOf(b)),cycles=g.plants.map(b=>b.cycle)
  const cap={...g.cap},before=g.supply()
  for(let j=0;j<49;j++)g.step()
  assert.ok(g.packets.length)
  const packets=structuredClone(g.packets),transit={...g.transit},progress=g.plants.map(b=>b.progress)
  assert.equal(g.upgrade(HOME),null)
  assert.deepEqual(g.packets,packets)
  assert.deepEqual(g.transit,transit)
  assert.deepEqual(g.plants.map(b=>b.progress),progress)
  for(const key in cap)assert.equal(g.cap[key],Math.round(cap[key]*1.4),key)
  for(const [j,b] of g.plants.entries())close(b.cycle,cycles[j]/1.01)
  for(const [j,b] of turrets.entries())close(g.damageOf(b),bases[j]*1.01)
  for(const k of ['ammo','power']){
    close(g.supply()[k].output,before[k].output*1.01)
    close(g.supply()[k].usage,before[k].usage)
  }
  g.stock.metal=g.cap.metal-g.transit.metal
  const later=add(g,'gun',2,2)
  close(g.damageOf(later),g.damageOf(turrets[0]))
  const other=add(g,'ammo',-2,-2)
  close(other.cycle,2/1.01)
  assert.equal(g.cap.iron,112)
  a.buffer=54-a.incoming
  assert.ok(shipment(g,m))
  a.buffer+=2
  assert.equal(shipment(g,m),undefined)
})
test('relay exploration can spend every matrix on small and large maps, even past the tower limit',()=>{
  for(const seed of [712,142,146]){
    const g=onboard(fixedBasin(seed))
    const crates=g.terrain.flatMap((v,i)=>v==='cache'?[i]:[])
    // Isolate the map constraint from the player's ability to earn alloy.
    g.stock.metal=g.cap.metal
    const gun=add(g,'gun',-2,0),damage=g.damageOf(gun),start={...g.cap}
    const cycles=g.plants.map(b=>b.cycle)
    for(const [j,i] of crates.entries()){
      while(!g.seen[i]){
        g.stock.metal=g.cap.metal
        const candidates=g.terrain.flatMap((v,n)=>!v&&g.seen[n]&&!g.buildings.has(n)?[n]:[])
        candidates.sort((a,b)=>dist2(a,i)-dist2(b,i))
        const before=g.seen
        assert.ok(candidates.some(n=>g.build(n,'beacon')===null))
        assert.ok(g.seen.some((v,n)=>v&&!before[n]),'relay must actually uncover new territory')
      }
      g.stock.metal=g.cap.metal
      assert.ok(g.collect(i))
      assert.equal(g.matrices,1)
      assert.equal(g.upgrade(HOME),null)
      assert.equal(g.coreLevel,j+2)
      assert.equal(g.matrices,0)
      for(const k in start)assert.equal(g.cap[k],Math.round(start[k]*(1+.4*(j+1))))
      const multiplier=1+.01*(j+1)
      close(g.damageOf(gun),damage*multiplier)
      for(const [n,b] of g.plants.entries())close(b.cycle,cycles[n]/multiplier)
    }
    if(seed===146)assert.ok(g.coreLevel>15)
    assert.match(g.upgrade(HOME),/矩阵/)
    assert.equal(g.terrain.includes('cache'),false)
    const restored=Game.from(g.save())
    assert.equal(restored.coreLevel,crates.length+1)
    assert.equal(restored.matrices,0)
    assert.ok(crates.every(i=>!restored.collect(i)))
  }
})

test('a connected crystal mine grants no damage bonus and shells keep their original integer payload',()=>{
  const g=onboard()
  explore(g)
  g.stock.metal=g.cap.metal
  const crystal=add(g,'mine',-9,-2),power=add(g,'power',-9,-3)
  const arc=add(g,'arc',-2,0),mortar=add(g,'mortar',1,-2)
  for(const path of [pipePath(crystal.i,power.i),pipePath(power.i,HOME)])
    assert.equal(g.layPipe(path).error,null)
  assert.equal(g.terrain[crystal.i],'crystal')
  assert.equal(g.damageOf(arc),TYPES.arc.damage)
  arc.level=6
  arc.skills=['chain','surge']
  const expected=TYPES.arc.damage*(1+.16*9+.008*81)
  close(g.damageOf(arc),Math.round(expected))
  g.startWave()
  g.spawn({source:at(-3,-2),type:'crawler',offset:0,v:0})
  g.fire(mortar,g.enemies[0],1,-2)
  assert.equal(g.shells[0].dmg,TYPES.mortar.damage)
  assert.equal(g.upgrade(HOME),null)
  assert.equal(g.shells[0].dmg,TYPES.mortar.damage)
  close(g.damageOf(mortar),TYPES.mortar.damage*1.01)
  close(g.damageOf(arc),Math.round(expected*1.01))
})

// Count projectile impacts against the same stationary, unarmored crawler.
// The time window includes all burst gaps, reloads and shell travel.
test('level-one single-target DPS ratios survive 120 real volleys, including reload gaps',()=>{
  const dps={}
  for(const [type,ticks,count,base] of [['gun',32,3,13*56/90],['mortar',90,1,54],['arc',33,1,24.8],['rail',105,1,70]]){
    const g=isolated(),b=add(g,type,-2,0),t=TYPES[type]
    close(g.damageOf(b),base*1.2)
    g.startWave()
    g.spawned=g.plan.count
    g.spawn({source:at(-4,0),type:'crawler',offset:0,v:0})
    const enemy=g.enemies[0]
    enemy.hp=enemy.max=100000
    g.stock[t.resource]=100000
    const frames=ticks*120
    for(let j=0;j<frames;j++)g.step()
    assert.equal(b.done,120*count,type)
    assert.equal(g.shells.length,0)
    assert.equal(100000-g.stock[t.resource],b.done*t.consume)
    close(g.supply()[t.resource].usage,b.done*t.consume/(frames*TICK))
    dps[type]=(enemy.max-enemy.hp)/(frames*TICK)
    close(dps[type],b.done*t.damage/(frames*TICK))
    for(let level=2;level<=10;level++){
      const n=[0,2,4,4+5/3,4+10/3,9,10.25,11.5,12.75,14][level-1]
      close(g.damageOf({...b,level}),Math.round(t.damage*(1+.16*n+.008*n*n)))
    }
  }
  close(dps.mortar/dps.gun,(54/56)/(13*3/32))
  close(dps.rail/dps.arc,(70/62)/(42/33))
  assert.equal(TYPES.rail.damage,84)
  assert.equal(TYPES.mortar.damage,64.8)
  assert.equal(TYPES.rail.range,4.4)
  assert.equal(TYPES.rail.cycle,3.5)
  assert.equal(TYPES.mortar.cycle,3)
})
