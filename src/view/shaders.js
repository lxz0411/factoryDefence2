import * as T from 'three'
import {GRID as SIZE} from '../game/data.js'

const lightGLSL=`
uniform sampler2D uGeo;
uniform sampler2D uField;
uniform sampler2D uShadow;
uniform mat4 lightMatrix;
uniform float pixel;
uniform float shadowOn;
uniform float tm;
uniform float thumb;
uniform vec3 sun;
const float WORLD=${SIZE}.0;
vec4 field(vec2 xz){
  return texture2D(uField,xz/WORLD+.5);
}
float occ(vec2 p, float z) {
  return step(z,texture2D(uShadow,p).x);
}
float shadowAt(vec3 pos, vec3 norm){
  if(shadowOn<.5 || thumb>.5) return 1.;
  vec4 clip=lightMatrix*vec4(pos+norm*.022,1.);
  vec3 p=clip.xyz*.5+.5;
  if(min(p.x,p.y)<.001 || max(p.x,p.y)>.999) return 1.;
  float bias=.00036 + .00018*(1.-max(dot(sun,norm),0.));
  float z=p.z-bias;
  vec2 a=vec2(.79,.37)*pixel;
  vec2 b=vec2(-a.y,a.x);
  return (occ(p.xy,z)*2.+occ(p.xy-a,z)+occ(p.xy+a,z)+occ(p.xy-b,z)+occ(p.xy+b,z)
            +occ(p.xy+a+b,z)+occ(p.xy-a+b,z)+occ(p.xy+a-b,z)+occ(p.xy-a-b,z))*.1;
}
float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec3 dust(vec2 p){
  vec2 drift=vec2(1.,-.42)*tm;
  vec4 f=texture2D(uGeo,p*.053+drift*.0027);
  vec4 g=texture2D(uGeo,p*.098-drift*.0028+(f.r-.5)*.2);
  vec4 j=texture2D(uGeo,p*.031+drift*.0011);
  float w=clamp(f.r*.6+g.r*.49+j.r*.51-.49,0.,1.);
  vec3 fog=mix(vec3(.018,.042,.077),vec3(.132,.243,.319),w*w*1.45);
  float mist=smoothstep(.4,.84,g.r)*j.r;
  fog+=vec3(.064,.117,.159)*mist;
  return fog;
}
`

export const solidVS=`
  attribute vec3 paint;
  attribute float glow;
  varying vec3 vColor;
  varying float vGlow;
  varying vec3 vPos;
  varying vec3 vNormal;
  void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    vColor=paint;
    vGlow=glow;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      n=mat3(instanceMatrix)*n;
      #ifdef USE_INSTANCING_COLOR
        vColor*=instanceColor;
      #endif
    #endif
    vec4 world=modelMatrix*p;
    vPos=world.xyz;
    vNormal=normalize(mat3(modelMatrix)*n);
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`

