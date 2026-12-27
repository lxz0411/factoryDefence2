import {DEFENSE,TYPES,TARGET_WAVE,SIZE,GRID,clamp} from './game/data.js'
import {LIMITS,REQUIREMENTS,TACTICS,kitFor} from './game/deployment.js'
import {STAGES} from './game/progress.js'
import {icon,stockIcon} from './icons.js'
import {sectors} from './title.js'
import {landscape} from './landscape.js'
import {drawRelief,Descent} from './view/drop.js'

const dossiers=[
  ['NORTH PASS','守住隘口，建立第一条弹药补给线。'],
  ['TWIN RIDGE','识别虫群抗性，组织交叉火力。'],
  ['ASH BASIN','在灰烬中开采矿脉，封锁进攻路线。'],
  ['RED DUNES','沙虫会震毁沿途设施，留意维修覆盖范围。']
]
const chrome=(id,key,text)=>`<button id="${id}" data-key="${key}">${text}</button>`
const groupFor=key=>TYPES[key].group===1?'towers':'tactics'

// The briefing owns a copy of the manifest. Opening it, hovering equipment
// and cancelling never overwrite a slot or advance the previous battle.
export class Sortie{
  constructor(app,mode,slot){
    this.app=app
    this.mode=mode
    this.slot=slot
    this.kit=kitFor(mode,slot?.loadout)
    this.required=REQUIREMENTS[mode]||[]
    const index=STAGES.indexOf(mode),[id,chapter,name]=sectors[index]
    const tutorial=index<2,desert=mode==='dunes'
    const [sector,description]=dossiers[index]
    const images=app.world.thumbnails
    const card=key=>{
      const t=TYPES[key],required=this.required.includes(key)
      return `<button type="button" class="kitCard" data-unit="${key}" aria-label="${t.name}" aria-pressed="false" aria-disabled="${!!slot||required}">
        <span class="kitCost">${stockIcon('metal')}${t.cost}</span>
        <i>${icon(required||slot?'lock':'check')}</i>
        <img src="${images[key]}" draggable="false" alt="">
        <b>${t.name}</b><small>${required?'教学必备':t.resource==='ammo'?'物理 · 弹药':t.resource?'法术 · 电能':({beacon:'探明迷雾',depot:'物资扩容',charge:'清除地形',repair:'无人机抢修'}[key])}</small>
      </button>`
    }
    const group=(key,name,symbol,keys)=>`<section class="kitGroup" aria-label="${name}">
      <h3>${icon(symbol)}${name}<i></i><span><b data-count="${key}"></b> / ${LIMITS[key]}</span></h3>
      <div>${keys.map(card).join('')}</div></section>`
    const root=this.root=document.createElement('div')
    root.id='sortie'
    root.setAttribute('role','dialog')
    root.setAttribute('aria-modal','true')
    root.setAttribute('aria-label','战术部署')
    root.dataset.mode=mode
    if(app.prefs.reduced)root.className='minimal'
    const art=document.getElementById(id).querySelector('img').src||landscape(index)
    root.innerHTML=`
      <div class="dropShade"></div>
      <main id="tablet">
        <header>${chrome('sortieBack','Esc',icon('arrow'))}
          <h2>战术部署</h2><small>TACTICAL LOADOUT</small><i></i>
          <span>${icon(slot?'save':'signal')}${slot?'继续存档 · 第 '+slot.plan.wave+' 波':'指挥链路在线'}</span></header>
        <div class="manifest">
          <aside>
            <div class="sectorArt" style="background-image:url('${art}')">
              <span>${chapter}</span><h1>${name}</h1><small>${sector}</small>
            </div>
            <div class="mapScan"><canvas width="720" height="400" aria-hidden="true"></canvas><i></i></div>
            <div class="specLine"><span>${icon('grid')}${tutorial?'9 × 17':(desert?GRID:SIZE)+' × '+(desert?GRID:SIZE)}</span>
              <span>${icon('bug')}${tutorial?3:TARGET_WAVE} 波</span></div>
            <p>${description}</p>
          </aside>
          <article>
            ${group('towers','防御火力','defense',DEFENSE)}
            ${group('tactics','战术设施','radar',TACTICS)}
            <div class="kitHint" role="status">${icon('info')}<span></span></div>
          </article>
        </div>
        <footer>
          <div class="kitDefault"><img alt="" src="${images.wall}"><span>防护墙<small>默认携带 · 不占配额</small></span></div>
          <div class="kitFixed">${icon('factory')}生产设施全部随行</div>
          ${chrome('startCampaign','Enter','<b>开始战役</b>'+icon('arrow'))}
        </footer>
        <svg width="0" height="0" aria-hidden="true"><defs><clipPath id="cutAway" clipPathUnits="objectBoundingBox"><path/></clipPath></defs></svg>
      </main>
      <canvas id="entryFX" aria-hidden="true"></canvas>
      <div id="entryGuide" hidden><i></i><b>${name}</b><span>正在接入核心</span></div>
      <button id="skipEntry" data-key="Esc" hidden>跳过入场 ${icon('next')}</button>`
    document.body.append(root)
    root.querySelector('#sortieBack').setAttribute('aria-label',app.inMenu?'返回关卡选择':'取消重新开局')
    this.cards=[...root.querySelectorAll('[data-unit]')]
    this.hint=root.querySelector('.kitHint')
    this.prompt=slot?'沿用存档中的作战配置。重新开局可更换装备。':tutorial?'带锁的装备是本次训练必备项。':'点击装备切换携带状态。选满后，先取消一项即可更换。'
    this.draw()
    this.describe()
    drawRelief(root.querySelector('.mapScan canvas'),index)
    app.hud.root.inert=true
    app.canvas.inert=true
    root.addEventListener('click',e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      app.sound.click()
      if(this.launched){if(btn.id==='skipEntry')this.finish();return}
      if(btn.id==='sortieBack')this.back()
      if(btn.dataset.unit){this.toggle(btn.dataset.unit);btn.blur()}
      if(btn.id==='startCampaign')this.start()
    })
    root.addEventListener('pointerover',e=>{
      const btn=e.target.closest('[data-unit]')
      if(!this.launched&&e.pointerType!=='touch'&&btn&&!btn.contains(e.relatedTarget))this.describe(btn.dataset.unit)
    })
    root.addEventListener('focusin',e=>{if(e.target.dataset.unit)this.describe(e.target.dataset.unit)})
    root.querySelector('article').addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')this.describe()})
  }
  draw(){
    for(const key of ['towers','tactics'])this.root.querySelector('[data-count="'+key+'"]').textContent=this.kit[key].length
    for(const card of this.cards){
      const key=card.dataset.unit
      card.setAttribute('aria-pressed',this.kit[groupFor(key)].includes(key))
    }
  }
  describe(key,message){
    this.hint.classList.toggle('alert',!!message)
    this.hint.querySelector('span').textContent=message||(key?TYPES[key].name+'　'+TYPES[key].desc:this.prompt)
  }
  toggle(key){
    const group=groupFor(key),list=this.kit[group]
    if(this.slot||this.required.includes(key))return this.describe(null,this.prompt)
    if(list.includes(key))list.splice(list.indexOf(key),1)
    else if(list.length<LIMITS[group])list.push(key)
    else return this.describe(null,(group==='tactics'?'战术设施':'防御火力')+'已选满，请先取消一项。')
    this.draw()
    this.describe(key)
  }
  keyDown(e){
    if(e.repeat)return
    if(e.code==='Escape'){
      e.preventDefault()
      if(this.launched)this.finish()
      else this.back()
    }else if(!this.launched&&e.code==='Enter'&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault()
      this.root.querySelector('#startCampaign').click()
    }
  }
  release(){
    const a=this.app
    this.root.remove()
    a.hud.root.inert=false
    a.canvas.inert=false
    a.sortie=null
    a.blockTip=true
    a.acc=0
    a.last=performance.now()
    a.hud.update(true)
  }
  back(){
    this.release()
    if(this.app.modal==='new')this.app.closeDialog()
  }
  start(){
    const a=this.app
    this.launched=true
    this.root.querySelector('#tablet').inert=true
    document.activeElement?.blur()
    if(this.required.length)a.playAcademy(!this.slot,this.mode,this.kit)
    else a.playCampaign(!this.slot,this.mode,this.kit)
    a.hud.root.style.visibility='hidden'
    this.resize()
    if(a.prefs.reduced)return this.finish()
    this.root.classList.add('launching')
    this.root.querySelector('#skipEntry').hidden=false
    this.root.querySelector('#entryGuide').hidden=false
    this.drop=new Descent(this.root,a.world,a.game)
    this.elapsed=0
  }
  resize(){
    const a=this.app
    a.hud.update(true)
    a.hud.frameStart()
    this.drop?.resize()
  }
  frame(dt){
    if(!this.launched)return
    const delta=clamp(dt,0,.2)
    this.elapsed+=delta
    if(this.drop.render(this.elapsed,delta,this.app.prefs.grid))this.finish()
  }
  finish(){
    const a=this.app
    if(this.drop)this.drop.land()
    a.hud.root.style.visibility=''
    a.world.render(a.game,0,{grid:a.prefs.grid,showPaths:a.prefs.paths,uiDelta:0,selected:null,hover:null,tool:null,preview:null})
    this.release()
  }
}
