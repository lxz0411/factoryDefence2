import {format} from './balance.js'
import {index,requireKeys} from './csv.js'

function template(r,field,allowed){
  const text=r.text(field)
  const value=text.replace(/\{(\w+)\}/g,(_,param)=>{
    r.check(allowed.includes(param),field+' 含未知占位符 '+param)
    return ''
  })
  r.check(!/[{}]/.test(value),field+' 的占位符括号不完整')
  return text
}

// The event API provides the variables. Presentation and timing are editable.
const fields={
  saveCorrupt:[],courseCorrupt:['stage'],saveDisabled:[],saveFailed:[],emptyRoute:[],existingRoute:[],
  rawRoute:['plant'],feedRoute:[],pipeBuilt:['length','amount'],pipeRemoved:['length','amount'],
  beacon:[],fog:[],skipped:['count','reason'],detour:['steps'],retry:['wave'],fullscreen:[],
  cargo:['item','amount'],demolish:[],construction:['seconds'],promoted:['unit','level'],
  upgraded:['unit','level'],specialize:['skill'],discover:['dir','code','wave'],collect:['metal','ammo'],
  warning:['wave','seconds'],early:['amount'],undefended:['wave'],incoming:['wave'],perfect:['wave','amount'],
  clear:['wave','amount'],hitCore:[],repair:[],sell:['amount']
}
export function loadNotices(rows){
  const kinds={提示:'info',警报:'warn',完成:'success'}
  const notices=index(rows('notices','ID,类型,显示毫秒,内容'),r=>r.id(),(r,id)=>{
    r.check(Object.hasOwn(fields,id),'未知通知 '+id)
    return {kind:kinds[r.choice('类型',Object.keys(kinds))],duration:r.int('显示毫秒',1),text:template(r,'内容',fields[id])}
  })
  requireKeys('notices',notices,Object.keys(fields))
  return notices
}

// Line IDs are part of the tutorial state machine. Only commands carry a
// target in the game. The sheet holds copy and presentation, never JS or HTML.
const placements=[
  'passGun','passIron','passAmmo','passTitanium','passFoundry','passBeacon','passWall','passWallTwo',
  'rangeIron','rangeAmmo','rangeGun','rangeCrystal','rangePower','rangeArc','rangeMortar','rangeRail'
]
const headlines=[
  ...placements,'feed','return','loadingAmmo','loadingMetal','loadingPower','refitting',
  'supply','estimate','shortage','forged','upgrade','passReady','passWave1','located','locatedOne','locatedBoth',
  'passDetour','passWave2','elite','reselect','specialize','passLast','passWave3','passComplete',
  'rangeReady','rangeWave1','armor','rangeDetour','rangeWave2','types','rangeLast','rangeWave3','rangeComplete'
]
const prompts=[
  'surface','resume','expand','pipe','feedEnd','returnEnd','reverse','price','upgradeButton',
  ...placements.map(key=>key+'Place')
]
const slots={
  pipe:['ore','plant'],feed:['ore'],feedEnd:['plant'],return:['plant','item'],returnEnd:['item'],
  loadingMetal:['required','amount','cost'],price:['next'],upgradeButton:['next'],shortage:['cost','stock'],
  located:['count'],locatedOne:['count'],locatedBoth:['count'],passDetour:['direct','detour'],
  elite:['tier'],specialize:['burst','pierce']
}
export function loadTutorial(rows){
  const tutorial=index(rows('tutorial','ID,标题,高亮提示,语气,对白'),r=>r.id(),(r,key)=>{
    const allowed=placements.includes(key.replace(/Place$/,''))?['unit']:slots[key]||[]
    const read=(field,required)=>{
      if(!required&&!r.values[field])return ''
      const text=template(r,field,allowed)
      if(field==='对白')r.check(!/[「」]/.test(text.replace(/「[^「」]+」/g,'')),'高亮标记「」须配对')
      return text
    }
    return {title:read('标题',headlines.includes(key)),caption:read('高亮提示'),text:read('对白',true),alert:r.choice('语气',['常规','警报'])==='警报'}
  })
  requireKeys('tutorial',tutorial,[...headlines,...prompts])
  return tutorial
}

export function loadControls(rows){
  const used=new Set('WASDQE')
  const labels={Space:'空格',Delete:'Del',Enter:'Enter'}
  const controls=index(rows('controls','指令,按键,分组,名称'),r=>r.id('指令'),(r,id)=>{
    const key=r.text('按键')
    r.check(/^[A-Z0-9]$/.test(key)||Object.hasOwn(labels,key),'不支持的按键 '+key)
    r.check(key!=='Enter'||(id!=='sound'&&id!=='help'),'主菜单回车键已用于关卡选择')
    r.check(!used.has(key),'重复或已占用的按键 '+key)
    used.add(key)
    return {key,label:labels[key]||key,group:r.choice('分组',['战斗','建造','镜头','界面']),name:r.text('名称')}
  })
  requireKeys('controls',controls,[
    'pause','speed','startWave','pulse','paths','upgrade','recycle','sell','pipeLayer','dockToggle',
    'pitch','home','topView','overview','cinema','pauseGrid','sound','help'
  ])
  return controls
}

export function loadManual(rows,data){
  const labels=Object.fromEntries(Object.entries(data.controls).map(([k,c])=>['key_'+k,c.label]))
  const vars={...labels,...data.rules,...data.weapons.pulse,firstXp:data.levels[0].xp,
    tiers:data.tiers.join('、'),sight:data.units.beacon.range,service:data.units.repair.range}
  const manual=index(rows('manual','ID,标题,正文'),r=>r.id(),r=>({
    title:r.text('标题'),body:format(r,'正文',vars)
  }))
  requireKeys('manual',manual,[
    'core','alloy','supply','explore','ore','pipeline','stock','depot','headquarters',
    'refit','signals','upgrade','wall','scout','charge','service','restore','strike'
  ])
  return manual
}
