import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,objective} from '../src/game/sim.js'
import {HOME} from '../src/game/data.js'
import {GATE,POSTS as p} from '../src/game/academy.js'
import {gesturePath} from '../src/game/pipes.js'
import {guideCue} from '../src/guide.js'
import {Progress} from '../src/game/progress.js'

function cue(game,extra={}){
  return guideCue({game,tool:null,underground:false,selected:null,prefs:{},...extra})
}
function deploy(g){
  const o=objective(g)
  assert.equal(g.build(o.at,o.tool),null)
}
function connect(g){
  const {from,to}=objective(g)
  assert.equal(g.layPipe(gesturePath(g,from,to)).error,null)
}
function awaitLesson(g,next){
  for(let i=0;i<1600&&g.lesson!==next;i++)g.step()
  assert.equal(g.lesson,next)
}
test('campaign does not use tutorial prompts, including after migration and at a checkpoint',()=>{
  const g=new Game()
  assert.equal(cue(g),null)
  g.startWave()
  assert.equal(cue(g),null)
  assert.equal(cue(Game.from(g.checkpoint)),null)
  assert.equal(cue(Game.from(g.save())),null)
})
test('the caller highlights the exact next card, terrain cell or paid port and recovers when the dock is closed',()=>{
  const g=Game.academy()
  assert.match(cue(g).text,/虫群/)
  assert.equal(cue(g,{prefs:{dockHidden:true}}).target,'dockToggle')
  for(const [type,i] of [['gun',p.gun],['mine',p.iron],['ammo',p.ammo]]){
    assert.equal(cue(g).target,'card-'+type)
    assert.equal(cue(g,{tool:type}).target,i)
    assert.equal(cue(g,{tool:type,prefs:{dockHidden:true}}).target,i)
    assert.equal(cue(g,{paused:true}).target,'card-'+type)
    if(type==='mine')assert.match(cue(g).text,/还没有弹药/)
    deploy(g)
  }
  const deck={underground:true}
  assert.equal(cue(g).target,'pipeLayer')
  assert.equal(cue(g,deck).target,p.iron)
  assert.equal(cue(g,{...deck,drag:{pipeStart:p.iron}}).target,p.ammo)
  assert.equal(cue(g,{...deck,pipeAnchor:p.ammo}).target,p.iron)
  connect(g)
  const h=Game.from(g.save())
  assert.equal(cue(h).target,'pipeLayer')
  assert.equal(cue(h,deck).target,p.ammo)
  assert.equal(cue(h,{...deck,pipeAnchor:p.ammo}).target,HOME)
  connect(h)
  assert.equal(cue(h,deck).target,'surface')
  assert.equal(cue(h,deck).hold,true)
  assert.equal(cue(h,{paused:true}).target,'pauseNote')
  const waiting=cue(h)
  assert.ok(waiting.hold&&waiting.advance)
  h.guideRead=waiting.readKey
  assert.equal(cue(Game.from(h.save())),null)
  awaitLesson(h,'supply')
  assert.equal(cue(h).target,'stock-ammo')
  assert.match(cue(h).text,/自动分配/)
})
test('the officer waits for real deliveries, work, both walls and an explicit first specialization',()=>{
  let g=Game.academy()
  deploy(g);deploy(g);deploy(g);connect(g);connect(g)
  awaitLesson(g,'supply')
  g.advanceGuide()
  const gun={selected:p.gun}
  assert.equal(cue(g).target,p.gun)
  assert.equal(cue(g,gun).target,'upgrade')
  assert.equal(g.upgrade(p.gun),null)
  assert.equal(cue(g).target,'stock-metal')
  assert.equal(cue(g).advance,true)
  g.advanceGuide()
  for(const [tool,at] of [['mine',p.titanium],['foundry',p.foundry]]){
    assert.equal(cue(g).target,'card-'+tool)
    assert.equal(cue(g,{tool}).target,at)
    deploy(g)
  }
  connect(g);connect(g)
  awaitLesson(g,'forged')
  assert.match(cue(g).text,/建造设施和防御塔、升级设备、修复核心/)
  g.advanceGuide()
  assert.equal(cue(g).target,p.gun)
  g.upgrade(p.gun)
  assert.equal(cue(g,gun).target,null)
  assert.ok(cue(g,gun).advance&&cue(g,gun).hold)
  assert.equal(cue(g,{paused:true}).target,'pauseNote')
  awaitLesson(g,'ready')
  assert.match(cue(g).text,/笔直/)
  g.advanceGuide()
  assert.equal(cue(g).target,null)
  assert.ok(cue(g).advance&&cue(g).hold)
  awaitLesson(g,'scout')
  assert.equal(cue(g).target,'card-beacon')
  assert.equal(cue(g,{tool:'beacon'}).target,p.beacon)
  assert.equal(cue(g,{prefs:{dockHidden:true}}).target,'dockToggle')
  deploy(g)
  assert.equal(cue(g).target,GATE.i)
  assert.match(cue(g).text,/虫巢.*16 只.*防护墙/)
  assert.equal(cue(g).advance,true)
  g.advanceGuide()
  assert.equal(cue(g).target,'card-wall')
  for(const at of p.gaps){
    assert.equal(cue(g,{tool:'wall'}).target,at)
    deploy(g)
  }
  assert.match(cue(g).text,/12 格.*27 格/)
  g.advanceGuide()
  awaitLesson(g,'elite')
  assert.equal(cue(g).target,p.gun)
  assert.match(cue(g).text,/高威胁/)
  assert.equal(cue(g,gun).target,'upgrade')
  g.upgrade(p.gun)
  for(let i=0;i<200;i++)g.step()
  g=Game.from(g.save())
  assert.equal(cue(g).target,p.gun)
  assert.equal(cue(g,gun).target,'skillOptions')
  g.chooseSkill(p.gun,'pierce')
  g.advanceGuide()
  awaitLesson(g,'complete')
  assert.equal(cue(g).advance,true)
  assert.doesNotMatch(cue(g,{campaign:new Game()}).text,/灰烬盆地/)
})

