import {TYPES} from '../../game/data.js'
import {icon,stockIcon} from '../../icons.js'
import {landscape} from '../../landscape.js'
import {drawRelief} from '../../view/drop.js'

const action=(id,key,text)=>`<button id="${id}" data-key="${key}">${text}</button>`
const ring=`<svg class="pad" viewBox="0 0 180 38" fill="none" stroke="currentColor" aria-hidden="true">
  <ellipse cx="90" cy="18" rx="81" ry="16" stroke-dasharray="29 5 2 1" opacity=".68"/>
  <ellipse cx="90" cy="18" rx="72" ry="13" stroke-width="2" opacity=".23"/>
  <ellipse cx="90" cy="18" rx="65" ry="11"/>
</svg>`
function card(model,key,images){
  const t=TYPES[key],locked=model.locked(key)
  const info=model.required.includes(key)?'教学必备':t.resource?(t.resource==='ammo'?'物理':'法术')+' · 射程 '+t.range:
    ({beacon:'视野 '+t.range+' 格',depot:'物资扩容',charge:'清除地形',repair:'维修 '+t.range+' 格'}[key])
  return `<button type="button" class="kitCard" data-unit="${key}" aria-label="${t.name}" aria-pressed="${model.selected(key)}" aria-disabled="${locked}">
    <span class="kitCost">${stockIcon('metal')}${t.cost}</span>
    <i>${icon(locked?'lock':'check')}</i>
    <span class="rig">${ring}<img src="${images[key]}" draggable="false" alt=""></span>
    <b>${t.name}</b><small>${info}</small>
  </button>`
}
function group(model,{key,name,items,limit},images){
  return `<section class="kitGroup ${key}" aria-label="${name}">
    <h3>${icon(key==='towers'?'defense':'radar')}${name}<i></i>
      <span class="kitSlots" aria-hidden="true">${Array.from({length:limit},()=>'<i></i>').join('')}</span>
      <span><b data-count="${key}"></b> / ${limit}</span>
    </h3>
    <div>${items.map(key=>card(model,key,images)).join('')}</div>
  </section>`
}
export class Tablet {
  constructor(model,images,reduced,inMenu){
    this.model=model
    const {stage,mode,index,resume}=model
    const root=this.root=document.createElement('div')
    root.id='sortie'
    root.setAttribute('role','dialog')
    root.setAttribute('aria-modal','true')
    root.setAttribute('aria-label','战术部署')
    root.dataset.mode=mode
    if(reduced)root.className='minimal'
    root.innerHTML=`
      <div class="dropShade"></div>
      <main id="tablet">
        <header>${action('sortieBack','Esc',icon('arrow'))}
          <h2>战术部署</h2><i></i>
          <span>${resume?icon('save')+'继续存档 · 第 '+model.wave+' 波':stockIcon('metal')+'初始合金　'+model.metal}</span>
        </header>
        <div class="manifest">
          <aside>
            <div class="sectorArt" style="background-image:url('${landscape(index)}')">
              <span>${stage.no}</span><h1>${stage.name}</h1><small>${stage.code}</small>
            </div>
            <div class="specLine"><span>${icon('grid')}${model.dimensions.join(' × ')}</span>
              <span>${icon('bug')}${model.waves} 波</span></div>
            <p>${stage.brief}</p>
            <div class="mapScan"><canvas width="720" height="400" aria-hidden="true"></canvas><i></i></div>
          </aside>
          <article>
            ${model.groups.map(g=>group(model,g,images)).join('')}
            <div class="kitHint" role="status">${icon('info')}<span></span></div>
          </article>
        </div>
        <footer>
          <div class="kitDefault"><img alt="" src="${images.wall}"><span>${TYPES.wall.name}<small>默认携带 · 不占配额</small></span></div>
          <div class="kitFixed">${icon('factory')}全部生产设施已配备</div>
          ${action('startCampaign','Enter','<b>开始战役</b>'+icon('arrow'))}
        </footer>
        <svg width="0" height="0" aria-hidden="true"><defs><clipPath id="cutAway" clipPathUnits="objectBoundingBox"><path/></clipPath></defs></svg>
      </main>
      <canvas id="entryFX" aria-hidden="true"></canvas>
      <div id="entryGuide" hidden><i></i><b>${stage.name}</b><span>正在接入核心</span></div>
      <button id="skipEntry" data-key="Esc" hidden>跳过入场 ${icon('next')}</button>`
    document.body.append(root)
    root.querySelector('#sortieBack').setAttribute('aria-label',inMenu?'返回关卡选择':'取消重新开局')
    this.cards=[...root.querySelectorAll('[data-unit]')]
    this.hint=root.querySelector('.kitHint')
    this.draw()
    drawRelief(root.querySelector('.mapScan canvas'),index)
  }
  draw(){
    const {model,root}=this
    for(const {key} of model.groups){
      const size=model.kit[key].length
      root.querySelector('[data-count="'+key+'"]').textContent=size
      root.querySelectorAll('.'+key+' .kitSlots i').forEach((el,i)=>el.classList.toggle('filled',i<size))
    }
    for(const card of this.cards)card.setAttribute('aria-pressed',model.selected(card.dataset.unit))
    this.describe()
  }
  describe(){
    this.hint.classList.toggle('alert',!!this.model.message)
    this.hint.querySelector('span').textContent=this.model.hint
  }
  launch(){
    this.root.querySelector('#tablet').inert=true
    document.activeElement?.blur()
    this.root.classList.add('launching')
    this.root.querySelector('#skipEntry').hidden=false
    this.root.querySelector('#entryGuide').hidden=false
  }
}
