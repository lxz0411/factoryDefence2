import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,objective} from '../src/game/sim.js'
import {DEFENSE,TICK,HOME,idOf as at,FIRST_PREP,TYPES,rangeOf,fireRate,wavePlan,levelCost} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'
import {gold,furnace,onboard,isolated} from './start.mjs'
import {upgradeTime,choicesFor,SKILLS} from '../src/game/skills.js'

function wait(g,seconds){for(let i=0;i<Math.round(seconds/TICK);i++)g.step()}
function lay(g,a,b,remove=false){assert.equal(g.layPipe(pipePath(a,b),remove).error,null)}
function place(g,type,x=-2,z=0){
  const i=at(x,z)
  assert.equal(g.build(i,type),null)
  return g.buildings.get(i)
}
test('no raid, no free facilities or progression before an actual alloy delivery',()=>{
  const g=new Game()
  assert.equal(g.phase,'tutorial')
  assert.equal(g.nextIn,null)
  assert.equal(g.buildings.size,0)
  assert.equal(g.pipes.size,0)
  assert.deepEqual(g.routes(),[])
  assert.equal(g.startWave(),false)
  const start=g.stock.metal
  wait(g,350)
  assert.equal(g.stock.metal,start)
  assert.equal(g.wave,0)
  assert.ok(g.build(at(-2,1),'gun'))
  assert.ok(g.build(at(-4,3),'mine'))
  assert.equal(objective(g).ore,'titanium')
  assert.equal(g.build(gold,'mine'),null)
  assert.ok(g.upgrade(gold))
  assert.equal(objective(g).tool,'foundry')
  const alt=at(4,-2)
  assert.equal(g.build(alt,'foundry'),null)
  assert.ok(g.build(furnace,'foundry'))
  assert.equal(objective(g).from,gold)
  assert.equal(objective(g).to,alt)
  lay(g,gold,alt)
  assert.equal(objective(g).to,HOME)
  wait(g,120)
  assert.equal(g.phase,'tutorial')
  assert.equal(g.nextIn,null)
  const copy=Game.from(g.save())
  assert.equal(objective(copy).to,HOME)
  lay(copy,alt,HOME)
  wait(copy,1.7)
  assert.equal(copy.transit.metal,3)
  assert.equal(copy.nextIn,null)
  lay(copy,alt,HOME,true)
  wait(copy,4)
  assert.equal(copy.phase,'tutorial')
  lay(copy,alt,HOME)
  for(let i=0;i<20/TICK&&copy.phase==='tutorial';i++)copy.step()
  assert.equal(copy.nextIn,FIRST_PREP)
  assert.equal(copy.phase,'prep')
  assert.ok(copy.routes().length)
  assert.equal(copy.drain().filter(e=>e.kind==='detected').length,1)
  const saved=Game.from(copy.save())
  lay(saved,alt,HOME,true)
  wait(saved,10)
  lay(saved,alt,HOME)
  wait(saved,10)
  assert.ok(Math.abs(saved.nextIn-FIRST_PREP+20)<1e-6)
  assert.ok(!saved.drain().some(e=>e.kind==='detected'))
})
test('dismantling during the tutorial is reversible and older active bases survive reload',()=>{
  const g=new Game()
  const balance=g.stock.metal
  for(let j=0;j<30;j++){
    assert.equal(g.build(gold,'mine'),null)
    assert.equal(g.sell(gold),null)
  }
  assert.equal(g.stock.metal,balance)
  const legacy=onboard().save()
  legacy.version=4
  const copy=Game.from(legacy)
  assert.equal(copy.phase,'prep')
  assert.equal(copy.pipes.size,5)
  assert.equal(copy.stock.metal,legacy.stock.metal)
  assert.equal(Game.from(copy.save()).smelting,true)
})
test('timed work uses simulation seconds, survives a checkpoint, stops consumption and works across both phases',()=>{
  const g=isolated()
  const b=place(g,'gun')
  const cost=levelCost(b),time=upgradeTime(b),before=g.stock.metal
  assert.equal(g.upgrade(b.i),null)
  assert.equal(g.stock.metal,before-cost)
  assert.equal(b.level,1)
  assert.equal(g.status(b),'upgrading')
  assert.equal(g.supply().ammo.usage,0)
  assert.ok(g.upgrade(b.i))
  assert.equal(g.stock.metal,before-cost)
  wait(g,time/2)
  g.startWave()
  const retry=Game.from(g.checkpoint)
  assert.equal(retry.guns[0].upgrade.remaining,b.upgrade.remaining)
  wait(g,time/2+.1)
  assert.equal(b.level,2)
  assert.ok(!b.upgrade)
  g.stock.ammo=100
  wait(g,6)
  assert.ok(b.done>0)
  const fired=b.done
  assert.equal(g.upgrade(b.i),null)
  const h=Game.from(g.save())
  wait(h,upgradeTime(b)-TICK)
  assert.equal(h.guns[0].done,fired)
  assert.equal(h.stock.ammo,g.stock.ammo)
  assert.equal(h.guns[0].level,2)
  wait(h,TICK)
  assert.equal(h.guns[0].level,3)
  assert.ok(h.supply().ammo.usage>0)
  wait(h,1)
  assert.ok(h.guns[0].done>fired)
})
test('all 4 towers have three irreversible forks, rising durations and a hard cap of 15',()=>{
  const all=new Set()
  for(const type of DEFENSE)for(const side of [0,1]){
    const g=isolated(),b=place(g,type)
    g.stock.metal=5000
    g.nextIn=1000
    let last=0
    for(let j=1;j<15;j++){
      assert.equal(choicesFor(b).length,0)
      assert.ok(g.chooseSkill(b.i,'chain'))
      const time=upgradeTime(b),dmg=g.damageOf(b),r=rangeOf(b),rate=fireRate(b)
      assert.ok(time>last)
      last=time
      assert.equal(g.upgrade(b.i),null)
      wait(g,time-TICK)
      assert.equal(b.level,j)
      g.step()
      assert.equal(b.level,j+1)
      assert.ok(g.damageOf(b)>dmg&&rangeOf(b)>r&&fireRate(b)<rate&&fireRate(b)>0)
      const pair=choicesFor(b)
      if((j+1)%5===0){
        assert.equal(pair.length,2)
        assert.ok(g.upgrade(b.i))
        assert.ok(g.chooseSkill(b.i,'unknown'))
        assert.equal(g.chooseSkill(b.i,pair[side]),null)
        all.add(pair[side])
        assert.ok(g.chooseSkill(b.i,pair[1-side]))
        assert.equal(choicesFor(b).length,0)
      }else assert.equal(pair.length,0)
    }
    assert.equal(b.level,TYPES[type].maxLevel)
    assert.ok(g.upgrade(b.i))
    assert.equal(b.skills.length,3)
    assert.deepEqual(Game.from(g.save()).guns[0].skills,b.skills)
  }
  assert.equal(all.size,24)
  assert.deepEqual(all,new Set(Object.keys(SKILLS)))
  for(let j=1;j<=20;j++)assert.ok(wavePlan(j+1).hpFactor>wavePlan(j).hpFactor)
})
function dummy(x,z,type='crawler'){
  return {x,z,from:at(Math.round(x),Math.round(z)),to:at(-2,0),progress:0,hp:5000,max:5000,type,slow:0,speed:1}
}
test('unmodified arc is single target. Its level 5 modules slow an area or chain to exactly three',()=>{
  for(const skill of [null,'frost','chain']){
    const g=isolated(),b=place(g,'arc')
    if(skill){
      b.level=5
      assert.equal(g.chooseSkill(b.i,skill),null)
    }
    g.stock.power=6
    g.enemies=[-4,-4.5,-3.5,-3].map(x=>dummy(x,0))
    g.enemies.push(dummy(-6.5,0))
    g.fire(b,g.enemies[0],-2,0)
    assert.equal(g.stock.power,0)
    assert.equal(g.enemies.filter(e=>e.hp<5000).length,skill==='chain'?3:1)
    assert.equal(g.enemies.filter(e=>e.slow>0).length,skill==='frost'?4:0)
  }
})

