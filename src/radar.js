import {X,Z,R,SIZE,NESTS,ORES,HOME,clamp,isBoss,isElite} from './game/data.js'

const tau=Math.PI*2
const frames=new WeakMap()
const HALF=110
const STEP=3.54

export function radarPoint(world,x,z){
  const a=world.yaw
  return [x*Math.cos(a)-z*Math.sin(a),x*Math.sin(a)+z*Math.cos(a)]
}
export function moveOnMap(e,canvas,world){
  const rect=canvas.getBoundingClientRect()
  const u=((e.clientX-rect.left)/rect.width*2-1)*HALF/STEP
  const v=((e.clientY-rect.top)/rect.height*2-1)*HALF/STEP
  const ca=Math.cos(world.yaw),sa=Math.sin(world.yaw)
  world.panTo(u*ca+v*sa,-u*sa+v*ca)
}

function paintMap(canvas,routes,g){
  const c=canvas.getContext('2d')
  c.setTransform(2,0,0,2,220,220)
  c.clearRect(-110,-110,220,220)
  const disk=(r,fill,x=0,y=0)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  const ring=(r,stroke,width=1,a=0,b=tau)=>{
    c.lineWidth=width;c.strokeStyle=stroke;c.beginPath();c.arc(0,0,r,a,b);c.stroke()
  }
  const line=(x,y,ex,ey,color,width=1)=>{
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke()
  }
  disk(106,'#05111eea')
  ring(105,'#62899b8c',1.2)
  ring(101,'#122837',6)
  for(let i=0;i<4;i++) {
    const a=i*tau/4
    ring(105,'#7ba8bd91',1.7,a+.035,a+.38)
    ring(105,'#7ba8bd91',1.7,a-.38,a-.035)
    ring(101,'#72d3e6',2.1,a-.089,a+.089)
  }
  c.save()
  for(let j=0;j<72;j++){
    const k=j%9===0?6:j%3===0?3:1.6
    line(0,-98,0,-98+k,j%9===0?'#aed4dfca':'#557888ae',j%9?1:1.5)
    c.rotate(tau/72)
  }
  c.restore()
  const bg=c.createRadialGradient(0,0,0,0,0,91)
  bg.addColorStop(0,'#13384b')
  bg.addColorStop(1,'#071824')
  disk(90,bg)
  ring(90,'#4b788b',1.1)
  for(let j=1;j<=3;j++) ring(j*24,'#739bb128',.7)
  c.save()
  c.beginPath();c.arc(0,0,89,0,tau);c.clip()
  for(let j=-24;j<=24;j+=4){
    const v=j*STEP
    line(v,-97,v,97,'#57829633',.68)
    line(-97,v,97,v,'#57829633',.68)
  }
  c.strokeStyle='#4b778b80';c.lineWidth=.75;c.setLineDash([3,4])
  const size=g.desert?g.radius*2+1:SIZE
  c.strokeRect(-size*STEP/2,-size*STEP/2,size*STEP,size*STEP)
  c.setLineDash([])
  for(let i=0;i<g.seen.length;i++){
    if(!g.seen[i])continue
    const x=X(i)*STEP,z=Z(i)*STEP,d=g.terrain[i]
    c.fillStyle=d==='pool'?'#237c7f':d==='ridge'||d==='ruins'?(g.desert?'#674737':'#25404f'):(g.desert?'#98704d':'#3e6676')
    c.fillRect(x-STEP/2,z-STEP/2,STEP+.44,STEP+.44)
    if(ORES[d]||d==='cache') {
      const col=ORES[d]?.color||'#85ffc1'
      disk(2.3,'#0e2632',x,z)
      disk(1.78,col,x,z)
    }
  }
  if(routes){
    for(const path of routes){
      c.beginPath()
      let begun=false
      for(const i of path){
        if(!g.seen[i]){begun=false;continue}
        if(!begun)c.moveTo(X(i)*STEP,Z(i)*STEP)
        else c.lineTo(X(i)*STEP,Z(i)*STEP)
        begun=true
      }
      c.strokeStyle='#ff8666';c.lineWidth=1.3;c.stroke()
    }
  }
  for(const b of g.buildings.values()){
    const x=X(b.i)*STEP,z=Z(b.i)*STEP
    c.fillStyle=b.type==='wall'?'#adb9c1':b.type==='beacon'?'#4effc5':'#e6f9ff'
    c.fillRect(x-1.4,z-1.4,2.86,2.86)
  }
  for(const n of g.nests??NESTS) {
    if(!g.seen[n.i])continue
    disk(4,'#351622',n.x*STEP,n.z*STEP)
    disk(2.8,'#ff4758',n.x*STEP,n.z*STEP)
  }
  c.restore()
}

