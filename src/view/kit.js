import * as T from 'three'
import {clamp} from '../game/data.js'

export const TAU=Math.PI*2
export const PI=Math.PI
export const P={
  void:0x111924, black:0x1b2837, dark:0x283847, iron:0x405365,
  steel:0x73899a, rim:0xb2c5d2, white:0xeeeeda, ice:0xdce9ed, blue:0x237ca5,
  orange:0xff791e, amber:0xffb632, brass:0xe79542, oxide:0x9e562d,
  cyan:0x38edff, core:0xbaffff, gold:0xffd050, mint:0x49ffb1, violet:0xba75ff,
  red:0xff392a, coal:0x202936
}
export const sides=[-1,1]
export const tint=(c,t)=>(
  (clamp(((c>>16)&255)*t,0,255)<<16)|
  (clamp(((c>>8)&255)*t,0,255)<<8)|
  clamp((c&255)*t,0,255)
)
const colors=new Map()
function rgb(c) {
  if(!colors.has(c)) colors.set(c,[(c>>16)/255,((c>>8)&255)/255,(c&255)/255])
  return colors.get(c)
}
const tmp=new T.Vector3(),rot=new T.Quaternion(),sc=new T.Vector3(),eu=new T.Euler()
const up=new T.Vector3(0,1,0),m4=new T.Matrix4(),mat3=new T.Matrix3()
const pos=new T.Vector3(),norm=new T.Vector3()
const primitives=new Map()
function primitive(key,make){
  if(!primitives.has(key)){
    const g=make()
    primitives.set(key,g.index?g.toNonIndexed():g)
  }
  return primitives.get(key)
}

