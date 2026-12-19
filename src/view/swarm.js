import {sides,PI,TAU,P,tint} from './kit.js'
const shells={
  crawler:[0xb83524,0xff532a,0xffc83d],
  swift:[0xbc4c18,0xff911c,0xffed69],
  swarm:[0x9b2037,0xfa2536,0xff936a],
  brute:[0x464153,0xe53e31,0xff8d33],
  queen:[0x691d42,0xf63468,0xffbf5c]
}

// A tapered triangular blade: wide at the hinge, sharp at the free tip.
function fang(g,a,b,r,c,e=0){
  const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z
  const size=Math.hypot(dx,dy,dz)
  const flat=Math.hypot(dx,dz)
  const nx=flat>0?dz/flat:1,nz=flat>0?-dx/flat:0
  const px=dy*nz/size,py=(dz*nx-dx*nz)/size,pz=-dy*nx/size
  const v=(u,l)=>[x+(nx*u+px*l)*r,y+py*l*r,z+(nz*u+pz*l)*r]
  const p=v(0,1),q=v(.88,-.54),s=v(-.88,-.54)
  g.tri(p,b,q,c,e).tri(q,b,s,c,e).tri(s,b,p,c,e).tri(p,q,s,c,e)
}
function plate(g,x,y,z,w,h,d,c,light=0) {
  const top=[x,y+h,z-d*.15],bottom=[x,y-h*.83,z]
  let prev=[x,y,z+d]
  for(let j=1;j<=6;j++){
    const p=[x+w*Math.sin(j*TAU/6),y,z+d*Math.cos(j*TAU/6)]
    g.tri(prev,p,top,j%2?c:tint(c,.89),light)
    g.tri(prev,bottom,p,tint(c,.65),light)
    prev=p
  }
}
export function carapace(g,type,low=false) {
  const [base,light,eye]=shells[type]
  const queen=type==='queen'
  const brute=type==='brute'||queen
  const w=brute?.196:type==='swift'?.121:.154
  const body=brute?.201:.15
  if(low&&!queen){
    plate(g,0,body,.032,w,.123,.239,0x291f34)
    plate(g,0,body+.036,-.089,w*1.153,brute?.159:.111,.206,base)
    plate(g,0,body+.033,.143,w*.894,.088,.123,light,.221)
    for(const s of sides){
      fang(g,[s*.067,body+.01,.21],[s*.143,body-.065,.312],.042,0x481324)
      fang(g,[s*.08,body+.058,.181],[s*.03,body+.072,.269],.024,eye,2)
      fang(g,[s*w*.45,body+.103,.061],[s*w*.897,body+.106,-.228],.032,light,1.48)
      if(type==='swift')fang(g,[s*.074,.261,-.09],[s*.128,.329,-.337],.046,eye,.7)
      if(brute)for(let j=0;j<3;j++)fang(g,[s*.093,body+.11,.021-j*.101],[s*.16,body+.216,-.057-j*.101],.051,light,.77)
    }
    g.box(0,body+(brute?.177:.135),-.083,.056,.034,.163,light,0,1.104)
    return
  }

  g.pebble(0,body,.018,w,.13,.24,0x241829,0,0)
  g.pebble(0,body+.027,-.107,w*1.044,brute?.151:.115,.207,base,0,0)
  g.pebble(0,body,.157,w*.81,.093,.124,0x3e1224,0,0)
  for(const s of sides){
    fang(g,[s*.07,body-.014,.196],[s*.136,body-.064,.315],.044,base)
    fang(g,[s*.13,body-.057,.292],[s*.061,body-.067,.322],.029,0xd5855c)
    g.beam([s*.093,body+.048,.209],[s*.019,body+.061,.253],.034,.028,eye,1.73)
    g.beam([s*w*.52,body+.083,.008],[s*w*.76,body+.106,-.164],.033,.025,light,1.21)
    for(let i=0;i<3;i++){
      const d=i*.109
      plate(g,s*w*.56,body+.062,.082-d,w*.634,brute?.111:.073,.103,base)
      fang(g,[s*w*.855,body+.094,.091-d],[s*w*1.293,body+.121,.006-d],.034,light,.83)
    }
  }
  g.box(0,body+(brute?.185:.148),-.096,.061,.039,.201,light,0,1.48)
  if(type==='swift'){
    for(const s of sides)fang(g,[s*.099,body+.048,-.088],[s*.147,.294,-.389],.05,eye,.61)
  }
  if(brute){
    for(let j=0;j<3;j++){
      plate(g,0,.372-j*.021,.018-j*.116,.116,.037,.068,base)
      for(const s of sides){
        fang(g,[s*.128,body+.089,.013-j*.109],[s*.197,.496-j*.024,-.053-j*.121],.054,base)
        fang(g,[s*.169,.416-j*.024,-.029-j*.119],[s*.206,.507-j*.024,-.063-j*.122],.027,light,.7)
      }
    }
  }
  if(queen){
    // Crown of translucent-looking spines and armored scythes. The abdomen
    // reads as a ringed furnace from the strategic camera.
    g.sphere(0,.296,-.203,.217,.211,.251,0x37172c,0,11)
    g.sphere(0,.48,-.189,.138,.069,.146,0x92102e,.7,10)
    g.torus(0,.511,-.184,.105,.012,light,1.83,14)
    g.sphere(0,.554,-.184,.065,.064,.065,0xff9c58,1.62,8)
    for(const s of sides){
      fang(g,[s*.132,.293,-.197],[s*.255,.611,-.383],.087,0x661733)
      fang(g,[s*.187,.397,-.265],[s*.257,.634,-.394],.044,light,1.35)
      g.pebble(s*.188,.337,-.244,.066,.096,.088,light,0,.721)
      g.bar([s*.107,.169,.073],[s*.309,.298,.136],.048,base,7)
      plate(g,s*.314,.266,.159,.094,.11,.133,base)
      fang(g,[s*.305,.272,.18],[s*.311,.128,.427],.088,0x6c1431)
      fang(g,[s*.31,.131,.394],[s*.145,.059,.428],.059,0xf9af85,.4)
      fang(g,[s*.334,.31,.087],[s*.432,.409,.053],.043,light,1)
      g.beam([s*.31,.313,.187],[s*.318,.16,.394],.023,.028,light,1.38)
      for(let i=0;i<3;i++)g.sphere(s*(.044+i*.048),.253,.221-i*.034,.022,.021,.022,eye,1.75,6)
    }
  }
}

export function claws(g,type,set,low=false) {
  const brute=type==='brute'||type==='queen'
  for(let n=0;n<3;n++) {
    const s=(n%2?1:-1)*set,z=.114-n*.116
    const knee=[s*(brute?.276:.201),brute?.27:.202,z*1.31]
    const foot=[s*(brute?.35:.277),.006,z*1.83]
    if(low&&type!=='queen'){
      fang(g,knee,[s*.036,.116,z],brute?.066:.046,0x461e2f)
      fang(g,knee,foot,brute?.047:.032,0x301926)
    }else{
      g.beam([s*.069,.116,z],knee,brute?.053:.031,.04,0x492038)
      fang(g,knee,foot,brute?.059:.038,0x321725)
      plate(g,...knee,.036,.043,.039,shells[type][0])
      fang(g,knee,[s*(brute?.32:.241),.078,z*1.58],.024,shells[type][1],.33)
    }
  }
}
