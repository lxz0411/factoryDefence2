import {index,requireKeys,consecutive} from './csv.js'

// Only field types, references to implemented mechanics and save invariants
// live here. Costs, coefficients, names and the actual curves live in CSV.
const positiveIntegers=[
  'coreHP','towerHP','tacticHP','tacticCap','factoryHP','droneHeal','towerSlots','tacticSlots',
  'alertTime','pipePrice','shortLength','factoryLimit','baseBurst','endlessLimit'
]
const positive=['firstPrep','prep','chainTime','resistK','vision','trainingVision','pipeSpeed',
  'repairCooldown','factorySeconds','factoryOutput','towerPrice','burstGap','blastRadius','shellFlight','railWidth']
const nonNegative=[
  'salvageRate','trainingReserve','earlyPerMinute','waveReward','waveIncrement','frenzyPercent','corePrice','coreIncrement','coreCapacity',
  'coreBonus','repairBase','repairIncrement','repairAmount','cacheMetal','cacheAmmo','refund','factoryGrowth',
  'boostPercent','factoryStep','factoryPrice','factoryPriceStep','towerPriceStep','towerGrowth',
  'towerCurve','endlessCount','endlessHP'
]
export function loadRules(rows){
  const rules=index(rows('rules','参数,数值,说明'),r=>r.id('参数'),(r,key)=>{
    if(positiveIntegers.includes(key))return r.int('数值',1)
    if(positive.includes(key))return r.positive('数值')
    if(key==='refund')return r.num('数值',0,1)
    return ['trainingReserve','endlessCount','waveReward','waveIncrement','corePrice','coreIncrement','repairBase','repairIncrement'].includes(key)
      ?r.int('数值'):r.num('数值')
  })
  requireKeys('rules',rules,[...positiveIntegers,...positive,...nonNegative])
  return rules
}
export function format(r,field,params){
  const result=r.text(field).replace(/\{(\w+)(?::(\w+))?\}/g,(_,key,mode)=>{
    r.check(Object.hasOwn(params,key),field+' 的占位符无效 '+key)
    const n=params[key]
    if(!mode)return n
    r.check(typeof n==='number',field+' 只能将数值显示为百分比 '+key)
    const ratio={pct:n,less:1-n,more:n-1}
    r.check(Object.hasOwn(ratio,mode),field+' 的显示方式无效 '+mode)
    return Math.round(ratio[mode]*10000)/100
  })
  r.check(!/[{}]/.test(result),field+' 的占位符括号不完整')
  return result
}

// Effect IDs are also used by the saved choices, shot simulation and meshes.
const parameters={
  burst:['shots'],pierce:['interval'],ricochet:['radius','damage'],rotor:['penetration'],
  grenade:['radius','damage'],execute:['threshold','damage','elite'],
  fuse:['radius'],chamber:['damage'],stasis:['duration','damage'],echo:['delay','damage'],
  cluster:['distance','radius','damage'],siege:['damage','penetration'],
  frost:['speed','duration'],chain:['radius','targets','damage'],reach:['damage'],surge:['shots','damage'],
  nova:['radius','damage'],twin:['damage','laser'],wide:['width','damage'],optic:['range','bonus'],
  hunter:['damage'],charger:['interval'],fork:['distance','damage','radius','blast'],impact:['radius','damage']
}
export function loadSkills(rows,rules){
  const levels=consecutive('levels',rows('levels','等级,成长进度,下级施工秒,下级击杀数'),'等级')
    .map(r=>({steps:r.num('成长进度'),seconds:r.positive('下级施工秒'),xp:r.int('下级击杀数',1)}))
  const effects={}
  for(const r of rows('effects','特化,参数,数值,说明')){
    const key=r.choice('特化',Object.keys(parameters)),param=r.choice('参数',parameters[key])
    const values=effects[key]??={}
    r.check(!Object.hasOwn(values,param),'重复的特化参数 '+key+'.'+param)
    if(['shots','targets'].includes(param))values[param]=r.int('数值',1)
    else if(['penetration','threshold','speed'].includes(param))values[param]=r.num('数值',0,1)
    else values[param]=r.positive('数值')
  }
  for(const [key,names] of Object.entries(parameters))requireKeys('effects',effects[key]||{},names)
  const skillRows=rows('skills','ID,防御塔,等级,分支,名称,颜色,说明')
  const tiers=[...new Set(skillRows.map(r=>r.int('等级',1,levels.length)))].sort((a,b)=>a-b)
  if(tiers.length!==3||tiers.at(-1)!==levels.length)throw Error('skills.csv · 每座塔需要三个进阶等级，最后一档应在满级')
  if(tiers[0]<3)throw Error('skills.csv · 北境隘口需要在首次普通升级后再开放特化')
  const branches={}
  const skills=index(skillRows,r=>r.id(),(r,key)=>{
    r.check(Object.hasOwn(effects,key),'未知特化 '+key)
    const tower=r.id('防御塔'),stage=tiers.indexOf(r.int('等级')),choice=r.int('分支',1,2)-1
    const branch=branches[tower]??=tiers.map(()=>[])
    r.check(!branch[stage][choice],'进阶分支重复 '+tower)
    branch[stage][choice]=key
    return {name:r.text('名称'),color:r.color('颜色'),desc:format(r,'说明',{...rules,...effects[key]})}
  })
  requireKeys('skills',skills,Object.keys(parameters))
  requireKeys('skills',branches,['gun','mortar','arc','rail'])
  for(const [tower,tree] of Object.entries(branches)){
    if(tree.some(pair=>!pair[0]||!pair[1]))throw Error('skills.csv · '+tower+' 有不完整的进阶选项')
  }
  return {levels,skills,effects,branches,tiers}
}
// Both conveyors and factories transfer whole batches. The largest
// possible remainder after processing is the recipe size minus the GCD
// of the two batches. Leave space for one more delivery at that point.
function smallestBuffer(batch,required){
  let x=batch,y=required
  while(y){const rest=x%y;x=y;y=rest}
  return batch+required-x
}

