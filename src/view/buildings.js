import {P,PI,TAU,sides,feet,vent,antenna,radiator,stripes} from './kit.js'

function gunBase(g,accent=P.amber){
  feet(g)
  g.cyl(0,.255,0,.36,.18,P.black,8,.32,0,PI/8)
  g.cyl(0,.352,0,.346,.065,P.rim,16)
  g.cyl(0,.411,0,.322,.072,P.void,12)
  g.cyl(0,.458,0,.294,.04,accent,16,.294,.76)
  g.cyl(0,.508,0,.306,.072,P.iron,16)
  g.repeat(4,.342,.244,k=>{
    k.at(0,0,0,0,()=>{
      k.box(0,0,.014,.212,.254,.115,P.ice,.027)
      k.box(0,.032,.081,.146,.052,.018,accent,0,.45)
    },-.53)
  },PI/4)
}

const paint={iron:[0xff591e,0xff8334],crystal:[0x0e97db,0x3ad9ff],titanium:[0xff951e,0xffce29]}
export function mine(g,type='titanium'){
  const [armor,edge]=paint[type]
  feet(g,P.iron)
  g.box(0,.262,0,.698,.21,.737,P.iron,.083)
  g.box(0,.41,-.211,.738,.41,.426,armor,.06)
  g.box(0,.47,-.415,.43,.192,.043,P.void,.024)
  radiator(g,.133,.62,-.196,.227,.272,5)
  vent(g,-.153,.63,-.217,.13)
  for(const s of sides){
    g.box(s*.356,.28,.018,.167,.187,.772,P.black,.043)
    for(let j=0;j<6;j++)g.box(s*.427,.33,.298-j*.11,.031,.107,.057,P.steel)
    g.bar([s*.31,.286,.02],[s*.31,.683,.131],.101,P.iron,8)
    g.bar([s*.31,.314,-.23],[s*.31,.655,.13],.062,P.rim,8)
    g.bar([s*.31,.313,-.24],[s*.31,.484,-.068],.085,P.amber,8)
    g.box(s*.303,.53,.183,.128,.34,.212,armor,.036)
    g.box(s*.367,.569,.226,.019,.068,.09,edge,0,1.27)
    g.bar([s*.27,.65,.15],[s*.385,.65,.15],.124,P.black,12)
    g.bar([s*.39,.65,.15],[s*.42,.65,.15],.075,edge,10)
    g.bar([s*.429,.65,.15],[s*.44,.65,.15],.035,P.core,8,2)
    g.box(s*.32,.355,.394,.145,.063,.07,edge,0,1.21)
    g.box(s*.235,.575,-.431,.182,.041,.022,edge,0,1.159)
  }
  stripes(g,0,.39,.331,.47,.082)
  antenna(g,.29,.59,-.31,.321)
}
export function drill(g,type='titanium'){
  const [armor,edge]=paint[type]
  g.at(0,0,0,0,()=>{
    g.cyl(0,0,0,.237,.523,P.dark,14)
    for(const s of sides){
      g.cyl(0,.196*s,0,.272,.074,armor,14)
      g.cyl(0,.221*s,0,.282,.032,edge,14,.282,.258)
    }
    g.repeat(10,.242,0,(k,i)=>{
      k.box(0,0,0,.075,.344,.062,P.steel,.012)
      k.box(0,.066*(i%2?1:-1),.04,.104,.172,.074,edge,.015)
      k.box(0,.066*(i%2?1:-1),.085,.076,.121,.028,P.ice)
    })
  },0,PI/2)
}

