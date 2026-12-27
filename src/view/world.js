import * as T from 'three'
import {X,Z,idOf,R,GRID as SIZE,HOME,isElite,isBoss,CORE,inside,random,clamp,ORES,BUGS,TYPES,ORDER,CLEARABLE} from '../game/data.js'
import {TAU,PI,meshKit,P} from './kit.js'
import {reactor,plasma,gyro,drone,matrixRail,matrixSocket} from './core.js'
import {ownerOf,moduleArt,gradeBand,scaffold,previewKeys} from './specializations.js'
import {sandstone,oasis,outpost,sandScatter,windSheet} from './desert.js'
import {droneDestination} from '../game/structures.js'
import {units,upgradeRing,depotCargo,medic,destroyed} from './buildings.js'
import {ridge,deposit,cache,nest,wreck,waste} from './environment.js'
import {carapace,claws} from './swarm.js'
import {geologyTexture,fieldTexture} from './textures.js'
import {solidVS,solidFS,miniatureFS,groundVS,groundFS,PostFX,StaticPass} from './shaders.js'
import {FX} from './fx.js'
import {Subsurface,pipeArt,PIPE_PLANE} from './transport.js'
import {FogVolume} from './fog.js'
import {towerSteps} from '../game/skills.js'

const dummy=new T.Object3D()
const tint=new T.Color()
// Relics in the opening basin form connected wreck sites. More distant
// ruins use the same parts with seed-driven orientations.
const relics=new Map([
  [idOf(-6,-2),[4,0]],[idOf(-5,-2),[3,.76]],[idOf(-6,-3),[1,.96]],
  [idOf(-2,5),[0,1.32]],[idOf(-2,6),[2,-.25]],[idOf(-1,6),[3,.08]],
  [idOf(6,-1),[5,.82]],[idOf(6,-2),[2,-.21]],[idOf(7,-1),[1,-.38]]
])

class Batch {
  constructor(scene,geometry,material,limit,shadow=false,colors=false) {
    this.mesh=new T.InstancedMesh(geometry,material,limit)
    this.mesh.count=0
    this.mesh.frustumCulled=false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.colors=colors
    if(colors)this.mesh.setColorAt(0,tint.setRGB(1,1,1))
    if(shadow)this.mesh.layers.enable(2)
    scene.add(this.mesh)
    this.max=limit
  }
  begin(){this.mesh.count=0}
  selectable(i,...params){
    if(this.mesh.count>=this.max)return
    const ids=this.mesh.userData.cells??=[]
    ids[this.mesh.count]=i
    this.add(...params)
  }
  add(x,y,z,yaw=0,scale=1,pitch=0,roll=0,color=null){
    const i=this.mesh.count
    if(i>=this.max)return
    dummy.position.set(x,y,z)
    dummy.rotation.set(pitch,yaw,roll,'YXZ')
    dummy.scale.setScalar(scale)
    dummy.updateMatrix()
    this.mesh.setMatrixAt(i,dummy.matrix)
    if(this.colors)this.mesh.setColorAt(i,color||tint.setRGB(1,1,1))
    this.mesh.count++
  }
  end(){
    const m=this.mesh
    m.visible=m.count>0
    if(!m.visible)return
    if(m.userData.cells)m.boundingSphere=null
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0,16*m.count)
    m.instanceMatrix.needsUpdate=true
    if(this.colors){
      m.instanceColor.clearUpdateRanges()
      m.instanceColor.addUpdateRange(0,3*m.count)
      m.instanceColor.needsUpdate=true
    }
  }
}

