import {fillTitle} from './title.js'
import {LESSON_NAMES} from './game/academy.js'
import {contactBadge,enemyCard,armorLine} from './foes.js'
import {guideCue,moveFocus} from './guide.js'
import {Signals,badgeHeight} from './signals.js'
import {layout,toolTip,buildingDetail,statusText,panelHeader,coreDetails,inventory,waveInfo,row,posStr,metal,strikePrice} from './layout.js'
import {manual,settingsScreen,resultScreen,newScreen} from './dialog.js'
import {radar} from './radar.js'
import {icon,stockIcon} from './icons.js'
import {objective} from './game/sim.js'
import {choicesFor} from './game/skills.js'
import {processor} from './game/pipes.js'
import {FIRST_PREP,PREP,earlyReward,CLEARABLE,DEPOT_SPACE,expandCapacity} from './game/data.js'
import {STOCK,ORES,TYPES,ORDER,BUGS,CORE,HOME,isBoss,isElite,TARGET_WAVE,MAX_HP,WEAPONS,X,Z,digits,clamp,CHAIN_TIME} from './game/data.js'

export const byId=id=>document.getElementById(id)
const txt=(id,v)=>{const n=byId(id),s=String(v);if(n.textContent!==s)n.textContent=s}
const html=(id,v)=>{const n=byId(id);if(n.dataset.rendered===v)return;n.dataset.rendered=v;n.innerHTML=v}
const hide=(id,value)=>{byId(id).hidden=!!value}
const flag=(id,cls,value)=>byId(id).classList.toggle(cls,!!value)
const iconForNotice={warn:'warning',success:'check',info:'info'}
const healthFraction=e=>clamp(e.hp/e.max,0,1)
const remaining=g=>Math.max(0,Math.ceil(g.nextIn-1e-7))
export class HUD{
  constructor(app){
    this.app=app
    this.root=byId('hud')
    this.root.innerHTML=layout(app.world.thumbnails)
    this.poll=0
    this.marks=[]
    this.signals=new Signals(byId('worldNotes'))
    this.bars=[]
    this.hulls=[]
    this.firstSeen=new WeakMap()
    this.previous={}
    this.tooltip=null
    this.resize()
  }
  resize() {
    const w=window.innerWidth,h=window.innerHeight
    // Keep the controls near native pixel pitch. Small screens get a condensed dock.
    let unit=Math.min(1.3,w/1400,h/832)
    if(unit<.83)unit=Math.max(.75,Math.min(.93,w/1145,h/760))
    if(w<860)unit=clamp(w/870,.68,.9)
    if(w<700&&w/h<1.08)unit=clamp(w/572,.568,.93)
    if(w/h>=1.08&&(w<1050||h<585))unit=Math.min(w/1160,h/615)
    this.scale=unit
    this.root.style.setProperty('--unit',unit)
    this.root.classList.toggle('tallTitle',w/h<.95)
    this.width=w/unit
    this.height=h/unit
    this.root.style.width=this.width+'px'
    this.root.style.height=this.height+'px'
    this.root.style.transform='scale('+unit+')'
    const available=this.width-(this.width<1130?89:this.width<1370?436:573)
    this.root.style.setProperty('--tile',Math.min(83,Math.floor(available/13))+'px')
    this.root.classList.toggle('compact',this.width<1370)
    this.root.classList.toggle('short',this.height<762)
    this.root.classList.toggle('narrow',this.width<1130)
    this.root.classList.toggle('portrait',this.width<770)
    this.root.classList.toggle('slimPass',this.width<770&&this.height<1120)
    this.root.classList.toggle('tiny',this.height<620)
    this.dismissTip()
  }
  get pinTop(){return this.width<770?158:99}
  // Fit the initial survey once, before handing over camera control. In
  // particular, a randomly placed titanium vein can land behind the dock.
  frameStart(){
    const {world:w,game:g}=this.app
    if(g.teaching)return w.passView(this.scale)
    w.center()
    if(g.classic||g.wave||g.buildings.size)return
    const deposits=[]
    for(let i=0;i<g.terrain.length;i++){
      if(g.seen[i]&&ORES[g.terrain[i]])deposits.push(w.project(X(i),0,Z(i)))
    }
    const rect=id=>byId(id).getBoundingClientRect()
    const threat=rect('threat')
    const ceiling=this.app.prefs.labels?this.pinTop*this.scale:rect('top').bottom
    const lower=['tools','dockToggle','utilities','radarShell'].map(rect)
    const cx=w.width/2,cy=w.height/2
    for(let j=0;j<=20;j++){
      const zoom=1-.02*j,s=w.scale*zoom,margin=.51*s
      let low=-.23*cy,high=.23*cy
      for(const p of deposits){
        const x=cx+(p.x-cx)*zoom,y=cy+(p.y-cy)*zoom
        const overlaps=box=>box.width>0&&x+margin>box.left&&x-margin<box.right
        const top=overlaps(threat)?threat.bottom:ceiling
        low=Math.max(low,top+s*.91+13*this.scale-y)
        for(const box of lower)if(overlaps(box))high=Math.min(high,box.top-margin-y)
      }
      if(low>high)continue
      w.zoom=zoom
      w.cameraUpdate()
      w.pan(0,-clamp(0,low,high))
      break
    }
  }
  update(force=false){
    const a=this.app,g=a.game,w=a.world,s=a.prefs
    this.root.classList.toggle('menu',a.inMenu)
    hide('titleScreen',!a.inMenu)
    if(a.inMenu){
      this.root.classList.toggle('watch',false)
      this.root.classList.remove('intro','underground','paused','bossActive')
      this.mapFocus=null
      this.root.classList.toggle('reduced',s.reduced)
      document.body.classList.remove('noCursor')
      if(force)fillTitle(a)
      return
    }
    const now=performance.now()
    const poll=force||now-this.poll>133
    if(poll){
      this.poll=now
      this.root.classList.toggle('watch',a.watch)
      this.root.classList.toggle('underground',a.underground)
      this.root.classList.toggle('dockHidden',s.dockHidden)
      this.root.classList.toggle('reduced',s.reduced)
      this.root.classList.toggle('intro',g.teaching)
      this.root.classList.toggle('secondCourse',g.mode==='range')
      byId('tools').inert=!!s.dockHidden
      byId('dockToggle').setAttribute('aria-expanded',String(!s.dockHidden))
      html('dockToggle',icon(s.dockHidden?'up':'down')+(s.dockHidden?'展开设施':'收起设施'))
      hide('pipeCancel',!a.underground)
      if(a.watch){
        const quiet=now-a.lastMotion>2650
        this.root.classList.toggle('quiet',quiet)
        document.body.classList.toggle('noCursor',quiet&&!a.modal)
        html('watchPause',icon(a.paused?'play':'pause'))
        txt('watchHealth',g.hp+' / '+MAX_HP)
        txt('watchSpeed',a.speed+'×')
        txt('watchWave',g.teaching&&g.phase!=='combat'?objective(g).title:'第 '+g.plan.wave+' 波'+(g.phase==='combat'?'　剩余 '+(g.plan.count-g.spawned+g.enemies.length):'　'+remaining(g)+' 秒后入侵'))
        return
      }
      document.body.classList.remove('noCursor')
      this.root.classList.toggle('paused',a.paused)
      hide('pauseNote',!a.paused||!!a.modal||g.ended)
      html('pause',icon(a.paused?'play':'pause'))
      html('sound',icon(s.sound?'audio':'mute'))
      txt('speedValue',a.speed+'×')
      flag('speed','fast',a.speed>1)
      flag('paths','on',s.paths)
      flag('topView','active',w.topView)
      const top=byId('topView')
      top.setAttribute('aria-pressed',String(w.topView))
      const caption=top.querySelector('b')
      const label=w.topView?'还原':'俯视'
      if(caption.textContent!==label)caption.textContent=label
      flag('sell','active',a.tool==='sell')
      byId('sell').disabled=!g.canDismantle
      flag('orbital','active',a.tool==='pulse')
      flag('orbital','empty',!!g.strikeIssue())
      flag('orbital','lowAmmo',g.stock.ammo<WEAPONS.pulse.ammo)
      flag('orbital','lowPower',g.stock.power<WEAPONS.pulse.power)
      byId('paths').setAttribute('aria-pressed',s.paths)
      html('strikeInfo',g.strikeCD>0?'冷却 '+Math.ceil(g.strikeCD)+' 秒':strikePrice)
      this.stocks(g)
      this.wave(g)
      const tutorial=g.teaching
      let goal=tutorial?objective(g):{}
      this.cue=guideCue(a,goal)
      if(g.guidePending)goal={title:this.cue?.title??goal.title}
      hide('mission',!this.cue&&!a.training)
      hide('passStatus',!tutorial)
      if(tutorial){
        txt('passName',LESSON_NAMES[g.mode])
        txt('passNumber',g.mode==='range'?'教学 02':'教学 01')
        txt('passWave','第 '+g.plan.wave+' / 3 波')
      }
      hide('guideSkip',!tutorial)
      hide('guideAdvance',!this.cue?.advance)
      const alert=!!this.cue?.alert
      flag('mission','radio',tutorial)
      byId('missionHead').tabIndex=byId('objective').tabIndex=tutorial?-1:0
      flag('mission','distress',alert)
      hide('tutorial',!tutorial)
      txt('missionLabel',tutorial?'岚 · 工程副官':'终局演练')
      flag('pipeLayer','recommended',tutorial&&goal.tool==='pipe'&&!a.underground)
      flag('pipeLayer','active',a.underground)
      flag('pipeLayer','locked',tutorial&&goal.tool!=='pipe'&&!a.underground)
      flag('pipeLayer','expensive',g.stock.metal<1)
      byId('pipeLayer').setAttribute('aria-pressed',String(a.underground))
      if(this.cue){
        txt('missionTitle',goal.title)
        html('missionText',this.cue.text.replace(/「([^」]+)」/g,'<em>$1</em>'))
        txt('stage',alert?'紧急通讯':'频道 01')
      }else if(a.training){
        txt('missionTitle','四面防线')
        html('missionText','已击退 '+(g.kills-a.training.kills)+' / 640　·　点击返回'+(a.training.menu?'主界面':'战役'))
        txt('stage','')
      }else{
        txt('missionTitle','')
        html('missionText','')
        txt('stage','')
      }
      html('foldArrow',tutorial?'':icon(s.folded?'down':'up'))
      hide('objective',!tutorial&&s.folded)
      html('sector',icon('locator')+' '+({academy:'北境隘口',range:'双脊峡谷',campaign:'灰烬盆地',dunes:'赤砂荒原'}[g.mode])+' <em>'+(g.desert?'08':'07')+'</em>')
      this.root.querySelector('.group-1').hidden=!g.loadout.towers.length
      for(const key of ORDER){
        const id='card-'+key
        hide(id,!g.equipped(key))
        flag(id,'locked',tutorial&&goal.tool!==key)
        flag(id,'expensive',TYPES[key].cost>g.stock.metal)
        flag(id,'active',a.tool===key)
        flag(id,'recommended',tutorial&&!a.tool&&goal.tool===key)
        byId(id).setAttribute('aria-pressed',a.tool===key)
      }
      txt('health',g.hp+' / '+MAX_HP)
      txt('coreLevel','Lv.'+g.coreLevel)
      byId('hpFill').style.width=(g.hp/MAX_HP*100)+'%'
      byId('hpFill').style.background=g.hp<400?'var(--red)':''
      this.inspect()
      const pending=g.ended?[]:a.progress.pending(g)
      const pendingKey=pending.join(',')
      if(this.pendingKey!==pendingKey){
        byId('contacts').innerHTML=pending.map(key=>contactBadge(key,w.thumbnails)).join('')
        this.pendingKey=pendingKey
      }
      hide('contacts',!pending.length||!!a.modal||a.underground)
      flag('contacts','noWave',byId('threat').hidden)
      this.active()
      if(this.tooltip?.dataset.stock||this.tooltip?.dataset.tool)this.showTip(this.tooltip)
    }
    if(a.watch)return
    if(!g.teaching)radar(byId('minimap'),w,g,byId('radarPlate'),s.paths)
    moveFocus(this)
    if(a.underground){
      hide('pointerTip',true)
      hide('streak',true)
      this.pipePanel(a)
      this.anchors(w,g,a)
      return
    }
    const chain=g.streak
    hide('streak',chain<6)
    if(chain>=6){
      if(chain!==this.previous.chain){
        txt('chainCount',chain)
        flag('streak','fire',chain>=25)
        if(!s.reduced&&Math.floor(chain/10)>Math.floor((this.previous.chain||0)/10)){
          byId('chainCount').animate([{transform:'scale(1.3)'},{transform:'scale(1)'}],{duration:194,easing:'ease-out'})
        }
      }
      byId('chainTime').style.transform='scaleX('+(1-(g.time-g.lastKill)/CHAIN_TIME)+')'
    }
    this.previous.chain=chain
    this.anchors(w,g,a)
    this.pointerHint(a)
  }
  pipePanel(a){
    const p=a.preview,g=a.game,anchor=a.pipeAnchor??a.drag?.pipeStart
    const selected=g.buildings.get(anchor)
    const title=selected&&TYPES[selected.type].group===0?TYPES[selected.type].name:CORE.includes(anchor)?'核心':anchor!=null?'管线节点':''
    const action=a.erasing?'拆管':'铺设'
    const msg=a.erasing?'沿已有管线选取两端':anchor!=null?'选择终点':'点选两端或拖动铺设'
    const target=selected?.type==='mine'?'点选'+TYPES[processor[selected.output]].name:TYPES[selected?.type]?.input?'点选核心':''
    txt('pipeHint',p?.error||(a.erasing?msg:title?title+'　→　'+(target||msg):msg))
    txt('pipeCost',p&&!p.error?action+' '+p.changes.length+' 段　'+(p.price<0?'最多 +':p.price>0?'−':'')+Math.abs(p.price)+' 合金':a.erasing?'按空余仓位返还':'1 合金 / 段')
    flag('pipeHint','invalid',!!p?.error)
    flag('pipeRemove','active',a.erasing)
    flag('pipeBend','vertical',a.vertical)
    byId('pipeCancel').setAttribute('aria-label',anchor!=null?'取消管线起点':'返回地表')
  }
  stocks(g) {
    const rates={metal:g.salvaging?1:0,iron:0,crystal:0,titanium:0,ammo:0,power:0}
    const waiting=new Set()
    for(const b of g.plants){
      const state=g.status(b)
      if(state==='full')waiting.add(b.output)
      if(state!=='running')continue
      rates[b.output]+=b.amount/b.cycle
    }
    for(const k of Object.keys(STOCK)){
      const n=Math.floor(g.stock[k])
      txt('amount-'+k,n)
      txt('cap-'+k,g.cap[k])
      const item=byId('amount-'+k).closest('.stock')
      item.classList.toggle('long',n>=1000||g.cap[k]>=1000)
      const full=g.cap[k]>0&&n>=g.cap[k]
      const blocked=waiting.has(k)&&!rates[k]
      item.classList.toggle('full',full||blocked)
      const rate=(+rates[k].toFixed(1)).toString()
      txt('rate-'+k,full?'满仓':blocked?'待腾仓':rates[k]?'+'+rate+'/s':'')
      flag('rate-'+k,'full',full||blocked)
    }
    txt('amount-matrix',g.matrices)
    const ready=g.matrices>0&&g.stock.metal>=g.coreCost
    flag('coreAccess','ready',ready)
    byId('coreAccess').dataset.hint=ready?'核心可升级 · 点击查看':'矩阵核心 · 点击管理核心基地'
  }
  wave(g){
    const boss=g.phase==='combat'&&(g.plan.mix.boss||g.plan.mix.devourer)&&g.enemies.find(e=>isBoss(e.type)&&e.hp>0)
    const bar=byId('bossBar')
    if(boss){
      const hp=Math.ceil(boss.hp),ratio=healthFraction(boss)
      if(bar.dataset.boss!==boss.type){
        const def=BUGS[boss.type]
        bar.dataset.boss=boss.type
        bar.setAttribute('aria-label',def.name+'生命')
        bar.querySelector('img').src=this.app.world.thumbnails[boss.type]
        bar.querySelector('strong').textContent=def.name
        html('bossResist',armorLine(def))
      }
      const gate=g.nests.find(n=>n.i===boss.gate)
      const target=g.buildings.get(boss.lock)
      txt('bossBearing',target?'锁定'+TYPES[target.type].name+' · '+Math.ceil(boss.pulseIn)+'s':(gate?gate.dir+'侧':'')+(g.visible(boss)?'':' · 雾区'))
      txt('bossHealth',hp+' / '+boss.max)
      txt('bossPercent',Math.ceil(100*ratio)+'%')
      bar.setAttribute('aria-valuemax',boss.max)
      bar.setAttribute('aria-valuenow',hp)
      byId('bossFill').style.transform=byId('bossLag').style.transform='scaleX('+ratio+')'
    }
    bar.hidden=!boss
    this.root.classList.toggle('bossActive',!!boss)
    const tutorial=g.teaching&&g.phase!=='combat'
    hide('threat',tutorial)
    if(tutorial)return
    const combat=g.phase==='combat'
    const plan=g.plan
    txt('wave',digits(plan.wave))
    txt('maxWave',g.endless?' / ∞':' / '+(g.teaching?3:TARGET_WAVE))
    const secs=remaining(g)
    txt('phase',combat?'交战中':'入侵倒计时')
    txt('arrival',digits(Math.floor(secs/60))+':'+digits(secs%60))
    if(!combat)txt('earlyBonus','+'+Number(Math.min(earlyReward(g.nextIn),g.freeSpace('metal')).toFixed(2)))
    flag('threat','urgent',!combat&&secs<=10)
    byId('prepFill').style.transform='scaleX('+clamp(g.nextIn/(g.wave?PREP:FIRST_PREP),0,1)+')'
    byId('startWave').disabled=this.app.paused
    const direction=g.teaching?'北侧来袭':['','西侧来袭','西、北两侧','三面来袭','四面来袭'][plan.sources.length]
    const names=Object.keys(plan.mix)
    const who=names.length===1?BUGS[names[0]].name:plan.mix.devourer?'沙暴虫潮':plan.mix.boss?'终局虫潮':plan.mix.worm?'沙虫波次':plan.mix.queen?'巢母波次':'混合虫群'
    html('foe','<span>'+icon('compass')+direction+'</span><span>'+who+' <b>× '+plan.count+'</b></span>')
    flag('threat','combat',combat)
    hide('waveActions',combat)
    hide('waveProgress',!combat)
    if(combat){
      const left=plan.count-g.spawned+g.enemies.length
      byId('waveFill').style.width=100*left/plan.count+'%'
      txt('waveStatus','剩余敌人　'+left+' / '+plan.count)
    }
  }
  active(){
    const a=this.app,t=a.tool
    hide('activeTool',!t||!!a.modal)
    if(!t) return
    const name=TYPES[t]?.name|| (t==='sell'?'拆除模式':'轨道打击')
    const short=this.width<780
    const wall=a.preview?.filled
    const guidance=wall?('预铺 '+wall.length+' 格　·　'+a.preview.price+' 合金'+(a.preview.detour?'　·　绕行 +'+a.preview.detour+' 格':'')+(a.preview.skipped.length?'　·　跳过 '+a.preview.skipped.length+' 格':'')):short?'点击取消':({
      mine:'点击矿脉部署',ammo:'接通赤铜矿机 · 3 段内加速',power:'接通晶矿机 · 3 段内加速',foundry:'接通钛金矿机 · 3 段内加速',
      sell:'点击回收 · 拖动可连续拆墙',pulse:a.paused?'恢复战斗后可发射':'选择目标区域',wall:'左键拖动布墙 · Shift + 左键平移',
      beacon:'在已照亮的边缘接力探索',depot:'建成后选择一种物资扩容',charge:'选一格岩石、水域或废墟',repair:'可架在防护墙上 · 半径 4.5 格'
    })[t]||'点击部署 · 按住 Shift 连续建造'
    html('activeTool','<b>'+name+'</b> '+guidance+icon('close'))
  }
  inspect(){
    const a=this.app,g=a.game,i=a.selected
    const el=byId('inspect')
    let s='',parts=null
    if(a.panel==='inventory')s=inventory(g)
    else if(a.panel==='wave')s=waveInfo(g)
    else if(i===HOME)parts=coreDetails(g,a.world.thumbnails)
    else if(i!=null){
      const b=g.buildings.get(i)
      const type=g.terrain[i],ore=ORES[type],terrain=g.terrainInfo[type]
      if(b)parts=buildingDetail(g,b,a.world.thumbnails)
      else if(ore){
        s=panelHeader(ore.name,'factory')+'<div class="body">'+row('矿脉坐标',posStr(i))+row('基础产出',ore.amount+' '+STOCK[ore.product].name+' / '+ore.cycle+' 秒')+'<p>'+ore.use+'。矿藏可持续开采。</p><button class="lightButton" id="placeMine">'+icon('plus')+' 建造采矿机 '+metal(TYPES.mine.cost)+'</button></div>'
      }
      else if(terrain) {
        s=panelHeader(terrain.name,type==='nest'?'bug':'info')+'<div class="body">'+row('地块坐标',posStr(i))+'<p>'+terrain.desc+'</p>'
        if(type==='nest') {
          const n=g.nests.find(v=>v.i===i)
          s+=row('激活波次','第 '+n.start+' 波')+row('进攻距离',g.field[i]+' 格')
        }
        if(g.equipped('charge')&&CLEARABLE.includes(type))s+='<button id="placeCharge" class="lightButton">'+icon('target')+' 爆破清理 '+metal(TYPES.charge.cost)+'</button>'
        s+='</div>'
      }
    }
    el.hidden=!(s||parts)
    el.classList.toggle('machine',!!parts)
    el.classList.toggle('corePanel',i===HOME)
    const inspected=g.buildings.get(i)
    const tower=!!TYPES[inspected?.type]?.resource
    if(g.guidePending&&tower&&choicesFor(inspected).length)el.hidden=true
    el.classList.toggle('tower',tower)
    el.classList.toggle('choosing',tower&&!!choicesFor(inspected).length)
    if(el.matches(':active')||el.querySelector(':active'))return
    const key=String(i)+':'+a.panel+':'+choicesFor(inspected).length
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
    }else if(s!==this.lastPanel){
      const y=key===this.panelKey?el.scrollTop:0
      el.innerHTML=s
      el.scrollTop=y
      this.lastPanel=s
    }
    this.panelKey=key
  }
  anchors(w,g,a){
    const at=(el,x,y,z,extra=0,inset=0)=>{
      const p=w.project(x,y,z)
      el.style.left=clamp(p.x/this.scale,inset,this.width-inset)+'px'
      el.style.top=p.y/this.scale-extra+'px'
      el.hidden=p.x<0||p.x>w.width||p.y<(91+extra)*this.scale||p.y>w.height
    }
    const core=byId('reactorTag')
    at(core,0,3.54,0,9+Math.max(0,1.84-3.54*w.up.y)*w.scale/this.scale,102)
    // In short landscape windows the reactor plate can cover a starting
    // vein. The reactor itself remains selectable before the first wave.
    const shortStart=!g.wave&&this.height<680
    if(g.teaching||shortStart||w.zoom<.71||a.tool||this.cue?.target===HOME||a.selected===HOME||this.width<770||a.underground)core.hidden=true
    // Measure in HUD coordinates instead of forcing DOM layout during orbit.
    // Reserve the reactor bar first, then lift closely aligned resource tags.
    const occupied=core.hidden?[]:[{x:parseFloat(core.style.left),y:parseFloat(core.style.top),half:103,h:47}]
    this.signals.place(this,g,w,a,occupied)
    let num=0
    const pin=(i,y,label,color,warn=false)=>{
      const x=X(i),z=Z(i)
      if(!w.onScreen(x,z,1))return
      const point=w.project(x,y,z)
      if(point.x<0||point.x>w.width)return
      const half=16+label.length*6.5
      const px=clamp(point.x/this.scale,half+3,this.width-half-3)
      const base=point.y/this.scale-13-Math.max(0,.61-y*w.up.y)*w.scale/this.scale
      let py=base
      const nav=this.pinTop
      for(let k=0;k<3;k++){
        const overlap=occupied.find(o=>Math.abs(o.x-px)<o.half+half+4&&py>o.y-o.h-3&&py-26<o.y+3)
        if(!overlap)break
        py=overlap.y-overlap.h-4
      }
      if(py<nav||base-py>74||py>this.height) return
      occupied.push({x:px,y:py,half,h:26})
      let el=this.marks[num]
      if(!el) {
        el=document.createElement('div')
        byId('worldNotes').appendChild(el)
        this.marks.push(el)
      }
      num++
      const cls='pin'+(warn?' warn':'')
      if(el.className!==cls)el.className=cls
      if(el.textContent!==label)el.textContent=label
      el.style.setProperty('--pin',color)
      el.style.left=px+'px'
      el.style.top=py+'px'
      el.style.setProperty('--lead',Math.min(42,base-py+9)+'px')
      el.style.setProperty('--lead-x',clamp(point.x/this.scale-px,8-half,half-8)+'px')
      el.hidden=false
    }
    for(const b of g.buildings.values()){
      if(b.hp>0&&b.upgrade&&g.seen[b.i])pin(b.i,1.47,'升级 '+(Math.ceil(b.upgrade.remaining*10)/10).toFixed(1)+' s','#ffca6a')
    }
    if(a.underground){
      for(const b of g.plants){
        if(g.teaching||!g.seen[b.i]||(b.upgrade&&b.hp>0)||this.cue?.target===b.i)continue
        const active=b.i===a.pipeAnchor||b.i===a.hover
        if(!active&&w.zoom<.58)continue
        const mine=b.type==='mine'
        const title=mine?ORES[g.terrain[b.i]].name+'机':TYPES[b.type].name
        const ok=mine?b.linked:b.route.length&&b.fed
        const st=b.hp<=0?'已摧毁':b.off?'停机':ok?'已接通':mine?(b.route.length?'已供料':'待接厂'):!b.route.length?'待回传':'待供料'
        const name=title+(active?' · '+st:'')
        pin(b.i,1.27,name,b.hp<=0?'#ff725c':b.off?'#9cb7c9':ok||mine&&b.route.length?'#7dffbf':'#ffca80')
      }
      if(!g.teaching&&this.cue?.target!==HOME)pin(HOME,3.23,'核心基地','#83efff')
    }else if(w.zoom>.64){
      for(const {i,type} of w.sources){
        if(i===a.selected||i===this.cue?.target) continue
        if(type==='nest')pin(i,1.47,'虫巢 '+g.nests.find(n=>n.i===i).code,'#ff6346',true)
        if(ORES[type]&&(a.tool==='mine'||(a.prefs.labels&&!a.tool&&g.phase!=='combat'))){
          const ore=ORES[type]
          pin(i,type==='iron'?1.21:1.514,ore.name,ore.color)
        }
      }
    }
    for(let j=num;j<this.marks.length;j++)this.marks[j].hidden=true
    let count=0
    if(!a.underground)for(const b of g.buildings.values()){
      if(!g.seen[b.i]||!w.onScreen(X(b.i),Z(b.i)))continue
      const part=b.hp<b.maxHp?b:b.wall&&b.wall.hp<b.wall.maxHp?b.wall:null
      if(!part)continue
      let bar=this.hulls[count++]
      if(!bar){
        bar=document.createElement('div')
        bar.className='hullHP'
        bar.appendChild(document.createElement('i'))
        byId('worldNotes').appendChild(bar)
        this.hulls.push(bar)
      }
      at(bar,X(b.i),badgeHeight(b),Z(b.i),8)
      const fraction=part.hp/part.maxHp
      bar.firstChild.style.transform='scaleX('+fraction+')'
      bar.firstChild.style.background=fraction<.3?'#ff735a':fraction<.6?'#ffcd58':'#64ffb5'
    }
    for(let j=count;j<this.hulls.length;j++)this.hulls[j].hidden=true
    let m=0
    for(const e of g.enemies){
      if(!g.visible(e)||!w.onScreen(e.x,e.z))continue
      // Show full bars on arrival. In large swarms, keep the field readable
      // by dropping undamaged ordinary units after their first visible second.
      if(!g.teaching&&e.hp>=e.max&&!isElite(e.type)&&!isBoss(e.type)){
        if(!this.firstSeen.has(e))this.firstSeen.set(e,g.time)
        if(g.time-this.firstSeen.get(e)>1)continue
      }
      let bar=this.bars[m]
      if(!bar){
        bar=document.createElement('div')
        bar.appendChild(document.createElement('i'))
        byId('worldNotes').appendChild(bar)
        this.bars.push(bar)
      }
      m++
      bar.className='mobHP'+(isElite(e.type)?' elite':isBoss(e.type)?' boss':'')
      at(bar,e.x,(isBoss(e.type)?.79:.536)*BUGS[e.type].size,e.z,4)
      // Bars are pooled across enemies and waves. Replace the fill on the
      // same frame as the position, without animating from the previous owner.
      bar.firstChild.style.width=100*healthFraction(e)+'%'
    }
    for(let j=m;j<this.bars.length;j++)this.bars[j].hidden=true
  }
  pointerHint(app) {
    const p=app.pointer,g=app.game,i=app.hover,t=app.tool
    const el=byId('pointerTip')
    if(g.teaching&&(!app.preview?.error||i===this.cue?.target)||i==null||!p||p.touch||(app.drag&&!app.drag.wallPath)||app.modal||(!t&&performance.now()-app.lastMotion>1900)){el.hidden=true;return}
    let text='',cls=''
    if(t){
      if(app.preview?.error){text=app.preview.error;cls='error'}
      else if(app.preview?.skipped?.includes(i)){text=app.preview.reason;cls='error'}
      else if(t==='wall'&&app.preview){
        const w=app.preview
        text=(w.filled?'松开铺设 '+w.filled.length+' 格 · '+w.price+' 合金':'拖动连续布墙')
        if(w.detour){text+=' · 绕行 +'+w.detour+' 格';cls='good'}
      }
      else if(t==='sell'){
        const b=g.buildings.get(i)
        if(b)text='拆除 '+TYPES[b.type].name+'　最多 +'+g.refund(b)+' 合金'
      }else if(t==='charge'){
        text='清理'+g.terrainInfo[g.terrain[i]].name+'　−'+TYPES.charge.cost+' 合金'
        cls='good'
      }else if(t==='mine'&&ORES[g.terrain[i]]){
        const ore=ORES[g.terrain[i]]
        text=ore.name+' → '+TYPES[processor[ore.product]].name
        cls='good'
      }else if(TYPES[t]?.input)text='建成后按 P 铺管 · 矿机 → 工厂 → 核心'
    }else if(g.seen[i]&&i!==app.selected) {
      const b=g.buildings.get(i)
      if(b){
        const normal=['running','ready','cool','online'].includes(g.status(b))
        const action=b.cargo?STOCK[b.cargo].name+' +'+expandCapacity(DEPOT_SPACE[b.cargo],g.coreLevel):
          choicesFor(b).length?'选择特化':normal?'点击管理':statusText(g,b)
        text=TYPES[b.type].name+(TYPES[b.type].group===2?'':'  Lv.'+b.level)+'　·　'+action
      }
      else if(ORES[g.terrain[i]])text=ORES[g.terrain[i]].name+'　·　点击开采'
      else if(g.terrain[i]==='cache')text='遗落补给箱　·　回收矩阵核心、合金和弹药'
      else if(g.terrain[i])text=g.terrainInfo[g.terrain[i]].name
      else if(CORE.includes(i))text='核心基地 Lv.'+g.coreLevel+'　·　升级与修复'
    }else if(!g.seen[i])text='战争迷雾'
    el.hidden=!text
    if(!text)return
    txt('pointerTip',text)
    el.className=cls
    el.style.left=clamp(p.x/this.scale+17,8,this.width-el.offsetWidth-12)+'px'
    el.style.top=clamp(p.y/this.scale+21,8,this.height-el.offsetHeight-8)+'px'
  }
  showTip(btn) {
    if(!btn||this.app.modal||!btn.isConnected)return this.dismissTip()
    if(this.cue?.target===btn.id)return this.dismissTip()
    const {tool,hint,key,stock}=btn.dataset
    if(!tool&&!hint&&!stock)return this.dismissTip()
    this.tooltip=btn
    const t=byId('tooltip')
    t.hidden=false
    t.classList.toggle('detail',!!(tool||stock))
    let s=''
    if(tool)s=toolTip(tool,this.app.game)
    else if(stock) {
      const cfg=STOCK[stock],g=this.app.game
      s=`<h3>${stockIcon(stock)}${cfg.name}</h3><p>${cfg.info}</p><div class="attrib">库存 ${Math.floor(g.stock[stock])} / ${g.cap[stock]}　·　在途 ${g.transit[stock]}　·　点击查看物流</div>`
    }
    else s=hint+(key?'<kbd>'+key+'</kbd>':'')
    if(s!==this.tipHTML){t.innerHTML=s;this.tipHTML=s}
    const rect=btn.getBoundingClientRect()
    const l=(rect.left+rect.width*.5)/this.scale-t.offsetWidth*.5
    const y=rect.top/this.scale-t.offsetHeight-12
    t.style.left=clamp(l,10,this.width-t.offsetWidth-10)+'px'
    t.style.top=(y>50?y:rect.bottom/this.scale+10)+'px'
  }
  dismissTip() {
    this.tooltip=null
    hide('tooltip',true)
  }
  notify(text,kind='info',duration=2300) {
    const log=byId('notifications')
    if(log.lastElementChild?.textContent===text)return
    const el=document.createElement('div')
    el.className='notice '+kind
    el.innerHTML=icon(iconForNotice[kind])
    el.append(text)
    log.appendChild(el)
    if(log.childElementCount>3)log.firstChild.remove()
    setTimeout(()=>el.remove(),duration)
  }
  dialog(name,page=0) {
    const a=this.app
    a.modal=name
    this.dismissTip()
    const el=byId('modal')
    el.hidden=!name
    const card=el.firstElementChild
    card.className=name==='manual'?'manual':name==='enemy'?'enemyCard':''
    if(!name){card.innerHTML='';return}
    card.innerHTML=name==='settings'?settingsScreen(a.prefs,a.storage,a.training,a.inMenu,a.game.teaching):
      name==='manual'?manual(page,a.world.thumbnails,a.training,a.inMenu?a.campaign:a.game,a.progress.allowed('campaign')):
      name==='enemy'?enemyCard(page,a):
      name==='result'?resultScreen(a.game,a.training):newScreen(LESSON_NAMES[a.game.mode])
    card.scrollTop=0
  }
}
