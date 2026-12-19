import {X,Z,R,SIZE,NESTS,ORES,HOME,clamp} from './game/data.js'

const tau=Math.PI*2
const northOffset=0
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

export function radar(canvas,w,g,t){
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
  c.rotate(w.yaw)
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
  c.rotate(w.yaw)
  for(let j=-24;j<=24;j+=4){
    const v=j*STEP
    line(v,-97,v,97,'#57829633',.68)
    line(-97,v,97,v,'#57829633',.68)
  }
  c.strokeStyle='#4b778b80';c.lineWidth=.75;c.setLineDash([3,4])
  c.strokeRect(-SIZE*STEP/2,-SIZE*STEP/2,SIZE*STEP,SIZE*STEP)
  c.setLineDash([])
  for(let i=0;i<g.seen.length;i++){
    if(!g.seen[i])continue
    const x=X(i)*STEP,z=Z(i)*STEP,d=g.terrain[i]
    c.fillStyle=d==='pool'?'#237c7f':d==='ridge'||d==='ruins'?'#25404f':'#3e6676'
    c.fillRect(x-STEP/2,z-STEP/2,STEP+.44,STEP+.44)
    if(ORES[d]||d==='cache') {
      const col=ORES[d]?.color||'#85ffc1'
      disk(2.3,'#0e2632',x,z)
      disk(1.78,col,x,z)
    }
  }
  if(w.routes){
    for(const path of w.routes){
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
  for(const n of NESTS) {
    if(!g.seen[n.i])continue
    disk(4,'#351622',n.x*STEP,n.z*STEP)
    disk(2.8,'#ff4758',n.x*STEP,n.z*STEP)
  }
  for(const e of g.enemies) if(g.visible(e))disk(2,e.type==='queen'?'#ff44ce':'#ff5347',e.x*STEP,e.z*STEP)
  c.strokeStyle='#9eeeffbd';c.lineWidth=1.21;c.fillStyle='#8ddfff17'
  c.beginPath()
  const bounds=[[0,0],[w.width,0],[w.width,w.height],[0,w.height]]
  for(const [j,[a,b]] of bounds.entries()) {
    const pt=w.unproject(a,b)
    j?c.lineTo(pt.x*STEP,pt.z*STEP):c.moveTo(pt.x*STEP,pt.z*STEP)
  }
  c.closePath();c.stroke();c.fill()
  if(!w.reduced){
    c.save()
    c.rotate(t*.55)
    const sweep=c.createConicGradient(0,0,0)
    sweep.addColorStop(0,'#4ddbf600')
    sweep.addColorStop(.86,'#4ddbf600')
    sweep.addColorStop(1,'#4ddbf634')
    disk(90,sweep)
    line(0,0,90,0,'#61e1ff66')
    c.restore()
  }
  c.rotate(-w.yaw)
  disk(6.5,'#0c3246')
  ring(5,'#b5f7ff',1.3)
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
