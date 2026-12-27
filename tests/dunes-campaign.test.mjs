import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/game/sim.js'
import {idOf as at,TICK,HOME,levelCost,MAX_HP,TARGET_WAVE} from '../src/game/data.js'
import {pipePath} from '../src/game/pipes.js'
import {choicesFor,upgradeTime} from '../src/game/skills.js'

// Reproduce one complete seeded run using only player orders and simulation time.
// The same loadout, stock limits, visibility and costs apply as in the browser.
test('a desert expedition can clear all fifteen waves, even with a mid-boss reload',()=>{
  let g=Game.dunes(2137)
  const skills={gun:['pierce','ricochet','grenade'],mortar:['chamber','echo','siege'],arc:['frost','surge','twin'],rail:['optic','charger','impact']}
  function loot(){
    for(let i=0;i<g.terrain.length;i++)if(g.terrain[i]==='cache'&&g.seen[i])g.collect(i)
  }
  function check(msg,context){assert.equal(msg,null,context+' '+(msg||''))}
  function line(x,z,u,v){
    const a=at(x,z),b=at(u,v),plant={titanium:'foundry',iron:'ammo',crystal:'power'}[g.terrain[a]]
    check(g.build(a,'mine'),['mine',x,z])
    check(g.build(b,plant),[plant,u,v])
    for(const path of [pipePath(a,b),pipePath(b,HOME)])check(g.layPipe(path).error,['pipe',x,z])
  }
  function adds(s,type='wall'){
    for(const a of s.split(' ')){
      if(!a)continue
      const [x,z]=a.split(',').map(Number)
      const i=at(x,z)
      check(g.build(i,type),[type,x,z])
      if(type==='beacon')loot()
      if(type==='arc')g.setPriority(i,'strong')
    }
  }
  function upgrade(x,z){check(g.upgrade(at(x,z)),['upgrade',x,z])}
  function plan(n){
    switch(n){
      case 1:
        line(-1,-4,-1,-3);line(4,3,3,3);adds('-2,1 -3,-1','gun')
        upgrade(-1,-4);upgrade(-1,-3)
        break
      case 2:
        line(-4,-1,-4,0);adds('-2,2','arc')
        break
      case 3:
        // Leave one path to the west side of the core and fold it around the south.
        adds('-5,3','beacon')
        adds('-2,-1 -1,-2 0,-2 1,-2 2,-1 2,0 2,1 1,2 0,2 -1,2')
        adds('-4,1 -4,2 -4,3 -3,4 -2,4 -1,4 0,4 1,4 2,2')
        break
      case 4:
        g.sell(at(2,2));adds('2,2','rail')
        line(-8,5,-7,5);adds('4,4','beacon');adds('4,6')
        break
      case 5:
        g.sell(at(-1,2));adds('-1,2','mortar')
        // Two stations are mounted on the original wall.
        adds('0,2','repair');upgrade(-1,-4);upgrade(-1,-3)
        break
      case 6:
        check(g.upgrade(HOME),'core');upgrade(-4,-1);upgrade(-4,0)
        break
      case 7:
        line(6,0,5,0);adds('1,4','repair')
        break
      case 8:
        check(g.upgrade(HOME),'core')
        adds('3,7','mortar')
        g.sell(at(4,6));adds('4,6','gun')
        upgrade(4,3);upgrade(3,3)
        break
      case 9:
        adds('1,-5','beacon')
        adds('6,3','rail')
        g.sell(at(1,2));adds('1,2','arc')
        upgrade(6,0);upgrade(5,0)
        break
      case 10:
        check(g.upgrade(HOME),'core')
        adds('4,8','arc')
        adds('6,8','repair')
        upgrade(-4,-1);upgrade(-4,0)
        break
      case 11:
        line(2,5,1,5)
        adds('8,4 -4,-4','beacon')
        adds('3,8 2,7','mortar')
        adds('4,9','arc')
        upgrade(4,3);upgrade(3,3)
        upgrade(6,0);upgrade(5,0)
        break
      case 12:
        check(g.upgrade(HOME),'core')
        adds('2,8 3,9','rail')
        adds('1,7 1,6','arc')
        upgrade(-4,-1);upgrade(-4,0)
        upgrade(6,0);upgrade(5,0)
        upgrade(2,5);upgrade(1,5)
        break
      case 13:
        adds('-1,6 8,7','gun')
        adds('1,8 2,9','mortar')
        upgrade(4,3);upgrade(3,3)
        upgrade(2,5);upgrade(1,5)
        break
    }
  }
  function arm(){
    for(const b of g.guns)if(choicesFor(b).length)check(g.chooseSkill(b.i,skills[b.type][b.skills.length]),['choose',b.type])
  }
  function prepare(n){
    // Once the economy is running, spend spare alloy on the lowest-level towers.
    const min=[0,135,190,185,205,240,215,250,250,300,300][n]??5
    const cap=Math.min(10,2+n)
    for(let i=0;i<(n===1?86:37)/TICK;i++){
      if(i%15===0){
        arm()
        const list=g.guns.slice().sort((a,b)=>a.level-b.level)
        for(const b of list){
          if(b.level>=cap||b.upgrade||b.hp<=0||g.nextIn<upgradeTime(b)+.3||g.stock.metal<min+levelCost(b))continue
          check(g.upgrade(b.i),['up',b.type])
        }
      }
      g.step()
    }
    arm();loot()
  }
  let repairs=0,shocks=0,bossShocks=0,resumed=false
  for(let wave=1;wave<=TARGET_WAVE;wave++){
    plan(wave)
    prepare(wave)
    assert.equal(g.phase,'prep')
    const count=g.plan.count,previous=g.kills
    assert.ok(g.startWave())
    for(let j=0;j<240/TICK&&g.phase==='combat';j++){
      if(j%15===0){
        arm()
        const e=g.enemies.find(e=>e.type==='devourer'||e.type==='queen'||e.type==='worm')
        if(e&&g.visible(e)&&!g.strikeIssue()&&g.seen[e.from])check(g.strike(e.from),'strike')
      }
      g.step()
      if(g.stations.some(s=>s.drones?.length))repairs++
      for(const event of g.drain())if(event.kind==='shock'){
        if(event.heavy)bossShocks++
        else shocks++
      }
      if(!resumed&&bossShocks){
        const h=Game.from(g.save())
        assert.deepEqual(h.loadout,g.loadout)
        assert.deepEqual(h.field,g.field)
        assert.equal(h.enemies.find(e=>e.type==='devourer').pulseIn,20)
        g=h
        resumed=true
      }
    }
    assert.equal(g.kills-previous,count,'wave '+wave)
    assert.equal(g.hp,MAX_HP)
  }
  assert.ok(resumed&&repairs>0&&shocks>0&&bossShocks>1)
  assert.equal(g.phase,'victory')
  assert.equal(g.kills,2699)
  assert.equal(g.stations.filter(s=>s.wall).length,2)
})