export const solidFS=lightGLSL+`
  varying vec3 vColor;
  varying float vGlow;
  varying vec3 vPos;
  varying vec3 vNormal;
  uniform float ghost;
  uniform vec3 ghostTint;
  uniform vec3 eye;
  void main(){
    vec3 N=normalize(vNormal);
    vec3 V=normalize(eye);
    vec2 st=vPos.xz+vPos.y*vec2(.59,.821);
    float rock=step(vGlow,-.1);
    float rough=mix(.26,.88,rock);
    vec4 wear=texture2D(uGeo,st*.245);
    vec4 grain=texture2D(uGeo,st*.949);
    vec3 bump=(wear.gbr-.5)+.4*(grain.gbr-.5);
    N=normalize(N+bump*mix(.096,.62,rock));
    float lambert=max(dot(N,sun),0.);
    float sky=clamp(N.y*.52+.48,0.,1.);
    float shadow=shadowAt(vPos,N);
    float lit=shadow*lambert;
    vec3 refl=reflect(-V,N);
    vec3 rimLight=normalize(vec3(.4,.38,-.79));
    float rim=max(0.,dot(rimLight,N));
    float spec=pow(max(dot(normalize(V+sun),N),0.),mix(38.,12.,rock));
    float spec2=pow(max(dot(normalize(V+rimLight),N),0.),24.);
    float fresnel=pow(clamp(1.-dot(N,V),0.,1.),3.);
    vec3 amb=mix(vec3(.14,.181,.235),vec3(.524,.632,.767),sky);
    vec3 c=vColor;
    float deep=1.-smoothstep(.027,.54,vPos.y);
    float ao=1.-.33*deep;
    if(thumb>.5) { amb+=.078; ao=mix(.83,1.,smoothstep(.0,.23,vPos.y)); }
    vec3 light=amb*(.66+.34*shadow)+vec3(.915,.706,.50)*lit+vec3(.154,.21,.29)*rim;
    float aging=(grain.r*.38+wear.r*.62-.5)*(.27+.58*rock);
    c*=1.+aging;
    c*=1.-rock*(1.-wear.a)*.226;
    vec3 shaded=c*light*ao;
    float mirror=clamp(refl.y*.5+.5,0.,1.);
    shaded+=mix(vec3(.045,.032,.021),vec3(.089,.123,.17),mirror)*(.53+.47*fresnel)*(1.-rough)*ao;
    shaded+=(spec*shadow*vec3(1.,.851,.66)*.475+spec2*vec3(.45,.774,1.)*.30)*(1.-rough*.71);
    shaded+=(vec3(.264,.463,.573)*rim+vec3(.136,.157,.19)*sky)*fresnel*(1.-rock*.56);
    if(rock<.5){
      // A low horizon reflection on brushed steel, broken up by the grain.
      float brushed=.48+.52*grain.r;
      float line=1.-smoothstep(.015,.21,abs(refl.y+.14*refl.x-.032));
      vec3 horizon=mix(vec3(1.,.65,.34),vec3(.32,.74,1.),smoothstep(-.9,.6,refl.x));
      float polish=clamp(1.5-max(c.r,max(c.g,c.b)),0.,1.);
      shaded+=horizon*line*brushed*(.106+fresnel*.29)*ao*polish;
      // Blue local bounce from the central ion column falls off with distance.
      vec3 fromCore=vec3(0.,1.58,0.)-vPos;
      float distSq=dot(fromCore,fromCore)+.083;
      float spill=max(.0,dot(N,fromCore*inversesqrt(distSq))+.24);
      if(thumb<.5)shaded+=vec3(.015,.125,.17)*spill/(.17+distSq);
      shaded*=1.-min(.133,max(shaded.r,max(shaded.g,shaded.b))*.119)*smoothstep(.58,1.25,length(shaded));
    }
    if(vGlow>.01){
      vec3 emission=vColor*(.94+vGlow*.38)+.037*vGlow;
      shaded=mix(shaded,emission,clamp(vGlow*1.61,0.,1.));
    }
    if(thumb<.5) {
      float m=field(vPos.xz).r;
      shaded=mix(vec3(.065,.118,.155),shaded,smoothstep(.13,.725,m));
    }
    if(ghost>.0) {
      float scan=sin(vPos.y*223.-tm*6.)*.075;
      shaded=mix(shaded,ghostTint,.53+scan)+fresnel*.27;
    }
    gl_FragColor=vec4(shaded,ghost>.0?.72:1.);
  }
`

// Strategic zoom. Retain the sun, material colours, glow and contact with
// the shadow map. Micro scratches and the specular environment are subpixel.
export const miniatureFS=`
  varying vec3 vColor;
  varying float vGlow;
  varying vec3 vPos;
  varying vec3 vNormal;
  uniform vec3 eye,sun;
  uniform mat4 lightMatrix;
  uniform sampler2D uShadow;
  uniform float shadowOn;
  void main(){
    vec3 n=normalize(vNormal);
    vec3 p=(lightMatrix*vec4(vPos+n*.025,1.)).xyz*.5+.5;
    float shadow=1.;
    if(shadowOn>.5 && min(p.x,p.y)>.0 && max(p.x,p.y)<1.){
      shadow=mix(.14,1.,step(p.z-.00043,texture2D(uShadow,p.xy).r));
    }
    float sky=n.y*.5+.5;
    float lambert=max(0.,dot(sun,n))*shadow;
    vec3 ambient=mix(vec3(.14,.181,.235),vec3(.524,.632,.767),sky)*(.66+.34*shadow);
    float rim=max(0.,dot(n,vec3(.413,.393,-.822)));
    vec3 lighting=ambient+vec3(.915,.706,.50)*lambert+vec3(.154,.21,.29)*rim;
    float highlight=max(0.,dot(n,normalize(eye+sun)));
    highlight*=highlight;highlight*=highlight;highlight*=highlight;
    float fresnel=1.-clamp(dot(eye,n),0.,1.);
    float ao=.67+.33*smoothstep(.027,.54,vPos.y);
    vec3 shaded=vColor*lighting*ao+vec3(.028,.041,.058);
    shaded+=vec3(.38,.318,.25)*highlight*highlight*highlight*highlight*shadow;
    shaded+=vec3(.19,.32,.4)*fresnel*fresnel*fresnel*(.6+rim);
    vec3 emission=vColor*(.94+vGlow*.38)+.037*vGlow;
    gl_FragColor=vec4(mix(shaded,emission,clamp(vGlow*1.61,0.,1.)),1.);
  }
`