test('GM grants an ordered prefix while keeping all saved positions and journal entries',()=>{
  const progress=new Progress()
  const saved=Game.academy()
  deploy(saved)
  const previous=saved.save()
  progress.encounter('crawler',36)
  assert.equal(progress.grantThrough('unknown'),false)
  assert.equal(progress.grantThrough('range'),true)
  assert.equal(progress.cleared,2)
  assert.equal(progress.allowed('campaign'),true)
  assert.equal(progress.grantThrough('academy'),false)
  const copy=new Progress(JSON.parse(JSON.stringify(progress)),saved)
  assert.equal(copy.cleared,2)
  assert.deepEqual(copy.contacts,progress.contacts)
  assert.deepEqual(saved.save(),previous)
  assert.equal(copy.grantThrough('campaign'),true)
  assert.equal(copy.cleared,3)
})

test('only the second lesson requires the first contact click, including repeat plays and old profiles',()=>{
  const p=new Progress({contacts:{crawler:{hp:36,read:true}}})
  const first=Game.academy()
  first.sightings.crawler=36
  assert.deepEqual(p.pending(first),[])
  const g=Game.range()
  g.lesson='ready'
  g.advanceGuide()
  assert.equal(cue(g),null)
  for(let j=0;j<500&&!g.sightings.crawler;j++)g.step()
  const message=cue(g)
  assert.equal(message.target,'contacts')
  assert.ok(message.hold&&!message.advance)
  assert.deepEqual(p.pending(g),['crawler'])
  assert.deepEqual(p.pending(Game.from(g.save())),['crawler'])
  g.guideRead=message.readKey
  const restored=Game.from(g.save())
  assert.equal(cue(restored),null)
  assert.deepEqual(p.pending(restored),[])
})