export function ammo(g){
  feet(g,P.dark)
  g.box(0,.357,-.025,.8,.404,.725,P.black,.049)
  g.box(-.132,.486,.119,.495,.365,.52,P.orange,.053)
  g.box(-.13,.609,.084,.492,.181,.49,P.ice,.041)
  g.box(-.137,.418,.389,.372,.167,.036,P.void,.012)
  g.box(-.137,.424,.416,.311,.091,.021,P.orange,0,1.5)
  for(let i=0;i<4;i++)g.box(-.265+i*.084,.416,.438,.028,.173,.03,P.iron)
  for(const s of sides){
    const x=.211*s
    const h=s===1?.99:1.17
    g.cyl(x,.5,-.242,.158,.48,P.iron,12)
    g.cyl(x,.72,-.242,.13,.18,P.orange,12)
    g.cyl(x,.814,-.242,.142,.043,P.steel,12)
    g.cyl(x,(h+.8)*.5,-.242,.098,h-.8,P.dark,12,.088)
    g.cyl(x,h-.085,-.242,.106,.059,P.brass,12)
    g.cyl(x,h,-.242,.115,.082,P.black,12)
    g.cyl(x,h+.044,-.242,.077,.02,P.orange,12,.077,1.96)
    g.box(s*.397,.356,.051,.058,.213,.431,P.iron,.021)
    for(let j=0;j<5;j++)g.box(s*.43,.359,.192-j*.078,.034,.159,.038,P.amber)
  }
  g.box(.248,.598,.096,.239,.297,.481,P.dark,.027)
  radiator(g,.255,.75,.102,.186,.38,7)
  g.pipe([[.301,.525,.37],[.301,.698,.37],[.128,.698,.37],[.128,.698,.247]],.032,P.brass)
  stripes(g,-.116,.688,.298,.396,.068)
}
function press(g){
  g.cyl(0,0,0,.148,.099,P.dark,12)
  g.repeat(6,.101,0,k=>{
    k.cyl(0,.07,0,.036,.101,P.brass,8,.036)
    k.cyl(0,.134,0,.036,.049,P.amber,8,.009)
  })
  g.cyl(0,.079,0,.047,.061,P.steel,8)
}

// Open induction crucible with two flues and a brass charging wheel.
function foundry(g){
  feet(g,P.iron)
  g.box(0,.245,0,.829,.232,.801,P.black,.038)
  g.cyl(0,.478,.057,.304,.389,P.oxide,12,.353)
  g.cyl(0,.347,.057,.358,.084,P.steel,12,.379)
  g.cyl(0,.64,.057,.379,.109,P.dark,12,.386)
  g.band(0,.71,.057,.248,.393,.073,P.brass,0,16)
  g.cyl(0,.708,.057,.259,.03,0xff740e,16,.259,2.46)
  g.cyl(0,.73,.057,.184,.016,0xffd65d,16,.181,2.3)
  for(const s of sides){
    const x=s*.291,h=s===1?1.263:1.014
    g.cyl(x,.35+h*.32,-.298,.103,h-.374,P.iron,10,.075)
    g.cyl(x,h-.126,-.298,.096,.175,P.ice,10,.082)
    g.cyl(x,h-.081,-.298,.088,.053,P.orange,10)
    g.cyl(x,h,-.298,.099,.063,P.dark,10)
    g.cyl(x,h+.035,-.298,.069,.009,0xff8d28,10,.068,1.6)
    g.pipe([[x,.742,-.292],[s*.411,.694,-.292],[s*.411,.469,-.212],[s*.369,.469,.209],[s*.276,.436,.313]],.038,P.brass)
  }
  for(let j=-3;j<=3;j++){
    const a=j*.413
    g.box(.34*Math.sin(a),.49,.057+.34*Math.cos(a),.052,.181,.054,P.gold,.01,.88)
  }
  g.box(0,.306,.417,.385,.142,.091,P.dark,.023)
  g.box(0,.33,.469,.269,.066,.012,P.orange,0,1.94)
}
function induction(g){
  g.band(0,0,0,.261,.341,.069,P.iron,0,24)
  g.repeat(8,.306,.012,k=>{
    k.box(0,0,0,.092,.078,.126,P.rim,.012)
    k.box(0,.047,0,.067,.012,.084,P.amber,0,1.1)
  })
}

