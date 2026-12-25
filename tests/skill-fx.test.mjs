import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {Game} from '../src/game/sim.js'
import {idOf,rangeOf} from '../src/game/data.js'
import {FX} from '../src/view/fx.js'

function scene(){
  const g=new Game(),fx=new FX(new Scene(),null)
  const w={scale:80,haulers:[],sources:[],yaws:new Map(),current:g,onScreen:()=>true,
    right:new Vector3(1,0,0),up:new Vector3(0,.8,-.6),eye:new Vector3(0,.6,.8)}
  function frame(t,ui={}){
    for(const layer of [fx.light,fx.under,fx.haze]){
      layer.forward=w.eye
      layer.reset(w.right,w.up)
    }
    fx.baseFX(t,g,w,ui)
    for(const layer of [fx.light,fx.under,fx.haze]){
      assert.ok(layer.p.subarray(0,layer.n*12).every(Number.isFinite))
      assert.ok(layer.c.subarray(0,layer.n*16).every(Number.isFinite))
      assert.ok(layer.n<layer.max)
    }
    return fx.light.n
  }
  return {g,w,fx,frame}
}

test('voltage follows the active tower radius, moves along it, and stays still at reduced motion',()=>{
  const {g,w,fx,frame}=scene()
  const i=idOf(-2,0)
  assert.equal(g.build(i,'arc'),null)
  const b=g.buildings.get(i)
  Object.assign(b,{level:6,skills:['frost']})
  b.skills.push('reach')
  // The reactor itself emits a time-dependent number of sparks. Compare
  // frames at identical times with just the field hidden underground.
  const border=t=>{
    const base=frame(t,{underground:{}})
    const count=frame(t)
    return fx.light.p.slice(base*12,count*12)
  }
  const edge=border(0)
  assert.ok(edge.length>0)
  // The first vertex lies on the perimeter, not at the tower's base.
  assert.ok(Math.abs(Math.hypot(edge[0]+2,edge[2])-rangeOf(b))<1e-5)
  assert.notDeepEqual(edge,border(.41))
  w.reduced=true
  assert.deepEqual(border(.41),border(.99))
  assert.ok(border(0).length<edge.length)
  b.skills.pop()
  const base=frame(0)
  b.skills.push('reach')
  assert.equal(frame(0,{underground:{}}),base)
  g.toggle(i)
  assert.equal(frame(0),base)
})

test('burning enemies carry animated flames and embers until expiry, with a compact distant effect',()=>{
  const {g,w,fx,frame}=scene()
  g.spawn({type:'brute',source:idOf(-4,0),offset:0,v:0})
  const e=g.enemies[0],base=frame(.25)
  e.burn={i:null,remaining:3,dps:2}
  const near=frame(.25)
  assert.ok(near>base)
  assert.equal(fx.haze.n,3)
  const phase=fx.haze.m[0]
  assert.ok(phase>=3&&phase<4)
  frame(.1)
  assert.notEqual(fx.haze.m[0],phase)
  w.scale=19
  assert.ok(frame(.25)<near)
  assert.equal(fx.haze.n,1)
  delete e.burn
  assert.equal(frame(.25),base)
  assert.equal(fx.haze.n,0)
})
