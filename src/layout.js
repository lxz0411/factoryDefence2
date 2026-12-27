import {buildingMaxHp} from './game/sim.js'
import {armorLine} from './foes.js'
import {toolKeys,DEPOT_SPACE,expandCapacity,maxLevelFor,facilityLimit,productionFactor} from './game/data.js'
import {titleScreen} from './title.js'
import {canRefit} from './game/academy.js'
import {officer} from './officer.js'
import {icon,stockIcon,brand,orbital} from './icons.js'
import {processor,storage} from './game/pipes.js'
import {SKILLS,choicesFor,TIERS,upgradeTime,burstSize,killsNeeded} from './game/skills.js'
import {volleyTime,TYPES,ORDER,STOCK,BUGS,ORES,HOME,TARGET_WAVE,WEAPONS,levelCost,rangeOf,digits,MAX_HP,X,Z,PRIORITIES,CORE_CAPACITY,CORE_BONUS,REPAIR} from './game/data.js'

const pulse=WEAPONS.pulse
export const strikePrice=`<span>${stockIcon('ammo')}${pulse.ammo}</span><span>${stockIcon('power')}${pulse.power}</span>`

export const hintButton=(id,glyph,hint,cls='',key='')=>`<button class="symbol ${cls}" id="${id}" aria-label="${hint}" data-hint="${hint}" ${key?'data-key="'+key+'"':''}>${icon(glyph)}</button>`
export function layout(thumbs) {
  return `
    ${titleScreen}
    <div id="film"></div>
    <header id="top">
      <div class="logo">${brand}<div><h1>烬星防线</h1><small>ASHEN ORBIT</small></div></div>
      <section id="resources" aria-label="库存和产量">
        ${Object.entries(STOCK).map(([key,v])=>`<button id="stock-${key}" class="stock" data-stock="${key}" style="--color:${v.color}">
          ${stockIcon(key)}<span class="stockData"><span class="stockName">${v.name}<span id="rate-${key}" class="rate"></span></span>
          <span class="stockCount"><strong id="amount-${key}">0</strong><small> / <span id="cap-${key}">0</span></small></span></span>
        </button>`).join('')}
        <button class="stock" id="coreAccess" style="--color:#c7a1ff" data-hint="查看核心基地与升级材料">
          ${stockIcon('matrix')}<span class="stockData"><span class="stockName">矩阵核心</span>
          <span class="stockCount"><strong id="amount-matrix">0</strong>${icon('upgrade')}</span></span>
        </button>
      </section>
      <nav id="controls">
        <div class="runControls">${hintButton('pause','pause','暂停 / 继续','','空格')}
        <button id="speed" data-hint="切换游戏速度" data-key="T" aria-label="切换游戏速度"><b id="speedValue">1×</b>${icon('next')}</button></div>
        ${hintButton('sound','audio','切换音效','','M')}
        ${hintButton('help','help','指挥手册 · 终局演练','','H')}
        ${hintButton('settings','gear','系统设置','','Esc')}
      </nav>
    </header>
    <div id="bossBar" role="meter" aria-label="${BUGS.boss.name}生命" aria-valuemin="0" hidden>
      <img src="${thumbs.boss}" alt="">
      <div class="bossStats">
        <div class="bossTitle"><b>BOSS</b><strong>${BUGS.boss.name}</strong><span id="bossBearing"></span>
          <span id="bossResist">${armorLine(BUGS.boss)}</span><span id="bossHealth"></span><em id="bossPercent"></em></div>
        <div class="bossMeter"><i id="bossLag"></i><i id="bossFill"></i></div>
      </div>
    </div>
    <div id="worldNotes"></div>
    <button id="reactorTag" class="tag" aria-label="查看核心基地">
      <span class="tagText">${icon('shield')}<b>核心基地</b><small id="coreLevel">Lv.1</small><span id="health">1000 / 1000</span></span>
      <span class="hpRail"><i id="hpFill"></i></span>
    </button>
    <div id="focusTarget" aria-hidden="true" hidden><span></span><i></i><i></i><i></i><i></i></div>
    <div id="edgeHint" hidden>${icon('arrow')}<b></b></div>
    <div id="passStatus" hidden><i></i><b id="passName">北境隘口</b><small id="passNumber">教学关</small><span id="passWave"></span></div>
    <aside id="mission" class="pane">
      <div id="tutorial" hidden>${officer}</div>
      <button id="missionHead">${icon('target')}<span id="missionLabel">开拓指令</span><span class="signalMeter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span id="stage"></span><span id="foldArrow">${icon('up')}</span></button>
      <button id="objective">
        <strong id="missionTitle"></strong><span id="missionText" aria-live="polite"></span>
      </button>
      <div class="radioActions">
        <span id="guideAdvance" hidden>点击空白处继续</span>
        <button id="guideSkip" hidden>主界面</button>
      </div>
    </aside>
    <div id="streak" hidden>
      <div>${icon('defense')}<b>连续击破</b><span>×</span><strong id="chainCount"></strong></div>
      <i><em id="chainTime"></em></i>
    </div>
    <section id="threat" class="pane" hidden>
      <div class="waveHeading"><span class="waveIcon">${icon('bug')}</span><span class="waveWord">波次</span><strong id="wave">01</strong><span id="maxWave">/ 15</span><span id="phase">备战中</span></div>
      <button id="foe" aria-label="查看本波情报"></button>
      <div id="waveActions">
        <div id="countdown" role="timer"><b id="arrival">01:30</b><i id="prepFill"></i></div>
        <button id="startWave" class="primary" data-hint="提前迎敌，每提前 60 秒奖励 50 合金，按剩余时间折算" data-key="Enter"><b>提前迎敌</b><small>${stockIcon('metal')}<span id="earlyBonus"></span></small></button>
      </div>
      <div id="waveProgress" hidden><span><i id="waveFill"></i></span><small id="waveStatus"></small></div>
    </section>
    <aside id="contacts" aria-live="polite" aria-label="新敌人情报" hidden></aside>
    <div id="inspect" class="pane" hidden></div>
    <div id="notifications" aria-live="polite"></div>
    <div id="radarShell">
      <canvas id="radarPlate" width="440" height="440" aria-hidden="true"></canvas>
      <div id="radarSweep" aria-hidden="true"></div>
      <canvas id="minimap" width="440" height="440" aria-label="战术雷达，点击或拖动定位"></canvas>
      ${hintButton('home','focus','返回核心视角','','F')}
      ${hintButton('cinema','watch','观战模式 · 隐藏界面','','C')}
      <div id="sector">${icon('locator')} 灰烬盆地 <em>07</em></div>
    </div>
    <div id="dockArea">
      <div class="dockHandle">
        <button id="surface" data-hint="关闭地下管线视图" data-key="P">${icon('surface')}返回地表 </button>
        <button id="dockToggle" aria-controls="tools" aria-expanded="true" data-key="J" data-hint="切换设施栏"></button>
      </div>
      <div id="tools">
        ${['生产设施','防御火力','战术设施'].map((label,index)=>`<section class="group group-${index}">
          <div class="groupHead"><i></i>${icon(['factory','defense','radar'][index])}<span>${label}</span><i></i></div>
          <div class="cards">
            ${ORDER.filter(type=>TYPES[type].group===index).map(type=>{
              const b=TYPES[type]
              return `<button id="card-${type}" class="tool" data-tool="${type}" data-key="${toolKeys[type]}" aria-label="${type==='charge'?'使用':'建造'}${b.name}">
                <span class="art"><img alt="" draggable="false" src="${thumbs[type]}"></span>
                <strong>${b.name}</strong>
                <span class="cost">${stockIcon('metal')}${b.cost}</span><i class="edge"></i>
              </button>`}).join('')}
            ${index===0?`<button id="pipeLayer" data-key="P" class="tool" data-tool="pipe" aria-label="铺设地下管线">
              <span class="art"><img alt="" draggable="false" src="${thumbs.pipe}"></span>
              <strong>地下管线</strong><span class="cost">${stockIcon('metal')}1 / 段</span><i class="edge"></i>
            </button>`:''}
          </div>
        </section>`).join('')}
      </div>
      <div id="keyGuide"><span><b>W A S D</b> 移动</span><span>${icon('mouse')} 滚轮缩放</span><span>左键拖动平移</span><span>中键拖动旋转</span><span>右键取消</span><span><b>B</b> 全局</span><span><b>C</b> 观战</span></div>
    </div>
    <button id="pipeCancel" data-key="Esc" hidden><b id="pipeHint"></b><em id="pipeCost"></em><span class="pipePan">Shift + 左键平移</span>${icon('close')}</button>
    <section id="utilities">
      <button id="orbital" data-key="Z" data-tool="pulse" aria-label="轨道打击，消耗 ${pulse.ammo} 弹药和 ${pulse.power} 电能">
        ${orbital}<span><b>轨道打击</b><span id="strikeInfo">${strikePrice}</span></span>
      </button>
      <div id="sideTools">
        <button id="topView" data-hint="垂直俯视 / 恢复倾角" data-key="Y" aria-label="切换俯视角" aria-pressed="false">${icon('overhead')}<b>俯视</b></button>
        <button id="paths" data-hint="标记虫群入侵路线" data-key="V">${icon('route')}<b>路径</b></button>
        <button id="sell" data-key="X" data-tool="sell">${icon('sell')}<b>拆除</b></button>
        <button id="pipeBend" data-key="R">${icon('bend')}<b>换拐角</b></button>
        <button id="pipeRemove" data-key="X">${icon('sell')}<b>拆管</b></button>
      </div>
    </section>
    <button id="activeTool" data-key="Esc" hidden></button>
    <div id="pointerTip" hidden></div>
    <div id="tooltip" hidden></div>
    <button id="pauseNote" data-key="空格" hidden>${icon('pause')} 战术暂停 <small>可布防 · 点击继续</small></button>
    <div id="watchBar">
      ${icon('shield')}<b id="watchHealth"></b><span id="watchWave"></span>
      ${hintButton('watchPause','pause','暂停 / 继续','','空格')}
      <button id="watchSpeed" data-key="T" aria-label="切换速度"></button>
      <button id="viewBack" data-key="C">${icon('shrink')} 退出观战 </button>
    </div>
    <div id="modal" hidden><article role="dialog" aria-modal="true"></article></div>`
}

