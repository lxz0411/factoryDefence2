import {catalog} from '../../config/catalog.js'
import {objective} from '../../game/sim.js'
import {BUGS,STOCK,TYPES,WEAPONS,isBoss,FIRST_PREP,PREP,TARGET_WAVE,earlyReward,clamp,digits} from '../../game/data.js'

export const remaining=game=>Math.max(0,Math.ceil(game.nextIn-1e-7))
export const healthFraction=enemy=>clamp(enemy.hp/enemy.max,0,1)

export function stockReadout(g){
  const rates=Object.fromEntries(Object.keys(STOCK).map(id=>[id,0]))
  if(g.salvaging)rates.metal=catalog.rules.salvageRate
  const waiting=new Set()
  for(const plant of g.plants){
    const state=g.status(plant)
    if(state==='full')waiting.add(plant.output)
    if(state==='running')rates[plant.output]+=plant.amount/plant.cycle
  }
  return Object.keys(STOCK).map(id=>{
    const amount=Math.floor(g.stock[id]),cap=g.cap[id]
    const full=cap>0&&amount>=cap,blocked=waiting.has(id)&&!rates[id]
    const rate=Number(rates[id].toFixed(1))
    return {
      id,amount,cap,fill:cap?clamp(amount/cap,0,1):0,
      long:amount>=1000||cap>=1000,warning:full||blocked,
      rate:full?'满仓':blocked?'待腾仓':rates[id]?'+'+rate+'/s':''
    }
  })
}

export function bossReadout(g){
  if(g.phase!=='combat'||!Object.keys(g.plan.mix).some(isBoss))return null
  const boss=g.enemies.find(e=>isBoss(e.type)&&e.hp>0)
  if(!boss)return null
  const gate=g.nests.find(n=>n.i===boss.gate),target=g.buildings.get(boss.lock)
  const bearing=target?'锁定'+TYPES[target.type].name+' · '+Math.ceil(boss.pulseIn)+'s':
    (gate?gate.dir+'侧':'')+(g.visible(boss)?'':' · 雾区')
  return {type:boss.type,hp:Math.ceil(boss.hp),max:boss.max,ratio:healthFraction(boss),bearing}
}

export function waveReadout(g){
  const combat=g.phase==='combat'
  if(g.teaching&&!combat)return null
  const {wave,sources,mix,count}=g.plan,secs=remaining(g)
  const names=Object.keys(mix)
  const who=names.length===1?BUGS[names[0]].name:mix.devourer?'沙暴虫潮':mix.boss?'终局虫潮':mix.worm?'沙虫波次':mix.queen?'巢母波次':'混合虫群'
  const sides=sources.map(n=>n.dir)
  const direction=sides.length===1?sides[0]+'侧来袭':sides.length===2?sides.join('、')+'两侧':sides.length===3?'三面来袭':'四面来袭'
  const limit=g.endless?0:catalog.exercises[g.mode]?.length??TARGET_WAVE
  const left=count-g.spawned+g.enemies.length
  return {
    combat,count,who,direction,left,wave,limit,urgent:!combat&&secs<=catalog.rules.alertTime,
    phase:combat?'交战中':'入侵倒计时',clock:digits(Math.floor(secs/60))+':'+digits(secs%60),
    bonus:combat?0:Number(Math.min(earlyReward(g.nextIn),g.freeSpace('metal')).toFixed(2)),
    fraction:clamp(combat?left/count:g.nextIn/(g.wave?PREP:FIRST_PREP),0,1)
  }
}

export function strikeReadout({game:g,tool}){
  const pulse=WEAPONS.pulse
  return {
    active:tool==='pulse',unavailable:!!g.strikeIssue(),
    lowAmmo:g.stock.ammo<pulse.ammo,lowPower:g.stock.power<pulse.power,
    seconds:Math.ceil(g.strikeCD),charge:1-clamp(g.strikeCD/pulse.cooldown,0,1)
  }
}

export function watchCaption(g){
  if(g.teaching&&g.phase!=='combat')return objective(g).title
  const rest=g.phase==='combat'?'剩余 '+(g.plan.count-g.spawned+g.enemies.length):remaining(g)+' 秒后入侵'
  return '第 '+g.plan.wave+' 波　'+rest
}

// Both renderers share the same world. Derive one frame's layer visibility,
// cursor and line preview without editing the session or simulation.
export function worldReadout(m,dt){
  const {game,watch,underground,hover,selected,tool,preview,prefs}=m
  const goal=game.teaching&&!watch&&!underground&&tool?objective(game):null
  return {
    hover:underground?null:hover,selected,tool,preview:underground?null:preview,
    underground:underground?{anchor:m.pipeAnchor??m.drag?.pipeStart,hover,preview,erasing:m.erasing}:null,
    grid:underground||(!watch&&prefs.grid),showPaths:!watch&&!underground&&prefs.paths,uiDelta:dt,
    logistics:m.panel==='inventory',guideTile:goal?.tool===tool?goal?.at:null
  }
}
