import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../src/config/catalog.js'
import {Game} from '../src/game/sim.js'
import {HOME,MAX_HP,TYPES,earlyReward} from '../src/game/data.js'
import {POSTS,INTAKE} from '../src/game/academy.js'
import {Session,preferences} from '../src/ui/model/session.js'
import {menuState,stageForButton} from '../src/ui/model/menu.js'
import {Loadout} from '../src/ui/model/loadout.js'
import {bindingFor,keys} from '../src/ui/model/controls.js'
import {activeTool,dockReadout,pipeReadout} from '../src/ui/model/placement.js'
import {notice,cacheHint} from '../src/ui/model/messages.js'
import {handleEvents} from '../src/ui/controller/events.js'
import {bossReadout,stockReadout,waveReadout,worldReadout,strikeReadout,watchCaption} from '../src/ui/model/battle.js'
import {coreReadout,inspectionTarget,unitReadout,supplyReport,enemyManifest} from '../src/ui/model/inspection.js'
import {tutorialReadout} from '../src/ui/model/tutorial.js'

function memory(){
  const store=new Map()
  return {getItem:key=>store.get(key)??null,setItem:(k,v)=>store.set(k,v)}
}

test('configuration accepts only known preferences, clamps sliders and respects reduced motion',()=>{
  const p=preferences({quality:'medium',grid:'false',sfx:103,music:-5,untrusted:true},true)
  assert.equal(p.quality,'auto')
  assert.equal(p.grid,true)
  assert.equal(p.reduced,true)
  assert.equal(p.sfx,100)
  assert.equal(p.music,0)
  assert.ok(!Object.hasOwn(p,'untrusted'))
  const session=new Session({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}})
  assert.equal(session.storage,false)
  assert.equal(menuState(session).saved,'本地存储不可用')
  session.enter(new Game(124))
  session.save()
  assert.equal(session.resumeSlot('campaign'),session.game)
})
test('course layout overrides do not leak into normal play or persistent preferences',()=>{
  const store=memory(),m=new Session(store)
  m.prefs.dockHidden=true
  m.prefs.music=35.8
  m.savePrefs()
  m.coursePrefs={dockHidden:m.prefs.dockHidden}
  m.prefs.dockHidden=false
  m.prefs.sfx=44
  m.savePrefs()
  const fresh=new Session(store)
  assert.equal(fresh.prefs.dockHidden,true)
  assert.equal(fresh.prefs.music,36)
  assert.equal(fresh.prefs.sfx,44)
})
test('menu stage access and resume slots survive a new session independently',()=>{
  const store=memory(),m=new Session(store)
  m.showLevels(true)
  assert.deepEqual(menuState(m).stages.map(s=>s.open),[true,false,false,false])
  assert.equal(stageForButton('menuAcademy'),'academy')
  assert.equal(stageForButton('nonexistent'),undefined)
  m.progress.grantThrough('range')
  m.saveProgress()
  m.enter(new Game(2137,'campaign'))
  assert.equal(m.inLevels,false)
  m.game.startWave()
  m.save()
  m.enter(new Game(178,'range'))
  m.save()
  const after=new Session(store)
  after.showLevels(true)
  const view=menuState(after)
  assert.deepEqual(view.stages.map(s=>s.open),[true,true,true,false])
  assert.ok(view.stages[2].current)
  assert.equal(view.stages[2].action,'继续战役')
  assert.equal(view.stages[1].action,'继续教学')
  assert.equal(after.resumeSlot('dunes'),null)
  after.enter(after.resumeSlot('campaign'),false,true)
  assert.equal(after.game.phase,'combat')
  assert.equal(after.paused,true)
  after.enter(after.resumeSlot('range'),false,true)
  assert.equal(after.paused,false)
})
test('atlas changes are validated and have no side effects outside the relevant page',()=>{
  const m=new Session(memory())
  const initial=m.atlasEntry
  m.setDialog('manual',1)
  assert.equal(m.selectEnemy('brute'),false)
  m.setDialog('manual',3)
  assert.equal(m.selectEnemy('constructor'),false)
  assert.equal(m.atlasEntry,initial)
  assert.ok(m.selectEnemy('brute'))
  m.watch=true
  m.setDialog('result')
  assert.equal(m.watch,false)
  assert.equal(m.atlasEntry,'brute')
})
test('loadout editing respects required equipment, capacity and immutable saved kits',()=>{
  const lesson=new Loadout('academy')
  assert.equal(lesson.metal,INTAKE)
  for(const type of ['gun','beacon']){
    lesson.toggle(type)
    assert.ok(lesson.locked(type)&&lesson.selected(type))
  }
  const m=new Loadout('campaign'),original=structuredClone(m.kit)
  m.toggle('repair')
  assert.equal(m.selected('repair'),false)
  assert.ok(m.message)
  m.toggle('charge')
  m.toggle('repair')
  assert.equal(m.selected('repair'),true)
  assert.deepEqual(new Loadout('campaign').kit,original)
  const saved=new Game(2137,'campaign')
  const resume=new Loadout('campaign',saved)
  resume.toggle('gun')
  assert.ok(resume.locked('gun')&&resume.selected('gun'))
  assert.deepEqual(saved.loadout,original)
})
test('command labels match keyboard dispatch, including keypad and underground variants',()=>{
  for(const [id,c] of Object.entries(catalog.controls)){
    assert.equal(keys[id],c.label)
    assert.equal(bindingFor(c.key).action,id)
  }
  for(const [type,key] of Object.entries(catalog.keys)){
    assert.equal(bindingFor((/^\d$/.test(key)?'Digit':'Key')+key).tool,type)
  }
  assert.equal(bindingFor('Numpad4').tool,'gun')
  assert.equal(bindingFor('NumpadEnter').action,'startWave')
  assert.equal(bindingFor('KeyR',true).action,'pipeBend')
  assert.equal(bindingFor('KeyX',true).action,'pipeRemove')
})
test('tutorial projections point to the selected tool or tile without moving game time',()=>{
  const m=new Session(memory())
  m.enter(new Game(2137,'academy'))
  const snapshot=m.game.save()
  assert.equal(waveReadout(m.game),null)
  assert.equal(tutorialReadout(m).line.target,'card-gun')
  m.prefs.dockHidden=true
  assert.equal(tutorialReadout(m).line.target,'dockToggle')
  m.tool='gun'
  assert.equal(tutorialReadout(m).line.target,POSTS.gun)
  assert.deepEqual(m.game.save(),snapshot)
  m.prefs.dockHidden=false
  m.tool=null
  m.enter(new Game(2137,'range'))
  assert.equal(tutorialReadout(m).line.target,'card-mine')
  m.enter(new Game(2137))
  assert.equal(tutorialReadout(m).visible,false)
})
test('HUD, inspection and manifest derive from one snapshot without mutating the simulation',()=>{
  const game=new Game(2137,'dunes'),selected=682
  game.build(selected,'gun')
  const before=JSON.stringify(game.save())
  const target=inspectionTarget({game,selected})
  assert.equal(target.tower,true)
  assert.equal(target.kind,'gun')
  assert.equal(inspectionTarget({game,selected:HOME}).kind,'core')
  assert.equal(inspectionTarget({game,selected,panel:'inventory'}).kind,'inventory')
  const unit=unitReadout(game,target.b)
  assert.equal(unit.fire.attack,game.damageOf(target.b))
  assert.equal(unit.fire.range,TYPES.gun.range)
  assert.ok(unit.fire.nextAttack>unit.fire.attack)
  assert.equal(coreReadout(game).hp,100*game.hp/MAX_HP)
  assert.ok(supplyReport(game).find(s=>s.id==='ammo').short)
  const wave=waveReadout(game)
  assert.equal(wave.bonus,earlyReward(game.nextIn))
  assert.equal(wave.count,enemyManifest(game).reduce((sum,item)=>sum+item.count,0))
  for(const item of stockReadout(game)){
    assert.equal(item.amount,Math.floor(game.stock[item.id]))
    assert.equal(item.cap,game.cap[item.id])
    assert.ok(item.fill>=0&&item.fill<=1)
  }
  assert.equal(JSON.stringify(game.save()),before)
})
test('wave clock respects fixed-step rounding, stock space, combat and boss visibility',()=>{
  const g=new Game(2137,'dunes')
  g.nextIn=60+1e-9
  g.stock.metal=g.cap.metal-3
  assert.equal(waveReadout(g).clock,'01:00')
  assert.equal(waveReadout(g).bonus,3)
  g.stock.ammo=g.cap.ammo
  assert.equal(stockReadout(g).find(r=>r.id==='ammo').rate,'满仓')
  g.startWave()
  assert.equal(waveReadout(g).bonus,0)
  assert.equal(bossReadout(g),null)
  g.plan.mix={devourer:1}
  g.enemies=[{type:'devourer',hp:40,max:100,gate:g.nests[0].i,x:0,z:0}]
  assert.equal(bossReadout(g).ratio,0.4)
  g.enemies[0].hp=0
  assert.equal(bossReadout(g),null)
})

