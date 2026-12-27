import {catalog} from '../config/catalog.js'
import {BUGS,isBoss} from './data.js'

// A cleared stage stays cleared while its save slot is being replayed.
// Existing campaign positions are retained but do not grant tutorial credit.
export const STAGES=Object.keys(catalog.stages)
export class Progress {
  constructor(stored,academy,range,campaign,dunes){
    const cleared=stored?.cleared
    this.cleared=Number.isInteger(cleared)&&cleared>=0&&cleared<=STAGES.length?cleared:0
    this.contacts={}
    for(const [type,entry] of Object.entries(stored?.contacts||{})){
      if(!Object.hasOwn(BUGS,type)||isBoss(type)||!(entry?.hp>0&&Number.isFinite(entry.hp)))continue
      this.contacts[type]={hp:entry.hp,read:!!entry.read}
    }
    if(academy)this.finish(academy)
    if(range)this.finish(range)
    if(campaign)this.finish(campaign)
    if(dunes)this.finish(dunes)
  }
  allowed(mode){
    const index=STAGES.indexOf(mode)
    return index>=0&&index<=this.cleared
  }
  // Progress is a contiguous prefix. GM grants credit through the chosen
  // stage without changing its save slot or inventing a completed game.
  grantThrough(mode){
    const count=STAGES.indexOf(mode)+1
    if(count<=this.cleared)return false
    this.cleared=count
    return true
  }
  finish(g){
    if(STAGES[this.cleared]!==g.mode)return false
    if(g.teaching?g.lesson!=='complete':g.phase!=='victory'&&!g.endless)return false
    this.cleared++
    return true
  }
  encounter(type,hp){
    if(isBoss(type)||!Object.hasOwn(BUGS,type)||this.contacts[type])return false
    this.contacts[type]={hp,read:false}
    return true
  }
  pending(g){
    if(g.mode==='academy')return []
    // The second course teaches the click on every playthrough, even when
    // a previous course, an older save or the campaign marked it as read.
    if(needsContact(g))return ['crawler']
    return Object.keys(g.sightings).filter(type=>this.contacts[type]?.read===false)
  }
}

export const guideKey=g=>g.lesson+':'+g.wave
export function needsContact(g){
  return g.mode==='range'&&g.wave===1&&!!g.sightings.crawler&&g.guideRead!=='battle:1'&&
    (g.lesson==='battle'||g.guidePending==='battle:1')
}
