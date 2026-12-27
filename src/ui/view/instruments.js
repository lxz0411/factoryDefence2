import {BUGS,digits} from '../../game/data.js'
import {armorLine} from '../../foes.js'
import {icon} from '../../icons.js'
import {byId,txt,html,hide,flag} from './dom.js'

export function showStocks(items,matrices,ready){
  for(const {id,amount,cap,fill,long,warning,rate} of items){
    txt('amount-'+id,amount)
    txt('cap-'+id,cap)
    const item=byId('stock-'+id)
    item.classList.toggle('long',long)
    item.classList.toggle('full',warning)
    item.style.setProperty('--fill',fill)
    txt('rate-'+id,rate)
    flag('rate-'+id,'full',warning)
  }
  txt('amount-matrix',matrices)
  flag('coreAccess','ready',ready)
  byId('coreAccess').dataset.hint=ready?'核心可升级 · 点击查看':'矩阵核心 · 点击管理核心基地'
}
export function showBoss(boss,images){
  const bar=byId('bossBar')
  bar.hidden=!boss
  flag('hud','bossActive',!!boss)
  if(!boss)return
  const {type,hp,max,ratio,bearing}=boss
  if(bar.dataset.boss!==type){
    const def=BUGS[type]
    bar.dataset.boss=type
    bar.setAttribute('aria-label',def.name+'生命')
    bar.querySelector('img').src=images[type]
    bar.querySelector('strong').textContent=def.name
    html('bossResist',armorLine(def))
  }
  txt('bossBearing',bearing)
  txt('bossHealth',hp+' / '+max)
  txt('bossPercent',Math.ceil(100*ratio)+'%')
  bar.setAttribute('aria-valuemax',max)
  bar.setAttribute('aria-valuenow',hp)
  byId('bossFill').style.transform=byId('bossLag').style.transform='scaleX('+ratio+')'
}
export function showWave(w,paused){
  hide('threat',!w)
  if(!w)return
  txt('wave',digits(w.wave))
  txt('maxWave',' / '+(w.limit||'∞'))
  txt('phase',w.phase)
  txt('arrival',w.clock)
  if(!w.combat)txt('earlyBonus','+'+w.bonus)
  flag('threat','urgent',w.urgent)
  byId('prepFill').style.transform='scaleX('+w.fraction+')'
  byId('startWave').disabled=paused
  html('foe','<span>'+icon('compass')+w.direction+'</span><span>'+w.who+' <b>× '+w.count+'</b>'+icon('chevron')+'</span>')
  flag('threat','combat',w.combat)
  hide('waveActions',w.combat)
  hide('waveProgress',!w.combat)
  if(w.combat){
    byId('waveFill').style.width=100*w.fraction+'%'
    txt('waveStatus','剩余敌人　'+w.left+' / '+w.count)
  }
  const rail=byId('waveSequence')
  rail.hidden=!w.limit
  if(w.limit&&rail.dataset.sequence!==w.wave+'/'+w.limit){
    rail.dataset.sequence=w.wave+'/'+w.limit
    rail.innerHTML=Array.from({length:w.limit},(_,i)=>'<i class="'+(i+1===w.wave?'now':i<w.wave?'done':'')+'"></i>').join('')
  }
}

export function showStrike(state,price){
  flag('orbital','active',state.active)
  flag('orbital','empty',state.unavailable)
  flag('orbital','lowAmmo',state.lowAmmo)
  flag('orbital','lowPower',state.lowPower)
  html('strikeInfo',state.seconds>0?'冷却 '+state.seconds+' 秒':price)
  byId('orbital').style.setProperty('--charge',state.charge*360+'deg')
}

export function showDock(items){
  for(const item of items){
    const id='card-'+item.key
    hide(id,!item.visible)
    flag(id,'locked',item.locked)
    flag(id,'expensive',item.expensive)
    flag(id,'active',item.active)
    flag(id,'recommended',item.recommended)
    byId(id).setAttribute('aria-pressed',item.active)
  }
}
