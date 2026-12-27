import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {idOf,HOME,TICK} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'

// Coordinate-specific logistics tests use the archived basin, shared with
// the endgame drill. New expedition generation is exercised independently.
export const fixedBasin=(seed=712)=>new Game(seed,'campaign',null,{classic:true})
export const gold=idOf(5,-2),furnace=idOf(3,-2)
export function onboard(g=fixedBasin(),f=furnace) {
  assert.equal(g.build(gold,'mine'),null)
  assert.equal(g.build(f,'foundry'),null)
  for(const path of [pipePath(gold,f),pipePath(f,HOME)])assert.equal(g.layPipe(path).error,null)
  const paid=g.stock.metal
  for(let i=0;i<30/TICK&&g.stock.metal===paid;i++)g.step()
  assert.ok(g.stock.metal>paid)
  assert.equal(g.phase,'prep')
  return g
}

// Leave the two starter ports unconnected for tests that measure isolated
// networks, exact salvo costs or income independent of the smelter.
export function isolated(){
  const g=onboard()
  for(const path of [pipePath(gold,furnace),pipePath(furnace,HOME)])g.layPipe(path,true)
  g.drain()
  return g
}
