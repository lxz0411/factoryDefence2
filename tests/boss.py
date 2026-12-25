"""Play the real final wave. Only the camera is framed through the playtest probe."""
import os
from pathlib import Path
from unlocked import cleared_profile
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(t):
    errors=[]
    t.on('pageerror',lambda err: errors.append(err.stack or str(err)))
    t.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    t.set_default_timeout(80000)
    cleared_profile(t)
    t.goto((ROOT/'.checks/playtest.html').as_uri())
    loc=t.locator
    press=t.keyboard.press
    wait=lambda js:t.wait_for_function('()=>!!window.probe && ('+js+')')
    read=t.evaluate
    def shot(name):
        t.mouse.move(3,3)
        t.screenshot(path=str(ROOT/'.checks'/('boss-'+name+'.png')))
    def layout():
        return read('''()=>{
            const rect=id=>document.getElementById(id).getBoundingClientRect()
            const meter=rect("bossBar"),prev=rect("top")
            const intersects=r=>meter.x<r.right-1&&meter.y<r.bottom-1&&meter.right>r.left+1&&meter.bottom>r.top+1
            const covered=["top","mission","threat","pauseNote","inspect"].filter(id=>{
                const e=document.getElementById(id)
                return e.checkVisibility({visibilityProperty:true})&&intersects(rect(id))
            })
            for(const id of ["bossPercent","bossHealth","bossBearing","bossResist"]){
                const r=rect(id)
                if(r.left<meter.left||r.right>meter.right||!r.width)covered.push(id)
            }
            return [covered,Math.round(meter.top-prev.bottom),meter.width]
        }''')
    wait('probe.inMenu')
    expect(loc('#bossBar')).to_be_hidden()
    loc('#menuDrill').click()
    wait('probe.game.wave===15 && probe.training')
    expect(loc('#strikeInfo>span')).to_have_text(['100','100'])
    planned=read('()=>probe.game.plan.list.filter(e=>e.type==="boss")')
    assert len(planned)==1
    press('j')
    press('t')
    press('t')
    expect(loc('#bossBar')).to_be_visible(timeout=50000)
    press('t')
    press('Space')
    wait('probe.paused')
    assert read('()=>probe.game.enemies.filter(e=>e.type==="boss").map(e=>e.gate)')==[planned[0]['source']]
    expect(loc('#bossBar')).to_contain_text('蚀星暴君')
    expect(loc('#bossPercent')).to_have_text('100%')
    expect(loc('#bossBar img')).to_have_count(1)
    expect(loc('#bossResist .physical .guard')).to_have_count(3)
    expect(loc('#bossResist .magic .guard')).to_have_count(2)
    expect(loc('#contacts [data-enemy=boss]')).to_have_count(0)
    assert read('()=>document.querySelector("#bossBar img").naturalWidth>=200')
    orig=read('()=>probe.game.elapsed')
    for w,h in [(320,568),(390,844),(844,390),(920,780),(1024,768),(1280,720),(1366,768),(1680,1050)]:
        t.set_viewport_size({'width':w,'height':h})
        wait('probe.world.width==='+str(w))
        t.wait_for_timeout(185)
        result=layout()
        if w in (320,390,844,1280) or result[0]:shot('hud-'+str(w))
        assert not result[0] and 0<=result[1]<=22,(w,h,result)
        if w in (320,844,1280):
            loc('#coreAccess').click()
            expect(loc('#inspect')).to_be_visible()
            assert not layout()[0],(w,h,layout())
            shot('panel-'+str(w))
            loc('#dismiss').click()
    assert orig==read('()=>probe.game.elapsed')
    press('Space')
    wait('probe.game.elapsed>=18.5')
    shot('overview')
    print('PASS one boss at the planned gate, dedicated HP and eight responsive HUD sizes',flush=True)
    wait('probe.game.elapsed>=24.7')
    read('''()=>{let w=probe.world
        w.zoom=1.86
        w.orbit(.88-w.yaw,.66-w.pitch)
        w.panTo(-5.5,10.6)
    }''')
    t.wait_for_timeout(380)
    shot('close')
    wait('probe.game.elapsed>=30.5')
    read('''()=>{const w=probe.world
        w.zoom=1.03
        w.orbit(.69-w.yaw,.785-w.pitch)
        w.panTo(-4,7.4)
    }''')
    t.wait_for_timeout(330)
    shot('attack')
    press('Space')
    wait('probe.paused')
    press('z')
    wait('probe.tool==="pulse"')
    point=read('''()=>{const b=probe.game.enemies.find(e=>e.type==="boss")
        const p=probe.world.project(Math.round(b.x),0,Math.round(b.z))
        return [p.x,p.y,b.hp,probe.game.stock.ammo,probe.game.stock.power]
    }''')
    t.mouse.click(*point[:2])
    assert read('()=>[probe.game.strikeCD,probe.game.stock.ammo,probe.game.stock.power]')==[0,*point[3:]]
    press('Space')
    t.mouse.click(*point[:2])
    wait('probe.game.strikeCD>0')
    expect(loc('#strikeInfo')).to_contain_text('冷却')
    expect(loc('#bossPercent')).not_to_have_text('100%')
    hit=read('''()=>{let g=probe.game,e=g.enemies.find(e=>e.type==="boss")
        return [e.hp,g.stock.ammo,g.stock.power]
    }''')
    assert point[2]-hit[0]>=3500 and hit[1]<point[3] and hit[2]<point[4],(point,hit)
    shot('strike')
    press('t')
    press('t')
    expect(loc('#bossBar')).to_be_hidden(timeout=120000)
    expect(loc('#modal h2')).to_contain_text('演练成功',timeout=65000)
    # One orbital shot clears the escorts. Killing the boss as well takes
    # continued strikes and refits (covered by the full campaign test).
    defeats=read('()=>probe.game.kills-probe.training.kills')
    assert defeats in (639,640) and read('()=>probe.game.hp')==(250 if defeats==639 else 1000)
    expect(loc('#modal')).to_contain_text(str(defeats))
    loc('#returnGame').click()
    wait('probe.inMenu && !probe.training')
    assert not errors,errors
    print('PASS live boss damage, pause lock, twin orbital costs, final victory and return to title',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page(viewport={'width':1680,'height':1050})
            try:
                run(page)
            except Exception:
                page.screenshot(path=str(ROOT/'.checks/boss-failure.png'))
                raise
        finally:
            browser.close()
