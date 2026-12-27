import * as T from 'three'
import {random} from '../game/data.js'
import {meshKit,P,PI,antenna,stripes} from './kit.js'
import {units} from './buildings.js'
import {solidVS} from './shaders.js'

// A separate perspective camera looks across the launch deck. It borrows the
// game's meshes, but has no dependency on the selected save or its map seed.
const skyVS=`
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}`
const skyFS=`
uniform vec3 screen;
uniform sampler2D geology;
uniform float t;
varying vec2 v;
float rnd(vec2 p){
  vec3 a=fract(p.xyx*vec3(.1031,.1093,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){return texture2D(geology,p).r;}
float dust(vec2 p){
  return noise(p*.42)*.64+noise(p)*.27+noise(p*4.57)*.09;
}
float stars(vec2 p){
  vec2 cell=floor(p);
  float h=rnd(cell);
  vec2 uv=fract(p)-vec2(.23+.54*fract(h*284.5),.2+.6*fract(h*14.3));
  return smoothstep(.88,1.,h)*exp(-dot(uv,uv)*350.);
}
void main(){
  vec2 p=(v-vec2(screen.x,screen.y))*vec2(screen.z,1.);
  vec2 sunPos=vec2(-.284,.244);
  float d=length((p-sunPos)*vec2(.85,1.4));
  float latitude=clamp(p.y*1.58+.28,.0,1.);
  vec3 sky=mix(vec3(.47,.65,.76),vec3(.012,.043,.096),sqrt(latitude));
  vec2 q=p*vec2(.92,1.85);
  float nebula=smoothstep(.33,.74,dust(q+vec2(-.6,.48)));
  sky+=vec3(.014,.08,.16)*nebula;
  sky+=vec3(.85,.45,.19)*exp(-4.8*d);
  sky+=(stars(p*25.)*.59+stars(p*54.)*.3)*smoothstep(.12,.48,p.y);
  // A banded, ice-covered planet. Project the crust onto the lit hemisphere.
  vec2 moon=(p-vec2(.177,.353))/.24;
  float r=length(moon);
  vec3 N=vec3(moon,sqrt(max(0.,1.-r*r)));
  vec3 light=normalize(vec3(-.88,-.51,-.18));
  float phase=dot(N,light);
  vec2 arc=mat2(.94,-.342,.342,.94)*moon;
  float ring=length(arc*vec2(1.,10.));
  float stripe=1.-smoothstep(.0,.48,abs(ring-1.84));
  float ribbon=max(.009,fwidth(ring));
  float rim=max(0.,phase+.28);
  sky+=vec3(.14,.39,.66)*exp(-abs(r-1.)*12.)*(.25+rim);
  if(r<1.){
    vec2 uv=vec2(atan(N.x,N.z)*.36,asin(N.y)*.26);
    uv.y+=uv.x*.28;
    float rock=dust(uv*1.22);
    float mist=dust(uv*vec2(1.86,7.)+vec2(.64,rock*.19));
    vec3 color=mix(vec3(.046,.127,.228),vec3(.72,.81,.86),smoothstep(.34,.75,rock+mist*.3));
    color*=vec3(.68,.84,1.)*(.14+.8*smoothstep(.0,.86,phase));
    color+=vec3(.092,.286,.53)*pow(r,4.)*(.14+rim);
    color+=vec3(.68,.83,.96)*pow(r,64.)*(.065+.8*rim);
    sky=mix(sky*.14+color,sky,smoothstep(.994,1.,r));
  }
  float ringMask=step(1.,r)+step(arc.y,0.)*(1.-step(1.,r))*.58;
  sky+=vec3(.89,.85,.72)*ringMask*(
    stripe*(.084+.091*rnd(vec2(10.,floor(ring*138.))))+
    exp(-abs(ring-1.57)/ribbon)*.65+exp(-abs(ring-1.78)/ribbon)*.23+
    exp(-abs(ring-2.235)/ribbon)*.34);
  // Strata of wind-driven ash and backlit cirrus.
  vec2 wind=p*vec2(.43,1.68)+vec2(.08+t*.0017,.54);
  float vapor=dust(wind+vec2(.0,.31*dust(wind*.93)));
  float haze=smoothstep(.26,.77,vapor)*exp(-abs(p.y-.131)*5.);
  sky=mix(sky,vec3(.78,.84,.87)+vec3(.37,.113,-.11)*exp(-d*4.),haze*.74);
  sky+=vec3(1.,.657,.289)*(.037/(d+.067)+exp(-d*29.)*.24);
  sky+=vec3(1.,.62,.33)*.24*exp(-abs(p.y-sunPos.y)*118.-d*5.);
  // A long valley opens below the sun. The receding silhouettes lose
  // contrast to the dust; asymmetric highlights catch only the sunlit slopes.
  for(int j=0;j<4;j++){
    float k=float(j);
    float u=p.x+.017*k;
    float flank=smoothstep(.012,.54,abs(u-sunPos.x));
    float a=noise(vec2(u*.108+.32*k,.372));
    float b=noise(vec2(u*.365,.23+.193*k));
    float c=noise(vec2(u*1.27,.51-.102*k));
    float ridge=(a-.5)*.209+(b-.5)*.076+(c-.5)*.022;
    float edge=.215+.088*flank+ridge*(.42+.65*flank)-.032*k;
    float light=clamp(dFdx(edge)*310.*sign(u-sunPos.x),0.,1.);
    float facet=noise(vec2((u+p.y*.38)*.63+.53*k,p.y*.53));
    float fall=smoothstep(0.,.065,edge-p.y);
    float width=max(fwidth(edge-p.y),.00135);
    vec3 tint=mix(vec3(.358,.494,.61),vec3(.062,.112,.18),.265*k);
    tint+=vec3(1.,.599,.354)*exp(-d*5.7)*(1.03-.243*k);
    tint+=vec3(.141,.157,.193)*(1.-fall)*light*exp(-110.*abs(p.y-edge));
    tint+=vec3(.06,.095,.127)*fall;
    tint+=vec3(.112,.128,.152)*(facet-.46)*(1.-fall);
    sky=mix(sky,tint,1.-smoothstep(-width,width,p.y-edge));
  }
  vec3 scattering=vec3(1.,.603,.299)*exp(-d*10.);
  sky+=scattering*(.35+.15*exp(-94.*abs(p.y-sunPos.y)));
  float solar=length(p-sunPos);
  sky+=vec3(.991,.567,.282)*exp(-91.*abs(p.y-.191)-abs(p.x+.33)*6.)*.13;
  sky=sky/(1.+max(sky-.71,.0)*.91);
  sky+=vec3(.215,.099,.029)*exp(-14.*solar);
  sky=mix(sky,vec3(1.24,1.14,.982),.98*(1.-smoothstep(.019,.022,solar))*smoothstep(.205,.222,p.y));
  gl_FragColor=vec4(sky,1.);
}`

