"""Follow the actual highlight, then read live facility status and test fixed actions.
Run after npm run build:playtest. Gameplay is driven by pointer / keyboard only.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
if os.name == 'nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))


def run(page):
    page.set_default_timeout(45000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc) + (exc.stack or '')))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.goto((ROOT / '.checks' / 'playtest.html').resolve().as_uri())
    page.wait_for_function('()=>!!window.probe')
    loc = page.locator
    key = page.keyboard.press
    evaluate = page.evaluate
    pointer = page.mouse
    mine, foundry, core = 615, 613, 684
    focus = loc('#focusTarget')
    def marker(i, state):
        return loc(f'.machineSignal[data-cell="{i}"] .{state}')

    def shot(name):
        pointer.move(5, 5)
        page.screenshot(path=str(ROOT / '.checks' / ('guide-' + name + '.png')))

    def follow(target):
        expect(focus).to_have_attribute('data-target',str(target))
        if loc('#guideLocate').is_visible():
            loc('#guideLocate').click()
        expect(focus).to_be_visible()
        assert evaluate('()=>probe.game.nextIn===null')
        assert not any(s in loc('#missionText').inner_text() for s in ['敌袭','倒计时','教学'])
        x,y,hit = focus.evaluate('''el=>{
            const rect=el.getBoundingClientRect()
            const x=rect.left+rect.width/2,y=rect.top+rect.height/2
            const hit=document.elementFromPoint(x,y)
            return [x,y,hit.closest("button")?.id||hit.id]
        }''')
        assert hit == ('world' if isinstance(target,int) else target), (hit,target,x,y)
        pointer.click(x,y)

    def pick(x,z):
        point=evaluate('''([x,z])=>{
            const p=probe.world.project(x,.52,z)
            return [p.x,p.y]
        }''',[x,z])
        pointer.click(*point)

    def actions():
        result=evaluate('''()=>{
            const panel=document.querySelector('#inspect')
            const footer=panel.querySelector('.machineActions'),p=panel.getBoundingClientRect()
            const rect=footer.getBoundingClientRect()
            const buttons=Array.from(footer.querySelectorAll('button')).filter(b=>!b.disabled)
            return [Math.abs(p.bottom-rect.bottom)<4,
              buttons.every(b=>{
                const r=b.getBoundingClientRect()
                return r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth&&
                  b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
              }),rect.top,buttons.map(b=>b.id)]
        }''')
        assert all(result[:2]),result
        return result[2:]

    follow('card-mine')
    shot('mine')
    # Zoom past the ore. The locate command must return it to reach, even if
    # the gold vein has passed behind another piece of HUD.
    pointer.move(360,440)
    for _ in range(4):
        pointer.wheel(0,-295)
    expect(loc('#guideLocate')).to_be_visible(timeout=30000)
    loc('#guideLocate').click()
    expect(focus).to_be_visible()
    key('f')
    follow(mine)
    expect(marker(mine,'fault')).to_be_visible()
    follow('card-foundry')
    shot('grid')
    follow(foundry)
    follow('pipeLayer')
    page.wait_for_function('()=>probe.world.topView')
    follow(mine)
    shot('port')
    follow(foundry)
    follow(core)
    page.wait_for_function('()=>probe.game.phase==="prep"')
    page.wait_for_function('()=>!probe.pipeCamera.transition')
    expect(loc('#missionText')).to_contain_text('西侧敌袭')
    expect(focus).to_have_attribute('data-target','card-gun')
    expect(loc('#arrival')).to_be_hidden()
    shot('alert')
    loc('#guideSkip').click()
    key('f')
    print('PASS guided picks solely from the spotlight, offscreen recovery, port path and alert',flush=True)

    pick(3,-2)
    expect(loc('#inspect .panelHead')).to_contain_text('合金炉')
    expect(loc('#inspect #connect')).to_have_count(0)
    assert actions()[1]==['upgrade','switchB','recycle']
    for width,height in [(1366,768),(390,844),(320,568),(844,390),(640,360),(1024,768),(1440,900)]:
        page.set_viewport_size({'width':width,'height':height})
        page.wait_for_function('w=>probe.world.width===w',arg=width)
        before = actions()
        loc('#inspect .body').evaluate('e=>e.scrollTop=e.scrollHeight')
        page.wait_for_timeout(220)
        assert before==actions(),(width,height,before,actions())
    loc('#switchB').click()
    expect(marker(foundry,'idle')).to_be_visible()
    expect(marker(foundry,'fault')).to_have_count(0)
    assert evaluate('''()=>document.querySelector(".signal.idle svg").getAnimations().length===2''')
    loc('#switchB').click()
    expect(marker(foundry,'idle')).to_have_count(0)
    # Stop one in-progress production batch and make sure nothing is lost.
    page.wait_for_function('()=>probe.game.buildings.get(613).loaded')
    loc('#upgrade').click()
    key('Space')
    def batch():
        return evaluate('''()=>{
            const f=probe.game.buildings.get(613)
            return [f.level,f.done,f.progress,f.upgrade?.remaining,probe.game.status(f)]
        }''')
    frozen=batch()
    assert frozen[0]==1 and frozen[3]>0 and frozen[4]=='upgrading',frozen
    expect(loc('#upgradeProgress')).to_be_visible()
    expect(loc('#switchB')).to_be_disabled()
    expect(marker(foundry,'fault')).to_have_count(0)
    expect(marker(mine,'fault')).to_be_visible()
    assert actions()[1]==['recycle']
    page.wait_for_timeout(720)
    assert frozen==batch()
    shot('construction')
    key('Space')
    page.wait_for_function('()=>probe.game.buildings.get(613).level===2')
    expect(loc('#upgrade')).to_contain_text('停机 6 秒')
    expect(loc('#switchB')).to_be_enabled()
    page.wait_for_function('n=>probe.game.buildings.get(613).done>n',arg=frozen[1])
    loc('#switchB').click()
    loc('#dismiss').click()
    key('4')
    p=evaluate('()=>probe.world.project(-2,0,0)')
    pointer.click(p['x'],p['y'])
    expect(marker(682,'fault')).to_be_visible()
    pick(-2,0)
    expect(loc('#inspect .status')).to_contain_text('缺少弹药')
    assert actions()[1]==['upgrade','switchB','recycle']
    shot('stops')
    key('Escape')
    key('Space')
    key('j')
    key('h')
    saved=evaluate('()=>probe.game.save()')
    loc('#replay').click()
    expect(loc('#guideReturn')).to_be_visible()
    expect(loc('#focusTarget')).to_have_attribute('data-target','card-mine')
    expect(loc('#dockToggle')).to_have_attribute('aria-expanded','true')
    loc('#objective').click()
    follow(mine)
    follow('card-foundry')
    follow(foundry)
    follow('pipeLayer')
    page.wait_for_function('()=>probe.world.topView')
    follow(mine)
    follow(foundry)
    follow(core)
    expect(loc('#mission.distress')).to_be_visible(timeout=30000)
    assert evaluate('()=>JSON.parse(localStorage.getItem("ashen-orbit:campaign-v5"))')==saved
    loc('#guideReturn').click()
    assert evaluate('()=>probe.paused && !probe.training && probe.prefs.dockHidden')
    assert evaluate('()=>probe.game.save()')==saved
    print('PASS optional guide replay keeps the original game and dock preferences',flush=True)
    assert not errors,errors
    print('PASS accessible fixed footer at seven sizes, shutdown, paused work, resumption and both stop icons',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            run(browser.new_page(viewport={'width':1440,'height':900}))
        finally:
            browser.close()
