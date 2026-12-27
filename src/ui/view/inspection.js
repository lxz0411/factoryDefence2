import {keys} from '../model/controls.js'
import {catalog} from '../../config/catalog.js'
import {TYPES,STOCK,MAX_HP,PRIORITIES,REPAIR,X,Z} from '../../game/data.js'
import {SKILLS,TIERS,choicesFor} from '../../game/skills.js'
import {icon,stockIcon} from '../../icons.js'
import {armorLine} from '../../foes.js'
import {unitReadout,coreReadout,supplyReport,enemyManifest,inspectionTarget,storageRows} from '../model/inspection.js'
import {panelHeader,stat} from './components.js'

export const row=(key,value)=>`<div class="dataRow"><span>${key}</span><b>${value}</b></div>`
export const metal=n=>`<span class="price">${stockIcon('metal')}${n}</span>`
export const posStr=i=>`X ${X(i)}　Z ${Z(i)}`
export function inventory(g) {
  const balance=({id,short,advice,output,used,ratio})=>`<div class="flowRow ${short?'shortfall':''}" style="--fill:${ratio}">
    <span>${stockIcon(id)}${STOCK[id].name}<b>${output.toFixed(1)} <small>/ ${used.toFixed(1)}</small></b></span>
    <i><em></em></i><small>${advice}</small></div>`
  return panelHeader('物流总览','factory')+ `<div class="body">
    <div class="logistics tableHead"><span>物资</span><span>库存 / 容量</span><span>在途</span></div>
    ${storageRows(g).map(({key,item,fill,amount,cap,transit})=>`<div class="logistics" style="--stock:${item.color};--fill:${fill}"><span>${stockIcon(key)}${item.name}</span><b>${amount} <small>/ ${cap}</small></b><em>${transit}</em></div>`).join('')}
    <button id="openCore" class="lightButton">${stockIcon('matrix')}矩阵核心 × ${g.matrices}　核心 Lv.${g.coreLevel} ${icon('chevron')}</button>
    <div class="flowHeading">持续产量 / 满负荷消耗 <small>每秒</small></div>
    <div class="flowChart">${supplyReport(g).map(balance).join('')}</div>
    <p>消耗按炮塔持续交火估算，不含${catalog.weapons.pulse.name}。</p>
    <button id="connect" data-key="${keys.pipeLayer}" class="lightButton">${icon('pipe')} 管理地下管线　${g.pipes.size} 段</button>
    <button data-manual="1" class="lightButton">查看生产配方 ${icon('chevron')}</button></div>`
}

export function waveInfo(g,images){
  const rows=enemyManifest(g)
  return panelHeader('入侵情报','bug','第 '+g.plan.wave+' 波')+`<div class="body">
    ${rows.map(({type,count,enemy,hp})=>`<button class="waveUnit" data-enemy="${type}">
      <img alt="" src="${images[type]}"><span><b>${enemy.name}　× ${count}</b><small>生命 ${hp}</small></span>
      <span class="waveGuards">${enemy.physical||enemy.magic?armorLine(enemy):'<small>无抗性</small>'}</span>${icon('chevron')}</button>`).join('')}
    <div class="approaches">${g.plan.sources.map(n=>`<span class="${g.seen[n.i]?'located':''}">${icon('compass')}${n.dir}部虫巢 <em>${g.seen[n.i]?'已定位':'未探明'}</em></span>`).join('')}</div>
    <p>防御塔只会攻击视野内的敌人。沿雾边架设视野塔，可提前发现虫群。</p>
    <button data-manual="3" class="lightButton">查看虫群图鉴 ${icon('chevron')}</button></div>`
}

