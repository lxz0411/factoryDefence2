import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {parseCSV,table} from '../src/config/csv.js'
import {catalog,loadCatalog,readSheet} from '../src/config/catalog.js'
import {bindings} from '../src/ui/model/controls.js'
import {readDrill} from '../tools/drill.mjs'
import {Game} from '../src/game/sim.js'
import {eliteSlots} from '../src/game/data.js'

// Edit only this loader's input. No test modifies a user's working sheets,
// generated page or the live preview.
function tune(...changes){
  const edits={}
  for(const [file,from,to] of changes){
    const key=file+'.csv'
    const original=edits[key]??readSheet(key)
    assert.ok(original.includes(from),'missing fixture in '+key+' '+from)
    edits[key]=original.replace(from,()=>to)
  }
  return loadCatalog(name=>edits[name]??readSheet(name))
}

test('UTF-8 spreadsheet data handles quoted commas, CRLF, empty fields, quotes and multi-line cells',()=>{
  const {names,rows}=parseCSV('\uFEFFID,标题,说明\r\na,"铝,铜","有""氧""\r\n供应"\r\n\r\nb,蓝晶,')
  assert.deepEqual(names,['ID','标题','说明'])
  assert.deepEqual(rows,[{line:2,cells:['a','铝,铜','有"氧"\n供应']},{line:5,cells:['b','蓝晶','']}])
  assert.deepEqual(parseCSV('a,b\r1,2\r').rows,[{line:2,cells:['1','2']}])
})
test('bad quoting reports the source file and physical row including after embedded newlines',()=>{
  for(const input of ['a\n"x','a\n"x"y','a\nx"y'])assert.throws(()=>parseCSV(input,'plans.csv'),/plans\.csv 第 2 行/)
  assert.throws(()=>table(()=>'a,b\n"x\nz",1\n2','goods','a,b'),/goods\.csv 第 4 行.*2 列/)
  assert.throws(()=>parseCSV('ID,ID\nfoo,bar'),/重复/)
  assert.throws(()=>table(()=>'A,B\n1,2','sheet','B,C'),/缺少列 C.*未知列 A/)
  assert.equal(table(()=>'B,A\n2,1','sheet','A,B')[0].int('A'),1)
})
test('every shipped CSV is loaded exactly once and the embedded catalog round-trips without loss',()=>{
  const reads=[]
  const data=loadCatalog(file=>{reads.push(file);return readSheet(file)})
  assert.deepEqual(reads.sort(),readdirSync(new URL('../data/',import.meta.url)).filter(f=>f.endsWith('.csv')).sort())
  assert.deepEqual(JSON.parse(JSON.stringify(data)),catalog)
})
test('tuning one sheet updates its consumers without cross-contaminating the default catalog',()=>{
  const changed=tune(
    ['recipes','ammo,iron,2,ammo,12,2,','ammo,iron,3,ammo,15,1.5,'],
    ['rules','prep,40,','prep,52,'],['rules','droneHeal,2,','droneHeal,7,'],
    ['effects','burst,shots,5,','burst,shots,7,'],
    ['units','机枪塔,4,60,','机枪塔,4,74,'],
    ['waves','1,12,11,','1,18,11,'])
  assert.equal(changed.units.ammo.detail,'3 赤铜矿 → 15 弹药')
  assert.equal(changed.recipes.ammo.cycle,1.5)
  assert.equal(changed.units.gun.cost,74)
  assert.equal(changed.waves[0].count,18)
  assert.match(changed.units.repair.desc,/恢复 7 点/)
  assert.match(changed.manual.explore.body,/52 秒/)
  assert.match(changed.manual.service.body,/恢复 7 生命/)
  assert.match(changed.skills.burst.desc,/7 发/)
  assert.equal(catalog.waves[0].count,12)
  assert.equal(catalog.units.gun.cost,60)
})
test('editable bindings agree with labels, keyboard events, hotbar, manual and underground actions',()=>{
  const data=tune(['controls','pipeLayer,P,','pipeLayer,I,'],['units','扩展仓库,K,','扩展仓库,O,'])
  const {labels,lookup}=bindings(data)
  assert.equal(labels.pipeLayer,'I')
  assert.equal(lookup('KeyI').action,'pipeLayer')
  assert.equal(lookup('KeyP').action,undefined)
  assert.equal(lookup('KeyO').tool,'depot')
  assert.equal(lookup('KeyK').tool,undefined)
  assert.deepEqual(lookup('Digit1'),lookup('Numpad1'))
  assert.equal(lookup('KeyR',true).action,'pipeBend')
  assert.equal(lookup('KeyX',true).action,'pipeRemove')
  assert.equal(lookup('KeyR').action,'pitch')
  assert.equal(lookup('NumpadEnter').action,'startWave')
  assert.match(data.units.mine.desc,/按 I /)
  assert.match(data.manual.alloy.body,/按 I /)
})
test('unknown, duplicate or unsafe data cannot silently turn into game markup',()=>{
  assert.throws(()=>tune(['rules','prep,40,','firstPrep,40,']),/rules\.csv 第 3 行.*重复/)
  assert.throws(()=>tune(['rules','prep,40,','prep,40s,']),/rules\.csv 第 3 行.*数值/)
  assert.throws(()=>tune(['units','机枪塔,4,60,','机枪塔,4,60.1,']),/units\.csv.*整数/)
  assert.throws(()=>tune(['units','#ffc15d','#fake']),/units\.csv.*颜色/)
  assert.throws(()=>tune(['units','采矿机,1','<img>,1']),/units\.csv.*标记/)
  assert.throws(()=>tune(['rules','prep,40,','constructor,40,']),/无效/)
  assert.throws(()=>tune(['tutorial','{stock}','{money}']),/tutorial\.csv.*占位符/)
  assert.throws(()=>tune(['tutorial','「返回地表」','「返回地表']),/tutorial\.csv.*配对/)
  assert.throws(()=>tune(['skills','{shots}','{broken}']),/skills\.csv.*占位符/)
  assert.throws(()=>tune(['manual','{key_pulse}','{key_pulse:pct}']),/manual\.csv.*百分比/)
})
test('bad command collisions are rejected instead of intercepting movement or placement',()=>{
  assert.throws(()=>tune(['controls','pipeLayer,P,','pipeLayer,M,']),/controls\.csv.*重复/)
  assert.throws(()=>tune(['controls','startWave,Enter,','startWave,L,'],['controls','help,H,','help,Enter,']),/controls\.csv.*主菜单/)
  assert.throws(()=>tune(['controls','pipeLayer,P,','pipeLayer,W,']),/controls\.csv.*占用/)
  assert.throws(()=>tune(['units','维修站,N,','维修站,T,']),/units\.csv.*占用/)
})
test('production, specialization and wave references are checked across sheets',()=>{
  assert.throws(()=>tune(['recipes','ammo,iron,2','ammo,copper,2']),/recipes\.csv.*输入/)
  assert.throws(()=>tune(['recipes','ammo,iron,2','ammo,iron,99']),/recipes\.csv.*原料仓/)
  assert.throws(()=>tune(['skills','pierce,gun,3,2','pierce,gun,3,1']),/skills\.csv.*重复/)
  assert.throws(()=>tune(['levels','2,2,3.2','3,2,3.2']),/levels\.csv.*连续/)
  assert.throws(()=>tune(['waves','0.25,0,0,0,0','0.75,0.65,0,0,0']),/waves\.csv.*占比/)
  assert.throws(()=>tune(['stages','gun|beacon,','gun|repair,']),/stages\.csv.*必选/)
  assert.throws(()=>tune(['exercises','range,3,0.9,5,7,swift','range,3,0.9,3,7,swift']),/exercises\.csv.*一致/)
})
test('crowded waves reserve distinct positions for elites and exactly one final boss',()=>{
  for(let count=1;count<=22;count++){
    for(const boss of [null,'boss','devourer']){
      const limit=count-Number(!!boss)
      for(let queens=0;queens<=limit;queens++)for(let worms=0;worms<=limit-queens;worms++){
        const slots=eliteSlots(count,queens,worms,boss)
        assert.equal(slots.size,queens+worms+Number(!!boss))
        assert.ok([...slots.keys()].every(i=>Number.isInteger(i)&&i>=0&&i<count))
        const values=[...slots.values()]
        assert.equal(values.filter(t=>t==='queen').length,queens)
        assert.equal(values.filter(t=>t==='worm').length,worms)
        if(boss)assert.equal(slots.get(Math.floor(count*.46)),boss)
      }
    }
  }
  const dense=tune(['waves','1,12,11,0,0,0,0,0,1,1','1,4,11,0,0,0,1,3,1,1'])
  assert.equal(dense.waves[0].worms,3)
  assert.throws(()=>tune(['waves','15,640,30,','15,7,30,']),/waves\.csv 第 16 行.*首领/)
  assert.throws(()=>tune(['enemies','噬铁虫,普通,','噬铁虫,首领,']),/enemies\.csv.*首领/)
})
test('scenario geography rejects blocked cores, duplicated tiles and tutorial dead ends',()=>{
  assert.throws(()=>tune(['terrain','只能通过布防阻挡。,0','只能通过布防阻挡。,1']),/terrain\.csv.*出怪点/)
  assert.throws(()=>tune(['nests','西,-13,0,1','西,-4,0,1']),/nests\.csv.*视野/)
  assert.throws(()=>tune(['posts','beacon,1,-8','beacon,1,-5']),/posts\.csv.*重复/)
  assert.throws(()=>tune(['posts','beacon,1,-8','beacon,1,-3']),/posts\.csv.*视野塔/)
  assert.throws(()=>tune(['sites','campaign,iron,-4,3','campaign,iron,0,0']),/sites\.csv.*核心/)
  assert.throws(()=>tune(['maps','titanium|iron|crystal','iron|iron|crystal']),/maps\.csv.*矿种/)
})
test('recorded practice starts from a separate, fully developed, playable save',async()=>{
  const drill=await readDrill(),g=Game.from(drill)
  assert.equal(g.wave+1,catalog.waves.length)
  assert.ok(g.buildings.size>0&&g.plants.length&&g.guns.length)
  assert.ok(g.nests.every(n=>g.field[n.i]>=0))
  assert.ok(g.startWave())
  assert.equal(g.plan.count,catalog.waves.at(-1).count)
  assert.equal(drill.phase,'prep')
})

