import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {TICK,BUGS,TYPES,idOf as at,reduction,rangeOf} from '../src/game/data.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' ≠ '+b)
const step=(g,seconds)=>{for(let k=0;k<Math.round(seconds/TICK);k++)g.step()}
function deploy(g,type,skills,x=-2,z=0){
  assert.equal(g.build(at(x,z),type),null)
  const b=g.buildings.get(at(x,z))
  Object.assign(b,{level:[1,3,6,10][skills.length],skills})
  return b
}
function setup(type,skills){
  const g=new Game()
  const b=deploy(g,type,skills)
  g.startWave()
  g.spawned=g.plan.count
  g.stock.power=g.cap.power
  g.stock.ammo=g.cap.ammo
  return {g,b,dmg:g.damageOf(b)}
}
function target(g,type,x,z){
  g.spawn({type,source:at(x,z),offset:0,v:0})
  const e=g.enemies.at(-1)
  e.hp=e.max=10000
  return e
}

test('weakness applies to the main bullet at half health, after partial penetration and mitigation',()=>{
  for(const type of ['crawler','brute','queen','boss'])for(const initial of [5000,5001]){
    const {g,b,dmg}=setup('gun',['burst','rotor','execute'])
    const e=target(g,type,-4,0)
    e.hp=initial
    g.fire(b,e,-2,0)
    const bonus=initial>5000?1:['queen','boss'].includes(type)?1.5:1.2
    close(initial-e.hp,dmg*(1-reduction(BUGS[type].physical*.8))*bonus)
  }
})

test('burn uses magic resistance, refreshes without stacking, and survives a mid-burn save and demolition',()=>{
  const {g,b,dmg}=setup('mortar',['fuse','stasis','cluster'])
  const e=target(g,'swift',-4,0)
  g.fire(b,e,-2,0)
  const shell=g.shells.pop()
  g.detonate(shell)
  const afterImpact=e.hp
  const dps=dmg*.15*(1-reduction(BUGS.swift.magic))
  step(g,1)
  close(afterImpact-e.hp,dps)
  close(e.burn.remaining,2)
  g.detonate(shell)
  assert.equal(e.burn.remaining,3)
  const refreshed=e.hp
  step(g,.5)
  const copy=Game.from(g.save())
  assert.equal(copy.sell(b.i),null)
  const newMortar=deploy(copy,'mortar',[])
  newMortar.off=true
  step(copy,2.5)
  const survivor=copy.enemies[0]
  close(refreshed-survivor.hp,3*dps)
  assert.equal(survivor.burn,undefined)
  step(copy,1)
  close(refreshed-survivor.hp,3*dps)
  assert.equal(newMortar.kills,0)
})

test('a second mortar only resets the burn timer, keeping the first damage and kill credit',()=>{
  const {g,b,dmg}=setup('mortar',['chamber','stasis','siege'])
  const other=deploy(g,'mortar',['fuse','stasis'],-2,1)
  const e=target(g,'crawler',-4,0)
  g.fire(b,e,-2,0)
  g.detonate(g.shells.pop())
  other.off=true
  step(g,.5)
  close(e.burn.remaining,2.5)
  other.off=false
  g.fire(other,e,-2,1)
  g.detonate(g.shells.pop())
  assert.deepEqual(e.burn,{remaining:3,dps:dmg*.15,i:b.i})
  e.hp=1
  step(g,TICK)
  assert.equal(b.kills,1)
  assert.equal(other.kills,0)
})

test('frost affects only the struck enemy and slows every enemy class by 40% for 1.6 seconds',()=>{
  for(const type of ['crawler','queen','boss']){
    const {g,b}=setup('arc',['frost'])
    const hit=target(g,type,-4,0),other=target(g,type,-4,1)
    hit.speed=other.speed=.5
    g.fire(b,hit,-2,0)
    b.off=true
    step(g,1.6)
    close(hit.progress,.48)
    close(other.progress,.8)
    assert.equal(hit.slow,0)
    step(g,.1)
    close(hit.progress,.53)
  }
})