function specialization(b,thumbs){
  const options=choicesFor(b)
  const tier=b.skills.length
  const slots=TIERS.map((lv,j)=>{
    const item=SKILLS[b.skills[j]]
    if(item)return `<button class="equipped" data-info="${b.skills[j]}" style="--mark:${item.color}" data-hint="${item.desc}">${item.name}</button>`
    return `<span class="${j===tier?'current':''}" style="--mark:#70eaff">Lv.${lv} 特化</span>`
  }).join('')
  return `<div class="skillSlots">${slots}</div>`+(options.length?`<div class="pickLabel"><b>Lv.${TIERS[tier]} 选择特化</b><small>二选一 · 永久</small></div>
    <div id="skillOptions">${options.map(id=>{
      const skill=SKILLS[id]
      return `<button data-skill="${id}" style="--mod:${skill.color}" aria-label="${skill.name}">
        <img src="${thumbs[[...b.skills,id].join('-')]}" alt=""><span><b>${skill.name}</b><small>${skill.desc}</small></span>${icon('chevron')}</button>`
    }).join('')}</div>`:'')
}
function statusLine(m,note){
  const {work,crossing,tone,status}=m
  if(crossing)note=(work?'开战后还需施工 ':'现在升级将跨波 ')+crossing+' 秒'
  return `<div class="status ${tone}">${status}<small class="${crossing?'overlapWarning':''}">${note}</small></div>`
}
function controlsFor(m){
  const {b,t,work,training,canToggle,cost,maxed,duration}=m
  const choices=!!m.choices.length
  const hint=t.resource?'施工期间停止射击，可跨波次继续' : '施工期间暂停生产，保留加工进度和库存'
  let upgrade=''
  if(b.hp<=0)upgrade='<div class="master">'+(m.hasRepair?'在附近部署维修站可恢复运作':'可拆除残骸并重新建造')+'</div>'
  else if(work)upgrade=`<div id="upgradeProgress" role="timer"><b>施工中　Lv.${b.level} → ${b.level+1}</b><span>${(Math.ceil(work.remaining*10)/10).toFixed(1)} 秒</span>
    <div class="progress"><i style="width:${100*(1-work.remaining/work.duration)}%"></i></div></div>`
  else if(m.canUpgrade)upgrade=`<button class="lightButton ${!m.affordable?'unaffordable':''}" id="upgrade" data-hint="${hint}" data-key="${keys.upgrade}">${icon('upgrade')} 升至 Lv.${b.level+1}<span>停机 ${duration} 秒</span>${metal(cost)}</button>`
  else if(maxed&&!choices&&t.resource)upgrade=`<div class="master">${icon('check')} 已满级 · ${TIERS.length} 项特化已激活</div>`
  else if(maxed&&t.group===0&&!training)upgrade='<div class="master">升级核心可提高设施等级上限</div>'
  if(training)return upgrade
  return upgrade+`<div class="bActions">
    ${canToggle?`<button id="switchB" ${work?'disabled':''}>${icon(b.off?'play':'pause')}${b.off?'启用':'停机'}</button>`:''}
    <button id="recycle" data-key="${keys.recycle}" ${m.canDismantle?'':'disabled'}>${icon('sell')}拆除最多 +${m.refund}</button>
  </div>`
}

function healthLine({b,health}){
  const next=health.next?' <em>→ '+health.next+'</em>':''
  const ratio=health.ratio
  return `<div class="hullReadout ${ratio<.35?'critical':''}">${row('生命值',b.hp+' / '+b.maxHp+next)}<i style="--hp:${ratio}"></i></div>`
}

function gunControl(m,thumbs){
  const {b,t,maxed,preview,fire}=m
  const {attack,burst,nextXP,range,interval,nextAttack}=fire
  const damage=stat(attack)+(preview?' <em>→ '+stat(nextAttack)+'</em>':'')
  const caption=statusLine(m,'击杀 '+b.kills+'　·　开火 '+b.done)
  const experience=maxed?'':`<div class="killProgress"><span>击杀升级</span>
    <i><em style="width:${100*b.xp/nextXP}%"></em></i><b>${b.xp} / ${nextXP}</b></div>`
  const stats=`<div class="gunStats">${row((t.resource==='ammo'?'物理伤害':'法术伤害')+(burst>1?' × '+burst:''),damage)}
    ${row('射程 / 格',Number(range.toFixed(2)))}
    ${row('每轮间隔 / 秒',interval.toFixed(2))}
    ${row('每次消耗',stockIcon(t.resource)+t.consume+' '+STOCK[t.resource].name)}</div>`
  const priority=`<div class="priorities" aria-label="目标优先级">${Object.entries(PRIORITIES).map(([k,[label,hint]])=>
    `<button data-priority="${k}" data-hint="${hint}" aria-pressed="${(b.priority||'auto')===k}">${label}</button>`).join('')}</div>`
  return {head:panelHeader(t.name,'defense','LV. '+b.level+' / '+t.maxLevel,thumbs[b.skills?.join('-')]||thumbs[b.type]),
    body:caption+(!m.choices.length?healthLine(m):'')+(b.hp>0?experience+specialization(b,thumbs):'')+stats+(b.hp>0?priority:''),controls:controlsFor(m)}
}

