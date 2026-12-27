import {random} from './game/data.js'

// Painted once when the stage map is opened. Each horizon, orbit, cliff
// and station is drawn from its own seed, independent of the simulation.
const palettes=[
  ['#071728','#19567e','#9cefff','#e3fbff','#52f3ff','#0a2033','#6db4cd'],
  ['#0c092a','#4b377c','#e7b0ff','#fff8ff','#9bdeff','#16152f','#a990dd'],
  ['#110f21','#853d37','#ffb252','#fff0b2','#77edff','#211d29','#be6b4e'],
  ['#332344','#df6840','#ffd06b','#fff8c2','#75feeb','#411f27','#f89740']
]
export function landscape(id){
  const rand=random(1706+3721*id)
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  const wide=id===2,w=canvas.width=1200,h=canvas.height=540
  const [night,sky,horizon,sun,lamp,rock,glint]=palettes[id]
  const rect=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b)}
  const path=(pts,c,stroke=0)=>{
    ctx.beginPath()
    pts.forEach(([x,y],n)=>n?ctx.lineTo(x,y):ctx.moveTo(x,y))
    if(stroke){ctx.strokeStyle=c;ctx.lineWidth=stroke;ctx.stroke()}
    else{ctx.closePath();ctx.fillStyle=c;ctx.fill()}
  }
  const gradient=(top,bottom,...colors)=>{
    const g=ctx.createLinearGradient(0,top,0,bottom)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  const glow=(x,y,r,c)=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00')
    rect(x-r,y-r,2*r,2*r,g)
  }
  rect(0,0,w,h,gradient(0,h*.77,night,sky,horizon))
  const x=w*(wide?.68:id===3?.73:id?.68:.735),y=id===1?166:184,R=wide?112:id===1?85:103
  for(let j=0;j<950;j++){
    const px=rand()*w,py=rand()*265,t=rand()
    rect(px,py,t*2,t*2,'#fff9')
    if(t>.98)glow(px,py,9,lamp+'77')
  }
  glow(x,y,R*2.46,horizon+'c9')
  ctx.save()
  ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.clip()
  const sphere=ctx.createRadialGradient(x-R*.47,y-R*.33,R*.52,x,y,R)
  sphere.addColorStop(0,night);sphere.addColorStop(.89,sky);sphere.addColorStop(.99,wide?horizon:glint);sphere.addColorStop(1,sun)
  rect(x-R,y-R,R*2,R*2,sphere)
  for(let j=0;j<870;j++){
    const px=x+(rand()-.5)*R*2,py=y+(rand()-.5)*R*2
    path([[px,py],[px+rand()*69,py-rand()*14]],rand()>.5?'#0006190b':'#fffbdd0a',1+rand()*7)
  }
  ctx.restore()
  ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2)
  ctx.strokeStyle=sun+'aa';ctx.lineWidth=2;ctx.stroke()
  if(id===3){
    glow(x,y,R*1.4,'#ff9424')
    ctx.fillStyle='#fff7bd';ctx.beginPath();ctx.arc(x,y,R*.78,0,Math.PI*2);ctx.fill()
  }else if(id!==1){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.28)
    for(let i=0;i<7;i++){
      ctx.beginPath();ctx.ellipse(0,0,R*(2.68+i*.09),R*(.225+i*.011),0,-.15,Math.PI+.18)
      ctx.strokeStyle=i===0?sun+'e0':horizon+'58';ctx.lineWidth=i===2?4:1;ctx.stroke()
    }
    ctx.restore()
  }
  for(let j=0;j<92;j++){
    const px=rand()*w,py=155+rand()*180,b=rand()*135
    path([[px-b,py],[px,py-5],[px+b*1.4,py-1],[px+10,py+rand()*6]],sun+'14')
  }
  glow(x+R*.63,y+R*.71,124,sun+'ae')
  // Recursive rock profiles with the lit edges facing the valley.
  const valley=w*(wide?.725:.69)
  const subdivide=(x0,y0,x1,y1,rough,points)=>{
    if(x1-x0<4){points.push([x1,y1]);return}
    const px=(x0+x1)/2,py=(y0+y1)/2+(rand()-.5)*rough
    subdivide(x0,y0,px,py,rough*.6,points)
    subdivide(px,py,x1,y1,rough*.6,points)
  }
  const ridge=(floor,layer,color,amplitude)=>{
    const pts=[[0,floor]]
    for(let p=0;p<w;p+=106){
      const edge=Math.min(1,Math.abs(p+106-valley)/330)
      const cliffs=id===1&&Math.abs(p+106-valley)>184?1.35:1
      const crest=floor-Math.pow(rand(),1.2)*amplitude*edge*cliffs
      subdivide(p,pts.at(-1)[1],p+106,crest,61,pts)
    }
    path([...pts,[w,h],[0,h]],color)
    for(let k=1;k<pts.length;k++){
      const a=pts[k-1],b=pts[k],s=a[0]<valley?1:-1
      if((b[1]-a[1])*s<0)continue
      const depth=rand()*(layer===0?40:108)
      path([a,b,[b[0]-depth*.3*s,b[1]+depth]],layer===0?sun+'31':glint+'4f')
    }
  }
  if(id===3){
    // Eroded mesas cut the horizon. Alternating slips and crests pick up the sun.
    const dune=(level,offset,shade,crest)=>{
      const pts=[]
      for(let p=0;p<=w;p+=4)pts.push([p,level+Math.sin(p*.009+offset)*22+Math.sin(p*.017+offset*.6)*9])
      path([...pts,[w,h],[0,h]],shade)
      path(pts,crest,2)
    }
    for(let i=0;i<19;i++){
      const px=rand()*w,r=rand()*75+9,top=242+rand()*64
      path([[px-r*2,355],[px-r,top+23],[px-r*.72,top],[px+r*.6,top-5],[px+r,top+45],[px+r*1.4,348]],glint)
    }
    dune(323,1,'#e17b3f',sun)
    for(const [px,top,r] of [[493,216,57],[548,123,24],[1021,226,67],[1117,147,51],[1179,99,23]]){
      path([[px-r*2,416],[px-r,top+94],[px-r*.7,top],[px+r*.6,top-6],[px+r,top+16],[px+r*1.1,top+97],[px+r*2.7,424]],'#78302c')
      const s=px<valley?1:-1
      path([[px,top],[px+r*.6*s,top],[px+r*.9*s,top+29],[px+r*1.27*s,top+141]],'#bc512d')
      for(let k=0;k<8;k++)rect(px-r*.72,top+13+k*k*3,1.52*r,2,'#37152244')
    }
    dune(373,3,gradient(354,h,'#ffb24c','#96302e'),sun)
    dune(411,6,gradient(371,h,'#a44524','#481c32'),glint)
    for(const [px,y,r] of [[694,388,1],[729,397,.7],[975,400,.54]]){
      ctx.save();ctx.translate(px,y);ctx.scale(r,r)
      path([[-5,4],[2,-51],[-2,-88],[4,-88],[11,-39],[6,5]],rock)
      for(let j=0;j<10;j++){
        const angle=j*.63,dx=Math.cos(angle)*54,dy=Math.sin(angle)*30
        path([[0,-87],[dx*.35,-101+dy*.52],[dx*.71,-101+dy*.8],[dx,-83+dy],[dx*.54,-94+dy*.8]],rock)
      }
      ctx.restore()
    }
    dune(459,2,'#381c2b',sky)
    for(let i=0;i<280;i++){
      const px=rand()*w,py=rand()*170+262
      path([[px-20,py+3],[px+rand()*60,py]],'#ffdf972b',1)
    }
    rect(0,380,w,160,gradient(380,h,'#270f2000','#07121edd'))
    return canvas.toDataURL('image/jpeg',.94)
  }
  ridge(323,0,glint,115)
  ridge(367,1,sky,146)
  rect(0,180,w,245,gradient(196,429,horizon+'00',horizon+'b0'))
  ridge(404,2,rock,172)
  glow(valley,357,183,horizon+'92')
  const base=wide?w*.735:w*.693
  const tower=(cx,baseY,scale,major)=>{
    ctx.save();ctx.translate(cx,baseY);ctx.scale(scale,scale)
    const d='#071321',p='#112737'
    path([[-26,0],[-20,-28],[-12,-30],[-8,-152],[6,-174],[13,-28],[19,-23],[26,0]],d)
    rect(-12,-113,25,14,p);rect(-16,-120,32,7,d)
    rect(-5,-187,4,71,d);rect(7,-158,2,85,d)
    rect(-6,-188,6,5,lamp);glow(-3,-187,20,lamp+'cf')
    rect(-9,-108,3,74,glint)
    for(let j=0;j<5;j++)rect(-8,-91+j*12,5,3,lamp)
    if(major){
      for(const s of [-1,1]){
        path([[s*4,-89],[s*29,-69],[s*38,-111],[s*29,-48],[s*16,-46],[s*10,-56]],d)
        path([[s*14,-76],[s*25,-64],[s*33,-90]],lamp,2)
        path([[s*11,-94],[s*56,-24]],d,2)
      }
      rect(-7,-118,19,3,lamp);glow(0,-116,30,lamp+'80')
      const beam=ctx.createLinearGradient(-8,0,8,0)
      beam.addColorStop(0,lamp+'00');beam.addColorStop(.5,lamp+'b4');beam.addColorStop(1,lamp+'00')
      rect(-11,-678,18,490,beam)
    }
    ctx.restore()
  }
  for(let j=0;j<(wide?110:64);j++){
    const u=rand(),px=base+(u-.5)*(wide?1000:570),size=rand()
    const ht=(15+size*74)*(1-Math.abs(.5-u)),py=417-ht
    rect(px,py,13+26*rand(),ht+30,rock)
    if(rand()<.5)rect(px+8,py-21*size,2,24,rock)
    rect(px,py+1,12,2,glint)
    for(let i=0;i<3;i++)if(rand()>.44)rect(px+4+i*4,py+6+rand()*8,2.3,2,lamp)
  }
  tower(base,403,1.06,true)
  tower(base+114,420,.61,false)
  tower(base-146,424,.5,false)
  if(id===1){
    tower(base-79,403,.93,true)
    for(let k=0;k<4;k++){
      const arc=[[-82,229]]
      for(let j=1;j<11;j++)arc.push([-82+j*7,206+rand()*31])
      arc.push([-3,205])
      path(arc.map(([a,b])=>[base+a,b]),k===3?'#ffffff':lamp+'98',k===3?2:4)
    }
  }
  if(wide){
    for(let j=1;j<=6;j++)tower(base-218-j*85,439,.31+rand()*.5,false)
    for(let j=0;j<5;j++){
      const px=base+200+j*39
      rect(px,268+10*j,14,154,rock);rect(px-2,268+10*j,18,5,'#fc755a')
      for(let k=0;k<7;k++)glow(px+k*10,258+10*j-k*11,9+k*5,'#10152663')
    }
  }
  ridge(481,3,'#060f1d',68)
  for(let i=0;i<140;i++){
    const px=rand()*w,py=rand()*180+360,k=rand()
    rect(px,py,2,1+3*k,sun+'c0');if(k>.7)glow(px,py,6,horizon+'a0')
  }
  rect(0,356,w,184,gradient(357,540,'#06122100','#061221d9'))
  return canvas.toDataURL('image/jpeg',.94)
}
