import {catalog} from '../config/catalog.js'
const {rules,levels,effects}=catalog

// The save stores the chosen IDs in tier order. Closing the panel does not
// change the available choices or consume a pending specialization.
export const TIERS=catalog.tiers
export const TOWER_LIMIT=TIERS.at(-1)
export const BRANCHES=catalog.branches
export const SKILLS=catalog.skills
const curve=level=>levels[Math.max(0,Math.min(level,levels.length)-1)]
export const killsNeeded=b=>curve(b.level).xp
export const towerSteps=level=>curve(level).steps
export function levelDamageFactor(level){
  const n=towerSteps(level)
  return 1+rules.towerGrowth*n+rules.towerCurve*n*n
}
export const tierCount=level=>TIERS.filter(tier=>tier<=level).length
export const has=(b,id)=>!!b?.skills?.includes(id)
export const nextTier=b=>TIERS[b.skills?.length||0]
export function choicesFor(b){
  const n=b?.skills?.length||0
  return b&&BRANCHES[b.type]&&b.level>=TIERS[n]?BRANCHES[b.type][n]:[]
}
export function upgradeTime(b){
  if(BRANCHES[b.type])return curve(b.level).seconds
  return catalog.units[b.type]?.group===0?rules.factorySeconds*b.level:0
}
export const burstSize=b=>b.type==='gun'?(has(b,'burst')?effects.burst.shots:rules.baseBurst):1
export const blastRadius=b=>has(b,'fuse')?effects.fuse.radius:rules.blastRadius
export function damageScale(b){
  return levelDamageFactor(b.level)*(has(b,'chamber')?effects.chamber.damage:1)*(has(b,'siege')?effects.siege.damage:1)*
    (has(b,'twin')?effects.twin.damage:1)*(has(b,'wide')?effects.wide.damage:1)
}
