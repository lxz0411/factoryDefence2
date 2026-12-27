import {icon,stockIcon} from './icons.js'
import {atlas} from './foes.js'
import {panelHeader} from './layout.js'
import {SKILLS,BRANCHES,TIERS} from './game/skills.js'
import {TYPES,ORES,PREP,WEAPONS,REPAIR} from './game/data.js'

const drillButton=active=>active?
  `<button id="returnGame" class="lightButton drillBtn">${icon('arrow')} 结束演练，返回${active.menu?'主界面':'战役'}</button>`:
  `<button id="practice" class="lightButton drillBtn">${icon('defense')} 终局演练 <small>第 15 波 · 640 只敌人 · 保留战役存档</small>${icon('chevron')}</button>`
export function manual(tab,images,training,game,unlocked=false){
  const pulse=WEAPONS.pulse
  const item=(pic,title,body)=>`<div class="guideItem">${images[pic]?`<img src="${images[pic]}" alt="">`:pic.startsWith('0')?'<em>'+pic+'</em>':icon(pic)}<div><h3>${title}</h3><p>${body}</p></div></div>`
  const fieldNotes=([key,tiers])=>{
    const level=Math.max(0,...(game?.guns||[]).filter(b=>b.type===key).map(b=>b.level))
    const available=tiers.filter((pair,j)=>TIERS[j]<=level)
    const tower=TYPES[key]
    const title=item(key,tower.name+'　·　射程 '+tower.range+' 格',(tower.resource==='power'?'法术伤害':'物理伤害')+'。'+tower.desc)
    return title+(available.length?`<details class="upgradeGuide"><summary>${tower.name} · 已解锁特化</summary>${available.map((pair,j)=>`<h4>Lv. ${TIERS[j]}</h4>${pair.map(id=>item(id,SKILLS[id].name,SKILLS[id].desc)).join('')}`).join('')}</details>`:'')
  }
  const pages=[
    ()=>[
      item('01','守卫核心','用鼠标左键拖动平移，中键拖动旋转镜头，滚轮缩放。红线标出来袭路线，守住地图中央的核心。开采钛金矿并送往合金炉，可持续获得建造和维修所需的合金。'),
      item('02','铺设地下管线','选择地下管线或按 P 进入俯视。依次点矿机、合金炉和核心，也可分别拖出两段管线。按住 Shift 和鼠标左键拖动可平移地图。再按 P 返回原视角。'),
      item('03','部署机枪塔','沿红线架设机枪塔。再开采橙色赤铜矿，依次接通矿机、弹药厂和核心，机枪塔就能自动迎敌。蓝晶矿经发电站加工，可供电弧塔使用。'),
      item('04','探雾与扩张',`虫群从红色虚线标出的雾区来袭。沿路部署视野塔，找到虫巢，回收矩阵核心并升级基地。每波之间有 ${PREP} 秒整备，按 Enter 提前迎敌，每提前 60 秒奖励 50 合金，零头向下取整。按空格暂停后仍可建造、布墙和下达升级指令。恢复战斗后施工继续。`)
    ].join(''),
    ()=>[
      `<div class="oreAtlas">${Object.entries(ORES).map(([key,o])=>
       `<div style="--ore:${o.color}"><img alt="" src="${images[key]}"><b>${o.name}</b><small>${({iron:'加工弹药',crystal:'生产电能',titanium:'冶炼合金'})[key]}</small></div>`).join('')}</div>`,
      item('mine','采矿与供料','矿机滚筒对应矿色。管线连通后，矿机只向匹配的工厂送料。原料留在各厂，成品送回核心后全图共享。工厂基础周期为 2 秒，原料管线不超过 3 段可加速 25%。'),
      item('ammo','弹药厂　2 赤铜矿 → 12 弹药','机枪塔和榴弹炮共用弹药。管线中的货物已预留仓位。仓库能装下下一整批成品时，工厂会自动恢复生产。'),
      item('power','发电站　2 蓝晶矿 → 20 电能','电弧塔、磁轨炮和轨道打击共用电能。将成品送回核心后即可使用。'),
      item('foundry','合金炉　2 钛金矿 → 3 合金','击杀敌人、守住一波和回收补给箱也能获得合金。'),
      item('depot','扩展仓库　30 合金','放置后在右侧选择一种物资。多座仓库可叠加，升级核心可扩大仓容。矿石仓位分给对应的工厂，仍需铺管送料。'),
      item('core','核心基地','点击上方物资查看库存和运输情况。使用合金和矩阵核心升级基地，扩大仓储。矿机和工厂最高可比核心高两级。战术设施装甲随核心提升，每级增加 100 生命，上限 1000。'),
      item('upgrade','设施状态与升级','黄色叹号表示仓库已满，红色叹号表示其他被动停工，黄色圆点表示手动停机。生产设施升级耗时为当前等级乘 3 秒，完工后增加 10 生命上限。矿机和工厂施工期间暂停生产，前三级效率为 1、1.72、2.65 倍，之后每级增加基础效率的 93%。'),
      item('pipe','地下管线　1 合金 / 段','选生产设施里的地下管线或按 P。点选两端或拖动铺管，竖井上下两端都可选。按 R 更换拐角，按 X 拆管，按空余仓位返还合金。管线可穿过地形和建筑，交汇处相通，允许共用。断管时这条线路的在途物资会丢失。')
    ].join(''),
    ()=>[
      item('upgrade','防御塔升级与特化','防御塔每级增加 100 生命。每座塔独立累计击杀。第 1 级击杀 40 只就能立即免费晋升，之后每级多需 40 只。也可按 U 花合金升级，施工期间停火。第 3、6、10 级点击绿色箭头选取特化。'),
      ...Object.entries(BRANCHES).map(fieldNotes),
      item('wall','防护墙与迷宫','按住左键拖动预览，松开铺墙，Esc 取消。绕行格数按本波受影响最大的一路计算。封路或被占用的格子会自动跳过。按 X 后拖动可快速拆墙，拆墙按空余仓位返还合金。'),
      item('beacon','探索与补给','核心与视野塔的覆盖半径都是 6.5 格。沿雾边接力部署视野塔，即可探查更远的区域。点击补给箱回收矩阵核心、合金和弹药。'),
      item('charge','爆破单元　80 合金','点选已探明的岩石、废墟或水域，清出一格空地。爆破单元使用一次后消耗，管线保留。'),
      item('repair','维修站　70 合金','可架在防护墙上。3 架无人机在 4.5 格内抢修，每架每秒恢复 2 点生命。优先分头维修，多余的无人机支援生命值最低的设施。被摧毁的炮塔恢复生命后可以重新开火。'),
      item('core','核心抢修',`点选核心，每次最多恢复 ${REPAIR.amount} 耐久。首次消耗 ${REPAIR.base} 合金，此后每次多花 ${REPAIR.increment} 合金。维修冷却 ${REPAIR.cooldown} 秒。`),
      item('bolt','轨道打击',`交战时按 Z，点击视野内的目标。消耗 ${pulse.ammo} 弹药和 ${pulse.power} 电能，打击半径 ${pulse.radius} 格，造成 ${pulse.damage} 点无视双抗的伤害，冷却 ${pulse.cooldown} 秒。`)
    ].join(''),
    ()=>atlas(images)+'<p>每面盾代表一级抗性。盾牌越多，对应类型的攻击越难奏效。敌人生命随波次增长，点波次下方的情报查看本波数值。</p>',
    ()=>`<div class="shortcuts">${[
      ['移动镜头','W A S D / 左键拖动'],['缩放视角','滚轮 / 双指'],['旋转镜头','Q E / 中键拖动'],['回到基地','F'],
      ['垂直俯视 / 恢复倾角','Y'],['切换俯角','R / 中键上下拖动'],['观战模式','C'],['全局视角','B'],['快速定位','点击雷达'],
      ['布墙或铺管时转向','Alt + 左键拖动'],['布墙或铺管时移动','Shift + 左键拖动'],
      ['选择建筑','1 至 9、0'],['仓库 / 爆破 / 维修站','K / L / N'],['拆除选中建筑','Del'],['查看地块','左键'],['取消选择','右键 / Esc'],['连续建造','按住 Shift'],
      ['收起 / 展开设施','J'],['切换地下管线','P'],['铺管时换拐角','R'],['升级建筑','U'],['拆建筑 / 管线','X'],['轨道打击','Z'],['显示路线','V'],['切换网格','G'],['提前迎敌','Enter'],
      ['战术暂停','空格'],['切换倍速','T'],['切换音效','M'],['指挥手册','H']
    ].map(([a,b])=>`<span>${a}<kbd>${b}</kbd></span>`).join('')}</div><p class="note">${icon('info')}触控设备可轻触建筑、拖动地图、双指缩放，点击底部建造提示即可取消当前工具。</p>`
  ]
  return panelHeader('指挥手册','help')+`<div class="tabs">${['快速上手','工厂物流','防御部署','敌人图鉴','操作'].map((n,i)=>`<button class="${tab===i?'on':''}" data-manual="${i}">${n}</button>`).join('')}</div><div class="guide">${pages[tab]()}${tab===0&&unlocked&&!game?.teaching?drillButton(training):''}</div>`
}

