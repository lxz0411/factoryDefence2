import {icon} from './icons.js'
import {manual,drillButton} from './ui/view/manual.js'
import {dialogHeader} from './ui/view/components.js'
import {enemyCard,atlasDetail} from './foes.js'
import {LESSON_NAMES} from './game/academy.js'
import {results,byEnemy} from './ui/model/reference.js'
import {Specimen} from './ui/view/specimen.js'

function settingsScreen(m){
  const {prefs,storage,training,inMenu:menu,game}=m
  const box=(k,s)=>`<label class="settingRow">${s}<input type="checkbox" data-setting="${k}" ${prefs[k]?'checked':''}></label>`
  const slider=(k,s)=>`<label class="settingRow volume">${s}
    <input type="range" min="0" max="100" step="1" data-setting="${k}" value="${prefs[k]}" style="--gain:${prefs[k]}%">
    <output>${prefs[k]}%</output></label>`
  const practice=!menu&&!game.teaching
  return dialogHeader('系统设置','gear')+`<div class="content settingsBody">
    <div class="settingsBlock"><h3>${icon('overhead')}画面</h3>
      <label class="settingRow">画面质量<select data-setting="quality">${[['auto','自动'],['high','精细 · 辉光与阴影'],['low','流畅 · 精简光影']].map(([k,l])=>`<option value="${k}" ${prefs.quality===k?'selected':''}>${l}</option>`).join('')}</select></label>
      ${box('grid','地表网格')+box('labels','矿脉标记')+box('reduced','减少粒子与动态效果')}
    </div>
    <div class="settingsBlock"><h3>${icon('audio')}声音</h3>
      ${box('sound','游戏声音')+slider('sfx','战斗与交互音量')+slider('music','环境音乐音量')}
    </div>
    <p class="note ${storage?'':'storageError'}">${icon('save')}${storage?'进度自动保存在此浏览器，各关独立存档。':'浏览器已禁用本地存储，关闭页面会丢失进度。'}</p>
    ${practice?drillButton(training):''}
    <div class="windowCommands"><button id="fullscreen">${icon(document.fullscreenElement?'shrink':'expand')}${document.fullscreenElement?'退出全屏':'进入全屏'}</button>
    ${training||menu?'':'<button class="danger" id="newGame">'+icon('repeat')+(game.teaching?'重玩教学关':'重新开局')+'</button>'}</div>
    </div><footer class="modalActions">${menu?'':'<button id="returnTitle" class="lightButton">返回主界面</button>'}
      <button id="resume" data-key="Esc" class="primary">${menu?'关闭设置':'返回游戏'}</button></footer>`
}