export function power(g){
  feet(g,P.steel)
  g.cyl(0,.29,0,.419,.226,P.dark,12,.382)
  g.cyl(0,.401,0,.34,.073,P.ice,16)
  g.cyl(0,.623,0,.213,.383,0x177ba8,16,.202,.82)
  g.cyl(0,.576,0,.164,.439,P.core,16,.164,2.05)
  g.repeat(10,.224,.619,k=>k.cyl(0,0,0,.019,.398,P.core,6,.019,1.66))
  for(const h of [.44,.79])g.cyl(0,h,0,.282,.053,P.black,16)
  g.cyl(0,.86,0,.295,.098,P.ice,12,.244)
  g.cyl(0,.927,0,.206,.065,P.dark,16)
  g.cyl(0,.976,0,.14,.054,P.cyan,16,.14,2.21)
  g.cyl(0,1.021,0,.084,.039,P.black,16)
  g.repeat(4,.326,.591,(k,j)=>{
    k.box(0,-.026,0,.148,.53,.117,P.iron,.02)
    k.box(0,-.022,.059,.129,.422,.087,P.ice,.024)
    k.box(0,.077,.107,.135,.056,.027,P.blue)
    k.box(0,-.057,.109,.068,.147,.011,P.cyan,0,1.7)
    k.box(0,.209,-.029,.151,.091,.183,P.steel,.029)
    k.pipe([[-.078,-.32,.038],[-.078,-.234,.08],[-.078,.139,.08],[-.078,.212,-.043]],.019,P.brass)
  },PI/4)
}
function turbine(g){
  for(const y of [-.063,.058]){
    g.band(0,y,0,.242,.266,.039,P.steel,0,20)
    g.band(0,y,0,.267,.269,.015,P.cyan,1.75,20)
  }
  g.repeat(5,.263,0,k=>k.box(0,0,0,.061,.162,.031,P.dark))
}

