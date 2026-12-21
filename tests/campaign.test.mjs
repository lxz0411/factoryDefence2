import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {BRANCHES,tierCount} from '../src/game/skills.js'
import {TARGET_WAVE,MAX_HP,DEFENSE,WEAPONS,idOf,TICK} from '../src/game/data.js'

test('ordinary play can produce the training base and repel all fifteen waves',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  assert.equal(typeof simulateCampaign,'function')
  const {snapshot,history}=simulateCampaign()
  assert.equal(history.length,TARGET_WAVE-1)
  assert.ok(history.every(w=>w.clean))
  const g=Game.from(snapshot)
  assert.equal(g.phase,'prep')
  assert.equal(g.wave,14)
  assert.equal(g.hp,MAX_HP)
  assert.equal(g.known.size,4)
  assert.equal(g.coreLevel,4)
  assert.equal(g.matrices+g.coreLevel-1,g.collected.length)
  for(const b of g.buildings.values())if(b.type==='beacon')assert.equal(b.level,1)
  assert.ok(DEFENSE.every(k=>g.count(k)>0))
  assert.ok(g.count('wall')>10)
  assert.ok(g.guns.some(b=>b.level===10))
  for(const b of g.guns)assert.equal(b.skills.length,tierCount(b.level))
  const previous=g.kills
  g.startWave()
  let peak=0,attacks=0
  for(let j=0;j<90/TICK&&g.phase==='combat';j++){
    g.step()
    peak=Math.max(peak,g.enemies.filter(e=>g.visible(e)).length)
    attacks+=g.drain().filter(e=>e.kind==='shot').length
  }
  assert.ok(peak>=135)
  assert.ok(attacks>=180)
  assert.equal(g.phase,'victory')
  assert.equal(g.hp,MAX_HP)
  assert.equal(g.kills-previous,640)
  assert.equal(g.kills,2699)
  const h=Game.from(g.save())
  h.continueEndless()
  assert.equal(h.phase,'prep')
  assert.equal(h.plan.wave,16)
  assert.ok(h.startWave())
  assert.ok(h.plan.count>640)
})

test('orbital fire deducts ammo and energy and imposes cooldown even in a supplied base',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  const g=Game.from(simulateCampaign().snapshot)
  assert.ok(g.strike(idOf(-8,0)))
  g.startWave()
  const previous=g.stock.power,ammo=g.stock.ammo
  assert.equal(g.strike(idOf(-8,0)),null)
  assert.equal(g.stock.power,previous-WEAPONS.pulse.power)
  assert.equal(g.stock.ammo,ammo-WEAPONS.pulse.ammo)
  assert.match(g.strike(idOf(-8,0)),/冷却/)
  const h=Game.from(g.save())
  assert.equal(h.strikeCD,WEAPONS.pulse.cooldown)
})

test('long runs keep finite supplies, bounded packets, portable checkpoints, and a playable retry',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  let g=Game.from(simulateCampaign().snapshot)
  // Exercise an hour of factory ticks independently of the invasion clock.
  for(let j=0;j<60*60/TICK;j++){
    g.factory(TICK)
    if(j%300===0){
      assert.ok(g.packets.length<128)
      for(const n of Object.values(g.stock))assert.ok(Number.isFinite(n)&&n>=0)
    }
  }
  assert.equal(g.phase,'prep')
  while(g.phase==='prep')g.step()
  while(g.phase==='combat'){g.step();g.drain()}
  assert.equal(g.phase,'victory')
  g.continueEndless()
  assert.equal(g.nextIn,40)
  let maxSize=0
  for(let j=0;j<3600/TICK&&!g.ended;j++){
    g.step()
    g.drain()
    if(j%480===0){
      const save=JSON.stringify(g.save())
      maxSize=Math.max(maxSize,save.length)
      g=Game.from(JSON.parse(save))
      assert.ok(!g.checkpoint?.checkpoint)
      for(const n of Object.values(g.stock))assert.ok(Number.isFinite(n)&&n>=0)
    }
  }
  assert.equal(g.phase,'defeat')
  assert.ok(g.wave>16)
  assert.ok(maxSize<800000)
  const retry=Game.from(g.checkpoint)
  assert.equal(retry.phase,'prep')
  assert.equal(retry.wave,g.wave-1)
  assert.ok(retry.hp>0)
  assert.ok(retry.startWave())
  assert.equal(retry.plan.count,g.plan.count)
})


test('swarm scaling rewards upgrades without making one branch mandatory',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  const {snapshot}=simulateCampaign()
  for(const strategy of ['starter','left','right','mixed']){
    const g=Game.from(snapshot)
    for(const [j,b] of g.guns.entries()){
      if(strategy==='starter'){b.level=1;b.xp=0}
      const side=strategy==='mixed'?j%2:strategy==='right'?1:0
      b.skills=BRANCHES[b.type].slice(0,tierCount(b.level)).map(pair=>pair[side])
    }
    g.startWave()
    for(let i=0;i<90/TICK&&g.phase==='combat';i++){g.step();g.drain()}
    assert.equal(g.phase,strategy==='starter'?'defeat':'victory')
    if(strategy!=='starter')assert.equal(g.hp,MAX_HP)
  }
})
