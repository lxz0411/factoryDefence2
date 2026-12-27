import {fillTitle} from './title.js'
import {contactBadge} from './foes.js'
import {notice} from './ui/model/messages.js'
import {pipeReadout,activeTool,dockReadout} from './ui/model/placement.js'
import {keys} from './ui/model/controls.js'
import {showRadio} from './ui/view/radio.js'
import {tutorialReadout} from './ui/model/tutorial.js'
import {moveFocus} from './ui/view/focus.js'
import {Signals,badgeHeight} from './signals.js'
import {layout,toolTip,strikePrice} from './layout.js'
import {statusText} from './ui/model/inspection.js'
import {Inspector} from './ui/view/inspection.js'
import {DialogView} from './dialog.js'
import {radar} from './radar.js'
import {icon,stockIcon} from './icons.js'
import {choicesFor} from './game/skills.js'
import {processor} from './game/pipes.js'
import {DEPOT_SPACE,expandCapacity} from './game/data.js'
import {STOCK,ORES,TYPES,BUGS,CORE,HOME,isBoss,isElite,MAX_HP,X,Z,clamp,CHAIN_TIME} from './game/data.js'

import {byId,txt,html,flag,hide} from './ui/view/dom.js'
import {strikeReadout,watchCaption,healthFraction,waveReadout,bossReadout,stockReadout} from './ui/model/battle.js'
import {showWave,showBoss,showStocks,showStrike,showDock} from './ui/view/instruments.js'

const iconForNotice={warn:'warning',success:'check',info:'info'}
export class HUD{
  constructor(model,world){
    this.model=model
    this.world=world
    this.root=byId('hud')
    this.root.innerHTML=layout(world.thumbnails)
    this.dialogs=new DialogView(byId('modal'),world)
    this.inspector=new Inspector(byId('inspect'),world.thumbnails)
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
    const w=this.world,g=this.model.game
    if(g.teaching)return w.passView(this.scale)
    w.center()
    if(g.classic||g.wave||g.buildings.size)return
    const deposits=[]
    for(let i=0;i<g.terrain.length;i++){
      if(g.seen[i]&&ORES[g.terrain[i]])deposits.push(w.project(X(i),0,Z(i)))
    }
    const rect=id=>byId(id).getBoundingClientRect()
    const threat=rect('threat')
    const ceiling=this.model.prefs.labels?this.pinTop*this.scale:rect('top').bottom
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
    const a=this.model,g=a.game,w=this.world,s=a.prefs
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
        txt('watchWave',watchCaption(g))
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
      showStrike(strikeReadout(a),strikePrice)
      byId('paths').setAttribute('aria-pressed',s.paths)
      showStocks(stockReadout(g),g.matrices,g.matrices>0&&g.stock.metal>=g.coreCost)
      showBoss(bossReadout(g),w.thumbnails)
      showWave(waveReadout(g),a.paused)
      const radio=tutorialReadout(a)
      this.cue=radio.line
      showRadio(radio,a)
      const px=a.hover==null?Math.round(w.focusX):X(a.hover)
      const pz=a.hover==null?Math.round(w.focusZ):Z(a.hover)
      txt('focusCoords','X '+px+'　Z '+pz)
      this.root.querySelector('.group-1').hidden=!g.loadout.towers.length
      showDock(dockReadout(a,radio))
      txt('health',g.hp+' / '+MAX_HP)
      txt('coreLevel','Lv.'+g.coreLevel)
      byId('hpFill').style.width=(g.hp/MAX_HP*100)+'%'
      byId('hpFill').style.background=g.hp<MAX_HP*.4?'var(--red)':''
      this.inspector.render(a)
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
    const panel=pipeReadout(a)
    txt('pipeHint',panel.hint)
    txt('pipeCost',panel.price)
    flag('pipeHint','invalid',panel.invalid)
    flag('pipeRemove','active',panel.erasing)
    flag('pipeBend','vertical',panel.vertical)
    byId('pipeCancel').setAttribute('aria-label',panel.cancel)
  }
  active(){
    const state=activeTool(this.model,this.width<780)
    hide('activeTool',!state)
    if(state)html('activeTool','<b>'+state.name+'</b> '+state.guidance+icon('close'))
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
      }else if(TYPES[t]?.input)text='建成后按 '+keys.pipeLayer+' 铺管 · 矿机 → 工厂 → 核心'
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
    if(!btn||this.model.modal||!btn.isConnected)return this.dismissTip()
    if(this.cue?.target===btn.id)return this.dismissTip()
    const {tool,hint,key,stock}=btn.dataset
    if(!tool&&!hint&&!stock)return this.dismissTip()
    this.tooltip=btn
    const t=byId('tooltip')
    t.hidden=false
    t.classList.toggle('detail',!!(tool||stock))
    let s=''
    if(tool)s=toolTip(tool,this.model.game)
    else if(stock) {
      const cfg=STOCK[stock],g=this.model.game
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
  notice(id,values){this.notify(...notice(id,values))}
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
  resetView(){
    this.inspector.panelKey=null
    this.cue=null
    byId('notifications').replaceChildren()
  }
  animateDialog(now){this.dialogs.specimen.draw(now,this.model.prefs.reduced)}
  dialog(){
    this.dismissTip()
    this.dialogs.render(this.model)
  }
}
