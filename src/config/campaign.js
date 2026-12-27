import {index,requireKeys,consecutive} from './csv.js'
import {radius} from './maps.js'
import {format} from './balance.js'

export function loadCombat(rows,rules){
  const weapons=index(rows('weapons','ID,名称,伤害,半径,弹药,电能,冷却秒'),r=>r.id(),r=>({
    name:r.text('名称'),damage:r.positive('伤害'),radius:r.positive('半径'),ammo:r.int('弹药'),power:r.int('电能'),cooldown:r.positive('冷却秒')
  }))
  requireKeys('weapons',weapons,['pulse'])
  const priorities=index(rows('priorities','ID,名称,说明'),r=>r.id(),r=>[r.text('名称'),r.text('说明')])
  requireKeys('priorities',priorities,['auto','strong','swift','pack'])
  const resistance=consecutive('resistance',rows('resistance','等级,抗性值'),'等级',0).map(r=>r.num('抗性值'))
  if(resistance.length!==4||resistance[0]!==0||resistance.some((n,i)=>i&&n<=resistance[i-1]))
    throw Error('resistance.csv · 需要从 0 开始的四个递增抗性值')
  const ranks={}
  const enemies=index(rows('enemies','ID,名称,类别,生命,速度,撞击,体型,合金,物抗等级,法抗等级,震击间隔秒,震击半径,震击伤害,说明'),r=>r.id(),(r,key)=>{
    ranks[key]=r.choice('类别',['普通','精英','首领'])
    r.check(ranks[key]!=='首领'||key==='boss'||key==='devourer','常规出怪池中的单位不能标为首领 '+key)
    const stats={name:r.text('名称'),hp:r.positive('生命'),speed:r.positive('速度'),hit:r.num('撞击'),size:r.positive('体型'),
      reward:r.num('合金'),physical:resistance[r.int('物抗等级',0,3)],magic:resistance[r.int('法抗等级',0,3)]}
    if(r.values.震击间隔秒||r.values.震击半径||r.values.震击伤害){
      stats.pulse={interval:r.positive('震击间隔秒'),radius:r.positive('震击半径'),damage:r.positive('震击伤害')}
    }
    stats.desc=format(r,'说明',{...rules,...stats.pulse})
    return stats
  })
  requireKeys('enemies',enemies,['crawler','swift','brute','swarm','queen','worm','boss','devourer'])
  return {weapons,priorities,resistance,ranks,enemies}
}

