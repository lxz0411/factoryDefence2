import {X,Z,clamp,DUNE_NESTS,NESTS,inside,idOf,MAX_TILES as TOTAL,DUNE_R,R} from '../game/data.js'

import {GATE} from '../game/academy.js'

// Retain lane and distance along the complete path. The wave of light
// crosses unseen stretches without starting a new flare at every fog edge.
const trackCache=new WeakMap()
export function invasionTracks(paths,seen){
  const cached=trackCache.get(paths)
  if(cached?.seen===seen)return cached.tracks
  // Different lanes can enter one tile and leave by different exits. A
  // directed edge owns its stroke, pulse and arrows together. Shared trunks
  // are painted only once, including during a wall-placement preview.
  const tracks=[],edges=new Set(),degree=new Map()
  const take=(a,b)=>{
    const key=a*TOTAL+b
    if(edges.has(key))return false
    edges.add(key)
    degree.set(a,(degree.get(a)||0)+1)
    degree.set(b,(degree.get(b)||0)+1)
    return true
  }
  for(const [lane,path] of paths.entries()){
    const source=GATE.i===path[0]?GATE:NESTS.find(n=>n.i===path[0])??DUNE_NESTS.find(n=>n.i===path[0])
    for(let k=0;k<path.length;){
      if(!seen[path[k]]){k++;continue}
      const offset=k
      while(k<path.length&&seen[path[k]])k++
      if(k-offset<2)continue
      const run=path.slice(offset,k)
      const origin=!!source&&offset===0
      let approach=null
      if(offset&&take(path[offset-1],run[0])){
        // Only the direction across the border is known. Do not draw the
        // hidden route's bends, follow it to the nest, or bridge lit islands.
        const x=X(run[0]),z=Z(run[0])
        const dx=x-X(path[offset-1]),dz=z-Z(path[offset-1])
        let length=.5
        for(let step=1;step<=3;step++){
          const a=x-dx*step,b=z-dz*step
          if(!inside(a,b,seen.length===TOTAL?DUNE_R:R)||seen[idOf(a,b)])break
          length+=1
        }
        length=Math.min(2.88,length,offset-.12)
        const point=(d,side=0)=>[x+dx*d+dz*side,.105,z+dz*d-dx*side]
        approach={length,point}
      }
      const draw=run.slice(1).map((b,j)=>take(run[j],b))
      tracks.push({run,path,offset,lane,origin,approach,draw})
    }
  }
  for(const track of tracks){
    const {run}=track
    track.joints=run.map((cell,j)=>degree.get(cell)>2||
      j>0&&j+1<run.length&&(X(cell)-X(run[j-1])!==X(run[j+1])-X(cell)||Z(cell)-Z(run[j-1])!==Z(run[j+1])-Z(cell)))
  }
  trackCache.set(paths,{seen,tracks})
  return tracks
}
export function visibleRuns(paths,seen){
  return invasionTracks(paths,seen).map(r=>r.run)
}

export function onRun(path,distance,side=0,height=.094){
  const u=clamp(distance,0,path.length-1)
  const j=Math.min(Math.floor(u),path.length-2),a=path[j],b=path[j+1]
  const dx=X(b)-X(a),dz=Z(b)-Z(a),f=u-j
  return [X(a)+f*dx+dz*side,height,Z(a)+f*dz-dx*side]
}
export function traceHead(run,t,lane){
  const length=run.length-1
  const speed=clamp(length/2.08,3.85,7.4)
  return (t*speed+lane*1.73+.217)%(length+2.36)
}

