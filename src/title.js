import {Game} from './game/sim.js'
import {idOf as at,clamp} from './game/data.js'
import {brand,icon} from './icons.js'

// A display-only diorama. It shares the renderer and models, never the
// player's simulation, construction queue or save slot.
export function titleWorld(){
  const g=new Game()
  g.stock.metal=2000
  for(const [type,x,z,yaw] of [
    ['gun',-2,1,-.97],['gun',2,-1,1.2],['arc',-2,-1,0],['rail',1,-3,1.1],
    ['wall',-3,1],['wall',-3,2],['wall',-2,2],['ammo',-3,-2],
    ['power',3,1],['beacon',-1,-3],['foundry',3,-3]
  ]){
    const i=at(x,z)
    if(g.build(i,type))continue
    if(yaw!=null)g.buildings.get(i).yaw=yaw
  }
  g.stock.ammo=100
  g.stock.power=200
  g.events=[]
  return g
}

export function frameTitle(w){
  const portrait=w.width/w.height<.95
  const width=w.width,height=w.height
  const r=width/height
  const scale=portrait?Math.min(width*.207,height*.108):Math.min(width*.121,height*.219)
  const base=Math.min(width/(r<.89?13.25:18.6),height/12.72)
  w.pitch=portrait?.66:.585
  w.yaw=.57
  w.zoom=clamp(scale/base,.4,3.55)
  w.panTo(0,0)
  w.pan(width*(portrait?0:-.195),height*(portrait?.016:-.113))
}

const dial=Array.from({length:120},(_,i)=>`<path d="M0 -296v${i%10?i%5?4:8:15}" transform="rotate(${i*3})" opacity="${i%5?.36:.86}"/>`).join('')
const embers=Array.from({length:32},(_,i)=>`<i style="left:${(i*31+7)%100}%;--cycle:${8+i%9}s;animation-delay:-${i*2.37}s;--dot:${1+i%3}px"></i>`).join('')
export const titleScreen=`
<main id="titleScreen" hidden aria-label="主界面">
  <div class="titleGrid"></div>
  <div class="titleDust" aria-hidden="true">${embers}</div>
  <svg class="astro" viewBox="-315 -315 630 630" fill="none" stroke="currentColor" aria-hidden="true">
    <g class="rotor">${dial}<circle r="299" stroke-width=".7" stroke-dasharray="117 85 19 3" opacity=".45"/></g>
    <g stroke-width="1.2"><path d="M-290 0H-260M260 0h30M0 -290v30M0 260v30"/><circle r="266" stroke-dasharray="2 14"/></g>
    <circle r="283" stroke-dasharray="177 268" transform="rotate(25)" stroke-width="1.5"/>
  </svg>
  <div class="titleNav">
    <div class="titleStation">${brand}<span>星环防卫司令部<small>ORBITAL DEFENSE COMMAND</small></span></div>
    <nav>
      <button id="titleSound" aria-label="切换音效">${icon('audio')}</button>
      <button id="titleHelp">${icon('help')}<span>指挥手册</span></button>
      <button id="titleSettings">${icon('gear')}<span>系统设置</span></button>
    </nav>
  </div>
  <div class="titleContent">
    <div class="titleLogo">
      <div class="logLine"><i></i> ASHEN ORBIT <i></i></div>
      <h1>烬星<span>防线</span></h1>
    </div>
    <nav class="operations" aria-label="开始游戏">
      <button id="menuAcademy">${icon('task')}<span><b>教学关</b><small>北境隘口　/　03 波</small></span>${icon('chevron')}</button>
      <button id="menuCampaign">${icon('shield')}<span><b>进入第一关</b><small>灰烬盆地　/　15 波</small></span>${icon('chevron')}</button>
      <button id="menuDrill">${icon('defense')}<span><b>终局演练</b><small>四面防线　/　首领战</small></span>${icon('chevron')}</button>
      <button id="menuNew" hidden>${icon('next')}重新开始战役</button>
    </nav>
  </div>
  <div class="titleMark"><span>${icon('signal')} 星区 <b>07</b>灰烬盆地</span><i></i><b>核心在线</b></div>
  <footer><span><i></i><b id="saveHint">本地存档</b></span><span>ASHEN ORBIT <em>◆</em> 01</span></footer>
</main>`
export function fillTitle(app){
  const by=id=>document.getElementById(id)
  const c=app.campaign,a=app.academySave
  const resume=!!c,academy=!!a&&a.lesson!=='complete'
  const guideFirst=academy||!resume&&!a
  by('titleScreen').classList.toggle('campaignFirst',!guideFirst)
  by('menuAcademy').querySelector('b').textContent=academy?'继续教学':a?'重玩教学关':'教学关'
  by('menuAcademy').querySelector('small').textContent='北境隘口　/　'+(academy?'第 '+a.plan.wave+' 波':'03 波')
  by('menuCampaign').querySelector('b').textContent=resume?'继续战役':'进入第一关'
  by('menuCampaign').querySelector('small').textContent='灰烬盆地　/　'+(resume?(c.ended?c.phase==='victory'?'已通关':'防线失守':'第 '+c.plan.wave+' 波'):'15 波')
  by('menuNew').hidden=!resume
  by('saveHint').textContent=app.storage?(resume||academy?'本地进度已保存':'本地自动存档'):'本地存储不可用'
  by('titleSound').innerHTML=icon(app.prefs.sound?'audio':'mute')
  by('titleSound').setAttribute('aria-pressed',String(app.prefs.sound))
}
