"""Run after npm run build:playtest. All state changes use player input.
The development-only probe lets us check camera matrices and hidden cell state.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
if os.name == 'nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))


def run(page):
    page.set_default_timeout(60000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e) + (e.stack or '')))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto((ROOT / '.checks' / 'playtest.html').resolve().as_uri())
    page.wait_for_function('()=>!!window.probe')
    key = page.keyboard.press
    pointer = page.mouse

    def camera():
        return page.evaluate('''() => {
          const w=probe.world
          return [w.focusX,w.focusZ,w.pitch,w.yaw,w.zoom,
            ...w.camera.matrixWorld.elements,...w.camera.projectionMatrix.elements]
        }''')

    def tile(x, z):
        return page.evaluate('''([x,z])=>{
          const w=probe.world,v=w.project(x,0,z)
          if(document.elementFromPoint(v.x,v.y).id!=="world")throw Error("Unreachable tile "+x+","+z)
          return [v.x,v.y]
        }''', [x,z])

    def tap(x, z):
        pointer.click(*tile(x,z))

    def drag(start, end):
        pointer.move(*tile(*start))
        pointer.down()
        pointer.move(*tile(*end), steps=4)
        pointer.up()

    def status():
        return page.evaluate('''()=>[probe.game.stock.metal,probe.game.pipes.size,
            probe.game.count("wall"),probe.game.wave,probe.underground]''')

    # The first paid line is the unlock, including the actual return trip.
    expect(page.locator('#tutorial')).to_be_visible()
    expect(page.locator('#threat')).to_be_hidden()
    key('Enter')
    assert page.evaluate('()=>probe.game.nextIn===null && !probe.game.buildings.size')
    key('1')
    tap(5,-2)
    key('0')
    tap(3,-2)
    key('p')
    page.wait_for_function('()=>probe.world.topView')
    tap(5,-2)
    tap(3,-2)
    tap(0,0)
    assert status()[1]==5, status()
    page.wait_for_function('()=>probe.game.phase==="prep" && !probe.underground')
    assert page.evaluate('()=>probe.game.nextIn===null && probe.game.guns.length===0')
    expect(page.locator('#missionText')).to_contain_text('侦测到西侧敌袭')
    page.locator('#guideSkip').click()
    page.wait_for_function('()=>!probe.pipeCamera.transition')
    assert page.evaluate('()=>probe.game.nextIn>87 && probe.game.guns.length===0')
    # Recover pipe segments so the following tests can count the cost of
    # an independent network without any more inflow of alloy.
    key('p')
    page.wait_for_function('()=>probe.world.topView')
    key('x')
    drag((3,-2),(0,0))
    drag((5,-2),(3,-2))
    key('p')
    page.wait_for_function('()=>!probe.pipeCamera.transition')
    budget=status()[0]
    assert status()[1]==0, status()
    print('PASS first delivery, untimed alarm and skip to ordinary wave clock',flush=True)

    # Draw a physical obstruction. A buried elbow will run directly below it.
    key('8')
    tap(-3,3)
    key('Escape')
    key('1')
    tap(-4,3)
    key('2')
    tap(-3,2)
    assert status()[:3] == [budget-100,0,1], status()
    initial_path=page.evaluate('()=>probe.game.routes()')
    pointer.move(595,380)
    pointer.down(button='middle')
    pointer.move(642,285,steps=4)
    pointer.up(button='middle')
    pointer.wheel(0,115)
    page.wait_for_timeout(270)
    before=camera()
    assert before[2]<.6 and before[4]<1, before[:5]
    key('p')
    expect(page.locator('#surface')).to_be_visible()
    page.wait_for_function('()=>probe.world.topView')
    assert camera()[:2]==before[:2] and camera()[3:5]==before[3:5]
    page.wait_for_function('()=>probe.world.subsurface?.game===probe.game&&probe.world.subsurface.revision===probe.game.revision')
    assert page.evaluate('()=>probe.world.subsurface.port.mesh.count===4 && probe.world.subsurface.shaft.mesh.count===4')
    assert page.locator('#subsurface').count()==0
    drag((-4,3),(-3,2))
    tap(0,0)
    assert status()[:3] == [budget-105,5,1], status()
    assert initial_path==page.evaluate('()=>probe.game.routes()')
    assert page.evaluate('()=>probe.game.junctions.has(684-3+37*3)')
    page.wait_for_function('()=>probe.game.stock.ammo>=12')
    page.screenshot(path=str(ROOT / '.checks' / 'angle-under.png'))
    # Free orbit, zoom and shift-pan inside the deck must not start pipe orders.
    pointer.move(650,380)
    pointer.down(button='middle')
    pointer.move(706,306,steps=5)
    pointer.up(button='middle')
    pointer.wheel(0,105)
    page.keyboard.down('Shift')
    pointer.down()
    pointer.move(725,319,steps=3)
    pointer.up()
    page.keyboard.up('Shift')
    assert camera()[:2]!=before[:2] and camera()[2]<1.5
    assert camera()[3:5]!=before[3:5] and status()[1]==5
    key('p')
    page.wait_for_function('()=>!probe.pipeCamera.transition')
    assert before == camera()
    assert status()[-1] is False
    page.screenshot(path=str(ROOT / '.checks' / 'angle-ground.png'))
    key('p')
    page.wait_for_function('()=>probe.world.topView')
    key('x')
    drag((-3,2),(-4,3))
    assert status()[:3]==[budget-103,3,1],status()
    key('x')
    key('r')
    drag((-4,3),(-3,2))
    assert status()[:3]==[budget-105,5,1],status()
    assert not page.evaluate('()=>probe.game.junctions.has(684-3+37*3)')
    print('PASS automatic overhead view, free panning, exact return, paid pipe below wall and alternate bend', flush=True)

    key('Space')
    snapshot=page.evaluate('()=>probe.game.save()')
    tap(5,-2)
    tap(3,-2)
    assert status()[1]==7
    key('x')
    drag((5,-2),(3,-2))
    key('x')
    key('Enter')
    page.wait_for_timeout(450)
    assert snapshot==page.evaluate('()=>probe.game.save()')
    key('Space')
    key('t')
    key('t')
    page.wait_for_function('()=>probe.game.wave===1 && probe.game.phase==="combat"')
    assert page.evaluate('()=>probe.underground && probe.game.checkpoint.nextIn===40')
    expect(page.locator('#phase')).to_have_text('交战中')
    page.wait_for_function('()=>probe.game.phase==="prep"')
    assert page.evaluate('()=>probe.game.wave===1 && probe.game.hp===580 && probe.game.nextIn<=40')
    page.wait_for_function('()=>probe.game.wave===2 && probe.game.phase==="combat"')
    assert page.evaluate('()=>probe.underground')
    assert not errors,errors
    print('PASS pause permits paid pipe edits, freezes the simulation and blocks early starts, two waves auto-start in deck',flush=True)


if __name__ == '__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader'])
        try:
            run(browser.new_page(viewport={'width':1180,'height':760},has_touch=True))
        finally:
            browser.close()
