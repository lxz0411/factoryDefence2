import {BUGS,RESIST_VALUES,reduction} from './game/data.js'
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
    const percent=Number((100*reduction(value)).toFixed(1))
    const title=name+' '+rank+' 级，抗性 '+value+'，减伤 '+percent+'%'
    return `<span class="resistance ${kind}" data-rank="${rank}" title="${title}" aria-label="${title}">
      ${detail?`<strong>${name}</strong>`:''}
      <span class="guardGroup">${rank?shield.repeat(rank):'<i>无</i>'}</span>
      ${detail?`<span>${rank} 级</span><b><em>抗性值</em>${value}</b><small>减伤 ${percent}%</small>`:''}
    </span>`
  }).join('')
}
export function contactBadge(type,thumbs){
  const name=BUGS[type].name
  return `<button class="contact" data-enemy="${type}" aria-label="发现${name}，查看属性" data-hint="新敌人 · ${name}　查看属性">
    <img alt="" src="${thumbs[type]}"><i aria-hidden="true">!</i></button>`
}
export function enemyCard(type,app){
  const b=BUGS[type],g=app.game
  const sample=g.enemies.find(e=>e.type===type&&g.visible(e))
  const waveHP=g.plan.mix[type]?Math.round(b.hp*g.plan.hpFactor):null
  const max=sample?.max??waveHP??g.sightings[type]??app.progress.contacts[type]?.hp??b.hp
  return `<header class="panelHead">${icon('bug')}<strong>敌人情报</strong><small>${type==='boss'?'首领单位':type==='queen'?'精英单位':'虫群单位'}</small>
      <button id="dismissEnemy" class="symbol" data-key="Esc" aria-label="关闭">${icon('close')}</button></header>
    <section class="dossier">
      <div class="specimen"><i></i><img src="${app.world.thumbnails[type]}" alt="${b.name}"></div>
      <div class="enemyName"><h2>${b.name}</h2><span>${sample?'生命':'生命上限'} <b>${sample?Math.ceil(sample.hp)+' / ':''}${max}</b></span></div>
      <p>${b.desc}</p>
      <div class="resistTable">${armorLine(b,true)}</div>
      <div class="enemyFacts">${icon('next')} 移速 ${Number(b.speed.toFixed(2))} 格/秒 <span>${icon('target')} 突破伤害 ${b.hit}</span></div>
    </section>`
}
export function atlas(thumbs){
  return `<div class="defenseKey"><span class="physical">${shield}</span> 银盾抵挡物理伤害
      <span class="magic">${shield}</span> 蓝盾抵挡法术伤害</div>`+
    Object.entries(BUGS).map(([key,b])=>`<div class="guideItem atlasEntry"><img alt="${b.name}" src="${thumbs[key]}">
      <div><h3>${b.name}　<small>基础生命 ${b.hp}　·　突破伤害 ${b.hit}</small></h3>
      <p>${b.desc}</p><div class="atlasRanks">${armorLine(b,true)}</div></div></div>`).join('')
}
