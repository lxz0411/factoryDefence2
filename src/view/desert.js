import * as T from 'three'
import {PI,TAU,P,tint} from './kit.js'
import {GRID,random} from '../game/data.js'

// One continuous outline for all the beds of a sandstone spire. Thin dark
// seams share the erosion profile with the ledges above and below them.
export function sandstone(g,seed){
  const r=random(seed)
  function column(x,z,radius,h){
    const n=8,phase=r()*TAU,wall=Array.from({length:n},()=>.82+r()*.24)
    const lip=r()*.18
    const ring=(y,s)=>wall.map((v,j)=>{
      const a=phase+TAU*j/n
      return [x+Math.sin(a)*s*v*radius+y*lip,h*y,z+Math.cos(a)*s*v*radius*.84]
    })
    let prev=ring(-.04,1.18)
    for(const [y,s,col] of [[.23,1.04,0x9c5035],[.28,.88,0xbc663b],[.51,.82,0xc57743],
      [.55,.74,0x823d30],[.78,.8,0xad5331],[.81,.93,0x8a4731],[.95,.88,0xd98a53],[1,.74,0xe5a059]]){
      const next=ring(y,s)
      g.loft([prev,next],tint(col,.92+r()*.14),-1,y===1)
      prev=next
    }
  }
  column(-.11,-.06,.426,.64+r()*.59)
  column(.23,.154,.245,.24+r()*.34)
  for(let j=0;j<8;j++){
    const s=r()*.085+.036
    g.pebble(r()-.5,s*.28,r()-.5,s,s*.71,s*.86,0xc88351)
  }
}
function datePalm(g,h,phase){
  const top=[.088,h,0]
  g.bar([0,.04,0],top,.034,0x764529,6)
  for(let i=1;i<6;i++)g.cyl(.088*i/6,h*i/6,0,.045,.042,0xb78042,6,.027)
  g.at(...top,phase,()=>{
    for(let j=0;j<10;j++){
      const l=j%2?.33:.46,dy=j%2?.16:.066
      const color=[0x2e9060,0x5fad51,0x44843d,0x94c852][j%4]
      g.at(0,0,0,j*2.4,k=>{
        const tip=[0,dy-.175,l],ridge=[0,dy+.036,l*.49]
        for(const s of [-1,1]){
          const a=[0,0,0],b=[s*.064,dy,l*.45],c=[s*.045,dy-.055,l*.77]
          k.tri(a,b,ridge,color).tri(a,ridge,b,color)
          k.tri(b,c,ridge,color).tri(b,ridge,c,color)
          k.tri(ridge,c,tip,color).tri(ridge,tip,c,color)
        }
        k.beam([0,0,0],ridge,.013,.012,0xa7ce62)
      })
    }
  })
}
export function oasis(g,seed){
  const rand=random(seed)
  g.at(.27,0,-.18,.21,k=>{
    k.pebble(0,0,0,.242,.103,.181,0xe0ad68)
    datePalm(k,.65+.28*rand(),rand()*PI)
  })
  for(let i=0;i<8;i++){
    const x=rand()*.51-.34,z=.32+rand()*.09
    g.pebble(x,.008,z,.049,.047,.06,0xd5bb90)
    for(const s of [-1,1])g.beam([x,.025,z],[x+.041*s,.16*rand()+.062,z+.05],.02,.015,0x76a843)
  }
}
export function outpost(g,seed){
  const rand=random(seed),sand=0xecba7e,adobe=0xc78759
  g.box(0,.054,0,.962,.134,.84,0x966950,.042)
  g.box(-.137,.226,-.079,.54,.36,.548,adobe,.03)
  g.box(-.137,.433,-.079,.595,.094,.595,sand,.022)
  g.box(-.137,.483,-.079,.52,.035,.52,0x644539)
  for(const side of [-1,1]){
    g.box(-.137+.264*side,.531,-.08,.052,.121,.561,sand,.009)
    g.box(-.136+.185*side,.289,.198,.07,.121,.02,0x443531)
    g.box(.218,.231,-.076+.103*side,.135,.311,.072,0xbf7b51,.02)
  }
  g.box(-.13,.213,.197,.13,.22,.023,0x463e35)
  g.box(-.13,.34,.216,.177,.042,.068,P.oxide)
  if(rand()>.46){
    g.cyl(-.14,.563,-.087,.185,.142,0xb27247,10)
    g.sphere(-.14,.623,-.087,.183,.16,.183,0x8baf97,0,10)
    g.bar([-.14,.7,-.087],[-.14,.903,-.087],.015,P.brass,6)
  }else{
    g.beam([-.32,.511,-.18],[-.26,.97,-.18],.029,.028,P.iron)
    g.beam([-.33,.816,-.18],[-.136,.82,-.18],.023,.028,P.steel)
    g.tri([-.276,.962,-.18],[-.276,.83,-.18],[.04,.85,-.15],0xbf4530)
    g.box(-.044,.571,.005,.157,.17,.152,0x845442,.014)
  }
  for(const x of [-.305,.037])g.bar([x,.049,.408],[x,.36,.408],.012,0x764329)
  g.at(-.13,.355,.311,0,k=>{
    for(let j=0;j<5;j++)k.box((j-2)*.081,0,0,.081,.028,.239,j%2?sand:0x248c88)
  },.25)
  for(let i=0;i<11;i++){
    g.at(.23+rand()*.19,.143,rand()*.74-.37,rand(),k=>k.box(0,0,0,.135,.124,.157,rand()>.5?adobe:sand),rand()*.86)
  }
}
export function sandScatter(g,seed){
  const rand=random(seed)
  for(let j=0;j<14;j++){
    const s=.013+rand()**3*.056
    g.pebble(rand()*2-1,.003,rand()*2-1,s,s*.5,s*.9,rand()>.5?0x93532e:0xe7b674)
  }
  for(let j=0;j<7;j++){
    g.beam([0,0,0],[Math.cos(j*2.4)*.091,rand()*.156+.031,Math.sin(j*2.4)*.091],.014,.029,0x9f803b)
  }
}

