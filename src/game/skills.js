// The save contains the three chosen IDs in tier order. A pending fork
// belongs to the tower, so it cannot be lost by closing a panel or reloading.
export const TIERS=[3,6,10]
export const TOWER_LIMIT=TIERS.at(-1)
export const killsNeeded=b=>40*b.level
// Preserve the original firing stats exactly at the three specializations.
// Between them, interpolate along the old 14-step curve.
export const towerSteps=level=>level<=3?2*(level-1):level<=6?4+5*(level-3)/3:9+5*(level-6)/4
export const tierCount=level=>TIERS.filter(tier=>tier<=level).length
export const BRANCHES={
  gun:[['burst','pierce'],['ricochet','rotor'],['grenade','execute']],
  mortar:[['fuse','chamber'],['stasis','echo'],['cluster','siege']],
  arc:[['frost','chain'],['reach','surge'],['nova','twin']],
  rail:[['wide','optic'],['hunter','charger'],['fork','impact']]
}
const mod=(name,color,desc)=>({name,color,desc})
export const SKILLS={
  burst:mod('五连速射','#ffba55','弹鼓扩容，每轮连射从 3 发增至 5 发。'),
  pierce:mod('钨芯穿甲','#81dfff','每发子弹无视护甲，对重甲虫尤其有效。'),
  ricochet:mod('磁性跳弹','#9dffe0','跳向 2 格内另一目标，造成 75% 伤害。'),
  rotor:mod('旋转机匣','#ff8368','每轮连射后的冷却时间缩短 38%。'),
  grenade:mod('高爆弹头','#ff9950','子弹在命中处爆炸，1.25 格内追加 45% 伤害。'),
  execute:mod('弱点追猎','#e8a0ff','主弹对生命不高于 50% 的敌人造成 3 倍伤害。'),

  fuse:mod('广域引信','#ffcb69','主炮爆炸半径从 1.65 格扩大至 2.35 格。'),
  chamber:mod('高压炮膛','#ff8055','炮弹伤害提高 45%，也强化后续子弹药。'),
  stasis:mod('冷凝弹壳','#75eaff','爆炸范围内减速 42%，持续 2 秒。'),
  echo:mod('二次引爆','#ff9385','0.45 秒后在原处再爆炸，造成 60% 伤害。'),
  cluster:mod('蜂巢集束','#ffd156','主炮落地时向两侧各投一枚小弹，造成 65% 伤害。'),
  siege:mod('破城重炮','#ff8057','炮弹无视护甲，伤害再提高 55%。'),

  frost:mod('霜环脉冲','#82eeff','命中时使 2.1 格内的敌人减速 42%，持续 1.6 秒。'),
  chain:mod('三极连锁','#c298ff','电弧在相距 2.15 格内的敌人间连锁，最多击中 3 个。'),
  reach:mod('谐振天线','#71f6cd','攻击距离增加 1.6 格，提早拦截来敌。'),
  surge:mod('过载电容','#ffc777','每次放电伤害提高 50%，耗电不变。'),
  nova:mod('离子风暴','#72d9ff','主目标周围 2 格内追加 85% 范围伤害。'),
  twin:mod('双相放电','#eb99ff','向 3 格内另一目标追加两倍伤害。无其他目标时回击主目标。'),

  wide:mod('扩束磁轨','#85e9ff','贯穿束宽由 0.98 格增加至 1.8 格。'),
  optic:mod('远距校准','#f2b6ff','攻击距离增加 2 格，延长贯穿路径。'),
  hunter:mod('裂甲猎手','#ffac72','命中有护甲的虫群时造成 2 倍伤害。'),
  charger:mod('超导蓄能','#73efdb','充能冷却时间缩短 32%。'),
  fork:mod('并行炮轨','#a4c6ff','两侧各增加一道平行射束，造成 70% 伤害。'),
  impact:mod('奇点冲击','#f699ff','锁定位置发生半径 2.3 格的爆震，追加 115% 伤害。')
}
export const has=(b,id)=>!!b?.skills?.includes(id)
export const nextTier=b=>TIERS[b.skills?.length||0]
export function choicesFor(b){
  const n=b?.skills?.length||0
  return b&&BRANCHES[b.type]&&b.level>=TIERS[n]?BRANCHES[b.type][n]:[]
}
export function upgradeTime(b){
  const n=towerSteps(b.level)
  if(BRANCHES[b.type])return Math.round((2+.5*n+.05*n*n)*10)/10
  return ['mine','ammo','power','foundry'].includes(b.type)&&b.level<3?3*b.level:0
}
export const burstSize=b=>b.type==='gun'?(has(b,'burst')?5:3):1
export const blastRadius=b=>has(b,'fuse')?2.35:1.65
export function damageScale(b){
  const n=towerSteps(b.level)
  return (1+.18*n+.01*n*n)*(has(b,'chamber')?1.45:1)*(has(b,'siege')?1.55:1)*(has(b,'surge')?1.5:1)
}
