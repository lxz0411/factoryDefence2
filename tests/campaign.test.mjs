import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {BRANCHES,tierCount,choicesFor} from '../src/game/skills.js'
import {TARGET_WAVE,MAX_HP,DEFENSE,WEAPONS,idOf,TICK,levelCost} from '../src/game/data.js'

function checkStorage(g){
  for(const [key,cap] of Object.entries(g.cap)){
    assert.ok(g.stock[key]>=0&&g.transit[key]>=0&&g.stock[key]+g.transit[key]<=cap,key)
  }
}

test('ordinary play can produce the training base and repel all fifteen waves',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  assert.equal(typeof simulateCampaign,'function')
  const {snapshot,history}=simulateCampaign(checkStorage)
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
  let peak=0,attacks=0,strikes=0
  for(let j=0;j<150/TICK&&g.phase==='combat';j++){
    // Continue upgrading the outer arc battery while the boss approaches.
    // Use exactly the same resources, cooldowns and actions as a player.
    if(j%15===0)for(const b of g.guns){
      if(b.type!=='arc'||b.upgrade)continue
      if(choicesFor(b).length)assert.equal(g.chooseSkill(b.i,['frost','surge','twin'][b.skills.length]),null)
      if(b.level<10&&g.stock.metal>=levelCost(b))assert.equal(g.upgrade(b.i),null)
    }
    g.step()
    const boss=g.enemies.find(e=>e.type==='boss')
    if(boss&&g.visible(boss)&&!g.strikeIssue()&&g.seen[boss.from]){
      assert.equal(g.strike(boss.from),null)
      strikes++
    }
    checkStorage(g)
    peak=Math.max(peak,g.enemies.filter(e=>g.visible(e)).length)
    attacks+=g.drain().filter(e=>e.kind==='shot').length
  }
  assert.ok(strikes>1)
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
      checkStorage(g)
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
      checkStorage(g)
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
    for(let i=0;i<150/TICK&&g.phase==='combat';i++){g.step();g.drain()}
    assert.equal(g.phase,strategy==='starter'?'defeat':'victory')
    // A weaker combination can leak the boss but must still beat its escorts.
    if(strategy!=='starter')assert.ok(g.hp>0&&g.kills-snapshot.kills>=639)
  }
})

test('the final drill can survive a boss arriving from any of the four entrances',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  const {snapshot}=simulateCampaign()
  const gates=Game.from(snapshot).plan.sources
  assert.equal(gates.length,4)
  for(const gate of gates){
    // Vary only the boss lane, keeping all escort spawns and buildings identical.
    const g=Game.from(snapshot)
    g.plan.list.find(e=>e.type==='boss').source=gate.i
    assert.ok(g.startWave())
    for(let k=0;k<150/TICK&&g.phase==='combat';k++)g.step()
    assert.equal(g.phase,'victory',gate.code)
    assert.ok(g.kills-snapshot.kills>=639)
  }
})

test('late-game checkpoints depend on both detours and investment in tower levels',async()=>{
  const {simulateCampaign}=await import('../tools/campaign.mjs')
  const checkpoints=[]
  simulateCampaign(g=>{
    if([10,13,15].includes(g.plan.wave))checkpoints.push(g.save(false))
  })
  assert.equal(checkpoints.length,3)
  for(const state of checkpoints){
    const g=Game.from(state)
    const previous=g.routes().map(r=>r.length)
    for(const b of [...g.buildings.values()])if(b.type==='wall')assert.equal(g.sell(b.i),null)
    const shortcuts=g.routes().map(r=>r.length)
    assert.ok(previous.some((n,j)=>n>=shortcuts[j]+10))
    assert.ok(g.startWave())
    for(let k=0;k<150/TICK&&g.phase==='combat';k++)g.step()
    assert.equal(g.phase,'defeat','wave '+g.wave+' without the maze')
  }
  const g=Game.from(checkpoints.at(-1))
  for(const b of g.guns){
    b.level=Math.min(b.level,5)
    b.skills=b.skills.slice(0,tierCount(b.level))
    b.xp=0
  }
  assert.ok(g.startWave())
  for(let k=0;k<150/TICK&&g.phase==='combat';k++)g.step()
  assert.equal(g.phase,'defeat','five levels are insufficient even with the final maze')
})
