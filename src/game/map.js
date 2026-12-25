import {R,TOTAL,HOME,CORE,NEAR,NESTS,RANGE,dist2,random,idOf,X,Z,inside,rangeOf} from './data.js'

// A small authored basin keeps the first hour predictable. Seeded outlying strata vary per expedition.
export function terrainFor(seed,options={}) {
  const map=Array(TOTAL).fill(null)
  const rand=random(seed)
  const put=(t,points)=>points.forEach(([x,z])=>map[idOf(x,z)]=t)
  put('iron',[[-4,3],[2,-5],[-9,-4],[7,8],[10,-8],[-11,9]])
  put('crystal',[[4,1],[-2,-4],[0,10],[-10,2],[9,-3],[-6,-10]])
  put('titanium',[[5,-2],[-8,5],[5,-10],[11,5],[-11,-10],[4,14]])
  // Keep deposit coordinates and the five-way RNG draw stable for saved maps.
  put('crystal',[[-9,-2],[-2,-10],[11,1],[-3,11],[11,-11],[-13,11]])
  put('cache',[[-7,-4],[7,5],[-2,8],[4,-8],[10,-2],[-13,6],[-9,-11],[11,12]])
  put('ridge',[
    [-6,1],[-6,2],[-7,2],[-7,3],[-8,3],[-7,4],
    [-4,-4],[-5,-4],[-5,-5],[-6,-5],[-4,-5],[-3,-6],
    [1,-7],[2,-7],[3,-7],[4,-7],[3,-8],[4,-8],[5,-8],
    [6,1],[7,1],[7,2],[7,3],[8,2],[8,3],
    [3,5],[4,5],[4,6],[5,6],[6,6],[6,5],[6,7],
    [-3,6],[-3,7],[-4,7],[-5,7],[-4,8],
    [-9,0],[-9,1],[-10,1],[-10,0],
    [-1,-11],[0,-11],[1,-11],[2,-11],[3,-11],
    [-6,12],[-6,13],[-5,13],[-4,13],[-3,13],[-3,14],
    [12,2],[12,3],[13,3],[13,4],[13,5]
  ])
  put('pool',[[5,-5],[5,-6],[6,-5],[6,-4],[7,-5],[7,-4],[7,-6],[8,-4],[8,-5],
    [-7,6],[-8,6],[-8,7],[-9,6],[-9,7],[-9,8],[-10,7],[-10,8],[-10,9]])
  put('ruins',[[-6,-2],[-5,-2],[-6,-3],[-2,5],[-2,6],[-1,6],[-1,-7],[-2,-7],[6,-1],[6,-2],[7,-1]])
  const basin=map.slice()
  for(let cluster=0;cluster<98;cluster++){
    const x=Math.round(rand()*R*2-R), z=Math.round(rand()*R*2-R)
    if(Math.hypot(x,z)<10) continue
    const kind=rand()<.23?'pool':rand()<.5?'ridge':'ruins'
    for(let n=0,nmax=2+Math.floor(rand()*9);n<nmax;n++){
      const px=x+Math.round(rand()*3.6-1.8),pz=z+Math.round(rand()*3.6-1.8)
      if(!inside(px,pz)||Math.hypot(px,pz)<9.5) continue
      const i=idOf(px,pz)
      if(map[i] || NESTS.some(s=>dist2(i,s.i)<8)) continue
      map[i]=n===0 && rand()<.43?['iron','crystal','titanium','crystal','cache'][Math.floor(rand()*5)]:kind
    }
  }
  for(const s of NESTS) map[s.i]='nest'
  // Reopen a known good corridor through the generated layer only. An
  // inward straight line could cut through the permanent basin's deposits.
  const field=flowField(map,new Map())
  let fallback
  for(const n of NESTS){
    if(field[n.i]>=0)continue
    fallback??=flowField(basin,new Map())
    for(const i of approach(n.i,fallback)){
      if(!walkable(map[i])&&!basin[i])map[i]=null
    }
  }
  // Thin existing geology after generation. Keeping the original generation
  // order preserves every resource, cache and buildable plot of older saves.
  const landmarks=new Set([
    [-6,2],[-7,2],[-8,3],[-7,4], [-5,-4],[-5,-5],[-6,-5],
    [2,-7],[3,-7],[4,-7],[4,-8], [7,2],[8,2],[8,3],
    [3,5],[4,5],[5,6],[6,6], [-3,7],[-4,7],[-5,7],
    [-9,1],[-10,1],[-10,0], [0,-11],[1,-11],[2,-11],
    [-6,13],[-5,13],[-4,13], [12,2],[12,3],[13,3],
    [5,-5],[6,-5],[7,-5],[7,-4],[8,-5], [-8,7],[-9,7],[-9,8],[-10,8],
    [-6,-2],[-2,5],[-2,6],[6,-1],[-1,-7]
  ].map(([x,z])=>idOf(x,z)))
  const retain=random(seed+32771)
  for(let i=0;i<TOTAL;i++){
    if(!['ruins','ridge','pool'].includes(map[i]))continue
    if(basin[i]?!landmarks.has(i):retain()>.51)map[i]=null
  }
  if(!options.legacy)spaceCaches(map,basin,options)
  return map
}