export const groundVS=`
  varying vec3 vPos;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vPos=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`

export const groundFS=lightGLSL+`
  varying vec3 vPos;
  uniform float gridStrength,academy,desert,boundary;
  uniform vec3 eye;
  vec2 rot(vec2 v) {return mat2(.797,.604,-.604,.797)*v;}
  void main(){
    vec2 p=vPos.xz;
    vec4 f=field(p);
    float edge=boundary-max(abs(p.x),abs(p.y));
    float visibility=f.r*smoothstep(-.65,.45,edge);
    vec3 fog=dust(p)*.72;
    if(desert>.5)fog=mix(vec3(.053,.041,.077),vec3(.53,.298,.18),fog.b*2.15);
    if(academy>.5){
      vec2 q=vec2(4.5,8.5)-abs(p-vec2(0.,-6.));
      float board=min(q.x,q.y);
      float edgeAA=max(.015,length(fwidth(p))*.6);
      visibility*=smoothstep(-edgeAA,edgeAA,board);
      fog*=.62+.38*smoothstep(-.8,-.25,board);
      if(board<0.){
        float ticks=step(.88,fract((q.x<q.y?p.y:p.x)+.44));
        float line=1.-smoothstep(.016,.016+edgeAA,abs(board+.03));
        float trim=(1.-smoothstep(.015,.015+edgeAA,abs(board+.15)))*ticks;
        float halo=exp(board*5.);
        vec3 tint=mix(vec3(.17,.64,.82),vec3(1.,.28,.11),smoothstep(12.,14.,-p.y));
        gl_FragColor=vec4(fog+tint*(line*.67+halo*.13+trim*.88),1.);
        return;
      }
    }
    if(visibility<.02){
      gl_FragColor=vec4(fog,1.);
      return;
    }
    vec4 continent=texture2D(uGeo,rot(p)*.022+vec2(.192,.307));
    vec4 hills=texture2D(uGeo,p*.086);
    vec4 noise=texture2D(uGeo,rot(p)*.309);
    vec4 grit=texture2D(uGeo,p*.778);
    vec4 fracture=texture2D(uGeo,p*.064+(noise.rg-.5)*.006);
    float stone=clamp(hills.r*.97+.44*continent.r+noise.r*.37-.38,.0,1.);
    float rust=smoothstep(.43,.88,continent.r+hills.r*.53-.184);
    vec3 soil=mix(vec3(.171,.216,.27),vec3(.33,.38,.415),stone);
    soil=mix(soil,vec3(.399,.322,.262),rust*.66);
    // Dry riverbeds, gravel, fractured slabs and fine sand.
    float rockMix=smoothstep(.2,.68,noise.r*.45+hills.r*.63);
    vec2 bump=(noise.gb-.5)*.84+(grit.gb-.5)*.63+(hills.gb-.5)*.95;
    float detail=(.49-hills.r)*.16+(noise.r-.5)*.183+(grit.r-.5)*.12;
    float crack=(1.-fracture.a)*smoothstep(.12,.63,noise.r)*(1.-rockMix*.67);
    float sand=pow(max(.01,noise.r),2.)*.097;
    soil+=detail+vec3(.92,.82,.63)*sand;
    soil*=1.-.38*crack;
    if(desert>.5){
      // Long leeward crests and cross-wind ripples at three scales.
      float v=p.x*.47+p.y*.87;
      float swale=sin(v*1.41+continent.g*4.7+hills.g*.97);
      float ridge=pow(.5+.5*swale,2.5);
      float ripple=sin(v*23.+hills.r*16.+noise.r*1.93);
      float fine=1.-smoothstep(.04,.16,length(fwidth(p)));
      soil=mix(vec3(.544,.293,.142),vec3(.928,.691,.394),clamp(.22+ridge*.43+stone*.49,0.,1.));
      soil+=vec3(1.,.74,.52)*(detail*.69+ripple*.031*fine+sin(v*4.+noise.b)*.022);
      soil*=1.-crack*.12;
      bump=bump*.54+vec2(.11,.213)*(cos(v*1.41+continent.g*4.7)+ripple*.39*fine);
    }
    // Dusty square foundation plating and concentric service apron.
    vec2 local=abs(fract(p+.5)-.5);
    float slab=hash(floor(p+.5));
    float built=smoothstep(.26,.86,f.a+noise.r*.213);
    vec3 plate=mix(vec3(.24,.299,.359),vec3(.349,.388,.417),slab);
    plate+=detail*.83;
    float d=max(local.x,local.y);
    float border=smoothstep(.452,.485,d);
    plate*=1.-border*.46;
    plate*=1.-.21*smoothstep(.746,.799,local.x+local.y);
    float line=length(p);
    float track=1.-smoothstep(.012,.039,abs(line-1.975));
    float notch=step(.59,fract(atan(p.y,p.x)*7.64));
    plate=mix(plate,vec3(.66,.619,.434),track*notch*.7);
    // Recessed fasteners on the chamfered landing plates. Small markings
    // fade out when the camera is high enough to make them sub-pixel.
    float closeUp=1.-smoothstep(.012,.026,length(fwidth(p)));
    float stud=length(local-vec2(.384));
    float rimBolt=smoothstep(.020,.029,stud)*(1.-smoothstep(.034,.044,stud));
    plate+=vec3(.077,.084,.091)*closeUp*rimBolt;
    plate*=1.-.61*(1.-smoothstep(.012,.026,stud))*closeUp;
    float stripe=1.-smoothstep(.001,.014,abs(d-.429));
    plate+=vec3(.036,.051,.064)*stripe*closeUp;
    float radial=1.-smoothstep(.005,.014,abs(line-1.881));
    plate*=1.-radial*.51;
    float dock=step(.36,fract((atan(p.y,p.x)+.159)*3.82))*(1.-smoothstep(.007,.024,abs(line-1.851)));
    plate+=vec3(.035,.071,.099)*dock;
    if(desert>.5)plate=mix(plate,vec3(.651,.464,.321)*(.79+slab*.25),.43);
    soil=mix(soil,plate,built*.895);
    bump*=mix(1.,.43,built)*(.37+.44*rockMix);
    vec3 N=normalize(vec3(-bump.x,1.,-bump.y));
    float shadow=shadowAt(vPos,vec3(0.,1.,0.));
    float light=clamp(dot(sun,N),0.,1.0)*shadow;
    vec3 ambient=vec3(.43,.556,.711);
    vec3 c=soil*(ambient+vec3(.96,.737,.516)*light);
    float moist=pow(max(dot(normalize(sun+eye),N),0.),22.);
    c+=vec3(.127,.127,.138)*moist*light*(.28+rockMix);
    c*=vec3(.275,.325,.39)+vec3(.725,.675,.61)*f.g;
    float l=length(p);
    c+=vec3(.012,.115,.183)*exp(-max(l-1.16,0.)*1.83);
    // Acid pools share the same occupancy map as movement.
    float water=f.b+(hills.r-.5)*.46+(noise.r-.5)*.29;
    if(f.b>.0){
      float ripple=texture2D(uGeo,p*.09+vec2(tm*.009,tm*.006)).r;
      float shore=smoothstep(.19,.36,water)*(1.-smoothstep(.37,.56,water));
      vec3 pool=mix(vec3(.187,.504,.47),vec3(.046,.194,.232),smoothstep(.31,1.,water))*mix(.73,1.36,ripple);
      vec4 caustic=texture2D(uGeo,p*.131+(noise.gb-.5)*.018+vec2(-.002,.003)*tm);
      float film=(1.-caustic.a)*(.34+.39*noise.r)*smoothstep(.33,.79,water);
      pool+=vec3(.058,.148,.106)*(film+smoothstep(.53,.71,hills.r*noise.r+.217));
      pool+=vec3(.092,.182,.169)*pow(abs(caustic.g-.5)*1.86,4.);
      if(desert>.5){
        pool=mix(vec3(.27,.83,.718),vec3(.044,.287,.362),smoothstep(.36,.94,water))*(.66+ripple*.72);
        pool+=vec3(.12,.45,.42)*film+vec3(.09,.16,.15)*pow(abs(caustic.g-.5)*1.91,4.);
        c=mix(c,vec3(.251,.45,.19),shore*.74);
      }
      c=mix(c,pool,smoothstep(.27,.385,water));
      c+=shore*mix(vec3(.156,.371,.226),vec3(.163,.236,.067),desert);
    }
    // Analytically antialiased tile edges and etched surveying crosshairs.
    vec2 a=abs(fract(p)-.5);
    vec2 fw=max(fwidth(p),vec2(.0001));
    vec2 onLine=1.-smoothstep(vec2(0.),fw*1.13,a);
    float grid=max(onLine.x,onLine.y);
    float joint=(1.-smoothstep(.034,.065,max(a.x,a.y)))*grid;
    float mixIn=gridStrength*(grid*.258+joint*.58)*(.66+f.g*.34);
    c=mix(c,mix(vec3(.55,.84,.946),vec3(.221,.333,.384),desert),mixIn*(1.+desert*.6));
    float mist=clamp((hills.r-.52)*.59+(noise.r-.5)*.25,-.24,.24);
    float sight=smoothstep(.061,.874,visibility+mist*(1.-visibility)*1.38);
    float halo=pow(1.-abs(sight*2.-1.),2.);
    fog+=vec3(.095,.169,.195)*halo*(hills.r+.12);
    c=mix(fog,c,sight);
    gl_FragColor=vec4(c,1.);
  }
`

