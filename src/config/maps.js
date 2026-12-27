import {index,requireKeys} from './csv.js'

// The coordinate layout is also the on-disk tile numbering. Do not resize
// these bounds without migrating saves, map textures and the path field.
export const radius={campaign:18,dunes:21}
export const pass={left:-4,right:4,top:-14,bottom:2}
export const gate={x:0,z:-13,dir:'北',code:'N',start:1}

function loadPosts(rows,rules,units){
  const names={
    academy:['gun','iron','ammo','titanium','foundry','crystal','beacon','gapA','gapB'],
    range:['iron','ammo','crystal','power','gun','arc','mortar','rail']
  }
  const posts={academy:{ridge:[]},range:{ridge:[]}},used=new Set()
  for(const r of rows('posts','关卡,位置,X,Z')){
    const mode=r.choice('关卡',Object.keys(posts)),role=r.choice('位置',[...names[mode],'ridge'])
    const x=r.int('X',pass.left,pass.right),z=r.int('Z',pass.top,pass.bottom)
    const key=mode+':'+x+','+z
    r.check(!used.has(key)&&Math.max(Math.abs(x),Math.abs(z))>1&&(x!==gate.x||z!==gate.z),'教学位置重复或与核心、虫巢重叠 '+key)
    used.add(key)
    if(role==='ridge')posts[mode].ridge.push([x,z])
    else{
      r.check(!posts[mode][role],'教学部署点重复 '+role)
      r.check(Math.hypot(x,z)<=rules.trainingVision,'部署点在核心视野外 '+role)
      posts[mode][role]=[x,z]
    }
  }
  for(const [mode,items] of Object.entries(posts))requireKeys('posts',items,[...names[mode],'ridge'])
  const [x,z]=posts.academy.beacon
  if(rules.trainingVision>=Math.hypot(gate.x,gate.z)||Math.hypot(gate.x-x,gate.z-z)>units.beacon.range)
    throw Error('posts.csv · 教学虫巢须先藏在雾中，再由指定视野塔点亮')
  return posts
}

export function loadMaps(rows,{terrain,ores,nests,rules,units}){
  const maps=index(rows('maps','关卡,外圈地形簇数,外圈地形保留率,初始矿区内半径,初始矿区外半径,初始矿脉'),r=>r.choice('关卡',Object.keys(radius)),(r,mode)=>{
    const inner=r.positive('初始矿区内半径'),outer=r.positive('初始矿区外半径')
    const deposits=r.list('初始矿脉')
    r.check(inner<outer&&outer<=rules.vision,'初始矿区需在核心视野内，内半径小于外半径')
    r.check(deposits.every(key=>Object.hasOwn(ores,key))&&Object.keys(ores).every(k=>deposits.includes(k)),'起始矿脉必须覆盖所有矿种')
    return {inner,outer,deposits,clusters:r.int('外圈地形簇数',0),retain:r.num('外圈地形保留率',0,1)}
  })
  requireKeys('maps',maps,Object.keys(radius))
  const sites={campaign:[],dunes:[]},used=new Set()
  const types=[...Object.keys(terrain).filter(t=>t!=='nest'),...Object.keys(ores)]
  for(const r of rows('sites','关卡,地形,X,Z,保留')){
    const mode=r.choice('关卡',Object.keys(sites)),type=r.choice('地形',types)
    const limit=radius[mode],x=r.int('X',-limit,limit),z=r.int('Z',-limit,limit),key=mode+':'+x+','+z
    const keep=!!r.int('保留',0,1)
    r.check(!used.has(key)&&Math.max(Math.abs(x),Math.abs(z))>1&&!nests[mode].some(n=>n.x===x&&n.z===z),'地形重复或占据核心、虫巢 '+key)
    r.check(keep||mode==='campaign'&&['ridge','pool','ruins'].includes(type),'只有灰烬盆地的障碍物允许标记为不保留')
    used.add(key)
    sites[mode].push({type,x,z,keep})
  }
  return {maps,sites,posts:loadPosts(rows,rules,units),radius,pass,gate}
}