const stat=n=>Number(n.toFixed(3))
export function toolTip(type,g) {
  if(type==='pipe')return `<h3>${icon('pipe')} 地下管线<kbd>P</kbd></h3><p>进入地下层，点选两端或拖动铺设。连接采矿机、工厂再到核心。可穿过地表障碍，不影响敌人通行。</p><div class="attrib">每段 1 合金　·　有空位时拆管全额返还</div>`
  if(type==='sell')return `<h3>${icon('sell')} 拆除建筑<kbd>X</kbd></h3><p>点击建筑回收 80% 合金，防护墙全额返还，受仓储上限限制。按住拖动可连续拆墙。</p>`
  if(type==='pulse')return `<h3>${icon('bolt')} 轨道打击<kbd>Z</kbd></h3><p>消耗 ${pulse.ammo} 弹药和 ${pulse.power} 电能，对半径 ${pulse.radius} 格内的敌人造成 ${pulse.damage} 点伤害。</p><div class="attrib">冷却 ${pulse.cooldown} 秒　·　无视双抗</div>`
  const t=TYPES[type]
  const b={type,level:1},burst=burstSize(b)
  const summary=t.resource?`<div class="weaponFacts">
    <span>单发 ${stat(g?g.damageOf(b):t.damage)}${burst>1?' × '+burst:''}</span><span>射程 ${t.range} 格</span>
    <span>每轮 ${stat(volleyTime(b))} 秒</span><span>每发 ${stockIcon(t.resource)} ${t.consume}</span></div>`:t.detail
  return `<h3><span>${t.name}</span><span class="tipCost">${stockIcon('metal')}${t.cost}</span><kbd>${toolKeys[type]}</kbd></h3>
    <p>${t.resource?(t.resource==='ammo'?'物理伤害':'法术伤害')+'　':''}${t.desc}</p><div class="attrib">${summary}</div>`
}

