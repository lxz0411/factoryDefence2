import {icon,stockIcon,brand,orbital} from './icons.js'
import {processor,storage} from './game/pipes.js'
import {SKILLS,choicesFor,TIERS,upgradeTime,burstSize} from './game/skills.js'
import {fireRate,TYPES,ORDER,STOCK,BUGS,ORES,HOME,TARGET_WAVE,WEAPONS,levelCost,rangeOf,digits,MAX_HP,X,Z,PRIORITIES} from './game/data.js'

export const hintButton=(id,glyph,hint,cls='',key='')=>`<button class="symbol ${cls}" id="${id}" aria-label="${hint}" data-hint="${hint}" ${key?'data-key="'+key+'"':''}>${icon(glyph)}</button>`
export function layout(thumbs) {
  return `
    <div id="film"></div>
    <header id="top">
      <div class="logo">${brand}<div><h1>烬星防线</h1><small>ASHEN ORBIT</small></div></div>
      <section id="resources" aria-label="库存和产量">
        ${Object.entries(STOCK).filter(([key])=>key!=='titanium').map(([key,v])=>`<button class="stock" data-stock="${key}" style="--color:${v.color}">
          ${stockIcon(key)}<span class="stockData"><span class="stockName">${v.name}</span><span class="stockCount"><strong id="amount-${key}">0</strong><span id="rate-${key}" class="rate"></span></span></span>
        </button>`).join('')}
      </section>
      <nav id="controls">
        <div class="runControls">${hintButton('pause','pause','暂停 / 继续','','空格')}
        <button id="speed" data-hint="切换游戏速度" data-key="T" aria-label="切换游戏速度"><b id="speedValue">1×</b>${icon('next')}</button></div>
        ${hintButton('sound','audio','切换音效','','M')}
        ${hintButton('help','help','指挥手册 · 终局演练','','H')}
        ${hintButton('settings','gear','系统设置')}
      </nav>
    </header>
    <div id="worldNotes"></div>
    <button id="reactorTag" class="tag" aria-label="查看核心基地">
      <span class="tagText">${icon('shield')}<b>核心基地</b><span id="health">1000 / 1000</span></span>
      <span class="hpRail"><i id="hpFill"></i></span>
    </button>
    <aside id="mission" class="pane">
      <button id="missionHead">${icon('target')}<span id="missionLabel">开拓指令</span><span id="stage"></span><span id="foldArrow">${icon('up')}</span></button>
      <button id="objective">
        <strong id="missionTitle"></strong><span id="missionText"></span>
      </button>
    </aside>
    <div id="streak" hidden>
      <div>${icon('defense')}<b>连续击破</b><span>×</span><strong id="chainCount"></strong></div>
      <i><em id="chainTime"></em></i>
    </div>
    <section id="tutorial" class="pane" aria-label="合金产线教学" hidden>
      <div class="tutorialTitle">${icon('factory')}首条合金产线<small>教学</small></div>
      <div class="introLine">
        <span id="introMine"><img src="${thumbs.mine}" alt="">采矿机</span>
        <i id="introRaw">${icon('chevron')}</i>
        <span id="introFurnace"><img src="${thumbs.foundry}" alt="">合金炉</span>
        <i id="introReturn">${icon('chevron')}</i>
        <span id="introHome">${stockIcon('metal')}核心</span>
      </div>
      <div id="tutorialState">首批合金送达前不会有敌袭</div>
    </section>
    <button id="pending" hidden>${icon('upgrade')}<span id="pendingText"></span>${icon('chevron')}</button>
    <section id="threat" class="pane" hidden>
      <div class="waveHeading"><span class="waveIcon">${icon('bug')}</span><span class="waveWord">波次</span><strong id="wave">01</strong><span id="maxWave">/ 15</span><span id="phase">备战中</span></div>
      <button id="foe" aria-label="查看本波情报"></button>
      <div id="waveActions">
        <div id="countdown" role="timer"><b id="arrival">01:30</b><i id="prepFill"></i></div>
        <button id="startWave" class="primary" data-hint="立即结束备战，呼叫本波虫群" data-key="Enter">${icon('next')}<b>提前迎敌</b>${icon('enter')}</button>
      </div>
      <div id="waveProgress" hidden><span><i id="waveFill"></i></span><small id="waveStatus"></small></div>
    </section>
    <div id="inspect" class="pane" hidden></div>
    <div id="notifications" aria-live="polite"></div>
    <div id="radarShell">
      <canvas id="minimap" width="440" height="440" aria-label="战术雷达，点击或拖动定位"></canvas>
      ${hintButton('home','focus','返回核心视角','','F')}
      ${hintButton('cinema','watch','观战模式 · 隐藏界面','','C')}
      <div id="sector">${icon('locator')} 灰烬盆地 <em>07</em></div>
    </div>
    <div id="dockArea">
      <div class="dockHandle">
        <button id="surface" data-hint="关闭地下管线视图" data-key="P">${icon('surface')}返回地表 <kbd>P</kbd></button>
        <button id="dockToggle" aria-controls="tools" aria-expanded="true" data-key="J" data-hint="切换设施栏"></button>
      </div>
      <div id="tools">
        ${['生产设施','防御火力','战术设施'].map((label,index)=>`<section class="group group-${index}">
          <div class="groupHead"><i></i>${icon(['factory','defense','radar'][index])}<span>${label}</span><i></i></div>
          <div class="cards">
            ${ORDER.filter(type=>TYPES[type].group===index).map(type=>{
              const b=TYPES[type]
              return `<button id="card-${type}" class="tool" data-tool="${type}" aria-label="建造${b.name}">
                <kbd>${(ORDER.indexOf(type)+1)%10}</kbd>
                <span class="art"><img alt="" draggable="false" src="${thumbs[type]}"></span>
                <strong>${b.name}</strong>
                <span class="cost">${stockIcon('metal')}${b.cost}</span><i class="edge"></i>
              </button>`}).join('')}
            ${index===0?`<button id="pipeLayer" class="tool" data-tool="pipe" aria-label="铺设地下管线">
              <kbd>P</kbd><span class="art"><img alt="" draggable="false" src="${thumbs.pipe}"></span>
              <strong>地下管线</strong><span class="cost">${stockIcon('metal')}1 / 段</span><i class="edge"></i>
            </button>`:''}
          </div>
        </section>`).join('')}
      </div>
      <div id="keyGuide"><span><b>W A S D</b> 移动</span><span>${icon('mouse')} 滚轮缩放</span><span>右键拖动转向</span><span>右键取消</span><span><b>B</b> 全局</span><span><b>C</b> 观战</span></div>
    </div>
    <button id="pipeCancel" hidden><b id="pipeHint"></b><em id="pipeCost"></em>${icon('close')}</button>
    <section id="utilities">
      <button id="orbital" data-tool="pulse" aria-label="轨道打击">
        ${orbital}<span><b>轨道打击</b><span id="strikeInfo">${icon('bolt')} 40 电能</span></span><kbd>Z</kbd>
      </button>
      <div id="sideTools">
        <button id="paths" data-hint="标记虫群入侵路线" data-key="V">${icon('route')}<b>路径</b><kbd>V</kbd></button>
        <button id="sell" data-tool="sell">${icon('sell')}<b>拆除</b><kbd>X</kbd></button>
        <button id="pipeBend">${icon('bend')}<b>换拐角</b><kbd>R</kbd></button>
        <button id="pipeRemove">${icon('sell')}<b>拆管</b><kbd>X</kbd></button>
      </div>
    </section>
    <button id="activeTool" hidden></button>
    <div id="pointerTip" hidden></div>
    <div id="tooltip" hidden></div>
    <button id="pauseNote" hidden>${icon('pause')} 已暂停 <small>点击继续</small></button>
    <div id="watchBar">
      ${icon('shield')}<b id="watchHealth"></b><span id="watchWave"></span>
      ${hintButton('watchPause','pause','暂停 / 继续')}
      <button id="watchSpeed" aria-label="切换速度"></button>
      <button id="viewBack">${icon('shrink')} 退出观战 <kbd>C</kbd></button>
    </div>
    <div id="modal" hidden><article role="dialog" aria-modal="true"></article></div>`
}

