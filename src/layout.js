import {keys} from './ui/model/controls.js'
import {catalog} from './config/catalog.js'
import {armorLine} from './foes.js'
import {toolKeys} from './game/data.js'
import {titleScreen} from './title.js'
import {officer} from './officer.js'
import {icon,stockIcon,brand,orbital} from './icons.js'
import {burstSize} from './game/skills.js'
import {volleyTime,TYPES,ORDER,STOCK,BUGS,WEAPONS,MAX_HP} from './game/data.js'

const pulse=WEAPONS.pulse
export const strikePrice=`<span>${stockIcon('ammo')}${pulse.ammo}</span><span>${stockIcon('power')}${pulse.power}</span>`

import {stat,hintButton} from './ui/view/components.js'
export {signalsFor,statusText} from './ui/model/inspection.js'
export {panelHeader} from './ui/view/components.js'
export {buildingDetail,coreDetails} from './ui/view/inspection.js'
export function layout(thumbs) {
  return `
    ${titleScreen}
    <div id="film"></div>
    <header id="top">
      <div class="logo">${brand('hud')}<div><small id="battleChapter"></small><h1 id="sector"></h1></div></div>
      <section id="resources" aria-label="库存和产量">
        ${Object.entries(STOCK).map(([key,v])=>`<button id="stock-${key}" class="stock" data-stock="${key}" style="--color:${v.color}">
          ${stockIcon(key)}<span class="stockData"><span class="stockName">${v.name}<span id="rate-${key}" class="rate"></span></span>
          <span class="stockCount"><strong id="amount-${key}">0</strong><small> / <span id="cap-${key}">0</span></small></span></span><i class="stockGauge" aria-hidden="true"></i>
        </button>`).join('')}
        <button class="stock" id="coreAccess" style="--color:#c7a1ff" data-hint="查看核心基地与升级材料">
          ${stockIcon('matrix')}<span class="stockData"><span class="stockName">矩阵核心</span>
          <span class="stockCount"><strong id="amount-matrix">0</strong>${icon('upgrade')}</span></span>
        </button>
      </section>
      <nav id="controls">
        <div class="runControls">${hintButton('pause','pause','暂停 / 继续','',keys.pause)}
        <button id="speed" data-hint="切换游戏速度" data-key="${keys.speed}" aria-label="切换游戏速度"><b id="speedValue">1×</b>${icon('next')}</button></div>
        ${hintButton('sound','audio','切换音效','',keys.sound)}
        ${hintButton('help','help','指挥手册 · 终局演练','',keys.help)}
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
      <span class="tagText">${icon('shield')}<b>核心基地</b><small id="coreLevel">Lv.1</small><span id="health">${MAX_HP} / ${MAX_HP}</span></span>
      <span class="hpRail"><i id="hpFill"></i></span>
    </button>
    <div id="focusTarget" aria-hidden="true" hidden><span></span><i></i><i></i><i></i><i></i></div>
    <div id="edgeHint" hidden>${icon('arrow')}<b></b></div>
    <aside id="mission" class="pane">
      <div id="tutorial" hidden>${officer}</div>
      <button id="missionHead">${icon('target')}<span id="missionLabel">开拓指令</span><span class="signalMeter" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span id="passStatus" hidden><span id="passSteps" aria-hidden="true"></span><span id="passWave"></span></span><span id="foldArrow">${icon('up')}</span></button>
      <button id="objective">
        <strong id="missionTitle"></strong><span id="missionText" aria-live="polite"></span>
      </button>
      <div class="radioActions">
        <span id="guideAdvance" hidden>点击空白处继续</span>
        <button id="guideSkip" hidden>${icon('arrow')} 主界面</button>
      </div>
    </aside>
    <div id="streak" hidden>
      <div>${icon('defense')}<b>连续击破</b><span>×</span><strong id="chainCount"></strong></div>
      <i><em id="chainTime"></em></i>
    </div>
    <section id="threat" class="pane" hidden>
      <div id="waveSequence" aria-hidden="true"></div>
      <div class="waveHeading"><span class="waveIcon">${icon('bug')}</span><span class="waveWord">波次</span><strong id="wave">01</strong><span id="maxWave">/ ${catalog.waves.length}</span><span id="phase">备战中</span></div>
      <button id="foe" aria-label="查看本波情报"></button>
      <div id="waveActions">
        <div id="countdown" role="timer"><b id="arrival"></b><i id="prepFill"></i></div>
        <button id="startWave" class="primary" data-hint="提前迎敌，每提前 60 秒奖励 ${catalog.rules.earlyPerMinute} 合金，按剩余时间折算" data-key="${keys.startWave}"><b>提前迎敌</b><small>${stockIcon('metal')}<span id="earlyBonus"></span></small></button>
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
      ${hintButton('home','focus','返回核心视角','',keys.home)}
      ${hintButton('cinema','watch','观战模式 · 隐藏界面','',keys.cinema)}
      <div id="scopeCoords">${icon('locator')}<span id="focusCoords"></span></div>
    </div>
    <div id="dockArea">
      <div class="dockHandle">
        <button id="surface" data-hint="关闭地下管线视图" data-key="${keys.pipeLayer}">${icon('surface')}返回地表 </button>
        <button id="dockToggle" aria-controls="tools" aria-expanded="true" data-key="${keys.dockToggle}" data-hint="切换设施栏"></button>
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
            ${index===0?`<button id="pipeLayer" data-key="${keys.pipeLayer}" class="tool" data-tool="pipe" aria-label="铺设地下管线">
              <span class="art"><img alt="" draggable="false" src="${thumbs.pipe}"></span>
              <strong>地下管线</strong><span class="cost">${stockIcon('metal')}${catalog.rules.pipePrice} / 段</span><i class="edge"></i>
            </button>`:''}
          </div>
        </section>`).join('')}
      </div>
      <div id="keyGuide"><span><b>W A S D</b> 移动</span><span>${icon('mouse')} 滚轮缩放</span><span>左键拖动平移</span><span>中键拖动旋转</span><span>右键取消</span><span><b>${keys.overview}</b> 全局</span><span><b>${keys.cinema}</b> 观战</span></div>
    </div>
    <button id="pipeCancel" data-key="Esc" hidden><b id="pipeHint"></b><em id="pipeCost"></em><span class="pipePan">Shift + 左键平移</span>${icon('close')}</button>
    <section id="utilities">
      <button id="orbital" data-key="${keys.pulse}" data-tool="pulse" aria-label="${pulse.name}，消耗 ${pulse.ammo} 弹药和 ${pulse.power} 电能">
        <i class="pulseScope">${orbital}</i><span><b>${pulse.name}</b><span id="strikeInfo">${strikePrice}</span></span>
      </button>
      <div id="sideTools">
        <button id="topView" data-hint="垂直俯视 / 恢复倾角" data-key="${keys.topView}" aria-label="切换俯视角" aria-pressed="false">${icon('overhead')}<b>俯视</b></button>
        <button id="paths" data-hint="标记虫群入侵路线" data-key="${keys.paths}">${icon('route')}<b>路径</b></button>
        <button id="sell" data-key="${keys.sell}" data-tool="sell">${icon('sell')}<b>拆除</b></button>
        <button id="pipeBend" data-key="${keys.pitch}">${icon('bend')}<b>换拐角</b></button>
        <button id="pipeRemove" data-key="${keys.sell}">${icon('sell')}<b>拆管</b></button>
      </div>
    </section>
    <button id="activeTool" data-key="Esc" hidden></button>
    <div id="pointerTip" hidden></div>
    <div id="tooltip" hidden></div>
    <button id="pauseNote" data-key="${keys.pause}" hidden>${icon('pause')} 战术暂停 <small>可布防 · 点击继续</small></button>
    <div id="watchBar">
      ${icon('shield')}<b id="watchHealth"></b><span id="watchWave"></span>
      ${hintButton('watchPause','pause','暂停 / 继续','',keys.pause)}
      <button id="watchSpeed" data-key="${keys.speed}" aria-label="切换速度"></button>
      <button id="viewBack" data-key="${keys.cinema}">${icon('shrink')} 退出观战 </button>
    </div>
    <div id="modal" hidden><article role="dialog" aria-modal="true"></article></div>`
}

export function toolTip(type,g) {
  if(type==='pipe')return `<h3>${icon('pipe')} 地下管线<kbd>${keys.pipeLayer}</kbd></h3><p>进入地下层，点选两端或拖动铺设。连接采矿机、工厂再到核心。可穿过地表障碍，不影响敌人通行。</p><div class="attrib">每段 ${catalog.rules.pipePrice} 合金　·　有空位时拆管全额返还</div>`
  if(type==='sell')return `<h3>${icon('sell')} 拆除建筑<kbd>${keys.sell}</kbd></h3><p>点击建筑回收 ${Math.round(catalog.rules.refund*100)}% 合金，防护墙全额返还，受仓储上限限制。按住拖动可连续拆墙。</p>`
  if(type==='pulse')return `<h3>${icon('bolt')} ${pulse.name}<kbd>${keys.pulse}</kbd></h3><p>消耗 ${pulse.ammo} 弹药和 ${pulse.power} 电能，对半径 ${pulse.radius} 格内的敌人造成 ${pulse.damage} 点伤害。</p><div class="attrib">冷却 ${pulse.cooldown} 秒　·　无视双抗</div>`
  const t=TYPES[type]
  const b={type,level:1},burst=burstSize(b)
  const summary=t.resource?`<div class="weaponFacts">
    <span>单发 ${stat(g?g.damageOf(b):t.damage)}${burst>1?' × '+burst:''}</span><span>射程 ${t.range} 格</span>
    <span>每轮 ${stat(volleyTime(b))} 秒</span><span>每发 ${stockIcon(t.resource)} ${t.consume}</span></div>`:t.detail
  return `<h3><span>${t.name}</span><span class="tipCost">${stockIcon('metal')}${t.cost}</span><kbd>${toolKeys[type]}</kbd></h3>
    <p>${t.resource?(t.resource==='ammo'?'物理伤害':'法术伤害')+'　':''}${t.desc}</p><div class="attrib">${summary}</div>`
}
