import * as T from 'three'
import {paintInvasion} from './invasion.js'
import {PASS} from '../game/academy.js'
import {PI,TAU} from './kit.js'
import {has,towerSteps} from '../game/skills.js'
import {X,Z,HOME,random,clamp,ORES,TYPES,BUGS,isBoss,isElite,rangeOf,WEAPONS} from '../game/data.js'

const vs=`
  attribute vec4 tint;
  attribute float mode;
  varying vec4 vColor;
  varying float vMode;
  varying vec2 vUv;
  void main(){
    vMode=mode;
    vColor=tint;
    vUv=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`
const fs=`
  varying vec4 vColor;
  varying float vMode;
  varying vec2 vUv;
  uniform sampler2D tex;
  void main(){
    float a=vColor.a;
    // Mode 3 carries the flame phase in its fractional part. The tapered
    // silhouette and yellow core use a single camera-facing quad per flame.
    if(vMode>=3.0){
      float phase=fract(vMode)*6.283185;
      float h=vUv.y;
      float wobble=.20*sin(phase+7.*h)+.12*sin(phase*2.-12.*h);
      float x=abs(vUv.x*2.-1.-wobble*h);
      float width=(1.-h)*(.32+.64*smoothstep(0.,.27,h));
      float d=x/max(width,.001);
      float body=(1.-smoothstep(.58,1.,d))*smoothstep(0.,.16,h)*(1.-smoothstep(.78,1.,h));
      float heat=(1.-smoothstep(.02,.58,d))*(1.-smoothstep(.19,.7,h));
      vec3 flame=mix(vColor.rgb,vec3(1.,.86,.28),heat);
      gl_FragColor=vec4(flame,body*a);
      return;
    }
    if(vMode>.5){
      vec2 r=2.*(vUv-.5);
      float d=length(r);
      if(d>1.)discard;
      if(vMode>1.5){
        vec4 n=texture2D(tex,vUv*.49);
        a*=pow(1.-d*d,2.)*(n.r*1.1+n.g*.27);
      }else{
        a*=pow(1.-d,2.72);
      }
    }
    gl_FragColor=vec4(vColor.rgb,a);
  }
`
const colorCache=new Map()
function rgb(c) {
  if(!colorCache.has(c))colorCache.set(c,[(c>>16)/255,((c>>8)&255)/255,(c&255)/255])
  return colorCache.get(c)
}

// A streaming quad buffer avoids creating transient Three.js objects per spark or chain arc.
class Layer {
  constructor(scene,tex,additive,max,order){
    this.max=max
    this.geo=new T.BufferGeometry()
    this.mat=new T.ShaderMaterial({
      uniforms:{tex:{value:tex}},vertexShader:vs,fragmentShader:fs,
      blending:additive?T.AdditiveBlending:T.NormalBlending,
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    })
    const indices=[]
    const uv=[]
    for(let i=0;i<max;i++){
      indices.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)
      uv.push(0,0,1,0,1,1,0,1)
    }
    this.geo.setIndex(indices)
    this.geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const attr=(name,size)=>{
      const buf=new T.BufferAttribute(new Float32Array(max*4*size),size)
      this.geo.setAttribute(name,buf)
      buf.setUsage(T.DynamicDrawUsage)
      return buf.array
    }
    this.p=attr('position',3)
    this.c=attr('tint',4)
    this.m=attr('mode',1)
    this.mesh=new T.Mesh(this.geo,this.mat)
    this.mesh.renderOrder=order
    this.mesh.frustumCulled=false
    scene.add(this.mesh)
    this.n=0
  }
  reset(right,up){
    this.right=right;this.up=up
    this.n=0
  }
  quad(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,col,alpha,mode=0) {
    if(this.n>=this.max || alpha<=.002) return
    const n=this.n++
    const color=rgb(col),p=this.p,c=this.c,i=12*n
    p[i]=ax;p[i+1]=ay;p[i+2]=az
    p[i+3]=bx;p[i+4]=by;p[i+5]=bz
    p[i+6]=cx;p[i+7]=cy;p[i+8]=cz
    p[i+9]=dx;p[i+10]=dy;p[i+11]=dz
    for(let j=n*4;j<n*4+4;j++) {
      const at=j*4
      c[at]=color[0];c[at+1]=color[1];c[at+2]=color[2];c[at+3]=alpha
      this.m[j]=mode
    }
  }
  sprite(x,y,z,w,h,col,alpha,mode=1,angle=0) {
    const r=this.right,u=this.up
    const ca=Math.cos(angle),sa=Math.sin(angle)
    const a=w*(r.x*ca+u.x*sa)*.5,b=w*u.y*sa*.5,c=w*(r.z*ca+u.z*sa)*.5
    const d=h*(u.x*ca-r.x*sa)*.5,e=h*u.y*ca*.5,f=h*(u.z*ca-r.z*sa)*.5
    this.quad(x-a-d,y-b-e,z-c-f,x+a-d,y+b-e,z+c-f,x+a+d,y+b+e,z+c+f,x-a+d,y-b+e,z-c+f,col,alpha,mode)
  }
  glow(x,y,z,size,col,alpha=1){
    this.sprite(x,y,z,size,size,col,alpha)
  }
  flare(x,y,z,offset,w,h,col,alpha){
    const v=this.forward
    this.sprite(x+v.x*offset,y+v.y*offset,z+v.z*offset,w,h,col,alpha)
  }
  flat(x,y,z,sx,sz,col,alpha,mode=0){
    const a=sx*.5,b=sz*.5
    this.quad(x-a,y,z-b,x+a,y,z-b,x+a,y,z+b,x-a,y,z+b,col,alpha,mode)
  }
  line(a,b,w,col,alpha=1){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const v=this.forward
    let x=dz*v.y-dy*v.z,y=dx*v.z-dz*v.x,z=dy*v.x-dx*v.y
    const s=w*.5/(Math.sqrt(x*x+y*y+z*z)||.001)
    x*=s; y*=s; z*=s
    this.quad(a[0]-x,a[1]-y,a[2]-z,a[0]+x,a[1]+y,a[2]+z,
      b[0]+x,b[1]+y,b[2]+z,b[0]-x,b[1]-y,b[2]-z,col,alpha)
  }
  ring(x,h,z,r,w,col,alpha=1,segments=64,dashed=false,offset=0) {
    for(let i=0;i<segments;i++){
      const a=offset+TAU*i/segments,b=a+TAU*(dashed?.68:1)/segments
      const ta=Math.sin(a),sa=Math.cos(a),tb=Math.sin(b),sb=Math.cos(b)
      const m=r-w
      this.quad(x+ta*r,h,z+sa*r,x+tb*r,h,z+sb*r,x+tb*m,h,z+sb*m,x+ta*m,h,z+sa*m,col,alpha)
    }
  }
  end() {
    this.geo.setDrawRange(0,this.n*6)
    this.mesh.visible=this.n>0
    for(const name of ['position','mode','tint']){
      const a=this.geo.attributes[name]
      a.clearUpdateRanges()
      a.addUpdateRange(0,this.n*4*a.itemSize)
      a.needsUpdate=true
    }
  }
}

