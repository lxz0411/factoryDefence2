import {P,PI,TAU,sides,tint,radiator,vent,stripes} from './kit.js'
import {random} from '../game/data.js'

const pick=(r,l)=>l[Math.floor(r()*l.length)]
const stone=[0x485365,0x3c4859,0x4e5864,0x57606c,0x343f4c,0x505665]
const rust=[0xba5126,0xed6d24,0xcd6332,0xed8240,0x944326]
const quartz=[0x0999d8,0x15b4fa,0x32d4ff,0x147dd1]
const amethyst=[0xa575ff,0x7b47d5,0xb777ff,0xd98aff]

// Fractured rock masses have a common lean, chipped rims, sparse sediment
// seams and lighter, slanted cap faces. Smaller ones use the same profile.
function crag(g,r,x,y,z,w,h,d,c,lean=.15,n=6){
  const a0=r()*TAU,dx=(r()-.5)*.46, dz=(r()-.5)*.46
  const rings=[[],[],[],[]]
  for(let i=0;i<n;i++){
    const a=a0+i*TAU/n
    const sx=Math.sin(a),sz=Math.cos(a),k=.78+r()*.42
    const Y=1+sx*dx+sz*dz+r()*.19
    rings[0].push([x+w*sx*k,y-h*.16,z+d*sz*k])
    rings[1].push([x+w*(sx*k*.91+lean*.4),y+h*Y*(.4+r()*.22),z+d*sz*k*.91])
    rings[2].push([x+w*(sx*k*.69+lean),y+h*Y*.923,z+d*sz*k*.69])
    rings[3].push([x+w*(sx*k*.565+lean),y+h*Y,z+d*sz*k*.565])
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    const k=.85+r()*.31
    for(let a=0;a<3;a++){
      const low=rings[a],hi=rings[a+1]
      const color=tint(c,k*[.59,.88,1.08][a])
      g.tri(low[i],low[j],hi[j],color,-1)
      g.tri(low[i],hi[j],hi[i],tint(color,.915+r()*.159),-1)
    }
    g.tri([x+w*lean,y+h*1.13,z],rings[3][i],rings[3][j],tint(c,k*1.11),-1)
  }
}

export function ridge(g,seed){
  const r=random(seed)
  const h=.39+Math.pow(r(),1.18)*.83
  const lean=(r()-.45)*.69
  crag(g,r,0,-.045,0,.738,h,.678,pick(r,stone),lean,8)
  for(let j=0;j<8;j++){
    const a=TAU*j/8+r()*.3,sz=.134+r()*.224
    const x=Math.sin(a)*.519,z=Math.cos(a)*.514
    crag(g,r,x,-.064,z,sz,h*(.18+r()*.61),sz*.82,pick(r,stone),lean,5)
  }
  for(let i=0;i<19;i++){
    const a=r()*TAU,sz=.036+r()*.128
    const x=Math.sin(a)*(.4+r()*.48),z=Math.cos(a)*(.4+r()*.48)
    g.pebble(x,.014,z,sz,sz*(.34+r()),sz*(r()*.57+.6),pick(r,stone))
  }
}

