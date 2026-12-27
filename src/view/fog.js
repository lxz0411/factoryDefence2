import * as T from 'three'
import {GRID as SIZE,texelOf,NEAR,random,clamp} from '../game/data.js'
import {groundVS} from './shaders.js'

// Tileable volume noise with a second channel sampled towards the sunlight.
// Height is independent of either map axis, even when looking almost level.
export function vaporMap(n=64){
  const rng=random(295357),cells=n*n*n,fbm=new Float32Array(cells)
  let weight=1,total=0
  for(let m=3;m<n;m*=2){
    const lattice=Float32Array.from({length:m*m*m},()=>rng())
    const index=Array.from({length:n},(_,i)=>{
      const k=i*m/n,left=Math.floor(k),t=k-left
      return [left,(left+1)%m,t*t*(3-2*t)]
    })
    for(let z=0;z<n;z++){
      const [z0,z1,w]=index[z]
      for(let y=0;y<n;y++){
        const [y0,y1,v]=index[y]
        const a=(z0*m+y0)*m,b=(z0*m+y1)*m,c=(z1*m+y0)*m,d=(z1*m+y1)*m
        for(let x=0;x<n;x++){
          const [l,r,t]=index[x]
          const u=1-t
          const s0=(lattice[a+l]*u+lattice[a+r]*t)*(1-v)+(lattice[b+l]*u+lattice[b+r]*t)*v
          const s1=(lattice[c+l]*u+lattice[c+r]*t)*(1-v)+(lattice[d+l]*u+lattice[d+r]*t)*v
          fbm[(z*n+y)*n+x]+=(s0*(1-w)+s1*w)*weight
        }
      }
    }
    total+=weight
    weight*=.72
  }
  const data=new Uint8Array(2*cells)
  const density=i=>clamp(.5+(fbm[i]/total-.5)*1.74,0,1)
  for(let i=0;i<cells;i++){
    const x=i%n,y=Math.floor(i/n)%n,z=Math.floor(i/(n*n))
    const shade=(z*n+((y+3)%n))*n+(x+n-2)%n
    data[i*2]=255*density(i)
    data[i*2+1]=255*density(shade)
  }
  const v=new T.Data3DTexture(data,n,n,n)
  v.format=T.RGFormat
  v.minFilter=v.magFilter=T.LinearFilter
  v.wrapR=v.wrapS=v.wrapT=T.RepeatWrapping
  v.needsUpdate=true
  return v
}

// A ground projection is only the entry coordinate for the orthographic ray.
// Integrate wind-warped density at increasing WORLD heights towards the eye.
// The two depth bands retain separate radiance and opacity so that equipment
// and cliffs between them can occlude the low mist but catch the high wisps.
const densityFS=`
  varying vec3 vPos;
  uniform sampler2D uGeo,uField,perimeter;
  uniform highp sampler3D vapor;
  uniform vec3 eye;
  uniform float wind,boundary;
  uniform int samples;
  const float WIDTH=${SIZE}.0;
  float sight(vec2 p){
    float bound=boundary-max(abs(p.x),abs(p.y));
    return texture2D(uField,p/WIDTH+.5).r*smoothstep(-.62,.45,bound);
  }
  float jitter(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){
    vec2 foot=vPos.xz;
    vec2 ray=eye.xz/max(eye.y,.43);
    float open=sight(foot);
    if(open>.99 && sight(foot+ray*1.73)>.99 && sight(foot+ray*3.52)>.99){
      gl_FragColor=vec4(0.);
      return;
    }
    float dh=3.78/float(samples);
    float shift=.416+.168*jitter(gl_FragCoord.xy);
    vec2 flow=vec2(.062,-.031)*wind;
    vec4 bands=vec4(0.);
    for(int j=0;j<18;j++){
      if(j>=samples)break;
      float y=(float(j)+shift)*dh;
      vec2 p=foot+ray*y;
      float explored=sight(p);
      if(explored>.962)continue;
      vec2 a=p-flow;
      float rim=texture2D(perimeter,p/WIDTH+.5).r;
      vec3 at=vec3(a.x,y+.055*wind,a.y);
      vec2 roll=texture(vapor,at*vec3(.051,.081,.052)).rg;
      vec2 curl=texture(vapor,vec3(.72*at.x-.70*at.z,y*.91,.70*at.x+.72*at.z)*.123+roll.x*.16).rg;
      float tuft=textureLod(uGeo,(a+flow*.62)*.184+vec2(roll.x,curl.x)*.092,1.2).r;
      float f=.57*roll.x+.29*curl.x+.14*tuft;
      float banks=1.-smoothstep(.068,.931,explored+(.52-curl.x)*.363);
      float ceiling=.13+3.56*smoothstep(.21,.83,f)+rim*.47;
      float plume=(1.-smoothstep(ceiling-.684,ceiling+.46,y));
      float mass=banks*plume*(.21+smoothstep(.214,.699,f)*1.59);
      // Preserve the placement area on the viewer-facing side at grazing
      // angles, where a tall foreground bank would otherwise cover many tiles.
      mass*=mix(1.,.072,smoothstep(.28,.973,open));
      float alpha=1.-exp(-mass*dh/max(eye.y,.54));
      float cap=smoothstep(.24,1.,y/max(.4,ceiling));
      float silver=clamp(.38+1.79*(f-.69*roll.y-.31*curl.y)+.48*(tuft-.53),0.,1.);
      float edge=4.*banks*(1.-banks);
      float light=clamp(.018+cap*(.162+.31*silver)+.415*silver+.12*edge
                       +rim*(.054+.284*silver+.097*cap)*smoothstep(.22,.66,f+.044),.0,1.);
      vec2 sampleFog=vec2(light,1.)*alpha;
      if(y<1.25)bands.xy=sampleFog+(1.-alpha)*bands.xy;
      else bands.zw=sampleFog+(1.-alpha)*bands.zw;
    }
    gl_FragColor=bands;
  }
`
const cloudVS=`
  varying vec2 sampleAt;
  void main(){
    vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
    sampleAt=p.xy/p.w*.5+.5;
    gl_Position=p;
  }
`
const cloudFS=`
  uniform sampler2D volume;
  uniform float highBand,desert;
  varying vec2 sampleAt;
  void main(){
    vec4 d=texture2D(volume,sampleAt);
    vec2 layer=mix(d.xy,d.zw,highBand);
    if(layer.y<.004)discard;
    float l=clamp(layer.x/max(layer.y,.004),.0,1.);
    vec3 ink=vec3(.016,.036,.069);
    vec3 silver=mix(vec3(.219,.381,.497),vec3(.304,.483,.586),highBand);
    if(desert>.5){
      ink=vec3(.069,.058,.088);
      silver=mix(vec3(.596,.314,.186),vec3(.812,.546,.298),highBand);
    }
    vec3 fog=mix(ink,silver,l*l*.78+l*.22);
    gl_FragColor=vec4(fog,layer.y*mix(.805,.841,highBand));
  }
`

