import {test} from 'node:test'
import assert from 'node:assert/strict'
import {idOf as at,TOTAL} from '../src/game/data.js'
import {pipeRuns,flowMarkers} from '../src/view/flow.js'

const a=at(-4,3),b=at(-3,3),c=at(-2,3),d=at(-2,2),e=at(-2,1)
function runs(...paths){
  const plants=paths.map((p,j)=>({i:p[0],type:'mine',output:j?'iron':'power',routes:[p]}))
  const seen=new Uint8Array(TOTAL).fill(1)
  return pipeRuns({plants,seen,buildings:new Map()})
}
function sample(run,time){
  const output=[]
  flowMarkers(run,time,(x,z,yaw,scale)=>output.push({x,z,yaw,scale}))
  return output
}
test('directed flow reuses shared segments, keeping opposite flows in separate lanes',()=>{
  const streams=runs([a,b,c,d,e],[a,b,c,c+1],[d,c,b])
  assert.equal(streams.reduce((n,r)=>n+r.path.length-1,0),7)
  assert.ok(streams.some(r=>r.path[0]===d&&r.duplex))
  assert.ok(streams.some(r=>r.path[0]===b&&r.duplex))
})
test('a stream travels across actual tile boundaries, eases around corners and never jumps back',()=>{
  const [run]=runs([a,b,c,d,e])
  const eps=1/240
  let crossed=false,diagonal=false
  for(let i=1;i<6/eps;i++){
    const before=sample(run,(i-1)*eps),after=sample(run,i*eps)
    for(const p of before){
      if(p.scale<.1)continue
      const q=after.find(t=>Math.hypot(t.x-p.x,t.z-p.z)<.01)
      assert.ok(q,'a visible arrow must have a nearby successor')
      assert.ok(q.x>=p.x-1e-6&&q.z<=p.z+1e-6)
      assert.ok(Math.abs(Math.sin(q.yaw-p.yaw))<.06)
      if(p.x<-3&&q.x>=-3)crossed=true
      if(p.x< -2&&p.z<3&&Math.abs(Math.cos(p.yaw))>.35)diagonal=true
    }
  }
  assert.ok(crossed&&diagonal)
})
test('even a single tile link keeps a visible arrow while the next one enters',()=>{
  const [run]=runs([a,b])
  for(let frame=0;frame<300;frame++){
    const points=sample(run,frame/60)
    assert.ok(points.some(p=>p.scale>.5))
    assert.ok(points.every(p=>p.x>=-4&&p.x<=-3&&p.scale<=1))
  }
})
