import {BUGS} from './data.js'

// A cleared stage stays cleared while its save slot is being replayed.
// Existing campaign positions are retained but do not grant tutorial credit.
export const STAGES=['academy','range','campaign']
export class Progress {
  constructor(stored,academy,range){
    const cleared=stored?.cleared
    this.cleared=Number.isInteger(cleared)&&cleared>=0&&cleared<=3?cleared:0
    this.contacts={}
    for(const [type,entry] of Object.entries(stored?.contacts||{})){
      if(!Object.hasOwn(BUGS,type)||type==='boss'||!(entry?.hp>0&&Number.isFinite(entry.hp)))continue
      this.contacts[type]={hp:entry.hp,read:!!entry.read}
    }
    if(academy)this.finish(academy)
    if(range)this.finish(range)
  }
  allowed(mode){
    const index=STAGES.indexOf(mode)
    return index>=0&&index<=this.cleared
  }
  finish(g){
    if(STAGES[this.cleared]!==g.mode)return false
    if(g.teaching?g.lesson!=='complete':g.phase!=='victory')return false
    this.cleared++
    return true
  }
  encounter(type,hp){
    if(type==='boss'||!Object.hasOwn(BUGS,type)||this.contacts[type])return false
    this.contacts[type]={hp,read:false}
    return true
  }
  pending(g){
    return Object.keys(g.sightings).filter(type=>this.contacts[type]?.read===false)
  }
}