export class World{
  constructor(canvas,game,settings={}) {
    this.canvas=canvas
    this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',premultipliedAlpha:true})
    const gl=this.renderer.getContext()
    const dbg=gl.getExtension('WEBGL_debug_renderer_info')
    this.software=dbg && /swiftshader|llvmpipe|software/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
    this.renderer.setClearColor(0x040c14,1)
    this.renderer.info.autoReset=false
    this.scene=new T.Scene()
    this.camera=new T.OrthographicCamera(-1,1,1,-1,.1,150)
    this.picker=new T.Raycaster()
    this.picker.layers.enable(3)
    this.right=new T.Vector3()
    this.up=new T.Vector3()
    this.eye=new T.Vector3()
    this.focusX=0
    this.focusZ=0
    this.zoom=1
    this.yaw=.54
    this.pitch=.936
    this.t=0
    this.geometry=new Map()
    this.statics=new Map()
    this.dynamic=new Map()
    this.rotatingParts=[]
    this.animatedSites=[]
    this.yaws=new Map()
    this.pop=new Map()
    this.kick=new Map()
    this.assets={}
    this.shadowSize=this.software?1536:3072
    const light=new T.Vector3(-.82,1.08,.10).normalize()
    const size=this.shadowSize
    this.shadowTarget=new T.WebGLRenderTarget(size,size,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    this.shadowTarget.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
    this.shadowMat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
    this.shadowCam=new T.OrthographicCamera(-22,22,22,-22,.1,95)
    this.shadowCam.position.copy(light).multiplyScalar(46)
    this.shadowCam.lookAt(0,0,0)
    this.shadowCam.layers.set(2)
    this.shadowCam.updateMatrixWorld()
    const lightMatrix=new T.Matrix4().multiplyMatrices(this.shadowCam.projectionMatrix,this.shadowCam.matrixWorldInverse)
    const tex=geologyTexture()
    this.u={
      uGeo:{value:tex},uField:{value:fieldTexture(game)},tm:{value:0},
      uShadow:{value:this.shadowTarget.depthTexture},sun:{value:light},lightMatrix:{value:lightMatrix},
      pixel:{value:1/size},shadowOn:{value:1},thumb:{value:0},eye:{value:this.eye},
      desert:{value:0},boundary:{value:R+.5},academy:{value:0},gridStrength:{value:1},ghost:{value:0},ghostTint:{value:new T.Vector3(.087,.86,.93)}
    }
    this.solid=new T.ShaderMaterial({uniforms:this.u,vertexShader:solidVS,fragmentShader:solidFS})
    this.miniature=new T.ShaderMaterial({uniforms:this.u,vertexShader:solidVS,fragmentShader:miniatureFS})
    this.ghost=new T.ShaderMaterial({
      uniforms:{...this.u,ghost:{value:1}},vertexShader:solidVS,fragmentShader:solidFS,
      transparent:true,depthWrite:false
    })
    this.ground=new T.Mesh(new T.PlaneGeometry(200,200).rotateX(-PI/2),new T.ShaderMaterial({uniforms:this.u,vertexShader:groundVS,fragmentShader:groundFS}))
    this.ground.layers.set(3)
    this.scene.add(this.ground)
    this.wind=windSheet(this)
    this.scene.add(this.wind)
    this.fog=new FogVolume(this)
    this.post=new PostFX(this.renderer,this.software?0:4)
    this.staticPass=new StaticPass(this.scene)
    this.fx=new FX(this.scene,tex)
    this.construct()
    this.thumbnails=this.createThumbs()
    this.updateQuality(settings)
    this.reset(game)
  }

  geo(key,fn){
    if(!this.geometry.has(key)) this.geometry.set(key,meshKit(fn))
    return this.geometry.get(key)
  }
  mesh(k,fn,shadow=true){
    const m=new T.Mesh(this.geo(k,fn),this.solid)
    if(shadow)m.layers.enable(2)
    this.scene.add(m)
    return m
  }
  rotating(key,fn,limit=256){
    const near=this.geo(key,fn),far=meshKit(fn,true)
    const batch=new Batch(this.scene,near,this.solid,limit,true)
    this.dynamic.set(key,batch)
    this.rotatingParts.push({mesh:batch.mesh,near,far})
  }
  construct(){
    this.hq=this.mesh('forge',reactor)
    this.hq.layers.disable(0)
    this.hq.layers.enable(3)
    this.orb=this.mesh('plasma',plasma)
    this.orb.position.y=1.842
    this.rotor=this.mesh('gyro',gyro)
    for(const m of [this.hq,this.orb,this.rotor])m.userData.cell=HOME
    this.rotor.position.y=1.386
    this.matrixRail=this.mesh('matrixRail',matrixRail,false)
    this.matrixRail.position.y=1.633
    this.matrixRail.userData.cell=HOME
    this.dynamic.set('matrix',new Batch(this.scene,this.geo('matrix',matrixSocket),this.solid,SIZE*SIZE))
    this.dynamic.set('medic',new Batch(this.scene,this.geo('medic',medic),this.solid,SIZE*SIZE*3))
    this.haulers=[this.mesh('drone',drone,false),this.mesh('drone',drone,false)]
    this.unitArt={}
    this.ghosts={}
    for(const [key,u] of Object.entries(units)) {
      const base=this.geo(key,u.base)
      const top=u.top?this.geo(key+'-top',u.top):null
      this.unitArt[key]={base,top}
      const group=new T.Group()
      group.add(new T.Mesh(base,this.ghost))
      if(top){
        const m=new T.Mesh(top,this.ghost)
        m.position.set(...u.offset)
        group.add(m)
      }
      this.scene.add(group)
      this.ghosts[key]=group
      group.visible=false
      this.staticBatch(key,u.base,TYPES[key].group===2?SIZE*SIZE:256)
      if(top)this.rotating(key+'-top',u.top)
    }
    for(const ore of Object.keys(ORES)){
      if(ore==='titanium')continue
      const key='mine-'+ore
      this.staticBatch(key,g=>units.mine.base(g,ore),80)
      this.rotating(key+'-top',g=>units.mine.top(g,ore),80)
    }
    for(const type of Object.keys(BUGS))for(const low of [false,true]){
      if(low&&(isElite(type)||isBoss(type)))continue
      const limit=isBoss(type)?1:isElite(type)?16:860
      const key=(low?'far-':'')+type
      const body=this.geo('bug-'+key,k=>carapace(k,type,low))
      const material=low?this.miniature:this.solid
      this.dynamic.set('bug-'+key,new Batch(this.scene,body,material,limit,false,true))
      for(const s of [-1,1]){
        const legs=this.geo('leg'+s+key,k=>claws(k,type,s,low))
        this.dynamic.set('leg'+s+key,new Batch(this.scene,legs,material,limit))
      }
    }
    for(const id of Object.keys(ownerOf)){
      this.rotating('mod-'+id,g=>moduleArt(g,id))
    }
    this.staticBatch('scaffold',scaffold,SIZE*SIZE,false)
    for(let j=2;j<=TYPES.arc.maxLevel;j++){
      this.staticBatch('grade'+j,g=>gradeBand(g,j),580,false)
    }
    this.wallPlan=new Batch(this.scene,this.unitArt.wall.base,this.ghost,SIZE*SIZE)
    for(const lv of [2,3]){
      this.staticBatch('level'+lv,g=>upgradeRing(g,lv),SIZE*SIZE,false)
    }
  }
  createThumbs(){
    const r=this.renderer
    const W=224,H=168,cols=9
    const items=[...ORDER,'pipe','core',...Object.keys(ORES),...Object.keys(BUGS),...previewKeys]
    const rows=Math.ceil(items.length/cols)
    r.setSize(W*cols,H*rows,false)
    r.setClearColor(0x000000,0)
    r.setScissorTest(true)
    this.u.thumb.value=1
    const scene=new T.Scene()
    const cam=new T.OrthographicCamera(-1,1,1,-1,.1,30)
    const thumbnails={}
    for(const [index,key] of items.entries()){
      const parts=key.split('-')
      const type=ownerOf[parts[0]]||key
      const art=this.unitArt[type]
      if(art){
        scene.add(new T.Mesh(art.base,this.solid))
        if(art.top){
          const top=new T.Mesh(art.top,this.solid)
          top.position.set(...units[type].offset)
          if(TYPES[type].resource)top.rotation.y=.34
          if(key==='beacon')top.rotation.y=.15
          scene.add(top)
          if(type!==key)for(const id of parts){
            const module=new T.Mesh(this.geometry.get('mod-'+id),this.solid)
            module.position.copy(top.position)
            module.rotation.copy(top.rotation)
            scene.add(module)
          }
        }
      }else if(key==='pipe'){
        scene.add(new T.Mesh(this.geo('pipe',pipeArt),this.solid))
      }else if(key==='core'){
        for(const source of [this.hq,this.orb,this.rotor]){
          const part=new T.Mesh(source.geometry,this.solid)
          part.position.copy(source.position)
          scene.add(part)
        }
      }else if(ORES[key]){
        scene.add(new T.Mesh(this.geo('deposit'+key,g=>deposit(g,key,178123)),this.solid))
      }else{
        for(const k of ['bug-','leg1','leg-1']){
          scene.add(new T.Mesh(this.geometry.get(k+key),this.solid))
        }
      }
      this.eye.set(-.64,.64,1).normalize()
      cam.position.copy(this.eye).multiplyScalar(8)
      cam.lookAt(0,0,0)
      cam.updateMatrixWorld()
      const bounds=new T.Box3(),v=new T.Vector3()
      scene.updateMatrixWorld()
      for(const piece of scene.children){
        const p=piece.geometry.attributes.position
        for(let j=0;j<p.count;j++){
          v.fromBufferAttribute(p,j).applyMatrix4(piece.matrixWorld).applyMatrix4(cam.matrixWorldInverse)
          bounds.expandByPoint(v)
        }
      }
      const h=Math.max((bounds.max.x-bounds.min.x)*.75,bounds.max.y-bounds.min.y)*.539
      const mid=bounds.getCenter(v)
      cam.left=mid.x-h*4/3
      cam.right=mid.x+h*4/3
      cam.bottom=mid.y-h
      cam.top=mid.y+h
      cam.updateProjectionMatrix()
      const x=index%cols*W,y=(rows-1-Math.floor(index/cols))*H
      r.setViewport(x,y,W,H)
      r.setScissor(x,y,W,H)
      r.render(scene,cam)
      scene.clear()
    }
    // One readback of the entire equipment and bestiary atlas. This avoids
    // repeatedly stalling the GPU to export each preview from WebGL.
    const atlas=document.createElement('canvas')
    atlas.width=W*cols;atlas.height=H*rows
    atlas.getContext('2d',{willReadFrequently:true}).drawImage(this.canvas,0,0)
    const tile=document.createElement('canvas')
    tile.width=W;tile.height=H
    const ctx=tile.getContext('2d',{willReadFrequently:true})
    for(const [i,key] of items.entries()){
      ctx.clearRect(0,0,W,H)
      ctx.drawImage(atlas,i%cols*W,Math.floor(i/cols)*H,W,H,0,0,W,H)
      thumbnails[key]=tile.toDataURL()
    }
    r.setScissorTest(false)
    this.u.thumb.value=0
    r.setClearColor(0x040c14,1)
    return thumbnails
  }
  reset(game) {
    this.current=game
    this.u.desert.value=game.desert?1:0
    this.u.boundary.value=(game.radius??R)+.5
    this.medicPaths=new WeakMap()
    this.flights=[]
    this.u.academy.value=game.teaching?1:0
    this.revision=-1
    this.visionRevision=-1
    this.yaws.clear()
    this.pop.clear()
    this.kick.clear()
    this.fx.anim=[]
    this.refresh(game)
  }
  updateQuality(settings){
    this.quality=settings.quality||'auto'
    this.reduced=!!settings.reduced
    this.hqMode=this.quality==='high'||(this.quality==='auto'&&!this.software)
    this.midMode=this.quality!=='low'
    this.u.shadowOn.value=this.midMode?1:0
    this.shadowDirty=true
    this.resize()
  }
  resize(){
    const r=this.renderer
    const w=window.innerWidth,h=window.innerHeight
    this.width=w
    this.height=h
    const dpi=window.devicePixelRatio||1
    let ratio=this.hqMode?Math.min(dpi,1.75,Math.sqrt(3650000/(w*h))):Math.min(1,dpi)
    if(!this.midMode)ratio*=.79
    if(this.software&&this.quality==='auto')ratio*=Math.min(1,Math.sqrt(1160000/(w*h)))
    r.setPixelRatio(ratio)
    r.setSize(w,h,false)
    if(this.hqMode)this.post.resize(this.canvas.width,this.canvas.height)
    this.cameraUpdate()
  }

  cameraUpdate(){
    this.cameraMoved=true
    this.staticPass.dirty=true
    this.lastPick=null
    this.scale=Math.min(this.width/(this.width/this.height<.89?13.25:18.6),this.height/12.72)*this.zoom
    const sx=this.width/this.scale*.5,sy=this.height/this.scale*.5
    const cam=this.camera
    cam.left=-sx
    cam.right=sx
    cam.top=sy
    cam.bottom=-sy
    const ca=Math.cos(this.yaw),sa=Math.sin(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch)
    this.right.set(ca,0,-sa)
    this.up.set(-sa*sp,cp,-ca*sp)
    this.eye.set(sa*cp,sp,ca*cp)
    // At the pole a fixed world-up vector would lose the camera's yaw.
    cam.up.copy(this.up)
    cam.position.copy(this.eye).multiplyScalar(60).add(new T.Vector3(this.focusX,0,this.focusZ))
    cam.lookAt(this.focusX,0,this.focusZ)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  project(x,y,z) {
    const a=x-this.focusX,b=z-this.focusZ
    return {
      x:this.width*.5+(a*this.right.x+b*this.right.z)*this.scale,
      y:this.height*.5-(a*this.up.x+y*this.up.y+b*this.up.z)*this.scale
    }
  }
  unproject(px,py) {
    const u=(px-this.width*.5)/this.scale,v=(py-this.height*.5)/this.scale/Math.sin(this.pitch)
    return {x:this.focusX+this.right.x*u-this.right.z*v,z:this.focusZ+this.right.z*u+this.right.x*v}
  }
  tileAt(px,py,height=0) {
    const p=this.unproject(px,py+height*this.up.y*this.scale)
    const x=Math.round(p.x),z=Math.round(p.z)
    return inside(x,z,this.current?.radius??R)?idOf(x,z):null
  }
  pipeAt(px,py,g){
    const lower=this.tileAt(px,py,PIPE_PLANE),upper=this.tileAt(px,py)
    // Resolve ports at both elevations and in between. A cap projected onto
    // a neighbouring lower cell can still be acquired in a grazing view.
    const isPort=i=>i===HOME||TYPES[g.buildings.get(i)?.type]?.group===0||
      (CORE.includes(i)&&g.junctions?.has(i))
    const face=this.tileAt(px,py,PIPE_PLANE*.5)
    let best=.405*.405,hit
    for(const i of [lower,upper,face]){
      if(!isPort(i))continue
      const p=this.project(X(i),0,Z(i))
      const x=(px-p.x)/this.scale,y=(py-p.y)/this.scale,h=-PIPE_PLANE*this.up.y
      const d=x*x+Math.min(y*y,(y-h)**2)
      const score=Math.abs(x)<.185&&y>0&&y<h?Math.min(d,x*x+.026):d
      if(score<best){best=score;hit=i}
    }
    return hit??lower
  }
  // Ray-test the same meshes used on screen. Instanced equipment keeps a
  // parallel table of cell indices, so tilted views can hit roofs and barrels.
  surfaceAt(px,py){
    const prev=this.lastPick
    if(prev&&prev.x===px&&prev.y===py&&this.t-prev.t<.21)return prev.i
    const candidates=this.scene.children.filter(m=>m.visible&&(m.userData.cells||m.userData.cell!=null))
    this.picker.setFromCamera({x:px*2/this.width-1,y:1-py*2/this.height},this.camera)
    const hit=this.picker.intersectObjects(candidates,false)[0]
    const data=hit?.object.userData
    const i=data?.cell??data?.cells?.[hit.instanceId]??null
    this.lastPick={x:px,y:py,i,t:this.t}
    return i
  }
  onScreen(x,z,margin=0) {
    const dx=x-this.focusX,dz=z-this.focusZ
    return Math.abs(dx*this.right.x+dz*this.right.z)<=this.width/(2*this.scale)+margin&&
      Math.abs(dx*this.up.x+dz*this.up.z)<=this.height/(2*this.scale)+margin
  }
  panTo(x,z) {
    const radius=this.current?.radius??R
    this.focusX=clamp(x,-radius,radius)
    this.focusZ=clamp(z,-radius,radius)
    this.cameraUpdate()
  }
  pan(dx,dy) {
    const p=this.unproject(this.width*.5+dx,this.height*.5+dy)
    this.panTo(p.x,p.z)
  }
  orbit(yaw,pitch){
    this.yaw=(this.yaw+yaw)%TAU
    this.pitch=clamp(this.pitch+pitch,.485,Math.PI/2)
    this.cameraUpdate()
  }
  get topView(){return this.pitch===Math.PI/2}
  toggleTopView(){
    if(this.topView)this.pitch=this.lastTilt??.936
    else{
      this.lastTilt=this.pitch
      this.pitch=Math.PI/2
    }
    this.cameraUpdate()
  }
  zoomBy(factor,px=this.width*.5,py=this.height*.5) {
    const a=this.unproject(px,py)
    this.zoom=clamp(this.zoom*factor,.355,3.69)
    this.cameraUpdate()
    const b=this.unproject(px,py)
    this.panTo(this.focusX+a.x-b.x,this.focusZ+a.z-b.z)
  }
  passView(uiScale){
    const units=this.width/uiScale,height=this.height/uiScale
    const portrait=units<770
    const nav=portrait?133:76
    const narrow=this.width/this.height<.95
    const dock=portrait?(height<1120?390:500):narrow?430:height<762?162:236
    const available=Math.max(270,height-nav-dock)
    // Fit the straight passage north-up. Leave room below the core for
    // the pitch transition into the underground layer, even on a phone.
    const size=Math.min(available/13.85,(narrow?units-24:Math.max(315,units-848))/9.8)
    this.yaw=0
    this.pitch=.875
    this.zoom=1
    this.cameraUpdate()
    this.zoom=clamp(size*uiScale/this.scale,.355,2.4)
    this.cameraUpdate()
    const center=(nav+available*.5)*uiScale
    this.panTo(0,-6+(this.height*.5-center)/(this.scale*Math.sin(this.pitch)))
  }
  center() {
    this.zoom=1
    this.yaw=.54
    this.pitch=.936
    this.panTo(0,0)
  }
  overview(uiScale){
    const portrait=this.width/this.height<.96
    this.yaw=portrait?.25:.46
    this.pitch=portrait?1.14:.634
    const room=this.height-uiScale*(portrait?403:265)
    const size=Math.min(this.width/(portrait?32.8:38),room/(portrait?29:16.72))
    this.zoom=1
    this.cameraUpdate()
    this.zoom=clamp(size/this.scale,.355,1)
    const offset=(portrait?36:55)*uiScale/(this.scale*this.zoom*Math.sin(this.pitch))
    this.panTo(Math.sin(this.yaw)*offset,Math.cos(this.yaw)*offset)
  }

  staticBatch(key,make,limit=160,shadow=true){
    if(!this.statics.has(key)){
      const batch=new Batch(this.scene,this.geo(key,make),this.solid,limit,shadow)
      batch.mesh.layers.disable(0)
      batch.mesh.layers.enable(3)
      this.statics.set(key,batch)
    }
    return this.statics.get(key)
  }
  refresh(game) {
    this.lastPick=null
    this.revision=game.revision
    this.visionRevision=game.visionRevision
    this.shadowDirty=true
    fieldTexture(game,this.u.uField.value)
    for(const b of this.statics.values())b.begin()
    this.sources=[]
    this.clearable=[]
    const rnd=random(game.seed+152)
    for(let i=0;i<game.terrain.length;i++){
      const r=rnd(),a=rnd()*TAU
      if(!game.seen[i])continue
      const x=X(i),z=Z(i),type=game.terrain[i]
      if(CLEARABLE.includes(type))this.clearable.push(i)
      const n=Math.floor(r*6)
      const seed=912951+n*31825
      if(game.desert&&CLEARABLE.includes(type)){
        const make=type==='ridge'?sandstone:type==='pool'?oasis:outpost
        this.staticBatch('dune-'+type+n,k=>make(k,seed),96).add(x,0,z,type==='ruins'?Math.floor(a*2/PI)*PI/2:a)
      }else if(type==='ridge'){
        this.staticBatch('ridge'+n,g=>ridge(g,seed)).add(x,0,z,a,game.teaching?.805+r*.105:.96+r*.135)
      }else if(type==='ruins'){
        const [kind,angle]=relics.get(i)||[n,Math.floor(a/PI*2)*PI*.5]
        this.staticBatch('wreck'+kind,g=>wreck(g,921015+kind*791,kind)).add(x,0,z,angle,.949)
        if(kind===4||kind===5) this.sources.push({i,type,phase:a,angle,kind})
      }else if(type==='pool'){
        if(r<.44||i===idOf(5,-5))this.sources.push({i,type,phase:a})
      }else if(ORES[type]&&!game.buildings.has(i)){
        this.staticBatch('deposit'+type,g=>deposit(g,type,178123),65).selectable(i,x,0,z,a)
        this.sources.push({i,type,phase:a})
      }else if(type==='nest'||type==='cache'){
        this.staticBatch(type,g=>type==='nest'?nest(g,16331):cache(g),64).selectable(i,x,0,z,a*.23)
        this.sources.push({i,type,phase:a})
      }
      if(x%3===0&&z%3===0){
        if(game.desert)this.staticBatch('sand'+n,k=>sandScatter(k,seed),90,false).add(x,0,z,a)
        else this.staticBatch('debris'+n,g=>waste(g,seed),90,false).add(x,0,z,a)
      }
    }
    // Rebuild foundations, grade bands and scaffolds only on a world edit.
    // Camera motion reuses the same instance buffers and picking IDs.
    this.animatedSites.length=0
    for(const b of game.buildings.values()){
      const x=X(b.i),z=Z(b.i),spec=units[b.type]
      const key=b.type==='mine'&&game.terrain[b.i]!=='titanium'?'mine-'+game.terrain[b.i]:b.type
      const lift=b.wall?.hp>0?.474:0
      if(lift)this.statics.get('wall').selectable(b.i,x,0,z)
      if(b.hp<=0){
        const shape=TYPES[b.type].resource?b.type:'plant'
        this.staticBatch('wreck-'+shape,k=>destroyed(k,shape),SIZE*SIZE).selectable(b.i,x,lift,z)
        continue
      }
      this.statics.get(key).selectable(b.i,x,lift,z)
      if(b.type==='depot'&&b.cargo)this.staticBatch('cargo-'+b.cargo,k=>depotCargo(k,b.cargo),SIZE*SIZE).selectable(b.i,x,0,z)
      if(b.upgrade)this.statics.get('scaffold').add(x,0,z)
      if(b.level>1){
        // The facility ring fits up to three lights. Higher levels retain
        // the full ring; the inspector shows the exact core-dependent level.
        const grade=TYPES[b.type].resource?'grade'+b.level:'level'+Math.min(3,b.level)
        this.statics.get(grade).add(x,0,z)
      }
      if(spec.top)this.animatedSites.push({b,spec,x,z,head:this.dynamic.get(key+'-top'),
        mods:b.skills?.map(id=>this.dynamic.get('mod-'+id))||[]})
    }
    for(const b of this.statics.values())b.end()
    this.routes=game.routes()
    this.routeWave=game.plan.wave
  }
  addEffects(list) {
    for(const e of list) {
      if(e.kind==='build'&&e.type!=='wall')this.pop.set(e.i,0)
      if(e.kind==='sell'){
        this.yaws.delete(e.i)
        this.kick.delete(e.i)
      }
      if(e.kind==='shot'&&e.type!=='arc'){
        this.yaws.set(e.i,Math.atan2(e.tx-e.x,e.tz-e.z))
        if(!this.reduced)this.kick.set(e.i,{k:e.type==='rail'?.142:e.type==='gun'?.078:.087,age:0})
      }
      this.fx.add(e)
    }
  }
  moveMedics(g,dt,t){
    this.flights.length=0
    const batch=this.dynamic.get('medic')
    for(const station of g.stations){
      if(station.hp<=0)continue
      const x=X(station.i),z=Z(station.i)
      let flight=this.medicPaths.get(station)
      if(!flight){flight=[];this.medicPaths.set(station,flight)}
      for(let j=0;j<3;j++){
        const angle=j*TAU/3,hangar=.473+(station.wall?.hp>0?.474:0)
        const dockX=x+Math.sin(angle)*.335,dockZ=z+Math.cos(angle)*.335
        const f=flight[j]??={x:dockX,y:hangar,z:dockZ}
        const dest=droneDestination(g,station.drones?.[j])
        const arrive=dest&&dest.hp<dest.maxHp
        const orbit=angle+t*.72
        const px=arrive?X(dest.i)+Math.sin(orbit)*.36:dockX
        const pz=arrive?Z(dest.i)+Math.cos(orbit)*.36:dockZ
        const py=arrive?1.646+.107*Math.cos(orbit*3+j*2.6):hangar
        const left=Math.hypot(px-f.x,pz-f.z)
        const k=this.reduced?1:Math.min(1,dt*9/Math.max(.04,left))
        f.x+=(px-f.x)*k
        f.z+=(pz-f.z)*k
        f.y+=((left>.27?Math.max(1.71,py):py)-f.y)*(this.reduced?1:1-Math.exp(-dt*13))
        if(!this.onScreen(f.x,f.z,1.5))continue
        batch.add(f.x,f.y,f.z,arrive?orbit+PI:angle,arrive?1.1:.79,Math.min(.22,.24*left))
        if(arrive&&left<.52)this.flights.push({p:f,dest})
      }
    }
  }
  animate(g,dt,t,ui) {
    this.orb.position.y=1.838+Math.sin(t*2.13)*.036
    this.orb.rotation.y=t*.843
    this.rotor.rotation.y=-t*.563
    for(let j=0;j<2;j++){
      const drone=this.haulers[j]
      const a=t*(j?.469:.398)+j*PI+.39
      const r=2.36+Math.sin(a*4)*.211
      drone.position.set(Math.sin(a)*r,1.22+j*.134+.166*Math.cos(t*1.71+j),Math.cos(a)*r)
      drone.rotation.set(.159,a+PI*.5,.171,'YXZ')
    }
    for(const batch of this.dynamic.values())batch.begin()
    const count=g.coreLevel-1
    this.matrixRail.visible=count>0
    this.matrixRail.rotation.y=t*.32
    for(let j=0;j<count;j++){
      const a=this.matrixRail.rotation.y+TAU*j/count
      this.dynamic.get('matrix').selectable(HOME,.85*Math.sin(a),1.637,.85*Math.cos(a),a,Math.min(1,17/count))
    }
    const far=this.scale<(this.software||!this.midMode?49:40)
    if(this.distant!==far){
      this.distant=far
      for(const p of this.rotatingParts){
        p.mesh.geometry=far?p.far:p.near
        p.mesh.material=far?this.miniature:this.solid
      }
    }
    for(const {b,x,z,spec,head,mods} of this.animatedSites){
      const h=this.pop.get(b.i)
      let k=1
      if(h!==undefined){
        const v=h+(ui.uiDelta??dt)*5.3
        if(v<1&&!this.reduced)k=1+.195*Math.sin(v*PI)*(1-v)
        if(v>=1)this.pop.delete(b.i)
        else this.pop.set(b.i,v)
      }
      if(!this.shadowDirty&&!this.onScreen(x,z,2))continue
      let yaw=0,pitch=0
      let last=this.yaws.get(b.i)??(spec.speed?0:b.yaw)
      if(spec.speed) {
        if(g.status(b)==='running'||b.type==='beacon'&&g.seen[b.i])last+=spec.speed*dt*(1+.16*b.level)*(b.type==='beacon'?1:g.coreMultiplier)
        if(spec.axis==='x')pitch=last
        else yaw=last
      }else{
        const a=b.yaw-last
        last+=Math.atan2(Math.sin(a),Math.cos(a))*(1-Math.exp(-dt*19))
        yaw=last
      }
      this.yaws.set(b.i,last)
      const [u,v,w]=spec.offset
      const recoil=this.kick.get(b.i)
      let offset=0
      if(recoil){
        offset=recoil.k*Math.pow(1-recoil.age,2)
        recoil.age+=dt*5.83
        if(recoil.age>=1)this.kick.delete(b.i)
      }
      const growth=TYPES[b.type].resource?1+towerSteps(b.level)*.0075:1
      const px=x+u-Math.sin(yaw)*offset,py=v*k-offset*.302,pz=z+w-Math.cos(yaw)*offset
      head.selectable(b.i,px,py,pz,yaw,k*growth,pitch)
      for(const part of mods)part?.selectable(b.i,px,py,pz,yaw,k*growth,pitch)
    }
    this.moveMedics(g,dt,t)
    const lod=this.software||!this.midMode?57:34
    for(const e of g.enemies){
      if(!g.visible(e)||!this.onScreen(e.x,e.z,isBoss(e.type)?3:1.5))continue
      const s=BUGS[e.type].size,cycle=t*e.speed*14+e.id*7.831
      const key=(this.scale*s<lod&&!isElite(e.type)&&!isBoss(e.type)?'far-':'')+e.type
      const stride=Math.sin(cycle)
      if(e.hurt>0&&isBoss(e.type))tint.setRGB(1.55,1.17,1.08)
      else if(e.hurt>0)tint.setRGB(3.2,2.83,2.54)
      else if(e.slow>0)tint.setRGB(.51,1.43,2.46)
      else tint.setRGB(1,1,1)
      this.dynamic.get('bug-'+key).add(e.x,.022+Math.abs(stride)*.019,e.z,e.yaw,s,.04*stride,.04*stride,tint)
      for(const sign of [-1,1]){
        const f=stride*sign
        const lift=.038*Math.max(0,Math.cos(cycle)*sign)
        this.dynamic.get('leg'+sign+key).add(e.x+.058*f*Math.sin(e.yaw),.013+lift,e.z+.058*f*Math.cos(e.yaw),e.yaw-.117*f,s)
      }
    }
    for(const b of this.dynamic.values()) b.end()
    if(this.activeGhost)this.activeGhost.visible=false
    const i=ui.hover
    const ghost=this.ghosts[ui.tool]
    this.wallPlan.begin()
    if(ui.preview?.filled){
      this.u.ghostTint.value.set(.063,.786,.969)
      for(const n of ui.preview.filled)this.wallPlan.add(X(n),.077,Z(n))
    }else if(ghost&&i!=null&&(!g.buildings.has(i)||ui.preview?.mounted)&&g.seen[i]){
      this.activeGhost=ghost
      ghost.visible=true
      const rise=ui.preview?.mounted&&g.buildings.get(i)?.hp>0?.51:ui.tool==='charge'&&ui.preview?.clearing===i&&g.terrain[i]!=='pool'?1.14:.09
      ghost.position.set(X(i),rise,Z(i))
      if(ui.preview?.error)this.u.ghostTint.value.set(.969,.159,.098)
      else this.u.ghostTint.value.set(.057,.877,.98)
    }
    this.wallPlan.end()
  }
  render(game,dt,ui) {
    if(this.current!==game)this.reset(game)
    if(this.revision!==game.revision)this.refresh(game)
    if(this.routeWave!==game.plan.wave){
      this.routes=game.routes()
      this.routeWave=game.plan.wave
    }
    this.t+=dt
    const t=this.t
    this.u.tm.value=t
    this.wind.visible=game.desert&&!ui.underground&&!this.reduced&&(t+3)%16<10
    const strength=ui.tool?1.91:ui.grid===false?0:1
    if(this.u.gridStrength.value!==strength || this.shadowDirty)this.staticPass.dirty=true
    this.u.gridStrength.value=strength
    this.animate(game,dt,t,ui)
    this.fx.render(this,game,t,dt,ui)
    const r=this.renderer
    r.info.reset()
    if(this.shadowDirty&&this.midMode){
      this.shadowDirty=false
      this.scene.overrideMaterial=this.shadowMat
      r.setRenderTarget(this.shadowTarget)
      r.render(this.scene,this.shadowCam)
      r.setRenderTarget(null)
      this.scene.overrideMaterial=null
    }
    this.shadowDirty=false
    // While panning, drawing directly avoids an extra full-screen pass.
    // At rest, keep the lit terrain and its depth even on hardware WebGL.
    const cache=!this.cameraMoved&&(this.software||!this.midMode||game.buildings.size>=18)
    this.staticPass.bind(cache,r,this.scene,this.camera)
    this.cameraMoved=false
    this.fog.render(this,game)
    let scene=this.scene
    if(ui.underground){
      this.subsurface??=new Subsurface(this,Batch)
      scene=this.subsurface.prepare(this,game,ui.underground)
    }
    if(this.hqMode)this.post.render(scene,this.camera)
    else r.render(scene,this.camera)
  }
}
