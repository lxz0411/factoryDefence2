import {byEnemy,enemyRoster} from './ui/model/reference.js'
import {BUGS,RESIST_VALUES} from './game/data.js'
import {icon} from './icons.js'

const kinds=[['physical','物抗'],['magic','法抗']]
const shield=`<svg class="guard" viewBox="0 0 20 24" fill="none" aria-hidden="true">
  <path d="M10 1 19 4v8q0 5-9 11Q1 17 1 12V4Z" fill="currentColor" stroke="#030f24" stroke-width="1.35"/>
  <path d="M10 2 18 5v7q0 4-8 10Z" fill="#001a42" opacity=".38"/>
  <path d="m4 6 6-2 6 2-6 1.5-4 6Z" fill="#fff" opacity=".66"/>
  <path d="M10 3 17 5v7q-.7 3.7-7 8Q3.7 15.7 3 12V5Z" stroke="#fff" opacity=".5"/>
</svg>`
export function armorLine(b,detail=false){
  return kinds.map(([kind,name])=>{
    const value=b[kind],rank=RESIST_VALUES.indexOf(value)
    const title=name+' '+rank+' 级'
    return `<span class="resistance ${kind}" data-rank="${rank}" title="${title}" aria-label="${title}">
      ${detail?`<strong>${name}</strong>`:''}
      <span class="guardGroup">${rank?shield.repeat(rank):'<i>无</i>'}</span>
      ${detail?`<span>${rank} 级</span>`:''}
    </span>`
  }).join('')
}
export function contactBadge(type,thumbs){
  const name=BUGS[type].name
  return `<button class="contact" data-enemy="${type}" aria-label="发现${name}，查看属性" data-hint="新敌人 · ${name}　查看属性">
    <img alt="" src="${thumbs[type]}"><i aria-hidden="true">!</i></button>`
}

function specimen(entry,images){
  const {enemy:b,type,rank,number}=entry
  return `<div class="specimen" data-specimen="${type}">
    <div class="scanCircle" aria-hidden="true"><i></i></div>
    <img src="${images[type]}" alt="${b.name}">
    <b>${icon('bug')}${rank}</b><small>${number} / ${String(enemyRoster.length).padStart(2,'0')}</small>
    <span>${icon('repeat')} 拖动旋转</span>
  </div>`
}
function record(entry,images,reference){
  const {enemy:b}=entry
  return specimen(entry,images)+`<div class="specimenInfo">
    <div class="enemyName"><h2>${b.name}</h2>${reference?`<small>基础生命 <b>${b.hp}</b></small>`:''}</div>
    <p>${b.desc}</p>
    <div class="resistTable">${armorLine(b,true)}</div>
    <div class="enemyFacts"><span>${icon('next')} 移速 <b>${Number(b.speed.toFixed(2))}</b> 格/秒</span>
      <span>${icon('target')} 突破伤害 <b>${b.hit}</b></span></div>
  </div>`
}
export function enemyCard(type,view){
  const entry=byEnemy[type]
  return `<header class="panelHead">${icon('bug')}<strong>敌人情报</strong><small>${entry.rank}单位</small>
    <button id="dismissEnemy" class="symbol" data-key="Esc" aria-label="关闭">${icon('close')}</button></header>
    <section class="dossier">${record(entry,view.world.thumbnails,false)}</section>`
}
export function atlasDetail(type,thumbs){return record(byEnemy[type],thumbs,true)}
export function atlas(thumbs,current=enemyRoster[0].type){
  return `<div class="atlas">
    <div class="roster" aria-label="选择敌人">
      ${enemyRoster.map(({type,rank,enemy:b,number})=>`<button class="guideItem atlasEntry" data-atlas="${type}" aria-pressed="${type===current}" aria-label="${rank} · ${b.name}">
        <small>${number}</small><img alt="${b.name}" src="${thumbs[type]}"><b>${b.name}</b>
        <span class="atlasRanks">${armorLine(b)}</span>${icon('chevron')}
      </button>`).join('')}
    </div>
    <section class="atlasFocus" aria-live="polite">${atlasDetail(current,thumbs)}</section>
    <div class="defenseKey"><span class="physical">${shield}</span> 银盾抵挡物理伤害
      <span class="magic">${shield}</span> 蓝盾抵挡法术伤害</div></div>`
}
