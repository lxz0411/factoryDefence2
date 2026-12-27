import {fill} from './messages.js'
import {catalog} from '../../config/catalog.js'
import {HOME,TYPES,STOCK,levelCost} from '../../game/data.js'
import {POSTS,GATE} from '../../game/academy.js'
import {guideKey} from '../../game/progress.js'
import {objective} from '../../game/sim.js'

// A delivery, refit or wave can finish while its commentary is still being
// read. Only the following player order needs to wait. Store one stable ID,
// not the translated text, so a reload can render the same line again.
function liveLine(g){
  if(g.guideRead===guideKey(g))return null
  if(g.lesson==='battle'){
    const type=['','crawler','brute','swift'][g.wave]
    return g.mode==='academy'||g.sightings[type]?guideKey(g):null
  }
  if(g.guns[0]?.upgrade)return guideKey(g)
  if(['opening','munitions','energy','alloy'].includes(g.lesson)&&!objective(g).tool)return guideKey(g)
  return null
}
export function rememberLine(g){
  if(g.teaching)g.guidePending??=liveLine(g)
}
export function acknowledgeLine(g,key){
  if(!key||key!==g.guidePending)return false
  g.guideRead=key
  g.guidePending=null
  return true
}

const reading={
  opening:'loadingAmmo',munitions:'loadingAmmo',energy:'loadingPower',
  alloy:'loadingMetal',upgrade:'refitting',elite:'refitting'
}
function cue(id,target=null,vars={},advance=false){
  const {text,caption,alert}=catalog.tutorial[id]
  return {target,caption:fill(caption,vars),text:fill(text,vars),advance,alert}
}

// A radio message may outlive the action that triggered it, including
// across a save. Resolve its stable ID before inspecting the next order.
function message(g,key,b){
  const [lesson,wave]=key.split(':')
  const id=lesson==='battle'?(g.mode==='range'?'rangeWave':'passWave')+wave:reading[lesson]
  const contact=id==='rangeWave1'
  const values=id==='loadingMetal'?{...catalog.recipes.foundry,cost:levelCost(b)}:{}
  return {...cue(id,contact?'contacts':null,values,!contact),title:catalog.tutorial[id].title,readKey:key}
}
function pipeline(a,goal){
  const {from,to,plant}=goal,back=to===HOME
  const {input,output}=catalog.recipes[plant]
  const values={ore:STOCK[input].name,plant:TYPES[plant].name,item:STOCK[output].name}
  if(!a.underground)return cue('pipe','pipeLayer',values)
  const anchor=a.pipeAnchor??a.drag?.pipeStart
  if(anchor==null)return cue(goal.script,from,values)
  if(anchor===from)return cue(back?'returnEnd':'feedEnd',to,values)
  return cue('reverse',from)
}
function refit(a,goal,b){
  const reached=b.level===catalog.tiers[0]
  if(a.selected!==POSTS.gun)return cue(reached?'reselect':goal.script,POSTS.gun,{tier:catalog.tiers[0]})
  if(reached)return cue('specialize','skillOptions',{burst:catalog.skills.burst.name,pierce:catalog.skills.pierce.name})
  return cue(goal.script==='estimate'?'price':'upgradeButton','upgrade',{next:b.level+1})
}

export function guideCue(a,goal=objective(a.game)){
  const g=a.game
  if(!g.teaching)return null
  const b=g.guns[0],readKey=g.guidePending??liveLine(g)
  if(a.underground&&goal.tool!=='pipe')return cue('surface','surface')
  const timed=g.lesson==='battle'||b?.upgrade||(!goal.tool&&['opening','munitions','energy','alloy'].includes(g.lesson))
  if(a.paused&&(timed||['ready','detour','last'].includes(g.lesson)))return cue('resume','pauseNote')
  if(readKey)return message(g,readKey,b)
  if(timed)return null
  const {script,tool,at}=goal
  switch(g.lesson){
    case 'supply':return cue(script,'stock-ammo',{},true)
    case 'shortage':return cue(script,'stock-metal',{cost:levelCost(b),stock:g.stock.metal},true)
    case 'forged':return cue(script,'stock-metal',{},true)
    case 'estimate':case 'upgrade':case 'elite':return refit(a,goal,b)
    case 'located':return cue(script,at,{count:g.plan.count},true)
    case 'detour':return cue(script,null,{direct:Math.abs(GATE.z)-1,detour:g.field[GATE.i]},true)
  }
  if(!tool)return cue(script,null,{},true)
  if(a.prefs.dockHidden&&a.tool!==tool&&!a.underground)return cue('expand','dockToggle')
  if(tool==='pipe')return pipeline(a,goal)
  const placing=a.tool===tool
  return cue(placing?script+'Place':script,placing?at:'card-'+tool,{unit:TYPES[tool].name})
}

export function tutorialReadout(a){
  const g=a.game,training=a.training,teaching=g.teaching
  const order=teaching?objective(g):{}
  const line=guideCue(a,order)
  const title=line?.title??order.title
  const stage=catalog.stages[g.mode]
  const lessonWaves=catalog.exercises[g.mode]?.length
  const active=teaching&&!g.guidePending?order.tool:null
  const drill=training?'已击退 '+(g.kills-training.kills)+' / '+g.plan.count+'　·　点击返回'+(training.menu?'主界面':'战役'):''
  return {teaching,active,line,stage,drill,lessonWaves,wave:g.plan.wave,
    title:line?title:training?'四面防线':'',visible:!!(line||training)}
}