export function toolTip(type) {
  if(type==='pipe')return `<h3>${icon('pipe')} 地下管线<kbd>P</kbd></h3><p>进入地下层，点选两端或拖动铺设。连接采矿机、工厂再到核心。可穿过地表障碍，不影响敌人通行。</p><div class="attrib">每段 1 合金　·　拆管全额返还</div>`
  if(type==='sell')return `<h3>${icon('sell')} 拆除建筑<kbd>X</kbd></h3><p>点击建筑回收 80% 合金，防护墙全额返还。按住拖动可连续拆墙。</p>`
  if(type==='pulse')return `<h3>${icon('bolt')} 轨道打击<kbd>Z</kbd></h3><p>战斗时选择目标，消耗 40 电能，立即对 2.7 格内敌人造成 350 点伤害。</p><div class="attrib">冷却 17 秒　·　无视护甲</div>`
  const t=TYPES[type]
  return `<h3><span>${t.name}</span><span class="tipCost">${stockIcon('metal')}${t.cost}</span><kbd>${(ORDER.indexOf(type)+1)%10}</kbd></h3>
    <p>${t.desc}</p><div class="attrib">${t.resource?'伤害 '+t.damage+'　·　射程 '+t.range+' 格　·　冷却 '+t.cycle+' 秒':t.detail}</div>`
}

