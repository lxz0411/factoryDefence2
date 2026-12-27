import {TYPES,X,Z,clamp} from './game/data.js'
import {signalsFor,statusText} from './ui/model/inspection.js'
import {cacheHint} from './ui/model/messages.js'

const marks={
  treasure:`<svg viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="21.2" r="16.9" fill="#a55008" stroke="#351a05" stroke-width="1.9"/>
    <circle cx="20" cy="18.8" r="16.2" fill="#ffcf3b" stroke="#fff392" stroke-width="1.4"/>
    <circle cx="20" cy="18.8" r="12.4" fill="#ffb016" stroke="#d1780f" stroke-width="1.7"/>
    <path d="M5 17Q7 4 20 4" stroke="#fff9bd" stroke-width="2.7" fill="none" stroke-linecap="round"/>
    <path d="m20 9 8 10-8 10-8-10Z" fill="#fff3a0" stroke="#c66d0f" stroke-width="1.4"/>
    <path d="m20 14 4 5-4 5-4-5Z" fill="#e6830b"/>
    <path d="m31 0 1.8 5.7L39 8l-6.2 1.6L31 16l-1.8-6.4L23 8l6.2-2.3Z" fill="#fffce5"/>
  </svg>`,
  full:`<svg viewBox="0 0 24 24" fill="#ffda40" stroke="#442b04" stroke-width="1.65"><path d="M8 3Q12 1.6 16 3L14.7 14H9.3Z"/><circle cx="12" cy="19.2" r="3.1"/></svg>`,
  choice:`<svg viewBox="0 0 36 36"><path fill="#5cff90" stroke="#05271d" stroke-width="2" stroke-linejoin="round" d="M18 2 35 18H25V31H11V18H1Z"/><path fill="#d7ffdf" d="M18 4 32 17 18 10 4 17Z"/><path fill="#15d875" d="M12 23H24V30H12Z"/></svg>`,
  fault:`<svg viewBox="0 0 36 36" fill="#ff4848" stroke="#340d18" stroke-width="1.9" stroke-linejoin="round"><path d="M12 4Q18 1 24 4L21.7 22H14.3Z"/><circle cx="18" cy="29" r="4.7"/><path stroke="#ffb0a0" stroke-width="1.5" d="M14 5.5 21 5"/></svg>`,
  idle:`<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="9" fill="#ffda38" stroke="#483309" stroke-width="2"/><circle cx="16" cy="15" r="3" fill="#fff6a8"/></svg>`
}
const heights={repair:1.02,wall:.54,mine:1.06,ammo:1.25,foundry:1.26,power:1.16,beacon:1.38,gun:.94,mortar:1.12,arc:1.34,rail:1.2,depot:.9,cache:.83}

export const badgeHeight=b=>(b.hp<=0?.48:heights[b.type]+(b.skills?.length||0)*.066)+(b.wall?.hp>0?.47:0)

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
    const mark=b=>{
      if(!g.seen[b.i]||b.type==='wall'||!w.onScreen(X(b.i),Z(b.i),1))return
      const treasure=b.type==='cache'
      const st=treasure?'available':g.status(b),names=treasure?['treasure']:signalsFor(g,b,st)
      if(!names.length)return
      const full=st==='full',size=full?clamp(.29*cell,13,19):normalSize
      const p=w.project(X(b.i),badgeHeight(b),Z(b.i))
      // Offset in screen space so yaw never swings the badge across the model.
      const x=p.x/hud.scale+(full?.37*cell:0)
      const y=p.y/hud.scale-(full?.35*rise+2:Math.min(27,.26*rise)+size*.5+4)
      if(x<0||x>hud.width||y<size/2||y>hud.height+size/2)return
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
        const label=treasure?'回收遗落补给箱':TYPES[b.type].name+' · '+statusText(g,b,st)
        el.dataset.state=key
        el.dataset.cell=b.i
        el.innerHTML=treasure?`<button class="signal treasure" data-cache="${b.i}" data-hint="${cacheHint}" aria-label="${label}">${marks.treasure}</button>`:names.map(name=>name==='choice'
          ?`<button class="signal choice" data-choice="${b.i}" data-hint="选择特化" aria-label="${TYPES[b.type].name}选择特化">${marks.choice}</button>`
          :`<span class="signal ${name}" role="img" aria-label="${label}">${marks[name]}</span>`).join('')
      }
      if(treasure||names[0]==='choice')el.firstElementChild.disabled=!!(a.tool||a.underground||g.ended)
      if(el._size!==size){el.style.fontSize=size+'px';el._size=size}
      if(el._x!==x||el._y!==y){
        el.style.left=x+'px'
        el.style.top=y+'px'
        el._x=x;el._y=y
      }
    }
    for(const b of g.buildings.values())mark(b)
    if(!a.underground)for(const source of w.sources)if(source.type==='cache'&&g.terrain[source.i]==='cache')mark(source)
    for(const [i,el] of this.nodes)if(!shown.has(i)){
      el.remove()
      this.nodes.delete(i)
    }
  }
}
