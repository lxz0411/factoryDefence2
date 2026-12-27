import * as T from 'three'
import {X,Z,HOME,CORE,TYPES,STOCK,ORES,GRID as SIZE,MAX_TILES as TOTAL} from '../game/data.js'
import {processor,ends} from '../game/pipes.js'
import {objective} from '../game/sim.js'
import {pipeRuns,flowMarkers} from './flow.js'
import {meshKit,P,sides} from './kit.js'
import {solidVS,solidFS} from './shaders.js'

// Tile units. The pipe crown and picking grid are below the entire upper
// slab. View and projection stay identical to the surface camera.
const depth=-1.075
export const PIPE_PLANE=depth+.216
const deckVS=`
  varying vec3 vPos;
  varying vec2 screen;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vPos=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
    screen=gl_Position.xy*.5+.5;
  }
`
const bedrockFS=`
  varying vec3 vPos;
  varying vec2 screen;
  uniform sampler2D uGeo,uField,upper;
  uniform vec3 eye;
  void main(){
    vec2 p=vPos.xz;
    vec4 a=texture2D(uGeo,p*.223);
    vec4 b=texture2D(uGeo,p*.051+a.gb*.014);
    vec2 gridPlane=p+(${PIPE_PLANE.toFixed(4)}-vPos.y)*eye.xz/eye.y;
    vec2 f=abs(fract(gridPlane)-.5)/max(fwidth(gridPlane),vec2(.0001));
    float grid=1.-smoothstep(.02,1.06,min(f.x,f.y));
    float studs=1.-smoothstep(.9,2.28,length(f));
    float ore=.53*a.r+.37*b.r+.10*a.a;
    vec3 stone=mix(vec3(.003,.011,.024),vec3(.054,.125,.165),ore);
    stone+=vec3(.14,.47,.54)*(grid*.44+studs*.55);
    vec3 above=texture2D(upper,screen).rgb;
    float mask=texture2D(uField,gridPlane/${SIZE}.0+.5).r;
    gl_FragColor=vec4(mix(above,mix(stone,above,.18),smoothstep(.0,.72,mask)),1.);
  }
`
// Project the actual rendered surface back onto Y=0 as one sheet of glass.
// It passes in front of pipes, beneath upper sockets and never compounds
// opacity when several surface machines overlap in a low view.
const surfaceFS=`
  varying vec3 vPos;
  varying vec2 screen;
  uniform sampler2D uField,upper;
  void main(){
    vec2 p=vPos.xz;
    vec3 c=texture2D(upper,screen).rgb;
    float mask=texture2D(uField,p/${SIZE}.0+.5).r;
    vec2 dist=abs(fract(p)-.5)/max(fwidth(p),vec2(.0001));
    float crosshair=1.-smoothstep(1.,2.1,length(dist));
    float line=1.-smoothstep(.0,.87,min(dist.x,dist.y));
    float luma=dot(c,vec3(.24,.61,.15));
    vec3 glass=mix(c,vec3(luma)*vec3(.49,1.1,1.43),.54);
    glass+=vec3(.19,.54,.67)*(crosshair+.13*line);
    gl_FragColor=vec4(mix(c,glass,smoothstep(.05,.78,mask)),.31+.13*smoothstep(.18,.84,luma));
  }
`
function bed(g){
  // A small footing and its contact shadow keep the excavated floor open.
  g.cyl(0,-.252,0,.391,.044,0x06111a,8,.4)
  g.cyl(0,-.213,0,.318,.053,0x152934,8,.354)
}
function shaft(g){
  // Exposed riser with a separate collar set flush into the ground.
  g.cyl(0,-.521,0,.124,.721,P.iron,12)
  for(let j=0;j<4;j++)g.cyl(0,-.201-j*.177,0,.158,.045,P.black,12)
  for(const s of sides)g.bar([s*.094,-.875,.082],[s*.094,-.092,.082],.024,0xffffff,6,1.16)
  g.band(0,-.075,0,.149,.23,.104,P.steel,0,16)
  g.band(0,-.008,0,.172,.24,.027,0xffffff,1.06,16)
  g.band(0,.008,0,.242,.317,.032,P.black,0,16)
  g.band(0,.026,0,.279,.307,.017,0xffffff,.76,16)
}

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
export function pipeArt(g){
  g.at(0,0,0,1.19,()=>{
    conduit(g)
    g.at(0,.019,.484,0,()=>coupling(g))
    g.at(0,.019,-.484,0,()=>coupling(g))
    for(const s of sides)g.box(0,.197,.126*s,.126,.032,.08,P.cyan,.006,1.35)
  },-.34)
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
function transfer(g){
  g.band(0,0,0,.129,.184,.041,0xffffff,1.28,12)
}
function plumb(g){
  for(const x of sides)for(const z of sides){
    for(let j=0;j<4;j++){
      const y=-.097-j*.2
      g.box(x*.437,y,z*.437,.018,.091,.018,0xffffff,0,.76)
    }
    g.box(x*.437,.012,z*.437,.05,.026,.05,0xffffff,0,.72)
  }
}
function arrow(g){
  for(const s of sides)g.beam([.112*s,0,-.074],[0,0,.064],.051,.041,0xffffff,2.12)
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
    this.surface=new T.WebGLRenderTarget(1,1)
    this.scene=new T.Scene()
    const uniforms={...w.u,upper:{value:this.surface.texture}}
    const floor=new T.Mesh(w.ground.geometry,new T.ShaderMaterial({
      uniforms,vertexShader:deckVS,fragmentShader:bedrockFS
    }))
    floor.position.y=depth-.295
    const glass=new T.Mesh(w.ground.geometry,new T.ShaderMaterial({
      uniforms,vertexShader:deckVS,fragmentShader:surfaceFS,
      transparent:true,depthWrite:false
    }))
    this.scene.add(floor,glass)
    const metal=new T.ShaderMaterial({
      uniforms:{...w.u,thumb:{value:1},shadowOn:{value:0}},
      vertexShader:solidVS,fragmentShader:solidFS
    })
    const batch=(fn,n,tinted=false)=>new Batch(this.scene,meshKit(fn),metal,n,false,tinted)
    this.bed=batch(bed,TOTAL)
    this.shaft=batch(shaft,TOTAL,true)
    this.segment=batch(conduit,2*TOTAL)
    this.joint=batch(coupling,TOTAL)
    this.port=batch(port,TOTAL)
    this.led=batch(socket,TOTAL,true)
    this.flow=batch(arrow,8*TOTAL,true)
    this.transfer=batch(transfer,TOTAL,true)
    this.plumb=batch(plumb,2,true)
    this.load=batch(cargo,1024,true)
    this.ghost=batch(preview,SIZE*2,true)
    this.cursor=batch(marker,TOTAL,true)
    this.fixed=[this.bed,this.shaft,this.segment,this.joint,this.port,this.led]
    this.moving=[this.transfer,this.plumb,this.flow,this.load,this.ghost,this.cursor]
  }
  refresh(g){
    this.game=g
    this.revision=g.revision
    this.streams=pipeRuns(g)
    for(const b of this.fixed)b.begin()
    const cells=new Set()
    const portAt=(i,color,scale=1)=>{
      cells.add(i)
      this.shaft.add(X(i),0,Z(i),0,1,0,0,paint(color))
      this.port.add(X(i),depth,Z(i),0,scale)
      this.led.add(X(i),depth,Z(i),0,scale,0,0,paint(color))
    }
    for(const e of g.pipes){
      const [a,b]=ends(e)
      if(g.seen[a]&&g.seen[b]){this.segment.add(...mid(a,b));cells.add(a);cells.add(b)}
    }
    for(const [i] of g.junctions){
      if(!g.seen[i]||CORE.includes(i))continue
      const b=g.buildings.get(i)
      if(!b||TYPES[b.type].group!==0)this.joint.add(X(i),depth,Z(i))
    }
    for(const i of CORE){
      if(i!==HOME&&g.junctions.has(i))portAt(i,0x64eeff,.97)
    }
    for(const b of g.plants){
      if(!g.seen[b.i])continue
      const color=b.type==='mine'?ORES[g.terrain[b.i]].color:TYPES[b.type].color
      portAt(b.i,b.hp<=0||b.off||b.upgrade?P.iron:color)
    }
    for(const i of cells)this.bed.add(X(i),depth,Z(i))
    this.goal=g.teaching?objective(g):{}
    for(const b of this.fixed)b.end()
  }
  animate(w,g,ui){
    const {preview:p,anchor,hover,erasing}=ui
    for(const b of this.moving)b.begin()
    const t=w.reduced?0:w.t
    for(const run of this.streams){
      const color=paint(STOCK[run.key].color)
      flowMarkers(run,w.reduced?null:t,(x,z,yaw,scale)=>{
        this.flow.add(x,depth+.269,z,yaw,scale,0,0,color)
      })
    }
    if(!w.reduced){
      for(const b of g.plants){
        if(!g.seen[b.i]||g.status(b)!=='running'||b.progress<.63)continue
        const y=-.144-(b.progress-.63)/.37*.685
        this.transfer.add(X(b.i),y,Z(b.i),0,1,0,0,paint(STOCK[b.output].color))
      }
    }
    for(const p of g.packets){
      const k=Math.floor(p.d),a=p.path[k],b=p.path[k+1],f=p.d-k
      if(!g.seen[a]||!g.seen[b])continue
      if(!w.reduced&&k===p.path.length-2&&f>.26){
        const y=-.815+(f-.26)*.892
        this.transfer.add(X(b),y,Z(b),0,1,0,0,paint(STOCK[p.key].color))
      }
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
      this.cursor.add(X(i),depth+.251*(1-scale),Z(i),0,scale,0,0,paint(col))
    }
    const source=g.buildings.get(anchor)
    const highlight=i=>mark(i,0x3dffb7,(i===HOME?3.07:1.1)+Math.sin(t*4)*.056)
    if(!erasing){
      if(source?.type==='mine'){
        for(const b of g.plants)if(b.hp>0&&!b.off&&b.type===processor[source.output])highlight(b.i)
      }else if(TYPES[source?.type]?.input)highlight(HOME)
      else if(anchor==null&&this.goal.tool==='pipe'){
        highlight(this.goal.from);highlight(this.goal.to)
      }
    }
    if(hover!=null&&g.seen[hover]&&!CORE.includes(hover)&&TYPES[g.buildings.get(hover)?.type]?.group!==0){
      this.plumb.add(X(hover),0,Z(hover),0,1,0,0,paint(p?.error||erasing?0xff5335:0x71eaff))
    }
    mark(anchor,0xffb242)
    if(anchor!==hover)mark(hover,p?.error||erasing?0xff5639:0x7ffbff)
    for(const b of this.moving)b.end()
  }
  prepare(w,g,ui){
    if(this.revision!==g.revision||this.game!==g)this.refresh(g)
    this.animate(w,g,ui)
    const r=w.renderer
    this.surface.setSize(w.canvas.width,w.canvas.height)
    r.setRenderTarget(this.surface)
    r.render(w.scene,w.camera)
    r.setRenderTarget(null)
    return this.scene
  }
}
