import {TYPES,X,Z,clamp} from './game/data.js'
import {signalsFor,statusText} from './layout.js'

const marks={
  full:`<svg viewBox="0 0 24 24" fill="#ffda40" stroke="#442b04" stroke-width="1.65"><path d="M8 3Q12 1.6 16 3L14.7 14H9.3Z"/><circle cx="12" cy="19.2" r="3.1"/></svg>`,
  choice:`<svg viewBox="0 0 36 36"><path fill="#5cff90" stroke="#05271d" stroke-width="2" stroke-linejoin="round" d="M18 2 35 18H25V31H11V18H1Z"/><path fill="#d7ffdf" d="M18 4 32 17 18 10 4 17Z"/><path fill="#15d875" d="M12 23H24V30H12Z"/></svg>`,
  fault:`<svg viewBox="0 0 36 36" fill="#ff4848" stroke="#340d18" stroke-width="1.9" stroke-linejoin="round"><path d="M12 4Q18 1 24 4L21.7 22H14.3Z"/><circle cx="18" cy="29" r="4.7"/><path stroke="#ffb0a0" stroke-width="1.5" d="M14 5.5 21 5"/></svg>`,
  idle:`<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="9" fill="#ffda38" stroke="#483309" stroke-width="2"/><circle cx="16" cy="15" r="3" fill="#fff6a8"/></svg>`
}
const heights={mine:1.06,ammo:1.25,foundry:1.26,power:1.16,beacon:1.38,gun:.94,mortar:1.12,arc:1.34,rail:1.2}

// Reuse each anchor across frames. Animate only the symbol inside it so the
// hit area remains stationary and a persistent fault never restarts its pulse.
export class Signals {
  constructor(container){
    this.container=container
    this.nodes=new Map()
  }
  place(hud,g,w,a,occupied){
    const shown=new Set()
    const normalSize=clamp(32*Math.sqrt(w.zoom),20,36)
    const cell=w.scale/hud.scale,rise=cell*Math.sin(w.pitch)
    for(const b of g.buildings.values()){
      if(!g.seen[b.i]||b.type==='wall'||!w.onScreen(X(b.i),Z(b.i),1))continue
      const st=g.status(b),names=signalsFor(g,b,st)
      if(!names.length)continue
      const full=st==='full',size=full?clamp(.29*cell,13,19):normalSize
      const p=w.project(X(b.i),heights[b.type]+(b.skills?.length||0)*.066,Z(b.i))
      // Offset in screen space so yaw never swings the badge across the model.
      const x=p.x/hud.scale+(full?.37*cell:0)
      const y=p.y/hud.scale-(full?.35*rise+2:Math.min(27,.26*rise)+size*.5+4)
      if(x<0||x>hud.width||y<size/2||y>hud.height+size/2)continue
      const width=names.length*size*.83
      occupied.push({x,y:y+size*.5,half:width*.5,h:size})
      shown.add(b.i)
      let el=this.nodes.get(b.i)
      if(!el){
        el=document.createElement('div')
        el.className='machineSignal'
        this.nodes.set(b.i,el)
        this.container.appendChild(el)
      }
      const key=names.join('-')+st
      if(el.dataset.state!==key){
        const label=TYPES[b.type].name+' · '+statusText(g,b,st)
        el.dataset.state=key
        el.dataset.cell=b.i
        el.innerHTML=names.map(name=>name==='choice'
          ?`<button class="signal choice" data-choice="${b.i}" data-hint="选择特化" aria-label="${TYPES[b.type].name}选择特化">${marks.choice}</button>`
          :`<span class="signal ${name}" role="img" aria-label="${label}">${marks[name]}</span>`).join('')
      }
      if(names[0]==='choice')el.firstElementChild.disabled=!!(a.tool||a.underground||g.ended)
      if(el._size!==size){el.style.fontSize=size+'px';el._size=size}
      if(el._x!==x||el._y!==y){
        el.style.left=x+'px'
        el.style.top=y+'px'
        el._x=x;el._y=y
      }
    }
    for(const [i,el] of this.nodes)if(!shown.has(i)){
      el.remove()
      this.nodes.delete(i)
    }
  }
}