export function gun(g){
  g.box(0,.037,-.057,.518,.183,.45,P.dark,.053)
  g.box(0,.155,-.058,.406,.228,.41,P.ice,.045)
  g.box(0,.186,-.273,.338,.108,.099,P.orange,.023)
  g.box(0,.28,-.103,.209,.074,.154,P.black,.018)
  g.box(0,.293,-.017,.131,.046,.029,P.cyan,0,2)
  g.box(0,.139,.167,.103,.092,.107,P.iron,.018)
  for(const s of sides){
    const x=.174*s
    g.box(.268*s,.121,-.046,.108,.21,.37,P.orange,.027)
    g.box(.318*s,.113,-.06,.03,.114,.221,P.dark,.014)
    g.box(.273*s,.222,-.054,.063,.029,.221,P.amber)
    g.bar([x,.115,.083],[x,.139,.254],.109,P.black,10)
    g.bar([x,.139,.25],[x,.181,.63],.062,P.steel,8)
    g.bar([x,.153,.335],[x,.164,.41],.075,P.iron,8)
    g.bar([x,.167,.51],[x,.18,.635],.078,P.black,10)
    g.bar([x,.17,.515],[x,.176,.559],.08,P.gold,10)
    g.bar([x,.18,.635],[x,.18,.643],.047,P.void,8)
    g.box(x,.24,.061,.096,.065,.176,P.white,.013)
  }
  antenna(g,-.185,.21,-.17,.195,false)
}
export function mortar(g) {
  g.box(0,.037,0,.586,.187,.458,P.iron,.047)
  for(const s of sides){
    g.box(.267*s,.158,-.05,.124,.317,.439,P.orange,.043)
    g.bar([.253*s,.187,0],[.36*s,.187,0],.131,P.dark,12)
    g.bar([.36*s,.187,0],[.374*s,.187,0],.081,P.brass,10)
    g.box(s*.265,.296,-.12,.147,.11,.183,P.ice,.024)
    g.box(s*.256,.184,.17,.105,.052,.057,P.gold,0,1.76)
  }
  g.at(0,.218,0,0,()=>{
    g.cyl(0,0,0,.212,.418,P.black,12)
    g.cyl(0,.219,0,.187,.247,P.ice,12)
    g.cyl(0,.337,0,.184,.071,P.orange,12)
    g.cyl(0,.453,0,.152,.236,P.iron,12)
    g.cyl(0,.46,0,.161,.053,P.rim,12)
    g.band(0,.572,0,.126,.186,.131,P.dark,0,12)
    g.band(0,.636,0,.116,.18,.043,P.orange,0,12)
    g.cyl(0,.583,0,.107,.013,P.orange,12,.107,1.19)
    g.repeat(6,.182,.229,k=>k.box(0,0,0,.052,.159,.038,P.steel))
  },.673)
}
export function arc(g){
  g.cyl(0,.052,0,.214,.112,P.ice,12)
  g.cyl(0,.242,0,.123,.302,P.iron,12,.082)
  for(let j=0;j<4;j++){
    g.cyl(0,.145+j*.075,0,.155,.049,P.blue,16)
    g.cyl(0,.181+j*.075,0,.12,.024,P.cyan,16,.12,1.8)
  }
  g.sphere(0,.53,0,.15,.161,.15,P.cyan,2.23,14)
  g.repeat(3,.233,.155,k=>{
    k.at(0,0,0,0,()=>{
      k.box(0,.08,0,.135,.422,.118,P.ice,.026)
      k.box(0,.083,.059,.068,.244,.026,P.blue)
      k.box(0,.083,.078,.038,.198,.017,P.cyan,0,1.62)
    },.345)
    k.bar([0,.262,.093],[0,.428,.004],.044,P.iron,8)
    k.sphere(0,.428,.004,.056,.056,.056,P.core,2.2,8)
  })
  g.torus(0,.528,0,.217,.016,P.cyan,1.63,24)
}
export function rail(g){
  g.box(0,.103,-.127,.476,.249,.489,P.dark,.054)
  g.box(0,.193,-.216,.407,.217,.359,P.ice,.044)
  radiator(g,0,.307,-.219,.205,.21,4)
  g.at(0,.126,0,0,()=>{
    g.box(0,.027,.359,.103,.096,.83,P.violet,0,1.83)
    for(const s of sides){
      const x=s*.131
      g.box(x,0,.344,.141,.192,.943,P.iron,.027)
      g.box(x,.068,.421,.113,.121,.559,P.ice,.017)
      g.box(x,.009,.798,.152,.202,.167,P.dark,.02)
      g.box(x,.113,.79,.081,.017,.115,P.violet,0,2.14)
      g.box(x,.137,.407,.045,.016,.448,P.dark)
      g.box(x,.144,.413,.018,.008,.407,P.violet,0,1.77)
      g.box(.25*s,-.001,-.102,.113,.193,.426,P.blue,.024)
      for(let j=0;j<4;j++)g.box(.312*s,.017,-.198+j*.072,.024,.126,.042,P.violet,0,1.45)
    }
  },-.16)
}
export function wall(g) {
  g.box(0,.077,0,.986,.179,.97,P.black,.114)
  g.box(0,.199,0,.88,.229,.88,P.iron,.076)
  g.box(0,.35,0,.91,.125,.91,P.rim,.103)
  g.box(0,.433,0,.76,.091,.76,P.dark,.091)
  g.box(0,.475,0,.51,.045,.51,P.steel,.081)
  g.repeat(4,.405,.252,k=>{
    k.box(0,.021,.029,.289,.305,.097,P.iron,.017)
    k.box(0,.083,.084,.196,.043,.012,P.gold,0,1.19)
    stripes(k,0,.213,-.088,.45,.082,5)
  })
}
export function beacon(g){
  feet(g)
  g.cyl(0,.3,0,.314,.246,P.blue,8,.227)
  g.cyl(0,.441,0,.246,.071,P.rim,12)
  g.cyl(0,.492,0,.203,.043,P.mint,12,.203,2)
  g.cyl(0,.713,0,.136,.432,P.dark,10,.095)
  g.repeat(4,.153,.671,k=>{
    k.at(0,0,0,0,()=>{
      k.box(0,0,0,.064,.438,.078,P.white,.012)
      k.box(0,0,.049,.025,.318,.018,P.mint,0,1.3)
    },-.204)
  })
  g.cyl(0,.913,0,.169,.089,P.steel,12)
  g.cyl(0,.987,0,.114,.078,P.dark,12)
  antenna(g,-.24,.27,-.19,.676)
}
export function radar(g){
  g.at(0,.101,0,0,()=>{
    g.cyl(0,0,0,.108,.141,P.iron,12,.263)
    g.cyl(0,.101,0,.262,.083,P.ice,16,.356)
    g.cyl(0,.144,0,.318,.019,P.blue,16)
    g.torus(0,.166,0,.338,.017,P.white,0,24)
    g.torus(0,.164,0,.249,.013,P.mint,1.61,24)
    g.cyl(0,.219,0,.051,.169,P.steel,8,.029)
    g.sphere(0,.319,0,.057,.057,.057,P.mint,2.24,8)
    g.repeat(3,.302,.164,k=>k.bar([0,0,0],[0,.156,-.302],.012,P.rim,5))
  },.844)
}