// A kit bakes one draw-ready mesh from layered hard-surface parts. Positions and
// normals are transformed once, with per-vertex paint and emissivity.
export class Kit {
  constructor(){
    this.p=[]
    this.n=[]
    this.c=[]
    this.e=[]
    this.base=new T.Matrix4()
  }
  at(x,y,z,yaw,fn,rx=0,rz=0,scale=1){
    const old=this.base
    const m=new T.Matrix4().compose(tmp.set(x,y,z),rot.setFromEuler(eu.set(rx,yaw,rz,'YXZ')),sc.setScalar(scale))
    this.base=new T.Matrix4().multiplyMatrices(old,m)
    fn(this)
    this.base=old
    return this
  }
  repeat(count,r,y,fn,offset=0) {
    for(let j=0;j<count;j++){
      const a=offset+j*TAU/count
      this.at(Math.sin(a)*r,y,Math.cos(a)*r,a,()=>fn(this,j,a))
    }
    return this
  }
  put(g,x,y,z,w,h,d,c,emit=0,quaternion=null){
    m4.compose(tmp.set(x,y,z),quaternion || rot.identity(),sc.set(w,h,d))
    m4.premultiply(this.base)
    mat3.getNormalMatrix(m4)
    const {position,normal}=g.attributes
    const col=rgb(c)
    for(let j=0;j<position.count;j++){
      pos.fromBufferAttribute(position,j).applyMatrix4(m4)
      norm.fromBufferAttribute(normal,j).applyNormalMatrix(mat3)
      this.p.push(pos.x,pos.y,pos.z)
      this.n.push(norm.x,norm.y,norm.z)
      this.c.push(...col)
      this.e.push(emit)
    }
    return this
  }
  tri(a,b,c,color,emit=0) {
    const v0=tmp.fromArray(a).applyMatrix4(this.base)
    const v1=pos.fromArray(b).applyMatrix4(this.base)
    const v2=norm.fromArray(c).applyMatrix4(this.base)
    this.p.push(v0.x,v0.y,v0.z,v1.x,v1.y,v1.z,v2.x,v2.y,v2.z)
    const n=v1.sub(v0).cross(v2.sub(v0)).normalize()
    const col=rgb(color)
    for(let i=0;i<3;i++){
      this.n.push(n.x,n.y,n.z)
      this.c.push(...col)
      this.e.push(emit)
    }
    return this
  }
  quad(a,b,c,d,color,emit=0){
    this.tri(a,b,c,color,emit)
    this.tri(a,c,d,color,emit)
    return this
  }
  loft(layers,color,emit=0,caps=true) {
    const n=layers[0].length
    for(let k=1;k<layers.length;k++){
      const a=layers[k-1],b=layers[k]
      for(let j=0;j<n;j++){
        const m=(j+1)%n
        this.quad(a[j],a[m],b[m],b[j],color,emit)
      }
    }
    if(caps){
      const a=layers[0],b=layers.at(-1)
      for(let j=1;j<n-1;j++){
        this.tri(b[0],b[j],b[j+1],color,emit)
        this.tri(a[0],a[j+1],a[j],color,emit)
      }
    }
    return this
  }
  box(x,y,z,w,h,d,c,bevel=0,e=0){
    if(!bevel) return this.put(primitive('cube',()=>new T.BoxGeometry()),x,y,z,w,h,d,c,e)
    const l=Math.min(bevel,w*.38,d*.38)
    const b=Math.min(l*.52,h*.32)
    const layer=(dy,cut)=>{
      const W=w/2-cut,H=d/2-cut,k=l-cut*.52
      return [[W-k,H],[W,H-k],[W,k-H],[W-k,-H],[k-W,-H],[-W,k-H],[-W,H-k],[k-W,H]].map(([px,pz])=>[x+px,y+dy,z+pz])
    }
    return this.loft([layer(-h*.5,0),layer(h*.5-b,0),layer(h*.5,b)],c,e)
  }
  cyl(x,y,z,r,h,c,n=16,rt=r,e=0,a=0){
    // Three's standard cylinder is used for round parts. A flat-sided loft
    // preserves clean facets on tapered armor and octagonal footings.
    if(rt===r&&n>9&&!a) return this.put(primitive('c'+n,()=>new T.CylinderGeometry(1,1,1,n)),x,y,z,r,h,r,c,e)
    const layer=(dy,radius)=>Array.from({length:n},(_,i)=>{
      const t=a+i*TAU/n
      return [x+Math.sin(t)*radius,y+dy,z+Math.cos(t)*radius]
    })
    return this.loft([layer(-h*.5,r),layer(h*.5,rt)],c,e)
  }
  band(x,y,z,inner,outer,h,c,emit=0,n=32,from=0,span=TAU) {
    const point=(r,t,dy)=>[x+Math.sin(t)*r,y+dy,z+Math.cos(t)*r]
    for(let i=0;i<n;i++){
      const a=from+span*i/n,b=from+span*(i+1)/n
      const A=point(inner,a,h*.5),B=point(outer,a,h*.5),C=point(outer,b,h*.5),D=point(inner,b,h*.5)
      const E=point(inner,a,-h*.5),F=point(outer,a,-h*.5),G=point(outer,b,-h*.5),H=point(inner,b,-h*.5)
      this.quad(A,B,C,D,c,emit)
      this.quad(F,G,C,B,c,emit)
      this.quad(H,E,A,D,c,emit)
      this.quad(E,H,G,F,c,emit)
      if(span<TAU&&i===0)this.quad(E,F,B,A,c,emit)
      if(span<TAU&&i===n-1)this.quad(G,H,D,C,c,emit)
    }
    return this
  }
  torus(x,y,z,r,tube,c,e=0,n=32){
    const k=Math.round(tube/r*128)
    return this.put(primitive('t'+n+'x'+k,()=>new T.TorusGeometry(1,Math.max(1,k)/128,6,n).rotateX(Math.PI/2)),x,y,z,r,r,r,c,e)
  }
  sphere(x,y,z,rx,ry,rz,c,e=0,n=12){
    return this.put(primitive('s'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.67))),x,y,z,rx,ry,rz,c,e)
  }
  pebble(x,y,z,w,h,d,c,detail=0,e=-1){
    return this.put(primitive('p'+detail,()=>new T.DodecahedronGeometry(1,detail)),x,y,z,w,h,d,c,e)
  }
  bar(a,b,r,c,n=8,e=0){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const h=Math.hypot(dx,dy,dz)
    if(h<.0001) return this
    const q=rot.setFromUnitVectors(up,norm.set(dx,dy,dz).normalize())
    return this.put(primitive('c'+n,()=>new T.CylinderGeometry(1,1,1,n)),a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,r,h,r,c,e,q)
  }
  beam(a,b,w,d,c,e=0) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz)
    if(h<.0001) return this
    return this.put(primitive('cube',()=>new T.BoxGeometry()),a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,w,h,d,c,e,rot.setFromUnitVectors(up,norm.set(dx,dy,dz).normalize()))
  }
  pipe(points,r,c,e=0){
    for(let i=1;i<points.length;i++) {
      this.bar(points[i-1],points[i],r,c,8,e)
      if(i<points.length-1)this.sphere(...points[i],r,r,r,c,e,7)
    }
    return this
  }
  make() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geo.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    geo.setAttribute('paint',new T.Float32BufferAttribute(this.c,3))
    geo.setAttribute('glow',new T.Float32BufferAttribute(this.e,1))
    geo.computeBoundingSphere()
    return geo
  }
}
// At strategic zoom the edge bevels are smaller than a pixel. Reuse each
// actual blueprint and paint scheme with simpler primitives at that scale.
class OverviewKit extends Kit {
  box(x,y,z,w,h,d,c,bevel,e){return super.box(x,y,z,w,h,d,c,0,e)}
  cyl(x,y,z,r,h,c,n=16,rt=r,e=0,a=0){
    const sides=r>.22?8:r>.09?6:4
    return super.cyl(x,y,z,r,h,c,Math.min(n,sides),rt,e,a)
  }
  bar(a,b,r,c,n,e){return super.beam(a,b,r*1.8,r*1.8,c,e)}
  sphere(x,y,z,rx,ry,rz,c,e){
    return this.put(primitive('oct',()=>new T.OctahedronGeometry()),x,y,z,rx,ry,rz,c,e)
  }
  torus(x,y,z,r,tube,c,e){return this.band(x,y,z,r-tube,r+tube,tube*1.6,c,e,10)}
  band(x,y,z,inner,outer,h,c,emit=0,n=32,from=0,span=TAU){
    return super.band(x,y,z,inner,outer,h,c,emit,Math.min(n,Math.ceil(span*1.86)),from,span)
  }
}
export function meshKit(fn,distant=false){
  const g=distant?new OverviewKit():new Kit()
  fn(g)
  return g.make()
}