test('voltage amplifies allies inside the field exactly once and follows tower operating state',()=>{
  const {g,b}=setup('arc',['frost','reach'])
  const overlapping=deploy(g,'arc',['chain','reach'],-2,-1)
  const gun=deploy(g,'gun',[],-3,1)
  const near=target(g,'brute',-4,0),far=target(g,'brute',-6,0)
  for(const [e,scale] of [[near,1.1],[far,1]]){
    g.hit(e,100,gun)
    close(10000-e.hp,100*(1-reduction(BUGS.brute.physical))*scale)
  }
  b.off=true
  overlapping.upgrade={remaining:1,duration:1}
  const before=near.hp
  g.hit(near,100,gun)
  close(before-near.hp,100*(1-reduction(BUGS.brute.physical)))
})

test('fourth paid arc discharge replaces the normal attack with one full-radius pulse after reload',()=>{
  const {g,b,dmg}=setup('arc',['chain','surge'])
  const a=target(g,'crawler',-5,0),c=target(g,'crawler',-2,3),far=target(g,'crawler',-6,0)
  for(let i=0;i<3;i++){
    b.cd=0
    g.fire(b,a,-2,0)
  }
  assert.equal(b.charge,3)
  close(10000-a.hp,dmg*3)
  assert.equal(c.hp,10000)
  const copy=Game.from(g.save()),tower=copy.guns[0]
  tower.cd=0
  const power=copy.stock.power
  copy.stock.power=0
  copy.fire(tower,copy.enemies[0],-2,0)
  assert.equal(tower.charge,3)
  copy.stock.power=power
  copy.fire(tower,copy.enemies[0],-2,0)
  assert.equal(tower.charge,0)
  close(a.hp-copy.enemies[0].hp,dmg*1.5)
  close(c.hp-copy.enemies[1].hp,dmg*1.5)
  assert.equal(copy.enemies[2].hp,far.hp)
  assert.equal(copy.stock.power,power-TYPES.arc.consume)
})

test('dual discharge preserves regular attacks, locks elites before policy and stops after the paid cycle',()=>{
  const {g,b,dmg}=setup('arc',['frost','surge','twin'])
  b.priority='strong'
  const main=target(g,'crawler',-4,0),boss=target(g,'boss',-3,1)
  boss.hp=9000
  g.stock.power=TYPES.arc.consume
  step(g,.5)
  assert.equal(b.laserTarget,boss.id)
  close(10000-main.hp,dmg)
  close(9000-boss.hp,dmg*.8*.5*(1-reduction(BUGS.boss.magic)))
  const copy=Game.from(g.save())
  step(copy,.5)
  close(9000-copy.enemies[1].hp,dmg*.8*(1-reduction(BUGS.boss.magic)))
  assert.equal(copy.guns[0].laserTarget,boss.id)
  step(copy,.2)
  const before=copy.enemies[1].hp
  step(copy,1)
  assert.equal(copy.enemies[1].hp,before)
  assert.equal(copy.guns[0].laserTarget,null)
  copy.stock.power=TYPES.arc.consume
  copy.enemies[1].hp=0
  const second=target(copy,'crawler',-4,1)
  step(copy,TICK)
  assert.equal(copy.guns[0].laserTarget,second.id)
})

test('pressure conduction fires a pulse at each other tower covered by the main beam only',()=>{
  const {g,b,dmg}=setup('rail',['optic','charger','fork'])
  deploy(g,'gun',[],-4,0)
  deploy(g,'gun',[],-4,1)
  deploy(g,'gun',[],-6,0)
  const main=target(g,'crawler',-5,0),side=target(g,'crawler',-5,1)
  g.drain()
  g.fire(b,main,-2,0)
  const bursts=g.drain().filter(e=>e.kind==='blast')
  assert.deepEqual(bursts.map(e=>[e.x,e.z,e.r]),[[-4,0,1.5],[-6,0,1.5]])
  const scale=distance=>1+.2*distance/rangeOf(b)
  close(10000-main.hp,dmg*(scale(3)+.6))
  close(10000-side.hp,dmg*(.7*scale(Math.sqrt(10))+.6))
})
