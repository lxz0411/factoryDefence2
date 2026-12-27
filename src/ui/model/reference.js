import {catalog} from '../../config/catalog.js'
import {BUGS,TYPES,ORES,STOCK,toolKeys,TARGET_WAVE} from '../../game/data.js'
import {SKILLS,BRANCHES,TIERS} from '../../game/skills.js'

const entries=Object.keys(BUGS)
export const enemyRoster=entries.map((type,index)=>({
  type,index,enemy:BUGS[type],rank:catalog.ranks[type],
  number:String(index+1).padStart(2,'0')
}))
export const byEnemy=Object.fromEntries(enemyRoster.map(entry=>[entry.type,entry]))

export function manualTowers(game){
  return Object.entries(BRANCHES).map(([key,tiers])=>{
    const maxLevel=Math.max(0,...(game?.guns||[]).filter(b=>b.type===key).map(b=>b.level))
    const available=tiers.filter((_,i)=>TIERS[i]<=maxLevel).map((pair,i)=>({
      level:TIERS[i],options:pair.map(id=>({id,...SKILLS[id]}))
    }))
    const tower=TYPES[key]
    return {key,tower,available,physical:tower.resource==='ammo'}
  })
}

export const supplyLines=Object.entries(ORES).map(([ore,o])=>{
  const type=catalog.processors[ore],factory=TYPES[type],recipe=catalog.recipes[type]
  return {type,ore,name:o.name,color:o.color,factory,recipe,output:STOCK[recipe.output]}
})
export const quickStart=['core','alloy','supply','explore'].map(id=>({id,...catalog.manual[id]}))
export const shortcutGroups=['镜头','战斗','建造','界面'].map(group=>({
  group,items:Object.values(catalog.controls).filter(c=>c.group===group)
}))
export const toolBindings=Object.entries(toolKeys).map(([key,label])=>({name:TYPES[key].name,label}))
export const drill={wave:TARGET_WAVE,count:catalog.waves.at(-1).count}

export function results(g,training){
  const win=g.phase==='victory',mode=catalog.stages[g.mode],level=mode.name
  const title=training?win?'演练成功':'演练结束':win?'防线坚守成功':'核心已失守'
  const desc=training?'终局防守演练已结束，战役进度已保留。':
    win?'已击退 '+g.wave+' 波虫潮，前哨基地恢复通讯。':
    '第 '+g.wave+' 波突破了防线。'+(g.checkpoint?'可返回本波开始前重新布防。':'')
  const stats=training
    ?[['击退虫群',g.kills-training.kills],['核心耐久',g.hp],['最高连击',g.waveStreak]]
    :[['已守波次',Math.max(0,g.wave-(win?0:1))],['累计歼敌',g.kills],['发现虫巢',g.known.size+' / '+g.nests.length]]
  return {win,level,title,desc,stats}
}