const hangarFS=`
uniform sampler2D geology;
varying vec3 vColor,vPos,vNormal;
varying float vGlow;
void main(){
  vec3 N=normalize(vNormal),V=normalize(cameraPosition-vPos);
  vec3 L=normalize(vec3(-.86,.55,-.77));
  vec3 B=normalize(vec3(.32,1.,.48));
  vec4 fine=texture2D(geology,(vPos.xz+vPos.y*vec2(.17,.76))*.62);
  N=normalize(N+(fine.gbr-.5)*.149);
  float key=max(0.,dot(N,L)),fill=max(.0,dot(N,B));
  float glint=pow(max(dot(normalize(V+L),N),0.),46.);
  float sheen=pow(max(dot(normalize(V+B),N),0.),25.);
  float edge=pow(max(1.-dot(V,N),.0),3.);
  vec3 fromCore=vec3(.0,1.7,.0)-vPos;
  float occlusion=smoothstep(-.04,.43,vPos.y)*.48+.52;
  float blue=max(0.,.28+dot(normalize(fromCore),N))/(.28+dot(fromCore,fromCore));
  vec3 steel=vColor*(vec3(.115,.186,.244)+key*vec3(1.35,.84,.56)+fill*vec3(.425,.664,.897));
  steel+=vec3(1.,.641,.393)*(glint*.93+edge*key*.58);
  steel+=vec3(.386,.691,.962)*(edge*.368+sheen*.38);
  steel+=vec3(.14,.65,1.)*(blue*.61);
  vec3 refl=reflect(-V,N);
  steel+=mix(vec3(1.,.63,.319),vec3(.354,.697,.865),smoothstep(-.7,.45,refl.x))*
    (.083+edge*.23)*exp(-abs(refl.y+refl.x*.18-.037)*11.);
  steel*=occlusion*(.83+fine.r*.21);
  steel/=1.+max(steel-.77,.0)*.81;
  vec3 c=mix(steel,vColor*(.90+.33*vGlow)+.018*vGlow,smoothstep(0.,.78,vGlow));
  float range=length(vPos.xz);
  float fog=smoothstep(2.2,14.,range);
  vec3 haze=mix(vec3(.113,.225,.346),vec3(.88,.561,.329),(1.-smoothstep(-6.,.8,vPos.x))*.68);
  // Backlit columns disappear gradually into the same dust as the deck.
  float beams=exp(-abs(vPos.x+.222*(7.674-vPos.z))*.62);
  vec3 sunlit=vec3(.903,.562,.316)*beams*smoothstep(3.8,13.,-vPos.z);
  gl_FragColor=vec4(mix(c,haze,fog*.796)+sunlit*.62,1.);
}`

