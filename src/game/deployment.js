import {DEFENSE,TYPES,ORDER} from './data.js'

import {catalog} from '../config/catalog.js'
export const LIMITS={towers:catalog.rules.towerSlots,tactics:catalog.rules.tacticSlots}
export const TACTICS=ORDER.filter(key=>TYPES[key].group===2&&key!=='wall')
export const REQUIREMENTS=Object.fromEntries(Object.values(catalog.stages).filter(s=>s.required.length).map(s=>[s.id,s.required]))
export function defaultKit(mode){
  const stage=catalog.stages[mode]??catalog.stages.campaign
  return {towers:[...stage.towers],tactics:[...stage.tactics]}
}
export function kitFor(mode,picks){
  const defaults=defaultKit(mode),kit={}
  for(const [name,pool] of [['towers',DEFENSE],['tactics',TACTICS]]){
    const required=(REQUIREMENTS[mode]||[]).filter(key=>pool.includes(key))
    const selected=Array.isArray(picks?.[name])?picks[name]:defaults[name]
    kit[name]=[...new Set([...required,...selected.filter(key=>pool.includes(key))])].slice(0,LIMITS[name])
  }
  return kit
}
export function equipped(kit,key){
  return key==='wall'||TYPES[key]?.group===0||kit.towers.includes(key)||kit.tactics.includes(key)
}
