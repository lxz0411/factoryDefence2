import {random,clamp} from '../game/data.js'

const mix=(x,y,t)=>x+(y-x)*t
const ease=t=>t*t*(3-2*t)
const ramp=(x,lo,hi)=>ease(clamp((x-lo)/(hi-lo),0,1))

// A schematic terrain survey. It intentionally contains no generated mines,
// nest markers or other information hidden by the actual fog of war.
export function drawRelief(canvas,index){
  const ctx=canvas.getContext('2d'),sand=index===3
  const edge=sand?'#ffc078':'#6beaef',base=sand?'#cf7c38':'#1bb9d2'
  const n=34,step=294/n
  const point=(i,j)=>{
    const x=i/n-.5,z=j/n-.5,d=Math.hypot(x,z)
    const ridge=Math.sin(17*x+index*2+1.8*Math.sin(z*6))+Math.cos(18*z+Math.sin(x*10))+Math.cos(x*26-z*23)*.5
    const y=Math.max(0,(1.9+ridge)*ramp(d,.13,.47))*24
    return [360+(i-j)*step,205+(i+j-n)*step*.506-y]
  }
  const line=(a,b,c,w=1)=>{
    ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b)
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
  }
  for(let u=0;u<2*n;u++)for(let i=Math.max(0,u-n+1);i<=Math.min(n-1,u);i++){
    const j=u-i,p=point(i,j),r=point(i+1,j),q=point(i+1,j+1),s=point(i,j+1)
    ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...r);ctx.lineTo(...q);ctx.lineTo(...s);ctx.closePath()
    ctx.fillStyle='#071d29';ctx.fill()
    ctx.fillStyle=base+(p[1]-q[1]>-8?'4c':'17');ctx.fill()
    ctx.strokeStyle=edge+'80';ctx.lineWidth=1;ctx.stroke()
    if(i===n-1||j===n-1)line(q,[q[0],q[1]+28],base+'9e')
  }
  const ring=(y,r,c,w=2)=>{
    ctx.beginPath();ctx.ellipse(360,y,r,r*.49,0,0,Math.PI*2)
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
  }
  ctx.shadowBlur=15;ctx.shadowColor='#56fbff'
  ctx.setLineDash([4,8]);ring(205,119,'#b2fcff');ctx.setLineDash([])
  ring(205,76,'#76fffc',3);ring(205,62,'#65ecf7')
  for(const y of [203,194,182,173,157])ring(y,23+(y-156)*.33,'#92fffb',4)
  for(const sign of [-1,1])line([360+sign*24,155],[360+sign*36,201],'#afffff',4)
  const g=ctx.createLinearGradient(360,20,360,187)
  g.addColorStop(0,'#5cffff00');g.addColorStop(1,'#5cffff94')
  ctx.fillStyle=g;ctx.fillRect(344,20,32,163)
  line([360,30],[360,170],g,7)
  ring(105,10,'#ffffff',5)
}

// Tileable fractal noise supplies a lit cloud deck with local self-shadowing.
// Cache two transparent banks. Only their transforms change during descent.
let clouds
function cloudBank(seed){
  const size=512,rand=random(seed),c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d'),image=ctx.createImageData(size,size),pixels=image.data
  const f=new Float32Array(size*size)
  for(let n=4,gain=.56;n<=256;n*=2,gain*=.545){
    const cells=Float32Array.from({length:n*n},()=>rand())
    for(let y=0;y<size;y++){
      const sy=y*n/size,iy=sy|0,v=ease(sy-iy),a=iy*n,b=(iy+1)%n*n
      for(let x=0;x<size;x++){
        const sx=x*n/size,ix=sx|0,ex=(ix+1)%n,u=ease(sx-ix)
        f[x+y*size]+=mix(mix(cells[a+ix],cells[a+ex],u),mix(cells[b+ix],cells[b+ex],u),v)*gain
      }
    }
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=x+y*size,k=i*4,d=f[i]
    const under=f[(x+8)%size+((y+9)%size)*size]
    const light=clamp((d-.18)*.97+(d-under)*1.5,0,1)
    pixels[k]=mix(66,245,light)
    pixels[k+1]=mix(96,253,light)
    pixels[k+2]=mix(126,255,light)
    pixels[k+3]=255*ramp(d,.22,.72)
  }
  ctx.putImageData(image,0,0)
  return c
}

