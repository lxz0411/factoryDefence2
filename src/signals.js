import {TYPES,X,Z,clamp} from './game/data.js'
import {signalsFor,statusText} from './layout.js'

const marks={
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
    const size=clamp(32*Math.sqrt(w.zoom),20,36)
    for(const b of g.buildings.values()){
      if(!g.seen[b.i]||b.type==='wall'||!w.onScreen(X(b.i),Z(b.i),1))continue
      const names=signalsFor(g,b)
      if(!names.length)continue
      const p=w.project(X(b.i),heights[b.type]+(b.skills?.length||0)*.066,Z(b.i))
      const x=p.x/hud.scale
      const y=p.y/hud.scale-Math.min(27,.26*w.scale*Math.sin(w.pitch)/hud.scale)-size*.5-4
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
      const label=TYPES[b.type].name+' · '+statusText(g,b)
      const key=names.join('-')+label
      if(el.dataset.state!==key){
        el.dataset.state=key
        el.dataset.cell=b.i
        el.innerHTML=names.map(name=>name==='choice'
          ?`<button class="signal choice" data-choice="${b.i}" data-hint="选择特化" aria-label="${TYPES[b.type].name}选择特化">${marks.choice}</button>`
          :`<span class="signal ${name}" role="img" aria-label="${label}">${marks[name]}</span>`).join('')
      }
      const choice=el.querySelector('button')
      if(choice)choice.disabled=!!(a.tool||a.underground||g.ended)
      el.style.fontSize=size+'px'
      el.style.left=x+'px'
      el.style.top=y+'px'
    }
    for(const [i,el] of this.nodes)if(!shown.has(i)){
      el.remove()
      this.nodes.delete(i)
    }
  }
}
