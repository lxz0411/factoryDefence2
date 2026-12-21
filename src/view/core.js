import {P,PI,TAU,sides,radiator,vent,stripes,antenna} from './kit.js'

// The central forge: an octagonal landing apron, four rail docks, paired
// containment claws, service gantries and a suspended plasma rotor.
export function reactor(g){
  g.box(0,.028,0,3.03,.11,3.03,P.void,.51)
  g.box(0,.094,0,2.97,.105,2.97,P.iron,.46)
  g.cyl(0,.176,0,1.54,.18,P.black,12,1.44,0,PI/12)
  g.band(0,.258,0,1.18,1.41,.05,P.steel,0,24)
  g.band(0,.283,0,1.19,1.235,.032,P.cyan,1.45,36)
  g.cyl(0,.35,0,1.07,.32,P.void,24,1.02)
  g.cyl(0,.54,0,.93,.09,P.iron,24)
  g.cyl(0,.64,0,.90,.14,P.black,24)
  g.cyl(0,.75,0,.87,.073,P.cyan,2*18,.87,1.65)
  g.cyl(0,.86,0,.85,.16,P.dark,24,.76)
  g.cyl(0,.972,0,.69,.105,P.rim,24)
  g.band(0,1.03,0,.5,.66,.12,P.iron,0,32)
  g.band(0,1.087,0,.49,.54,.088,P.core,2.3)
  g.cyl(0,1.045,0,.48,.09,P.blue,32,.48,.9)
  // Inset vents, fuel conduits and hazard markings.
  g.repeat(4,0,0,(k,i)=>{
    k.box(0,.18,1.384,.72,.18,.38,P.dark,.05)
    k.box(0,.28,1.41,.56,.05,.20,P.iron,.03)
    stripes(k,0,.315,1.452,.5,.067,7)
    for(const s of sides){
      k.box(s*.354,.29,1.38,.099,.164,.36,P.ice,.026)
      k.box(s*.353,.39,1.435,.071,.043,.085,P.cyan,0,2.8)
      k.box(s*.72,.187,1.39,.515,.192,.18,P.dark,.025)
      k.box(s*.72,.28,1.39,.45,.025,.11,P.steel)
      k.box(s*.74,.27,1.49,.206,.049,.022,P.orange,0,.5)
      k.box(s*.512,.39,1.14,.22,.288,.51,P.iron,.038)
      radiator(k,s*.512,.545,1.168,.17,.31,6)
      k.pipe([[s*.613,.38,1.405],[s*.613,.56,1.19],[s*.613,.56,.93],[s*.6,.42,.81]],.032,P.brass)
      k.bar([.41*s,.25,1.38],[.41*s,.78,.89],.033,P.rim)
    }
    k.box(0,.48,1.096,.7,.37,.43,P.black,.067)
    k.box(0,.569,1.258,.52,.18,.22,P.steel,.047)
    k.box(0,.572,1.373,.36,.086,.02,P.void)
    k.box(0,.59,1.39,.307,.034,.016,P.cyan,0,1.8)
    k.at(0,.763,1.035,0,()=>{
      k.box(0,0,0,.695,.169,.45,P.ice,.067)
      k.box(0,.073,.012,.149,.04,.40,P.orange,.012)
      for(const s of sides){
        radiator(k,s*.205,.084,.019,.115,.205,4)
        k.box(s*.296,.007,.192,.05,.041,.081,P.white,0,.25)
      }
    },.32)
    // Perimeter armor pods.
    k.at(0,0,0,PI/4,()=>{
      k.box(0,.27,1.575,.646,.27,.442,P.black,.076)
      k.box(0,.426,1.595,.56,.08,.32,i%2?P.orange:P.ice,.044)
      for(const s of sides) k.box(.201*s,.47,1.636,.053,.029,.127,P.dark)
      vent(k,0,.48,1.606,.139)
      k.box(0,.384,1.8,.296,.043,.033,P.gold,0,1.6)
      for(const s of sides){
        k.box(.332*s,.203,1.493,.08,.167,.37,P.rim,.022)
        k.box(.328*s,.303,1.58,.078,.039,.07,P.orange)
      }
    })
  })
  // Four sloped white ceramic shoulders surround the exposed central coil.
  g.repeat(4,0,0,(k,i)=>{
    const tall=i===1||i===2
    const h=tall?1.9:1.38
    k.box(0,.55,1.11,.52,.62,.6,P.iron,.063)
    k.at(0,h*.525,1.009,0,()=>{
      k.box(0,.01,.025,.51,h*.67,.44,P.dark,.053)
      k.box(0,h*.054,.202,.421,h*.607,.215,P.ice,.059)
      k.box(0,h*.20,.313,.388,.098,.022,P.orange)
      k.box(0,-h*.058,.316,.287,h*.229,.018,P.black,.01)
      for(let j=0;j<4;j++)k.box(0,-h*.14+j*.05,.327,.192,.024,.017,P.steel)
      for(const s of sides){
        k.box(.256*s,.08,.062,.057,h*.53,.259,P.black,.022)
        k.box(.266*s,.125,.182,.057,h*.32,.055,P.cyan,0,1.8)
        k.bar([s*.273,-h*.268,.093],[s*.273,h*.12,.093],.027,P.rim)
      }
      k.box(0,h*.351,.023,.513,.166,.44,P.dark,.056)
      k.box(0,h*.391,.033,.427,.117,.38,tall?P.orange:P.white,.049)
      k.box(0,h*.458,.005,.247,.028,.192,P.iron,.028)
      k.box(0,h*.474,.005,.172,.021,.062,P.cyan,0,2)
      k.box(0,h*.345,-.197,.346,.065,.049,P.cyan,0,2.1)
    },-.22)
    if(tall){
      antenna(k,.114,1.76,.906,.57)
      antenna(k,-.044,1.76,.925,.33,false)
    }
  },PI/4)
  g.repeat(12,.752,.929,(k,j)=>{
    k.box(0,0,0,.243,.133,.093,j%3===0?P.orange:P.rim,.021)
    k.box(0,.069,.012,.083,.013,.048,P.black)
  })
  g.repeat(8,.651,1.103,(k,i)=>{
    k.box(0,0,0,.189,.14,.176,P.dark,.022)
    k.box(0,.073,0,.134,.041,.13,P.steel,.018)
    k.box(0,.095,0,.083,.024,.047,P.cyan,0,2)
  },PI/8)
  // Ion column and its inner spine.
  g.cyl(0,1.35,0,.264,.57,0x1eabf0,24,.181,1.35)
  g.cyl(0,1.35,0,.168,.62,P.core,16,.166,3.4)
  g.repeat(9,.302,1.326,k=>k.cyl(0,0,0,.012,.57,P.cyan,5,.012,2.75))
  g.torus(0,1.205,0,.37,.018,P.core,2.4)
}

