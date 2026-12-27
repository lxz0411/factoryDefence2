import {DEFENSE,TYPES,ORDER} from './data.js'

export const LIMITS={towers:4,tactics:3}
export const TACTICS=ORDER.filter(key=>TYPES[key].group===2&&key!=='wall')
export const REQUIREMENTS={academy:['gun','beacon'],range:['gun','mortar','arc','rail']}
export const defaultKit=mode=>({
  towers:[...DEFENSE].slice(0,LIMITS.towers),
  tactics:mode==='dunes'?['beacon','depot','repair']:['beacon','depot','charge']
})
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