test('a valid delivery cannot stall forever one partial batch below the recipe',()=>{
  const edit=n=>['recipes','ammo,iron,2,ammo,12,2,40,84','ammo,iron,3,ammo,12,2,'+n+',84']
  assert.throws(()=>tune(edit(3)),/recipes\.csv.*原料仓需要至少 4 格/)
  assert.equal(tune(edit(4)).recipes.ammo.buffer,4)
  // Four delivered, six consumed: [4,8,2,6,0], so an 8-slot buffer suffices.
  const factory=n=>['recipes','ammo,iron,2,ammo,12,2,40,84','ammo,iron,6,ammo,12,2,'+n+',84']
  const mine=['resources','#ff9651,2,0.8','#ff9651,4,0.8']
  assert.throws(()=>tune(mine,factory(7)),/至少 8 格/)
  assert.equal(tune(mine,factory(8)).recipes.ammo.buffer,8)
})
test('the lesson script cannot lose its required kit or wave contacts',()=>{
  assert.throws(()=>tune(['stages','gun|beacon,','gun,']),/stages\.csv.*教学/)
  assert.throws(()=>tune(['exercises','range,1,1,1,0,crawler','range,1,1,1,0,swift']),/exercises\.csv.*crawler/)
  assert.throws(()=>tune(['rules','towerPrice,0.15,','towerPrice,0,']),/rules\.csv.*数值/)
  assert.throws(()=>tune(['terrain','all,nest,','all,cave,']),/terrain\.csv.*nest/)
})
test('notification and deployment copy can be tuned with checked substitutions',()=>{
  const edited=tune(['notices','warning,警报,2200','warning,提示,1500'],
    ['rules','shortLength,3,','shortLength,5,'],['units','点击矿脉部署','选择一片矿脉'])
  assert.equal(edited.notices.warning.duration,1500)
  assert.equal(edited.notices.warning.kind,'info')
  assert.equal(edited.unitHints.mine,'选择一片矿脉')
  assert.match(edited.unitHints.power,/蓝晶矿机 · 5 段内加速/)
  assert.throws(()=>tune(['notices','入侵还有 {seconds}','入侵还有 {delay}']),/notices\.csv.*占位符/)
  assert.throws(()=>tune(['notices','warning,警报,2200','warning,警报,-1']),/notices\.csv.*数值/)
})