export function settingsScreen(prefs,canSave,training,menu=false,academy=false){
  const box=(k,s)=>`<label class="settingRow">${s}<input type="checkbox" data-setting="${k}" ${prefs[k]?'checked':''}></label>`
  const slider=(k,s)=>`<label class="settingRow">${s}<input type="range" min="0" max="100" step="5" data-setting="${k}" value="${prefs[k]}"></label>`
  return panelHeader('系统设置','gear')+`<div class="content">
    <label class="settingRow">画面质量<select data-setting="quality">${[['auto','自动'],['high','精细 · 辉光与阴影'],['low','流畅 · 精简光影']].map(([k,l])=>`<option value="${k}" ${prefs.quality===k?'selected':''}>${l}</option>`).join('')}</select></label>
    ${box('grid','地表网格')+box('labels','矿脉标记')+box('reduced','减少粒子与动态效果')+box('sound','游戏声音')+slider('sfx','战斗与交互音量')+slider('music','环境音乐音量')}
    <p class="note">${icon('save')}${canSave?'游戏自动保存在当前浏览器。战役和教学关分别保存。':'当前浏览器禁用了本地存储，关闭页面会丢失进度。'}</p>
    ${menu||academy?'':drillButton(training)}
    <div class="modalActions"><button class="lightButton" id="fullscreen">${icon(document.fullscreenElement?'shrink':'expand')}${document.fullscreenElement?'退出全屏':'进入全屏'}</button>${training||menu?'':'<button class="lightButton danger" id="newGame">'+(academy?'重玩教学关':'重新开局')+'</button>'}</div>
    <div class="modalActions">${menu?'':'<button id="returnTitle" class="lightButton">返回主界面</button>'}<button id="resume" data-key="Esc" class="primary">${menu?'关闭设置':'返回游戏'}</button></div></div>`
}

