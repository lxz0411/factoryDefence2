// The save contains the three chosen IDs in tier order. A pending fork
// belongs to the tower, so it cannot be lost by closing a panel or reloading.
export const TIERS=[3,6,10]
export const TOWER_LIMIT=TIERS.at(-1)
export const killsNeeded=b=>40*b.level
// Keep the old construction, price and model-size milestones.
export const towerSteps=level=>level<=3?2*(level-1):level<=6?4+5*(level-3)/3:9+5*(level-6)/4
export function levelDamageFactor(level){
  const n=towerSteps(level)
  return 1+.16*n+.008*n*n
}
export const tierCount=level=>TIERS.filter(tier=>tier<=level).length
export const BRANCHES={
  gun:[['burst','pierce'],['ricochet','rotor'],['grenade','execute']],
  mortar:[['fuse','chamber'],['stasis','echo'],['cluster','siege']],
  arc:[['frost','chain'],['reach','surge'],['nova','twin']],
  rail:[['wide','optic'],['hunter','charger'],['fork','impact']]
}
const mod=(name,color,desc)=>({name,color,desc})
export const SKILLS={
  burst:mod('五连速射','#ffba55','每轮连射从 3 发增至 5 发。'),
  pierce:mod('钢化弹链','#81dfff','射击间隔缩短 38%。'),
  ricochet:mod('磁性弹跳','#9dffe0','跳向 2 格内另一目标，造成 75% 伤害。'),
  rotor:mod('钨芯穿甲','#ff8368','每发子弹无视目标 20% 的护甲。'),
  grenade:mod('高爆弹头','#ff9950','子弹在命中处爆炸，1.25 格内追加 45% 伤害。'),
  execute:mod('弱点追猎','#e8a0ff','目标生命 ≤ 50% 时，主弹增伤 20%，对精英和首领增伤 50%。'),

  fuse:mod('广域引信','#ffcb69','主炮爆炸半径从 1.65 格扩大至 2.35 格。'),
  chamber:mod('高压炮膛','#ff8055','炮弹伤害提高 45%，也强化后续子弹药。'),
  stasis:mod('燃烧重弹','#ff8538','燃烧 3 秒，每秒造成 15% 法术伤害。再次命中只刷新时长。'),
  echo:mod('二次引爆','#ff9385','0.45 秒后在原处再爆炸，造成 60% 伤害。'),
  cluster:mod('蜂巢集束','#ffd156','主炮落地时向两侧各投一枚小弹，造成 65% 伤害。'),
  siege:mod('破城重炮','#ff8057','攻击力提高 50%，炮弹无视目标 30% 的护甲。'),

  frost:mod('霜环脉冲','#82eeff','命中目标减速 40%，持续 1.6 秒。'),
  chain:mod('三极连锁','#c298ff','电弧在 2.15 格内跳跃，最多击中 3 个敌人，每跳保留上次伤害的 90%。'),
  reach:mod('跨步电压','#71f6cd','射程内敌人受到的伤害提高 10%。'),
  surge:mod('过载电容','#ffc777','每攻击 4 次，第 4 击对射程内所有敌人造成 150% 磁暴伤害。'),
  nova:mod('离子风暴','#72d9ff','主目标周围 2 格内追加 85% 范围伤害。'),
  twin:mod('双相放电','#eb99ff','攻击力 +20%。额外激光每秒造成 80% 伤害，优先锁定精英和首领。'),

  wide:mod('扩束磁轨','#85e9ff','束宽从 0.98 格增至 1.8 格，攻击力提高 25%。'),
  optic:mod('远距校准','#f2b6ff','射程增加 2 格，目标越远伤害越高，最高提高 20%。'),
  hunter:mod('裂甲猎手','#ffac72','命中有护甲的敌人时，按 110% 攻击力结算。'),
  charger:mod('超导蓄能','#73efdb','攻击间隔缩短 32%。'),
  fork:mod('冲压传导','#a4c6ff','两侧射束各造成 70% 伤害。主束经过其他塔时，触发半径 1.5 格的 30% 法术爆震。'),
  impact:mod('奇点冲击','#f699ff','锁定位置发生半径 2.3 格的爆震，追加 120% 伤害。')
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
  return ['mine','ammo','power','foundry'].includes(b.type)?3*b.level:0
}
export const burstSize=b=>b.type==='gun'?(has(b,'burst')?5:3):1
export const blastRadius=b=>has(b,'fuse')?2.35:1.65
export function damageScale(b){
  return levelDamageFactor(b.level)*(has(b,'chamber')?1.45:1)*(has(b,'siege')?1.5:1)*(has(b,'twin')?1.2:1)*(has(b,'wide')?1.25:1)
}
