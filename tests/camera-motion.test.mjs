import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PipeCamera,pose} from '../src/view/pipe-camera.js'

function setup(){
  const w={yaw:3.04,pitch:.62,zoom:1.7,focusX:-4.2,focusZ:2.1,
    cameraUpdate(){this.changes=(this.changes||0)+1}}
  return {w,cam:new PipeCamera(w),initial:pose(w)}
}
test('the pipe camera eases to the pole and restores the exact pre-entry framing via the shortest turn',()=>{
  const {w,cam,initial}=setup()
  cam.enter()
  assert.deepEqual(pose(w),initial)
  cam.update(.17)
  assert.ok(w.pitch>initial.pitch&&w.pitch<Math.PI/2)
  assert.equal(w.focusX,initial.focusX)
  cam.update(.5)
  assert.equal(w.pitch,Math.PI/2)
  Object.assign(w,{pitch:.79,yaw:-3.04,zoom:.9,focusX:6,focusZ:7})
  cam.exit()
  cam.update(.2)
  assert.ok(Math.abs(w.yaw)>3)
  assert.ok(w.focusX<6&&w.focusX>initial.focusX)
  cam.update(.5)
  assert.deepEqual(pose(w),initial)
  assert.equal(cam.transition,null)
})
test('camera controls take precedence, and rapid enter-exit sequences never cause drift',()=>{
  const {w,cam,initial}=setup()
  cam.enter()
  cam.update(.1)
  cam.interact('pan')
  w.focusX=5
  cam.update(.5)
  assert.equal(w.focusX,5)
  assert.equal(w.pitch,Math.PI/2)
  cam.exit()
  cam.update(.09)
  cam.enter()
  cam.update(.21)
  cam.exit()
  cam.update(1)
  assert.deepEqual(pose(w),initial)
  cam.enter()
  cam.update(.2)
  cam.interact('tilt')
  w.pitch=.82
  cam.update(.6)
  assert.equal(w.pitch,.82)
  cam.exit()
  cam.update(.1)
  cam.interact('pan')
  w.focusX=7
  const manual=pose(w)
  cam.update(.9)
  assert.deepEqual(pose(w),manual)
})
test('reduced motion mode uses the same endpoints without an intermediate camera frame',()=>{
  const {w,cam,initial}=setup()
  w.reduced=true
  cam.enter()
  assert.equal(w.pitch,Math.PI/2)
  w.zoom=.44
  cam.exit()
  assert.deepEqual(pose(w),initial)
})
