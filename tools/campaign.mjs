import {Game} from '../src/game/sim.js'
import {idOf,TICK,HOME,levelCost,TYPES} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'

import {choicesFor,upgradeTime} from '../src/game/skills.js'

// Play the same economic and combat rules during the build to generate a small,
// reproducible late-game checkpoint. Each string is "type x z [desired level]".
// Close the inner shortcuts first. The western switchback carries several
// approaches past the same crossfire, then the east wing diverts the fourth lane.
const stages=[
 ['mine 5 -2 2','foundry 3 -2 2','mine -4 3','ammo -3 3','gun -2 0','gun -3 -2'],
 ['mine 4 1','power 3 2','arc -3 0'],
 ['beacon -6 -1','mine -8 5','foundry -7 5','rail -2 2','wall -3 -1','wall 0 -2'],
 ['beacon 1 -6','mortar 1 -2','wall -1 -3','wall 0 4','wall 5 0','rail 2 -2',
  'wall 1 -4','wall -7 1','beacon -7 0','wall -6 -3','wall -4 0','wall -5 -3',
  'wall -4 -4'],
 ['mine -9 -2','power -9 -3','rail -2 -3','rail 4 -1'],
 ['mine 5 -2 3','foundry 3 -2 3','mine -4 3 2','ammo -3 3 2','arc -2 -2'],
 ['beacon 6 0','mortar 2 0','wall 6 -4','wall 5 1','wall 5 2','wall 6 -3',
  'wall 6 -2','wall 7 -2','wall 6 3','wall 6 4','arc -1 3'],
 ['power 3 2 2','mine 4 1 2','arc 3 -3','arc -4 2'],
 ['mine 2 -5','ammo 3 -5','mortar -5 2','gun 2 2'],
 ['beacon 1 6','mortar 1 3'],
 ['beacon -2 11','mine -9 -2 2','power -9 -3 2','arc 4 3','mine 4 1 3','power 3 2 3'],
 ['beacon 11 2','beacon 0 -10','arc -5 -2','arc -6 0','arc -2 -6','arc -4 -6',
  'mine 4 1 4','power 3 2 4'],
 ['mine 2 -5 2','ammo 3 -5 2','rail -5 -6','arc -4 -5','arc -4 -7','arc -2 -7',
  'arc -5 -7','mine 4 1 5','power 3 2 5'],
 ['mine 4 1 6','power 3 2 6'],
 [],
]

// Every production line has two player orders, charged through the same
// placement code as a drag from the mine to the plant, then to the reactor.
const plumbing={
  1:[[-4,3,-3,3]],
  2:[[4,1,3,2]],
  3:[[-8,5,-7,5]],
  5:[[-9,-2,-9,-3]],
  9:[[2,-5,3,-5]]
}
function supply(g){
  for(const i of g.terrain.keys()) if(g.terrain[i]==='cache'&&g.seen[i])g.collect(i)
}
function firstLine(g){
  const a=idOf(5,-2),f=idOf(3,-2)
  for(const error of [g.build(a,'mine'),g.build(f,'foundry'),g.layPipe(pipePath(a,f)).error,g.layPipe(pipePath(f,HOME)).error]){
    if(error)throw Error(error)
  }
  const before=g.stock.metal
  for(let j=0;j<30/TICK&&g.stock.metal===before;j++)g.step()
  if(g.stock.metal===before)throw Error('No alloy arrived at the core')
}
// Spend prep time on the towers covering the busiest turns. Later stages
// reserve alloy for the next expansion, even if another refit could fit.
const preferred={
  gun:['pierce','ricochet','grenade'],
  mortar:['chamber','echo','cluster'],
  arc:['chain','surge','twin'],
  rail:['optic','charger','impact']
}
const focuses=[[-2,2],[2,-2],[-3,0],[4,-1],[-2,-3],[-4,2],[3,-3],[-1,3],[1,-2],[1,3],[-2,0]]
  .map(([x,z])=>idOf(x,z))
