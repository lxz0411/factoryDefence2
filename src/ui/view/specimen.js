import * as T from 'three'
import {solidVS} from '../../view/shaders.js'

// A small, lazy turntable. Share the battle meshes without touching the
// battle renderer's camera, depth, shadow targets or simulation clock.
const specimenFS=`
  varying vec3 vColor;
  varying float vGlow;
  varying vec3 vPos;
  varying vec3 vNormal;
  void main(){
    vec3 n=normalize(vNormal);
    vec3 v=normalize(cameraPosition-vPos);
    vec3 l=normalize(vec3(.42,.93,.48));
    float side=max(dot(n,normalize(vec3(-.8,.26,-.5))),0.);
    float sun=max(dot(n,l),0.);
    float spec=pow(max(dot(n,normalize(v+l)),0.),33.);
    float edge=pow(1.-clamp(dot(v,n),0.,1.),3.);
    vec3 lit=vColor*(vec3(.44,.49,.58)+.69*sun+vec3(.68,.36,.23)*side);
    lit+=spec*.28+edge*vec3(.12,.18,.21)+vec3(.39,.12,.05)*side*side*side;
    gl_FragColor=vec4(mix(lit,vColor*(1.+vGlow*.39),clamp(vGlow*1.6,0.,1.)),1.);
  }
`

export class Specimen {
  constructor(world){
    this.world=world
    this.host=null
    this.angle=0
    this.last=0
  }
  init(){
    if(this.renderer)return
    const r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'})
    r.setClearColor(0,0)
    r.setSize(600,400,false)
    r.domElement.setAttribute('aria-hidden','true')
    this.renderer=r
    this.material=new T.ShaderMaterial({vertexShader:solidVS,fragmentShader:specimenFS})
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1.5,1.5,1,-1,.01,60)
    const canvas=r.domElement
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0)return
      this.drag={id:e.pointerId,x:e.clientX,angle:this.angle}
      canvas.setPointerCapture(e.pointerId)
    })
    canvas.addEventListener('pointermove',e=>{
      if(!this.drag||e.pointerId!==this.drag.id)return
      this.angle=this.drag.angle+(e.clientX-this.drag.x)*5/canvas.getBoundingClientRect().width
      this.rest=performance.now()+3000
      this.dirty=true
    })
    canvas.addEventListener('lostpointercapture',()=>{this.drag=null})
    canvas.addEventListener('webglcontextlost',()=>this.host?.classList.remove('live'))
    canvas.addEventListener('webglcontextrestored',()=>{this.dirty=true})
  }
  show(host){
    this.drag=null
    this.host=host
    if(!host||this.unavailable)return
    try{
      this.init()
      const type=host.dataset.specimen
      this.scene.clear()
      const group=new T.Group()
      for(const prefix of ['bug-','leg1','leg-1']){
        const geometry=this.world.geometry.get(prefix+type)
        if(!geometry)throw Error('Missing specimen geometry '+type)
        group.add(new T.Mesh(geometry,this.material))
      }
      const bounds=new T.Box3().setFromObject(group)
      const center=bounds.getCenter(new T.Vector3())
      group.position.copy(center).multiplyScalar(-1)
      // Fit the swept envelope of the vertices. Long tails and spines
      // stay inside the preview at every angle.
      let radius=.01
      const v=new T.Vector3()
      for(const mesh of group.children){
        const p=mesh.geometry.getAttribute('position')
        for(let j=0;j<p.count;j++){
          v.fromBufferAttribute(p,j).sub(center)
          const reach=Math.hypot(v.x,v.z)
          radius=Math.max(radius,reach*.98,Math.abs(v.y)*1.06+reach*.58)
        }
      }
      group.scale.setScalar(1/radius)
      group.position.multiplyScalar(group.scale.x)
      this.scene.add(group)
      this.angle=-.57
      this.last=0
      this.rest=performance.now()+450
      this.dirty=true
      host.append(this.renderer.domElement)
      this.draw(performance.now(),true)
    }catch(error){
      // The static atlas is already visible on devices with no spare context.
      this.unavailable=true
      this.host=null
      console.warn('图鉴已使用静态模型预览',error)
    }
  }
  draw(now,reduced){
    if(!this.host||!this.host.isConnected)return
    const motion=!this.drag&&!reduced&&now>this.rest
    if(!this.dirty&&(!motion||now-this.last<32))return
    if(motion)this.angle+=Math.min(now-this.last,60)*.00034
    this.last=now
    this.dirty=false
    this.camera.position.set(Math.sin(this.angle)*6,3.28,Math.cos(this.angle)*6)
    this.camera.lookAt(0,0,0)
    this.renderer.render(this.scene,this.camera)
    if(!this.renderer.getContext().isContextLost())this.host.classList.add('live')
  }
}
