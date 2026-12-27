"""Check the actual HUD geometry when health meters are reused across waves and maps."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(page):
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto((ROOT/'.checks/playtest.html').as_uri())
    page.wait_for_function('()=>!!window.probe',timeout=50000)
    for w,h in [(1440,900),(390,844),(844,390),(320,568)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_function('w=>probe.world.width===w',arg=w)
        for mode,wave in [('range',2),('range',3),('campaign',5),('campaign',15),('dunes',3),('dunes',15)]:
            samples=page.evaluate('''([mode,wave])=>{
              const a=probe,Game=a.game.constructor
              const g=mode==='range'?Game.range():mode==='dunes'?Game.dunes():new Game()
              g.wave=wave
              g.plan=g.planFor(wave)
              g.phase='combat'
              if(g.teaching)g.lesson='battle'
              a.replace(g,{resume:true})
              if(!g.teaching)a.world.panTo(0,-5)
              const samples=[]
              for(const type of Object.keys(g.plan.mix)){
                g.enemies.length=0
                g.spawn({...g.plan.list.find(s=>s.type===type),source:499,v:0,offset:0})
                const mob=g.enemies[0]
                g.spawned=1
                for(const fraction of [1,.5,.001]){
                  mob.hp=mob.max*fraction
                  a.hud.update(true)
                  if(document.getElementById('waveFill').style.width!=='100%')throw Error('Wave started empty')
                  const bar=document.querySelector('.mobHP:not([hidden])')
                  if(!bar)throw Error('Missing bar: '+[mode,wave,type,fraction,innerWidth,innerHeight])
                  const fill=bar.firstChild.getBoundingClientRect()
                  const track=bar.getBoundingClientRect()
                  samples.push([type,fraction,fill.width/track.width,fill.width,fill.height])
                }
                g.enemies.length=0
                a.hud.update(true)
                if(document.querySelector('.mobHP:not([hidden])'))throw Error('Stale health bar')
                const left=parseFloat(document.getElementById('waveFill').style.width)
                if(Math.abs(left-100*(g.plan.count-1)/g.plan.count)>.001)throw Error('Incorrect remaining count')
              }
              return samples
            }''',[mode,wave])
            for kind,expected,ratio,width,height in samples:
                assert width>=.95 and height>=3.3,(w,mode,wave,kind,expected,width,height)
                if expected>=.5:assert abs(ratio-expected)<.045,(w,mode,wave,kind,expected,ratio)
    assert not errors,errors
    print('PASS full, damaged and low health, pooled bars in the second course and both campaigns at four viewport sizes')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:run(browser.new_page(viewport={'width':1440,'height':900}))
        finally:browser.close()