export function panelHeader(name,glyph='info',label=''){
  return `<div class="panelHead">${icon(glyph)}<strong>${name}</strong><small>${label}</small>${hintButton('dismiss','close','关闭')}</div>`
}
export const row=(key,value)=>`<div class="dataRow"><span>${key}</span><b>${value}</b></div>`
export const metal=n=>`<span class="price">${stockIcon('metal')}${n}</span>`
export const posStr=i=>`X ${X(i)}　Z ${Z(i)}`
export function inventory(g) {
  const stats=g.supply()
  const balance=(k)=>{
    const s=stats[k],gap=s.usage-s.output
    const cause=s.input+.001<s.required?'优先补充'+STOCK[TYPES[k].input].name:'建议扩建'+TYPES[k].name
    const advice=gap>.05?cause:!s.usage?'无火力消耗':'持续供应充足'
    return `<div class="flowRow ${gap>.05?'shortfall':''}">
      <span>${stockIcon(k)}${STOCK[k].name}<b>${s.output.toFixed(1)} <small>/ ${s.usage.toFixed(1)}</small></b></span>
      <i><em style="width:${Math.min(100,s.usage>0?s.output/s.usage*100:s.output?100:0)}%"></em></i>
      <small>${advice}</small>
    </div>`
  }
  return panelHeader('物流总览','factory')+ `<div class="body">
    <div class="logistics tableHead"><span>物资</span><span>库存 / 容量</span><span>在途</span></div>
    ${Object.entries(STOCK).map(([k,s])=>`<div class="logistics"><span>${stockIcon(k)}${s.name}</span><b>${Math.floor(g.stock[k])} <small>/ ${g.cap[k]}</small></b><em>${g.transit[k]}</em></div>`).join('')}
    <div class="flowHeading">持续产量 / 满负荷消耗 <small>每秒</small></div>
    <div class="flowChart">${balance('ammo')+balance('power')}</div>
    <p>矿石只存于各厂，成品运抵核心后共享。消耗按所有炮塔持续交火估算，不含轨道打击。战利品可超出容量。</p>
    <button id="connect" class="lightButton">${icon('pipe')} 管理地下管线　${g.pipes.size} 段</button>
    <button data-manual="1" class="lightButton">查看生产配方 ${icon('chevron')}</button></div>`
}

