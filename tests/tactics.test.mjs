import {fixedBasin} from './start.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {BUGS,RESIST_K,RESIST_VALUES,damageType,earlyReward,PREP,TICK,TYPES,DEFENSE,DEPOT_SPACE,idOf as at,HOME,
  reduction,expandCapacity} from '../src/game/data.js'
import {storage,gesturePath} from '../src/game/pipes.js'
import {signalsFor,buildingDetail} from '../src/layout.js'
import {armorLine} from '../src/foes.js'

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const deploy=(g,i,type)=>{
  assert.equal(g.build(i,type),null)
  return g.buildings.get(i)
}
const target=(type,x=0,z=-4)=>({
  type,from:at(x,z),to:at(x,z+1),x,z,hp:5000,max:5000,progress:0,speed:0,slow:0
})
function attack(type,enemy,{skills=[],sell=false}={}){
  const g=new Game(),b=deploy(g,at(0,-2),type)
  b.skills=skills
  g.stock.ammo=g.stock.power=30
  g.enemies=[enemy]
  const raw=g.damageOf(b)
  g.fire(b,enemy,0,-2)
  if(sell)assert.equal(g.sell(b.i),null)
  if(type==='mortar')g.detonate(g.shells.shift())
  const {resource,consume}=TYPES[type]
  assert.equal(g.stock[resource],30-consume)
  return (5000-enemy.hp)/raw
}
test('Three resistance tiers and unarmored targets use the same K on every actual weapon shot',()=>{
  assert.equal(RESIST_K,100)
  assert.deepEqual(RESIST_VALUES,[0,25,100,900])
  for(const kind of ['physical','magic']){
    assert.deepEqual(new Set(Object.values(BUGS).map(cfg=>cfg[kind])),new Set(RESIST_VALUES))
  }
  assert.deepEqual(DEFENSE.map(damageType),['physical','physical','magic','magic'])
  assert.deepEqual(RESIST_VALUES.map(reduction),[0,.2,.5,.9])
  for(const [type,stats] of Object.entries(BUGS)){
    for(const kind of ['physical','magic'])assert.ok(RESIST_VALUES.includes(stats[kind]))
    const masks=armorLine(stats,true)
    assert.doesNotMatch(masks,/抗性值|减伤|%/)
    const count=RESIST_VALUES.indexOf(stats.physical)+RESIST_VALUES.indexOf(stats.magic)
    assert.equal(masks.match(/class="guard"/g)?.length||0,count)
    for(const tower of DEFENSE){
      const resist=stats[TYPES[tower].resource==='ammo'?'physical':'magic']
      close(attack(tower,target(type)),1-resist/(resist+100))
    }
  }
})
test('Secondary hits use their proper resistance and penetration removes only a fraction of armor',()=>{
  close(attack('rail',target('swift')),.1)
  close(attack('mortar',target('swift')),1)
  close(attack('mortar',target('brute'),{sell:true}),.1)
  close(attack('gun',target('brute'),{skills:['pierce']}),.1)
  close(attack('gun',target('brute'),{skills:['rotor']}),100/(100+900*.8))
  close(attack('mortar',target('brute'),{skills:['siege']}),100/(100+900*.7))
  close(attack('rail',target('boss'),{skills:['hunter','impact']}),(1.1+1.2)*.5)
  for(const [type,skill,factor] of [['arc','chain',.9],['gun','ricochet',.75],['rail','fork',.7],['mortar','fuse',1]]){
    const g=new Game(),b=deploy(g,at(0,-2),type)
    b.skills=[skill]
    const a=target('brute'),side=target('boss',1)
    g.enemies=[a,side]
    g.stock.power=g.stock.ammo=30
    g.fire(b,a,0,-2)
    if(type==='mortar')g.detonate(g.shells.shift())
    close(5000-side.hp,g.damageOf(b)*factor*(1-reduction(BUGS.boss[damageType(type)])))
  }
})
test('Early call reward uses real remaining seconds, is integer, and is not paid for timer expiry',()=>{
  for(const [time,reward] of [[null,0],[-1,0],[0,0],[1.19,0],[1.2,1],[2.39,1],[12,10],[39.59,32],[40,33],[59.9,49],[60,50],[90,75]]){
    assert.equal(earlyReward(time),reward)
    const g=new Game(),money=g.stock.metal,accepted=Math.min(reward,g.cap.metal-money)
    g.nextIn=time
    assert.ok(g.startWave())
    assert.equal(g.stock.metal,money+accepted)
    assert.equal(g.startWave(),false)
    assert.equal(g.stock.metal,money+accepted)
    assert.equal(g.drain().find(e=>e.kind==='start').reward,accepted)
    const retry=Game.from(g.checkpoint)
    assert.equal(retry.stock.metal,money)
    assert.equal(retry.nextIn,PREP)
  }
  const g=new Game(),money=g.stock.metal
  for(let k=0;k<60/TICK;k++)g.step()
  assert.equal(earlyReward(g.nextIn),25)
  while(g.phase==='prep')g.step()
  assert.equal(g.stock.metal,money)
  assert.equal(g.drain().find(e=>e.kind==='start').reward,0)
})
test('An empty depot signals a fault and only one resource receives each 30-alloy expansion',()=>{
  let g=new Game()
  const caps={...g.cap},i=at(-2,0),j=at(-3,0)
  const b=deploy(g,i,'depot')
  assert.equal(g.stock.metal,385)
  assert.deepEqual(g.cap,caps)
  assert.equal(g.status(b),'unassigned')
  assert.deepEqual(signalsFor(g,b),['fault'])
  assert.ok(g.setCargo(i,'matrix'))
  assert.ok(g.setCargo(j,'metal'))
  assert.doesNotMatch(buildingDetail(g,b).controls,/id="upgrade"/)
  assert.equal(buildingDetail(g,b).body.match(/data-cargo=/g).length,6)
  for(const [key,n] of Object.entries(DEPOT_SPACE)){
    assert.equal(g.setCargo(i,key),null)
    assert.equal(g.setCargo(i,key),null)
    assert.deepEqual(signalsFor(g,b),[])
    assert.deepEqual(g.cap,{...caps,[key]:caps[key]+n})
  }
  deploy(g,j,'depot')
  assert.equal(g.setCargo(j,'power'),null)
  assert.equal(g.cap.power,460)
  deploy(g,at(-6,0),'beacon')
  assert.ok(g.collect(at(-7,-4)))
  assert.equal(g.upgrade(HOME),null)
  assert.equal(g.cap.power,expandCapacity(460,2))
  g=Game.from(g.save())
  assert.equal(g.buildings.get(i).cargo,'power')
  g.stock.power=500
  assert.equal(g.setCargo(i,'metal'),null)
  assert.equal(g.cap.power,364)
  assert.equal(g.stock.power,364)
  assert.equal(g.sell(j),null)
  assert.equal(g.cap.power,84)
  assert.equal(g.stock.power,84)
})
test('Ore bins expand reachable factory buffers, respect in-flight reservations and stop shipping after reassignment',()=>{
  const g=fixedBasin(),i=at(-2,0),origin=at(-4,3)
  const a=deploy(g,origin,'mine'),f=deploy(g,at(-3,3),'ammo')
  deploy(g,i,'depot')
  assert.equal(g.setCargo(i,'iron'),null)
  assert.equal(storage(f),120)
  assert.equal(g.cap.iron,120)
  assert.equal(g.layPipe(gesturePath(g,origin,f.i)).error,null)
  for(let k=0;k<1800;k++){
    g.factory(TICK)
    assert.ok(g.stock.iron+g.transit.iron<=g.cap.iron)
  }
  assert.equal(g.stock.iron,120)
  assert.equal(g.status(a),'full')
  const other=deploy(g,at(-2,3),'ammo')
  // Building a new plant must not evict existing cargo or teleport ore.
  assert.equal(storage(f),120)
  assert.equal(storage(other),40)
  assert.equal(g.stock.iron,120)
  assert.equal(g.cap.iron,160)
  assert.equal(g.setCargo(i,'ammo'),null)
  assert.equal(g.stock.iron,40)
  assert.equal(f.buffer,40)
  assert.equal(other.buffer,0)
  assert.equal(g.cap.iron,80)
  assert.equal(g.status(a),'full')
  assert.equal(g.cap.ammo,324)
  const saved=Game.from(g.save())
  assert.deepEqual(saved.stock,g.stock)
  assert.equal(saved.status(saved.buildings.get(origin)),'full')
  assert.equal(g.layPipe(gesturePath(g,f.i,HOME)).error,null)
  for(let k=0;k<3000;k++)g.factory(TICK)
  assert.ok(g.stock.ammo>120)
  assert.ok(g.stock.ammo+g.transit.ammo<=g.cap.ammo)
})
test('One 80-alloy charge clears exactly one seen obstacle, preserves pipes and rebuilds navigation after reload',()=>{
  let g=new Game()
  const sites=[at(-6,-2),at(-5,-4),at(5,-5)]
  assert.deepEqual(sites.map(i=>g.terrain[i]),['ruins','ridge','pool'])
  for(const i of [-1,HOME,at(0,-2),at(-4,3),at(5,-2),at(-7,-4),at(-9,1)])assert.ok(g.build(i,'charge'))
  assert.equal(g.stock.metal,415)
  assert.equal(g.layPipe([sites[0],sites[0]+1]).error,null)
  const pipes=[...g.pipes]
  const matrix=g.matrices
  deploy(g,at(0,-6),'beacon')
  for(const i of sites){
    const original=g.terrain.slice(),money=g.stock.metal
    assert.equal(g.field[i],-1)
    assert.ok(g.preview(i,'charge').field[i]>0)
    assert.deepEqual(g.terrain,original)
    assert.equal(g.build(i,'charge'),null)
    original[i]=null
    assert.deepEqual(g.terrain,original)
    assert.equal(g.stock.metal,money-80)
    assert.equal(g.matrices,matrix)
    assert.ok(g.field[i]>0)
    assert.ok(g.build(i,'charge'))
    assert.equal(g.buildings.has(i),false)
    deploy(g,i,'wall')
    g=Game.from(g.save())
    assert.equal(g.terrain[i],null)
    assert.equal(g.buildings.get(i).type,'wall')
    assert.deepEqual([...g.pipes],pipes)
    assert.equal(g.sell(i),null)
    assert.ok(g.field[i]>0)
  }
  assert.deepEqual(g.cleared,sites)
  g.stock.metal=79
  assert.ok(g.build(at(-5,-5),'charge'))
  assert.equal(g.terrain[at(-5,-5)],'ridge')
  assert.equal(g.stock.metal,79)
})
