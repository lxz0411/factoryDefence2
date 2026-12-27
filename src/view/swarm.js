import {sides,PI,TAU,P,tint} from './kit.js'
const shells={
  crawler:[0xb83524,0xff532a,0xffc83d],
  swift:[0xbc4c18,0xff911c,0xffed69],
  swarm:[0x9b2037,0xfa2536,0xff936a],
  brute:[0x464153,0xe53e31,0xff8d33],
  queen:[0x691d42,0xf63468,0xffbf5c],
  boss:[0x65152b,0xff3f20,0xffd473]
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
// The same chitin plates, jointed legs and mandibles as its brood. A flared
// mantle and a bright crown around the dorsal eye read from straight above.
function tyrant(g){
  const dark=0x281528,red=0xb51e31,rim=0xe46131,gold=0xffc34c
  g.sphere(0,.247,-.08,.246,.202,.323,dark,0,14)
  g.pebble(0,.286,.163,.203,.142,.176,0x54132a,1)
  g.pebble(0,.325,-.176,.241,.196,.247,0x6a1224,1)
  for(const s of sides){
    for(let j=0;j<4;j++){
      const z=.125-j*.12,y=.298+.033*Math.sin(j*1.09)
      plate(g,.168*s,y,z,.114,.112,.141,j%2?0x78142a:red)
      fang(g,[s*.13,y+.092,z+.051],[s*.278,y+.093,z-.077],.035,rim,.42)
      fang(g,[s*.203,y+.048,z],[s*.309,y+.132,z-.165],.053,dark)
    }
    // Three swept blades per wing, with a glowing inner seam.
    for(let j=0;j<3;j++){
      const root=[s*(.129+j*.019),.345,.104-.116*j]
      const tip=[s*(.552-.062*j),.424+.066*j,-.176-.194*j]
      const ridge=[s*(.244+j*.016),.439,.083-.129*j]
      fang(g,root,tip,.144,0x3b1a30)
      fang(g,ridge,tip,.084,j===1?0xa52332:0x871832)
      fang(g,[ridge[0],ridge[1]+.046,ridge[2]],tip,.031,j===1?gold:rim,1.28)
      fang(g,[s*.258,.385,.115-j*.104],[s*(.392+.04*j),.356,.083-j*.117],.041,red,.38)
    }
    // Forward horns and two scythe arms.
    plate(g,s*.095,.322,.218,.09,.08,.123,red)
    fang(g,[s*.079,.365,.227],[s*.173,.551,.371],.07,0x3e1831)
    fang(g,[s*.133,.48,.312],[s*.17,.568,.387],.037,gold,1.12)
    g.bar([s*.136,.22,.101],[s*.345,.284,.203],.057,dark,7)
    plate(g,s*.348,.283,.204,.125,.137,.147,red)
    fang(g,[s*.365,.272,.22],[s*.365,.126,.462],.102,dark)
    fang(g,[s*.394,.341,.204],[s*.37,.172,.47],.058,rim,.69)
    fang(g,[s*.36,.157,.422],[s*.141,.08,.481],.058,gold,.92)
    fang(g,[s*.082,.191,.26],[s*.118,.129,.369],.054,0x941729)
    fang(g,[s*.121,.139,.353],[s*.059,.155,.396],.032,0xff9360,.58)
    for(let j=0;j<3;j++)g.sphere(s*(.044+.045*j),.284+j*.012,.312-.031*j,.023,.024,.021,0xffec98,2.2,6)
  }
  g.sphere(0,.414,-.103,.202,.153,.204,dark,0,12)
  g.torus(0,.501,-.103,.179,.022,0x8f3d35,0,20)
  g.torus(0,.549,-.103,.135,.014,gold,1.48,20)
  g.sphere(0,.56,-.103,.109,.107,.109,0xff4417,1.02,14)
  g.sphere(0,.638,-.103,.047,.047,.063,0xffdc6a,2.35,9)
  for(let j=0;j<9;j++){
    const a=(j+1)*TAU/10
    const x=Math.sin(a),z=Math.cos(a),h=.615-.109*z
    fang(g,[x*.157,.47,z*.157-.103],[x*.283,h,z*.283-.103],.063,0x93162b)
    fang(g,[x*.219,.479+(h-.47)*.48,z*.219-.103],[x*.302,h+.021,z*.302-.103],.037,gold,1.17)
  }
}
function sandBody(g,big,low){
  const shell=big?0x802844:0xae482a,crest=big?0xff5a17:0xf6ac37,throat=big?0xff351c:0xff8214
  const segments=big?6:5
  for(let j=0;j<segments;j++){
    const u=j/(segments-1),w=(big?.259:.193)*(1-u*.67),z=.076-.55*u
    const x=Math.sin(u*4.3)*.102,y=.161-u*.128
    plate(g,x,y,z,w,w*.75,.137,tint(shell,1-u*.35))
    if(low)continue
    plate(g,x,y+.064,z-.012,w*.86,w*.55,.083,tint(crest,1.-u*.33))
    fang(g,[x,y+.079,z],[x,y+.154+w*.43,z-.124],w*.3,shell)
    for(const s of sides){
      fang(g,[x+s*w*.65,y+.038,z],[x+s*w*1.49,y+.078,z-.109],w*.378,shell)
      g.beam([x+s*w*.332,y+w*.68,z-.025],[x+s*w*.853,y+.051,z+.043],.017,.019,throat,1.43)
    }
  }
  if(low)return
  const size=big?.245:.179
  // Nested rows of hooked teeth around an open, incandescent throat.
  g.at(0,.296,.197,0,k=>{
    k.cyl(0,-.048,0,size*.73,.196,0x531d2b,12,size)
    k.cyl(0,.057,0,size*.86,.023,0x270f26,14)
    k.band(0,.073,0,size*.192,size*.593,.01,throat,1.25,14)
    k.cyl(0,.083,0,size*.27,.018,0xffdf87,10,size*.261,1.8)
    k.repeat(big?14:10,size*.893,.068,(m,j)=>{
      const extra=big&&j%2===0?.064:0
      fang(m,[0,0,0],[0,.103+extra,.039+extra],size*.32,j%2?crest:shell)
      fang(m,[0,.035,-.017],[0,.112,-size*.404],size*.164,0xffdea0,.23)
    })
    if(big)k.repeat(5,size*1.08,-.051,m=>{
      fang(m,[0,0,0],[0,.184,.153],.093,shell)
      fang(m,[0,.078,.085],[0,.186,.159],.037,0xffb63b,.91)
    })
  },big?.58:.76)
  for(const s of sides)for(let j=0;j<3;j++)g.sphere(s*(size+.021),.29-j*.025,.138-j*.043,.019,.024,.022,0xffe285,2,6)
}
export function carapace(g,type,low=false) {
  if(type==='worm'||type==='devourer')return sandBody(g,type==='devourer',low)
  if(type==='boss')return tyrant(g)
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
  if(type==='worm'||type==='devourer'){
    const big=type==='devourer'
    for(let i=0;i<4;i++){
      const s=i%2?set:-set,z=.16-i*.129,u=(big?.34:.247)-i*.021
      const root=[s*u*.57,.127,z],joint=[s*u,.217,z-.042],tip=[s*(u+.065),.013,z-.134]
      if(!low)g.beam(root,joint,.062,.057,0x702c2b)
      fang(g,joint,tip,.052,big?0xff7940:0x9e342a,.12)
      if(!low)fang(g,joint,[s*(u+.123),.236,z-.083],.037,0xffdb8f,.51)
    }
    return
  }
  if(type==='boss'){
    for(let n=0;n<4;n++){
      const s=(n%2?1:-1)*set,z=.178-n*.135
      const knee=[s*(.323+.037*Math.sin(n)),.21,z*1.48]
      const foot=[s*(.467-.019*n),.004,z*1.96]
      g.beam([s*.127,.169,z],knee,.078,.063,0x541831)
      plate(g,...knee,.083,.085,.066,0x921e31)
      fang(g,knee,foot,.071,0x321426)
      fang(g,[knee[0]+s*.038,.241,knee[2]],[foot[0],.069,foot[2]],.028,0xff6822,1)
    }
    return
  }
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
