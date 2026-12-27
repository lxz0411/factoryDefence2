import {isolated,fixedBasin} from './start.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,objective} from '../src/game/sim.js'
import {gesturePath,pipePath} from '../src/game/pipes.js'
import {idOf as at,CORE,HOME,TICK,X,Z} from '../src/game/data.js'

const tick=(g,s)=>{for(let i=0;i<Math.round(s/TICK);i++)g.step()}
const build=(g,i,t)=>{assert.equal(g.build(i,t),null);return g.buildings.get(i)}
const link=(g,...points)=>{
  const result=g.layPipe(points)
  assert.ok(!result.error,result.error)
  return result
}
const mine=at(-4,3),corner=at(-3,3),plant=at(-3,2),port=at(-1,1)
const input=[mine,corner,plant],output=[plant,at(-2,2),at(-2,1),port]
function pair(g){return [build(g,mine,'mine'),build(g,plant,'ammo')]}

test('the first assault is automatic, resumes on the same tick and can be advanced once',()=>{
  const g=fixedBasin()
  assert.equal(g.nextIn,90)
  tick(g,89)
  const h=Game.from(g.save())
  assert.ok(Math.abs(h.nextIn-1)<1e-6)
  tick(h,1)
  assert.equal(h.phase,'combat')
  assert.equal(h.wave,1)
  assert.equal(h.startWave(),false)
  assert.equal(g.startWave(),true)
  while(g.phase==='combat')g.step()
  assert.equal(g.nextIn,40)
  tick(g,40)
  assert.equal(g.wave,2)
  tick(g,600)
  assert.equal(g.phase,'defeat')
})

test('sparser basin and outskirts leave open deployment room without moving the resource sites',()=>{
  const g=isolated()
  const open=g.terrain.flatMap((t,i)=>!t&&!CORE.includes(i)?[i]:[])
  assert.ok(open.filter(i=>g.seen[i]).length>=115)
  assert.ok(open.length>=1090)
  assert.equal(g.terrain.filter(t=>t==='iron').length,12)
  assert.equal(g.terrain.filter(t=>t==='crystal').length,22)
  assert.equal(g.terrain.filter(t=>t==='cache').length,10)
  assert.ok(open.some(i=>Math.hypot(X(i),Z(i))>16))
})

test('two paid stages are required and raw ore can never be banked in the core',()=>{
  const g=isolated()
  const [m,f]=pair(g)
  const money=g.stock.metal
  tick(g,6)
  assert.equal(g.stock.metal,money)
  assert.equal(g.stock.iron,0)
  assert.equal(g.stock.ammo,0)
  assert.equal(g.packets.length,0)
  assert.equal(objective(g),null)
  assert.equal(m.linked,false)
  link(g,mine,at(-4,2),at(-4,1),at(-4,0),at(-3,0),at(-2,0),at(-1,0))
  tick(g,5)
  assert.equal(m.done,0)
  assert.equal(g.stock.iron,0)
  link(g,...input)
  // This network can return via the miner, so isolate the raw branch.
  g.layPipe([mine,at(-4,2)],true)
  tick(g,6)
  assert.ok(f.buffer>0)
  assert.equal(g.stock.ammo,0)
  assert.equal(g.supply().ammo.output,0)
  link(g,...output)
  assert.equal(f.boost,true)
  tick(g,6)
  assert.ok(g.stock.ammo>=12)
  assert.ok(g.supply().ammo.output>0)
  assert.equal(g.stock.iron,f.buffer)
})

