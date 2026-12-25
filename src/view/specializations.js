import {P,PI,TAU,sides,stripes,antenna,radiator} from './kit.js'
import {SKILLS,BRANCHES,tierCount,TOWER_LIMIT} from '../game/skills.js'

// Every module is modelled in rotating head space, +Z towards the target.
// Keep tiers on different hardpoints so all 8 loadouts per turret can coexist.
export const ownerOf=Object.fromEntries(Object.entries(BRANCHES).flatMap(([type,pairs])=>
  pairs.flat().map(id=>[id,type])))
// All 2, 4 and 8 reachable choices include the hardware already installed.
export const loadoutKeys=Object.values(BRANCHES).flatMap(tiers=>{
  let paths=['']
  return tiers.flatMap(pair=>{
    paths=paths.flatMap(prefix=>pair.map(id=>prefix?prefix+'-'+id:id))
    return paths
  })
})
// The field manual illustrates each module on its own, including later tiers.
export const previewKeys=[...new Set([...Object.keys(ownerOf),...loadoutKeys])]

export function moduleArt(g,id){
  const c=({
    frost:0x21ccff,chain:0x9550ff,nova:0x22aaff,twin:0xe143ff,
    reach:0x27ffc8,surge:0xff9c24,wide:0x38d4ff,optic:0xcd65ff
  })[id]??parseInt(SKILLS[id].color.slice(1),16)
  const emitter=(x,y,z,r)=>{
    g.cyl(x,y,z,r*1.29,r*.82,P.iron,10)
    g.cyl(x,y+r*.48,z,r,r*.21,c,10,r,.74)
    g.sphere(x,y+r*.57,z,r*.6,r*.58,r*.6,c,.88,8)
  }
  const cap=(x,y,z,r,h)=>{
    g.cyl(x,y,z,r,h,P.dark,10)
    g.cyl(x,y+.02,z,r*1.05,h*.61,c,10,r*1.05,.91)
    for(const s of sides)g.cyl(x,y+s*h*.407,z,r*1.14,h*.133,P.rim,10)
    g.cyl(x,y+h*.54,z,r*.66,.028,P.black,10)
  }
  switch(id){
    case 'burst':
      for(const s of sides){
        const x=.346*s
        g.bar([x-.099,.149,-.047],[x+.099,.149,-.047],.18,P.iron,12)
        for(let j=0;j<9;j++){
          const a=j*TAU/9,y=.149+.156*Math.sin(a),z=-.047+.156*Math.cos(a)
          g.bar([x-.07,y,z],[x+.07,y,z],.029,c,6,.19)
        }
        g.bar([x+s*.084,.149,-.047],[x+s*.113,.149,-.047],.166,P.black,12)
        g.bar([x+s*.111,.149,-.047],[x+s*.119,.149,-.047],.107,c,8,.83)
      }
      break
    case 'pierce':
      // The save ID predates the steel feed belt. Link the side magazines to
      // the receivers with articulated links around the outer pulleys.
      for(const s of sides){
        g.box(s*.358,.124,-.09,.217,.194,.283,P.iron,.029)
        g.box(s*.443,.136,-.205,.061,.118,.227,c,.011,.44)
        let prev
        for(let j=0;j<9;j++){
          const a=-.18*PI+j*.14*PI,x=s*(.355+.135*Math.cos(a)),y=.191+.167*Math.sin(a)
          const link=[x,y,-.033]
          if(prev)g.beam(prev,link,.052,.127,P.black)
          g.bar([x,y,-.175],[x,y,.074],.032,P.steel,6)
          g.bar([x,y,-.176],[x,y,-.144],.036,c,6,.47)
          g.bar([x,y,.026],[x,y,.081],.033,P.brass,6)
          g.bar([x,y,.079],[x,y,.111],.022,P.gold,6,.42)
          prev=link
        }
      }
      break
    case 'ricochet':
      g.box(0,.203,-.322,.419,.154,.21,P.black,.025)
      for(const s of sides){
        g.beam([s*.095,.194,-.315],[s*.284,.443,-.372],.088,.115,P.steel)
        emitter(s*.284,.441,-.372,.081)
      }
      g.box(0,.321,-.252,.144,.065,.094,c,.016,1.15)
      break
    case 'rotor':
      // Reinforced tungsten launch sleeves sit clear of the tier-one feed.
      for(const s of sides){
        const x=.174*s
        g.bar([x,.174,.501],[x,.213,.867],.091,P.steel,8)
        for(let j=0;j<3;j++)g.bar([x,.181+j*.008,.567+j*.073],[x,.185+j*.008,.606+j*.073],.107,P.black,8)
        g.bar([x,.205,.779],[x,.213,.854],.106,c,8,.71)
        g.bar([x,.213,.854],[x,.218,.909],.092,P.ice,8)
        g.bar([x,.218,.91],[x,.219,.915],.06,P.void,8)
      }
      break
    case 'grenade':
      g.box(0,.322,.007,.363,.115,.356,P.dark,.03)
      for(const s of sides){
        g.bar([s*.113,.399,-.094],[s*.113,.463,.353],.093,P.ice,10)
        g.bar([s*.113,.441,.223],[s*.113,.465,.384],.106,c,10,.32)
        g.bar([s*.113,.465,.384],[s*.113,.466,.395],.073,P.black,10)
      }
      break
    case 'execute':
      g.box(0,.345,-.023,.221,.127,.279,P.black,.023)
      g.bar([0,.457,-.177],[0,.479,.245],.117,P.steel,10)
      g.bar([0,.475,.156],[0,.487,.319],.153,P.iron,10)
      g.bar([0,.485,.316],[0,.487,.329],.106,c,12,1.55)
      g.box(0,.571,.026,.065,.032,.362,c,.012,.82)
      antenna(g,.113,.323,-.131,.365,false)
      break
    case 'fuse':
      g.at(0,.218,0,0,k=>{
        k.band(0,.613,0,.181,.274,.097,P.iron,0,16)
        k.band(0,.673,0,.119,.239,.045,c,.86,16)
        k.repeat(8,.224,.56,b=>b.box(0,0,0,.076,.199,.079,P.rim,.011))
      },.673)
      break
    case 'chamber':
      g.at(0,.218,0,0,k=>{
        k.band(0,.736,0,.111,.156,.266,P.ice,0,12)
        for(let j=0;j<3;j++)k.band(0,.682+j*.084,0,.152,.189,.043,j===2?c:P.dark,j===2?1.16:0,12)
        k.band(0,.884,0,.113,.175,.055,P.dark,0,12)
      },.673)
      break
    case 'stasis':
      for(const s of sides){
        const x=.258*s
        g.box(x,.139,-.232,.196,.11,.19,P.iron,.014)
        g.cyl(x,.303,-.336,.111,.427,P.coal,10)
        g.cyl(x,.333,-.336,.12,.283,0xc6330c,10,.118,.25)
        for(const y of [.221,.418])g.cyl(x,y,-.336,.124,.042,c,10,.124,1.25)
        g.cyl(x,.53,-.336,.102,.084,P.steel,10,.061)
        g.cyl(x,.587,-.336,.064,.039,P.gold,8,.05,.86)
        g.pipe([[x,.558,-.336],[s*.164,.576,-.188],[s*.113,.473,.135]],.023,c,.72)
        g.box(x+s*.11,.321,-.336,.043,.138,.044,P.gold,0,1.17)
      }
      break
    case 'echo':
      g.box(0,.125,-.273,.47,.219,.243,P.iron,.026)
      g.at(0,.241,-.279,0,k=>{
        k.cyl(0,.023,0,.193,.263,P.black,12)
        k.cyl(0,.159,0,.177,.083,c,12,.177,1.21)
        k.band(0,.223,0,.088,.181,.064,P.ice,0,12)
        k.cyl(0,.266,0,.062,.049,c,12,.062,1.22)
      },.28)
      break
    case 'cluster':
      for(const s of sides)g.at(.35*s,.234,.037,0,k=>{
        k.cyl(0,.099,0,.111,.417,P.iron,10)
        k.cyl(0,.217,0,.12,.178,P.ice,10)
        k.band(0,.363,0,.071,.126,.105,c,.5,10)
        k.cyl(0,.365,0,.067,.032,P.void,10)
        k.cyl(0,.39,0,.044,.019,c,10,.044,1.8)
      },.807,s*-.119)
      break
    case 'siege':
      for(const s of sides){
        g.at(.355*s,.282,.084,0,k=>{
          k.box(0,0,0,.135,.53,.264,P.iron,.026)
          k.box(0,.097,.08,.15,.305,.142,c,.028,.21)
          k.box(0,.285,0,.159,.078,.264,P.ice,.02)
          stripes(k,0,.327,0,.139,.184,3)
        },.456,s*-.18)
        g.beam([.123*s,.599,.297],[.361*s,.317,.148],.065,.082,P.steel)
      }
      break
    case 'frost':
      g.band(0,.421,0,.387,.483,.073,P.ice,0,24)
      for(const dy of [-.042,.042])g.band(0,.421+dy,0,.391,.464,.025,c,1.66,24)
      g.repeat(6,.421,.406,k=>{
        k.cyl(0,.098,0,.069,.244,c,5,.002,1.36)
        k.cyl(0,-.031,0,.081,.102,P.blue,6)
        k.bar([0,-.051,0],[0,-.223,-.191],.025,P.steel,6)
      })
      break
    case 'chain':
      g.repeat(3,.258,.264,k=>{
        k.bar([0,0,0],[0,.177,.159],.052,P.iron,8)
        k.bar([0,.177,.159],[0,.421,.14],.042,c,8,1.21)
        k.cyl(0,.288,.15,.057,.117,P.dark,8)
        emitter(0,.45,.14,.084)
        k.torus(0,.474,.14,.116,.013,c,1.32,16)
      },PI/3)
      break
    case 'reach':
      // A grounded distributor and four outward-tipped field electrodes.
      // The central mast is reserved for the level-ten modules.
      g.band(0,.089,0,.286,.395,.074,P.dark,0,20)
      g.band(0,.12,0,.347,.406,.029,c,1.33,20)
      g.repeat(4,.378,.083,k=>{
        k.beam([0,0,-.05],[0,.043,.129],.094,.111,P.steel)
        k.cyl(0,.067,.114,.083,.118,P.iron,8)
        k.cyl(0,.143,.114,.068,.054,c,8,.047,1.38)
        k.bar([0,.164,.114],[0,.217,.175],.024,P.core,6,.79)
      },PI/4)
      break
    case 'surge':
      g.repeat(4,.321,.146,()=>{
        cap(0,.015,.034,.077,.211)
        g.box(0,-.075,-.041,.12,.103,.215,P.iron,.026)
      },PI/4)
      g.band(0,.035,0,.306,.417,.053,c,.89,16)
      break
    case 'nova':
      for(let j=0;j<2;j++)g.at(0,.72,0,j*PI*.5,k=>{
        k.torus(0,0,0,.492,.023,P.steel,.22,32)
        k.torus(0,0,0,.458,.014,c,1.8,32)
        k.repeat(4,.48,0,b=>b.box(0,0,0,.093,.055,.086,P.ice,.011),PI/4)
      },j?-.81:.81)
      g.sphere(0,.907,0,.123,.123,.123,c,1.89,14)
      break
    case 'twin':
      for(const s of sides){
        g.bar([0,.586,0],[.296*s,.781,0],.047,P.ice,8)
        g.bar([.296*s,.781,0],[.344*s,.96,0],.033,c,8,1.6)
        g.cyl(.344*s,.94,0,.107,.085,P.dark,10)
        g.bar([.344*s,.964,-.047],[.344*s,1.026,.147],.107,P.iron,10)
        g.bar([.344*s,1.026,.147],[.344*s,1.038,.19],.116,c,10,.73)
        g.bar([.344*s,1.038,.19],[.344*s,1.041,.206],.08,P.core,10,1.37)
        g.beam([.344*s,.956,0],[0,1.04,.217],.044,.043,c,1.27)
      }
      emitter(0,1.04,.217,.073)
      break
    case 'wide':
      g.at(0,.126,0,0,k=>{
        for(const s of sides){
          k.box(.233*s,.016,.782,.095,.264,.247,P.ice,.022)
          k.beam([.218*s,.103,.67],[.349*s,.169,.949],.056,.073,P.iron)
          k.box(.314*s,.135,.876,.05,.043,.149,c,.011,1.83)
          k.box(.234*s,.044,.919,.101,.163,.044,c,0,1.46)
        }
      },-.16)
      break
    case 'optic':
      g.box(0,.361,-.022,.163,.136,.416,P.black,.014)
      g.bar([0,.408,-.202],[0,.511,.492],.077,P.ice,10)
      g.bar([0,.489,.325],[0,.521,.526],.104,P.dark,10)
      g.bar([0,.521,.526],[0,.522,.542],.087,c,10,1.53)
      g.box(0,.523,.139,.058,.035,.332,c,.012,.86)
      break
    case 'hunter':
      g.box(0,.174,-.351,.497,.202,.189,P.black,.043)
      for(const s of sides){
        g.beam([s*.251,.139,-.261],[s*.332,.479,-.444],.167,.141,P.steel)
        g.beam([s*.296,.28,-.331],[s*.374,.571,-.492],.057,.092,c,.91)
        emitter(s*.322,.47,-.429,.082)
      }
      break
    case 'charger':
      for(const s of sides){
        cap(s*.29,.199,-.266,.101,.34)
        g.box(s*.241,.107,-.381,.231,.176,.123,P.rim,.017)
        g.box(s*.219,.204,-.381,.183,.028,.089,c,.008,1.3)
      }
      radiator(g,0,.322,-.307,.267,.14,3)
      break
    case 'fork':
      g.at(0,.126,0,0,k=>{
        for(const s of sides){
          k.box(.327*s,0,.218,.315,.127,.214,P.dark,.019)
          k.box(.426*s,.021,.424,.116,.137,.77,P.steel,.025)
          k.box(.426*s,.092,.414,.071,.03,.639,c,.007,1.87)
          k.box(.426*s,.027,.816,.129,.153,.138,P.ice,.023)
          k.box(.426*s,.029,.889,.058,.096,.029,c,.006,1.85)
          // Contact shoes on either side of the main rail feed the auxiliary beams.
          k.beam([.199*s,-.075,.29],[.426*s,-.075,.527],.062,.071,c,1.06)
          k.box(.425*s,-.082,.507,.106,.075,.144,P.black,.01)
          k.box(.425*s,-.121,.507,.081,.013,.093,c,0,1.7)
        }
      },-.16)
      break
    case 'impact':
      g.at(0,.19,.456,0,k=>{
        k.band(0,0,0,.253,.325,.125,P.iron,0,20)
        k.band(0,.073,0,.259,.318,.041,c,1.31,20)
        k.repeat(8,.319,0,b=>b.box(0,0,.013,.128,.185,.078,P.ice,.02),PI/8)
      },PI/2-.16)
      break
  }
}