export function buildingDetail(g,b,thumbs={}) {
  const m=unitReadout(g,b),{t,limit,preview,factory,depot}=m
  if(t.resource)return gunControl(m,thumbs)
  const next=value=>preview?' <em>→ '+value+'</em>':''
  let stats=healthLine(m)
  if(t.group===0){
    stats+=`<div class="recipeLine">
      ${t.input?stockIcon(t.input)+factory.required+' '+STOCK[t.input].name+' '+icon('arrow'):'单次产出'}
      ${stockIcon(b.output)}<b>${b.amount} ${STOCK[b.output].name}</b></div>`
    if(t.input){
      stats+=row('厂内'+STOCK[t.input].name,b.buffer+' / '+factory.buffer+'　·　在途 '+b.incoming)
      stats+=row('核心'+STOCK[b.output].name,Math.floor(g.stock[b.output])+' / '+g.cap[b.output]+'　·　在途 '+g.transit[b.output])
      if(m.cargoNeeded){
        const need=m.cargoNeeded
        stats+=`<div class="spaceHint">下一批还需腾出 ${need} 格仓位</div>`
      }
    }
    stats+=row('等级效率',factory.efficiency+' 倍'+next(factory.nextEfficiency+' 倍'))
    stats+=row('生产周期',b.cycle.toFixed(2)+' 秒')+row('每分钟产量',factory.perMinute)
    stats+=row('运输终点',factory.destination+' · '+factory.route)
    if(t.input)stats+=row('短线加速',b.boost?'已激活 +'+catalog.rules.boostPercent+'%':'原料管线需 ≤ '+catalog.rules.shortLength+' 段')
    stats+=`<div class="progress"><i style="width:${Math.floor(b.progress*100)}%"></i></div>`
  }else if(b.type==='beacon'){
    stats+=row('视野半径',m.range+' 格')+row('已发现虫巢',g.known.size+' / '+g.nests.length)
  }else if(b.type==='repair'){
    stats+=row('维修半径',m.range+' 格')+row('无人机出勤',(b.drones?.length||0)+' / 3')+row('单机维修',catalog.rules.droneHeal+' 生命 / 秒')
    if(b.wall)stats+=row('下层防护墙',b.wall.hp+' / '+b.wall.maxHp)+'<p>拆除维修站后保留下层防护墙。</p>'
  }else if(b.type==='depot'&&b.hp>0){
    stats+=`<div class="cargoTitle">${b.cargo?'当前储存 · '+STOCK[b.cargo].name:'选择扩容物资'}</div>
      <div class="cargoOptions">${depot.options.map(({key,space})=>`<button data-cargo="${key}" aria-pressed="${key===b.cargo}" style="--cargo:${STOCK[key].color}">
        ${stockIcon(key)}<span>${STOCK[key].name}<b>+${space}</b></span></button>`).join('')}</div>`
    if(b.cargo){
      stats+=row('本仓扩容',depot.space)
      stats+=row(STOCK[b.cargo].name+'库存',Math.floor(g.stock[b.cargo])+' / '+g.cap[b.cargo])
    }
    stats+='<p>矿石仓位分给对应工厂。更换物资或拆除会丢弃超出容量的库存和在途货物。</p>'
  }
  const desc=m.description
  const label=t.group===2?'战术设施':'LV. '+b.level+' / '+limit
  return {head:panelHeader(t.name,['factory','defense','radar'][t.group],label,thumbs[b.type]),
    body:statusLine(m,posStr(b.i))+stats+(desc?`<p>${desc}</p>`:''),controls:controlsFor(m)}
}

export function coreDetails(g,thumbs={}){
  const {level,cost,ready,hp,coverage,bonuses,tactical,factories}=coreReadout(g)
  const gains=({name,current,next})=>`<div class="coreGain"><span>${name}</span>
    <b>+${current}%</b>${icon('chevron')}<em>+${next}%</em></div>`
  const head=panelHeader('核心基地','shield','LV. '+level)
  const body=`<div class="coreSummary">
    ${thumbs.core?`<img src="${thumbs.core}" alt="">`:''}
    <div>${row('结构耐久',g.hp+' / '+MAX_HP)}<div class="hpRail"><i style="width:${hp}%"></i></div>
    <span>歼敌 ${g.kills}　最高连击 ${g.bestStreak}</span></div></div>
    <div class="coreGain gainsHead"><span>基地加成</span><b>Lv.${level}</b><i></i><em>Lv.${level+1}</em></div>
    ${bonuses.map(gains).join('')}
    ${row('战术设施生命上限',tactical.current+(tactical.current<tactical.next?' <em>→ '+tactical.next+'</em>':''))}
    ${row('生产设施等级上限','Lv.'+factories.current+' <em>→ Lv.'+factories.next+'</em>')}
    <div class="coreLoot">${stockIcon('matrix')}<div><b>矩阵核心 × ${g.matrices}</b><small>探索迷雾，回收遗落补给箱</small></div></div>
    <div class="coreSurvey">已建设施 ${g.buildings.size} <span>视野覆盖 ${coverage}%</span></div>`
  const controls=`${g.teaching?'':`<button id="upgrade" class="lightButton coreUpgrade ${ready?'ready':''}" aria-label="核心升至 ${level+1} 级，消耗 ${cost} 合金和 1 枚矩阵核心" data-key="${keys.upgrade}" data-hint="${!g.matrices?'在遗落补给箱中寻找矩阵核心':ready?'升级核心基地':'需要更多合金'}">
    ${icon('upgrade')} 升至 Lv.${level+1}<span class="price ${g.stock.metal<cost?'missing':''}">${stockIcon('metal')}${cost}</span>
    <span class="price ${g.matrices?'':'missing'}" aria-label="1 枚矩阵核心">${stockIcon('matrix')}1</span></button>`}
    ${g.hp<MAX_HP||g.repairCD>0?`<button class="lightButton" id="repair" ${g.repairCD>0?'disabled':''} data-hint="冷却 ${REPAIR.cooldown} 秒，每次修复后费用增加 ${REPAIR.increment} 合金">
      ${icon('repair')} ${g.repairCD>0?'维修冷却 '+Math.ceil(g.repairCD)+' 秒':'修复 '+REPAIR.amount+' 耐久'} ${metal(g.repairCost)}
      ${g.repairCD>0?`<i style="width:${100*(1-g.repairCD/REPAIR.cooldown)}%"></i>`:''}</button>`:''}`
  return {head,body,controls:controls.trim()}
}

