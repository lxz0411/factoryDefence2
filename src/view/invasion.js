import {X,Z,clamp} from '../game/data.js'

// Split traces at every boundary of vision. A winding path may leave the
// surveyed area and re-enter it, including after a long wall is previewed.
export function visibleRuns(paths,seen){
  const result=[]
  for(const path of paths){
    let run=[]
    for(const i of path){
      if(seen[i])run.push(i)
      else{
        if(run.length>1)result.push(run)
        run=[]
      }
    }
    if(run.length>1)result.push(run)
  }
  return result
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

export function paintInvasion(layers,w,g,t,preview){
  const {light,under}=layers
  const runs=visibleRuns(preview?.routes||w.routes,g.seen)
  const alpha=g.phase==='combat'?.57:1
  const color=preview?.detour?0xff853c:0xff2538
  const wide=clamp(1.6/w.scale,.024,.081)
  const ink=new Set()
  for(const [lane,run] of runs.entries()){
    const end=run.length-1
    const d=w.reduced?end*.58:traceHead(run,t,lane)
    const start=onRun(run,0)
    const cycle=w.reduced?.33:(t*.735+lane*.32)%1
    if(w.onScreen(start[0],start[2],1)){
      light.ring(start[0],.105,start[2],.165+cycle*.383,.026,color,(1-cycle)*alpha*.96,32)
      light.glow(...start,.81,color,.89*alpha)
      under.flat(start[0],.078,start[2],.202,.202,color,.9*alpha)
    }
    for(let j=0;j<end;j++){
      if(!w.onScreen(X(run[j]),Z(run[j]),1.24))continue
      const a=onRun(run,j),b=onRun(run,j+1)
      if(!ink.has(run[j])){
        ink.add(run[j])
        under.line(a,b,wide*3.6,0x7f0923,.47*alpha)
        under.line(a,b,wide*1.88,color,.944*alpha)
        light.line(a,b,wide,color,.812*alpha)
        light.flat(a[0],.081,a[2],.723,.723,color,.32*alpha,1)
        if(j>0&&run[j]-run[j-1]!==run[j+1]-run[j]){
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
    const shift=w.reduced?.672:(t*1.16+lane*.504+.72)%2.46
    for(let u=shift;u<end-.29;u+=2.46){
      const fade=clamp(Math.min(u,end-u)*2.3,0,1)*alpha
      const head=onRun(run,u+.113)
      for(const sign of [-1,1]){
        const tail=onRun(run,u-.098,sign*.138)
        under.line(tail,head,.078,color,.97*fade)
        light.line(tail,head,.036,0xff6851,1.06*fade)
      }
    }
    if(d<end-.04){
      const a=onRun(run,d)
      const glow=alpha*clamp((end-d)*2.5,.2,1)
      light.glow(...a,1.12,color,glow*1.31)
      light.glow(...a,.354,0xffdbad,glow*1.77)
      light.line(onRun(run,d-.21),a,.054,0xffefc1,glow*1.42)
    }
  }
}