// The second arc line slows armored enemies along the northwestern bends.
// Space out voltage fields and focus these towers on the toughest target.
const interceptors=new Set(stages.slice(10).flat().filter(order=>order.startsWith('arc ')).map(order=>{
  const [,x,z]=order.split(' ')
  return idOf(Number(x),Number(z))
}))
const voltage=new Set([idOf(-6,0),idOf(-2,-7)])
function refit(g,seconds){
  const stage=g.wave+1
  const reserve=[0,95,300,95,90,40,185,100,155,125,150,150,80,55,0,0][stage]
  const weight=b=>focuses.includes(b.i)?focuses.indexOf(b.i):focuses.length
  const ranked=g.guns.slice().sort((a,b)=>weight(a)-weight(b)||a.level-b.level)
  for(let j=0;j<Math.round(seconds/TICK);j++){
    for(const b of ranked){
      if(b.upgrade)continue
      if(choicesFor(b).length){
        const intercept=interceptors.has(b.i)
        const skills=intercept?['frost',voltage.has(b.i)?'reach':'surge','twin']:preferred[b.type]
        if(intercept)g.setPriority(b.i,'strong')
        const id=skills[b.skills.length]
        const error=g.chooseSkill(b.i,id)
        if(error)throw Error(error)
      }
      if(j%15)continue
      const cap=focuses.includes(b.i)?Math.min(10,Math.ceil((stage+3)*.85)):Math.min(10,Math.max(1,Math.round((stage-2)*.86)))
      // Leave one last specialization for players to complete in the drill.
      if(b.i===idOf(1,-2)&&b.level===9)continue
      if(b.level>=cap||upgradeTime(b)>seconds-j*TICK-.1)continue
      if(g.stock.metal<levelCost(b)+reserve)continue
      const error=g.upgrade(b.i)
      if(error)throw Error(error)
    }
    g.step()
  }
}
export function simulateCampaign(onPrepared){
  const game=new Game(712,'campaign',null,{classic:true})
  const history=[]
  firstLine(game)
  for(const orders of stages){
    for(const order of orders){
      const [type,x,z,level=1]=order.split(' ')
      const i=idOf(Number(x),Number(z))
      supply(game)
      if(!game.buildings.has(i)){
        const err=game.build(i,type)
        if(err)throw Error(order+' '+err)
      }
      const b=game.buildings.get(i)
      if(b.type!==type)throw Error('Conflicting orders on '+i)
      if(!TYPES[b.type].resource&&b.level<level){
        if(b.level+1!==Number(level))throw Error('Schedule only one refit per facility each wave')
        const err=game.upgrade(i)
        if(err)throw Error(order+' '+err)
      }
    }
    supply(game)
    for(const [mx,mz,fx,fz] of plumbing[game.wave+1]||[]){
      const f=idOf(fx,fz)
      for(const path of [pipePath(idOf(mx,mz),f),pipePath(f,idOf(0,0))]){
        const {error}=game.layPipe(path)
        if(error)throw Error('Wave '+(game.wave+1)+' '+error)
      }
    }
    if([5,8,11].includes(game.wave)){
      const error=game.upgrade(HOME)
      if(error)throw Error('Reactor '+(game.wave+1)+' '+error)
    }
    const prep=game.wave===0?70:game.wave===14?18:38
    refit(game,prep)
    supply(game)
    game.drain()
    onPrepared?.(game)
    if(game.wave===14)return {history,snapshot:game.save(false)}
    game.startWave()
    for(let j=0;j<120/TICK&&game.phase==='combat';j++){
      game.step()
      game.drain()
    }
    if(game.phase!=='prep')throw Error('Could not finish campaign wave '+game.wave)
    history.push({wave:game.wave,clean:game.startedWith===game.hp,kills:game.kills,time:game.elapsed})
  }
  throw Error('Missing final checkpoint')
}