export function loadIndustry(rows,rules,trees,controls){
  const reserved=new Set([...'WASDQE',...Object.values(controls).map(c=>c.key)])
  const stock={},ores={},depotSpace={}
  const capacity=index(rows('resources','ID,名称,主色,核心容量,扩展仓库容量,矿物色,采矿量,采矿秒,用途,说明'),r=>r.id(),(r,key)=>{
    const name=r.text('名称')
    stock[key]={name,color:r.color(),info:r.text('说明')}
    depotSpace[key]=r.int('扩展仓库容量',1)
    if(r.values.矿物色){
      ores[key]={name,color:r.color('矿物色'),product:key,amount:r.int('采矿量',1),cycle:r.positive('采矿秒'),use:r.text('用途')}
    }else r.check(!r.values.采矿量&&!r.values.采矿秒&&!r.values.用途,'矿物数据不完整')
    return r.int('核心容量')
  })
  requireKeys('resources',stock,['metal','iron','crystal','titanium','ammo','power'])
  requireKeys('resources',ores,['iron','crystal','titanium'])
  const processors={}
  const recipes=index(rows('recipes','设施,输入,消耗,输出,产量,生产秒,每级原料仓,每级成品仓'),r=>r.id('设施'),(r,key)=>{
    const input=r.choice('输入',Object.keys(ores)),output=r.choice('输出',Object.keys(stock).filter(k=>!ores[k]))
    r.check(!processors[input],input+' 的接收设施重复')
    const minSpace=smallestBuffer(ores[input].amount,r.int('消耗',1))
    r.check(r.int('每级原料仓',1)>=minSpace,'原料仓需要至少 '+minSpace+' 格，确保能持续接收整批矿石')
    r.check(r.int('每级成品仓')+capacity[output]>=r.int('产量',1),'初始仓位不足以接收一批成品')
    processors[input]=key
    return {input,output,required:r.int('消耗',1),amount:r.int('产量',1),cycle:r.positive('生产秒'),
      buffer:r.int('每级原料仓',1),capacity:r.int('每级成品仓')}
  })
  requireKeys('recipes',recipes,['ammo','power','foundry'])
  requireKeys('recipes',processors,Object.keys(ores))
  requireKeys('recipes',Object.fromEntries(Object.values(recipes).map(p=>[p.output,true])),['ammo','power','metal'])
  const keys={},unitHints={},groups=['生产','防御','战术']
  const units=index(rows('units','ID,分类,名称,快捷键,合金,主色,范围,射击间隔秒,伤害,消耗物,每次消耗,摘要,说明,部署提示'),r=>r.id(),(r,key)=>{
    const group=groups.indexOf(r.choice('分类',groups)),name=r.text('名称'),cost=r.int('合金',1)
    const hotkey=r.text('快捷键').toUpperCase()
    r.check(/^[0-9A-Z]$/.test(hotkey)&&!reserved.has(hotkey)&&!Object.values(keys).includes(hotkey),'快捷键不合法或已被占用 '+hotkey)
    keys[key]=hotkey
    const unit={name,group,cost,color:r.color()}
    if(r.values.范围)unit.range=r.positive('范围')
    r.check((group===1)===Object.hasOwn(trees.branches,key),'设施分类与特化表不符 '+key)
    if(key==='beacon'||key==='repair')r.check(!!unit.range,'设施缺少范围 '+key)
    if(group===1){
      r.check(!!unit.range&&!!trees.branches[key],'缺少防御塔射程或进阶表 '+key)
      Object.assign(unit,{maxLevel:trees.levels.length,cycle:r.positive('射击间隔秒'),damage:r.positive('伤害'),
        resource:r.choice('消耗物',['ammo','power']),consume:r.int('每次消耗',1)})
    }else{
      r.check(!r.values.消耗物&&!r.values.伤害&&!r.values.射击间隔秒&&!r.values.每次消耗,'非防御塔不能配置攻击')
      if(key==='charge')unit.maxLevel=1
    }
    r.check((group===0)===(key==='mine'||!!recipes[key]),'生产设施与配方不匹配 '+key)
    if(recipes[key]){
      const {input,output,required,amount}=recipes[key]
      Object.assign(unit,{input,output,amount})
      unit.detail=required+' '+stock[input].name+' → '+amount+' '+stock[output].name
    }else unit.detail=format(r,'摘要',{...rules,...unit})
    const values={...rules,...unit,pipeKey:controls.pipeLayer.label}
    if(unit.input)values.inputName=stock[unit.input].name
    unit.desc=format(r,'说明',values)
    unitHints[key]=format(r,'部署提示',values)
    return unit
  })
  requireKeys('units',units,['mine','ammo','power','foundry',...Object.keys(trees.branches),'wall','beacon','depot','charge','repair'])
  return {stock,ores,depotSpace,capacity,processors,recipes,units,keys,unitHints}
}