// An independent translucent layer keeps the gusts moving even when the
// renderer reuses a cached ground pass. Depth testing protects the skyline.
export function windSheet(w){
  const mesh=new T.Mesh(w.ground.geometry,new T.ShaderMaterial({
    uniforms:w.u,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 worldUV;
    void main(){worldUV=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 worldUV;
    uniform sampler2D uGeo,uField;
    uniform float tm;
    void main(){
      vec2 p=worldUV;
      float sight=texture2D(uField,p/${GRID}.+.5).r;
      if(sight<.07)discard;
      float phase=mod(tm+3.,16.);
      float gust=smoothstep(0.,2.3,phase)*(1.-smoothstep(6.,10.,phase));
      vec2 q=mat2(.953,-.302,.302,.953)*p;
      float billows=texture2D(uGeo,vec2(q.x-tm*1.87,q.y)*vec2(.048,.162)).r;
      q.y+=.79*billows+.22*sin(q.x*.76-tm);
      float wisps=texture2D(uGeo,vec2(q.x-tm*3.4,q.y)*vec2(.041,.46)).r;
      float tail=texture2D(uGeo,vec2(q.x-tm*4.1,q.y)*vec2(.12,1.41)).r;
      float streak=smoothstep(.46,.81,wisps*.61+billows*.27+tail*.31);
      float front=1.-smoothstep(.0,9.,abs(q.x+15.-phase*3.45));
      float alpha=streak*(.1+.46*front)*gust*smoothstep(.04,.78,sight);
      gl_FragColor=vec4(1.,.764,.414,alpha);
    }`
  }))
  mesh.position.y=.124
  mesh.renderOrder=1
  mesh.visible=false
  return mesh
}
