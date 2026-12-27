import {X,Z,MAX_TILES as TOTAL} from '../game/data.js'

// One stream per directed run, even when several producers share the same
// trunk. Split only where a branch joins, a lane splits or visibility ends.
export function pipeRuns(g){
  const edges=new Map(),runs=[]
  for(const b of g.plants){
    if(b.hp<=0||b.off||b.upgrade)continue
    for(const path of b.routes){
      if(g.buildings.get(path.at(-1))?.upgrade)continue
      for(let i=1;i<path.length;i++){
        const a=path[i-1],z=path[i],id=a*TOTAL+z
        if(!g.seen[a]||!g.seen[z]||edges.has(id))continue
        edges.set(id,{a,z,route:path,at:i,key:b.output})
      }
    }
  }
  let run,last
  for(const {a,z,key,route,at} of edges.values()){
    const duplex=edges.has(z*TOTAL+a)
    if(!last||last.route!==route||last.at+1!==at||run.duplex!==duplex){
      run={path:[a],key,duplex}
      runs.push(run)
    }
    run.path.push(z)
    last={route,at}
  }
  for(const r of runs)makeCurve(r)
  return runs
}

// Tangent quarter circles make position AND heading continuous at elbows.
// Store lengths when the network changes, so speed is independent of bends.
function makeCurve(run){
  const path=run.path,r=.23
  const pieces=[]
  let length=0,trim=0
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j],c=path[j+1]
    const dx=X(b)-X(a),dz=Z(b)-Z(a),yaw=Math.atan2(dx,dz)
    // Cell IDs jump at the edge of the saved basin. Compare directions
    // in world space so a straight line across that seam stays straight.
    const bend=c!=null&&(X(c)-X(b)!==dx||Z(c)-Z(b)!==dz)
    const x=X(a)+trim*dx,z=Z(a)+trim*dz
    length+=1-trim-(bend?r:0)
    pieces.push({x,z,dx,dz,yaw,end:length})
    trim=bend?r:0
    if(!bend)continue
    const nx=X(c)-X(b),nz=Z(c)-Z(b)
    const sign=dz*nx-dx*nz
    length+=r*Math.PI*.5
    pieces.push({x:X(b)-r*dx,z:Z(b)-r*dz,dx,dz,nx,nz,yaw,r,sign,end:length})
  }
  Object.assign(run,{pieces,length})
}

export function flowMarkers(run,time,draw){
  // Only one arrow spacing wraps. Each arrow enters at the source and
  // disappears inside the outlet instead of reversing or sliding backwards.
  const {pieces,length,duplex}=run
  const count=Math.ceil(length/.84),space=length/count
  const offset=time==null?space*.5:(time*1.12)%space
  const side=duplex?.092:0
  let i=0
  for(let n=0;n<count;n++){
    const d=offset+n*space
    while(i<pieces.length-1&&d>pieces[i].end)i++
    const p=pieces[i],u=d-(i?pieces[i-1].end:0)
    let x,z,yaw=p.yaw
    if(p.r){
      const angle=u/p.r,a=p.r*Math.sin(angle),b=p.r*(1-Math.cos(angle))
      x=p.x+a*p.dx+b*p.nx
      z=p.z+a*p.dz+b*p.nz
      yaw+=p.sign*angle
    }else{
      x=p.x+u*p.dx
      z=p.z+u*p.dz
    }
    const v=Math.min(1,d/.29,(length-d)/.29)
    const scale=v*v*(3-2*v)*(duplex?.7:1)
    if(scale>.005)draw(x+side*Math.cos(yaw),z-side*Math.sin(yaw),yaw,scale)
  }
}