// A soft, dashed bearing sits above the cloud bands. The solid portion
// stays on the ground and is still occluded by buildings and terrain.
function paintBearing(trail,approach,color,alpha,wide,shift,pulse){
  const {length,point}=approach
  const fade=u=>Math.max(0,1+u/length)
  for(let u=0;u>-length;u-=.39){
    const a=point(Math.max(-length,u-.249)),b=point(u)
    const bright=alpha*fade(u)**.7
    trail.line(a,b,wide*3.8,color,bright*.19)
    trail.line(a,b,wide*1.75,color,bright*.83)
  }
  for(let u=shift-2.46;u> -length;u-=2.46){
    const p=point(u+.113)
    for(const side of [-1,1]){
      const tail=point(u-.098,.138*side)
      trail.line(tail,p,.076,color,fade(u)*alpha)
      trail.line(tail,p,.028,0xffb49a,.85*fade(u)*alpha)
    }
  }
  if(pulse<0&&pulse>-length){
    const a=point(pulse),v=fade(pulse)*alpha
    trail.line(point(pulse-.4),a,wide*2.4,0xff7158,v*.89)
    trail.glow(...a,.75,color,v*1.2)
  }
}
export function paintInvasion(layers,w,g,t,preview){
  const {light,under,trail}=layers
  const tracks=invasionTracks(preview?.routes||w.routes,g.seen)
  const alpha=g.phase==='combat'?.57:1
  const color=preview?.detour?0xff853c:0xff2538
  const wide=clamp(1.6/w.scale,.024,.081)
  const joints=new Set()
  for(const {lane,run,path,offset,origin,approach,draw,joints:joint} of tracks){
    const end=run.length-1
    const d=w.reduced?end*.58:traceHead(path,t,lane)-offset
    const shift=((w.reduced?.672:t*1.16+lane*.504+.72)-offset%2.46+2.46)%2.46
    const start=onRun(run,0)
    const cycle=w.reduced?.33:(t*.735+lane*.32)%1
    if(approach&&w.onScreen(start[0],start[2],3.5)){
      paintBearing(trail,approach,color,alpha,wide,shift,d)
    }
    if(origin&&w.onScreen(start[0],start[2],1)){
      light.ring(start[0],.105,start[2],.165+cycle*.383,.026,color,(1-cycle)*alpha*.96,32)
      light.glow(...start,.81,color,.89*alpha)
      under.flat(start[0],.078,start[2],.202,.202,color,.9*alpha)
    }
    for(let j=0;j<end;j++){
      if(!draw[j]||!w.onScreen(X(run[j]),Z(run[j]),1.24))continue
      const a=onRun(run,j),b=onRun(run,j+1)
      under.line(a,b,wide*3.6,0x7f0923,.47*alpha)
      under.line(a,b,wide*1.88,color,.944*alpha)
      light.line(a,b,wide,color,.812*alpha)
      if(!joints.has(run[j])){
        joints.add(run[j])
        if(j||origin)light.flat(a[0],.081,a[2],.723,.723,color,.32*alpha,1)
        if(joint[j]){
          under.flat(a[0],.098,a[2],.126,.126,color,alpha)
          light.glow(...a,.415,color,.86*alpha)
        }
      }
      // A hot stroke with a tapered wake follows true path distance through
      // corners. Subdivide only the portion actually covered by the pulse.
      const lo=Math.max(j,d-2.4),hi=Math.min(j+1,d)
      for(let u=lo;u<hi;u+=.173){
        const next=Math.min(hi,u+.174),intensity=(1-(d-next)/2.4)**1.74
        const v1=onRun(run,u),v2=onRun(run,next)
        light.line(v1,v2,wide*(2.7+intensity*2.8),color,alpha*intensity*.71)
        light.line(v1,v2,wide*(.96+intensity*.58),0xffab86,alpha*intensity*1.74)
        light.glow(...v2,.54,color,alpha*.423*intensity)
      }
    }
    for(let u=shift;u<end-.29;u+=2.46){
      const j=Math.floor(u)
      if(!draw[j])continue
      // Fade before a corner or crossing so the two wings cannot straddle
      // different axes or obscure a second incoming arrow.
      const clearance=Math.min(joint[j]?u-j:1,joint[j+1]?j+1-u:1)
      if(clearance<.18)continue
      const fade=clamp(Math.min(u+offset,end-u)*2.3,0,1)*alpha*clamp((clearance-.18)*5,0,1)
      const head=onRun(run,u+.113)
      for(const sign of [-1,1]){
        const tail=onRun(run,u-.098,sign*.138)
        under.line(tail,head,.078,color,.97*fade)
        light.line(tail,head,.036,0xff6851,1.06*fade)
      }
    }
    if(d>=0&&d<end-.04&&draw[Math.floor(d)]){
      const a=onRun(run,d)
      const glow=alpha*clamp((end-d)*2.5,.2,1)
      light.glow(...a,1.12,color,glow*1.31)
      light.glow(...a,.354,0xffdbad,glow*1.77)
      light.line(onRun(run,Math.max(Math.floor(d),d-.21)),a,.054,0xffefc1,glow*1.42)
    }
  }
}