export const skyVS=`
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
}
`

const blurCommon=`
  uniform sampler2D tex;
  uniform vec2 axis;
  varying vec2 vUv;
  vec3 getColor(vec2 p){
    vec3 c=texture2D(tex,p).rgb;
    #ifdef FILTER
      float peak=max(c.r,max(c.g,c.b));
      c*=smoothstep(.76,1.,peak);
    #endif
    return c;
  }
  void main(){
    vec3 c=getColor(vUv)*.227027;
    c+=(getColor(vUv+axis*1.384615)+getColor(vUv-axis*1.384615))*.316216;
    c+=(getColor(vUv+axis*3.230769)+getColor(vUv-axis*3.230769))*.070270;
    gl_FragColor=vec4(c,1.);
  }
`
const grade=`
  uniform sampler2D tex;
  uniform sampler2D glow;
  uniform sampler2D viewDepth;
  uniform vec3 view;
  uniform vec2 texel;
  varying vec2 vUv;
  float depthAt(vec2 p){
    return -texture2D(viewDepth,p).r*view.z;
  }
  // Orthographic depth is linear. Keep all offsets in world units so creases
  // remain attached to the same bolts and hull panels throughout a zoom.
  float contact(){
    if(view.z<=0.)return 0.;
    float z=depthAt(vUv);
    vec2 pitch=texel*view.xy;
    float l=z-depthAt(vUv-vec2(texel.x,0.));
    float r=depthAt(vUv+vec2(texel.x,0.))-z;
    float b=z-depthAt(vUv-vec2(0.,texel.y));
    float t=depthAt(vUv+vec2(0.,texel.y))-z;
    vec2 slope=vec2(abs(l)<abs(r)?l:r,abs(b)<abs(t)?b:t);
    vec3 n=normalize(vec3(-slope/pitch,1.));
    vec2 dir=vec2(.866,.5);
    float ao=0.;
    float span=clamp(pitch.x*13.,.164,.345);
    for(int j=0;j<12;j++){
      float k=(float(j)+.93)/12.;
      vec2 offset=floor(dir*(k*span)/pitch+.5)*texel;
      vec3 ray=vec3(view.xy*offset,depthAt(vUv+offset)-z);
      float lengthSq=dot(ray,ray);
      float weight=max(0.,1.-lengthSq*5.2);
      ao+=max(0.,dot(ray,n)-.0045)*inversesqrt(lengthSq+.0008)*weight;
      dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    }
    return min(.48,ao*.121);
  }
  void main(){
    vec3 c=texture2D(tex,vUv).rgb;
    vec3 bloom=texture2D(glow,vUv).rgb;
    float shadow=contact()*(1.-smoothstep(.73,1.,max(c.r,max(c.g,c.b)))*.83);
    c*=1.-shadow*vec3(1.,.94,.87);
    float luma=dot(c,vec3(.299,.587,.114));
    c=mix(vec3(luma),c,1.095);
    c=(c-.31)*1.035+.31;
    c+=bloom*.315*(1.-c*.68);
    vec2 k=(vUv-.5)*1.65;
    float vignette=1.-.286*pow(dot(k,k),1.38);
    c*=vignette;
    c+=vec3(.003,.008,.013);
    gl_FragColor=vec4(c,1.);
  }
`
export class PostFX {
  constructor(renderer,samples=4){
    this.renderer=renderer
    this.main=new T.WebGLRenderTarget(1,1,{samples,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
    this.a=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    this.b=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2))
    this.quad.frustumCulled=false
    const make=(fragmentShader,input,defines={})=>new T.ShaderMaterial({
      uniforms:{tex:{value:input.texture},glow:{value:this.b.texture},axis:{value:new T.Vector2()}},
      vertexShader:skyVS,fragmentShader,defines,depthTest:false,depthWrite:false
    })
    this.h=make(blurCommon,this.main,{FILTER:1})
    this.v=make(blurCommon,this.a)
    this.grade=make(grade,this.main)
    Object.assign(this.grade.uniforms,{
      viewDepth:{value:this.main.depthTexture},
      view:{value:new T.Vector3()},
      texel:{value:new T.Vector2()}
    })
  }
  resize(w,h){
    this.main.setSize(w,h)
    this.grade.uniforms.texel.value.set(1/w,1/h)
    const x=Math.ceil(w/3),y=Math.ceil(h/3)
    this.a.setSize(x,y)
    this.b.setSize(x,y)
    this.h.uniforms.axis.value.set(1.2/x,0)
    this.v.uniforms.axis.value.set(0,1.2/y)
  }
  render(scene,camera) {
    const r=this.renderer
    const extent=this.grade.uniforms.view.value
    if(camera.isPerspectiveCamera)extent.set(0,0,0)
    else extent.set(camera.right-camera.left,camera.top-camera.bottom,camera.far-camera.near)
    r.setRenderTarget(this.main)
    r.render(scene,camera)
    this.quad.material=this.h
    r.setRenderTarget(this.a)
    r.render(this.quad,this.camera)
    this.quad.material=this.v
    r.setRenderTarget(this.b)
    r.render(this.quad,this.camera)
    this.quad.material=this.grade
    r.setRenderTarget(null)
    r.render(this.quad,this.camera)
  }
}