// A twin-bay store with recessed roller doors and an illuminated roof crate.
function depot(g){
  feet(g,P.dark)
  g.box(0,.417,0,.827,.501,.793,0x17565c,.067)
  for(const s of sides){
    g.box(.408*s,.46,0,.052,.451,.71,P.iron,.019)
    for(let k=0;k<6;k++)g.box(.431*s,.436,-.28+k*.112,.022,.312,.056,0x4aa599,.009)
    for(const z of sides){
      g.box(.382*s,.456,.36*z,.107,.54,.109,P.rim,.027)
      g.box(.382*s,.641,.36*z,.113,.064,.119,P.mint,.018,.94)
    }
    g.box(0,.433,.397*s,.6,.412,.029,P.black,.021)
    for(let k=0;k<6;k++)g.box(0,.28+k*.05,.417*s,.549,.037,.022,k%2?P.iron:P.steel,.007)
    g.box(0,.609,.423*s,.293,.035,.024,P.mint,0,1.2)
    stripes(g,0,.228,.435*s,.561,.058)
  }
  g.box(0,.705,0,.911,.106,.879,P.ice,.068)
  g.box(0,.772,0,.768,.065,.711,0x216569,.046)
  for(const s of sides){
    g.box(.308*s,.819,0,.059,.057,.589,P.rim,.012)
    g.box(.308*s,.848,0,.023,.01,.432,P.mint,0,1.3)
  }
  g.at(0,.821,0,PI/4,()=>{
    g.box(0,0,0,.315,.027,.315,P.mint,.033,.73)
    g.box(0,.016,0,.226,.021,.226,P.dark,.018)
    g.box(0,.033,0,.136,.024,.136,P.mint,.009,1.21)
  })
}
// Snap a cargo sample into the roof socket. The six silhouettes also read
// from overhead, where the roller shutters are almost entirely occluded.
export function depotCargo(g,key){
  const color={metal:P.ice,iron:P.orange,crystal:P.cyan,titanium:P.gold,ammo:P.amber,power:P.mint}[key]
  g.box(0,.849,0,.51,.086,.53,P.black,.04)
  for(const s of sides){
    g.box(.307*s,.859,0,.045,.023,.456,color,.007,.94)
    g.box(0,.873,.245*s,.417,.045,.036,color,.008,.95)
  }
  if(key==='metal'){
    for(const s of sides)g.box(0,.946,.106*s,.395,.112,.18,P.rim,.024)
    g.box(0,1.058,0,.405,.123,.175,P.ice,.025,.1)
  }else if(key==='ammo'){
    for(const x of [-.151,0,.151])g.at(x,.98,.018,0,()=>{
      g.cyl(0,-.054,0,.062,.244,P.amber,8,.062,.22)
      g.cyl(0,-.166,0,.069,.041,P.brass,8)
      g.cyl(0,.077,0,.058,.043,P.oxide,8)
      g.cyl(0,.153,0,.055,.116,P.gold,8,.008,.31)
    },-.99)
  }else if(key==='power'){
    for(const x of [-.124,.124]){
      g.cyl(x,.986,0,.109,.229,P.dark,10)
      g.cyl(x,1.003,0,.114,.131,P.mint,10,.114,.94)
      g.cyl(x,1.117,0,.106,.067,P.ice,10)
      g.cyl(x,1.16,0,.075,.035,P.mint,10,.075,1.22)
    }
  }else if(key==='crystal'){
    for(const s of [-1,0,1])g.at(.106*s,.952,.082*s,0,()=>{
      g.cyl(0,.081,0,.104,s?.227:.346,0x18abff,5,.059,.48)
      g.cyl(0,s?.237:.296,0,.06,.112,P.cyan,5,.005,.55)
    },s*.31,-s*.45)
  }else{
    g.pebble(-.062,1.021,-.058,.195,.213,.162,color,0,.1)
    g.pebble(.106,.983,.064,.138,.141,.135,key==='iron'?0xff6e29:0xffb51f,0,.2)
    g.pebble(-.126,.956,.117,.108,.119,.115,color,0,.18)
  }
}
function charge(g){
  g.cyl(0,.111,0,.415,.193,P.black,8,.356)
  g.cyl(0,.245,0,.326,.174,P.steel,12)
  g.repeat(6,.267,.416,k=>{
    k.cyl(0,0,0,.128,.48,0xd4381c,10)
    k.cyl(0,.201,0,.132,.087,P.orange,10)
    k.cyl(0,.248,0,.1,.043,P.rim,10)
    k.box(0,.001,.123,.043,.232,.021,P.amber,.004,.83)
  })
  for(const h of [.272,.499])g.band(0,h,0,.385,.424,.064,P.dark,0,12)
  g.repeat(4,.333,.112,k=>{
    k.box(0,0,0,.16,.155,.22,P.orange,.031)
    stripes(k,0,.085,.018,.131,.124,3)
  },PI/4)
  g.cyl(0,.593,0,.202,.297,P.iron,8)
  g.cyl(0,.771,0,.238,.113,P.coal,8)
  g.cyl(0,.849,0,.157,.054,P.red,12,.132,2)
  g.cyl(0,.883,0,.087,.019,P.gold,12,.066,2)
}

