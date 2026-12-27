import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,buildingMaxHp} from '../src/game/sim.js'
import {buildingDetail} from '../src/layout.js'
import {TICK,TYPES,HOME,idOf as at} from '../src/game/data.js'
import {pipePath,storage,rawKeys} from '../src/game/pipes.js'
import {onboard,furnace,fixedBasin} from './start.mjs'

function place(g,type,i){
  assert.equal(g.build(i,type),null)
  return g.buildings.get(i)
}
function bounded(g){
  for(const [key,limit] of Object.entries(g.cap)){
    assert.ok(g.stock[key]>=0 && g.stock[key]+g.transit[key]<=limit,key)
    assert.equal(g.transit[key],g.packets.filter(p=>p.key===key).reduce((n,p)=>n+p.n,0))
  }
  for(const key of rawKeys){
    const plants=g.plants.filter(b=>TYPES[b.type].input===key)
    assert.equal(g.stock[key],plants.reduce((s,b)=>s+b.buffer,0))
    assert.equal(g.transit[key],plants.reduce((s,b)=>s+b.incoming,0))
    for(const b of plants)assert.ok(b.buffer+b.incoming<=storage(b,g.coreLevel))
  }
}
function waitPacket(g,key){
  for(let i=0;i<10/TICK&&!g.transit[key];i++)g.factory(TICK)
  assert.ok(g.transit[key]>0)
}
test('loot, kill rewards, early starts and wave clears cannot take reserved slots',()=>{
  const g=onboard()
  place(g,'beacon',at(-6,0))
  waitPacket(g,'metal')
  const reserved=g.transit.metal
  g.stock.metal=g.cap.metal-reserved-1
  g.stock.ammo=g.cap.ammo-2
  assert.ok(g.collect(at(-7,-4)))
  const loot=g.drain().find(e=>e.kind==='collect')
  assert.equal(loot.metal,1)
  assert.equal(loot.ammo,2)
  assert.equal(g.matrices,1)
  assert.equal(g.freeSpace('metal'),0)
  assert.ok(g.startWave())
  assert.equal(g.drain().find(e=>e.kind==='start').reward,0)
  g.hit({type:'swarm',x:0,z:0,hp:1},100)
  assert.equal(g.stock.metal,g.cap.metal-reserved)
  g.spawned=g.plan.count
  g.step()
  assert.equal(g.drain().find(e=>e.kind==='clear').reward,0)
  for(let k=0;k<120;k++){g.factory(TICK);bounded(g)}
  assert.equal(g.stock.metal,g.cap.metal)
  const range=Game.range()
  range.hit({type:'boss',x:0,z:0,hp:1},1000)
  assert.equal(range.stock.metal,9999)
  bounded(range)
})
test('refunding pipes and buildings uses the post-removal cap and reports the accepted amount',()=>{
  const g=onboard()
  const path=pipePath(furnace,HOME)
  waitPacket(g,'metal')
  g.stock.metal=g.cap.metal-g.transit.metal
  const old=g.stock.metal
  const result=g.layPipe(path,true)
  assert.equal(g.transit.metal,0)
  assert.equal(g.stock.metal,old-result.price)
  bounded(g)
  assert.equal(g.sell(furnace),null)
  assert.equal(g.stock.metal,450)
  assert.equal(g.drain().find(e=>e.kind==='sell').value,0)
  const b=place(g,'wall',at(-2,0))
  g.stock.metal=449.75
  assert.equal(g.sell(b.i),null)
  assert.equal(g.stock.metal,450)
  assert.equal(g.drain().find(e=>e.kind==='sell').value,.25)
  bounded(g)
})
test('reassigning a depot in flight clips the shipment to the remaining warehouse space',()=>{
  const g=fixedBasin()
  const m=place(g,'mine',at(-4,3)),f=place(g,'ammo',at(-3,3)),d=place(g,'depot',at(-2,0))
  for(const path of [pipePath(m.i,f.i),pipePath(f.i,HOME)])assert.equal(g.layPipe(path).error,null)
  assert.equal(g.setCargo(d.i,'ammo'),null)
  g.stock.ammo=116
  waitPacket(g,'ammo')
  assert.equal(g.transit.ammo,12)
  assert.equal(g.setCargo(d.i,'iron'),null)
  assert.equal(g.transit.ammo,4)
  const restored=Game.from(g.save())
  bounded(restored)
  for(let k=0;k<90;k++){restored.factory(TICK);bounded(restored)}
  assert.equal(restored.stock.ammo,120)
  const factory=restored.buildings.get(f.i)
  factory.buffer=40
  restored.updateWorld()
  waitPacket(restored,'iron')
  assert.equal(restored.sell(d.i),null)
  assert.equal(factory.buffer,40)
  assert.equal(factory.incoming,0)
  assert.equal(restored.transit.iron,0)
  bounded(restored)
})
test('reloading and unrelated construction preserve bin assignments when one processor is full',()=>{
  const g=fixedBasin()
  const m=place(g,'mine',at(-4,3)),f=place(g,'ammo',at(-3,3))
  place(g,'ammo',at(-2,3))
  const d=place(g,'depot',at(-2,0))
  assert.equal(g.setCargo(d.i,'iron'),null)
  assert.equal(g.layPipe(pipePath(m.i,f.i)).error,null)
  for(let n=0;n<50/TICK;n++)g.factory(TICK)
  assert.equal(f.buffer,80)
  const h=Game.from(g.save())
  place(h,'wall',at(0,-2))
  for(let n=0;n<30/TICK;n++)h.factory(TICK)
  assert.equal(h.stock.iron,80)
  assert.equal(storage(h.buildings.get(f.i)),80)
  bounded(h)
})
test('previous saves clamp all six inventories and the input at each individual processor',()=>{
  const g=onboard()
  place(g,'ammo',at(-3,3))
  place(g,'power',at(3,2))
  waitPacket(g,'metal')
  const legacy=g.save()
  for(const key of Object.keys(legacy.stock))legacy.stock[key]=100000
  for(const b of legacy.buildings)if(TYPES[b.type].input)b.buffer=100000
  const h=Game.from(legacy)
  assert.deepEqual(h.stock,h.cap)
  assert.equal(h.packets.length,0)
  bounded(h)
  assert.deepEqual(Game.from(h.save()).stock,h.stock)
})
test('every facility starts at 100 HP and each paid or automatic level preserves missing HP',()=>{
  for(const type of Object.keys(TYPES).filter(k=>k!=='charge')){
    const g=type==='repair'?Game.dunes():fixedBasin()
    const i=type==='mine'?at(-4,3):at(-2,0)
    const b=place(g,type,i)
    assert.equal(b.maxHp,100)
    assert.equal(b.hp,100)
    const panel=buildingDetail(g,b,{}).body
    assert.match(panel,/生命值.*100 \/ 100/)
    assert.equal(g.hp,1000)
    b.hp-=32
    if(TYPES[type].group===2){
      assert.doesNotMatch(panel,/生命值.*→/)
      assert.ok(g.upgrade(i))
      assert.equal(b.hp,68)
    }else{
      const expected=TYPES[type].resource?200:110
      assert.match(panel,new RegExp('生命值.*→ '+expected))
      assert.equal(g.upgrade(i),null)
      for(let k=0;k<10/TICK&&b.upgrade;k++)g.step()
      assert.equal(b.maxHp,expected)
      assert.equal(b.hp,expected-32)
      if(TYPES[type].resource){
        for(let k=0;k<80;k++)g.creditKill(b)
        assert.equal(b.maxHp,300)
        assert.equal(b.hp,268)
      }
    }
    const save=g.save(),copy=Game.from(save).buildings.get(i)
    assert.equal(copy.hp,b.hp)
    assert.equal(copy.maxHp,buildingMaxHp(b.level,b.type))
    delete save.buildings[0].hp
    delete save.buildings[0].maxHp
    const migrated=Game.from(save).buildings.get(i)
    assert.equal(migrated.hp,buildingMaxHp(b.level,b.type))
    assert.equal(migrated.hp,migrated.maxHp)
  }
})