// The terrain and its compass ticks share one cached plate. Rotating it in
// the compositor leaves only contacts, north and the viewport to draw.
export function radar(canvas,w,g,plate,showPaths=true){
  const prev=frames.get(canvas)
  const routes=showPaths?w.routes:null
  const dirty=!prev||prev.game!==g||prev.seen!==g.seen||prev.revision!==g.revision||prev.routes!==routes
  if(dirty)paintMap(plate,routes,g)
  if(!prev||prev.yaw!==w.yaw)plate.style.transform='rotate('+w.yaw+'rad)'
  if(!dirty&&prev.yaw===w.yaw&&prev.pitch===w.pitch&&prev.scale===w.scale&&
     prev.width===w.width&&prev.height===w.height&&prev.x===w.focusX&&prev.z===w.focusZ&&
     prev.combat===(g.phase==='combat')&&(!prev.combat||prev.time===g.time))return
  frames.set(canvas,{game:g,revision:g.revision,routes,seen:g.seen,time:g.time,
    yaw:w.yaw,pitch:w.pitch,scale:w.scale,width:w.width,height:w.height,x:w.focusX,z:w.focusZ,combat:g.phase==='combat'})
  const c=canvas.getContext('2d')
  c.setTransform(2,0,0,2,220,220)
  c.clearRect(-110,-110,220,220)
  const disk=(r,fill,x=0,y=0)=>{
    c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
  }
  c.save()
  c.beginPath();c.arc(0,0,89,0,tau);c.clip()
  if(g.enemies.length){
    c.save()
    c.rotate(w.yaw)
    c.beginPath()
    let boss
    const queens=[]
    for(const e of g.enemies){
      if(!g.visible(e))continue
      if(isBoss(e.type)){boss=e;continue}
      if(isElite(e.type)){queens.push(e);continue}
      const x=e.x*STEP,y=e.z*STEP
      c.moveTo(x+2,y);c.arc(x,y,2,0,tau)
    }
    c.fillStyle='#ff5347';c.fill()
    for(const queen of queens)disk(3,'#ff44ce',queen.x*STEP,queen.z*STEP)
    if(boss){
      const x=boss.x*STEP,z=boss.z*STEP
      disk(6,'#351218',x,z)
      disk(5,'#ffb639',x,z)
      disk(3,'#ee2f27',x,z)
    }
    c.restore()
  }
  const [cx,cy]=radarPoint(w,w.focusX*STEP,w.focusZ*STEP)
  const width=w.width/w.scale*STEP,height=w.height/(w.scale*Math.sin(w.pitch))*STEP
  c.strokeStyle='#9eeeffbd';c.lineWidth=1.21;c.fillStyle='#8ddfff17'
  c.strokeRect(cx-width/2,cy-height/2,width,height)
  c.fillRect(cx-width/2,cy-height/2,width,height)
  disk(6.5,'#0c3246')
  c.beginPath();c.arc(0,0,5,0,tau);c.lineWidth=1.3;c.strokeStyle='#b5f7ff';c.stroke()
  disk(2.5,'#65eaff')
  c.restore()
  const a=w.yaw-Math.PI/2,ca=Math.cos(a),sa=Math.sin(a)
  c.textAlign='center';c.textBaseline='middle'
  c.font='bold 12px Bahnschrift,Arial'
  disk(8,'#0d2231',ca*99,sa*99)
  c.fillStyle='#d5f7ff'
  c.fillText('N',ca*99,sa*99)
  c.save()
  c.translate(ca*86,sa*86)
  c.rotate(w.yaw)
  c.beginPath()
  c.moveTo(0,-4.6);c.lineTo(-3.6,3.5);c.lineTo(3.6,3.5)
  c.closePath();c.fillStyle='#ff9858';c.fill()
  c.restore()
}
