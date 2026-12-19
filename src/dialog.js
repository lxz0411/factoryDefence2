import {icon,stockIcon} from './icons.js'
import {panelHeader} from './layout.js'
import {TYPES,BUGS,ORES,MAX_HP,TARGET_WAVE} from './game/data.js'

const drillButton=active=>active?
  `<button id="returnGame" class="lightButton drillBtn">${icon('arrow')} 结束演练，返回战役</button>`:
  `<button id="practice" class="lightButton drillBtn">${icon('defense')} 终局演练 <small>第 15 波 · 640 只敌人 · 保留战役存档</small>${icon('chevron')}</button>`
export function manual(tab,images,training){
  const item=(pic,title,body)=>`<div class="guideItem">${images[pic]?`<img src="${images[pic]}" alt="">`:pic.startsWith('0')?'<em>'+pic+'</em>':icon(pic)}<div><h3>${title}</h3><p>${body}</p></div></div>`
  const pages=[
    ()=>[
      item('01','首波前的 90 秒','先在橙色赤铁矿上放采矿机，在旁边建弹药厂。点击左上角开拓指令可以选中所需的工具。'),
      item('02','铺管生产弹药','按 P 让地表半透明，依次点选矿机、弹药厂、核心。也可以分两次拖动铺管。成品送达核心后，炮塔才能取用。'),
      item('03','构筑火力网','按 P 返回地表，在红色进攻路线旁放一到两座机枪塔。拖墙能让虫群绕行。把右边的金色矿机也经合金炉接回核心，就能持续获得合金。'),
      item('04','迎击与扩张','首波在 90 秒后自动入侵，之后每波有 30 秒备战。按 Enter 可提前迎敌。暂停时倒计时、施工和生产一同停止。用视野塔探索迷雾，守住 15 波后可继续无尽模式。')
    ].join(''),
    ()=>[
      `<div class="oreAtlas">${Object.entries(ORES).map(([key,o])=>
       `<div style="--ore:${o.color}"><img alt="" src="${images[key]}"><b>${o.name}</b><small>${({iron:'加工弹药',crystal:'生产电能',titanium:'冶炼合金',violet:'双倍蓝晶'})[key]}</small></div>`).join('')}</div>`,
      item('mine','采矿与供料','矿机滚筒对应矿色。管线连通后，矿机只向匹配的工厂送料。原料留在各厂，成品送回核心后全图共享。工厂基础周期为 2 秒，原料管线不超过 3 段可加速 25%。'),
      item('ammo','弹药厂　2 赤铁矿 → 12 弹药','每级增加 84 点弹药容量，供机枪塔和榴弹炮使用。库存满时停产，消耗后自动恢复。'),
      item('power','发电站　2 蓝晶矿 → 20 电能','每级增加 140 点电能容量。紫晶矿产出双倍蓝晶，接通紫晶矿机、发电站和核心后，能量塔增伤 25%，多条回路不叠加。'),
      item('foundry','合金炉　2 钛金矿 → 3 合金','开局已有钛金矿机和合金炉，等你铺管。每级合金炉提高 30 点合金容量。击杀敌人、守住一波和回收补给箱也能获得合金。'),
      item('pipe','地下管线　1 合金 / 段','按 P 切换图层，点选两端或拖动铺管。按 R 更换拐角，按 X 拆管，全额退回合金。管线可穿过地形和建筑，交汇处相通，允许共用。断管时这条线路的在途物资会丢失。')
    ].join(''),
    ()=>[
      ...['gun','mortar','arc','rail'].map(k=>item(k,TYPES[k].name+'　·　射程 '+TYPES[k].range+' 格',TYPES[k].desc)),
      item('wall','防护墙与迷宫','按住左键拖动预览，松开铺墙，Esc 取消。绕行格数按本波受影响最大的一路计算。封路或被占用的格子会自动跳过。按 X 后拖动可快速拆墙，拆墙全额返还合金。'),
      item('beacon','探索与补给','在亮区边界接力部署视野塔，发现稀有矿、补给箱和虫巢。升级可扩大视野。点击补给箱可获得 75 合金和 30 弹药。'),
      item('bolt','轨道打击','战斗时按 Z，点击视野内的目标。消耗 40 电能，打击半径 2.7 格，造成 350 点无视护甲的伤害，冷却 17 秒。')
    ].join(''),
    ()=>Object.entries(BUGS).map(([k,b])=>item(k,b.name+'　·　突破伤害 '+b.hit,({
      crawler:'普通近战单位，适合用机枪塔点杀。',swift:'移动速度快，可用电弧塔减速，再用机枪塔收割。',
      brute:'坚硬甲壳削减 55% 机枪伤害。磁轨炮可贯穿并无视护甲。',
      swarm:'个体脆弱，成群出现。将虫群引向长廊，集中用榴弹和电弧清场。',
      queen:'每逢第 5 波出现，抵抗大部分减速。用磁轨炮瞄准高血量目标，配合轨道打击。'
    })[k])).join('')+'<p>第 1、4、7、10 波依次激活西、北、东、南虫巢。血量随波次增长，点开波次下方的情报可查看实际数值。</p>',
    ()=>`<div class="shortcuts">${[
      ['移动镜头','W A S D / 拖动'],['缩放视角','滚轮 / 双指'],['旋转镜头','Q E / 右键拖动'],['回到基地','F'],
      ['切换俯角','R / 右键上下拖动'],['观战模式','C'],['全局视角','B'],['快速定位','点击雷达'],
      ['选择建筑','1 至 9、0'],['查看地块','左键'],['取消选择','右键 / Esc'],['连续建造','按住 Shift'],
      ['切换地下管线','P'],['铺管时换拐角','R'],['升级建筑','U'],['拆建筑 / 管线','X'],['轨道打击','Z'],['显示路线','V'],['切换网格','G'],['提前迎敌','Enter'],
      ['战术暂停','空格'],['切换倍速','T'],['切换音效','M'],['指挥手册','H']
    ].map(([a,b])=>`<span>${a}<kbd>${b}</kbd></span>`).join('')}</div><p class="note">${icon('info')}触控设备可轻触建筑、拖动地图、双指缩放，点击底部建造提示即可取消当前工具。</p>`
  ]
  return panelHeader('指挥手册','help')+`<div class="tabs">${['快速上手','工厂物流','防御部署','敌人图鉴','操作'].map((n,i)=>`<button class="${tab===i?'on':''}" data-manual="${i}">${n}</button>`).join('')}</div><div class="guide">${pages[tab]()}${tab===0?drillButton(training):''}</div>`
}

