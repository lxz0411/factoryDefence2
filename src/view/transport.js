import * as T from 'three'
import {X,Z,HOME,CORE,TYPES,STOCK,ORES,SIZE,TOTAL} from '../game/data.js'
import {processor,edge,ends} from '../game/pipes.js'
import {objective} from '../game/sim.js'
import {meshKit,PI,P,sides} from './kit.js'
import {groundVS,solidVS,solidFS} from './shaders.js'

// Composite the entire surface as one translucent layer. This avoids opacity
// accumulating at every overlapping polygon of the reactor or a dense swarm.
// The exposed rock below uses the same world-space grid and exploration mask.
const cutawayFS=`
  varying vec3 vPos;
  uniform sampler2D uGeo,uField;
  void main(){
    vec2 p=vPos.xz;
    float explored=texture2D(uField,p/${SIZE}.0+.5).r;
    float alpha=smoothstep(.06,.85,explored);
    vec4 rock=texture2D(uGeo,p*.141);
    vec4 seam=texture2D(uGeo,p*.037+rock.gb*.008);
    float strata=.54*rock.r+.34*seam.r+.12*seam.a;
    vec3 stone=mix(vec3(.009,.023,.049),vec3(.054,.119,.157),strata);
    vec2 f=abs(fract(p)-.5)/max(fwidth(p),vec2(.0001));
    float grid=1.-smoothstep(.0,1.22,min(f.x,f.y));
    float studs=1.-smoothstep(1.,2.8,length(f));
    stone+=vec3(.18,.499,.61)*(grid*.48+studs*.64);
    gl_FragColor=vec4(stone,alpha*.48);
  }
`
const depth=-.169

function conduit(g){
  // Outside sleeve, inset raceway, two clamp collars and side capillaries.
  g.box(0,-.135,0,.442,.085,1,0x07121b,.02)
  g.bar([0,0,-.5],[0,0,.5],.163,P.black,12)
  g.bar([0,0,-.326],[0,0,.326],.167,P.steel,12)
  g.box(0,.147,0,.182,.046,.598,P.void,.013)
  g.box(0,.171,0,.131,.015,.596,0x1d536c)
  for(const s of sides){
    g.bar([s*.176,.011,-.5],[s*.176,.011,.5],.029,P.brass,6)
    g.bar([0,0,s*.236],[0,0,s*.327],.201,P.iron,12)
    g.bar([0,0,s*.242],[0,0,s*.268],.209,P.rim,12)
    g.bar([0,0,s*.303],[0,0,s*.328],.204,P.black,12)
    g.box(s*.118,.122,0,.031,.042,.459,P.cyan,.005,.62)
  }
}
function coupling(g){
  g.cyl(0,-.042,0,.252,.271,P.dark,8,.245)
  g.cyl(0,.136,0,.224,.089,P.steel,8,.191)
  g.cyl(0,.188,0,.15,.027,P.void,12)
  g.cyl(0,.203,0,.095,.024,P.cyan,12,.095,.66)
}
function port(g){
  g.cyl(0,-.072,0,.412,.222,P.void,12,.388)
  g.cyl(0,.063,0,.374,.133,P.steel,12,.371)
  g.band(0,.132,0,.255,.341,.062,P.dark,0,16)
  g.cyl(0,.139,0,.249,.084,P.black,12)
  g.cyl(0,.182,0,.167,.043,P.iron,8,.158)
  g.repeat(8,.316,.166,k=>{
    k.box(0,0,0,.106,.059,.085,P.rim,.011)
    k.cyl(0,.031,0,.021,.015,P.dark,6)
  })
}
function socket(g){
  g.band(0,.211,0,.181,.237,.032,0xffffff,1.14,20)
  g.cyl(0,.217,0,.088,.024,0xffffff,8,.078,1.31)
}
function arrow(g){
  for(const s of sides)g.beam([.096*s,.2,-.065],[0,.202,.056],.042,.038,0xffffff,1.8)
}
function cargo(g){
  g.box(0,0,0,.119,.113,.261,0xffffff,.022,1.91)
  for(const s of sides)g.box(0,0,s*.073,.144,.13,.034,0xffffff,.015,.31)
}
function preview(g){
  g.bar([0,.14,-.491],[0,.14,.491],.095,0xffffff,10,.55)
  for(const s of sides)g.bar([s*.123,.129,-.47],[s*.123,.129,.47],.011,0xffffff,5,1.84)
}
function marker(g){
  for(const x of sides)for(const z of sides){
    const a=[x*.456,.251,z*.456]
    g.beam(a,[x*.259,.251,z*.456],.031,.033,0xffffff,1.61)
    g.beam(a,[x*.456,.251,z*.259],.031,.033,0xffffff,1.61)
  }
}
const tint=new T.Color()
const paint=hex=>tint.setHex(typeof hex==='string'?parseInt(hex.slice(1),16):hex,T.LinearSRGBColorSpace)
const orient=(a,b)=>Math.atan2(X(b)-X(a),Z(b)-Z(a))
const mid=(a,b)=>[(X(a)+X(b))*.5,depth,(Z(a)+Z(b))*.5,orient(a,b)]

