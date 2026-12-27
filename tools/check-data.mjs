import {fileURLToPath} from 'node:url'
import {readdir} from 'node:fs/promises'
import {catalog as c} from '../src/config/catalog.js'
import {Game} from '../src/game/sim.js'
import {idOf,CORE} from '../src/game/data.js'
import {flowField} from '../src/game/map.js'
import {readDrill} from './drill.mjs'

function checkLesson(mode){
  const game=new Game(1,mode),gate=game.nests[0].i
  const posts=c.posts[mode],occupied=new Map()
  const steps=()=>flowField(game.terrain,occupied)[gate]
  const original=steps()
  if(original<0||game.seen[gate])throw Error('posts.csv · '+mode+' 的虫巢必须在雾中且有路可走')
  for(const [role,point] of Object.entries(posts)){
    if(role==='ridge'||role.startsWith('gap'))continue
    occupied.set(idOf(...point),true)
  }
  const direct=steps()
  if(direct<0)throw Error('posts.csv · '+mode+' 的教学部署会封死路线')
  if(mode==='academy'){
    for(const role of ['gapA','gapB'])occupied.set(idOf(...posts[role]),true)
    if(steps()<=direct)throw Error('posts.csv · 隘口两处防护墙需要让敌人绕行，并保留可走的路线')
  }
  for(const plant of mode==='academy'?['ammo','foundry']:['ammo','power']){
    const {input,output}=c.recipes[plant]
    if(!posts[input]||output!==(plant==='foundry'?'metal':plant))
      throw Error('recipes.csv · '+mode+' 无法按教学流程生产 '+plant)
  }
}

// Validate actual generated fields in addition to the table schema. Check the
// normal starting seed during a build and a wider sample in the editor check.
export function checkWorlds(seeds=[712]){
  for(const mode of Object.keys(c.exercises))checkLesson(mode)
  for(const mode of Object.keys(c.maps))for(const seed of seeds){
    try{
      const game=new Game(seed,mode)
      if(CORE.some(i=>game.terrain[i]))throw Error('矿区与核心重叠')
      for(const n of game.nests)if(game.field[n.i]<0)throw Error(n.code+' 虫巢到核心无路可走')
      for(const id of Object.keys(c.ores)){
        if(!game.terrain.some((v,i)=>v===id&&game.seen[i]))throw Error('初始视野缺少 '+id)
      }
    }catch(error){
      throw Error('maps.csv / sites.csv / nests.csv · '+mode+' 种子 '+seed+' · '+error.message)
    }
  }
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const files=(await readdir(new URL('../data/',import.meta.url))).filter(f=>f.endsWith('.csv'))
  const seeds=Array.from({length:32},(_,i)=>i*1237+712)
  checkWorlds(seeds)
  const g=Game.from(await readDrill())
  if(g.nests.some(n=>g.field[n.i]<0)||!g.startWave())throw Error('drill.json · 无法开始终局演练，请检查地图或重新录制')
  const count=rows=>Object.keys(rows).length
  console.log('配置通过　'+files.length+' 张表　'+count(c.stages)+' 关　'+c.waves.length+' 波　'+count(c.units)+' 种设施　'+count(c.skills)+' 项特化　'+count(c.enemies)+' 种敌人')
  console.log('实机校验通过　两张教学地图、'+seeds.length*count(c.maps)+' 张随机地图与终局演练存档')
}
