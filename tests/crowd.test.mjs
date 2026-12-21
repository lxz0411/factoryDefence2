import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isolated} from './start.mjs'
import {random,idOf} from '../src/game/data.js'
import {blastRadius} from '../src/game/skills.js'

test('dense targeting agrees with an exhaustive count across bucket borders, dead units and fog',()=>{
  const g=isolated(),rng=random(98158)
  for(let i=0;i<700;i++){
    const x=rng()*24-12,z=rng()*22-11,j=idOf(Math.round(x),Math.round(z))
    g.enemies.push({id:i,from:j,to:j,hp:i%11?1:0,progress:rng(),x,z})
  }
  for(let k=0;k<15;k++){
    const b={type:k%2?'arc':'mortar',skills:k%3?['fuse']:[],priority:'pack'}
    const x=-4+k*.5,z=Math.cos(k)*2,r=3.85+k*.1
    const d=b.type==='arc'?2.15:blastRadius(b)
    const candidates=g.enemies.filter(e=>g.visible(e))
    const rows=candidates.filter(e=>(x-e.x)**2+(z-e.z)**2<=r*r).map(e=>({
      e,size:candidates.filter(o=>(o.x-e.x)**2+(o.z-e.z)**2<=d*d).length,
      remaining:g.field[e.from]-e.progress
    }))
    rows.sort((a,b)=>b.size-a.size||a.remaining-b.remaining)
    assert.equal(g.target(b,x,z,r)?.id,rows[0]?.e.id)
    for(const e of g.enemies)if(e.id%29===k)e.hp=0
  }
})