test('pipe edits are atomic, bidirectional, billed once and independent of terrain and movement',()=>{
  const g=isolated()
  const path=[at(-6,1),at(-5,1),at(-4,1),at(-3,1),at(-2,1)]
  build(g,at(-5,1),'wall')
  const field=Array.from(g.field),money=g.stock.metal
  const plan=g.previewPipe(path)
  assert.equal(g.stock.metal,money)
  assert.equal(g.pipes.size,0)
  assert.equal(plan.price,4)
  assert.equal(link(g,...path).price,4)
  assert.equal(g.stock.metal,money-4)
  assert.equal(link(g,...path.toReversed()).price,0)
  assert.equal(g.pipes.size,4)
  assert.deepEqual(Array.from(g.field),field)
  assert.ok(g.layPipe([at(-3,1),HOME]).error)
  assert.ok(g.layPipe([at(-6,0),at(-7,0),at(-8,0)]).error)
  assert.equal(g.pipes.size,4)
  assert.ok(!g.layPipe(path,true).error)
  assert.equal(g.stock.metal,money)
  assert.deepEqual(Array.from(g.field),field)
  g.stock.metal=2
  assert.ok(g.layPipe(path).error)
  assert.equal(g.pipes.size,0)
})

test('cutting a live return drops only that cargo and a load restores all local reservations',()=>{
  const g=isolated()
  pair(g)
  link(g,...input,...output.slice(1))
  for(let i=0;i<300&&!g.transit.ammo;i++)g.step()
  assert.ok(g.transit.ammo>0)
  const copy=Game.from(g.save())
  assert.deepEqual(copy.save(),g.save())
  const before=g.stock.ammo
  g.layPipe(output.slice(-2),true)
  assert.equal(g.transit.ammo,0)
  tick(g,3);tick(copy,3)
  assert.equal(g.stock.ammo,before)
  assert.ok(copy.stock.ammo>before)
  assert.equal(g.supply().ammo.output,0)
  link(g,...output.slice(-2))
  tick(g,5)
  assert.ok(g.stock.ammo>before)
})

test('a factory with no raw feed cannot borrow another factory’s buffer, even through the reactor',()=>{
  const g=isolated()
  const [,f]=pair(g)
  const other=build(g,at(2,1),'ammo')
  link(g,...input,...output.slice(1))
  link(g,at(2,1),at(1,1))
  tick(g,16)
  assert.ok(f.done>0)
  assert.equal(other.done,0)
  assert.equal(other.buffer,0)
  assert.equal(g.status(other),'starved')
})

test('a player-built titanium line only earns alloy through a smelter and a return',()=>{
  const g=fixedBasin()
  assert.equal(g.count('foundry'),0)
  const a=at(5,-2),b=at(3,-2)
  build(g,a,'mine')
  build(g,b,'foundry')
  link(g,a,at(4,-2),b)
  const money=g.stock.metal
  tick(g,10)
  assert.equal(g.stock.metal,money)
  assert.equal(g.smelting,false)
  link(g,b,at(2,-2),at(1,-2),at(1,-1))
  assert.equal(g.smelting,true)
  tick(g,12)
  assert.ok(g.stock.metal>money)
  g.toggle(b)
  assert.equal(g.smelting,false)
})

test('migration keeps guns and ammunition, grants one retrofit period, and does not invent pipes',()=>{
  const g=isolated()
  pair(g)
  build(g,at(-2,1),'gun')
  const legacy=g.save()
  legacy.version=3
  legacy.auto=false
  legacy.nextIn=0
  legacy.stock.iron=8
  legacy.stock.ammo=16
  legacy.packets=[{path:[mine,corner,plant],d:.5,n:2,key:'iron'}]
  legacy.buildings=legacy.buildings.filter(b=>b.type!=='foundry')
  delete legacy.pipes
  delete legacy.stock.titanium
  const h=Game.from(legacy)
  assert.equal(h.guns.length,1)
  assert.equal(h.nextIn,90)
  assert.equal(h.pipes.size,0)
  assert.equal(h.stock.metal,legacy.stock.metal+60)
  assert.equal(h.stock.ammo,16)
  assert.equal(h.stock.iron,8)
  assert.equal(h.buildings.get(plant).buffer,8)
  assert.equal(h.packets.length,0)
  assert.equal(h.count('foundry'),1)
  tick(h,5)
  const copy=Game.from(h.save())
  assert.equal(copy.nextIn,h.nextIn)
  assert.equal(copy.stock.metal,h.stock.metal)
  assert.equal(copy.stock.ammo,16)
  assert.equal(copy.stock.iron,8)
  assert.deepEqual(copy.save(),h.save())
})