const deckFS=`
uniform sampler2D geology;
varying vec3 vPos;
void main(){
  vec2 p=vPos.xz;
  float d=length(p);
  vec4 grain=texture2D(geology,p*.29);
  vec2 g=abs(fract(p*vec2(1.,2.)-.5)-.5);
  float seam=smoothstep(.002,.009,min(g.x,g.y));
  vec3 steel=vec3(.087,.12,.167)*(.64+.62*grain.r)*(.45+.55*seam);
  steel*=.37+.63*smoothstep(-5.,-2.,p.y);
  float damp=.38+.81*grain.b;
  steel+=vec3(.0,.192,.27)*damp*exp(-abs(p.x)*1.82);
  steel+=vec3(.071,.134,.187)*smoothstep(1.,3.,d)*damp;
  steel+=vec3(.98,.415,.12)*.3*exp(-abs(p.x+2.2)*1.7)*damp;
  steel*=.27+.73*smoothstep(1.68,2.09,d);
  // Scattered light over the far end of the deck softens the horizon.
  float distant=smoothstep(5.,25.,d);
  float shaft=exp(-abs(p.x+.222*(7.674-p.y))*.247);
  vec3 mist=vec3(.104,.185,.259)+vec3(.81,.388,.152)*shaft*.48;
  steel=mix(steel,mist,distant);
  steel*=1.-.63*exp(-dot(p-vec2(-2.48,-2.87),p-vec2(-2.48,-2.87))*2.6);
  steel*=1.-.76*exp(-dot(p-vec2(2.625,-.31),p-vec2(2.625,-.31))*2.4);
  gl_FragColor=vec4(steel,1.);
}`


