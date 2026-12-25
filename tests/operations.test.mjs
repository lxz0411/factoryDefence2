import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {TICK,idOf as at,HOME,TYPES,levelCost,productionFactor,maxLevelFor,expandCapacity,rangeOf} from '../src/game/data.js'
import {pipePath,storage} from '../src/game/pipes.js'
import {buildingDetail} from '../src/layout.js'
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
test('a miner under construction contributes no short-line bonus or new ore, and keeps its manual stop',()=>{
  const g=isolated()
  add(g,at(-7,0),'beacon')
  const m=add(g,at(-9,-2),'mine'),f=add(g,at(-9,-3),'power')
  join(g,m.i,f.i,HOME)
  step(g,m.cycle/2)
  assert.ok(f.boost)
  const {progress}=m
  const first=begin(g,m)
  assert.equal(g.supply().power.input,0)
  assert.ok(!f.boost)
  step(g,first)
  assert.equal(m.progress,progress)
  assert.ok(f.boost&&m.level===2)
  g.toggle(m.i)
  const second=begin(g,m)
  assert.ok(second>first)
  g.toggle(m.i)
  step(g,second)
  assert.equal(g.status(m),'off')
  assert.equal(m.level,3)
  assert.ok(!f.boost)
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
  step(g,m.cycle+.1)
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
test('beacons retain coverage during work, reveal tiles on completion and protect dependent buildings',()=>{
  const g=onboard(),a=add(g,at(-7,0),'beacon'),target=at(-12,0)
  add(g,at(-9,-2),'mine')
  assert.ok(g.seen[target])
  assert.equal(g.seen[at(-14,0)],0)
  const duration=begin(g,a)
  step(g,duration-TICK)
  assert.ok(g.seen[target])
  assert.equal(g.seen[at(-14,0)],0)
  const h=Game.from(g.save())
  h.step()
  assert.equal(h.seen[at(-14,0)],1)
  assert.equal(h.seen[at(-15,0)],0)
  assert.ok(h.seen[target])
  assert.match(h.sell(a.i),/视野/)
  assert.equal(h.buildings.get(a.i).level,2)
  assert.ok(h.buildings.has(at(-9,-2)))
})
test('unfinished legacy beacon upgrades are refunded only once on migration',()=>{
  const g=onboard(),a=add(g,at(-7,0),'beacon')
  const cost=levelCost(a)
  a.spent+=cost
  a.upgrade={remaining:1,duration:3}
  const s=g.save()
  s.version=5
  const h=Game.from(s)
  assert.equal(h.stock.metal,g.stock.metal+cost)
  assert.equal(h.buildings.get(a.i).spent,TYPES.beacon.cost)
  assert.equal(h.buildings.get(a.i).upgrade,undefined)
  assert.equal(Game.from(h.save()).stock.metal,h.stock.metal)
})

test('every permanent non-weapon facility follows the core cap, including saved work at level four',()=>{
  for(const type of ['mine','ammo','foundry','power','depot','wall','beacon']){
    const g=new Game(),i=type==='mine'?at(-4,3):type==='beacon'?at(-7,0):at(-2,0)
    const b=add(g,i,type)
    if(type!=='beacon')add(g,at(-7,0),'beacon')
    if(type==='depot')assert.equal(g.setCargo(i,'metal'),null)
    for(let level=1;level<=2;level++){
      assert.equal(begin(g,b),3*level)
      step(g,3*level)
    }
    const before=g.stock.metal
    assert.equal(b.level,3)
    assert.match(g.upgrade(i),/升级核心/)
    assert.equal(g.stock.metal,before)
    assert.doesNotMatch(buildingDetail(g,b).controls,/id="upgrade"/)
    assert.ok(g.collect(at(-7,-4)))
    assert.equal(g.upgrade(HOME),null)
    g.credit('metal',g.cap.metal)
    assert.equal(b.level,3)
    assert.equal(maxLevelFor(b,g.coreLevel),4)
    assert.match(buildingDetail(g,b).controls,/升至 Lv.4/)
    const duration=begin(g,b)
    assert.equal(duration,9)
    step(g,2)
    const h=Game.from(g.save()),copy=h.buildings.get(i)
    step(h,duration-2)
    assert.equal(copy.level,4)
    assert.equal(copy.maxHp,130)
    assert.match(h.upgrade(i),/升级核心/)
    assert.match(buildingDetail(h,copy).head,/LV\. 4 \/ 4/)
    if(type==='beacon')assert.equal(rangeOf(copy),8)
    if(type==='depot')assert.equal(h.cap.metal,expandCapacity(450+4*120,2))
    if(TYPES[type].group===0){
      const base=type==='mine'?.8:2
      assert.ok(Math.abs(copy.cycle-base/3.58/1.01)<1e-9)
    }
  }
  assert.equal(maxLevelFor({type:'gun'},1),10)
  assert.equal(maxLevelFor({type:'gun'},12),10)
  assert.equal(maxLevelFor({type:'charge'},12),1)
})

test('upgraded ore depots retain goods during work and apply their full level on reassignment',()=>{
  const g=new Game()
  const m=add(g,at(-4,3),'mine'),f=add(g,at(-3,3),'ammo'),d=add(g,at(-2,0),'depot')
  join(g,m.i,f.i)
  assert.equal(g.setCargo(d.i,'iron'),null)
  for(let k=0;k<60/TICK;k++)g.factory(TICK)
  assert.equal(f.buffer,120)
  begin(g,d)
  assert.equal(g.cap.iron,120)
  assert.equal(storage(f),120)
  step(g,3)
  assert.equal(g.cap.iron,200)
  assert.equal(storage(f),200)
  assert.equal(f.buffer,120)
  assert.equal(g.setCargo(d.i,'ammo'),null)
  assert.equal(g.stock.iron,40)
  assert.equal(g.cap.ammo,120+2*120)
  assert.equal(g.drain().filter(e=>e.kind==='cargo').at(-1).amount,240)
  assert.equal(Game.from(g.save()).cap.ammo,360)
})

test('high-level mines keep their efficiency beyond one shipment per tick without oversubscribing a bin',()=>{
  assert.deepEqual([1,2,3,4,5].map(productionFactor),[1,1.72,2.65,3.58,4.51])
  const g=new Game(2393),ore=at(-4,3),factory=at(-3,3)
  add(g,ore,'mine')
  add(g,factory,'ammo')
  join(g,ore,factory)
  const save=g.save()
  save.collected=save.cacheSites
  save.cacheSites=[]
  save.coreLevel=save.collected.length+1
  for(const b of save.buildings)b.level=save.coreLevel+2
  const h=Game.from(save),m=h.buildings.get(ore),f=h.buildings.get(factory)
  assert.ok(m.cycle>0&&m.cycle<TICK)
  for(let k=0;k<300;k++)h.factory(TICK)
  assert.equal(m.done,Math.floor(300*TICK/m.cycle)*2)
  assert.ok(m.progress>=0&&m.progress<1)
  assert.equal(m.done,f.buffer+f.incoming)
  for(let k=0;k<6000;k++)h.factory(TICK)
  assert.equal(f.buffer,storage(f,h.coreLevel))
  assert.equal(f.incoming,0)
  assert.equal(h.stock.iron,h.cap.iron)
})

test('a damaged facility save cannot exceed the core cap or finish a queued extra level',()=>{
  const g=new Game(),i=at(-2,0)
  add(g,i,'ammo')
  const s=g.save()
  Object.assign(s.buildings[0],{level:100000,hp:99999,upgrade:{duration:9,remaining:1}})
  const h=Game.from(s),b=h.buildings.get(i)
  step(h,2)
  assert.equal(b.level,3)
  assert.equal(b.upgrade,undefined)
  assert.equal(b.maxHp,120)
  assert.equal(b.hp,120)
  assert.ok(Number.isFinite(b.cycle))
})