// All parts are real meshes in the original Three.js coordinate system. An
// independent depth pass lets buried pipes pass behind each other and remain
// readable through the entire surface without moving or flattening the camera.
export class Subsurface {
  constructor(w,Batch){
    this.rock=new T.Scene()
    this.rock.add(new T.Mesh(w.ground.geometry,new T.ShaderMaterial({
      uniforms:w.u,vertexShader:groundVS,fragmentShader:cutawayFS,
      transparent:true,depthTest:false,depthWrite:false
    })))
    this.scene=new T.Scene()
    const metal=new T.ShaderMaterial({
      uniforms:{...w.u,thumb:{value:1},shadowOn:{value:0}},
      vertexShader:solidVS,fragmentShader:solidFS
    })
    const batch=(fn,n,tinted=false)=>new Batch(this.scene,meshKit(fn),metal,n,false,tinted)
    this.segment=batch(conduit,2*TOTAL)
    this.joint=batch(coupling,TOTAL)
    this.port=batch(port,TOTAL)
    this.led=batch(socket,TOTAL,true)
    this.flow=batch(arrow,2*TOTAL,true)
    this.load=batch(cargo,1024,true)
    this.ghost=batch(preview,SIZE*2,true)
    this.cursor=batch(marker,TOTAL,true)
    this.fixed=[this.segment,this.joint,this.port,this.led]
    this.moving=[this.flow,this.load,this.ghost,this.cursor]
  }
  refresh(g){
    this.game=g
    this.revision=g.revision
    this.links=new Map()
    for(const b of this.fixed)b.begin()
    const portAt=(i,color,scale=1)=>{
      this.port.add(X(i),depth,Z(i),0,scale)
      this.led.add(X(i),depth,Z(i),0,scale,0,0,paint(color))
    }
    for(const e of g.pipes){
      const [a,b]=ends(e)
      if(g.seen[a]&&g.seen[b])this.segment.add(...mid(a,b))
    }
    for(const [i] of g.junctions){
      if(!g.seen[i]||CORE.includes(i))continue
      const b=g.buildings.get(i)
      if(!b||TYPES[b.type].group!==0)this.joint.add(X(i),depth,Z(i))
    }
    for(const i of CORE){
      if(i===HOME||g.junctions.has(i))portAt(i,0x64eeff,i===HOME?1.32:.97)
    }
    for(const b of g.plants){
      const color=b.type==='mine'?ORES[g.terrain[b.i]].color:TYPES[b.type].color
      portAt(b.i,b.off?P.iron:color)
      if(b.off)continue
      for(const path of b.routes){
        for(let k=1;k<path.length;k++){
          const a=path[k-1],z=path[k]
          if(!g.seen[a]||!g.seen[z])continue
          const id=edge(a,z)
          const other=this.links.get(id)
          if(!other)this.links.set(id,{a,z,k,key:b.output})
          else if(other.a!==a)other.duplex=true
        }
      }
    }
    this.goal=objective(g)
    for(const b of this.fixed)b.end()
  }
  animate(w,g,ui){
    const {preview:p,anchor,hover,erasing}=ui
    for(const b of this.moving)b.begin()
    const t=w.reduced?0:w.t
    for(const {a,z,k,key,duplex} of this.links.values()){
      const [x,y,zz,yaw]=mid(a,z)
      const u=w.reduced?0:((t*1.51)%1-.5)*.216
      const color=paint(STOCK[key].color)
      const d=.93+.071*Math.cos(t*4.45-k)
      if(duplex){
        this.flow.add(x-.113*Math.sin(yaw),y,zz-.113*Math.cos(yaw),yaw,.94,0,0,color)
        this.flow.add(x+.113*Math.sin(yaw),y,zz+.113*Math.cos(yaw),yaw+PI,.94,0,0,color)
      }else this.flow.add(x+u*Math.sin(yaw),y,zz+u*Math.cos(yaw),yaw,d,0,0,color)
    }
    for(const p of g.packets){
      const k=Math.floor(p.d),a=p.path[k],b=p.path[k+1],f=p.d-k
      if(!g.seen[a]||!g.seen[b])continue
      this.load.add(X(a)+(X(b)-X(a))*f,depth+.276,Z(a)+(Z(b)-Z(a))*f,orient(a,b),1,0,0,paint(STOCK[p.key].color))
    }
    const accent=paint(p?.error||erasing?0xff4c2c:0x42ffc9)
    if(p?.path){
      for(let k=1;k<p.path.length;k++){
        const a=p.path[k-1],b=p.path[k]
        if(!g.seen[a]||!g.seen[b])continue
        const [x,y,z,yaw]=mid(a,b)
        this.ghost.add(x,y+.156,z,yaw,1,0,0,accent)
      }
    }
    const mark=(i,col,scale=1)=>{
      if(i==null||!g.seen[i])return
      this.cursor.add(X(i),depth,Z(i),0,scale,0,0,paint(col))
    }
    const source=g.buildings.get(anchor)
    const highlight=i=>mark(i,0x3dffb7,(i===HOME?3.07:1.1)+Math.sin(t*4)*.056)
    if(!erasing){
      if(source?.type==='mine'){
        for(const b of g.plants)if(!b.off&&b.type===processor[source.output])highlight(b.i)
      }else if(TYPES[source?.type]?.input)highlight(HOME)
      else if(anchor==null&&this.goal.tool==='pipe'){
        highlight(this.goal.from);highlight(this.goal.to)
      }
    }
    mark(anchor,0xffb242)
    if(anchor!==hover)mark(hover,p?.error||erasing?0xff5639:0x7ffbff)
    for(const b of this.moving)b.end()
  }
  render(w,g,ui){
    if(this.revision!==g.revision||this.game!==g)this.refresh(g)
    this.animate(w,g,ui)
    const r=w.renderer,prev=r.autoClear
    r.autoClear=false
    r.render(this.rock,w.camera)
    r.clearDepth()
    r.render(this.scene,w.camera)
    r.autoClear=prev
  }
}
