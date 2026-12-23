import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,objective} from '../src/game/sim.js'
import {TICK,MAX_HP,BUGS,HOME,TYPES,reduction,random} from '../src/game/data.js'
import {Progress} from '../src/game/progress.js'
import {gesturePath} from '../src/game/pipes.js'
import {GATE,RANGE_POSTS as q} from '../src/game/academy.js'
import {guideCue} from '../src/guide.js'

function exercise({inactive=[],reload=false,idle=0,pace}={}){
  let g=Game.range()
  const waves=[],issued=[],orders=[]
  assert.equal(g.stock.metal,9999)
  assert.equal(g.cap.metal,9999)
  assert.equal(g.buildings.size,0)
  assert.equal(g.seen[GATE.i],0)
  assert.ok(g.build(q.arc,'arc'))
  assert.equal(g.startWave(),false)
  for(let k=0;k<65;k++){
    const task=objective(g)
    const lesson=g.lesson
    if(g.ended)return {g,waves,issued,orders}
    assert.equal(g.nextIn,null)
    if(lesson==='complete')return {g,waves,issued,orders}
    assert.equal(g.phase,'prep')
    assert.ok(guideCue({game:g,prefs:{}}).text)
    if(orders.at(-1)!==lesson)orders.push(lesson)
    // Reading the dialogue advances both plants, including deliveries
    // while choosing placement. Re-read the order if goods have arrived.
    if(pace){
      for(let j=Math.floor(pace()*6/TICK);j>0;j--)g.step()
      if(g.lesson!==lesson)continue
    }
    if(task.tool){
      const {tool,at,from,to}=task
      issued.push(tool==='pipe'?[from,to]:tool)
      if(tool==='pipe')assert.equal(g.layPipe(gesturePath(g,from,to)).error,null)
      else assert.equal(g.build(at,tool),null)
    }else{
      const combat=['ready','detour','last'].includes(lesson)
      if(combat){
        for(let j=0;j<idle/TICK;j++)g.step()
        assert.equal(g.phase,'prep')
        for(const b of g.guns)if(inactive.includes(b.type))b.off=true
        const money=g.stock.metal
        g.advanceGuide()
        assert.equal(g.stock.metal,money)
        assert.equal(g.phase,'combat')
        assert.equal(g.lesson,'battle')
        assert.equal(g.known.size,0)
        if(reload)g=Game.from(g.save())
      }else{
        assert.equal(g.startWave(),false)
        g.advanceGuide()
      }
      const {hp,kills}=g
      for(let j=0;j<80/TICK&&(g.lesson===lesson||g.phase==='combat');j++){
        g.step()
        if(reload&&j===80)g=Game.from(g.save())
      }
      assert.notEqual(g.lesson,lesson,'stuck on '+lesson)
      if(combat)waves.push({kills:g.kills-kills,lost:hp-g.hp})
    }
    if(reload)g=Game.from(g.save())
  }
  assert.fail('course never completed')
}
test('The second tutorial uses real ore deliveries, all four towers and three scripted waves, including after reloading',()=>{
  const {g,waves,issued,orders}=exercise({reload:true})
  assert.deepEqual(issued,['mine','ammo',[q.iron,q.ammo],[q.ammo,HOME],'gun','mine','power',
    [q.crystal,q.power],[q.power,HOME],'arc','mortar','rail'])
  assert.deepEqual(orders,['munitions','ballistics','ready','armor','energy','electric','detour','types','salvo','last'])
  assert.deepEqual(waves,[{kills:5,lost:0},{kills:3,lost:0},{kills:40,lost:0}])
  assert.equal(g.hp,MAX_HP)
  assert.equal(g.kills,48)
  assert.equal(g.known.size,0)
  assert.deepEqual(g.planFor(3).mix,{brute:10,swift:30})
  assert.equal(g.startWave(),false)
  assert.equal(g.lesson,'complete')
  assert.ok(g.guns.every(b=>b.done>0))
  assert.deepEqual(exercise({idle:40}).waves,waves)
})
test('Different reading and construction times never starve the four-tower defense',()=>{
  for(let i=0;i<12;i++){
    const {g}=exercise({pace:random(216+i*73),reload:i%3===0})
    assert.equal(g.lesson,'complete')
    assert.equal(g.kills,48)
    assert.equal(g.hp,MAX_HP)
  }
})
test('The armored wave counters an unsupported machine gun and the last wave needs group damage',()=>{
  const heavy=exercise({inactive:['arc']}).waves[1]
  assert.equal(heavy.kills,0)
  assert.equal(heavy.lost,3*BUGS.brute.hit)
  const hp=Math.round(BUGS.swift.hp*Game.range().planFor(3).hpFactor)
  assert.ok(TYPES.rail.damage*(1-reduction(BUGS.swift.magic))<hp)
  assert.ok(TYPES.mortar.damage*(1-reduction(BUGS.swift.physical))>=hp)
  for(const type of ['mortar','rail']){
    const loss=exercise({inactive:[type]}).waves[2].lost
    assert.ok(loss>250&&loss<MAX_HP,'removing '+type+' should expose the other resistance')
  }
  const unsupported=exercise({inactive:['mortar','rail']})
  assert.equal(unsupported.g.phase,'defeat')
  assert.equal(unsupported.waves[2].lost,MAX_HP)
  assert.ok(unsupported.waves[2].kills<30)
})
test('An existing campaign does not bypass either tutorial. Replays do not relock cleared stages',()=>{
  const p=new Progress(null),north=Game.academy(),second=Game.range(),g=new Game()
  assert.equal(p.allowed('academy'),true)
  assert.equal(p.allowed('range'),false)
  assert.equal(p.allowed('campaign'),false)
  assert.equal(p.allowed('invented'),false)
  assert.equal(p.finish(north),false)
  second.lesson='complete'
  assert.equal(p.finish(second),false)
  g.phase='victory'
  assert.equal(p.finish(g),false)
  north.lesson='complete'
  assert.equal(p.finish(north),true)
  assert.equal(p.allowed('range'),true)
  assert.equal(p.allowed('campaign'),false)
  assert.equal(p.finish(second),true)
  assert.equal(p.allowed('campaign'),true)
  assert.equal(p.finish(g),true)
  assert.equal(p.finish(north),false)
  const copy=new Progress(JSON.parse(JSON.stringify(p)),Game.academy(),Game.range())
  assert.equal(copy.cleared,3)
  assert.ok(copy.allowed('campaign'))
  assert.equal(new Progress(null,north,null).cleared,1)
  assert.equal(new Progress(null,null,second).cleared,0)
  assert.equal(new Progress(null,north,second).cleared,2)
})
test('First sighting requires actual visibility, only occurs once, survives saving and never includes the boss',()=>{
  const g=new Game(),p=new Progress()
  g.startWave()
  g.step()
  assert.ok(g.enemies.length)
  assert.deepEqual(g.sightings,{})
  assert.ok(!g.drain().some(e=>e.kind==='sighting'))
  for(let k=0;k<10/TICK&&!Object.keys(g.sightings).length;k++)g.step()
  const events=g.drain().filter(e=>e.kind==='sighting')
  assert.equal(events.length,1)
  const {type,max}=events[0]
  assert.ok(g.enemies.some(e=>g.visible(e)&&e.type===type))
  assert.ok(p.encounter(type,max))
  assert.equal(p.encounter(type,max),false)
  assert.equal(p.encounter('boss',1000),false)
  assert.deepEqual(p.pending(g),[type])
  const restored=Game.from(g.save())
  assert.deepEqual(p.pending(restored),[type])
  p.contacts[type].read=true
  const later=new Progress(JSON.parse(JSON.stringify(p)))
  assert.deepEqual(later.pending(restored),[])
  for(let k=0;k<10/TICK;k++)restored.step()
  assert.ok(!restored.drain().some(e=>e.kind==='sighting'&&e.type===type))
  g.spawn({source:g.enemies[0].from,type:'boss',offset:0,v:1})
  g.move(0)
  assert.equal(g.sightings.boss,undefined)
})