const tintForShot={gun:0xffad3f,mortar:0xff7629,arc:0x36d7ff,rail:0xc787ff}
const duration={gun:.14,mortar:.215,arc:.283,rail:.32}
const construction=new Set(['build','upgrade','sell','collect','discover','repair','demolish'])
const toHex=c=>parseInt(c.slice(1),16)
const wave=(x,y=0)=>(Math.sin(x+y)+1)*.5

// Anchor the current to the true damage-amplification radius. A slow, thin
// perimeter stays legible between the faster, deliberately stepped discharges.
function voltageField(light,b,x,z,t,w,crowded){
  const r=rangeOf(b),compact=w.reduced||w.scale<38||crowded,phase=b.i*2.4
  const clock=w.reduced?0:t,frame=Math.floor(clock*12)
  const width=clamp(1.42/w.scale,.022,.065)
  const arcs=compact?3:5,steps=compact?5:9
  light.ring(x,.097,z,r,width,0x33e3ba,.36,compact?36:64)
  for(let k=0;k<arcs;k++){
    const a=phase+k*TAU/arcs+clock*.33
    const brightness=.62+.37*wave(clock*9.4,k*2.43+phase)
    let last=[x+Math.sin(a)*r,.11,z+Math.cos(a)*r]
    for(let j=1;j<=steps;j++){
      const u=j/steps,angle=a+u*.59
      const jitter=Math.sin(frame*2.87+j*3.81+k*8.3+phase)*Math.sin(PI*u)
      const radius=r+jitter*.105
      const p=[x+Math.sin(angle)*radius,.108+.183*Math.abs(jitter),z+Math.cos(angle)*radius]
      if(!compact)light.line(last,p,width*3.3,0x11e7af,brightness*.32)
      light.line(last,p,width*1.18,0x8ffff1,brightness)
      last=p
    }
    light.glow(...last,.32,0x35ffd8,brightness)
  }
}

function burningEnemy(light,haze,e,s,t,w,crowded){
  const clock=w.reduced?0:t,seed=e.id*.618
  const compact=w.reduced||w.scale*s<35||crowded
  const fade=Math.min(1,e.burn.remaining*4)
  const flicker=wave(clock*16,e.id)
  light.glow(e.x,.35*s,e.z,s*(1.42+.36*flicker),0xff5514,fade*1.03)
  const count=compact?1:3
  for(let j=0;j<count;j++){
    const phase=(clock*(1.7+j*.12)+seed+j*.38)%1
    const offset=j===0?0:(j===1?-.145:.145)*s
    const x=e.x+offset*w.right.x,z=e.z+offset*w.right.z
    const h=(j===0?.79:.54)*s*(.93+.19*Math.sin(TAU*phase))
    haze.sprite(x,.34*s+h*.5,z,(j===0?.46:.31)*s,h,0xff4109,fade*.82,3+phase)
    if(compact)continue
    const f=(clock*1.64+seed+j*.33)%1
    const ember=[x+.125*s*Math.sin(phase*TAU),s*(.54+.9*f),z+.12*s*Math.cos(phase*TAU)]
    light.line(ember,[ember[0]+.016,ember[1]+.082*s,ember[2]],.025*s,0xffae28,fade*(1-f))
    light.glow(...ember,.163*s,0xff7a26,fade*(1-f)*1.4)
  }
}

