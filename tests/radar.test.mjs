import {test} from 'node:test'
import assert from 'node:assert/strict'
import {radarPoint,moveOnMap,radar} from '../src/radar.js'
import {onboard} from './start.mjs'
import {idOf} from '../src/game/data.js'

test('the radar inverse stays aligned after arbitrary rotations and changes to UI scale',()=>{
  for(const yaw of [-2.99,-1.5,0,.5,3.1,6.2,120.7]){
    const w={yaw,panTo(x,z){this.focusX=x;this.focusZ=z}}
    const [x,y]=radarPoint(w,-7,3)
    const rect={left:34,top:502,width:173,height:173}
    moveOnMap({clientX:rect.left+rect.width*(.5+x*3.54/220),clientY:rect.top+rect.height*(.5+y*3.54/220)},
      {getBoundingClientRect:()=>rect},w)
    assert.ok(Math.abs(w.focusX+7)+Math.abs(w.focusZ-3)<1e-8)
  }
})

test('rotation and moving enemies repaint without rerasterizing the radar terrain',()=>{
  const fakeCanvas=()=>{
    const calls={}
    const c=new Proxy({}, {get:(target,key)=> (...args)=>{
      calls[key]=(calls[key]||0)+1
      if(key==='createRadialGradient'||key==='createConicGradient')return {addColorStop(){}}
    }})
    return {getContext:()=>c,calls,style:{}}
  }
  const front=fakeCanvas(),map=fakeCanvas()
  const g=onboard(),w={yaw:.52,focusX:0,focusZ:0,width:1024,height:768,scale:64,pitch:.92,routes:g.routes()}
  radar(front,w,g,map)
  const tiles=map.calls.fillRect
  assert.ok(tiles>50)
  const first=map.style.transform
  for(let i=1;i<=30;i++){w.yaw+=.013;radar(front,w,g,map)}
  assert.equal(map.calls.fillRect,tiles)
  assert.notEqual(map.style.transform,first)
  assert.equal(front.calls.clearRect,31)
  radar(front,w,g,map)
  assert.equal(front.calls.clearRect,31)
  g.build(idOf(-7,0),'beacon')
  radar(front,w,g,map)
  assert.ok(map.calls.fillRect>2*tiles)
  const updated=map.calls.fillRect
  g.startWave()
  for(let i=0;i<60;i++){g.step();radar(front,w,g,map)}
  assert.equal(map.calls.fillRect,updated)
  assert.ok(front.calls.clearRect>50)
})