export function resultScreen(g,training) {
  const win=g.phase==='victory'
  if(training)return `<div class="content result ${win?'':'loss'}">${icon(win?'shield':'bug')}
    <h2>${win?'演练成功':'演练结束'}</h2><p>终局防守演练已结束，战役进度已保留。</p>
    <div class="resultStats"><span><strong>${g.kills-training.kills}</strong>击退虫群</span>
    <span><strong>${g.hp}</strong>核心耐久</span><span><strong>${g.waveStreak}</strong>最高连击</span></div>
    <div class="modalActions"><button id="practice" class="lightButton">再来一次</button><button id="returnGame" class="primary">返回${training.menu?'主界面':'战役'}</button></div></div>`
  return `<div class="content result ${win?'':'loss'}">${icon(win?'shield':'bug')}
    <h2>${win?'防线坚守成功':'核心已失守'}</h2>
    <p>${win?'十五波虫潮已被击退，前哨基地恢复通讯。':'第 '+g.wave+' 波突破了防线。可返回本波开始前重新布防。'}</p>
    <div class="resultStats">
      <span><strong>${g.wave-(win?0:1)}</strong> 已守波次</span>
      <span><strong>${g.kills}</strong> 累计歼敌</span>
      <span><strong>${g.known.size} / 4</strong> 发现虫巢</span>
    </div>
    <div class="modalActions"><button id="returnLevels" class="lightButton">关卡选择</button><button id="newGame" class="lightButton">重新开局</button>
      ${win?'<button id="endless" class="primary">继续无尽模式</button>':'<button id="retry" class="primary">重试本波</button>'}</div></div>`
}
export const newScreen=lesson=>lesson?`<div class="content"><h3>重玩${lesson}？</h3><p>将重新开始本关，保留已解锁关卡和其他存档。</p><div class="modalActions"><button id="cancelNew" data-key="Esc" class="lightButton">取消</button><button id="confirmNew" class="primary">重玩教学关</button></div></div>`:`<div class="content"><h3>重新开始远征？</h3><p>开始战役后将覆盖本关存档，重新生成矿藏与外围地形。</p><div class="modalActions"><button id="cancelNew" data-key="Esc" class="lightButton">取消</button><button id="confirmNew" class="primary">重新开局</button></div></div>`
