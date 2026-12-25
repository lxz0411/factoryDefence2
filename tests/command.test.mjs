import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {terrainFor} from '../src/game/map.js'
import {idOf as at,dist2,NESTS,HOME,DEFENSE,TYPES,TICK,TARGET_WAVE,PREP,WEAPONS,rangeOf,fireRate,wavePlan} from '../src/game/data.js'
import {choicesFor,TIERS,BRANCHES,upgradeTime} from '../src/game/skills.js'
import {isolated} from './start.mjs'
const wait=(g,seconds)=>{for(let n=0;n<Math.round(seconds/TICK);n++)g.step()}
const gunAt=at(-2,0)
function armed(type='gun'){
  const g=isolated()
  assert.equal(g.build(gunAt,type),null)
  g.drain()
  return [g,g.guns[0]]
}
function kill(g,b,count){
  for(let i=0;i<count;i++){
    const e={x:-3,z:0,hp:1,type:'crawler'}
    g.hit(e,2,b)
    g.hit(e,2,b)
  }
}
test('repairs are charged once, scale across waves, and wait 20 simulation seconds including after restore',()=>{
  let g=isolated()
  g.stock.metal=100
  assert.equal(g.repairCost,100)
  assert.ok(g.repair())
  g.hp=400
  g.stock.metal=99
  assert.match(g.repair(),/100/)
  assert.equal(g.repairCD,0)
  g.stock.metal=100
  assert.equal(g.repair(),null)
  assert.equal(g.stock.metal,0)
  assert.equal(g.hp,600)
  assert.equal(g.repairCost,150)
  g.stock.metal=g.cap.metal
  wait(g,7)
  assert.equal(g.startWave(),true)
  g=Game.from(g.save())
  assert.equal(g.repairCost,150)
  assert.equal(Game.from(g.checkpoint).repairCost,150)
  wait(g,13-TICK)
  assert.match(g.repair(),/冷却/)
  const hp=g.hp,metal=g.stock.metal
  g.step()
  assert.equal(g.repairCD,0)
  assert.equal(g.repair(),null)
  assert.equal(g.hp,hp+200)
  assert.equal(g.stock.metal,metal-150)
  assert.equal(g.repairCost,200)
  assert.equal(PREP,40)
})
test('orbital fire uses both stocks atomically and pierces a heavy swarm, never charging for an invalid order',()=>{
  const [g,b]=armed()
  g.startWave()
  const w=WEAPONS.pulse
  assert.ok(w.damage>=3000)
  for(const [ammo,power] of [[99,100],[100,99],[0,0]]){
    Object.assign(g.stock,{ammo,power})
    assert.ok(g.strike(gunAt))
    assert.equal(g.strikeCD,0)
    assert.equal(g.stock.ammo,ammo)
    assert.equal(g.stock.power,power)
  }
  Object.assign(g.stock,{ammo:100,power:100})
  assert.ok(g.strike(NESTS[0].i))
  g.spawn({source:at(-3,0),type:'brute',offset:0,v:0})
  const target=g.enemies[0]
  target.hp=target.max=w.damage
  assert.equal(g.strike(gunAt),null)
  assert.equal(target.hp,0)
  assert.equal(g.stock.ammo+g.stock.power,0)
  assert.equal(g.strikeCD,w.cooldown)
  assert.equal(b.kills,0)
  assert.equal(g.kills,1)
})
test('each tower gains a free level every 40 × its current level, preserving deferred choices and lifetime counts',()=>{
  assert.deepEqual(TIERS,[3,6,10])
  for(const type of DEFENSE){
    const [g,b]=armed(type)
    const stock=g.stock.metal,spent=b.spent
    g.stock.metal=0
    let kills=0
    for(let lv=1;lv<=9;lv++){
      kill(g,b,lv*40-1)
      assert.equal(b.level,lv)
      assert.equal(b.xp,lv*40-1)
      const h=Game.from(g.save())
      assert.equal(h.guns[0].xp,b.xp)
      const before=g.stock.metal
      kill(g,b,1)
      kills+=lv*40
      assert.equal(b.level,lv+1)
      assert.equal(b.kills,kills)
      assert.equal(b.xp,0)
      assert.equal(b.spent,spent)
      assert.equal(g.stock.metal,Math.min(g.cap.metal,before+1))
      assert.ok(!b.upgrade)
      assert.equal(g.time,h.time)
      assert.equal(g.drain().filter(e=>e.kind==='upgrade'&&e.automatic).length,1)
    }
    kill(g,b,500)
    assert.equal(b.level,10)
    for(const pair of BRANCHES[type]){
      assert.deepEqual(choicesFor(b),pair)
      assert.equal(g.chooseSkill(b.i,pair[0]),null)
    }
    assert.equal(b.skills.length,3)
    assert.ok(g.upgrade(b.i))
    assert.equal(g.stock.metal,Math.min(g.cap.metal,kills+500))
    assert.ok(stock>0)
  }
})
test('tower levels increase integer damage without increasing radius or firing frequency',()=>{
  for(const type of DEFENSE){
    const [g,b]=armed(type)
    for(const [lv,n] of [[1,0],[3,4],[6,9],[10,14]]){
      b.level=lv
      const t=TYPES[b.type]
      assert.equal(t.maxLevel,10)
      assert.equal(g.damageOf(b),lv===1?t.damage:Math.round(t.damage*(1+.16*n+.008*n*n)))
      assert.equal(rangeOf(b),t.range)
      assert.equal(fireRate(b),t.cycle)
    }
  }
})
test('paid refits retain progress, and in-flight shells cannot double-charge or promote a replacement mortar',()=>{
  let [g,b]=armed('mortar')
  kill(g,b,39)
  assert.equal(g.upgrade(b.i),null)
  wait(g,upgradeTime(b))
  assert.equal(b.level,2)
  assert.equal(b.xp,39)
  kill(g,b,41)
  assert.equal(b.level,3)
  assert.equal(b.xp,0)
  assert.equal(g.chooseSkill(b.i,'chamber'),null)
  b.level=9
  b.skills.push('echo')
  b.xp=359
  const previous=g.stock.metal
  assert.equal(g.upgrade(b.i),null)
  kill(g,b,1)
  assert.equal(g.stock.metal,previous+1)
  assert.equal(b.level,10)
  assert.ok(!b.upgrade)
  wait(g,30)
  assert.equal(b.level,10)
  g.stock.ammo=g.cap.ammo
  g.spawn({source:at(-3,0),type:'crawler',offset:0,v:0})
  g.fire(b,g.enemies[0],-2,0)
  assert.equal(g.sell(gunAt),null)
  assert.equal(g.build(gunAt,'mortar'),null)
  g.detonate(g.shells[0])
  assert.equal(g.guns[0].kills,0)
})
test('one nest releases a single final boss and its position stays stable across combat saves',()=>{
  const entrances=new Set()
  for(let seed=1;seed<70;seed++){
    const plan=wavePlan(TARGET_WAVE,seed)
    const bosses=plan.list.filter(e=>e.type==='boss')
    assert.equal(bosses.length,1)
    assert.equal(plan.mix.boss,1)
    assert.ok(!plan.mix.queen)
    assert.ok(NESTS.some(n=>n.i===bosses[0].source))
    entrances.add(bosses[0].source)
    assert.equal(plan.list.length,640)
    assert.ok(!wavePlan(5,seed).mix.boss&&!wavePlan(10,seed).mix.boss&&!wavePlan(20,seed).mix.boss)
  }
  assert.equal(entrances.size,4)
  const [g]=armed()
  g.wave=14;g.plan=wavePlan(15,g.seed)
  g.startWave()
  const entry=g.plan.list.find(e=>e.type==='boss')
  g.elapsed=entry.t
  g.move(TICK)
  const restored=Game.from(g.save())
  assert.equal(restored.enemies.filter(e=>e.type==='boss').length,1)
  assert.equal(restored.plan.list.find(e=>e.type==='boss').source,entry.source)
  assert.ok(!restored.plan.list.slice(restored.spawned).some(e=>e.type==='boss'))
})
test('a live v7 finale preserves the surviving queen’s real entrance even if the first queen already fell',()=>{
  const [g]=armed()
  g.wave=TARGET_WAVE-1
  g.plan=wavePlan(TARGET_WAVE,g.seed)
  g.startWave()
  const start=Math.floor(g.plan.count*.46)
  const entrance=k=>g.plan.sources[(k+g.wave-1)%g.plan.sources.length].i
  g.eid=1730+start
  g.spawned=start+3
  g.elapsed=g.plan.list[start+2].t
  for(let k=start;k<start+3;k++){
    g.spawn({...g.plan.list[k],type:'queen',source:entrance(k)})
  }
  g.enemies.shift()
  g.enemies[0].hp*=.5
  const saved=g.save()
  saved.version=7
  const mapped=Game.from(saved),[boss,escort]=mapped.enemies
  assert.equal(boss.type,'boss')
  assert.equal(boss.gate,entrance(start+1))
  assert.equal(boss.hp/boss.max,.5)
  assert.equal(escort.type,'brute')
  assert.equal(mapped.plan.list.slice(mapped.spawned).filter(e=>e.type==='boss').length,0)
  assert.equal(Game.from(mapped.save()).enemies[0].gate,boss.gate)
})
test('new maps keep the tutorial chest, seven tiles of separation and all previous deposits and loot',()=>{
  for(let seed=1;seed<=350;seed++){
    const map=terrainFor(seed),old=terrainFor(seed,{legacy:true})
    const chests=map.flatMap((v,i)=>v==='cache'?[i]:[])
    assert.ok(chests.includes(at(-7,-4)))
    assert.equal(chests.length,old.filter(t=>t==='cache').length)
    for(const [k,t] of chests.entries()){
      assert.ok(dist2(t,HOME)>7.5**2)
      for(const other of chests.slice(k+1))assert.ok(dist2(t,other)>=49,'seed '+seed)
    }
    for(const [i,v] of old.entries())if(v&&v!=='cache')assert.equal(map[i],v)
  }
})
test('a v7 campaign preserves spent matrices, occupied cells and specialist choices on the shorter ladder',()=>{
  const [g,b]=armed('gun')
  const s=g.save()
  s.seed=146;s.version=7
  delete s.cacheSites
  const gun=s.buildings.find(t=>t.i===b.i)
  Object.assign(gun,{level:15,skills:['burst','rotor','execute'],kills:765})
  delete gun.xp
  s.collected=[at(11,-2)]
  s.coreLevel=2
  const mapped=Game.from(s)
  assert.equal(mapped.coreLevel,2)
  assert.equal(mapped.matrices,0)
  assert.equal(mapped.terrain[at(11,-2)],null)
  assert.equal(mapped.guns[0].level,10)
  assert.equal(mapped.guns[0].skills.length,3)
  assert.equal(mapped.guns[0].kills,765)
  assert.deepEqual(Game.from(mapped.save()).terrain,mapped.terrain)
  for(const [from,to] of [[1,1],[5,3],[10,6],[14,9],[15,10]]){
    gun.level=from
    gun.skills=['burst','rotor','execute'].slice(0,Math.floor(from/5))
    if(from===14)gun.upgrade={remaining:1,duration:14}
    else delete gun.upgrade
    const h=Game.from(s)
    assert.equal(h.guns[0].level,to)
    assert.deepEqual(h.guns[0].skills,gun.skills)
    if(from===14){wait(h,1);assert.equal(h.guns[0].level,10);assert.equal(choicesFor(h.guns[0]).length,2)}
  }
})