function crystal(g,r,x,y,z,w,h,c,tilt,yaw,purple){
  g.at(x,y,z,yaw,()=>{
    const n=purple?5:6
    const tip=[w*(r()-.45),h,w*(r()-.45)]
    const ring=(height,scale)=>Array.from({length:n},(_,i)=>[Math.sin(i*TAU/n)*scale*w,height+Math.sin(i*TAU/n)*w*.28,Math.cos(i*TAU/n)*scale*w])
    const a=ring(-.06,.8),b=ring(h*.33,1),q=ring(h-w*1.08,.89)
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      const m=(i%2?.74:1.03)*(1-r()*.19)
      g.quad(a[i],a[j],b[j],b[i],tint(c,m*.68),.16)
      g.quad(b[i],b[j],q[j],q[i],tint(c,m+.1),.3+r()*.38)
      g.tri(q[i],q[j],tip,i%2?tint(c,1.34):purple?0xf6c7ff:0xa6ffff,i%2?.8:1.34)
      if(i%2===0) g.bar(q[i],tip,w*.028,purple?0xfce5ff:P.core,4,1.48)
      if(i===0||i===3)g.bar(b[i],q[i],w*.021,purple?0xf977ff:P.cyan,4,1.59)
    }
  },tilt)
}
export function deposit(g,type,seed){
  const r=random(seed)
  const size=type==='iron'?1.12:1
  g.cyl(0,.042,0,.577,.103,0x343a45,9,.517,-1)
  for(let j=0;j<19;j++){
    const a=TAU*j/19+r()*.71
    const len=(.29+r()*.41)*size,w=.07+r()*.157
    const x=Math.sin(a)*len,z=Math.cos(a)*len
    const stoneColor=type==='iron'&&j%3===1?pick(r,rust):pick(r,stone)
    g.pebble(x,.067,z,w,w*(.65+r()*.49),w*(.53+r()*.96),stoneColor)
    if(j%3===0)g.pebble(x*1.27,.04,z*1.27,w*.41,w*.32,w*.55,stoneColor)
  }
  if(type==='iron'){
    for(let j=0;j<18;j++){
      const a=j*2.4,w=.265-j*.0096
      const len=j===0?0:.17+j*.026
      const x=Math.sin(a)*len,z=Math.cos(a)*len
      const h=w*(1.8+r()*.97)
      const c=pick(r,rust)
      crag(g,r,x,.064,z,w,h,w*1.24,c,(r()-.4)*.53,5)
      if(j>0) {
        for(let k=0;k<2;k++){
          const dx=x+r()*.17-.085,dz=z+r()*.17-.085
          g.pebble(dx,h*.7,dz,w*.36,w*.3,w*.42,0xffa242,0,.79)
        }
      }
    }
    for(let j=0;j<5;j++){
      const a=j*TAU/5
      g.at(0,0,0,a,()=>g.pipe([[0,.65,.064],[.088,.486,.286],[.043,.306,.403],[.067,.163,.526],[-.02,.046,.721]],.014,P.orange,1.97))
    }
  }else if(type==='titanium'){
    for(let j=0;j<12;j++){
      const a=j*2.4,w=.334-j*.014,len=.05+j*.043
      g.at(Math.sin(a)*len,.256,Math.cos(a)*len,a,()=>{
        g.box(0,w*.32,0,w,w*1.46,w,pick(r,[0xeeb036,0xffcb4f,0x9a6528,0xffb727]),.029,.22)
        g.box(0,w*1.061,0,w*.72,.017,w*.72,0xffec8e,.017,.8)
      },.23+r()*.63,(r()-.5)*.65)
    }
  }else{
    const violet=type==='violet'
    for(let j=0;j<15;j++){
      const a=j*2.4+r()*.39
      const len=j===0?0:.138+j*.024
      const h=(1-j*.05)*(.91+r()*.22)
      crystal(g,r,Math.sin(a)*len,.043,Math.cos(a)*len,.183-j*.0068,h,pick(r,violet?amethyst:quartz),.06+j*.053,a,violet)
    }
  }
}
export function wreck(g,seed,n) {
  const r=random(seed)
  if(n===4){
    // A derelict six-wheel hauler. Its right side has sunk into the ash.
    const paint=0x995125
    g.at(0,.164,0,-.196,()=>{
      g.box(0,.083,0,1.41,.265,.72,P.dark,.073)
      g.box(0,.211,0,1.34,.086,.707,paint,.031)
      g.box(.385,.289,0,.573,.31,.674,paint,.06)
      g.box(.346,.453,0,.517,.254,.669,0x182837,.044)
      g.box(.294,.59,0,.574,.059,.723,0xba7041,.041)
      g.box(.611,.47,.033,.023,.229,.03,P.iron)
      g.box(.701,.147,0,.075,.084,.823,0x573e33)
      g.box(-.333,.335,0,.745,.194,.571,0x332a27,.076)
      for(const s of sides){
        g.box(-.343,.394,s*.31,.668,.211,.081,paint,.041)
        for(let j=0;j<4;j++)g.box(-.591+j*.173,.396,s*.358,.066,.188,.017,0x503d31)
        g.box(.331,.481,s*.333,.033,.195,.017,P.iron)
        g.box(.668,.306,s*.24,.041,.074,.108,s===1?0xff8b36:P.void,.012,s===1?.619:0)
        for(let j=0;j<3;j++){
          const x=.456-j*.462
          g.at(x,.02,.411*s-.086*(j===2),.031+j*.026,()=>{
            g.cyl(0,0,0,.212,.161,0x201e20,12)
            g.cyl(0,.083,0,.144,.026,0x573832,10)
            g.cyl(0,.106,0,.095,.057,0x413f40,8)
            g.cyl(0,.129,0,.045,.037,0x836146,6)
          },PI*s*.5)
        }
      }
      for(let j=0;j<8;j++){
        const a=j*2.391,w=.068+r()*.086
        g.pebble(-.358+Math.sin(a)*.198,.421,.111*Math.cos(a),w,w*.65,w*.85,j%3?0x2d2826:0xdc4d17,0,j%3?-1:.75)
      }
      g.beam([.104,.594,-.217],[-.11,.865,-.284],.022,.018,0x392b25)
      g.beam([-.097,.245,.29],[-.285,.679,.419],.041,.028,0x90563b)
      radiator(g,.219,.618,0,.208,.384,5,0x6a584a)
      g.box(.496,.627,.056,.034,.021,.291,0xb1a485)
    },.144,-.109)
  }else if(n===5){
    // A severed thruster bell, missing cowling panels and exposed vanes.
    g.at(.086,.316,.01,-.271,()=>{
      g.cyl(0,-.077,0,.366,.892,0x413e3c,14,.42)
      g.band(0,.345,0,.279,.441,.198,0x714a33,0,18)
      g.band(0,.46,0,.335,.437,.048,0x8c7564,0,18)
      g.cyl(0,.394,0,.339,.067,0x221c1c,18)
      g.cyl(0,.442,0,.139,.136,0x64422b,10,.075)
      g.band(0,.428,0,.113,.152,.013,0xf64d1c,.943,11)
      g.repeat(14,.241,.435,(k,j)=>{
        if(j!==3&&j!==4)k.at(0,0,0,.416,()=>k.box(0,0,0,.06,.04,.194,j%2?0x977458:0x605552),.076,.541)
      })
      for(let j=0;j<8;j++){
        const a=j*TAU/8
        if(j===5||j===4)continue
        g.band(0,-.096,0,.394,.461,.581,j%2?0x9e552f:0x60534b,0,3,a,.714)
        g.band(0,.146,0,.432,.472,.056,0x382e2a,0,3,a,.714)
        g.band(0,-.279,0,.411,.467,.062,0x968367,0,3,a,.714)
      }
      g.band(0,-.454,0,.291,.428,.083,P.dark,0,16)
      g.pipe([[-.232,-.324,-.371],[-.34,-.163,-.453],[-.292,.274,-.401],[-.321,.315,-.54]],.031,0x8f5334)
    },1.031,-.055)
    g.beam([-.504,.065,-.477],[-.61,.69,.092],.036,.052,0x674734)
  }else if(n===0) {
    // Overturned freight capsule with a torn-open sliding door.
    g.at(0,.18,0,.21,()=>{
      g.box(0,.037,0,1.135,.493,.64,0x703d2b,.029)
      g.box(0,.257,0,1.052,.085,.599,0xa24f2a,.037)
      for(let i=0;i<9;i++){
        g.box(.112*i-.454,.31,0,.031,.039,.549,0x683c30)
        g.box(.112*i-.454,0,.32,.035,.427,.031,0x875036)
      }
      for(const s of sides){
        g.box(s*.527,.073,0,.067,.529,.705,P.iron,.016)
        g.box(s*.56,.046,0,.054,.394,.537,P.void)
        g.box(0,.286,s*.33,1.142,.061,.065,P.dark)
      }
      g.box(-.219,.107,.335,.193,.103,.018,0xb7ad8a)
      stripes(g,.35,.262,.335,.208,.047,3)
    },-.153,.159)
  } else if(n===1){
    // Broken utility pipe. Ribs and barrel flanges are modeled separately.
    g.at(0,.239,0,-.34,()=>{
      g.at(0,0,0,0,()=>{
        g.band(0,0,0,.23,.288,1.279,0x5c4941,0,14)
        for(const s of sides){
          g.band(0,s*.586,0,.233,.351,.111,0x8a5033,0,14)
          g.band(0,s*.347,0,.247,.301,.065,P.iron,0,14)
        }
        g.band(0,-.165,0,.27,.302,.089,0xa96634,0,14)
      },.016,PI*.53)
      g.bar([-.513,.257,.144],[.471,.321,.144],.034,0x936849)
    },-.451)
  }else if(n===2){
    g.at(-.097,0,.057,r()*.49,()=>{
      g.box(0,.193,-.063,.712,.492,.598,0x484e58,.035)
      g.box(.021,.414,-.064,.779,.124,.636,P.iron,.034)
      vent(g,0,.48,-.024,.202)
      g.box(0,.208,.211,.55,.252,.102,P.black,.02)
      for(let j=0;j<4;j++)g.box(0,.114+j*.066,.274,.504,.028,.015,0x996446)
      g.box(-.29,.531,.164,.045,.206,.055,P.oxide)
      for(let j=0;j<4;j++){
        const x=j*.172-.254
        g.bar([x,.417,-.254],[x+(r()-.5)*.32,.68+r()*.46,-.167],.024,P.iron,6)
      }
    },-.23,.13)
  }else {
    // Skeletal truss and fallen girder.
    g.at(0,0,0,.27,()=>{
      for(const s of sides) {
        g.beam([s*.252,.012,0],[s*.192-.196,s*.305+1.04,.012],.093,.131,0x523e36)
        g.beam([s*.271,.031,-.29],[s*.225-.172,.769,0],.042,.061,0x96664a)
      }
      for(let j=0;j<3;j++){
        g.beam([-.265-j*.083,j*.266,0],[.213-j*.056,j*.266+.26,0],.051,.086,P.dark)
        g.beam([-.27-j*.052,j*.255+.267,0],[.237-j*.057,j*.266,0],.042,.086,0x965d3e)
      }
      g.beam([-.67,.14,.192],[.556,.457,.06],.104,.076,P.iron)
    })
  }
  for(let j=0;j<15;j++){
    const w=.06+r()*.162
    g.at(r()-.5,r()*.073,r()-.5,r()*TAU,()=>{
      g.box(0,0,0,w,w*.65,w*1.49,r()<.3?0x694332:pick(r,stone))
    },r(),r())
  }
}
export function cache(g){
  g.box(0,.185,0,.644,.375,.505,P.orange,.044)
  g.box(0,.36,0,.689,.106,.557,P.ice,.043)
  g.box(0,.426,0,.284,.031,.199,P.black)
  g.box(0,.448,0,.183,.023,.056,P.mint,0,1.83)
  g.box(0,.448,0,.053,.021,.164,P.mint,0,1.83)
  for(const s of sides){
    g.box(s*.225,.231,0,.082,.427,.576,P.iron,.019)
    g.box(s*.225,.257,.283,.065,.089,.038,P.mint,0,2.13)
  }
}
export function nest(g,seed) {
  const r=random(seed)
  g.cyl(0,.035,0,.74,.099,0x6d1826,14,.712,.36)
  g.band(0,.083,0,.5,.655,.035,P.red,2.6,18)
  g.cyl(0,.109,0,.418,.06,0x2c0e1b,16)
  g.repeat(16,.667,0,(k,j)=>{
    const h=.2+r()*.668
    k.at(0,.045,.042,0,()=>{
      k.cyl(0,h*.45,0,.182,h,0x471425,5,.004)
      k.cyl(0,h*.26,0,.208,h*.49,0x242134,5,.121)
      k.cyl(0,h*.58,0,.081,.047,P.red,5,.069,1.8)
    },.22+r()*.527)
    k.pebble(0,.083,.156,.16,.19,.225,0x352333)
    if(!(j%3))k.sphere(0,.21,.236,.088,.123,.081,P.red,1.7,8)
  })
}
export function waste(g,seed){
  const r=random(seed)
  for(let j=0;j<76;j++){
    const x=r()*3-1.5,z=r()*3-1.5
    const w=.011+(r()**4)*.073
    const c=pick(r,stone)
    if(w>.038)g.pebble(x,.007,z,w,w*.51,w*.865,c)
    else g.tri([x-w,.013,z],[x+w,.013,z+w],[x,.013,z-w],c,-1)
  }
  for(let i=0;i<6;i++){
    const x=r()*2.8-1.4,z=r()*2.8-1.4
    for(let j=0;j<7;j++){
      const w=.011+r()*.019,h=.049+r()*.091
      const a=TAU*r(),dx=Math.sin(a)*r()*.153,dz=Math.cos(a)*r()*.153
      g.tri([x+dx-w,.004,z+dz],[x+dx+w,.004,z+dz],[x+dx*1.52,h,z+dz*1.65],j%2?0x80684d:0x928366,-1)
    }
  }
}