// Service gantries, recessed magnetic tracks and cable covers bring the
// camera down to the same scale as the machines in the construction menu.
function apron(g){
  g.cyl(0,-.095,0,2.1,.124,P.black,40)
  g.band(0,-.026,0,1.47,1.889,.057,P.iron,0,56)
  g.band(0,.006,0,1.678,1.693,.009,P.amber,0,56)
  g.band(0,-.037,0,1.97,2,.016,P.cyan,1.32,72)
  g.repeat(48,1.859,.014,(k,j)=>{
    k.box(0,0,0,.215,.059,.12,j%4?P.dark:P.steel,.009)
    if(j%3===0)k.box(0,.032,0,.115,.01,.016,P.core,0,1.5)
  })
  for(const s of [-1,1]){
    g.at(s*.725,-.092,2.86,s*.268,k=>{
      for(let i=0;i<5;i++){
        k.box(0,.012,(i-1)*.5,.31,.095,.475,P.iron,.011)
        for(const end of [-1,1])k.box(end*.123,.063,(i-1)*.5,.013,.013,.482,P.cyan,0,1.6)
        k.box(0,.062,(i-1)*.5,.171,.011,.436,P.black)
        for(let u=0;u<8;u++)k.box(0,.067,(i-1)*.5+u*.051-.18,.13,.011,.023,P.dark)
      }
      for(const end of [-1,1])k.bar([end*.21,0,-.755],[end*.21,0,2],.041,P.steel)
    })
    for(let i=0;i<8;i++){
      const x=s*(1.59+i*.612)
      g.box(x,-.058,1.87,.604,.114,.286,P.black,.015)
      g.box(x,.006,1.87,.562,.019,.187,i%3?P.iron:P.orange,.007)
      if(i%3===0)stripes(g,x,.018,1.87,.49,.125,8)
      g.box(x,-.021,2.046,.5,.038,.019,P.cyan,0,2.1)
    }
    for(const z of [-1,0,1]){
      const x=s*2.21
      g.box(x,.013,z,.251,.08,.96,P.iron,.034)
      for(let i=0;i<4;i++)g.box(x,.034,z+(i-1.5)*.197,.302,.051,.118,P.steel,.014)
      g.box(x,.059,z-.333,.186,.032,.041,P.amber,0,1.27)
    }
  }
}
function skyline(g){
  const rand=random(1874)
  // Distant turbine halls and antennae break up the far plane.
  const far=random(16814)
  for(let j=0;j<110;j++){
    const x=far()*42-23,z=-13.5-far()*8
    const w=.35+far()*.69,h=.46+far()**2*.94
    g.box(x,h*.46,z,w,h,.65,P.dark)
    if(j%3===0)g.cyl(x,h+.22,z,.037,.79,P.iron,6)
  }
  for(let j=0;j<105;j++){
    const x=rand()*38-21,z=rand()*-10-5
    const w=.34+rand()*.85,h=.27+rand()**2*1.68
    g.box(x,h*.5,z,w,h,.8,P.dark,.052)
    g.box(x,h,z,w*.87,.21,.62,P.iron,.01)
    if(j%4===0)antenna(g,x,h,z,.95)
    for(let k=0;k<3;k++)g.box(x,h-.1-.14*k,z+.412,w*.558,.029,.032,k===2?P.amber:P.cyan,0,1.38)
  }
  for(const [x,z,h] of [[-7.5,-8,4.3],[-5.6,-7,3.6],[-3.3,-5,2.1],[4.34,-5.5,3.07],[4.82,-5.65,2.84],[5.5,-4,5.5],[11,-11,4.8]]){
    g.cyl(x,h*.5,z,.18,h,P.iron,12,.107)
    antenna(g,x,h,z,.637)
    for(let i=0;i<3;i++){
      g.cyl(x,h-i*.533,z,.143,.162,P.void,12)
      g.cyl(x,h-i*.533+.058,z,.153,.034,P.amber,12,.153,2.)
    }
    for(const s of [-1,1])g.beam([x+s*.55,.02,z+.078],[x,h*.72,z],.046,.054,P.steel)
  }
  for(const [x,z,h] of [[-5.44,-3.78,2.07],[4.86,-3.375,2.57]]){
    for(const s of [-1,1])g.box(x+s*.138,h*.45,z,.052,h,.049,P.void)
    for(let k=0;k<6;k++){
      const y=h*k/6
      g.beam([x-.132,y,z],[x+.132,y+h/6,z],.035,.028,P.iron)
      g.beam([x+.132,y,z],[x-.132,y+h/6,z],.035,.028,P.dark)
    }
    g.box(x,h,z,2.418,.134,.15,P.oxide)
    g.box(x-.901,h-.049,z,.521,.27,.24,P.dark)
    g.beam([x-1.1,h,z],[x,h+.325,z],.018,.015,P.steel)
    g.beam([x+.962,h,z],[x,h+.325,z],.018,.015,P.steel)
    g.bar([x+.7,h,z],[x+.7,h-.78,z],.008,P.black)
    antenna(g,x,h,z,.423)
  }
}

// The lens flare is generated only once, and shared by all the light sprites.
function makeGlow(){
  const c=document.createElement('canvas'),ctx=c.getContext('2d')
  c.width=c.height=128
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [t,a] of [[0,1],[.045,.81],[.117,.47],[.24,.24],[.56,.084],[1,0]])gradient.addColorStop(t,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}

