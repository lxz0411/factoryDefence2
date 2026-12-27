import {random} from './game/data.js'

// Painted once when the stage map is opened. Each horizon, orbit, cliff
// and station is drawn from its own seed, independent of the simulation.
const palettes=[
  ['#071728','#19567e','#9cefff','#e3fbff','#52f3ff','#0a2033','#6db4cd'],
  ['#0c092a','#4b377c','#e7b0ff','#fff8ff','#9bdeff','#16152f','#a990dd'],
  ['#110f21','#853d37','#ffb252','#fff0b2','#77edff','#211d29','#be6b4e'],
  ['#332344','#df6840','#ffd06b','#fff8c2','#75feeb','#411f27','#f89740']
]
const paintings=new Map()
export function landscape(id){
  if(!paintings.has(id))paintings.set(id,paint(id))
  return paintings.get(id)
}
function paint(id){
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
  const disc=(x,y,r,c)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
  }
  const [x,y,R]=[[934,157,106],[700,136,73],[678,246,64],[864,198,84]][id]
  if(id===0){
    // Wind-sheared curtains over the polar pass.
    for(let k=0;k<2;k++){
      ctx.save()
      ctx.globalCompositeOperation='lighter'
      for(let i=0;i<w;i+=2){
        const u=i/w,tail=40+rand()*86
        const low=82+u*104+Math.sin(u*9-1.7)*57+k*41+9*Math.cos(u*22)
        const opacity=(.036+Math.pow(Math.sin(i*.026),4)*.12+rand()*.034)*Math.sin(Math.PI*u)
        ctx.globalAlpha=opacity
        path([[i-47,low-tail],[i+1,low]],gradient(low-tail,low,'#3694ee00','#25ffe8','#4effcf','#4effd700'),3)
      }
      ctx.restore()
    }
  }
  for(let j=0;j<(id>1?195:750);j++){
    const px=rand()*w,py=rand()*(id>1?135:265),t=rand()
    rect(px,py,t*1.8,t*1.8,'#fff9')
    if(t>.987)glow(px,py,8,lamp+'7f')
  }
  glow(x,y,R*2.85,horizon+'ad')
  if(id===1){
    // A bright, off-centre corona behind a nearly eclipsed satellite.
    glow(x+12,y-8,R*1.48,'#ffe4fe')
    disc(x,y,R+3,'#ffd4ff')
    disc(x-1,y+2,R+1,gradient(y-R,y+R,'#080a22','#32245a','#935fbc'))
    glow(x+R*.79,y-R*.59,47,'#ffceef')
    glow(x+R*.79,y-R*.59,14,'#ffffff')
    disc(x+R+74,y-27,11,'#c49ae4')
    disc(x+R+78,y-25,11,'#49336d')
  }else if(id===0){
    const orbit=(a,b)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(-.25)
      for(let i=0;i<9;i++){
        ctx.beginPath();ctx.ellipse(0,0,R*(1.62+i*.119),R*(.181+i*.016),0,a,b)
        ctx.strokeStyle=i===0?sun+'e0':horizon+'7d';ctx.lineWidth=i===2?5:1;ctx.stroke()
      }
      ctx.restore()
    }
    orbit(Math.PI,2*Math.PI)
    ctx.save()
    ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.clip()
    const sphere=ctx.createRadialGradient(x-R*.41,y-R*.43,R*.03,x,y,R)
    sphere.addColorStop(0,'#152443');sphere.addColorStop(.54,'#1b4a69');sphere.addColorStop(.9,'#93deed');sphere.addColorStop(1,sun)
    rect(x-R,y-R,R*2,R*2,sphere)
    for(let j=0;j<1380;j++){
      const px=x+(rand()-.62)*R*2,py=y+(rand()-.47)*R*2
      path([[px,py],[px+rand()*69,py-rand()*14]],rand()>.5?'#0006190c':'#fffbdd0b',1+rand()*6)
    }
    ctx.restore()
    orbit(0,Math.PI)
    glow(x+R*.73,y+R*.69,46,sun+'a3')
  }else{
    // Dust obscures the lower limb of the local sun.
    glow(x,y,R*3.4,'#ff992c')
    glow(x,y,R*1.44,'#ffe68e')
    disc(x,y,R,gradient(y-R,y+R,'#fffdda','#ffe794','#ffae4c'))
    if(wide)rect(0,78,w,280,gradient(78,355,'#5f253000','#ff632e18','#462c3700'))
  }
  for(let j=0;j<(id>1?195:82);j++){
    const px=rand()*w,py=(id>1?73:151)+rand()*202,b=rand()*154
    path([[px-b,py],[px,py-5],[px+b*1.4,py-1],[px+10,py+rand()*5]],id>1&&j%3?'#4624351a':sun+'13')
  }
  if(id===1){
    for(let i=0;i<55;i++){
      const px=440+rand()*784,py=23+Math.cos(px/141)*43+rand()*60
      glow(px,py,45+rand()*99,'#33256544')
    }
  }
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
      const depth=rand()*(layer===0?35:73)
      path([a,b,[b[0]-depth*.3*s,b[1]+depth]],layer===0?sun+'29':glint+'3d')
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
    // A plated crest surfaces behind the leeward dune.
    for(let i=0;i<10;i++){
      const t=i/9,px=980-151*t*t,py=428-196*t
      ctx.save();ctx.translate(px,py);ctx.rotate(-.25-.74*t)
      const r=19+t*12
      path([[-r,18],[-r-6,-8],[0,-21],[r+11,-9],[r+4,16],[0,27]],rock)
      path([[-r-4,-6],[0,-19],[-9,-2],[-r+6,8]],'#bc5030')
      path([[r-5,12],[r+28,28],[r+8,-7]],rock)
      path([[-r+5,4],[0,-4],[r-3,3]],'#fa8746',2)
      ctx.restore()
    }
    ctx.save();ctx.translate(826,228)
    disc(0,0,36,'#491d2b')
    for(let i=0;i<11;i++){
      ctx.rotate(Math.PI*2/11)
      path([[-7,-17],[-15,-47],[-5,-39],[2,-55],[11,-25]],rock)
      path([[-6,-18],[-11,-40],[2,-25]],'#e68037')
    }
    disc(0,0,19,'#ef541d')
    disc(0,0,11,'#ffcd4d')
    glow(0,0,36,'#ff914d')
    ctx.restore()
    for(let i=0;i<260;i++){
      const a=rand(),px=963+(rand()-.58)*350,py=391-a*96
      glow(px,py,10+rand()*39,'#f9b04a38')
      if(i%3===0)rect(px,py-rand()*19,3,3,'#723129')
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
  if(id===0){
    const peak=(cx,top,r)=>{
      const side=[[cx-r,363]]
      subdivide(cx-r,363,cx,top,46,side)
      subdivide(cx,top,cx+r,361,62,side)
      path([...side,[cx+r,425],[cx-r,425]],gradient(top,403,'#325373','#1a405d','#102538'))
      ctx.save()
      ctx.clip()
      for(let i=0;i<side.length;i+=2){
        const [x,y]=side[i],facing=x>cx
        const d=rand()**2*132+23,dx=d*(facing?-.42:-.21)
        const c=facing?'#bcf7ff80':'#93daf338'
        path([[x,y-4],[x+16,y-6],[x+dx*.33,y+d*.26],[x+dx*.29,y+d*.13],[x+dx,y+d]],c)
      }
      path([[cx-r,top],[cx+r,top-55],[cx+r,top+42],[cx+26,top+36],[cx-32,top+80],[cx-12,top+40],[cx-r,top+77]],'#ceffff82')
      ctx.restore()
    }
    peak(697,212,179);peak(528,141,213);peak(1190,150,179)
    rect(0,210,w,180,gradient(217,390,'#99f4ff00','#7ebfdf9e'))
  }
  ridge(404,2,rock,id===0?97:wide?117:177)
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
      if(id===0)rect(-11,-678,18,490,beam)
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
  if(id===0){
    tower(base,403,1.06,true)
    tower(base+114,420,.61,false)
    tower(base-146,424,.5,false)
    for(let i=0;i<490;i++){
      const px=rand()*w,py=rand()**.94*425,n=rand()**3*3
      if(n>2.71)glow(px,py,8,'#bfecff77')
      path([[px,py],[px+n*2,py-n*.81]],'#d9f9ffa8',n*.7+.2)
    }
  }
  if(id===1){
    // Twin cliff batteries and a suspended service bridge. Each discharge
    // branches at a different depth and is painted in a halo and a core.
    for(const [cx,side,height] of [[605,-1,293],[1014,1,262]]){
      const face=[[cx+side*292,height-72],[cx+side*41,height-43],[cx+side*30,height-12],[cx,height],[cx-side*20,height+51],[cx+side*11,height+67],[cx+side*23,437],[cx+side*330,468]]
      path(face,gradient(height-32,427,'#282449','#141834','#080d21'))
      path([face[2],face[3],face[4],face[5],face[6]],'#b681e865')
      for(let i=0;i<18;i++){
        const x=cx+side*(rand()*165+14)
        path([[x,height-rand()*22],[x+side*13,height-9],[x+side*31,height+rand()*107]],'#c0a2fd26')
      }
    }
    for(const dir of [-1,1])for(let j=0;j<2;j++){
      const pts=[]
      for(let k=0;k<=40;k++){
        const t=k/40,px=568+t*492,py=242-53*t+4*j+Math.sin(Math.PI*t)*(120+dir*13)
        pts.push([px,py])
        if(!j&&dir>0&&k%2===0)rect(px,py,2,396-py,'#192242')
      }
      path(pts,dir<0?'#1a1632':'#242848',3)
    }
    rect(558,382,532,19,'#171834')
    for(let i=0;i<51;i++)rect(565+i*10,386,6,3,i%11?'#bca7f1':'#fffacb')
    tower(568,322,.94,true)
    tower(1059,282,.97,true)
    tower(998,311,.56,false)
    function arc(points,w){
      for(const [color,scale] of [['#c156ff21',13],['#91cbff74',4.2],['#e4faff',1]])path(points,color,w*scale)
    }
    function fork(x0,y0,x1,y1,n,noise){
      const pts=[]
      for(let i=0;i<=n;i++){
        const t=i/n
        pts.push([x0+(x1-x0)*t+(i&&i<n?(rand()-.5)*noise:0),y0+(y1-y0)*t+(i&&i<n?(rand()-.5)*noise:0)])
      }
      return pts
    }
    const line=[[565,147],[664,194],[731,186],[779,214],[854,139],[917,152],[977,122],[1056,101]]
    const pts=[]
    for(let i=1;i<line.length;i++)pts.push(...fork(...line[i-1],...line[i],7,26))
    arc(pts,2.4)
    arc(fork(779,214,712,276,11,22),1.2)
    arc(fork(854,139,930,-15,18,22),2)
    arc(fork(917,152,935,211,9,17),1)
    for(const [x,y] of [[565,147],[1056,101],[854,139]]){
      glow(x,y,69,'#8addffb4');glow(x,y,27,'#ebfcff')
    }
  }
  if(wide){
    // Refinery stacks, counterweights and cooling towers over the basin.
    const ember='#ffb641',steel='#19182b'
    for(const [x,y,r] of [[539,243,22],[779,204,37],[871,161,57],[944,210,32],[1113,260,38]]){
      for(let j=0;j<41;j++){
        const t=j/40,dx=(106+120*t)*t+(rand()-.5)*r*.92
        glow(x+dx,y-144*t-rand()*16,r*(.43+t*.97),'#35172b65')
      }
      path([[x-r*.94,392],[x-r*.42,y+95],[x-r*.41,y+41],[x-r*.56,y],[x+r*.56,y],[x+r*.44,y+63],[x+r*.59,y+110],[x+r,392]],steel)
      path([[x-r*.57,y],[x-r*.24,y],[x-r*.26,y+63],[x-r*.61,y+192],[x-r*.79,y+162],[x-r*.42,y+73]],'#833a34')
      for(let j=0;j<4;j++)rect(x-r*.58,y+j*12,1.16*r,j?2:7,j?rock:ember)
      for(let j=0;j<8;j++)rect(x-r*.28+j*r*.07,y+7,1,20,'#fa6e4f')
      glow(x,y,r,'#ff76285e')
      rect(x-r*.6,y-2,r*.2,3,sun)
      glow(x-r*.54,y,12,'#ff9d49')
    }
    for(const [x,y,len] of [[1000,140,114],[472,205,91],[635,239,67]]){
      rect(x-4,y-36,8,365-y+36,rock)
      rect(x-len,y,len*1.54,8,steel)
      rect(x+len*.24,y-6,len*.31,25,steel)
      path([[x-len,y],[x,y-32],[x+len*.51,y]],steel,2.2)
      path([[x-20,351],[x+3,y-22],[x+16,351]],steel,4)
      rect(x-len+19,y,2,58,steel);rect(x-len+14,y+58,12,7,steel)
      rect(x-2,y-39,4,6,ember);glow(x,y-36,11,ember)
    }
    for(const [x,y] of [[513,345],[772,317]]){
      rect(x,y,425,13,'#141625');rect(x,y,425,2,'#ff8848')
      for(let j=0;j<15;j++){
        const u=x+j*28
        path([[u,y],[u+13,y-17],[u+28,y]],steel,2)
        if(j%3===0){
          rect(u,y-6,6,100,steel)
          rect(u-3,y+5,9,3,sun)
          glow(u,y,15,'#ff572b8e')
        }
      }
    }
    for(let j=0;j<275;j++){
      const px=460+rand()*680,py=rand()*260+127
      const alpha=rand()**2
      if(alpha>.91)glow(px,py,10,'#fc4d1a91')
      path([[px,py],[px+2+alpha*2,py-2-6*alpha]],alpha>.73?'#ffdd82ce':'#ff9154ac',.6+alpha)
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