// Caches and open ground are both walkable. Move only hidden salvage,
// leaving the starter basin, mineral deposits and enemy paths intact.
function spaceCaches(map,basin,{cacheSites,occupied,seen,collected=[]}){
  const keep=[],pending=[]
  for(let i=0;i<TOTAL;i++){
    if(map[i]!=='cache')continue
    map[i]=null
    if(cacheSites)continue
    if(basin[i]==='cache'||seen?.[i]||collected.includes(i))keep.push(i)
    else pending.push(i)
  }
  if(cacheSites){
    for(const i of cacheSites)if(map[i]===null&&!occupied?.has(i))map[i]='cache'
    return
  }
  const spaced=i=>keep.every(j=>dist2(i,j)>=49)
  const move=[]
  for(const i of pending)(spaced(i)?keep:move).push(i)
  for(const old of move){
    let best=-1,score=-1
    for(let i=0;i<TOTAL;i++){
      if(map[i]||seen?.[i]||occupied?.has(i)||dist2(i,HOME)<9.5**2||NESTS.some(n=>dist2(i,n.i)<8))continue
      let gap=Infinity
      for(const j of keep)gap=Math.min(gap,dist2(i,j))
      if(!gap)continue
      // Prefer the nearest place that fits. In a nearly fully explored old
      // world, use the widest remaining gap instead of discarding a reward.
      const value=Math.min(49,gap)*TOTAL*3-dist2(old,i)
      if(value>score){score=value;best=i}
    }
    keep.push(best<0?old:best)
  }
  for(const i of keep)map[i]='cache'
}

export function visionFor(buildings,exclude=-1,baseRange=RANGE) {
  const seen=new Uint8Array(TOTAL)
  const reveal=(i,r)=>{
    const bound=Math.ceil(r)
    for(let x=Math.max(-R,X(i)-bound);x<=Math.min(R,X(i)+bound);x++)
      for(let z=Math.max(-R,Z(i)-bound);z<=Math.min(R,Z(i)+bound);z++){
        const j=idOf(x,z)
        if(dist2(i,j)<=r*r) seen[j]=1
      }
  }
  reveal(HOME,baseRange)
  // Only relays reachable from the reactor can project vision. Two isolated
  // towers must not be able to sustain each other after an earlier sale.
  const pending=[...buildings.values()].filter(b=>b.type==='beacon'&&b.i!==exclude)
  let oldLength=-1
  while(oldLength!==pending.length){
    oldLength=pending.length
    for(let j=pending.length-1;j>=0;j--){
      const b=pending[j]
      if(seen[b.i]){
        reveal(b.i,rangeOf(b))
        pending.splice(j,1)
      }
    }
  }
  return seen
}

export const walkable = t => !t || t==='nest' || t==='cache'
// Reverse breadth-first search. Every legal build must preserve reachability for all
// portals (including undiscovered ones) as well as both endpoints of every moving unit.
export function flowField(terrain,buildings,block=-1) {
  const field=new Int16Array(TOTAL).fill(-1)
  const q=new Int16Array(TOTAL)
  let start=0,end=0
  for(const i of CORE) { field[i]=0; q[end++]=i }
  while(start<end) {
    const i=q[start++]
    const cost=field[i]+1
    for(const j of NEAR[i]){
      if(field[j]>=0 || j===block || buildings.has(j) || !walkable(terrain[j])) continue
      field[j]=cost
      q[end++]=j
    }
  }
  return field
}

export function nextTile(i,field,prev=-1) {
  const value=field[i]-1
  if(value<0) return -1
  const straight=i+i-prev
  let next=-1,nearest=Infinity
  for(const n of NEAR[i]){
    if(field[n]!==value) continue
    if(prev>=0 && n===straight) return n
    const d=dist2(n,HOME)
    if(d<nearest){nearest=d;next=n}
  }
  return next
}

export function approach(i,field) {
  if(field[i]<0) return []
  const route=[i]
  while(field[i]>0) {
    i=nextTile(i,field,route.at(-2))
    if(i<0) break
    route.push(i)
  }
  return route
}