export function settingsScreen(prefs,canSave,training){
  const box=(k,s)=>`<label class="settingRow">${s}<input type="checkbox" data-setting="${k}" ${prefs[k]?'checked':''}></label>`
  const slider=(k,s)=>`<label class="settingRow">${s}<input type="range" min="0" max="100" step="5" data-setting="${k}" value="${prefs[k]}"></label>`
  return panelHeader('系统设置','gear')+`<div class="content">
    <label class="settingRow">画面质量<select data-setting="quality">${[['auto','自动'],['high','精细 · 辉光与阴影'],['low','流畅 · 精简光影']].map(([k,l])=>`<option value="${k}" ${prefs.quality===k?'selected':''}>${l}</option>`).join('')}</select></label>
    ${box('grid','地表网格')+box('labels','矿脉标记')+box('reduced','减少粒子与动态效果')+box('sound','游戏声音')+slider('sfx','战斗与交互音量')+slider('music','环境音乐音量')}
    <p class="note">${icon('save')}${canSave?'游戏自动保存在当前浏览器。重新载入将继续最近进度。':'当前浏览器禁用了本地存储，关闭页面会丢失进度。'}</p>
    ${drillButton(training)}
    <div class="modalActions"><button class="lightButton" id="fullscreen">${icon(document.fullscreenElement?'shrink':'expand')}${document.fullscreenElement?'退出全屏':'进入全屏'}</button>${training?'':'<button class="lightButton danger" id="newGame">重新开局</button>'}</div>
    <div class="modalActions"><button id="resume" class="primary">返回游戏</button></div></div>`
}

export function resultScreen(g,training) {
  const win=g.phase==='victory'
  if(training)return `<div class="content result ${win?'':'loss'}">${icon(win?'shield':'bug')}
    <h2>${win?'演练成功':'演练结束'}</h2><p>终局防守演练已结束，战役进度已保留。</p>
    <div class="resultStats"><span><strong>${g.kills-training.kills}</strong>击退虫群</span>
    <span><strong>${g.hp}</strong>核心耐久</span><span><strong>${g.waveStreak}</strong>最高连击</span></div>
    <div class="modalActions"><button id="practice" class="lightButton">再来一次</button><button id="returnGame" class="primary">返回战役</button></div></div>`
  return `<div class="content result ${win?'':'loss'}">${icon(win?'shield':'bug')}
    <h2>${win?'防线坚守成功':'核心已失守'}</h2>
    <p>${win?'十五波虫潮已被击退，前哨基地恢复通讯。':'第 '+g.wave+' 波突破了防线。可返回本波开始前重新布防。'}</p>
    <div class="resultStats">
      <span><strong>${g.wave-(win?0:1)}</strong> 已守波次</span>
      <span><strong>${g.kills}</strong> 累计歼敌</span>
      <span><strong>${g.known.size} / 4</strong> 发现虫巢</span>
    </div>
    <div class="modalActions"><button id="newGame" class="lightButton">重新开局</button>
      ${win?'<button id="endless" class="primary">继续无尽模式</button>':'<button id="retry" class="primary">重试本波</button>'}</div></div>`
}
export const newScreen=()=>`<div class="content"><h3>重新开始远征？</h3><p>这会覆盖当前存档，并重新生成外围地形和矿藏。</p><div class="modalActions"><button id="cancelNew" class="lightButton">取消</button><button id="confirmNew" class="primary">重新开局</button></div></div>`
