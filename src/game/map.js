import {R,DUNE_R,MAX_TILES,DUNE_NESTS,TOTAL,HOME,CORE,NEAR,NESTS,RANGE,dist2,random,idOf,X,Z,inside,rangeOf} from './data.js'

// Shuffle only the near deposits, on a separate random stream. Each site has
// room for an adjacent processor, without closing a route from a nest.
function scatterOre(map,seed,nests){
  const rand=random(seed^0x4ac78179),sites=[],placed=[],empty=new Map()
  for(let i=0;i<map.length;i++){
    const d=dist2(i,HOME)
    if(d>RANGE**2)continue
    if(['iron','crystal','titanium'].includes(map[i]))map[i]=null
    if(!map[i]&&d>=16&&d<=36)sites.push(i)
  }
  for(let j=sites.length-1;j>0;j--){
    const k=Math.floor(rand()*(j+1))
    ;[sites[k],sites[j]]=[sites[j],sites[k]]
  }
  for(const kind of ['titanium','iron','crystal','iron','crystal']){
    const i=sites.find(i=>{
      if(map[i]||placed.some(j=>dist2(i,j)<8))return false
      if(NEAR[i].filter(j=>!map[j]&&dist2(j,HOME)<=RANGE**2).length<3)return false
      const field=flowField(map,empty,i)
      return nests.every(n=>field[n.i]>=0)
    })
    if(i===undefined)throw Error('起始矿区空间不足')
    map[i]=kind
    placed.push(i)
  }
}

// Keep legacy geography for saved campaigns and the recorded endgame drill.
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
  if(!options.classic&&!options.legacy)scatterOre(map,seed,NESTS)
  return map
}

// The dune shelf has four open trade roads, broken sandstone arcs and dry
// settlements. Author the supply basins first so no seed can strand a start.
export function desertFor(seed,options={}){
  const map=Array(MAX_TILES).fill(null),rand=random(seed^0x765141)
  const place=(kind,coords)=>{for(const [x,z] of coords)map[idOf(x,z)]=kind}
  place('iron',[[-4,3],[2,-5],[-9,-6],[9,8],[12,-9],[-11,10],[18,-4],[-19,11],[-6,18]])
  place('titanium',[[5,-2],[-8,5],[8,-10],[12,4],[-14,-8],[4,15],[0,-18],[17,14],[-17,18]])
  place('crystal',[[4,1],[-3,-5],[-9,-2],[-2,10],[10,-3],[-14,4],[7,18],[-8,-17],[15,-15],[-20,-7]])
  place('cache',[[-8,2],[8,5],[-2,9],[3,-8],[-8,-8],[12,-6],[-16,7],[-6,16],[13,14],[2,-17],[-15,-14],[19,-1]])
  place('ridge',[[-5,2],[-6,2],[-6,3],[-7,4],[-4,-5],[-5,-5],[0,-5],[0,-6],[1,-7],
    [5,2],[6,2],[7,3],[8,3],[-3,6],[-2,7],[-1,7],[2,6],[3,6],[4,7]])
  place('pool',[[4,-4],[5,-4],[5,-5],[6,-5],[-6,6],[-7,6],[-7,7],[-8,7],
    [9,10],[10,10],[10,11],[11,11],[-12,-7],[-12,-6],[-13,-6],[4,-13],[5,-13],[5,-14]])
  place('ruins',[[-4,-2],[-5,-2],[-5,-3],[5,4],[6,4],[6,5],[-8,-10],[-9,-10],[-8,-11],[10,0],[10,1]])
  for(const n of DUNE_NESTS)map[n.i]='nest'
  const basin=map.slice(),roads=flowField(map,new Map()),keep=new Set()
  for(const n of DUNE_NESTS)for(const i of approach(n.i,roads))keep.add(i)
  for(let c=0;c<77;c++){
    const x=Math.round((2*rand()-1)*DUNE_R),z=Math.round((2*rand()-1)*DUNE_R)
    const d=rand(),kind=d<.18?'pool':d<.48?'ruins':'ridge',length=2+Math.floor(rand()*5)
    const angle=rand()*Math.PI
    for(let n=0;n<length;n++){
      const u=x+Math.round(Math.cos(angle)*n),v=z+Math.round(Math.sin(angle)*n+Math.sin(n*.9))
      const i=idOf(u,v)
      if(i<0||map[i]||keep.has(i)||Math.hypot(u,v)<10||DUNE_NESTS.some(s=>dist2(s.i,i)<7))continue
      map[i]=kind
    }
  }
  if(options.cacheSites)spaceCaches(map,basin,options)
  scatterOre(map,seed^0x765141,DUNE_NESTS)
  return map
}

// Caches and open ground are both walkable. Move only hidden salvage,
// leaving the starter basin, mineral deposits and enemy paths intact.
function spaceCaches(map,basin,{cacheSites,occupied,seen,collected=[]}){
  const keep=[],pending=[]
  for(let i=0;i<map.length;i++){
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

export function visionFor(buildings,exclude=-1,baseRange=RANGE,radius=R) {
  const seen=new Uint8Array((2*radius+1)**2)
  const reveal=(i,r)=>{
    const bound=Math.ceil(r)
    for(let x=Math.max(-radius,X(i)-bound);x<=Math.min(radius,X(i)+bound);x++)
      for(let z=Math.max(-radius,Z(i)-bound);z<=Math.min(radius,Z(i)+bound);z++){
        const j=idOf(x,z)
        if(dist2(i,j)<=r*r) seen[j]=1
      }
  }
  reveal(HOME,baseRange)
  // Only relays reachable from the reactor can project vision. Two isolated
  // towers must not be able to sustain each other after an earlier sale.
  const pending=[...buildings.values()].filter(b=>b.type==='beacon'&&b.i!==exclude&&!(b.hp<=0))
  let oldLength=-1
  while(oldLength!==pending.length){
    oldLength=pending.length
    for(let j=pending.length-1;j>=0;j--){
      const b=pending[j]
      if(seen[b.i]||b.legacyLink){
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
  const field=new Int16Array(terrain.length).fill(-1)
  const q=new Int16Array(terrain.length)
  let start=0,end=0
  for(const i of CORE) { field[i]=0; q[end++]=i }
  while(start<end) {
    const i=q[start++]
    const cost=field[i]+1
    for(const j of NEAR[i]){
      if(j>=field.length || field[j]>=0 || j===block || buildings.has(j) || !walkable(terrain[j])) continue
      field[j]=cost
      q[end++]=j
    }
  }
  return field
}

export function nextTile(i,field,prev=-1) {
  const value=field[i]-1
  if(value<0) return -1
  const straight=prev>=0?idOf(2*X(i)-X(prev),2*Z(i)-Z(prev)):-1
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