export class FogVolume{
  constructor(w){
    this.rim=new T.DataTexture(new Uint8Array(SIZE*SIZE),SIZE,SIZE,T.RedFormat)
    this.rim.minFilter=this.rim.magFilter=T.LinearFilter
    this.rim.unpackAlignment=1
    this.field=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    this.uniforms={boundary:w.u.boundary,uGeo:w.u.uGeo,uField:w.u.uField,perimeter:{value:this.rim},vapor:{value:vaporMap()},eye:w.u.eye,wind:{value:0},samples:{value:12}}
    this.scene=new T.Scene()
    this.scene.add(new T.Mesh(w.ground.geometry,new T.ShaderMaterial({
      vertexShader:groundVS,fragmentShader:densityFS,uniforms:this.uniforms,depthTest:false,depthWrite:false
    })))
    this.bands=[.62,1.964].map((height,index)=>{
      const pass=new T.Mesh(w.ground.geometry,new T.ShaderMaterial({
        vertexShader:cloudVS,fragmentShader:cloudFS,transparent:true,depthWrite:false,
        uniforms:{desert:w.u.desert,volume:{value:this.field.texture},highBand:{value:index}}
      }))
      pass.position.y=height
      pass.renderOrder=5+index
      w.scene.add(pass)
      return pass
    })
  }
  render(w,g){
    if(this.game!==g||this.vision!==g.visionRevision){
      const pixels=this.rim.image.data
      pixels.fill(0)
      const rim=[]
      for(const i of g.seen.keys()){
        if(g.seen[i]&&NEAR[i].some(j=>!g.seen[j])){pixels[texelOf(i)]=255;rim.push(i)}
      }
      for(let j=0;j<rim.length;j++){
        const i=rim[j]
        if(pixels[texelOf(i)]<=54)continue
        for(const n of NEAR[i])if(!pixels[texelOf(n)]&&!g.seen[n]){
          pixels[texelOf(n)]=pixels[texelOf(i)]-54
          rim.push(n)
        }
      }
      this.rim.needsUpdate=true
      this.vision=g.visionRevision
    }
    const ratio=w.software?(w.hqMode?.43:.32):(w.hqMode?.61:.39)
    const x=Math.ceil(w.canvas.width*ratio),y=Math.ceil(w.canvas.height*ratio)
    const clock=w.reduced?0:w.t
    const sig=[w.focusX,w.focusZ,w.pitch,w.yaw,w.zoom,x,y,g.visionRevision,w.quality].join('/')
    if(this.game===g&&this.sig===sig&&Math.abs(clock-this.clock)<(w.software?.119:1/30))return
    this.sig=sig;this.game=g;this.clock=clock
    this.field.setSize(x,y)
    this.uniforms.samples.value=w.hqMode?18:w.midMode?12:9
    this.uniforms.wind.value=clock
    const renderer=w.renderer,prev=renderer.getRenderTarget()
    renderer.setRenderTarget(this.field)
    renderer.render(this.scene,w.camera)
    renderer.setRenderTarget(prev)
  }
}
