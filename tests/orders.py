"""Real pointer orders while paused. Small fixtures supply damage and prior kill credit."""
import os
from pathlib import Path
from unlocked import cleared_profile,start_sortie
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(t):
    errors=[]
    t.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    t.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    t.set_default_timeout(35000)
    cleared_profile(t,fixed=True)
    t.goto((ROOT/'.checks/playtest.html').as_uri())
    mouse=t.mouse
    press=t.keyboard.press
    loc=t.locator
    read=t.evaluate
    wait=lambda s:t.wait_for_function('()=>!!window.probe&&('+s+')')
    def pose():
        return read('()=>{const w=probe.world;return [w.pitch,w.yaw,w.zoom,w.focusX,w.focusZ]}')
    def point(x,z,h=0):
        a=read('''xyz=>{const p=probe.world.project(...xyz)
            return [p.x,p.y,document.elementFromPoint(p.x,p.y)?.id]}''',[x,h,z])
        assert a[2]=='world',(x,z,a)
        return a[:2]
    def drag(a,b,button='left',key=None):
        mouse.move(*a)
        if key:t.keyboard.down(key)
        mouse.down(button=button)
        mouse.move(*b,steps=7)
        mouse.up(button=button)
        if key:t.keyboard.up(key)
    def shot(tag):
        if tag!='wall':
            mouse.move(1,1)
            t.wait_for_timeout(140)
        t.screenshot(path=str(ROOT/'.checks'/('orders-'+tag+'.png')))
    def stock():
        return read('()=>probe.game.stock.metal')
    def frozen():
        return read('''()=>{const g=probe.game
            return [g.time,g.nextIn,g.elapsed,g.wave,g.repairCD,g.strikeCD,g.stock.ammo,
              g.plants.map(b=>[b.level,b.progress,b.upgrade?.remaining,b.done]),
              g.guns.map(b=>[b.level,b.upgrade?.remaining,b.done])]}''')

    loc('#menuLevels').click()
    loc('#menuAcademy').click()
    start_sortie(t)
    wait('probe.game.teaching')
    base=pose()
    drag((674,406),(560,330),button='right')
    assert pose()==base
    drag((672,406),(788,485))
    moved=pose()
    assert base[:3]==moved[:3] and base[3:]!=moved[3:]
    drag((650,455),(722,430),button='middle')
    new=pose()
    assert moved[:2]!=new[:2] and moved[2:]==new[2:]
    loc('#card-gun').click()
    t.wait_for_timeout(360)
    assert pose()==new
    loc('#guideSkip').click()
    loc('#menuLevels').click()
    expect(loc('#menuAcademy b')).to_have_text('继续教学')
    loc('#menuCampaign').click()
    start_sortie(t)
    expect(loc('#mission')).to_be_hidden()
    base=pose()
    drag((650,455),(722,430),button='middle')
    assert pose()[:2]!=base[:2] and pose()[2:]==base[2:]
    drag((665,430),(810,442))
    assert pose()[3:]!=base[3:]
    press('f')
    assert pose()==base
    press('Space')
    wait('probe.paused')
    initial=frozen()[:4]
    assert initial[3]==0
    press('8')
    a=point(-4,-3)
    b=point(-4,1)
    mouse.move(*a)
    mouse.down()
    mouse.move(*b,steps=12)
    expect(loc('#activeTool')).to_contain_text('预铺 5 格')
    shot('wall')
    metal=stock()
    mouse.up()
    wait('probe.game.count("wall")===5')
    assert stock()==metal-25
    press('Escape')
    press('1')
    mouse.click(*point(-4,3))
    press('2')
    mouse.click(*point(-3,3))
    press('p')
    wait('probe.underground&&probe.world.topView')
    assert pose()[1:]==base[1:]
    mouse.click(*point(-4,3))
    mouse.click(*point(-3,3))
    mouse.click(*point(0,0))
    wait('probe.game.pipes.size===5 && probe.game.plants[0].linked && probe.game.plants[1].fed')
    saved=read('()=>[...probe.game.pipes]')
    drag((792,456),(854,349),key='Shift')
    assert pose()[3:]!=base[3:]
    shot('pipe')
    drag((654,466),(784,387),button='middle')
    assert pose()[0]<1.56 and pose()[1]!=base[1]
    mouse.wheel(0,-215)
    wait('probe.world.zoom>1')
    assert read('()=>[...probe.game.pipes]')==saved
    press('p')
    wait('!probe.underground&&!probe.pipeCamera.transition')
    assert pose()==base and frozen()[:4]==initial
    print('PASS left pan, middle orbit, free tutorial camera, paused wall drag, pipes, free orbit and exact camera restore',flush=True)

    mouse.click(*point(-4,3,.45))
    expect(loc('#inspect .panelHead')).to_contain_text('采矿机')
    loc('#upgrade').click()
    expect(loc('#upgradeProgress')).to_be_visible()
    loc('#dismiss').click()
    press('4')
    mouse.click(*point(-2,0))
    mouse.click(*point(-2,0,.5))
    expect(loc('.killProgress')).to_contain_text('0 / 40')
    loc('#upgrade').click()
    wait('probe.game.guns[0].upgrade')
    press('Enter')
    before=frozen()
    t.wait_for_timeout(570)
    assert frozen()==before and before[:4]==initial and before[6]==0
    assert before[7][0][2]==3 and before[8][0][1]==2,before
    shot('refit')
    loc('#dismiss').click()
    # A damaged reactor is the only way to expose its repair action.
    read('()=>{probe.game.hp=470;probe.game.stock.metal=400}')
    loc('#coreAccess').click()
    expect(loc('#repair .price')).to_contain_text('100')
    loc('#repair').click()
    expect(loc('#repair')).to_be_disabled()
    expect(loc('#repair')).to_contain_text('冷却 20 秒')
    expect(loc('#repair .price')).to_contain_text('150')
    assert stock()==300 and read('()=>probe.game.hp')==670
    t.wait_for_timeout(760)
    assert frozen()[4]==20 and frozen()[:4]==initial
    shot('repair')
    press('t')
    press('t')
    loc('#pauseNote').click()
    wait('probe.game.plants[0].level===2&&probe.game.guns[0].level===2')
    wait('probe.game.stock.ammo>0')
    expect(loc('#repair')).to_be_disabled()
    wait('!probe.game.repairCD')
    expect(loc('#repair')).to_be_enabled()
    press('Space')
    loc('#repair').click()
    expect(loc('#repair .price')).to_contain_text('200')
    assert stock()==150 and read('()=>probe.game.hp')==870
    assert frozen()[4]==20
    print('PASS construction and production wait for unpause, 20s repair clock, 100 then 150 alloy spent',flush=True)
    loc('#dismiss').click()
    # Prepare a veteran machine gun and let a real wave supply the last kill.
    read('()=>{const b=probe.game.guns[0];b.kills=79;b.xp=79}')
    mouse.click(*point(-2,0,.45))
    expect(loc('.killProgress')).to_contain_text('79 / 80')
    press('t')
    press('Space')
    press('Enter')
    wait('probe.game.phase==="combat"')
    wait('probe.game.guns[0].level===3')
    press('Space')
    loc('.signal.choice[data-choice="682"]').click()
    expect(loc('[data-skill]')).to_have_count(2)
    assert read('()=>probe.game.guns[0].upgrade==null && probe.game.guns[0].kills>=80')
    shot('promotion')
    loc('[data-skill="burst"]').click()
    assert read('()=>probe.game.guns[0].skills[0]')=='burst'
    expect(loc('.killProgress')).to_contain_text('/ 120')
    before=frozen()
    press('8')
    mouse.click(*point(2,-1))
    wait('probe.game.count("wall")===6')
    assert before==frozen()
    press('Space')
    press('t')
    press('t')
    wait('probe.game.phase==="prep"')
    press('Space')
    assert 36<read('()=>probe.game.nextIn')<=40
    assert not errors,errors
    print('PASS final hit grants free Lv.3, specialization during combat pause, mid-wave wall and longer interval',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page(viewport={'width':1680,'height':1050})
            try:run(page)
            except Exception:
                page.screenshot(path=str(ROOT/'.checks/orders-failure.png'))
                print(page.evaluate('''()=>{const a=probe,g=a.game
                    return [g.phase,g.time,g.wave,g.nextIn,g.stock,g.hp,a.paused,a.tool,a.selected,
                        g.guns.map(b=>[b.level,b.kills,b.xp]),g.plants.map(b=>[b.type,b.level,b.linked])]}'''))
                raise
        finally:
            browser.close()
