import {TYPES,BUGS,X,Z,dist2,rangeOf,COOLDOWN_EPS} from './data.js'

import {catalog} from '../config/catalog.js'
const {rules}=catalog

// Industry retains its own refit curve. A tactical installation has no paid
// level, even if it was originally built under a higher-level core.
export function buildingMaxHp(level,type='gun',coreLevel=1){
  const group=TYPES[type].group
  if(group===2)return Math.min(rules.tacticCap,rules.tacticHP*coreLevel)
  return group===1?rules.towerHP*level:rules.factoryHP+rules.factoryGrowth*(level-1)
}
export function syncHull(b,coreLevel,restore=false){
  const max=buildingMaxHp(b.level,b.type,coreLevel)
  const hp=Number.isFinite(b.hp)?b.hp:max
  const missing=Math.max(0,(b.maxHp??max)-hp)
  b.maxHp=max
  // An old, individually upgraded tactical unit can have more damage than
  // its new core-based maximum. A migration must not destroy a live unit.
  b.hp=hp<=0?0:Math.min(max,restore?hp:Math.max(1,max-missing))
  if(b.wall)syncHull(b.wall,coreLevel,restore)
}
export function strongestTower(g){
  let best=null,attack=-1
  for(const b of g.guns){
    if(b.hp<=0)continue
    const value=g.damageOf(b)
    if(value>attack){best=b;attack=value}
  }
  return best
}
function setBroken(g,b,broken){
  b.wreck=broken
  if(broken){
    b.laserTarget=null
    if(b.type==='repair'){b.drones=[];b.repairClock=0}
  }
  g.emit(broken?'wreck':'restored',{i:b.i,type:b.type,x:X(b.i),z:Z(b.i)})
}
// Use this hook for every source of building damage. A wreck keeps its
// footprint and machinery. The first repair makes it functional again.
export function reconcileHull(g,b){
  if((b.hp<=0)===!!b.wreck)return false
  b.hp=Math.max(0,b.hp)
  setBroken(g,b,b.hp===0)
  return true
}
export function shock(g,x,z,radius,amount,heavy=false){
  let changed=false,vision=false
  for(const b of g.buildings.values()){
    if((X(b.i)-x)**2+(Z(b.i)-z)**2>radius*radius)continue
    function damage(part){
      if(part.hp<=0)return
      part.hp=Math.max(0,part.hp-amount)
      part.hitAt=g.time
      if(reconcileHull(g,part)){
        changed=true
        if(part.type==='beacon')vision=true
      }
    }
    damage(b)
    if(b.wall)damage(b.wall)
  }
  if(changed)g.updateWorld(vision)
  g.emit('shock',{x,z,r:radius,heavy})
}
export function sandAttack(g,e,dt){
  const pulse=BUGS[e.type].pulse
  if(!pulse)return
  const heavy=e.type==='devourer'
  const target=heavy?strongestTower(g):null
  if(heavy)e.lock=target?.i??null
  e.pulseIn=(e.pulseIn??pulse.interval)-dt
  if(e.pulseIn>COOLDOWN_EPS)return
  e.pulseIn=pulse.interval
  if(heavy&&!target)return
  shock(g,heavy?X(target.i):e.x,heavy?Z(target.i):e.z,pulse.radius,pulse.damage,heavy)
}

// A negative destination addresses the supporting wall underneath the pad.
export function droneDestination(g,key){
  return key<0?g.buildings.get(-key-1)?.wall:g.buildings.get(key)
}
export function assignments(g,station,sites=g.buildings.values(),out=[]){
  out.length=0
  if(station.hp<=0||station.off)return out
  const r2=rangeOf(station)**2
  // Keep only the three lowest hit point values. Stable ties avoid sending
  // drones back and forth when several buildings have equal damage.
  let first=Infinity,second=Infinity,third=Infinity
  const consider=(b,key)=>{
    if(b.hp>=b.maxHp||b.hp>=third)return
    if(b.hp<first){
      third=second;second=first;first=b.hp
      out[2]=out[1];out[1]=out[0];out[0]=key
    }else if(b.hp<second){
      third=second;second=b.hp
      out[2]=out[1];out[1]=key
    }else{third=b.hp;out[2]=key}
  }
  for(const b of sites){
    if(dist2(b.i,station.i)>r2)continue
    consider(b,b.i)
    if(b.wall)consider(b.wall,-b.i-1)
  }
  if(out.length){
    out[1]??=out[0]
    out[2]??=out[0]
  }
  return out
}
export function maintain(g,dt){
  let changed=false,vision=false
  for(const s of g.stations){
    if(s.hp<=0)continue
    // A new wound can redirect the flight without resetting its timer.
    const sites=g.damaged||g.buildings.values()
    s.drones=assignments(g,s,sites,s.drones)
    if(!s.drones.length){s.repairClock=0;continue}
    s.repairClock=(s.repairClock||1)-dt
    if(s.repairClock>COOLDOWN_EPS)continue
    for(const key of s.drones){
      const b=droneDestination(g,key)
      if(!b||b.hp>=b.maxHp)continue
      b.hp=Math.min(b.maxHp,b.hp+rules.droneHeal)
      if(reconcileHull(g,b)){
        changed=true
        if(b.type==='beacon')vision=true
      }
    }
    assignments(g,s,g.damaged||g.buildings.values(),s.drones)
    s.repairClock=s.drones.length?1:0
  }
  if(changed)g.updateWorld(vision)
}