test('one session supplies the same cursor, cost and availability to both layers',()=>{
  const m=new Session(memory())
  m.enter(new Game(2137,'campaign'))
  m.tool='mine'
  m.hover=682
  assert.equal(activeTool(m,false).guidance,catalog.unitHints.mine)
  const cards=dockReadout(m,tutorialReadout(m))
  assert.ok(cards.find(c=>c.key==='mine').active)
  assert.ok(cards.find(c=>c.key==='charge').visible)
  assert.equal(cards.find(c=>c.key==='repair').visible,false)
  assert.equal(worldReadout(m,.016).hover,682)
  assert.equal(worldReadout(m,.016).underground,null)
  m.underground=true
  m.tool=null
  m.pipeAnchor=HOME
  m.preview={changes:[1,2],price:2}
  const layer=worldReadout(m,.016)
  assert.equal(layer.hover,null)
  assert.equal(layer.preview,null)
  assert.equal(layer.showPaths,false)
  assert.equal(layer.underground.hover,m.hover)
  assert.equal(layer.underground.preview,m.preview)
  assert.equal(layer.underground.anchor,HOME)
  assert.match(pipeReadout(m).price,/2 段.*2 合金/)
  m.preview={error:'需要合金'}
  assert.equal(pipeReadout(m).hint,m.preview.error)
  assert.equal(pipeReadout(m).invalid,true)
})
test('orbital strike and spectator readouts track real-time readiness',()=>{
  const game=new Game(2137,'dunes')
  assert.match(watchCaption(game),/秒后入侵/)
  assert.ok(strikeReadout({game}).unavailable)
  assert.ok(strikeReadout({game}).lowPower)
  game.startWave()
  const pulse=catalog.weapons.pulse
  game.stock.ammo=pulse.ammo
  game.stock.power=pulse.power
  assert.equal(strikeReadout({game}).unavailable,false)
  assert.match(watchCaption(game),/剩余/)
  game.strikeCD=pulse.cooldown/2
  assert.equal(strikeReadout({game}).charge,.5)
  assert.equal(strikeReadout({game}).seconds,Math.ceil(pulse.cooldown/2))
})
test('event dispatch preserves sound and effects while grouping sale messages once per frame',()=>{
  const m=new Session(memory())
  m.enter(new Game(2137,'campaign'))
  const effects=[],audio=[],messages=[]
  const app={model:m,hud:{notice:(...args)=>messages.push(notice(...args))},
    sound:{play:e=>audio.push(e)},world:{addEffects:events=>effects.push(...events)}}
  m.game.drain()
  m.game.emit('sell',{value:5})
  m.game.emit('warning',{seconds:8})
  m.game.emit('sell',{value:4.5})
  handleEvents(app)
  handleEvents(app)
  assert.deepEqual(effects,audio)
  assert.equal(effects.length,3)
  assert.deepEqual(messages,[notice('warning',{wave:1,seconds:8}),notice('sell',{amount:9.5})])
  assert.match(messages[0][0],/8 秒/)
  assert.ok(cacheHint.includes(String(catalog.rules.cacheMetal)))
  assert.ok(cacheHint.includes(String(catalog.rules.cacheAmmo)))
})