export class FX{
  constructor(scene,texture) {
    this.under=new Layer(scene,texture,false,4100,1)
    this.light=new Layer(scene,texture,true,6500,3)
    this.haze=new Layer(scene,texture,false,1500,4)
    this.trail=new Layer(scene,texture,true,512,7)
    this.anim=[]
    const r=random(77)
    this.seeds=Array.from({length:258},()=>[r(),r(),r(),r()])
  }
  add(event) {
    const length={shock:.91,wreck:.77,restored:.58,build:.7,upgrade:.92,sell:.46,collect:.56,shot:duration[event.type],kill:.396,blast:.67,demolish:.78,hitCore:.51,repair:.64,discover:1.45}[event.kind]
    if(length) this.anim.push({...event,age:0,length,seed:Math.random()})
  }
  render(world,game,time,dt,ui){
    const {under,light,haze}=this
    const {right,up,eye}=world
    for(const layer of [under,light,haze,this.trail]){
      layer.forward=eye
      layer.reset(right,up)
    }
    this.baseFX(time,game,world,ui)
    if(game.teaching)this.passPerimeter(world)
    this.orders(game,world,time,ui)
    this.particles(time,world,game)
    this.effects(world,dt,ui.uiDelta??dt)
    under.end()
    light.end()
    haze.end()
    this.trail.end()
  }
  passPerimeter(w){
    // Mark the northern edge without marking any undiscovered terrain.
    const hud=this.trail
    const n=PASS.top-.5,s=PASS.bottom+.5,l=PASS.left-.5,r=PASS.right+.5
    const cyan=0x4ecbea,red=0xff5244,h=.065
    const px=clamp(1.1/w.scale,.017,.075)
    const line=(x,z,x2,z2,color,alpha,k=1)=>hud.line([x,h,z],[x2,h,z2],k*px,color,alpha)
    for(const z of [n,s]){
      const c=z===n?red:cyan
      line(l,z,r,z,c,.45)
      for(const x of [l,r]){
        line(x,z,x+(x===l?.6:-.6),z,c,.9,2)
        line(x,z,x,z+(z===n?.65:-.65),c,.9,2)
      }
    }
    for(const x of [l,r]){
      line(x,n,x,s,cyan,.32)
      for(let j=1;j<s-n;j++)line(x,j+n,x+(x<0?-1:1)*(j%4?.08:.17),j+n,cyan,.6)
    }
  }
  baseFX(t,g,w,ui={}) {
    const {under,light,haze}=this
    const pulse=wave(t*2.7)
    light.glow(0,1.8,0,3.05,0x209dff,.275+pulse*.09)
    light.glow(0,1.8,0,1.62,0x22cfff,.48)
    light.sprite(0,1.78,0,3.3,.097,0x72eeff,.86)
    light.flare(0,1.75,0,.463,2.59,2.59,0x008fff,.176+pulse*.09)
    light.flare(0,1.73,0,.463,3.27,.072,0x79eaff,.436+pulse*.114)
    light.flat(0,.024,0,6.28,6.28,0x00aeff,.63,1)
    for(const drone of w.haulers){
      const {x,y,z}=drone.position
      under.flat(x+.1,.039,z,.634,.538,0x020c19,.71,1)
      light.glow(x,y-.06,z,.453,0x6ef5ff,.744)
      light.flat(x,.053,z,.683,.683,0x40dfff,.21,1)
    }
    for(let j=0;j<4;j++){
      const a=PI*j/2
      light.glow(Math.sin(a)*1.473,.432,Math.cos(a)*1.473,.816,0x1bcfff,.45)
    }
    for(let n=0;n<15;n++){
      const f=(t*.34+n/15)%1
      const a=n*2.4+t*.88
      const x=Math.sin(a)*.495,z=Math.cos(a)*.495
      light.line([x,1.37+f*1.29,z],[x,1.42+f*1.29,z],.015,0x76eaff,Math.sin(f*PI)*.81)
    }
    for(const {i,type,phase,kind,angle} of w.sources){
      const x=X(i),z=Z(i)
      if(!w.onScreen(x,z,2)) continue
      const q=wave(t*2.9,phase)
      const ore=ORES[type]
      if(ore){
        const c=toHex(ore.color)
        light.flat(x,.041,z,3.31,3.31,c,.68+q*.17,1)
        light.glow(x,.484,z,2.14,c,.17+q*.15)
        for(let k=0;k<5;k++){
          const f=(t*(.23+k*.011)+phase+k*.27)%1
          light.glow(x+Math.sin(k*2.366)*.421,.3+f*1.07,z+Math.cos(k*2.366)*.35,.123,c,Math.sin(f*PI)*1.42)
        }
      }else if(type==='nest'){
        light.flat(x,.131,z,3.44,3.44,0xff1021,.85+q*.55,1)
        light.glow(x,.392,z,1.78,0xff1933,.736)
        light.ring(x,.168,z,.45+q*.24,.034,0xff2c2c,.8)
        for(let k=0;k<5;k++){
          const f=(k*.32+t*.417)%1
          haze.sprite(x+Math.sin(k*1.34)*.28,.28+f*1.85,z+f*.317,.39+f*1.25,.6+f*.564,0x592635,Math.sin(f*PI)*.81,2,k)
        }
      }else if(type==='cache'){
        light.glow(x,.499,z,1.27,0x82ffc3,.41+q*.45)
        light.line([x,.338,z],[x,1.546,z],.048,0x58ffbb,.67)
      }else if(type==='ruins'){
        const a=kind===4?-.304:.02,b=kind===4?-.052:.38
        const px=x+Math.cos(angle)*a+Math.sin(angle)*b,pz=z+Math.cos(angle)*b-Math.sin(angle)*a
        const h=kind===4?.638:.565
        const flicker=(q*.32+wave(18*t+phase)*.21+.43)
        light.flat(px,.039,pz,2.83,2.83,0xff5517,flicker*.61,1)
        light.glow(px,h,pz,1.18,0xff5e0c,flicker*1.25)
        light.glow(px,h+.058,pz,.473,0xffaf2e,flicker*1.27)
        if(w.reduced)continue
        for(let k=0;k<9;k++){
          const u=(t*(.274+(k%3)*.073)+phase+k*.11)%1
          const dx=u*u*.72+.059*Math.sin(k*5+u*8)
          const d=.342+u*.836
          haze.sprite(px+dx,h+u*1.46,pz-u*.237,d,d*1.19,k%3?0x252631:0x3e342b,.54*(1-u),2,phase+k+t*.191)
          const f=(t*(.56+(k%3)*.189)+phase+k*.278)%1
          const p=[px+f*(.214+Math.sin(k)*.429),h+f*.978,pz+Math.cos(k*1.8)*f*.318]
          light.glow(...p,.088,0xff8734,2.12*(1-f))
          light.line(p,[p[0]+.018,p[1]+.062,p[2]],.012,0xff9745,1-f)
        }
      }else if(type==='pool'&&!w.reduced){
        for(let k=0;k<3;k++){
          const u=(t*.269+phase+k*.37)%1
          const px=x+.286*Math.sin(k+phase),pz=z+.317*Math.cos(k*1.92)
          light.ring(px,.038,pz,.034+u*.24,.014,0x3df3c8,(1-u)*.73,14)
          haze.sprite(px+u*.31,.07+.56*u,pz,.65+u,.37+u,0x6befcf,Math.sin(PI*u)*.21,2,k)
        }
      }
    }
    for(const {p,dest} of w.flights||[]){
      const start=[p.x,p.y-.036,p.z],end=[X(dest.i),dest.hp<=0?.22:dest.type==='wall'?.48:.67,Z(dest.i)]
      light.line(start,end,.042,0x1cfd91,.82)
      light.line(start,end,.013,0xc6ffef,1.15)
      light.glow(...end,.416,0x22fe94,.74)
      light.glow(...start,.23,0x32ffe6,.93)
    }
    for(const b of g.buildings.values()){
      if(b.hp<=0){
        if(w.onScreen(X(b.i),Z(b.i),1)&&g.seen[b.i]){
          const f=(t*.43+b.i*.161)%1
          light.glow(X(b.i),.3,Z(b.i),.63,0xff3511,.39)
          if(!w.reduced)haze.sprite(X(b.i)+f*.37,.33+f*.94,Z(b.i),.31+f*.64,.7+f*.39,0x362525,Math.sin(f*PI)*.67,2,f)
        }
        continue
      }
      const x=X(b.i),z=Z(b.i)
      const field=has(b,'reach')&&!b.off&&!b.upgrade&&!ui.underground
      if(!w.onScreen(x,z,field?rangeOf(b):2))continue
      const active=!b.off&&!b.upgrade && (TYPES[b.type].group!==0||g.status(b)==='running')
      if(b.upgrade){
        const done=1-b.upgrade.remaining/b.upgrade.duration
        const u=w.reduced?.6:(t*.89)%1
        light.ring(x,.283+u*.87,z,.51,.028,0xffce6f,.89,32)
        light.flat(x,.114,z,1.123,1.123,0xffbc46,.158)
        for(const sign of [-1,1]){
          const a=sign*PI*.5+done*TAU*3
          const px=x+Math.cos(a)*.401,pz=z+Math.sin(a)*.401
          light.glow(px,.31+u*.857,pz,.462,0xffc056,.95)
        }
      }
      if(b.type==='ammo'&&active){
        for(let j=0;j<9;j++){
          const f=(t*.69+j*.219)%1
          const y=(j%2?.995:1.16)+f*1.13
          haze.sprite(x+(j%2?.21:-.21)+.44*f*f,y,z-.242+.081*Math.sin(6*f+j),.24+f*.667,.293+f*.77,0xc0c8ce,(1-f)*.53,2,j+.42*t)
        }
        light.glow(x,.494,z+.416,.86,0xff6424,.73)
      }
      if(b.type==='mine'&&active){
        const color=toHex(ORES[g.terrain[b.i]].color)
        light.glow(x,.344,z+.367,.722,color,.63)
        for(let j=0;j<3;j++){
          const f=(t*2.21+j*.37)%1
          const v=j*2.136
          light.glow(x+Math.cos(v)*f*.451,.222+Math.sin(f*PI)*.23,z+.317+Math.sin(v)*f*.44,.081,color,(1-f)*2.)
        }
      }
      if(b.type==='foundry'&&active){
        light.glow(x,.772,z+.057,.916,0xff8c1e,.751)
        for(let k=0;k<5;k++){
          const f=(t*.673+k*.327)%1
          light.glow(x+Math.sin(k*8)*.213+f*f*.187,.841+f*.713,z+Math.cos(k)*.192,.069,0xffb343,(1-f)*2)
        }
      }
      if(b.type==='power'&&active)light.glow(x,.818,z,1.79,0x2efafd,.41)
      if(b.type==='arc'&&active){
        if(field)voltageField(light,b,x,z,t,w,light.n>1200)
        if(g.stock.power>0)light.glow(x,1.08,z,1.25,0x20cbff,.44)
        for(let j=0;j<(b.charge||0);j++)light.glow(x+(j-1)*.15,1.45,z,.24,0xffba44,.95)
        if(b.laserTarget!=null){
          const enemy=g.enemies.find(e=>e.id===b.laserTarget)
          if(enemy&&g.visible(enemy)){
            const yaw=w.yaws.get(b.i)??b.yaw,size=1+towerSteps(b.level)*.0075
            const start=[x+Math.sin(yaw)*.217*size,.518+1.04*size,z+Math.cos(yaw)*.217*size]
            const end=[enemy.x,.26*BUGS[enemy.type].size,enemy.z]
            light.line(start,end,.125,0xd773ff,.67)
            light.line(start,end,.035,0xffd9ff,1)
            light.glow(...end,.62,0xf699ff,.92)
          }
        }
      }
      if(b.type==='beacon'&&active&&g.seen[b.i]){
        light.glow(x,1.235,z,1.41,0x2affb1,.43)
        if(!w.reduced){
          const f=(t*.195+b.i*.145)%1
          light.ring(x,.036,z,.479+f*rangeOf(b),.026,0x5af7ce,(1-f)*.47,72)
        }
      }
    }
    for(const e of g.enemies){
      if(e.type==='devourer'&&e.lock!=null&&g.seen[e.lock]&&!ui.underground){
        const x=X(e.lock),z=Z(e.lock),pct=1-e.pulseIn/20
        const col=e.pulseIn<3?0xff4622:0xff9a24
        light.ring(x,.089,z,2,.047,col,.92,64,true,w.reduced?0:t*.36)
        light.ring(x,.095,z,.35+pct*1.65,.029,col,.8,64)
        under.flat(x,.081,z,4,4,col,.075+.19*pct,2)
        for(let j=0;j<4;j++){
          const a=j*PI*.5
          light.line([x+Math.sin(a)*2.149,.083,z+Math.cos(a)*2.149],[x+Math.sin(a)*1.78,.083,z+Math.cos(a)*1.78],.063,col,.95)
        }
      }
      if(!g.visible(e)||!w.onScreen(e.x,e.z,1))continue
      const s=BUGS[e.type].size
      under.flat(e.x,.046,e.z,.98*s,.847*s,0x010716,.94,1)
      if(e.slow>0)light.glow(e.x,.15,e.z,s,0x29cdff,.62)
      if(e.burn)burningEnemy(light,haze,e,s,t,w,g.enemies.length>150)
      if(e.type==='queen')light.glow(e.x,.367,e.z,2.208,0xff1535,.41)
      if(e.type==='worm'||e.type==='devourer'){
        const f=(t*1.4+e.id*.41)%1
        haze.sprite(e.x-Math.sin(e.yaw)*s*.28,.178,e.z-Math.cos(e.yaw)*s*.28,s*1.04,.59*s,0xffb561,.42,2,f)
        if(e.type==='worm'&&e.pulseIn<=1.6)light.ring(e.x,.064,e.z,1.5,.052,0xffae3d,.83,36,true,t*.53)
      }
      if(isBoss(e.type)){
        const beat=w.reduced?.5:wave(t*3.7)
        light.ring(e.x,.061,e.z,1.62,.04,0xff3622,.68,64)
        light.ring(e.x,.062,e.z,1.7,.064,0xff8b36,.74,48,true,w.reduced?0:t*.37)
        light.glow(e.x,.28,e.z,4.2,0xff2709,.56)
        light.glow(e.x-.28*Math.sin(e.yaw),1.95,e.z-.28*Math.cos(e.yaw),1.46+beat*.42,0xff831f,.87)
      }
    }
    for(const p of g.shells){
      const f=clamp(1-p.remaining/p.duration,0,1)
      if(p.delayed){
        light.ring(p.tx,.064,p.tz,p.r*(1-f),.035,0xff9645,.8,24)
        continue
      }
      const at=u=>[p.x+(p.tx-p.x)*u,.933*(1-u)+1.42*Math.sin(u*PI)+.192,p.z+(p.tz-p.z)*u]
      const a=at(f)
      light.line(at(Math.max(0,f-.183)),a,.064,0xff9634,.865)
      light.glow(...a,.794,0xff9e39,1.55)
      if(p.burnDps){
        light.line(at(Math.max(0,f-.26)),a,.124,0xff4812,.8)
        haze.sprite(...a,.24,.43,0xff4608,.96,3+(w.reduced?0:f*4%1))
      }
    }
  }
  orders(g,w,t,ui){
    const {under,light}=this
    const {tool,hover,selected,preview,showPaths}=ui
    if(showPaths&&!g.ended&&!ui.logistics)paintInvasion(this,w,g,t,preview)
    const picked=hover!==null && hover!==undefined && g.seen[hover] && !g.ended
    const check=(i,col,h,r=.49)=>{
      const x=X(i),z=Z(i)
      for(const dx of [-1,1])for(const dz of [-1,1]){
        const a=[x+dx*r,h,z+dz*r]
        light.line(a,[x+dx*r*.47,h,z+dz*r],.041,col)
        light.line(a,[x+dx*r,h,z+dz*r*.47],.041,col)
      }
    }
    if(ui.guideTile!=null&&selected===null){
      const i=ui.guideTile,x=X(i),z=Z(i)
      const mining=g.terrain[i]==='titanium'
      const col=mining?0xffc139:0x54fbe8
      check(i,col,.147,(mining?.675:.509)+wave(t*3)*.081)
      light.ring(x,.083,z,(mining?.622:.429)+wave(t*3)*.069,.029,col,.926,40)
      light.flat(x,.052,z,1.004,1.004,col,.164)
    }
    if(tool==='mine'&&!g.teaching)for(const {i,type} of w.sources)if(ORES[type])check(i,0x6df9cf,.184,.663)
    if(tool==='charge')for(const i of w.clearable){
      if(!w.onScreen(X(i),Z(i)))continue
      check(i,i===hover?0xfff6a6:0xff9e46,g.terrain[i]==='pool'?.11:.54,.47)
    }
    if(preview?.skipped){
      for(const i of preview.skipped){
        if(!g.seen[i])continue
        under.flat(X(i),.165,Z(i),.946,.946,0xfb291f,.34)
        check(i,0xff4a32,.533)
      }
    }
    if(picked){
      const ok=(!preview?.error&&tool!=='sell')
      const col=ok&&!preview?.skipped?.includes(hover)?0x65edff:0xff5947
      const x=X(hover),z=Z(hover)
      under.flat(x,.059,z,.98,.98,col,tool?.25:.115)
      check(hover,col,.101)
    }
    if(selected!==null)check(selected,0x76ffe7,.106,selected===HOME?1.55:.546)
    const idx=tool?(picked?hover:null):selected
    if(idx===null||idx===undefined)return
    const b=g.buildings.get(idx)
    const type=tool||b?.type
    const r=type==='pulse'?WEAPONS.pulse.radius:tool?TYPES[type]?.range:b?rangeOf(b):0
    if(!r)return
    const x=X(idx),z=Z(idx),c=(type==='beacon'||type==='repair')?0x5effb6:type==='pulse'?0xff9752:0x54dbff
    const col=tool&&preview?.error?0xff6046:c
    under.flat(x,.063,z,2*r,2*r,col,.155,2)
    light.ring(x,.086,z,r,.032,col,.78,100)
    light.ring(x,.087,z,r-.086,.023,col,.57,96,true,t*.063)
  }
  particles(t,w,g){
    const {light,haze}=this
    if(w.reduced)return
    for(let j=0;j<this.seeds.length;j++){
      const [a,b,c,d]=this.seeds[j]
      const f=(t*(.035+c*.062)+b)%1
      const x=(a-.5)*23+f*2.89,z=(d-.5)*19+f*.618
      if(!w.onScreen(x,z,3)) continue
      const y=.059+f*(1.36+c*3.92)
      if(j%4===0){
        const l=2.64+c*3.74
        haze.sprite(x,y*.45,z,l,l*.53,g.desert?0xffbf60:0x99bac9,.073*Math.sin(f*PI),2,.1)
      }else{
        const col=g.desert?0xffbd56:c<.54?0xffaf59:0x89e6ff
        const alpha=Math.sin(f*PI)*(.32+c*.751)
        light.glow(x,y,z,.032+a*.06,col,alpha)
        if(c<.45&&j%7===2)light.line([x,y,z],[x+.049,y+.038,z],.013,col,alpha)
      }
    }
  }
  effects(w,dt,uiDelta){
    const {light,haze}=this
    for(let j=this.anim.length-1;j>=0;j--){
      const e=this.anim[j]
      const f=e.age/e.length,fade=1-f
      if(f>=1){this.anim.splice(j,1);continue}
      e.age+=construction.has(e.kind)?uiDelta:dt
      const x=e.x??X(e.i),z=e.z??Z(e.i)
      if(e.kind!=='shot'&&!w.onScreen(x,z,Math.max(3,e.r||0)))continue
      const r=random(Math.floor(e.seed*1678167))
      const cone=(col,n,radius,y)=>{
        for(let k=0;k<n;k++){
          const a=r()*TAU,d=(.24+r()*.76)*radius
          const x1=Math.sin(a)*d,z1=Math.cos(a)*d,h=r()*1.61
          const at=u=>[x+x1*u,.08+y*(1-u)+u*(1-u)*h*radius,z+z1*u]
          light.line(at(f),at(Math.max(f-.107,0)),.01+radius*.011,col,fade)
        }
      }
      if(e.kind==='shot'){
        const tungsten=e.type==='gun'&&has(w.current?.buildings.get(e.i),'rotor')
        const c=tungsten?0xccefff:tintForShot[e.type]
        const a=Math.atan2(e.tx-x,e.tz-z)
        const size=1+towerSteps(e.level||1)*.0075
        const L=(e.type==='gun'?(tungsten?.915:.642):e.type==='rail'?.82:e.type==='arc'?0:.356)*size
        const y=.52+(e.type==='gun'?.188:e.type==='rail'?.346:.555)*size
        let start=[x+Math.sin(a)*L,y,z+Math.cos(a)*L]
        const end=[e.tx,.224,e.tz]
        const flash=fade*fade
        const lens=e.type==='rail'?2.15:e.type==='gun'?.86:1.349
        light.glow(...start,lens,c,fade*1.65)
        light.sprite(...start,lens*1.16,.112,0xfff7d1,flash*1.57)
        light.flat(start[0],.074,start[2],lens*1.61,lens*1.61,c,flash*.81,1)
        if(e.type==='mortar')haze.sprite(start[0]+f*.29,start[1]+.38*f,start[2],.61+f,.59+f,0xb4a093,fade*.64,2,a)
        if(e.type==='arc'){
          if(e.frost)light.ring(e.tx,.139,e.tz,e.frost*Math.sqrt(f),.094*fade,0x6efbff,.96*fade,44)
          if(!e.chain.length&&!w.reduced){
            // Fourth discharge of the overload capacitor radiates from the tower.
            for(let j=0;j<8;j++){
              const angle=TAU*j/8+e.seed,range=TYPES.arc.range
              let last=start
              for(let k=1;k<=4;k++){
                const a=angle+(r()-.5)*.167,d=range*k/4
                const p=[x+Math.sin(a)*d,.15+(4-k)*.16,z+Math.cos(a)*d]
                light.line(last,p,.055,0x8bffff,fade)
                last=p
              }
            }
          }
          for(const [ex,ez] of e.chain){
            let last=start
            for(let k=1;k<=6;k++){
              const u=k/6,d=k===6?0:.32
              const p=[start[0]*(1-u)+ex*u+(r()-.5)*d,start[1]*(1-u)+.227*u+r()*d,start[2]*(1-u)+ez*u+(r()-.5)*d]
              light.line(last,p,.114,c,fade*.507)
              light.line(last,p,.042,0xb1ffff,fade*1.51)
              if(k%3===1){
                const spur=[p[0]+r()*.418-.19,p[1]+r()*.284,p[2]+r()*.39-.21]
                light.line(p,spur,.021,0x71edff,fade)
              }
              last=p
            }
            start=last
            light.glow(...start,.774,c,fade*1.56)
          }
        }else if(e.type!=='mortar'){
          const rail=e.type==='rail'
          if(e.bounce)light.line(end,[e.bounce[0],.188,e.bounce[1]],.041,0x6affd6,fade)
          if(e.fork){
            for(const s of [-1,1]){
              const off=([x,y,z])=>[x+s*e.fork[0],y,z+s*e.fork[1]]
              light.line(start,off(start),.037,0x93cdff,fade*.7)
              light.line(off(start),off(end),.097,0x83d3ff,fade)
            }
          }
          light.line(start,end,rail?(e.wide?.56:.228):.073,c,fade*.477)
          light.line(start,end,rail?.045:.024,rail?0xffd8ff:0xffed91,fade*1.58)
          if(rail){
            if(e.wide)for(const sign of [-1,1]){
              const dx=sign*Math.cos(a),dz=-sign*Math.sin(a)
              light.line([start[0]+dx*.265,y,start[2]+dz*.265],[end[0]+dx*.82,end[1],end[2]+dz*.82],.059,0x69e5ff,fade*.96)
            }
            light.line([start[0],.059,start[2]],[end[0],.059,end[2]],.32,c,flash*.265)
            for(let k=0;k<9;k++){
              const d=k/9+.054
              const A=[start[0]*(1-d)+end[0]*d,start[1]*(1-d)+end[1]*d,start[2]*(1-d)+end[2]*d]
              light.glow(...A,1.01,c,fade*.514)
              light.line(A,[A[0]+.069,A[1]+f*.372,A[2]+.026],.019,0xeebaff,fade)
            }
          }
          light.glow(...end,.81,c,fade)
        }
      }else if(e.kind==='shock'){
        const radius=e.r*(1-fade*fade),size=e.heavy?1.45:1
        light.ring(x,.105,z,radius,.097*fade+.024,0xffbd58,fade*1.42,54)
        light.ring(x,.113,z,radius*.86,.044,0xff7031,fade,52)
        light.glow(x,.32,z,e.r*2.66,0xffcd6c,fade*fade*.77)
        for(let j=0;j<(w.reduced?5:19);j++){
          const a=j*2.4+e.seed,d=radius*(.82+r()*.29)
          const px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d
          const lift=.13+f*fade*(.95+r()*.91)*size
          haze.sprite(px,lift,pz,(.74+r()*.83)*size,(.47+f*.63)*size,j%3?0xd4893f:0xffca81,fade*.86,2,a)
          light.line([px,lift,pz],[px+.12*Math.sin(a),lift+.122,pz+.12*Math.cos(a)],.028,0xffc15b,fade*.94)
        }
      }else if(e.kind==='wreck'){
        cone(0xff7023,14,.67,.46)
        haze.sprite(x,.32+f*.53,z,1.42,1.29,0x3d2421,fade*.83,2,f)
      }else if(e.kind==='blast'||e.kind==='kill'||e.kind==='hitCore'||e.kind==='demolish'){
        const big=e.kind!=='kill'||isElite(e.type)||isBoss(e.type)
        const radius=e.r||(isBoss(e.type)?3:big?1.44:.441)
        const c=e.orbital||e.plasma?0x42caff:0xff892d
        if(e.orbital){
          for(let s=1;s<=3;s++)light.line([x,0,z],[x,16,z],s*.546*fade,c,fade*.81)
        }
        if(big){
          light.ring(x,.129,z,radius*Math.sqrt(f),.085*fade,c,.89*fade)
          light.flat(x,.069,z,radius*3.12,radius*3.12,c,fade*fade*.953,1)
          light.sprite(x,.398,z,radius*2.39,.162,0xffe9ce,fade*fade)
          for(let k=0;k<6;k++){
            const angle=k*TAU/6+e.seed
            const d=f*radius*.619
            const h=.34+f*(.42+.87*(k%2))
            const s=radius*(.271+f*.691)
            haze.sprite(x+d*Math.cos(angle),h,z+d*Math.sin(angle),s,s,0x51464a,Math.sin(f*PI)*.568,2,angle-f*.519)
          }
        }
        light.glow(x,.256,z,radius*(1.76+f),c,fade*fade*1.57)
        light.glow(x,.3,z,radius*.949,0xffdfbf,fade*1.476)
        cone(c,big?26:6,radius,.231)
        if(big)cone(0xffe3a3,11,radius*1.11,.423)
      }else{
        if(e.kind==='upgrade'&&e.i===HOME){
          const color=0x9bf9ff
          light.ring(0,.08,0,1.65+f*2,.075*fade,color,fade)
          light.ring(0,.1+f*2.35,0,1.8-f,.062*fade,0xc9a5ff,fade)
          light.glow(0,1.85,0,4.1,color,.87*fade)
          cone(color,32,2.2,.82)
          continue
        }
        const c=e.kind==='sell'?0xff9658:e.kind==='discover'?0xff3a36:0x74ffdf
        light.ring(x,.155,z,.484+f*(e.kind==='discover'?2.34:.654),.063*fade,c,fade)
        light.ring(x,.092+f*1.121,z,.603-.263*f,.058*fade,c,fade)
        light.glow(x,.38,z,2.19,c,fade*.712)
        cone(c,12,.81,.48)
      }
    }
  }
}