// Software WebGL is primarily limited by triangle rasterization and shading.
// Cache the lit, static world and its exact depth. Moving parts, cars, enemies,
// fog wisps, placement overlays and beams still depth-test against that world.
export class StaticPass {
  constructor(scene,samples=4){
    const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
    this.target=new T.WebGLRenderTarget(1,1,{samples,depthTexture})
    const material=new T.ShaderMaterial({
      vertexShader:skyVS,
      fragmentShader:`
        varying vec2 vUv;
        uniform sampler2D colorMap;
        uniform sampler2D zMap;
        void main(){
          gl_FragColor=texture2D(colorMap,vUv);
          gl_FragDepth=texture2D(zMap,vUv).x;
        }
      `,
      uniforms:{colorMap:{value:this.target.texture},zMap:{value:depthTexture}},
      depthWrite:true,depthFunc:T.AlwaysDepth
    })
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
    this.quad.frustumCulled=false
    this.quad.renderOrder=-200
    this.quad.visible=false
    this.dirty=true
    scene.add(this.quad)
  }
  bind(enabled,renderer,scene,camera){
    this.quad.visible=enabled
    camera.layers.set(0)
    if(!enabled){
      camera.layers.enable(3)
      this.dirty=true
      return
    }
    if(!this.dirty)return
    const canvas=renderer.domElement
    this.target.setSize(canvas.width,canvas.height)
    camera.layers.set(3)
    renderer.setRenderTarget(this.target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    camera.layers.set(0)
    this.dirty=false
  }
}
