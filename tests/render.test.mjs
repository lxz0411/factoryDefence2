import {test} from 'node:test'
import assert from 'node:assert/strict'
import {meshKit} from '../src/view/kit.js'
import {claws,carapace} from '../src/view/swarm.js'
import {units,mine,depotCargo} from '../src/view/buildings.js'
import {BUGS,NESTS,DEPOT_SPACE} from '../src/game/data.js'
import * as core from '../src/view/core.js'
import {wreck,deposit,ridge} from '../src/view/environment.js'
import {World} from '../src/view/world.js'
import {PostFX} from '../src/view/shaders.js'
import {OrthographicCamera,Vector3} from 'three'
function check(fn){
  const m=meshKit(fn)
  const {position,normal,paint,glow}=m.attributes
  assert.ok(position.count>0)
  for(const attr of [position,normal,paint,glow]){
    assert.equal(attr.count,position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  assert.equal(position.count%3,0)
  return position.count/3
}
test('every structure and rotating part produces finite, aligned mesh attributes',()=>{
  for(const key of Object.keys(DEPOT_SPACE))check(g=>depotCargo(g,key))
  for(const fn of Object.values(core))check(fn)
  for(const u of Object.values(units)){
    check(u.base)
    if(u.top)check(u.top)
  }
})
test('distant brood keep distinct silhouettes with a lower triangle budget',()=>{
  for(const key of Object.keys(BUGS)){
    const full=check(g=>carapace(g,key,false))+2*check(g=>claws(g,key,1,false))
    const low=check(g=>carapace(g,key,true))+2*check(g=>claws(g,key,1,true))
    assert.ok(low<=full)
    if(key!=='queen'&&key!=='boss')assert.ok(low<185,key+' has '+low+' distant triangles')
  }
})
test('distant rotating heads retain the full silhouette while avoiding subpixel bevels',()=>{
  const all=[...Object.values(units).map(u=>u.top).filter(Boolean),
    ...Object.keys(SKILLS).map(id=>g=>moduleArt(g,id))]
  let near=0,far=0
  for(const fn of all){
    const a=meshKit(fn),b=meshKit(fn,true)
    near+=a.attributes.position.count
    far+=b.attributes.position.count
    assert.ok(b.attributes.position.count>0)
    for(const attr of Object.values(b.attributes)){
      assert.equal(attr.count,b.attributes.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    a.computeBoundingBox()
    b.computeBoundingBox()
    for(const bound of ['min','max']){
      assert.ok(a.boundingBox[bound].distanceTo(b.boundingBox[bound])<.089)
    }
  }
  assert.ok(far<.57*near,[far,near])
})
test('wreck silhouettes, ore and exposed ridge geometry stay finite for every variant',()=>{
  const types=['iron','crystal','titanium']
  for(const key of types)check(g=>deposit(g,key,7))
  check(g=>ridge(g,13))
  const counts=Array.from({length:6},(_,i)=>check(g=>wreck(g,42,i)))
  assert.equal(new Set(counts).size,6)
})
test('the tilted orbital camera keeps pointer picking and cursor-based zoom aligned',()=>{
  const w=Object.create(World.prototype)
  Object.assign(w,{width:1320,height:780,right:new Vector3(),up:new Vector3(),eye:new Vector3(),
    camera:new OrthographicCamera(-1,1,1,-1,.1,150),staticPass:{}})
  w.center()
  for(const [x,y] of [[-.34,.25],[.51,7],[3,-9],[.2,.407]]){
    w.orbit(x,y)
    assert.ok(w.pitch>=.45&&w.pitch<=Math.PI/2)
    const pt=w.project(-3,0,1)
    const prev=w.tileAt(pt.x,pt.y)
    w.zoomBy(1.115,pt.x,pt.y)
    const p=w.unproject(pt.x,pt.y)
    assert.ok(Math.abs(p.x+3)+Math.abs(p.z-1)<1e-6)
    assert.equal(prev,w.tileAt(pt.x,pt.y))
  }
})
test('true overhead view keeps yaw, exact orthographic picking and returns to the prior tilt',()=>{
  const w=Object.create(World.prototype)
  Object.assign(w,{width:1239,height:827,right:new Vector3(),up:new Vector3(),eye:new Vector3(),
    camera:new OrthographicCamera(-1,1,1,-1,.1,150),staticPass:{}})
  w.center()
  w.panTo(-4.25,3.1)
  w.zoomBy(1.39)
  w.orbit(.71,-.21)
  const pitch=w.pitch
  w.toggleTopView()
  assert.equal(w.pitch,Math.PI/2)
  for(const yaw of [.1,1.7,-2.8,.021]){
    w.orbit(yaw,0)
    const p=w.project(-3,0,2)
    const v=new Vector3(-3,3,2).project(w.camera)
    assert.ok(Math.abs((v.x+1)*w.width*.5-p.x)+Math.abs((1-v.y)*w.height*.5-p.y)<1e-7)
    assert.equal(w.tileAt(p.x,p.y),idOf(-3,2))
    assert.equal(w.pipeAt(p.x,p.y,{buildings:new Map(),junctions:new Map()}),idOf(-3,2))
  }
  w.toggleTopView()
  assert.equal(w.pitch,pitch)
  assert.equal(w.focusX,-4.25)
  assert.equal(w.focusZ,3.1)
})
test('fine shadows follow camera zoom and canvas resolution',()=>{
  const post=new PostFX({setRenderTarget(){},render(){}})
  const c=new OrthographicCamera(-10,10,6,-6,.15,120)
  post.resize(1280,768)
  post.render({},c)
  assert.ok(post.main.depthTexture?.isDepthTexture)
  assert.equal(post.grade.uniforms.viewDepth.value,post.main.depthTexture)
  const view=post.grade.uniforms.view.value
  assert.deepEqual(view.toArray(),[20,12,119.85])
  assert.equal(post.grade.uniforms.texel.value.x,1/1280)
  c.right=3
  c.left=-3
  post.resize(2560,1536)
  post.render({},c)
  assert.equal(view.x,6)
  assert.equal(post.grade.uniforms.texel.value.x,1/2560)
})

test('tactical camera keeps each portal above the construction bar and below the header',()=>{
  const w=Object.create(World.prototype)
  Object.assign(w,{right:new Vector3(),up:new Vector3(),eye:new Vector3(),
    camera:new OrthographicCamera(-1,1,1,-1,.1,150),staticPass:{}})
  for(const [width,height,s] of [[1440,900,1.03],[1920,1080,1.29],[1366,768,.92],[1024,768,.89],[844,390,.63],[390,844,.68]]){
    Object.assign(w,{width,height})
    w.center()
    w.overview(s)
    for(const v of NESTS){
      const p=w.project(v.x,0,v.z)
      assert.ok(p.y>77*s&&p.y<height-180*s&&p.x>0&&p.x<width,
        'hidden nest '+v.dir+' at '+width+' x '+height+' at '+[p.x,p.y])
    }
  }
})
test('mining equipment keeps the color of the deposit visible after construction',()=>{
  const palettes=new Set()
  for(const type of ['iron','crystal','titanium']){
    const geo=meshKit(g=>mine(g,type))
    palettes.add(geo.attributes.paint.array.reduce((s,n,i)=>s+n*(i%3+1),0).toFixed(2))
  }
  assert.equal(palettes.size,3)
})

import {visibleRuns,onRun,traceHead,paintInvasion} from '../src/view/invasion.js'
import {idOf,TOTAL} from '../src/game/data.js'
test('fog approaches get tapered dashes, only a visible nest can emit an origin ring',()=>{
  const path=Array.from({length:13},(_,k)=>idOf(-13+k,0))
  const render=(seen)=>{
    const rings=[],dashes=[]
    const under={line(){},flat(){}}
    const light={...under,glow(){},ring:(x,h,z)=>rings.push([x,z])}
    const trail={line:(a,b,w,c,opacity)=>dashes.push([a,b,opacity]),glow(){}}
    const w={routes:[path],onScreen:()=>true,scale:52}
    paintInvasion({under,light,trail},w,{seen,phase:'prep'},.774)
    return {rings,dashes}
  }
  const mask=new Uint8Array(TOTAL)
  for(const i of path.slice(6))mask[i]=1
  const hidden=render(mask)
  assert.equal(hidden.rings.length,0)
  assert.ok(hidden.dashes.length>=4)
  assert.ok(hidden.dashes.every(([a,b])=>a[0]>=-10&&b[0]<=-7))
  const clear=render(new Uint8Array(TOTAL).fill(1))
  assert.deepEqual(clear.rings,[[-13,0]])
  assert.equal(clear.dashes.length,0)
  for(const i of path.slice(0,3))mask[i]=1
  assert.deepEqual(render(mask).rings,[[-13,0]])
})
test('red sweep turns with the lane, advances in world units and never bridges hidden cells',()=>{
  const a=idOf(-5,-2)
  const path=[a,a+1,a+2,idOf(-3,-1),idOf(-3,0),idOf(-2,0),idOf(-1,0)]
  const seen=new Uint8Array(TOTAL).fill(1)
  seen[a]=seen[path[4]]=0
  const runs=visibleRuns([path],seen)
  assert.deepEqual(runs,[path.slice(1,4),path.slice(5)])
  const [run]=runs
  assert.deepEqual(onRun(run,.5),[-3.5,.094,-2])
  assert.deepEqual(onRun(run,1.5),[-3,.094,-1.5])
  assert.ok(traceHead(run,.31,0)>traceHead(run,.11,0))
  assert.ok(traceHead(run,1.18,0)<traceHead(run,.97,0))
})

import {moduleArt,ownerOf,gradeBand,scaffold,loadoutKeys,previewKeys} from '../src/view/specializations.js'
import {BRANCHES,SKILLS} from '../src/game/skills.js'
import {pipeArt,PIPE_PLANE} from '../src/view/transport.js'
test('24 specialization models have distinct physical silhouettes on their own turret',()=>{
  check(scaffold)
  for(let i=2;i<=10;i++)check(g=>gradeBand(g,i))
  assert.equal(new Set(loadoutKeys).size,56)
  for(const id of Object.keys(SKILLS))assert.ok(previewKeys.includes(id))
  for(const key of loadoutKeys)assert.ok(previewKeys.includes(key))
  for(const key of loadoutKeys){
    const parts=key.split('-')
    const tiers=BRANCHES[ownerOf[parts[0]]]
    parts.forEach((id,j)=>assert.ok(tiers[j].includes(id)))
  }
  assert.equal(Object.keys(ownerOf).length,24)
  for(const [type,pairs] of Object.entries(BRANCHES)){
    for(const pair of pairs){
      const meshes=pair.map(id=>{
        assert.equal(ownerOf[id],type)
        assert.ok(SKILLS[id].desc)
        check(g=>moduleArt(g,id))
        return meshKit(g=>moduleArt(g,id)).attributes.position.array
      })
      assert.notDeepEqual(meshes[0],meshes[1])
    }
  }
})
test('the buried grid can be picked at depth, and both ends of a lift are clickable',()=>{
  check(pipeArt)
  assert.ok(PIPE_PLANE<-.75)
  const w=Object.create(World.prototype)
  Object.assign(w,{width:1320,height:780,right:new Vector3(),up:new Vector3(),eye:new Vector3(),
    camera:new OrthographicCamera(-1,1,1,-1,.1,150),staticPass:{}})
  const port=idOf(-3,2),g={buildings:new Map([[port,{type:'foundry'}]])}
  w.center()
  for(const pitch of [.485,.625,.93,1.36]){
    for(const yaw of [-3.1,-1.931,-.142,.532,1.61,2.24,3.13]){
      w.yaw=yaw;w.pitch=pitch;w.cameraUpdate()
      const top=w.project(-3,0,2),low=w.project(-3,PIPE_PLANE,2)
      assert.ok(low.y>top.y+5)
      assert.equal(w.pipeAt(top.x,top.y,g),port)
      assert.equal(w.pipeAt(low.x,low.y,g),port)
      const plain=w.project(3,PIPE_PLANE,2)
      assert.equal(w.pipeAt(plain.x,plain.y,g),idOf(3,2))
    }
  }
})

test('crossing routes retain both exits, and a shared path has only one layer of arrows and pulses',()=>{
  const at=idOf
  const west=[at(-2,0),at(-1,0),at(0,0),at(1,0),at(2,0)]
  const north=[at(0,-2),at(0,-1),at(0,0),at(0,1),at(0,2)]
  const join=[at(0,-2),at(0,-1),...west.slice(2)]
  const seen=new Uint8Array(TOTAL).fill(1)
  function render(routes,t,preview=false){
    const segments=[],effects=[]
    const under={
      flat(){},
      line(a,b,width,color){
        if(color===0x7f0923)segments.push([a[0],a[2],b[0],b[2]].join(','))
        else effects.push([a,b,width])
      }
    }
    const light={line(...args){effects.push(args)},glow(...args){effects.push(args)},flat(){},ring(){}}
    const w={routes:preview?[west]:routes,onScreen:()=>true,scale:75}
    paintInvasion({under,light},w,{seen,phase:'prep'},t,preview?{routes,detour:1}:null)
    return {segments:segments.sort(),effects}
  }
  const expected=[...render([west],0).segments,...render([north],0).segments].sort()
  for(const paths of [[west,north],[north,west]]){
    assert.deepEqual(render(paths,.1).segments,expected)
    assert.deepEqual(render(paths,.2,true).segments,expected)
  }
  const fork=render([west,join],.32).segments
  assert.equal(fork.length,6)
  assert.equal(new Set(fork).size,6)
  for(const t of [0,.37,.86,1.1,1.7,2.15]){
    assert.deepEqual(render([west,west],t),render([west],t))
  }
})
