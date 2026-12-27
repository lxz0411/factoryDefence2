import {STOCK,TYPES,HOME} from '../../game/data.js'
import {SKILLS} from '../../game/skills.js'
import {rememberLine} from '../model/tutorial.js'

const rounded=n=>Number(n.toFixed(2))

// Consume a frame once. The world and audio see the original event order.
// Group only dismantling notices, so a wall drag doesn't fill the screen.
export function handleEvents(app){
  const {model:m,hud,world,sound}=app,g=m.game
  if(!g.events.length)return
  rememberLine(g)
  const list=g.drain()
  world.addEffects(list)
  let refund=null
  for(const e of list){
    sound.play(e)
    switch(e.kind){
      case 'sighting':
        if(g.mode==='academy')break
        if(m.progress.encounter(e.type,e.max)){
          m.saveProgress()
          app.save()
        }
        if(g.mode==='range'){
          m.watch=false
          hud.update(true)
        }
        break
      case 'sell':
        refund=(refund??0)+e.value
        break
      case 'cargo':
        hud.notice('cargo',{item:STOCK[e.key].name,amount:e.amount})
        break
      case 'demolish':
        hud.notice('demolish')
        break
      case 'order':
        m.watch=false
        // Returning to the surface remains a player action even when the
        // delivery has already arrived while viewing the underground layer.
        if(!(m.underground&&g.guidePending))app.cancel()
        m.prefs.folded=false
        hud.dismissTip()
        app.save()
        hud.update(true)
        break
      case 'construction':
        hud.notice('construction',{seconds:e.duration})
        break
      case 'upgrade':
        if(!g.teaching){
          const unit=e.i===HOME?'核心基地':TYPES[g.buildings.get(e.i)?.type]?.name||'设施'
          hud.notice(e.automatic?'promoted':'upgraded',{unit,level:e.level})
        }
        app.save()
        break
      case 'specialize':
        hud.notice('specialize',{skill:SKILLS[e.id].name})
        break
      case 'discover':
        if(!g.teaching)hud.notice('discover',{dir:e.nest.dir,code:e.nest.code,wave:e.nest.start})
        break
      case 'collect':
        hud.notice('collect',{metal:rounded(e.metal),ammo:e.ammo})
        break
      case 'warning':
        hud.notice('warning',{wave:g.plan.wave,seconds:e.seconds})
        break
      case 'start':
        app.save()
        if(e.reward&&!m.training)hud.notice('early',{amount:rounded(e.reward)})
        if(g.lesson==='battle'){
          app.cancel()
          m.prefs.folded=false
          hud.dismissTip()
          hud.update(true)
        }else hud.notice(g.guns.length?'incoming':'undefended',{wave:e.wave})
        break
      case 'clear':
        if(!g.teaching)hud.notice(e.clean?'perfect':'clear',{wave:e.wave,amount:rounded(e.reward)})
        app.save()
        if(!g.teaching&&g.ended)app.dialog('result')
        break
      case 'defeat':
        app.save()
        app.dialog('result')
        break
      case 'hitCore':{
        const now=performance.now()
        if(!app.lastHit||now-app.lastHit>2300){
          hud.notice('hitCore')
          app.lastHit=now
        }
        break
      }
      case 'repair':
        hud.notice('repair')
        break
    }
  }
  if(refund!==null)hud.notice('sell',{amount:rounded(refund)})
}