export function panelHeader(name,glyph='info',label=''){
  return `<div class="panelHead">${icon(glyph)}<strong>${name}</strong><small>${label}</small>${hintButton('dismiss','close','关闭','','Esc')}</div>`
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
    <button id="openCore" class="lightButton">${stockIcon('matrix')}矩阵核心 × ${g.matrices}　核心 Lv.${g.coreLevel} ${icon('chevron')}</button>
    <div class="flowHeading">持续产量 / 满负荷消耗 <small>每秒</small></div>
    <div class="flowChart">${balance('ammo')+balance('power')}</div>
    <p>矿石只存于各厂，成品运抵核心后共享。消耗按所有炮塔持续交火估算，不含轨道打击。战利品只填入空余仓位。</p>
    <button id="connect" data-key="P" class="lightButton">${icon('pipe')} 管理地下管线　${g.pipes.size} 段</button>
    <button data-manual="1" class="lightButton">查看生产配方 ${icon('chevron')}</button></div>`
}

export function waveInfo(g){
  return panelHeader('入侵情报','bug','第 '+g.plan.wave+' 波')+`<div class="body">
    ${Object.entries(g.plan.mix).map(([key,num])=>`<button class="waveUnit" data-enemy="${key}"><b>${BUGS[key].name}　× ${num}</b><small>生命 ${Math.round(BUGS[key].hp*g.plan.hpFactor)}</small>${icon('chevron')}</button>`).join('')}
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
const faults=new Set(['starved','empty','unlinked','return','waiting','unassigned','wreck'])
export function signalsFor(g,b,st=g.status(b)){
  if(st==='full')return ['full']
  const signals=[]
  if(st!=='wreck'&&choicesFor(b).length)signals.push('choice')
  if(st==='off')signals.push('idle')
  else if(faults.has(st))signals.push('fault')
  return signals
}
export function statusText(g,b,st=g.status(b)){
  const t=TYPES[b.type]
  return {
    unassigned:'未指定物资',
    unlinked:'未接通'+(TYPES[processor[b.output]]?.name||'工厂'),return:'缺少回传管线',
    wreck:'已摧毁 · 等待维修',off:'手动停机',upgrading:'升级停机',waiting:'下游工厂升级中',running:'生产中',
    full:t.input?'核心'+STOCK[b.output].name+'仓空间不足':'工厂原料仓已满',starved:'等待'+(t.input?STOCK[t.input].name:'原料'),
    empty:t.resource==='ammo'?'缺少弹药':'电能不足',cool:'冷却中',ready:'已就绪',online:'运作中'
  }[st]
}
function statusLine(g,b,note){
  const t=TYPES[b.type],st=g.status(b)
  const time=b.upgrade?.remaining??upgradeTime(b)
  const canWork=b.hp>0&&b.level<maxLevelFor(b,g.coreLevel)&&!choicesFor(b).length
  const crosses=canWork&&g.nextIn!=null&&g.phase==='prep'&&time>g.nextIn+.001
  if(crosses)note=(b.upgrade?'开战后还需施工 ':'现在升级将跨波 ')+Math.ceil(time-g.nextIn-1e-7)+' 秒'
  const cls=st==='off'||faults.has(st)?'warn':st==='upgrading'?'work':''
  return `<div class="status ${cls}">${statusText(g,b)}<small class="${crosses?'overlapWarning':''}">${note}</small></div>`
}
function controlsFor(g,b){
  const t=TYPES[b.type],work=b.upgrade,training=g.teaching
  const canToggle=t.group!==2&&!training&&b.hp>0
  const cost=levelCost(b),choices=choicesFor(b).length>0,maxed=b.level>=maxLevelFor(b,g.coreLevel)
  const hint=t.resource?'施工期间停止射击，可跨波次继续' : '施工期间暂停生产，保留加工进度和库存'
  let upgrade=''
  if(b.hp<=0)upgrade='<div class="master">'+(g.equipped('repair')?'在附近部署维修站可恢复运作':'可拆除残骸并重新建造')+'</div>'
  else if(work)upgrade=`<div id="upgradeProgress" role="timer"><b>施工中　Lv.${b.level} → ${b.level+1}</b><span>${(Math.ceil(work.remaining*10)/10).toFixed(1)} 秒</span>
    <div class="progress"><i style="width:${100*(1-work.remaining/work.duration)}%"></i></div></div>`
  else if(!choices&&!maxed&&(!training||canRefit(g,b.i)))upgrade=`<button class="lightButton ${g.stock.metal<cost?'unaffordable':''}" id="upgrade" data-hint="${hint}" data-key="U">${icon('upgrade')} 升至 Lv.${b.level+1}<span>停机 ${upgradeTime(b)} 秒</span>${metal(cost)}</button>`
  else if(maxed&&!choices&&t.resource)upgrade=`<div class="master">${icon('check')} 已满级 · 3 项特化已激活</div>`
  else if(maxed&&t.group===0&&!training)upgrade='<div class="master">升级核心可提高设施等级上限</div>'
  if(training)return upgrade
  return upgrade+`<div class="bActions">
    ${canToggle?`<button id="switchB" ${work?'disabled':''}>${icon(b.off?'play':'pause')}${b.off?'启用':'停机'}</button>`:''}
    <button id="recycle" data-key="Del" ${g.canDismantle?'':'disabled'}>${icon('sell')}拆除最多 +${g.refund(b)}</button>
  </div>`
}

function healthLine(b,preview){
  const next=preview?' <em>→ '+buildingMaxHp(b.level+1,b.type)+'</em>':''
  return row('生命值',b.hp+' / '+b.maxHp+next)
}

function gunControl(g,b,thumbs){
  const t=TYPES[b.type],burst=burstSize(b)
  const next={...b,level:b.level+1}
  const choices=choicesFor(b).length>0,maxed=b.level>=t.maxLevel
  const preview=b.hp>0&&!choices&&!maxed
  const value=fn=>fn(b)+(preview?' <em>→ '+fn(next)+'</em>':'')
  const caption=statusLine(g,b,'击杀 '+b.kills+'　·　开火 '+b.done)
  const experience=maxed?'':`<div class="killProgress"><span>击杀升级</span>
    <i><em style="width:${100*b.xp/killsNeeded(b)}%"></em></i><b>${b.xp} / ${killsNeeded(b)}</b></div>`
  const stats=`<div class="gunStats">${healthLine(b,preview)}${row((t.resource==='ammo'?'物理伤害':'法术伤害')+(burst>1?' × '+burst:''),value(v=>stat(g.damageOf(v))))}
    ${row('射程 / 格',Number(rangeOf(b).toFixed(2)))}
    ${row('每轮间隔 / 秒',volleyTime(b).toFixed(2))}
    ${row('每次消耗',stockIcon(t.resource)+t.consume+' '+STOCK[t.resource].name)}</div>`
  const priority=`<div class="priorities" aria-label="目标优先级">${Object.entries(PRIORITIES).map(([k,[label,hint]])=>
    `<button data-priority="${k}" data-hint="${hint}" aria-pressed="${(b.priority||'auto')===k}">${label}</button>`).join('')}</div>`
  return {head:panelHeader(t.name,'defense','LV. '+b.level+' / '+t.maxLevel),
    body:caption+(b.hp>0?experience+specialization(b,thumbs):'')+stats+(b.hp>0?priority:''),controls:controlsFor(g,b)}
}

export function buildingDetail(g,b,thumbs) {
  const t=TYPES[b.type]
  if(t.resource)return gunControl(g,b,thumbs)
  const limit=maxLevelFor(b,g.coreLevel),preview=b.hp>0&&b.level<limit&&!g.teaching
  const next=value=>preview?' <em>→ '+value+'</em>':''
  let stats=healthLine(b,preview)
  if(t.group===0){
    stats+=row('单次产出',stockIcon(b.output)+b.amount+' '+STOCK[b.output].name)
    if(t.input){
      stats+=row('厂内'+STOCK[t.input].name,b.buffer+' / '+storage(b,g.coreLevel)+'　·　在途 '+b.incoming)
      stats+=row('核心'+STOCK[b.output].name,Math.floor(g.stock[b.output])+' / '+g.cap[b.output]+'　·　在途 '+g.transit[b.output])
      if(g.status(b)==='full'){
        const need=Math.ceil(g.stock[b.output]+g.transit[b.output]+b.amount-g.cap[b.output])
        stats+=`<div class="spaceHint">下一批还需腾出 ${need} 格仓位</div>`
      }
    }
    stats+=row('等级效率',productionFactor(b.level)+' 倍'+next(productionFactor(b.level+1)+' 倍'))
    stats+=row('生产周期',b.cycle.toFixed(2)+' 秒')+row('每分钟产量',Math.round(b.amount*60/b.cycle))
    const destination=t.input?'核心基地':TYPES[processor[b.output]].name
    stats+=row('运输终点',destination+' · '+(!b.route.length?'待铺管':b.routes.length>1?b.routes.length+' 座':(b.route.length-1)+' 段'))
    if(t.input)stats+=row('短线加速',b.boost?'已激活 +25%':'原料管线需 ≤ 3 段')
    stats+=`<div class="progress"><i style="width:${Math.floor(b.progress*100)}%"></i></div>`
  }else if(b.type==='beacon'){
    stats+=row('视野半径',rangeOf(b)+' 格')+row('已发现虫巢',g.known.size+' / '+g.nests.length)
  }else if(b.type==='repair'){
    stats+=row('维修半径',rangeOf(b)+' 格')+row('无人机出勤',(b.drones?.length||0)+' / 3')+row('单机维修','2 生命 / 秒')
    if(b.wall)stats+=row('下层防护墙',b.wall.hp+' / '+b.wall.maxHp)+'<p>拆除维修站后保留下层防护墙。</p>'
  }else if(b.type==='depot'&&b.hp>0){
    stats+=`<div class="cargoTitle">${b.cargo?'当前储存 · '+STOCK[b.cargo].name:'选择扩容物资'}</div>
      <div class="cargoOptions">${Object.entries(DEPOT_SPACE).map(([key,n])=>`<button data-cargo="${key}" aria-pressed="${key===b.cargo}" style="--cargo:${STOCK[key].color}">
        ${stockIcon(key)}<span>${STOCK[key].name}<b>+${expandCapacity(n*(b.legacyBins||1),g.coreLevel)}</b></span></button>`).join('')}</div>`
    if(b.cargo){
      stats+=row('本仓扩容',expandCapacity(DEPOT_SPACE[b.cargo]*(b.legacyBins||1),g.coreLevel))
      stats+=row(STOCK[b.cargo].name+'库存',Math.floor(g.stock[b.cargo])+' / '+g.cap[b.cargo])
    }
    stats+='<p>矿石仓位分给对应工厂。更换物资或拆除会丢弃超出容量的库存和在途货物。</p>'
  }
  const desc=b.type==='mine'?ORES[g.terrain[b.i]].name+' · '+ORES[g.terrain[b.i]].use:b.type==='depot'?'':t.desc
  const label=t.group===2?'战术设施':'LV. '+b.level+' / '+limit
  return {head:panelHeader(t.name,['factory','defense','radar'][t.group],label),
    body:statusLine(g,b,posStr(b.i))+stats+(desc?`<p>${desc}</p>`:''),controls:controlsFor(g,b)}
}

export function coreDetails(g,thumbs={}){
  const level=g.coreLevel,cost=g.coreCost
  const ready=g.matrices>0&&g.stock.metal>=cost
  const gains=(name,step)=>`<div class="coreGain"><span>${name}</span>
    <b>+${(level-1)*step}%</b>${icon('chevron')}<em>+${level*step}%</em></div>`
  const hp=100*g.hp/MAX_HP
  const head=panelHeader('核心基地','shield','LV. '+level)
  const body=`<div class="coreSummary">
    ${thumbs.core?`<img src="${thumbs.core}" alt="">`:''}
    <div>${row('结构耐久',g.hp+' / '+MAX_HP)}<div class="hpRail"><i style="width:${hp}%"></i></div>
    <span>歼敌 ${g.kills}　最高连击 ${g.bestStreak}</span></div></div>
    <div class="coreGain gainsHead"><span>基地加成</span><b>Lv.${level}</b><i></i><em>Lv.${level+1}</em></div>
    ${gains('仓储容量',CORE_CAPACITY)+gains('生产效率',CORE_BONUS)+gains('防御塔攻击力',CORE_BONUS)}
    ${row('战术设施生命上限',buildingMaxHp(1,'wall',level)+(level<10?' <em>→ '+buildingMaxHp(1,'wall',level+1)+'</em>':''))}
    ${row('生产设施等级上限','Lv.'+facilityLimit(level)+' <em>→ Lv.'+facilityLimit(level+1)+'</em>')}
    <div class="coreLoot">${stockIcon('matrix')}<div><b>矩阵核心 × ${g.matrices}</b><small>探索迷雾，回收遗落补给箱</small></div></div>
    <div class="coreSurvey">已建设施 ${g.buildings.size} <span>视野覆盖 ${Math.round(100*g.seen.reduce((a,b)=>a+b,0)/g.seen.length)}%</span></div>`
  const controls=`${g.teaching?'':`<button id="upgrade" class="lightButton coreUpgrade ${ready?'ready':''}" aria-label="核心升至 ${level+1} 级，消耗 ${cost} 合金和 1 枚矩阵核心" data-key="U" data-hint="${!g.matrices?'在遗落补给箱中寻找矩阵核心':ready?'升级核心基地':'需要更多合金'}">
    ${icon('upgrade')} 升至 Lv.${level+1}<span class="price ${g.stock.metal<cost?'missing':''}">${stockIcon('metal')}${cost}</span>
    <span class="price ${g.matrices?'':'missing'}" aria-label="1 枚矩阵核心">${stockIcon('matrix')}1</span></button>`}
    ${g.hp<MAX_HP||g.repairCD>0?`<button class="lightButton" id="repair" ${g.repairCD>0?'disabled':''} data-hint="冷却 ${REPAIR.cooldown} 秒，每次修复后费用增加 ${REPAIR.increment} 合金">
      ${icon('repair')} ${g.repairCD>0?'维修冷却 '+Math.ceil(g.repairCD)+' 秒':'修复 '+REPAIR.amount+' 耐久'} ${metal(g.repairCost)}
      ${g.repairCD>0?`<i style="width:${100*(1-g.repairCD/REPAIR.cooldown)}%"></i>`:''}</button>`:''}`
  return {head,body,controls:controls.trim()}
}
