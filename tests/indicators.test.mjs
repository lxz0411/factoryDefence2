import {test} from 'node:test'
import assert from 'node:assert/strict'
import {onboard,isolated,gold,furnace} from './start.mjs'
import {idOf as at} from '../src/game/data.js'
import {buildingDetail,signalsFor} from '../src/layout.js'

test('only passive stoppages are red, manual stops are yellow and idle towers do not warn',()=>{
  const g=isolated(),m=g.buildings.get(gold),f=g.buildings.get(furnace)
  assert.equal(g.build(at(-2,0),'arc'),null)
  const [gun]=g.guns
  for(const b of [m,f,gun])assert.deepEqual(signalsFor(g,b),['fault'])
  g.stock.power=10
  assert.deepEqual(signalsFor(g,gun),[])
  gun.cd=.3
  assert.deepEqual(signalsFor(g,gun),[])
  for(const b of [m,f,gun]){
    g.toggle(b.i)
    assert.deepEqual(signalsFor(g,b),['idle'])
    assert.equal(g.upgrade(b.i),null)
    assert.deepEqual(signalsFor(g,b),[])
  }
})

test('a pending specialization can be displayed together with a stop reason',()=>{
  const g=isolated()
  g.build(at(-2,0),'gun')
  const b=g.guns[0]
  b.level=3
  assert.deepEqual(signalsFor(g,b),['choice','fault'])
  g.toggle(b.i)
  assert.deepEqual(signalsFor(g,b),['choice','idle'])
  g.chooseSkill(b.i,'burst')
  assert.deepEqual(signalsFor(g,b),['idle'])
})
test('running, blocked by storage, starved and waiting for a refit use live production state',()=>{
  const g=onboard(),m=g.buildings.get(gold),f=g.buildings.get(furnace)
  assert.deepEqual(signalsFor(g,m),[])
  f.buffer=0;f.loaded=false
  assert.equal(g.status(f),'starved')
  assert.deepEqual(signalsFor(g,f),['fault'])
  g.stock.metal=g.cap.metal
  f.buffer=40
  for(const b of [f,m]){
    assert.equal(g.status(b),'full')
    assert.deepEqual(signalsFor(g,b),['full'])
  }
  g.upgrade(f.i)
  assert.deepEqual(signalsFor(g,f),[])
  assert.equal(g.status(m),'waiting')
  assert.deepEqual(signalsFor(g,m),['fault'])
})
test('the separate footer contains all instant actions, including refit time and progress',()=>{
  const g=onboard()
  g.build(at(-2,0),'arc')
  g.build(at(-6,0),'beacon')
  g.build(at(-2,2),'wall')
  for(const b of g.buildings.values()){
    const {body,controls}=buildingDetail(g,b,{})
    assert.doesNotMatch(body,/从这里铺管|id="(?:upgrade|connect|switchB|recycle)"/)
    assert.match(controls,/id="recycle"/)
    const tactical=b.type==='wall'||b.type==='beacon'
    if(tactical){
      assert.doesNotMatch(controls,/id="(?:switchB|upgrade)"/)
      assert.match(g.upgrade(b.i),/战术设施/)
      continue
    }
    assert.match(controls,/id="switchB"/)
    assert.match(controls,/id="upgrade".*停机 .+ 秒/)
    assert.equal(g.upgrade(b.i),null)
    const after=buildingDetail(g,b,{})
    assert.match(after.controls,/id="upgradeProgress"/)
    assert.match(after.body,/升级停机/)
  }
})
