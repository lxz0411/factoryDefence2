import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,objective} from '../src/game/sim.js'
import {DEFENSE,TICK,HOME,idOf as at,FIRST_PREP,TYPES,rangeOf,fireRate,wavePlan,levelCost} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'
import {gold,furnace,onboard,isolated,fixedBasin} from './start.mjs'
import {upgradeTime,choicesFor,SKILLS,levelDamageFactor} from '../src/game/skills.js'

function wait(g,seconds){for(let i=0;i<Math.round(seconds/TICK);i++)g.step()}
function lay(g,a,b,remove=false){assert.equal(g.layPipe(pipePath(a,b),remove).error,null)}
function place(g,type,x=-2,z=0){
  const i=at(x,z)
  assert.equal(g.build(i,type),null)
  return g.buildings.get(i)
}
test('the campaign starts its clock immediately with a free choice of first tower and line',()=>{
  const g=fixedBasin()
  assert.equal(g.phase,'prep')
  assert.equal(g.nextIn,FIRST_PREP)
  assert.equal(objective(g),null)
  assert.equal(g.buildings.size,0)
  assert.equal(g.pipes.size,0)
  assert.ok(g.routes().length)
  assert.equal(g.build(at(-2,1),'gun'),null)
  assert.equal(g.build(at(-4,3),'mine'),null)
  g.advanceGuide()
  wait(g,12)
  assert.equal(g.phase,'prep')
  assert.ok(Math.abs(g.nextIn-FIRST_PREP+12)<1e-6)
  assert.equal(g.startWave(),true)
  assert.equal(g.phase,'combat')
  const unattended=new Game()
  wait(unattended,FIRST_PREP)
  assert.equal(unattended.wave,1)
  assert.equal(unattended.phase,'combat')
})
test('delivering alloy, relaying a return and restoring the game never reset a campaign countdown',()=>{
  const g=fixedBasin()
  assert.equal(g.build(gold,'mine'),null)
  assert.equal(g.build(furnace,'foundry'),null)
  lay(g,gold,furnace)
  const reserve=g.stock.metal
  wait(g,10)
  assert.equal(g.stock.metal,reserve)
  const copy=Game.from(g.save())
  lay(copy,furnace,HOME)
  wait(copy,8)
  assert.ok(copy.stock.metal>reserve)
  lay(copy,furnace,HOME,true)
  wait(copy,4)
  lay(copy,furnace,HOME)
  wait(copy,10)
  assert.ok(Math.abs(copy.nextIn-FIRST_PREP+32)<1e-6)
  assert.equal(copy.lesson,null)
  assert.equal(copy.phase,'prep')
  assert.equal(objective(copy),null)
  assert.ok(!copy.drain().some(e=>e.kind==='detected'))
})
test('campaign refunds use normal rates and paid infrastructure survives older save migration',()=>{
  const g=fixedBasin()
  const balance=g.stock.metal
  assert.equal(g.build(gold,'mine'),null)
  assert.equal(g.sell(gold),null)
  assert.equal(g.stock.metal,balance-Math.floor(TYPES.mine.cost*.2))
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
  g.stock.ammo=g.cap.ammo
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
test('all 4 towers have three irreversible forks, rising durations and a hard cap of 10',()=>{
  const all=new Set()
  for(const type of DEFENSE)for(const side of [0,1]){
    const g=isolated(),b=place(g,type)
    g.stock.metal=g.cap.metal
    g.nextIn=1000
    let last=0
    for(let j=1;j<10;j++){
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
      assert.ok(g.damageOf(b)>dmg&&Number.isInteger(g.damageOf(b)))
      assert.equal(rangeOf(b),r)
      assert.equal(fireRate(b),rate)
      const pair=choicesFor(b)
      if([3,6,10].includes(j+1)){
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
  assert.equal(SKILLS.pierce.name,'钢化弹链')
  assert.equal(SKILLS.ricochet.name,'磁性弹跳')
  assert.equal(SKILLS.rotor.name,'钨芯穿甲')
  assert.match(SKILLS.wide.desc,/25%/)
  for(const id of all)assert.doesNotMatch(SKILLS[id].desc,/[()（）]/,id)
  for(let j=1;j<=20;j++)assert.ok(wavePlan(j+1).hpFactor>wavePlan(j).hpFactor)
})
function dummy(x,z,type='crawler'){
  return {x,z,from:at(Math.round(x),Math.round(z)),to:at(-2,0),progress:0,hp:5000,max:5000,type,slow:0,speed:1}
}
test('unmodified arc is single target. Its level 3 modules slow that target or chain to exactly three',()=>{
  for(const skill of [null,'frost','chain']){
    const g=isolated(),b=place(g,'arc')
    if(skill){
      b.level=3
      assert.equal(g.chooseSkill(b.i,skill),null)
    }
    g.stock.power=6
    g.enemies=[-4,-4.5,-3.5,-3].map(x=>dummy(x,0))
    g.enemies.push(dummy(-6.5,0))
    g.fire(b,g.enemies[0],-2,0)
    assert.equal(g.stock.power,0)
    assert.equal(g.enemies.filter(e=>e.hp<5000).length,skill==='chain'?3:1)
    assert.equal(g.enemies.filter(e=>e.slow>0).length,skill==='frost'?1:0)
    if(skill==='chain'){
      const hits=g.enemies.map(lost).filter(Boolean).sort((a,b)=>b-a)
      hits.forEach((n,i)=>nearEqual(n,g.damageOf(b)*.9**i))
    }
  }
})

function shot(type,mods,targets){
  const g=isolated(),b=place(g,type)
  b.level=10
  b.skills=mods
  g.stock[TYPES[type].resource]=30
  g.enemies=targets
  g.fire(b,targets[0],-2,0)
  return {g,b,events:g.drain(),damage:g.damageOf(b)}
}
const lost=e=>5000-e.hp
const nearEqual=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
test('gun branches distinguish armor, cycles, collateral targets and wounded targets',()=>{
  const [first,other,left]=[dummy(-4,0,'brute'),dummy(-4,1),dummy(-4,1.5)]
  const {...s}=shot('gun',['pierce','ricochet','grenade'],[first,other,left])
  nearEqual(lost(first),s.damage*1.45*.1)
  nearEqual(lost(other),.75*s.damage+.45*s.damage)
  nearEqual(lost(left),0)
  assert.ok(s.events.some(e=>e.bounce?.[0]===-4))
  const weak=dummy(-4,0)
  weak.hp=2300
  const {g,b,damage}=shot('gun',['burst','rotor','execute'],[weak])
  nearEqual(2300-weak.hp,damage*1.2)
  assert.equal(b.burst,1)
  for(let j=1;j<5;j++){
    assert.equal(b.cd,.095)
    wait(g,.1)
    g.fire(b,weak,-2,0)
  }
  assert.equal(b.burst,0)
  assert.equal(g.stock.ammo,25)
  assert.equal(b.cd,TYPES.gun.cycle)
  nearEqual(fireRate(s.b),TYPES.gun.cycle*.62)
  nearEqual(g.supply().ammo.usage,5/(38*TICK))
  nearEqual(s.b.cd,.095*.62)
  nearEqual(s.g.supply().ammo.usage,3/(20*TICK))
})
test('mortar impact preserves the launched shell, radius, delayed and cluster payloads through reload',()=>{
  const target=dummy(-4,0),edge=dummy(-4,2.2)
  target.speed=0
  let {g,b,damage}=shot('mortar',['fuse','echo','cluster'],[target,edge])
  nearEqual(lost(target),0)
  const saved=Game.from(g.save())
  assert.equal(saved.shells.length,1)
  const s=saved.shells.pop()
  assert.equal(s.r,2.35)
  saved.detonate(s)
  nearEqual(lost(saved.enemies[0]),damage+2*damage*.65)
  assert.ok(lost(saved.enemies[1])>0)
  assert.equal(saved.shells.length,1)
  const second=saved.shells.pop()
  assert.equal(second.remaining,.45)
  saved.detonate(second)
  assert.equal(saved.shells.length,0)
  nearEqual(lost(saved.enemies[0]),damage+2*.65*damage+.6*damage)
  assert.ok(g.sell(b.i)===null)
  g.detonate(g.shells.shift())
  nearEqual(lost(target),damage+2*.65*damage)
  const brute=dummy(-4,0,'brute'),outside=dummy(-4,2.1)
  brute.speed=0
  const siege=shot('mortar',['chamber','stasis','siege'],[brute,outside])
  siege.g.detonate(siege.g.shells.shift())
  nearEqual(siege.damage,Math.round(TYPES.mortar.damage*levelDamageFactor(10)*1.45*1.5))
  nearEqual(lost(brute),siege.damage*100/(100+900*.7))
  assert.equal(brute.burn.remaining,3)
  nearEqual(brute.burn.dps,siege.damage*.15)
  nearEqual(lost(outside),0)
  assert.equal(outside.burn,undefined)
})
test('electrical branches amplify in-range damage, retain the main shot and debit a single discharge',()=>{
  const a=dummy(-4,0),b=dummy(-4,1.82),c=dummy(-4,2.5)
  const storm=shot('arc',['frost','reach','nova'],[a,b,c])
  assert.equal(rangeOf(storm.b),rangeOf({...storm.b,skills:[]}))
  nearEqual(lost(a),1.85*storm.damage*1.1)
  nearEqual(lost(b),.85*storm.damage*1.1)
  nearEqual(lost(c),0)
  const enemy=dummy(-4,0)
  const twin=shot('arc',['chain','surge','twin'],[enemy])
  nearEqual(twin.damage,Math.round(TYPES.arc.damage*levelDamageFactor(10)*1.2))
  nearEqual(lost(enemy),twin.damage)
  assert.equal(twin.g.stock.power,24)
  const main=dummy(-4,0),side=dummy(-5,0)
  const split=shot('arc',['chain','reach','twin'],[main,side])
  nearEqual(lost(main),split.damage*1.1)
  nearEqual(lost(side),.9*split.damage*1.1)
})
test('magnetic rails test beam width, extra lanes, heavy targets, charging and radial effects',()=>{
  const [heavy,near,far,behind]=[dummy(-5,0,'queen'),dummy(-5,.7),dummy(-6,1.8),dummy(-1,0)]
  const fan=shot('rail',['wide','hunter','fork'],[heavy,near,far,behind])
  assert.equal(fan.damage,Math.round(TYPES.rail.damage*levelDamageFactor(10)*1.25))
  nearEqual(lost(heavy),fan.damage*1.1*.8)
  nearEqual(lost(near),fan.damage)
  nearEqual(lost(far),fan.damage*.7)
  nearEqual(lost(behind),0)
  const [target,side,deep]=[dummy(-5,0),dummy(-5,1.8),dummy(-8.4,0)]
  // Aim the optic along explored cells in a synthetic long lane.
  const g=isolated(),b=place(g,'rail')
  b.level=10
  b.skills=['optic','charger','impact']
  g.seen[deep.from]=1
  g.stock.power=12
  g.enemies=[target,side,deep]
  g.fire(b,target,-2,0)
  const dmg=g.damageOf(b)
  nearEqual(lost(target),dmg*(1+.2*3/rangeOf(b))+1.2*dmg)
  nearEqual(lost(side),1.2*dmg)
  nearEqual(lost(deep),dmg*1.2)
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
test('untouched and active v4 bases both open in free play',()=>{
  const g=isolated()
  const s=g.save()
  s.version=4
  for(const b of s.buildings)b.done=0
  assert.equal(Game.from(s).phase,'prep')
  assert.equal(Game.from(s).lesson,null)
  s.buildings.push({...place(g,'mortar')})
  delete s.buildings.at(-1).skills
  const copy=Game.from(s)
  assert.equal(copy.phase,'prep')
  assert.equal(copy.nextIn,s.nextIn)
  assert.deepEqual(copy.guns[0].skills,[])
  assert.equal(copy.upgrade(copy.guns[0].i),null)
})