test('a shared line balances a fast supplier across two local plants without duplicating ore',()=>{
  const g=isolated()
  const [supplier,first]=pair(g)
  const second=build(g,at(-2,3),'ammo')
  link(g,...input,...output.slice(1))
  link(g,corner,second.i)
  assert.equal(g.upgrade(supplier.i),null)
  tick(g,supplier.upgrade.duration)
  assert.equal(g.upgrade(supplier.i),null)
  tick(g,supplier.upgrade.duration)
  for(let j=0;j<24/TICK;j++){
    g.step()
    const converted=(first.done+second.done)/12*2
    const committed=[first,second].filter(b=>b.loaded).length*2
    assert.equal(supplier.done,converted+committed+first.buffer+second.buffer+g.transit.iron)
  }
  assert.ok(first.done>0&&second.done>0)
  assert.equal(g.stock.ammo+g.transit.ammo,first.done+second.done)
  assert.equal(g.supply().ammo.output,15)
})

test('a gun fires the last stored rounds after a cut then stays silent until supplies arrive',()=>{
  const g=isolated()
  pair(g)
  const gun=build(g,at(-2,1),'gun')
  link(g,...input,...output.slice(1))
  tick(g,5.05)
  assert.equal(g.stock.ammo,12)
  g.layPipe(output.slice(-2),true)
  g.startWave()
  tick(g,13)
  assert.equal(g.stock.ammo,0)
  assert.equal(g.status(gun),'empty')
  const rounds=gun.done
  tick(g,2)
  assert.equal(gun.done,rounds)
  link(g,...output)
  tick(g,5)
  assert.ok(g.stock.ammo>0||gun.done>rounds)
})
test('pipe work under moving enemies never rebuilds or shortens the surface field',()=>{
  const g=isolated()
  g.startWave()
  tick(g,7)
  const e=g.enemies.find(e=>g.visible(e)&&g.seen[e.to]&&!CORE.includes(e.to))
  assert.ok(e)
  const field=g.field,path=g.routes()
  link(g,e.from,e.to)
  assert.equal(g.field,field)
  assert.deepEqual(g.routes(),path)
  assert.ok(!g.layPipe([e.to,e.from],true).error)
  assert.equal(g.field,field)
  assert.deepEqual(g.routes(),path)
})
test('reverse demolition follows existing elbows and leaves the other branch intact',()=>{
  const g=isolated()
  const diagonal=pipePath(mine,plant)
  link(g,...diagonal)
  const reverse=gesturePath(g,plant,mine,false,true)
  assert.deepEqual(reverse,diagonal.toReversed())
  assert.equal(g.previewPipe(reverse,true).price,-2)
  assert.equal(g.previewPipe(gesturePath(g,plant,mine,true,true),true).price,0)
  link(g,corner,at(-2,3))
  g.layPipe(reverse,true)
  assert.equal(g.pipes.size,1)
})
test('a stroke cannot silently split into two networks through the core',()=>{
  const g=isolated()
  const a=at(-3,0),b=at(2,3)
  const bad=pipePath(a,b)
  assert.match(g.layPipe(bad).error,/核心/)
  assert.equal(g.pipes.size,0)
  const safe=gesturePath(g,a,b)
  assert.ok(safe.every(i=>!CORE.includes(i)))
  assert.equal(g.previewPipe(safe).error,null)
  assert.deepEqual(gesturePath(g,a,b,true),bad)
  assert.equal(g.layPipe(safe).price,8)
})
