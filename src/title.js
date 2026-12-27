import {keys} from './ui/model/controls.js'
import {brand,icon} from './icons.js'
import {wordmark} from './wordmark.js'
import {landscape} from './landscape.js'
import {STAGES} from './game/progress.js'

import {menuState,sectors} from './ui/model/menu.js'
export const titleScreen=`
<main id="titleScreen" hidden aria-label="主界面">
  <div class="titleNav">
    <div class="titleStation">${brand('menu')}</div>
    <nav aria-label="系统">
      <button id="titleSound" data-key="${keys.sound}" aria-label="切换音效">${icon('audio')}</button>
      <button id="titleHelp" data-key="${keys.help}" aria-label="指挥手册">${icon('help')}<span>指挥手册</span></button>
      <button id="titleSettings" data-key="Esc" aria-label="系统设置">${icon('gear')}<span>系统设置</span></button>
    </nav>
  </div>
  <div class="titleContent">
    <div class="titleLogo">
      <h1><span class="srOnly">烬星防线</span>${wordmark}</h1>
      <div class="logLine"><i></i>ASHEN ORBIT<i></i></div>
    </div>
    <nav class="operations" aria-label="开始游戏">
      <button id="menuLevels" data-key="Enter"><i></i><b>关卡选择</b><small id="nextStage"></small>${icon('arrow')}</button>
      <button id="menuAtlas"><i></i><b>虫群图鉴</b>${icon('arrow')}</button>
      <button id="menuDrill"><i></i><b>终局演练</b><small></small>${icon('lock')}</button>
    </nav>
  </div>
  <section id="levels" aria-label="关卡选择" hidden>
    <div class="levelHeader">
      <button id="levelsBack" data-key="Esc" aria-label="返回主界面">${icon('arrow')}</button>
      <h2>关卡选择</h2><i></i><div id="courseMarks" aria-hidden="true">${sectors.map(()=>'<i></i>').join('')}</div>
      <span id="courseStatus"></span>
      <button id="gmToggle" role="switch" aria-checked="false" aria-label="GM 跳关">GM <b>关</b></button>
    </div>
    <div class="levelGrid">
      ${sectors.map(([id,no,name,sub],i)=>`<div class="levelSlot"><button id="${id}" class="levelCard">
        <img alt="" draggable="false">
        <span class="sectorLabel"><em>${no.slice(0,2)}</em>${no.slice(-2)}</span>
        <span class="sectorTitle"><strong>${name}</strong><span>${sub}</span></span>
        <span class="sectorFooter"><small></small><b></b></span>
        <span class="sectorStamp"></span><i class="liveMark"></i>
      </button><button class="gmPass" data-pass="${STAGES[i]}" aria-label="将${name}设为已通过" hidden>设为已通过</button></div>`).join('')}
    </div>
    <div class="levelFooter"><span>${icon('save')}<small id="saveScope">各关进度独立保存</small></span>
      <nav><button id="menuNew" hidden>${icon('next')}重开${sectors[2][2]}</button><button id="menuDunesNew" hidden>${icon('next')}重开${sectors[3][2]}</button></nav></div>
  </section>
  <footer><span>${icon('save')}<b id="saveHint">本地存档</b></span></footer>
</main>`
export function fillTitle(model){
  const by=id=>document.getElementById(id),m=menuState(model)
  by('titleScreen').classList.toggle('selecting',m.levels)
  by('levels').hidden=!m.levels
  by('courseStatus').textContent='已完成　'+m.cleared+' / '+STAGES.length
  Array.from(by('courseMarks').children).forEach((el,i)=>el.classList.toggle('done',i<m.cleared))
  by('gmToggle').setAttribute('aria-checked',String(m.gm))
  by('gmToggle').firstElementChild.textContent=m.gm?'开':'关'
  by('saveScope').textContent=m.gm?'同时通过前置关卡，保留原存档':'各关进度独立保存'
  by('nextStage').textContent=m.next
  by('menuDrill').disabled=!m.unlocked
  by('menuDrill').querySelector('small').textContent=m.unlocked?'首领战':'通过'+sectors[1][2]+'开放'
  by('menuDrill').lastElementChild.outerHTML=icon(m.unlocked?'arrow':'lock')
  by('menuNew').hidden=!m.restart
  by('menuDunesNew').hidden=!m.restartDunes
  for(const {id,index,name,open,cleared,current,action,summary} of m.stages){
    const el=by(id),img=el.querySelector('img')
    if(!img.hasAttribute('src'))img.src=landscape(index)
    el.disabled=!open
    el.classList.toggle('cleared',cleared)
    el.classList.toggle('current',current)
    if(current&&!m.gm)el.dataset.key='Enter'
    else delete el.dataset.key
    el.nextElementSibling.hidden=!m.gm||cleared
    el.querySelector('.sectorStamp').innerHTML=cleared?icon('check')+' 已通过':open||m.gm?'':icon('lock')+' 未解锁'
    el.querySelector('b').innerHTML=action+(open?icon('arrow'):'')
    el.querySelector('small').textContent=summary
    el.setAttribute('aria-label',name+' · '+action)
  }
  by('saveHint').textContent=m.saved
  by('titleSound').innerHTML=icon(m.sound?'audio':'mute')
  by('titleSound').setAttribute('aria-pressed',String(m.sound))
}