function shot(type,mods,targets){
  const g=isolated(),b=place(g,type)
  b.level=15
  b.skills=mods
  g.stock[TYPES[type].resource]=1000
  g.enemies=targets
  g.fire(b,targets[0],-2,0)
  return {g,b,events:g.drain(),damage:g.damageOf(b)}
}
const lost=e=>5000-e.hp
test('gun branches distinguish armor, cycles, collateral targets and wounded targets',()=>{
  const [first,other,left]=[dummy(-4,0,'brute'),dummy(-4,1),dummy(-4,1.5)]
  const {...s}=shot('gun',['pierce','ricochet','grenade'],[first,other,left])
  assert.equal(lost(first),s.damage+Math.ceil(.45*s.damage))
  assert.equal(lost(other),Math.ceil(.75*s.damage)+Math.ceil(.45*s.damage))
  assert.equal(lost(left),0)
  assert.ok(s.events.some(e=>e.bounce?.[0]===-4))
  const weak=dummy(-4,0)
  weak.hp=2300
  const {g,b,damage}=shot('gun',['burst','rotor','execute'],[weak])
  assert.equal(2300-weak.hp,damage*3)
  assert.equal(b.burst,1)
  for(let j=1;j<5;j++){
    assert.equal(b.cd,.095)
    wait(g,.1)
    g.fire(b,weak,-2,0)
  }
  assert.equal(b.burst,0)
  assert.equal(g.stock.ammo,995)
  assert.ok(Math.abs(b.cd/fireRate({...b,skills:[]})-.62)<1e-6)
  assert.ok(g.supply().ammo.usage>s.g.supply().ammo.usage)
})
test('mortar impact preserves the launched shell, radius, delayed and cluster payloads through reload',()=>{
  const target=dummy(-4,0),edge=dummy(-4,2.2)
  target.speed=0
  let {g,b,damage}=shot('mortar',['fuse','echo','cluster'],[target,edge])
  assert.equal(lost(target),0)
  const saved=Game.from(g.save())
  assert.equal(saved.shells.length,1)
  const s=saved.shells.pop()
  assert.equal(s.r,2.35)
  saved.detonate(s)
  assert.equal(lost(saved.enemies[0]),damage+2*Math.ceil(damage*.65))
  assert.ok(lost(saved.enemies[1])>0)
  assert.equal(saved.shells.length,1)
  const second=saved.shells.pop()
  assert.equal(second.remaining,.45)
  saved.detonate(second)
  assert.equal(saved.shells.length,0)
  assert.equal(lost(saved.enemies[0]),damage+2*Math.ceil(.65*damage)+Math.ceil(.6*damage))
  assert.ok(g.sell(b.i)===null)
  g.detonate(g.shells.shift())
  assert.equal(lost(target),damage+2*Math.ceil(.65*damage))
  const brute=dummy(-4,0,'brute'),outside=dummy(-4,2.1)
  brute.speed=0
  const siege=shot('mortar',['chamber','stasis','siege'],[brute,outside])
  siege.g.detonate(siege.g.shells.shift())
  assert.equal(siege.damage,Math.round(64*5.48*1.45*1.55))
  assert.equal(lost(brute),siege.damage)
  assert.equal(brute.slow,2)
  assert.equal(lost(outside),0)
  assert.equal(outside.slow,0)
})
test('electrical branches change range, scale, focused and radial damage without extra resource drain',()=>{
  const a=dummy(-4,0),b=dummy(-4,1.82),c=dummy(-4,2.5)
  const storm=shot('arc',['frost','reach','nova'],[a,b,c])
  assert.ok(Math.abs(rangeOf(storm.b)-rangeOf({...storm.b,skills:[]})-1.6)<1e-7)
  assert.equal(lost(a),storm.damage+Math.ceil(.85*storm.damage))
  assert.equal(lost(b),Math.ceil(.85*storm.damage))
  assert.equal(lost(c),0)
  const enemy=dummy(-4,0)
  const twin=shot('arc',['chain','surge','twin'],[enemy])
  assert.equal(twin.damage,Math.round(52*5.48*1.5))
  assert.equal(lost(enemy),3*twin.damage)
  assert.equal(twin.g.stock.power,994)
  const main=dummy(-4,0),side=dummy(-5,0)
  const split=shot('arc',['chain','reach','twin'],[main,side])
  assert.equal(lost(main),split.damage)
  assert.equal(lost(side),3*split.damage)
})
test('magnetic rails test beam width, extra lanes, heavy targets, charging and radial effects',()=>{
  const [heavy,near,far,behind]=[dummy(-5,0,'queen'),dummy(-5,.7),dummy(-6,1.8),dummy(-1,0)]
  const fan=shot('rail',['wide','hunter','fork'],[heavy,near,far,behind])
  assert.equal(lost(heavy),fan.damage*2)
  assert.equal(lost(near),fan.damage)
  assert.equal(lost(far),Math.ceil(fan.damage*.7))
  assert.equal(lost(behind),0)
  const [target,side,deep]=[dummy(-5,0),dummy(-5,1.8),dummy(-11,0)]
  // Aim the optic along explored cells in a synthetic long lane.
  const g=isolated(),b=place(g,'rail')
  b.level=15
  b.skills=['optic','charger','impact']
  g.seen[deep.from]=1
  g.stock.power=12
  g.enemies=[target,side,deep]
  g.fire(b,target,-2,0)
  const dmg=g.damageOf(b)
  assert.equal(lost(target),dmg+Math.ceil(1.15*dmg))
  assert.equal(lost(side),Math.ceil(1.15*dmg))
  assert.equal(lost(deep),dmg)
  assert.equal(g.stock.power,0)
  assert.ok(Math.abs(b.cd/fireRate({...b,skills:[]})-.68)<1e-6)
})
test('a manually switched-off tower stays off after upgrading, even after a save',()=>{
  const g=isolated(),b=place(g,'rail')
  g.toggle(b.i)
  assert.equal(g.upgrade(b.i),null)
  g.toggle(b.i)
  const copy=Game.from(g.save())
  wait(copy,3)
  const gun=copy.guns[0]
  assert.equal(gun.level,2)
  assert.equal(copy.status(gun),'off')
  assert.ok(!copy.supply().power.usage)
})
test('untouched v4 bases use the tutorial while an active v4 defense is preserved',()=>{
  const g=isolated()
  const s=g.save()
  s.version=4
  for(const b of s.buildings)b.done=0
  assert.equal(Game.from(s).phase,'tutorial')
  s.buildings.push({...place(g,'mortar')})
  delete s.buildings.at(-1).skills
  const copy=Game.from(s)
  assert.equal(copy.phase,'prep')
  assert.equal(copy.nextIn,s.nextIn)
  assert.deepEqual(copy.guns[0].skills,[])
  assert.equal(copy.upgrade(copy.guns[0].i),null)
})