export function feet(g,top=P.steel) {
  g.box(0,.064,0,.92,.16,.9,P.void,.13)
  g.box(0,.157,0,.82,.09,.82,top,.115)
  g.repeat(4,.39,.11,k=>{
    k.box(0,.012,0,.46,.114,.14,P.dark,.024)
    k.box(0,.04,.07,.24,.035,.012,P.cyan,0,1.7)
    for(const x of sides)k.box(.294*x,-.015,-.044,.065,.16,.14,P.steel,.012)
  })
}

export function radiator(g,x,y,z,w,d,n,c=P.iron){
  g.box(x,y,z,w,.03,d,P.void,.012)
  for(let i=0;i<n;i++)
    g.box(x,y+.018,z+d*((i+.5)/n-.5),w*.85,.018,.45*d/n,c)
}
export function vent(g,x,y,z,r) {
  g.cyl(x,y,z,r,.04,P.steel,16)
  g.cyl(x,y+.022,z,r*.85,.02,P.void,16)
  g.cyl(x,y+.044,z,r*.18,.025,P.rim,8)
  g.at(x,y+.037,z,0,()=>g.repeat(8,r*.49,0,()=>g.at(0,0,0,.43,()=>g.box(0,0,0,r*.24,.014,r*.55,P.iron))))
}
export function stripes(g,x,y,z,w,d,count=5) {
  g.box(x,y,z,w,.012,d,P.black)
  for(let i=0;i<count;i++){
    g.at(x+w*((i+.5)/count-.5),y+.008,z,-.44,()=>g.box(0,0,0,w*.48/count,.012,d,P.amber))
  }
}
export function antenna(g,x,y,z,h,red=true){
  g.cyl(x,y+h*.16,z,.034,h*.32,P.iron,8,.026)
  g.cyl(x,y+h*.6,z,.012,h*.8,P.rim,6)
  g.cyl(x,y+h*.76,z,.019,h*.2,P.dark,6)
  g.sphere(x,y+h,z,.023,.026,.023,red?P.red:P.cyan,2.5,6)
}