export function loadCampaign(rows,rules,{units},{enemies,ranks}){
  const stages=index(rows('stages','ID,编号,名称,代号,副标题,简报,初始合金,推荐防御,推荐战术,必选,首领'),r=>r.id(),(r,mode)=>{
    const towers=r.list('推荐防御'),tactics=r.list('推荐战术'),required=r.list('必选')
    const checkPool=(ids,group,limit)=>{
      r.check(ids.length<=limit&&ids.every(id=>units[id]?.group===group&&id!=='wall')&&new Set(ids).size===ids.length,'出战设施无效、重复或超出槽位 '+mode)
    }
    checkPool(towers,1,rules.towerSlots)
    checkPool(tactics,2,rules.tacticSlots)
    r.check(required.every(key=>towers.includes(key)||tactics.includes(key)),'必选设备必须出现在推荐编队中')
    const lesson=mode==='academy'||mode==='range'
    if(lesson){
      const needed=mode==='academy'?['gun','beacon']:['gun','arc','mortar','rail']
      r.check(needed.every(key=>required.includes(key)),'必选设备无法完成教学，请保留 '+needed.join('、'))
    }
    const boss=lesson?null:r.choice('首领',Object.keys(enemies).filter(k=>ranks[k]==='首领'))
    return {id:mode,no:r.text('编号'),name:r.text('名称'),code:r.text('代号'),subtitle:r.text('副标题'),brief:r.text('简报'),
      metal:mode==='academy'?null:r.int('初始合金'),towers,tactics,required,boss}
  })
  const order=['academy','range','campaign','dunes']
  requireKeys('stages',stages,order)
  if(order.some((key,i)=>Object.keys(stages)[i]!==key))throw Error('stages.csv · 存档使用关卡顺序，请保持 '+order.join(' → '))
  const waveRows=consecutive('waves',rows('waves','波次,敌数,出怪秒,疾行兽占比,重甲虫占比,裂群虫占比,巢母数,赤砂沙虫数,灰烬生命倍率,赤砂生命倍率'),'波次')
  const waves=waveRows.map((r,i)=>{
    const count=r.int('敌数',1),queens=r.int('巢母数'),worms=r.int('赤砂沙虫数')
    const swift=r.num('疾行兽占比'),brute=r.num('重甲虫占比'),swarm=r.num('裂群虫占比')
    r.check(swift+brute+swarm<=1+1e-10,'普通敌人占比合计超过 100%')
    const last=i===waveRows.length-1
    r.check(queens+worms+(last?1:0)<=count,last?'最后一波的敌数须容纳精英和一只首领':'精英数超过波次总数')
    return {count,span:r.positive('出怪秒'),swift,brute,swarm,queens,worms,basin:r.positive('灰烬生命倍率'),desert:r.positive('赤砂生命倍率')}
  })
  if(waves.length!==15)throw Error('waves.csv · 当前存档和演练使用 15 波战役')
  const nests={campaign:[],dunes:[]}
  for(const r of rows('nests','关卡,编号,方向,X,Z,启用波次')){
    const mode=r.choice('关卡',Object.keys(nests)),code=r.id('编号'),dir=r.text('方向')
    const limit=radius[mode]
    const x=r.int('X',-limit,limit),z=r.int('Z',-limit,limit),start=r.int('启用波次',1,waves.length)
    r.check(Math.hypot(x,z)>rules.vision&&!nests[mode].some(n=>n.code===code||n.x===x&&n.z===z),'巢穴重复或位于初始视野内')
    nests[mode].push({x,z,start,dir,code})
  }
  for(const [mode,list] of Object.entries(nests)){
    if(!list.some(n=>n.start===1))throw Error('nests.csv · '+mode+' 第一波没有出怪点')
  }
  const exercises={academy:[],range:[]}
  for(const r of rows('exercises','关卡,波次,生命倍率,组数,组间隔秒,种类,组内起始秒,数量,间隔秒,横移,散布')){
    const lesson=exercises[r.choice('关卡',Object.keys(exercises))]
    const i=r.int('波次',1,3)-1,groups=r.int('组数',1),gap=r.num('组间隔秒'),hpFactor=r.positive('生命倍率')
    const wave=lesson[i]??={groups,gap,hpFactor,packs:[]}
    r.check(groups===wave.groups&&gap===wave.gap&&hpFactor===wave.hpFactor,'同一波次的组数、组间隔、生命倍率必须一致')
    wave.packs.push({type:r.choice('种类',Object.keys(enemies)),at:r.num('组内起始秒'),count:r.int('数量',1),
      interval:r.num('间隔秒'),offset:r.num('横移',-1,1),spread:r.num('散布')})
  }
  for(const [mode,list] of Object.entries(exercises)){
    if(list.filter(Boolean).length!==3)throw Error('exercises.csv · '+mode+' 需要三波教学敌人')
  }
  // The second lesson waits for contact with these particular units.
  for(const [i,type] of ['crawler','brute','swift'].entries()){
    if(!exercises.range[i].packs.some(p=>p.type===type))
      throw Error('exercises.csv · 双脊峡谷第 '+(i+1)+' 波需要 '+type+' 用于教学')
  }
  const ground=rows('terrain','区域,ID,名称,说明,可爆破')
  for(const r of ground)r.choice('区域',['all','dunes'])
  const select=region=>index(ground.filter(r=>r.values.区域===region),r=>r.id(),r=>({name:r.text('名称'),desc:r.text('说明')}))
  const terrain=select('all'),desertTerrain={...terrain,...select('dunes')}
  const tiles=['ridge','pool','ruins','nest','cache']
  requireKeys('terrain',terrain,tiles)
  requireKeys('terrain',desertTerrain,tiles)
  const clearable=ground.filter(r=>r.int('可爆破',0,1)&&r.values.区域==='all').map(r=>r.id())
  for(const r of ground){
    const enabled=!!r.int('可爆破',0,1)
    r.check(!enabled||r.id()!=='nest','虫巢仍是出怪点，不能设置为可爆破地形')
    r.check(clearable.includes(r.id())===enabled,'同类地形须保持爆破规则一致')
  }
  return {stages,waves,nests,exercises,terrain,desertTerrain,clearable}
}
