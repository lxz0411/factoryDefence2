import {CORE,NEAR,X,Z,idOf,TOTAL,MAX_TILES,TYPES,productionFactor,ORES,clamp,expandCapacity} from './data.js'

import {academyPipe} from './academy.js'

import {catalog} from '../config/catalog.js'
const {rules,recipes}=catalog
export const PIPE_COST=rules.pipePrice
export const PIPE_SPEED=rules.pipeSpeed
// Reserve the original key range for pipes entirely inside the basin grid.
const outerOffset=TOTAL*TOTAL
export function edge(i,j){
  const lo=Math.min(i,j),hi=Math.max(i,j)
  return hi<TOTAL?lo*TOTAL+hi:outerOffset+lo*MAX_TILES+hi
}
export const ends=k=>k<outerOffset?[Math.floor(k/TOTAL),k%TOTAL]:
  [Math.floor((k-outerOffset)/MAX_TILES),(k-outerOffset)%MAX_TILES]
export const isTile=i=>Number.isInteger(i)&&i>=0&&i<MAX_TILES
export const processor=catalog.processors
export const rawKeys=Object.keys(processor)
export const storage=(b,coreLevel=1)=>expandCapacity(recipes[b.type].buffer*b.level,coreLevel)+(b.extra||0)
export const validEdge=k=>{
  const [i,j]=ends(k)
  return Number.isInteger(k)&&i<j&&!!NEAR[i]?.includes(j)
}

// A gesture lays exactly the displayed L-shaped route. A core port can
// terminate a run at any of its nine cells, so we never bill its interior.
export function pipePath(a,b,vertical=false){
  if(!isTile(a)||!isTile(b))return []
  if(CORE.includes(a)&&!CORE.includes(b))return pipePath(b,a,!vertical).reverse()
  if(CORE.includes(b)&&!CORE.includes(a))b=idOf(clamp(X(a),-1,1),clamp(Z(a),-1,1))
  let x=X(a),z=Z(a)
  const path=[a]
  while(x!==X(b)||z!==Z(b)){
    if(z===Z(b)||!vertical&&x!==X(b))x+=Math.sign(X(b)-x)
    else z+=Math.sign(Z(b)-z)
    const i=idOf(x,z)
    path.push(i)
    if(CORE.includes(i)&&CORE.includes(b))break
  }
  return path
}

// Prefer the usable elbow which reuses the most installed segments, including
// when retracing a pipe backwards. R always switches to the other elbow.
export function gesturePath(g,a,b,flip=false,erase=false){
  const x=pipePath(a,b),z=pipePath(a,b,true)
  const rank=path=>{
    const plan=planPipe(g,path,erase)
    return (plan.error?TOTAL:0)+plan.price
  }
  const rx=rank(x),rz=rank(z)
  const preferZ=rz<rx
  return preferZ!==flip?z:x
}

export function planPipe(g,path,erase=false){
  const changes=new Set()
  const fail=error=>({error,price:0,changes:[],path,erase})
  if(g.ended)return fail('战役已结束')
  if(!path?.length)return fail('请选择管线起点')
  if(g.teaching){
    const issue=academyPipe(g,path,erase)
    if(issue)return fail(issue)
  }
  for(const [k,i] of path.entries()){
    if(!isTile(i)||!g.seen[i])return fail('管线只能铺在已探索区域')
    if(!erase&&k>0&&k<path.length-1&&CORE.includes(i))return fail('核心是运输终点，请换拐角或分段绕行')
    if(!k)continue
    const j=path[k-1]
    if(!NEAR[j].includes(i))return fail('请沿相邻格铺设管线')
    if(CORE.includes(i)&&CORE.includes(j))continue
    const e=edge(i,j)
    if(g.pipes.has(e)===erase)changes.add(e)
  }
  const price=changes.size?changes.size*PIPE_COST*(erase?-1:1):0
  const error=price>g.stock.metal?'合金不足，还需要 '+Math.ceil(price-g.stock.metal):null
  return {price,changes:[...changes],error,path,erase}
}

// Ports share bidirectional trenches. Search only paid edges and stop at the
// reactor boundary. The core is a sink, never a shortcut between two networks.
function connections(origin,neighbors,buildings){
  const mine=origin.type==='mine'
  const prior=new Map([[origin.i,-1]])
  const q=[origin.i],routes=[]
  for(let k=0;k<q.length;k++){
    const i=q[k]
    for(const j of neighbors.get(i)||[]){
      if(prior.has(j))continue
      prior.set(j,i)
      const core=CORE.includes(j)
      if(!core)q.push(j)
      const b=buildings.get(j)
      if(mine?(!b||b.off||b.hp<=0||TYPES[b.type].input!==origin.output):!core)continue
      const route=[j]
      while(route.at(-1)!==origin.i)route.push(prior.get(route.at(-1)))
      routes.push(route.reverse())
      if(!mine)return routes
    }
  }
  return routes
}