export class Descent{
  constructor(root,world,game){
    this.world=world
    this.game=game
    this.plate=root.querySelector('#tablet')
    this.cut=root.querySelector('#cutAway path')
    this.guide=root.querySelector('#entryGuide')
    this.shade=root.querySelector('.dropShade')
    this.ctx=root.querySelector('#entryFX').getContext('2d')
    this.resize()
    this.plate.style.clipPath='url(#cutAway)'
    const rand=random(348)
    this.offsets=Array.from({length:70},()=>rand()*.29)
    this.trails=Array.from({length:650},()=>[rand(),rand(),rand(),rand()])
    clouds??=[cloudBank(813),cloudBank(241)]
    this.dissolve(0)
  }
  resize(){
    const w=this.world,c=this.ctx.canvas
    this.goal={x:w.focusX,z:w.focusZ,zoom:w.zoom,yaw:w.yaw,pitch:w.pitch}
    const scale=Math.min(1,1600/w.width,1100/w.height)
    c.width=w.width*scale
    c.height=w.height*scale
    const box=this.plate.getBoundingClientRect()
    this.box=[box.left*scale,box.top*scale,box.width*scale,box.height*scale]
  }
  dissolve(t){
    const ctx=this.ctx,[x,y,w,h]=this.box,n=this.offsets.length
    let d='M0 1'
    for(let i=0;i<n;i++){
      const k=Math.round(clamp(t*1.43-this.offsets[i]-.12*(i%6)/6,0,1)*46)/46
      d+='L'+(i/n)+' '+k+'H'+((i+1)/n)
      if(k<=0||k>=1)continue
      ctx.fillStyle=i%6?'#7afaffb0':'#fff'
      ctx.fillRect(x+i*w/n,y+k*h,w/n+1,1+i%4)
    }
    this.cut.setAttribute('d',d+'V1Z')
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(const [u,v,a,b] of this.trails){
      const delta=t*1.43-v-this.offsets[Math.floor(u*n)]
      if(delta<-.06||delta>.48)continue
      ctx.globalAlpha=clamp(1-delta*2.1,0,.9)
      const px=x+u*w+delta*(u-.5)*218,py=y+v*h-delta*(80+280*b)
      ctx.fillStyle=b>.8?'#e0feff':'#41e8ff'
      if(a>.89){
        ctx.font='12px monospace'
        ctx.fillText(b>.5?'0':'1',px,py)
      }else ctx.fillRect(px,py,1+a*9,b>.83?12:1+b*4)
    }
    ctx.restore()
  }
  sky(t){
    const ctx=this.ctx,{width:w,height:h}=ctx.canvas
    const p=ramp(t,.43,3.28)
    if(p>=1)return
    ctx.save()
    const fade=1-ramp(t,1.04,2.61)
    ctx.globalAlpha=fade
    ctx.fillStyle=this.game.desert?'#dfbb8e':'#547995'
    ctx.fillRect(0,0,w,h)
    for(let j=0;j<3;j++){
      const s=Math.max(w,h)*(.65+.18*j+p*(.54+.34*j))
      const dx=s*(.37*j+p*(j%2?-.6:.8)),dy=s*(.575*j+p*.55)
      ctx.globalAlpha=(1-.1*j)*(1-ramp(t,1.59+.24*j,2.62+.28*j))
      for(let x=(dx%s+s)%s-s;x<w;x+=s)for(let y=dy%s-s;y<h;y+=s)
        ctx.drawImage(clouds[j%2],x,y,s+.7,s+.7)
    }
    if(this.game.desert){
      ctx.globalCompositeOperation='source-atop'
      ctx.globalAlpha=.29;ctx.fillStyle='#f7b564';ctx.fillRect(0,0,w,h)
    }
    // Grow an opening around the core, with a soft, uneven rim under the
    // foreground bank. The world is already being rendered behind the clouds.
    if(t>.76){
      ctx.globalCompositeOperation='destination-out'
      const cx=w*(.53-.03*p),cy=h*(.58-.08*p)
      const r=Math.hypot(w,h)*(.095+.76*ramp(t,.76,3.24))
      const grad=ctx.createRadialGradient(cx,cy,r*.11,cx,cy,r)
      grad.addColorStop(0,'#000');grad.addColorStop(.32,'#000c');grad.addColorStop(1,'#0000')
      ctx.globalAlpha=ramp(t,.76,1.77)
      ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
    }
    ctx.restore()
  }
  land(){
    const w=this.world,g=this.goal
    w.zoom=g.zoom
    w.yaw=g.yaw
    w.pitch=g.pitch
    w.panTo(g.x,g.z)
  }
  render(t,dt=0,grid=true){
    if(t>=3.9)return true
    const w=this.world,g=this.goal,ctx=this.ctx
    const p=ramp(t,.48,3.86)
    const drift=1-p
    // Orthographic descent: the view expands in world units with altitude.
    w.zoom=g.zoom*Math.exp(-1.51*drift)
    w.pitch=mix(1.5,g.pitch,p)
    w.yaw=g.yaw-.41*drift
    w.panTo(g.x-3.5*drift,g.z-5.3*drift)
    if(t>.64)w.render(this.game,dt,{grid,showPaths:false,uiDelta:0,selected:null,hover:null,tool:null,preview:null})
    ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height)
    this.sky(t)
    this.guide.style.opacity=ramp(t,.48,.92)*(1-ramp(t,2.38,3.24))
    this.shade.style.opacity=1-ramp(t,0,.51)
    if(t<.73)this.dissolve(t/.73)
    else this.plate.hidden=true
    return false
  }
}
