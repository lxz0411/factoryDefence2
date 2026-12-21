// The deck animation runs on display time, including during tactical pause.
// Only the pitch is animated on entry; dragging can interrupt at any time.
export const pose=({pitch,yaw,zoom,focusX,focusZ})=>({pitch,yaw,zoom,focusX,focusZ})
export class PipeCamera{
  constructor(world){
    this.w=world
    this.reset()
  }
  reset(){
    this.before=null
    this.transition=null
  }
  enter(){
    if(this.before)return
    const w=this.w
    this.before=this.transition?.returning?this.transition.to:pose(w)
    if(this.before.pitch!==Math.PI/2)w.lastTilt=this.before.pitch
    this.transition=null
    if(w.pitch!==Math.PI/2)this.start({pitch:Math.PI/2},false)
  }
  exit(){
    if(!this.before)return
    const to=this.before
    this.before=null
    this.transition=null
    if(Object.keys(to).some(k=>this.w[k]!==to[k]))this.start(to,true)
  }
  start(to,returning){
    const from=pose(this.w)
    this.transition={from,to,returning,time:0}
    if(this.w.reduced)this.update(1)
  }
  interact(kind='tilt'){
    if(kind==='tilt'||this.transition?.returning)this.transition=null
  }
  update(dt){
    const m=this.transition
    if(!m)return
    const {from,to,returning}=m
    const t=Math.min(1,(m.time+=dt)/(returning?.48:.42))
    const f=t*t*(3-2*t)
    if(t===1){
      Object.assign(this.w,to)
      this.transition=null
    }else{
      this.w.pitch=from.pitch+(to.pitch-from.pitch)*f
      if(returning){
        const delta=to.yaw-from.yaw
        this.w.yaw=from.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*f
        for(const k of ['zoom','focusX','focusZ'])this.w[k]=from[k]+(to[k]-from[k])*f
      }
    }
    this.w.cameraUpdate()
  }
}