export function rebuildPipes(g){
  const neighbors=new Map()
  for(const e of g.pipes){
    const [a,b]=ends(e)
    for(const i of [a,b]){
      if(!neighbors.has(i))neighbors.set(i,[])
      neighbors.get(i).push(i===a?b:a)
    }
  }
  g.junctions=neighbors
  g.smelting=false
  // The warehouse might have shrunk or an older save may be over capacity.
  // Keep delivered goods first, then re-reserve the surviving shipments below.
  for(const key of ['metal','ammo','power']){
    g.stock[key]=clamp(g.stock[key]||0,0,g.cap[key])
  }
  for(const r of rawKeys)g.stock[r]=0
  for(const b of g.plants){
    const t=TYPES[b.type],ore=ORES[g.terrain[b.i]]
    b.amount=t.amount??ore.amount
    b.output=t.output??ore.product
    b.boost=false
    b.fed=false
    b.incoming=0
    if(t.input){
      b.buffer=clamp(b.buffer||0,0,storage(b,g.coreLevel))
      g.stock[t.input]+=b.buffer
    }
    b.routes=connections(b,neighbors,g.buildings)
    b.route=b.routes[0]||[]
  }
  for(const b of g.plants){
    if(b.type!=='mine')continue
    b.linked=false
    let workingReturn=false
    for(const route of b.routes){
      const f=g.buildings.get(route.at(-1))
      if(!b.off&&b.hp>0){
        f.fed=true
        if(!b.upgrade&&!f.upgrade&&route.length-1<=rules.shortLength)f.boost=true
      }
      if(f.route.length)b.linked=true
      if(f.route.length&&!f.upgrade)workingReturn=true
    }
    if(!b.off&&b.hp>0&&!b.upgrade&&workingReturn&&b.output==='titanium')g.smelting=true
  }
  for(const b of g.plants){
    b.cycle=(b.type==='mine'?ORES[g.terrain[b.i]].cycle:recipes[b.type].cycle)/productionFactor(b.level)/(b.boost?1+rules.boostPercent/100:1)/g.coreMultiplier
  }
  // A disconnected packet can no longer deliver goods. Rebuild reservations
  // so untouched branches continue in flight at exactly the same distance.
  for(const key of Object.keys(g.transit))g.transit[key]=0
  g.packets=g.packets.filter(p=>{
    if(!p.path?.length||!g.buildings.has(p.path[0]))return false
    if(!Number.isSafeInteger(p.n)||p.n<=0||!Object.hasOwn(g.cap,p.key))return false
    if(p.path.some((i,k)=>k&&!g.pipes.has(edge(i,p.path[k-1]))))return false
    const dest=p.path.at(-1)
    p.n=Math.min(p.n,Math.floor(g.freeSpace(p.key)))
    if(rawKeys.includes(p.key)){
      const b=g.buildings.get(dest)
      if(!b||TYPES[b.type].input!==p.key)return false
      p.n=Math.min(p.n,storage(b,g.coreLevel)-b.buffer-b.incoming)
      b.incoming+=p.n
    }else if(!CORE.includes(dest))return false
    if(!p.n)return false
    g.transit[p.key]+=p.n
    return true
  })
}

// Prefer a live return and distribute inputs among equally hungry processors.
// The receiving factory reserves its own capacity until the shipment arrives.
export function shipment(g,b){
  if(b.type!=='mine')return b.route
  if(g.stock[b.output]+g.transit[b.output]+b.amount>g.cap[b.output])return
  let best=Infinity,choice
  for(const route of b.routes){
    const f=g.buildings.get(route.at(-1)),load=f.buffer+f.incoming
    const space=storage(f,g.coreLevel)
    if(f.upgrade||load+b.amount>space)continue
    const score=(f.route.length?0:2)+load/space
    if(score<best){best=score;choice=route}
  }
  return choice
}

// Only processors on the same physical network can share an ore source.
// A connected component has the same reachable consumers for each mine.
export function productionRates(g,rates){
  const groups=new Map()
  for(const b of g.plants){
    if(b.off||b.hp<=0||b.upgrade)continue
    if(b.type!=='mine'){
      const rate=rates[b.output]
      if(!rate||!b.route.length)continue
      rate.capacity+=b.amount/b.cycle
      rate.required+=recipes[b.type].required/b.cycle
      continue
    }
    if(!b.linked||b.output===recipes.foundry.input)continue
    const receivers=b.routes.map(path=>g.buildings.get(path.at(-1))).filter(f=>!f.upgrade&&f.route.length)
    if(!receivers.length)continue
    const id=Math.min(...receivers.map(f=>f.i))
    if(!groups.has(id))groups.set(id,{receivers,input:0})
    groups.get(id).input+=b.amount/b.cycle
  }
  for(const {receivers,input} of groups.values()){
    const rate=rates[receivers[0].output]
    rate.input+=input
    rate.output+=Math.min(receivers.reduce((sum,b)=>sum+b.amount/b.cycle,0),input*receivers[0].amount/recipes[receivers[0].type].required)
  }
}
