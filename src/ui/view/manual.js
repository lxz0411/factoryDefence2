import {catalog} from '../../config/catalog.js'
import {TYPES} from '../../game/data.js'
import {icon,stockIcon} from '../../icons.js'
import {atlas} from '../../foes.js'
import {dialogHeader} from './components.js'
import {manualTowers,supplyLines,quickStart,toolBindings,shortcutGroups,drill} from '../model/reference.js'

const copy=catalog.manual
export const drillButton=active=>active?
  `<button id="returnGame" class="lightButton drillBtn">${icon('arrow')} 结束演练，返回${active.menu?'主界面':'战役'}</button>`:
  `<button id="practice" class="lightButton drillBtn">${icon('defense')} 终局演练
     <small>第 ${drill.wave} 波 · ${drill.count} 只敌人 · 保留战役存档</small>${icon('chevron')}</button>`

function stepGuide(images){
  const sketch=(...keys)=>keys.map(k=>`<img src="${images[k]}" alt="">`).join(icon('chevron'))
  const diagrams=[sketch('core'),sketch('mine','foundry','core'),sketch('ammo','gun'),sketch('beacon')]
  return `<div class="quickStart">${quickStart.map(({title,body},i)=>`
    <section><em>0${i+1}</em><div><h3>${title}</h3><p>${body}</p></div>
    <div class="sketch">${diagrams[i]}</div></section>`).join('')}</div>`
}
function article(image,title,text,stat=''){
  return `<div class="guideItem">${image}<div><h3>${title}${stat?`<small>${stat}</small>`:''}</h3><p>${text}</p></div></div>`
}
function chapter(images,topics){
  return topics.map(([id,art,value])=>{
    const item=copy[id]
    const img=images[art]?`<img src="${images[art]}" alt="">`:icon(art)
    return article(img,item.title,item.body,value)
  }).join('')
}
const price=type=>stockIcon('metal')+TYPES[type].cost
function logistics(images){
  return `<div class="oreAtlas">${supplyLines.map(({ore,color,name,output,factory,recipe})=>
    `<div style="--ore:${color}"><img alt="${name}" src="${images[ore]}"><div><b>${name}</b>
      <small>${factory.name} · ${recipe.cycle} 秒</small>
      <span>${stockIcon(ore)}${recipe.required}${icon('arrow')}${stockIcon(recipe.output)}${recipe.amount} ${output.name}</span></div></div>`).join('')}</div>`+
    chapter(images,[['ore','mine'],['pipeline','pipe',catalog.rules.pipePrice+' 合金 / 段'],['stock','factory'],
      ['depot','depot',price('depot')],['headquarters','core'],['refit','upgrade'],['signals','info']])
}
function defense(images,game){
  const list=manualTowers(game).map(({key,tower,available,physical})=>{
    const title=article(`<img src="${images[key]}" alt="">`,tower.name,tower.desc,
      (physical?'物理伤害':'法术伤害')+'　·　射程 '+tower.range+' 格　'+stockIcon(tower.resource)+tower.consume)
    if(!available.length)return title
    return title+`<details class="upgradeGuide"><summary>${tower.name} · 已解锁特化</summary>
       ${available.map(({level,options})=>`<h4>Lv. ${level}</h4>
        ${options.map(skill=>article(`<img src="${images[skill.id]}" alt="">`,skill.name,skill.desc)).join('')}`).join('')}</details>`
  }).join('')
  return chapter(images,[['upgrade','upgrade']])+list+chapter(images,[['wall','wall',price('wall')],['scout','beacon',price('beacon')],
    ['charge','charge',price('charge')],['service','repair',price('repair')],['restore','core'],['strike','bolt']])
}
function shortcuts(){
  const list=(title,rows)=>`<section><h3>${title}</h3>${rows.map(({name,label})=>`<div><span>${name}</span><kbd>${label}</kbd></div>`).join('')}</section>`
  const pointer=[
    ['移动镜头','W A S D / 左键拖动'],['旋转镜头','Q E / 中键拖动'],['缩放视角','滚轮 / 双指'],
    ['快速定位','点击雷达'],['查看地块','左键'],['取消选择','右键 / Esc'],
    ['连续建造','按住 Shift'],['布墙或铺管时转向','Alt + 左键拖动'],['布墙或铺管时移动','Shift + 左键拖动']
  ].map(([name,label])=>({name,label}))
  return `<div class="shortcuts">${list('地图操作',pointer)}${list('选择设施',toolBindings)}
    ${shortcutGroups.map(({group,items})=>list(group,items)).join('')}</div>
    <p class="note">${icon('info')}轻触建筑查看详情，双指拖动地图或缩放。点击底部建造提示可取消当前工具。</p>`
}
const tabs=[['map','快速上手'],['factory','工厂物流'],['defense','防御部署'],['bug','敌人图鉴'],['mouse','操作']]
export function manual(tab,images,training,game,unlocked=false,current){
  const pages=[
    ()=>stepGuide(images)+(unlocked&&!game?.teaching?drillButton(training):''),
    ()=>logistics(images),()=>defense(images,game),()=>atlas(images,current),shortcuts
  ]
  return dialogHeader('指挥手册','help')+`<nav class="tabs" aria-label="手册目录">${tabs.map(([glyph,n],i)=>
    `<button class="${tab===i?'on':''}" data-manual="${i}" aria-pressed="${tab===i}">${icon(glyph)}${n}</button>`).join('')}</nav>
    <div class="guide" data-page="${tab}">${pages[tab]()}</div>`
}