export function plasma(g){
  g.sphere(0,0,0,.38,.38,.38,0x22cdff,2.2,24)
  g.at(0,0,0,0,()=>{
    for(const s of sides){
      g.band(0,s*.156,0,.365,.423,.093,P.dark,0,36)
      g.band(0,s*.156,0,.425,.432,.031,P.cyan,2.6,36)
      g.cyl(0,s*.313,0,.288,.099,P.iron,16)
      g.cyl(0,s*.37,0,.227,.04,P.core,20,.227,1.9)
      g.cyl(0,s*.39,0,.172,.05,P.dark,12)
      g.cyl(0,s*.421,0,.101,.025,P.cyan,12,.101,2.3)
    }
    g.repeat(6,.396,0,(k,j)=>{
      k.box(0,0,0,.102,.322,.062,j%2?P.rim:P.ice,.014)
      k.box(0,0,.039,.054,.112,.022,P.orange)
    })
  },.35,-.43)
  g.at(0,0,0,0,()=>{
    g.torus(0,0,0,.538,.013,P.cyan,2.7,48)
    g.repeat(3,.536,0,k=>k.sphere(0,0,0,.035,.027,.032,P.core,3,7))
  },-.54,.46)
}
export function gyro(g){
  for(let i=0;i<3;i++){
    const a=i*TAU/3
    g.band(0,0,0,.606,.709,.107,P.dark,0,12,a,1.63)
    g.band(0,.066,0,.629,.687,.025,P.rim,0,12,a,1.60)
    g.band(0,.015,0,.712,.717,.032,P.cyan,2.45,12,a+.05,1.48)
  }
  g.repeat(3,.656,0,k=>{
    k.box(0,0,0,.16,.177,.17,P.orange,.025)
    k.box(0,.099,0,.103,.013,.058,P.white,0,1.6)
  })
}
// The outer magnetic track is fitted on the first expansion. Each recovered
// matrix installed in the core occupies one moving socket on the track.
export function matrixRail(g){
  g.band(0,0,0,.818,.854,.024,P.dark,0,56)
  g.band(0,.014,0,.836,.851,.012,0xa16bef,1.36,56)
  for(let j=0;j<6;j++){
    const a=TAU*j/6
    g.band(0,0,0,.856,.879,.036,P.iron,0,7,a,.72)
    g.band(0,.008,0,.879,.887,.015,P.violet,1.74,7,a+.05,.62)
    g.band(0,.018,0,.856,.884,.009,P.ice,.9,1,a+.68,.04)
  }
}
export function matrixSocket(g){
  g.box(0,0,0,.265,.083,.245,P.void,.04)
  g.box(0,.045,0,.24,.031,.223,P.rim,.029)
  g.box(0,.077,0,.207,.051,.19,0x442782,.018)
  for(const y of [.085,.123]){
    g.box(0,y,0,.209,.021,.196,P.violet,.022,1.92)
    g.box(0,y+.018,0,.185,.017,.179,0x6335cc,.015,.4)
  }
  g.box(0,.169,0,.182,.036,.178,0xb888ff,.021,1.76)
  g.box(0,.191,0,.112,.012,.11,P.core,.016,2.05)
  for(const s of sides){
    g.box(s*.121,.068,0,.034,.088,.097,P.steel,.008)
    g.box(s*.121,.114,0,.026,.01,.053,P.orange)
  }
}
export function drone(g){
  g.box(0,0,0,.164,.083,.308,P.dark,.03)
  g.box(0,.042,.045,.143,.074,.193,P.white,.033)
  g.box(0,.067,.108,.114,.047,.123,P.orange,.017)
  g.box(0,.007,.151,.121,.032,.03,P.core,0,1.85)
  for(const s of sides){
    g.box(s*.12,.01,0,.091,.056,.104,P.steel,.018)
    g.cyl(.157*s,.033,-.035,.076,.079,P.ice,10)
    g.cyl(.157*s,.077,-.035,.06,.015,P.black,10)
    g.cyl(.157*s,.09,-.035,.037,.015,P.cyan,8,.037,1.75)
    g.cyl(.157*s,-.035,-.035,.05,.057,P.cyan,8,.043,1.75)
    g.box(s*.065,0,-.169,.037,.04,.139,P.cyan,0,1.7)
  }
}
