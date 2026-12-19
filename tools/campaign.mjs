import {Game} from '../src/game/sim.js'
import {idOf,TICK} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'

// Play the same economic and combat rules during the build to generate a small,
// reproducible late-game checkpoint. Each string is "type x z [desired level]".
const stages=[
 ['mine -4 3','ammo -3 3','gun -2 0','gun -3 -2'],
 ['mine 4 1','power 3 2','arc -3 0'],
 ['beacon -7 0','mine -8 5','foundry -7 5','rail -2 2','wall -4 -3','wall -4 -2','wall -4 -1','wall -4 0'],
 ['beacon 1 -6 2','mortar 1 -2','wall -1 -5','wall -1 -4','wall -1 -3','wall -1 -2'],
 ['mine -9 -2','power -9 -3','rail -2 -3'],
 ['mine -4 3 2','ammo -3 3 2','arc -3 0 2','mortar 1 -2 2'],
 ['beacon 7 0 2','mortar 2 0','rail 4 -1','wall 5 -1','wall 5 0','wall 5 1','wall 5 2'],
 ['power 3 2 2','mine 4 1 2','rail 4 -1 2','arc 3 -3'],
 ['mine 2 -5','ammo 3 -5','rail -2 -3 2','rail -2 2 2','mortar -5 2'],
 ['beacon 1 7 3','mortar 1 3 2','arc -1 3','wall 0 5','wall 1 5','wall 0 6'],
 ['mine -9 -2 2','power -9 -3 2','gun 2 2','arc 4 3','rail 2 -2'],
 ['rail 2 -2 2','gun -2 0 2','gun -3 -2 2','mortar -5 2 2','mortar 2 0 2','arc 3 -3 2','beacon 7 0 3','beacon 1 -6 3'],
 ['mine 2 -5 2','ammo 3 -5 2','arc -1 3 2','arc 4 3 2','gun 2 2 2','rail 2 -2 3','mortar 1 -2 3'],
 ['rail 4 -1 3','mortar -5 2 3','mortar 2 0 3','gun -3 -2 3','arc -3 0 3','arc 4 3 3'],
 ['rail -2 2 3','rail -2 -3 3','arc 3 -3 3','mortar 1 3 3','arc -1 3 3','gun -2 0 3','gun 2 2 3']
]

// Every production line has two player orders, charged through the same
// placement code as a drag from the mine to the plant, then to the reactor.
const plumbing={
  1:[[5,-2,3,-2],[-4,3,-3,3]],
  2:[[4,1,3,2]],
  3:[[-8,5,-7,5]],
  5:[[-9,-2,-9,-3]],
  9:[[2,-5,3,-5]]
}
function supply(g){
  for(const i of g.terrain.keys()) if(g.terrain[i]==='cache'&&g.seen[i])g.collect(i)
}
export function simulateCampaign(){
  const game=new Game()
  const history=[]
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
      while(b.level<level){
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
    const prep=game.wave===0?55:game.wave===14?10:21
    for(let j=0;j<Math.round(prep/TICK);j++)game.step()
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