export function scaffold(g){
  for(const x of sides)for(const z of sides){
    g.box(x*.422,.616,z*.422,.046,1.09,.046,P.iron)
    for(const y of [.242,1.121]){
      g.box(x*.422,y,z*.422,.094,.145,.094,P.amber,.012,.46)
      g.box(x*.422,y+.096,z*.422,.086,.035,.086,P.black)
    }
  }
  g.band(0,.141,0,.534,.592,.051,P.amber,.58,8)
}
export function gradeBand(g,level){
  const tier=tierCount(level)
  const color=[P.cyan,P.amber,P.violet,P.mint][tier]
  g.band(0,.315,0,.362,.389,.043,P.black,0,20)
  // Graduated high-visibility collar. One illuminated notch per level.
  for(let i=0;i<TOWER_LIMIT;i++){
    const lit=i<level
    const angle=(TAU*i+PI)/TOWER_LIMIT
    g.band(0,.383,0,.323,.388,.024,lit?color:P.black,lit?.86:0,4,angle,TAU/TOWER_LIMIT*.77)
  }
  g.repeat(4,.389,.337,k=>{
    k.box(0,0,0,.232,.115,.059,P.dark,.012)
    for(let j=0;j<=tier;j++)k.box(.052*(j-tier*.5),0,.035,.03,.063,.017,color,0,1.3)
  })
}
