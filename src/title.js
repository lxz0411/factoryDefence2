import {Game} from './game/sim.js'
import {idOf as at,clamp} from './game/data.js'
import {brand,icon} from './icons.js'
import {landscape} from './landscape.js'
import {STAGES} from './game/progress.js'

// A display-only diorama. It shares the renderer and models, never the
// player's simulation, construction queue or save slot.
export function titleWorld(){
  const g=new Game()
  for(const [type,x,z,yaw] of [
    ['gun',-2,1,-.97],['gun',2,-1,1.2],['arc',-2,-1,0],['rail',1,-3,1.1],
    ['wall',-3,1],['wall',-3,2],['wall',-2,2],['ammo',-3,-2],
    ['power',3,1],['beacon',-1,-3],['foundry',3,-3]
  ]){
    const i=at(x,z)
    g.stock.metal=g.cap.metal
    if(g.build(i,type))continue
    if(yaw!=null)g.buildings.get(i).yaw=yaw
  }
  g.stock.ammo=g.cap.ammo
  g.stock.power=g.cap.power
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
export const sectors=[
  ['menuAcademy','教学 01','北境隘口','物资生产 · 迷宫布防'],
  ['menuRange','教学 02','双脊峡谷','双抗识别 · 交叉火力'],
  ['menuCampaign','战役 01','灰烬盆地','荒原探索 · 核心扩张'],
  ['menuDunes','战役 02','赤砂荒原','黄沙侵袭 · 前线抢修']
]
const backdrop=[]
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
      <button id="titleSound" data-key="M" aria-label="切换音效">${icon('audio')}</button>
      <button id="titleHelp" data-key="H">${icon('help')}<span>指挥手册</span></button>
      <button id="titleSettings" data-key="Esc">${icon('gear')}<span>系统设置</span></button>
    </nav>
  </div>
  <div class="titleContent">
    <div class="titleLogo">
      <div class="logLine"><i></i> ASHEN ORBIT <i></i></div>
      <h1>烬星<span>防线</span></h1>
    </div>
    <nav class="operations" aria-label="开始游戏">
      <button id="menuLevels" data-key="Enter">${icon('map')}<span><b>关卡选择</b><small id="nextStage"></small></span>${icon('chevron')}</button>
      <button id="menuAtlas">${icon('bug')}<span><b>虫群图鉴</b><small>敌方档案　/　抗性分析</small></span>${icon('chevron')}</button>
      <button id="menuDrill">${icon('defense')}<span><b>终局演练</b><small></small></span>${icon('chevron')}</button>
    </nav>
  </div>
  <section id="levels" aria-label="关卡选择" hidden>
    <div class="levelHeader">
      <button id="levelsBack" data-key="Esc" aria-label="返回主界面">${icon('arrow')}</button>
      <h2>关卡选择</h2><i></i><small>SECTOR　/　07 – 08</small>
      <span id="courseStatus"></span>
      <button id="gmToggle" role="switch" aria-checked="false" aria-label="GM 跳关">GM <b>关</b></button>
    </div>
    <div class="levelGrid">
      ${sectors.map(([id,no,name,sub],i)=>`<div class="levelSlot"><button id="${id}" class="levelCard">
        <img alt="" draggable="false"><span class="sectorLabel">${no}</span>
        <span class="sectorTitle"><strong>${name}</strong><span>${sub}</span></span>
        <span class="sectorFooter"><small></small><b></b></span>
        <span class="sectorStamp"></span>
      </button><button class="gmPass" data-pass="${STAGES[i]}" aria-label="将${name}设为已通过" hidden>设为已通过</button></div>`).join('')}
    </div>
    <div class="levelFooter"><span>${icon('save')}<small id="saveScope">各关进度独立保存</small></span>
      <nav><button id="menuNew" hidden>${icon('next')}重开灰烬盆地</button><button id="menuDunesNew" hidden>${icon('next')}重开赤砂荒原</button></nav></div>
  </section>
  <div class="titleMark"><span>${icon('signal')} 星区 <b>07</b>灰烬盆地</span><i></i><b>核心在线</b></div>
  <footer><span><i></i><b id="saveHint">本地存档</b></span><span>ASHEN ORBIT <em>◆</em> 01</span></footer>
</main>`
export function fillTitle(app){
  const by=id=>document.getElementById(id)
  const saves=[app.academySave,app.rangeSave,app.campaign,app.dunesSave],p=app.progress
  const next=Math.min(p.cleared,STAGES.length-1),unlocked=p.allowed('campaign')
  by('titleScreen').classList.toggle('selecting',app.inLevels)
  by('levels').hidden=!app.inLevels
  by('courseStatus').textContent='教学进度　'+Math.min(p.cleared,2)+' / 2'
  by('gmToggle').setAttribute('aria-checked',String(app.gm))
  by('gmToggle').firstElementChild.textContent=app.gm?'开':'关'
  by('saveScope').textContent=app.gm?'同时通过前置关卡，保留原存档':'各关进度独立保存'
  by('nextStage').textContent=sectors[next][1]+'　/　'+sectors[next][2]
  by('menuDrill').disabled=!unlocked
  by('menuDrill').querySelector('small').textContent=unlocked?'四面防线　/　首领战':'完成双脊峡谷后开放'
  by('menuDrill').lastElementChild.outerHTML=icon(unlocked?'chevron':'lock')
  by('menuNew').hidden=!unlocked||!app.campaign
  by('menuDunesNew').hidden=!p.allowed('dunes')||!app.dunesSave
  if(app.inLevels)sectors.forEach(([id,no,name],i)=>{
    const el=by(id),g=saves[i],open=p.allowed(STAGES[i]),cleared=p.cleared>i
    const current=i===next
    const resume=g&&(g.lesson!=='complete'||g.guidePending)
    const hint=open?(i>=2?(g?'继续战役':i===2?'进入第一关':'进入第二关'):resume?'继续教学':cleared?'重玩教学关':'开始教学'):'需通过'+sectors[i-1][2]
    const img=el.querySelector('img')
    if(!img.hasAttribute('src'))img.src=backdrop[i]??=landscape(i)
    el.disabled=!open
    el.classList.toggle('cleared',cleared)
    el.classList.toggle('current',current)
    if(current&&!app.gm)el.dataset.key='Enter'
    else delete el.dataset.key
    el.nextElementSibling.hidden=!app.gm||cleared
    el.querySelector('.sectorStamp').innerHTML=cleared?icon('check')+' 已通过':open||app.gm?'':icon('lock')+' 未解锁'
    el.querySelector('b').innerHTML=hint+(open?icon('arrow'):'')
    el.querySelector('small').textContent=resume&&open?(g.ended?(g.phase==='victory'?'已通关':'防线失守'):'第 '+g.plan.wave+' 波'):(i>=2?'15':'03')+' 波'
    el.setAttribute('aria-label',name+' · '+hint)
  })
  by('saveHint').textContent=app.storage?(saves.some(Boolean)?'本地进度已保存':'本地自动存档'):'本地存储不可用'
  by('titleSound').innerHTML=icon(app.prefs.sound?'audio':'mute')
  by('titleSound').setAttribute('aria-pressed',String(app.prefs.sound))
}