function tileDetail(t){
  const {ore,i,ground,nest,clearable}=t
  if(ore)return panelHeader(ore.name,'factory')+`<div class="body">
    <div class="depositArt" style="--ore:${ore.color}">${stockIcon(ore.product)}<b>${ore.amount} ${ore.name} / ${ore.cycle} 秒</b></div>
    ${row('矿脉坐标',posStr(i))}<p>${ore.use}。矿藏可持续开采。</p>
    <button class="lightButton" id="placeMine">${icon('plus')} 建造采矿机 ${metal(TYPES.mine.cost)}</button></div>`
  return panelHeader(ground.name,nest?'bug':'info')+`<div class="body">
    ${row('地块坐标',posStr(i))}<p>${ground.desc}</p>
    ${nest?row('激活波次','第 '+nest.start+' 波')+row('进攻距离',t.steps+' 格'):''}
    ${clearable?`<button id="placeCharge" class="lightButton">${icon('target')} 爆破清理 ${metal(TYPES.charge.cost)}</button>`:''}</div>`
}

export class Inspector {
  constructor(el,images){
    this.element=el
    this.images=images
  }
  render(model){
    const {element:el,images}=this
    const g=model.game,target=inspectionTarget(model)
    el.hidden=!target
    if(!target){
      if(this.panelKey){el.replaceChildren();this.lastPanel=null}
      this.panelKey=null
      return
    }
    const {kind,tower,choosing,machine,b}=target
    const key=kind+':'+model.selected+':'+!!choosing
    // Mobile browsers may leave :active stuck on an emptied panel after a
    // tap. Defer live updates only during a real gesture on this same panel.
    if(this.panelKey===key&&model.panelTouches.size)return
    el.classList.toggle('machine',!!machine)
    el.classList.toggle('tower',!!tower)
    el.classList.toggle('choosing',!!choosing)
    el.classList.toggle('corePanel',kind==='core')
    if(this.panelKey!==key){
      el.dataset.kind=kind
      el.style.setProperty('--part',TYPES[kind]?.color||'var(--cyan)')
    }
    const parts=b?buildingDetail(g,b,images):kind==='core'?coreDetails(g,images):null
    const s=machine?null:kind==='inventory'?inventory(g):kind==='wave'?waveInfo(g,images):tileDetail(target)
    if(parts){
      const prev=key===this.panelKey?this.lastPanel:null
      if(!prev||parts.head!==prev.head){
        el.innerHTML=parts.head+`<div class="body${tower?' towerBody':''}"></div><footer class="machineActions"></footer>`
      }
      const body=el.querySelector('.body'),bar=el.querySelector('footer')
      // Keep both the scroll container and the buttons alive during production.
      if(!prev||parts.body!==prev.body||!body.childElementCount){
        const y=prev?body.scrollTop:0
        body.innerHTML=parts.body
        body.scrollTop=y
      }
      if(!prev||parts.controls!==prev.controls||!bar.childElementCount)bar.innerHTML=parts.controls
      this.lastPanel=parts
    }else if(key!==this.panelKey||s!==this.lastPanel){
      const y=key===this.panelKey?el.scrollTop:0
      el.innerHTML=s
      el.scrollTop=y
      this.lastPanel=s
    }
    this.panelKey=key
  }

}
