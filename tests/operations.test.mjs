import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {TICK,idOf as at,HOME,TYPES,levelCost} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'
import {upgradeTime} from '../src/game/skills.js'
import {isolated,onboard,gold,furnace} from './start.mjs'

const step=(g,s)=>{for(let i=0;i<Math.round(s/TICK);i++)g.step()}
function add(g,i,t){
  assert.equal(g.build(i,t),null)
  return g.buildings.get(i)
}
function join(g,...points){
  for(let i=1;i<points.length;i++)assert.equal(g.layPipe(pipePath(points[i-1],points[i])).error,null)
}
function begin(g,b){
  const cost=levelCost(b),before=g.stock.metal,level=b.level
  const time=upgradeTime(b)
  assert.ok(time>0)
  assert.equal(g.upgrade(b.i),null)
  assert.equal(g.status(b),'upgrading')
  assert.equal(b.level,level)
  assert.deepEqual(b.upgrade,{remaining:time,duration:time})
  assert.match(g.upgrade(b.i),/正在升级/)
  assert.equal(g.stock.metal,before-cost)
  return time
}

for(const [type,machine,source] of [['power',at(3,2),at(4,1)],['ammo',at(-3,3),at(-4,3)],['foundry',furnace,gold]]){
  test(type+' pauses a paid batch during a timed upgrade, resumes it exactly once after reload',()=>{
    const g=isolated(),t=TYPES[type]
    const m=g.buildings.get(source)||add(g,source,'mine')
    const f=g.buildings.get(machine)||add(g,machine,type)
    join(g,m.i,f.i,HOME)
    for(let i=0;i<10/TICK&&!(f.loaded&&f.progress>.25);i++)g.step()
    assert.ok(f.loaded)
    const {progress,done,cycle}=f,oldCap=g.cap[f.output],ore=m.done
    const seconds=begin(g,f)
    if(type!=='foundry')assert.equal(g.supply()[f.output].output,0)
    assert.equal(g.cap[f.output],oldCap)
    step(g,1)
    const h=Game.from(g.save()),b=h.buildings.get(f.i)
    assert.deepEqual(b.upgrade,f.upgrade)
    h.startWave()
    step(h,seconds-1-TICK)
    assert.equal(h.status(b),'upgrading')
    assert.equal(b.loaded,true)
    assert.equal(b.progress,progress)
    assert.equal(b.done,done)
    assert.equal(h.buildings.get(m.i).done,ore)
    h.step()
    assert.equal(b.level,2)
    assert.ok(h.cap[b.output]>oldCap&&b.cycle<cycle)
    assert.equal(h.status(b),'running')
    assert.equal(b.progress,progress)
    step(h,Math.ceil((1-progress)*b.cycle/TICK)*TICK)
    assert.equal(b.done,done+t.amount)
    assert.equal(b.loaded,false)
    assert.equal(h.drain().filter(e=>e.kind==='upgrade'&&e.i===machine).length,1)
    assert.ok(upgradeTime(b)>seconds)
  })
}
test('a miner under construction contributes no power bonus or new ore, and keeps its manual stop',()=>{
  const g=isolated()
  add(g,at(-7,0),'beacon')
  const m=add(g,at(-9,-2),'mine'),f=add(g,at(-9,-3),'power')
  join(g,m.i,f.i,HOME)
  step(g,1)
  assert.ok(g.violet&&f.boost)
  const {progress}=m
  const first=begin(g,m)
  assert.equal(g.supply().power.input,0)
  assert.ok(!g.violet&&!f.boost)
  step(g,first)
  assert.equal(m.progress,progress)
  assert.ok(g.violet&&f.boost&&m.level===2)
  g.toggle(m.i)
  const second=begin(g,m)
  assert.ok(second>first)
  g.toggle(m.i)
  step(g,second)
  assert.equal(g.status(m),'off')
  assert.equal(m.level,3)
  assert.ok(!g.violet&&!f.boost)
  assert.equal(m.progress,progress)
  assert.equal(m.done,0)
  g.toggle(m.i)
  step(g,1)
  assert.ok(m.done>0)
  assert.match(g.upgrade(m.i),/最高等级/)
})

test('dispatched packets arrive during construction and are never charged or delivered twice',()=>{
  const g=isolated(),m=add(g,at(4,1),'mine'),f=add(g,at(3,2),'power')
  join(g,m.i,f.i,HOME)
  step(g,1.7)
  assert.equal(f.incoming,2)
  const seconds=begin(g,f)
  step(g,seconds)
  assert.equal(f.incoming,0)
  assert.equal(f.buffer,2)
  assert.equal(g.stock.crystal,2)
  assert.equal(m.done,2)
  for(let i=0;i<5/TICK&&!g.transit.power;i++)g.step()
  assert.equal(g.transit.power,20)
  begin(g,f)
  step(g,2)
  assert.equal(g.stock.power,20)
  assert.equal(g.transit.power,0)
  assert.equal(f.done,20)
})
test('upgrading one branch diverts shipments to its working neighbor',()=>{
  const g=isolated(),m=add(g,at(-4,3),'mine'),a=add(g,at(-3,3),'ammo'),b=add(g,at(-2,3),'ammo')
  join(g,m.i,a.i,b.i,HOME)
  assert.equal(g.supply().ammo.capacity,15)
  const seconds=begin(g,a)
  assert.equal(g.supply().ammo.capacity,7.5)
  step(g,seconds)
  assert.equal(a.buffer,0)
  assert.ok(b.loaded)
  assert.ok(g.supply().ammo.capacity>15)
})
test('a beacon suspends its scan, then expands it, with working protection against permanent orphans',()=>{
  const g=onboard(),a=add(g,at(-7,0),'beacon'),target=at(-12,0)
  add(g,at(-9,-2),'mine')
  assert.ok(g.seen[target])
  assert.equal(g.seen[at(-15,0)],0)
  const seconds=begin(g,a)
  assert.equal(g.seen[target],0)
  const h=Game.from(g.save())
  assert.equal(h.seen[target],0)
  assert.match(h.sell(a.i),/视野/)
  step(h,seconds)
  assert.ok(h.seen[target]&&h.seen[at(-15,0)])
  assert.equal(h.buildings.get(a.i).level,2)
  assert.ok(h.buildings.has(at(-9,-2)))
})