export function waveInfo(g){
  return panelHeader('入侵情报','bug','第 '+g.plan.wave+' 波')+`<div class="body">
    ${Object.entries(g.plan.mix).map(([key,num])=>`<div class="waveUnit"><b>${BUGS[key].name}　× ${num}</b><small>生命 ${Math.round(BUGS[key].hp*g.plan.hpFactor)}</small></div>`).join('')}
    <p>${g.plan.sources.map(n=>n.dir+'部虫巢 '+(g.seen[n.i]?'已定位':'未探明')).join('<br>')}</p>
    <p>只会攻击视野内的敌人。可用视野塔在雾边提前发现虫群。</p>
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
function gunControl(g,b,thumbs){
  const t=TYPES[b.type],st=g.status(b),burst=burstSize(b)
  const time=upgradeTime(b),cost=levelCost(b),next={...b,level:b.level+1}
  const choices=choicesFor(b).length>0,maxed=b.level>=t.maxLevel
  const stat={upgrading:'升级停机',off:'已停机',empty:t.resource==='power'?'电能不足':'缺少弹药',cool:'冷却中',ready:'已就绪'}[st]
  const preview=!choices&&!maxed
  const value=fn=>fn(b)+(preview?' <em>→ '+fn(next)+'</em>':'')
  const crosses=preview&&g.phase==='prep'&&(b.upgrade?.remaining??time)>g.nextIn+.001
  const note=crosses?(b.upgrade?'开战后还需停机 ':'现在升级将跨波 ')+Math.ceil((b.upgrade?.remaining??time)-g.nextIn-1e-7)+' 秒':'击杀 '+b.kills+'　·　开火 '+b.done
  const caption=`<div class="status ${st==='off'||st==='empty'?'warn':st==='upgrading'?'work':''}">${stat}<small class="${crosses?'overlapWarning':''}">${note}</small></div>`
  const stats=`<div class="gunStats">${row(burst>1?'单发伤害 × '+burst:'单次伤害',value(v=>g.damageOf(v)))}
    ${row('射程 / 格',value(v=>Number(rangeOf(v).toFixed(2))))}
    ${row('冷却 / 秒',value(v=>fireRate(v).toFixed(2)))}
    ${row('每次消耗',stockIcon(t.resource)+t.consume+' '+STOCK[t.resource].name)}</div>`
  const priority=`<div class="priorities" aria-label="目标优先级">${Object.entries(PRIORITIES).map(([k,[label,hint]])=>
    `<button data-priority="${k}" data-hint="${hint}" aria-pressed="${(b.priority||'auto')===k}">${label}</button>`).join('')}</div>`
  let control=''
  if(b.upgrade)control=`<div id="upgradeProgress"><b>施工中　Lv.${b.level} → ${next.level}</b><span>${(Math.ceil(b.upgrade.remaining*10)/10).toFixed(1)} 秒</span>
    <div class="progress"><i style="width:${100*(1-b.upgrade.remaining/time)}%"></i></div></div>`
  else if(!choices&&!maxed)control=`<button class="lightButton ${g.stock.metal<cost?'unaffordable':''}" id="upgrade" data-hint="施工期间停止射击，可跨波次继续" data-key="U">${icon('upgrade')} 升至 Lv.${next.level}<span>停机 ${time} 秒</span>${metal(cost)}</button>`
  else if(maxed&&!choices)control=`<div class="master">${icon('check')} 已满级 · 3 项特化已激活</div>`
  return panelHeader(t.name,'defense','LV. '+b.level+' / '+t.maxLevel)+`<div class="body towerBody">
    ${caption}${specialization(b,thumbs)}${control}${stats}${priority}
    <div class="bActions">
      <button id="switchB" ${b.upgrade?'disabled':''}>${icon(b.off?'play':'pause')}${b.off?'启用':'停机'}</button>
      <button id="recycle">${icon('sell')}拆除 +${g.refund(b)}</button>
    </div></div>`
}

export function buildingDetail(g,b,thumbs) {
  const t=TYPES[b.type]
  if(t.resource)return gunControl(g,b,thumbs)
  const st=g.status(b)
  const text={
    unlinked:'未接通'+(TYPES[processor[b.output]]?.name||'工厂'),return:'缺少回传管线',
    off:'已停机',running:'生产中',full:'库存已满',starved:'等待'+(t.input?STOCK[t.input].name:'原料'),
    empty:t.resource==='ammo'?'缺少弹药':'电能不足',cool:'冷却中',ready:'已就绪',online:'运作中'
  }[st]
  let stats=''
  if(t.group===0){
    stats+=row('单次产出',stockIcon(b.output)+b.amount+' '+STOCK[b.output].name)
    if(t.input)stats+=row('厂内'+STOCK[t.input].name,b.buffer+' / '+storage(b)+'　·　在途 '+b.incoming)
    stats+=row('生产周期',b.cycle.toFixed(2)+' 秒')+row('每分钟产量',Math.round(b.amount*60/b.cycle))
    const destination=t.input?'核心基地':TYPES[processor[b.output]].name
    stats+=row('运输终点',destination+' · '+(!b.route.length?'待铺管':b.routes.length>1?b.routes.length+' 座':(b.route.length-1)+' 段'))
    if(t.input)stats+=row('短线加速',b.boost?'已激活 +25%':'原料管线需 ≤ 3 段')
    stats+=`<div class="progress"><i style="width:${Math.floor(b.progress*100)}%"></i></div>`
    stats+=`<button class="lightButton" id="connect">${icon('pipe')} 从这里铺管 <kbd>P</kbd></button>`
  }else if(b.type==='beacon'){
    stats+=row('视野半径',rangeOf(b)+' 格')+row('已发现虫巢',g.known.size+' / 4')
  }
  const canToggle=t.group!==2&&g.phase!=='tutorial'
  const maxed=b.level>=(t.maxLevel||3)||g.phase==='tutorial'
  const desc=b.type==='mine'?ORES[g.terrain[b.i]].name+' · '+ORES[g.terrain[b.i]].use:t.desc
  const upgrade=t.group===0?'生产加速':'扩大视野'
  return panelHeader(t.name,['factory','defense','radar'][t.group],'LV. '+b.level)+`<div class="body">
    <div class="status ${['off','empty','starved','return','unlinked'].includes(st)?'warn':''}">${text}<small>${posStr(b.i)}</small></div>
    ${stats}<p>${desc}</p>
    ${maxed?'':`<button class="lightButton" id="upgrade" data-hint="${upgrade}" data-key="U">${icon('upgrade')} 升级至 Lv.${b.level+1} ${metal(levelCost(b))}</button>`}
    <div class="bActions">
      ${canToggle?`<button id="switchB">${icon(b.off?'play':'pause')}${b.off?'启用':'停机'}</button>`:''}
      <button id="recycle">${icon('sell')}拆除 +${g.refund(b)}</button>
    </div></div>`
}

export function coreDetails(g){
  return panelHeader('核心基地','shield')+`<div class="body">
    ${row('结构耐久',g.hp+' / '+MAX_HP)+row('作战歼敌',g.kills)+row('最高连击',g.bestStreak)+row('视野覆盖',Math.round(100*g.seen.reduce((a,b)=>a+b,0)/g.seen.length)+'%')+row('已建造设施',g.buildings.size)}
    <p>守住全部 15 波虫潮后，可以继续无尽模式。点击上方资源栏可检查库存与运输。</p>
    <button class="lightButton" id="repair" ${g.hp>=MAX_HP?'disabled':''}>${icon('repair')} 修复 200 耐久 ${metal(40)}</button></div>`
}