// The commendation is built from the same orbit and chevron geometry as
// the field insignia. A broken ring replaces the wings on a breach.
function insignia(win){
  const ring=`<circle cx="110" cy="55" r="48" fill="none" stroke="currentColor" opacity=".38"/>
    <circle cx="110" cy="55" r="40" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="2 6" opacity=".65"/>`
  const wing=`<path d="M0 30 58 36 78 54 33 48Z M20 50 69 57 78 66 43 62Z M41 66 75 71 84 81 61 77Z"/>
    <path d="M76 18 87 18 71 37 59 34Z" opacity=".45"/>`
  return `<svg class="insignia" viewBox="0 0 220 112" fill="currentColor" aria-hidden="true">
    ${ring}${win?wing+'<g transform="translate(220 0) scale(-1 1)">'+wing+'</g>':
    '<path d="M8 55h55l12 11H20ZM212 55h-55l-12 11h55Z" opacity=".44"/>'}
    <path d="M110 10 145 28 140 69 110 96 80 69 75 28Z" fill="#102433" stroke="currentColor" stroke-width="3"/>
    ${win?'<path d="m110 24 9 18 21 4-15 14 3 21-18-10-18 10 4-21-16-14 21-4Z"/><path d="M110 24v47L96 60Z" fill="#fff7da"/>':
    '<path d="m94 28 27 18-12 10 18 24-32-24 12-11Z M94 31l-10 3 10 18-6-15Z"/>'}
  </svg>`
}
function resultScreen(g,training){
  const {win,level,title,desc,stats}=results(g,training)
  const actions=training?`<button id="practice" class="lightButton">${icon('repeat')}再来一次</button><button id="returnGame" class="primary">返回${training.menu?'主界面':'战役'}</button>`:
    `<button id="returnLevels" class="lightButton">关卡选择</button><button id="newGame" class="lightButton">重新开局</button>
      ${win?'<button id="endless" class="primary">继续无尽模式</button>':g.checkpoint?'<button id="retry" class="primary">重试本波</button>':''}`
  return `<div class="result ${win?'win':'loss'}">
    <div class="reportHead"><div class="reportStage">${icon('locator')}${training?'终局演练':level}</div>${insignia(win)}
      <h2>${title}</h2><p>${desc}</p></div>
    <div class="resultStats">${stats.map(([key,n])=>`<span><strong>${n}</strong>${key}</span>`).join('')}</div>
    <div class="modalActions">${actions}</div></div>`
}
function newScreen(lesson){
  return `<div class="newRun"><div class="reloadMark">${icon('repeat')}</div>
    <div><h3>${lesson?'重玩'+lesson+'？':'重新开始远征？'}</h3>
    <p>${lesson?'将重新开始本关，保留已解锁关卡和其他存档。':'开始战役后将覆盖本关存档，重新生成矿藏与外围地形。'}</p></div></div>
    <div class="modalActions"><button id="cancelNew" data-key="Esc" class="lightButton">取消</button>
    <button id="confirmNew" class="primary">${lesson?'重玩教学关':'重新开局'}</button></div>`
}

export class DialogView {
  constructor(element,world){
    this.root=element
    this.card=element.firstElementChild
    this.world=world
    this.specimen=new Specimen(world)
  }
  render(m){
    const {modal:name,modalPage:page,atlasEntry,game}=m,{root,card,world}=this
    const opening=root.hidden
    root.hidden=!name
    if(!name){
      this.specimen.show(null)
      card.replaceChildren()
      if(this.returnFocus?.isConnected)this.returnFocus.focus({preventScroll:true})
      this.returnFocus=null
      return
    }
    if(opening&&document.activeElement instanceof HTMLButtonElement&&document.activeElement.matches(':focus-visible'))this.returnFocus=document.activeElement
    card.className=name==='enemy'?'enemyCard':name==='result'?'report':name
    card.tabIndex=-1
    const screens={
      manual:()=>manual(page,world.thumbnails,m.training,m.inMenu?m.saves.campaign:game,m.progress.allowed('campaign'),atlasEntry),
      settings:()=>settingsScreen(m),
      enemy:()=>enemyCard(page,this),
      result:()=>resultScreen(game,m.training),
      new:()=>newScreen(LESSON_NAMES[game.mode])
    }
    card.innerHTML=screens[name]()
    card.setAttribute('aria-label',card.querySelector('.panelHead strong,h2,h3')?.textContent||'')
    card.scrollTop=0
    card.focus({preventScroll:true})
    this.specimen.show(card.querySelector('[data-specimen]'))
  }
  focusEnemy(type){
    if(!byEnemy[type])return
    const focus=this.card.querySelector('.atlasFocus')
    if(!focus)return
    for(const button of this.card.querySelectorAll('[data-atlas]')){
      button.setAttribute('aria-pressed',String(button.dataset.atlas===type))
    }
    focus.innerHTML=atlasDetail(type,this.world.thumbnails)
    this.specimen.show(focus.querySelector('[data-specimen]'))
  }
  volume(input){
    input.style.setProperty('--gain',input.value+'%')
    input.nextElementSibling.value=input.value+'%'
  }
}