export class Outpost {
  constructor(world){
    this.world=world
    this.scene=new T.Scene()
    this.camera=new T.PerspectiveCamera(35,1,.16,52)
    this.uniforms={screen:{value:new T.Vector3()},t:{value:0},geology:world.u.uGeo}
    const material=(vs,fs)=>new T.ShaderMaterial({uniforms:this.uniforms,vertexShader:vs,fragmentShader:fs})
    const steel=material(solidVS,hangarFS)
    const mesh=(geom,x=0,y=0,z=0,mat=steel)=>{
      const m=new T.Mesh(geom,mat)
      m.position.set(x,y,z)
      this.scene.add(m)
      return m
    }
    const sky=mesh(new T.PlaneGeometry(2,2),0,0,0,material(skyVS,skyFS))
    sky.frustumCulled=false
    sky.renderOrder=-5
    sky.material.depthWrite=false
    sky.material.depthTest=false
    mesh(new T.PlaneGeometry(65,55).rotateX(-PI/2),0,-.098,0,material(`varying vec3 vPos;
      void main(){vec4 p=modelMatrix*vec4(position,1.);vPos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,deckFS))
    mesh(meshKit(apron))
    mesh(meshKit(skyline,true))
    const hull=mesh(world.hq.geometry)
    hull.rotation.y=-.462
    this.orb=mesh(world.orb.geometry,0,1.84)
    this.ring=mesh(world.rotor.geometry,0,1.386)
    this.drones=[mesh(world.haulers[0].geometry),mesh(world.haulers[0].geometry)]
    const unit=(key,x,z,yaw,size=1)=>{
      const art=world.unitArt[key],root=mesh(art.base,x,-.081,z)
      root.scale.setScalar(size)
      if(!art.top)return
      const part=new T.Mesh(art.top,steel)
      part.position.set(...units[key].offset)
      part.rotation.y=yaw
      root.add(part)
      return part
    }
    this.dish=unit('beacon',-2.48,-2.87,-.77,1.15)
    unit('ammo',-4.83,-2,0,1.45)
    unit('rail',-3.83,-.96,-1.03,1.13)
    unit('gun',2.625,-.31,1.41,1.45)
    unit('power',3.51,-2.81,0,1.7)
    for(let i=0;i<7;i++)unit('wall',-3.03-i,1.03)
    const texture=makeGlow()
    const lamp=(x,y,z,w,h,c,opacity)=>{
      const s=new T.Sprite(new T.SpriteMaterial({map:texture,color:c,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
      s.position.set(x,y,z)
      s.scale.set(w,h,1)
      this.scene.add(s)
      return s
    }
    this.halo=lamp(0,1.82,.476,2.03,2.03,0x3adbff,.67)
    this.streak=lamp(0,1.835,.498,4.6,.077,0x76f6ff,.44)
    lamp(0,1.138,.615,1.717,.33,0x37eaff,.84)
    lamp(-3.14,1.745,-3,3.44,1.14,0xff9634,.74)
    lamp(-3.14,1.741,-3,7.614,.052,0xffb149,.523)
    lamp(-.5,.33,1.47,2.41,.37,0x1dbbff,.28)
    this.sparks=[]
    const rand=random(22139)
    for(let i=0;i<43;i++){
      const s=.025+rand()**3*.099
      this.sparks.push({sprite:lamp(0,0,0,s,s,0xff9033,.78),x:rand()*8-4,z:rand()*4.28-1,v:rand(),f:rand()})
    }
  }
  draw(dt){
    const w=this.world,{width,height}=w,r=width/height
    const tall=r<.95,cam=this.camera,screen=this.uniforms.screen.value
    const t=this.uniforms.t.value+=dt
    const drift=w.reduced?0:Math.sin(t*.106)
    cam.aspect=r
    const distance=tall?Math.max(7.73,6.681/r):Math.max(7.674,10.22/r)
    cam.position.set(drift*.382,2.47+(w.reduced?0:.058*Math.sin(.126*t)),distance)
    cam.lookAt(0,1.17,0)
    cam.updateProjectionMatrix()
    const x=tall?.50:.703,y=tall?.55:.449
    cam.projectionMatrix.elements[8]=1-2*x
    cam.projectionMatrix.elements[9]=1-2*y
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    screen.set(x-drift*.006,y,r)
    this.orb.rotation.y=-.53*t-.41
    this.orb.position.y=this.halo.position.y=this.streak.position.y=1.86+.047*Math.sin(t*1.382)
    this.ring.rotation.y=t*.386
    this.dish.rotation.y=.336*t-.82
    const angle=t*.241-1.32
    for(const [i,m] of this.drones.entries()){
      const a=angle+i*PI
      m.position.set(Math.sin(a)*1.91,1.383+.216*Math.sin(a*2.47+i)+.056*Math.sin(1.952*t),Math.cos(a)*1.74)
      m.rotation.set(.04*Math.cos(a),a+PI*.5,.092*Math.sin(2.3*a))
      m.scale.setScalar(.672)
    }
    this.halo.material.opacity=.58+.064*Math.sin(t*2.)
    for(const {sprite,x,z,v,f} of this.sparks){
      const k=(t*(.047+.11*v)+f)%1
      sprite.position.set(x+.36*k+.072*Math.sin(17*f+t),k*2.74-.16,z)
      sprite.material.opacity=Math.sin(PI*k)*(.55+.38*Math.sin(7*f+t*4.))
    }
    if(w.hqMode)w.post.render(this.scene,cam)
    else w.renderer.render(this.scene,cam)
  }
}
