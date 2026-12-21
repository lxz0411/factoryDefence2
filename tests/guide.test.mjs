import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {gold,furnace} from './start.mjs'
import {HOME,idOf,FIRST_PREP} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'
import {guideCue} from '../src/guide.js'
function setup(){
  const game=new Game()
  return {game,tool:null,pipeAnchor:null,prefs:{dockHidden:false},underground:false}
}
function assertTarget(a,target){
  const cue=guideCue(a)
  assert.equal(cue.target,target)
  assert.doesNotMatch(cue.text,/敌袭|波次|倒计时|教学|不会|提前迎敌/)
  assert.equal(a.game.nextIn,null)
}
test('guide follows each actual choice, not elapsed time, and only reports a threat on delivery',()=>{
  const a=setup(),g=a.game
  assertTarget(a,'card-mine')
  a.tool='mine'
  assertTarget(a,gold)
  g.build(gold,'mine')
  a.tool=null
  assertTarget(a,'card-foundry')
  a.tool='foundry'
  assertTarget(a,furnace)
  g.build(furnace,'foundry')
  a.tool=null
  assertTarget(a,'pipeLayer')
  a.underground=true
  assertTarget(a,gold)
  a.pipeAnchor=gold
  assertTarget(a,furnace)
  g.layPipe(pipePath(gold,furnace))
  a.pipeAnchor=furnace
  assertTarget(a,HOME)
  g.layPipe(pipePath(furnace,HOME))
  a.pipeAnchor=null
  for(let j=0;j<900&&g.phase==='tutorial';j++){
    const cue=guideCue(a)
    assert.ok([gold,furnace,HOME].includes(cue.target))
    assertTarget(a,cue.target)
    g.step()
  }
  a.underground=false
  assert.equal(g.nextIn,null)
  const warning=guideCue(a)
  assert.equal(warning.alert,true)
  assert.match(warning.text,/指挥官！.*西侧.*敌袭/)
  assert.equal(warning.target,'card-gun')
  assert.equal(g.startWave(),false)
  g.skipGuide()
  assert.equal(g.nextIn,FIRST_PREP)
  g.startWave()
  assert.equal(guideCue(a),null)
})
test('reopens the dock, recovers from erase mode and tracks a nonstandard furnace on reload',()=>{
  const a=setup(),g=a.game
  a.prefs.dockHidden=true
  assertTarget(a,'dockToggle')
  const alt=idOf(2,-3)
  assert.equal(g.build(gold,'mine'),null)
  assert.equal(g.build(alt,'foundry'),null)
  a.game=Game.from(g.save())
  assertTarget(a,'dockToggle')
  a.underground=true
  a.erasing=true
  assertTarget(a,'pipeRemove')
  a.erasing=false
  a.pipeAnchor=gold
  assertTarget(a,alt)
  a.pipeAnchor=idOf(3,1)
  assertTarget(a,'pipeCancel')
  a.pipeAnchor=alt
  assertTarget(a,gold)
  a.game.layPipe(pipePath(alt,gold))
  a.pipeAnchor=null
  assertTarget(a,alt)
  a.game.sell(alt)
  assertTarget(a,'surface')
})