// The three docking clamps match the drone positions used by the renderer.
export function workshop(g){
  g.box(0,.078,0,.94,.154,.94,P.black,.116)
  g.box(0,.164,0,.88,.116,.88,P.iron,.118)
  g.cyl(0,.223,0,.424,.099,0x116460,12,.376)
  g.band(0,.283,0,.326,.36,.047,P.mint,1.35,24)
  g.cyl(0,.334,0,.206,.231,P.dark,8,.178)
  g.cyl(0,.499,0,.172,.165,0x17957c,8,.19)
  g.band(0,.546,0,.176,.197,.049,P.mint,1.65,12)
  g.cyl(0,.605,0,.219,.077,P.white,8,.181)
  for(const r of [0,PI/2])g.at(0,.652,0,r,k=>k.box(0,0,0,.063,.028,.272,0x06f797,.005,1.6))
  g.repeat(3,.333,.307,k=>{
    k.box(0,0,0,.275,.148,.257,P.black,.046)
    k.box(0,.084,0,.248,.037,.235,P.steel,.022)
    for(const s of [-1,1])k.box(s*.117,.098,0,.04,.085,.164,P.ice,.009)
    k.box(0,.045,.133,.126,.028,.025,P.mint,0,1.7)
  })
  g.repeat(4,.493,.162,k=>k.box(0,0,0,.13,.17,.061,0x1a9979,.018),PI/4)
}
export function medic(g){
  g.box(0,0,0,.149,.097,.19,P.ice,.031)
  g.box(0,.047,0,.079,.022,.127,0x13c787,.009,1)
  g.box(0,-.008,.089,.128,.049,.036,P.dark)
  g.box(0,-.006,.114,.079,.027,.02,P.cyan,0,1.6)
  for(const s of [-1,1]){
    g.box(.118*s,0,0,.109,.067,.132,P.iron,.015)
    g.cyl(.128*s,.035,0,.066,.036,P.void,8)
    g.cyl(.128*s,.059,0,.046,.018,P.mint,8,.046,1.35)
    g.cyl(.128*s,-.042,0,.038,.02,P.cyan,6,.038,1.6)
  }
}
export function destroyed(g,type){
  const black=0x242328,steel=0x554843,rust=0x87422c,hot=0xff4714
  g.box(0,.051,0,.96,.113,.94,0x191b20,.122)
  g.cyl(0,.126,0,.446,.157,steel,8,.38)
  g.cyl(0,.208,0,.32,.057,black,9)
  g.repeat(7,.341,.164,(k,j)=>{
    k.at(0,0,0,.18*j,o=>o.box(0,0,0,.16,.124,.19,j%2?rust:0x37353b,.023),.263*j)
    if(j%2===0)k.box(0,.073,.045,.058,.035,.042,hot,0,1.18)
  })
  if(type==='gun'){
    g.at(-.118,.286,0,.59,k=>{
      k.box(0,0,0,.426,.242,.372,0x705443,.047)
      for(const side of [-1,1]){
        k.box(side*.2,.035,-.035,.081,.144,.225,0x956138,.019)
        k.bar([side*.106,0,.091],[side*.109,side*.042,.474],.061,black)
        k.box(side*.11,.048,.362,.095,.023,.044,0xe47825)
      }
    },.433,.54)
  }else if(type==='mortar'){
    g.at(.048,.325,0,-.96,k=>{
      k.cyl(0,0,0,.16,.549,steel,9,.141)
      k.cyl(0,.237,0,.187,.12,0xa45328,10)
      k.cyl(0,.302,0,.139,.018,P.void,10)
      k.cyl(0,.316,0,.086,.012,hot,9,.086,.87)
    },1.33,.14)
  }else if(type==='arc'){
    g.at(-.096,.29,.045,-.78,k=>{
      for(let j=0;j<3;j++)k.cyl(0,.088*j,0,.196-j*.019,.069,j===1?0x2e919b:steel,10)
    },1.03,.377)
    for(const s of [-1,1])g.pebble(.174,.252,.115*s,.084,.114,.087,0x55abc4,0,.45)
  }else if(type==='rail'){
    g.at(.037,.303,.05,-.773,k=>{
      for(const s of [-1,1]){
        k.box(.123*s,0,-.052,.119,.128,.739,s===1?steel:0x75558b,.022)
        k.box(.123*s,.072,-.045,.047,.023,.261,0x955d99,0,.46)
      }
      k.box(0,-.055,-.11,.312,.117,.227,black,.026)
    },.237,-.41)
  }else{
    g.box(0,.226,0,.41,.187,.52,steel,.037)
    g.at(0,.318,0,.67,k=>k.box(0,0,0,.555,.124,.297,rust,.025),.371)
  }
}
export const units={
  mine:{base:mine,top:drill,offset:[0,.65,.15],axis:'x',speed:1.55},
  ammo:{base:ammo,top:press,offset:[-.124,.72,.068],speed:1.7},
  power:{base:power,top:turbine,offset:[0,.619,0],speed:1.44},
  foundry:{base:foundry,top:induction,offset:[0,.775,.057],speed:.64},
  gun:{base:g=>gunBase(g),top:gun,offset:[0,.526,0]},
  mortar:{base:g=>gunBase(g,P.orange),top:mortar,offset:[0,.524,0]},
  arc:{base:g=>gunBase(g,P.cyan),top:arc,offset:[0,.518,0]},
  rail:{base:g=>gunBase(g,P.violet),top:rail,offset:[0,.517,0]},
  wall:{base:wall},
  repair:{base:workshop},
  depot:{base:depot},
  charge:{base:charge},
  beacon:{base:beacon,top:radar,offset:[0,1.001,0],speed:1.42}
}

export function upgradeRing(g,level){
  g.repeat(4,.438,.225,k=>{
    k.box(0,0,0,.198,.106,.141,P.black,.022)
    for(let j=0;j<level;j++) k.box((j-(level-1)*.5)*.062,.041,.062,.04,.074,.078,level===2?P.gold:P.violet,0,2)
  },PI/4)
}
