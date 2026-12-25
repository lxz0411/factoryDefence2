"""Recover a matrix on the map. Upgrade through the HUD and check a reload.
Run after npm run build:playtest. The probe only reads state and projects cells.
"""
from pathlib import Path
from unlocked import cleared_profile
import os
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))


def run(page):
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)+(e.stack or '')))
    page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(45000)
    url=(ROOT/'.checks'/'playtest.html').resolve().as_uri()
    cleared_profile(page)
    page.goto(url)
    button=page.locator
    press=page.keyboard.press

    def wait(expr):
        page.wait_for_function('()=>!!window.probe && ('+expr+')')

    def cell(x,z,height=0):
        point=page.evaluate("""([x,z,h])=>{
            const p=probe.world.project(x,h,z)
            const hit=document.elementFromPoint(p.x,p.y)
            return [p.x,p.y,hit?.id,hit?.className]
        }""",[x,z,height])
        assert point[2]=='world', (x,z,point)
        page.mouse.click(*point[:2])

    def capture(name):
        if name!='tooltip':
            page.mouse.move(1,1)
        page.wait_for_timeout(250)
        page.screenshot(path=str(ROOT/'.checks'/('core-'+name+'.png')))
        assert not errors,errors

    def capacity():
        return page.evaluate("""()=>Object.fromEntries([...document.querySelectorAll('[data-stock]')].map(b=>{
            const k=b.dataset.stock
            return [k,Number(document.querySelector('#cap-'+k).textContent)]
        }))""")

    page.locator('#menuLevels').click()
    button('#menuCampaign').click()
    wait("probe.game.phase==='prep'")
    expect(button('#amount-matrix')).to_have_text('0')
    assert capacity()==dict(metal=450,iron=0,crystal=0,titanium=0,ammo=36,power=60)
    for key,x,z in [('1',5,-2),('0',3,-2),('p',5,-2),(None,3,-2),(None,0,0)]:
        if key:
            press(key)
        if key=='p':wait('probe.world.topView')
        cell(x,z)
    wait("probe.game.smelting")
    press('p')
    wait('!probe.pipeCamera.transition')
    button('#card-arc').hover()
    expect(button('#tooltip')).to_contain_text('电弧塔')
    for text in ['5 级','单体放电','范围减速','连锁','二选一']:
        expect(button('#tooltip')).not_to_contain_text(text)
    capture('tooltip')
    press('1')
    cell(-4,3)
    press('2')
    cell(-3,3)
    press('p')
    wait('probe.world.topView')
    cell(-4,3)
    cell(-3,3)
    cell(0,0)
    press('p')
    wait('!probe.pipeCamera.transition')
    press('4')
    cell(-2,0)
    press('j')
    wait('document.querySelector("#tools").getBoundingClientRect().top>=innerHeight-.5')
    press('9')
    cell(-1,6)
    cell(-1,6,.52)
    expect(button('#inspect .panelHead')).to_contain_text('视野塔')
    expect(button('#inspect .panelHead')).to_contain_text('LV. 1 / 3')
    expect(button('#upgrade')).to_be_visible()
    press('u')
    wait("probe.game.buildings.get(905).level===2")
    expect(button('#inspect .panelHead')).to_contain_text('LV. 2 / 3')
    expect(button('#inspect')).to_contain_text('7 格')
    button('#dismiss').click()
    cell(-2,8,.28)
    expect(button('#amount-matrix')).to_have_text('1')
    expect(button('#coreAccess.ready')).to_be_visible()
    assert capacity()==dict(metal=480,iron=40,crystal=0,titanium=40,ammo=120,power=60)
    press('j')
    page.reload()
    page.locator('#menuLevels').click()
    button('#menuCampaign').click()
    wait('probe.game.matrices===1')
    button('#coreAccess').click()
    expect(button('#inspect .panelHead')).to_contain_text('LV. 1')
    expect(button('.coreLoot')).to_contain_text('矩阵核心 × 1')
    expect(button('#upgrade .price')).to_have_count(2)
    expect(button('#upgrade .price').first).to_have_text('100')
    expect(button('#upgrade.ready')).to_be_visible()
    assert page.evaluate('()=>!probe.world.matrixRail.visible')
    base_damage=page.evaluate('()=>probe.game.damageOf(probe.game.guns[0])')
    capture('before')
    button('#upgrade').click()
    expect(button('#amount-matrix')).to_have_text('0')
    expect(button('#inspect .panelHead')).to_contain_text('LV. 2')
    expect(button('.coreGain').nth(2)).to_contain_text('+1%')
    expect(button('.coreGain').nth(3)).to_contain_text('+1%')
    expanded=dict(metal=672,iron=56,crystal=0,titanium=56,ammo=168,power=84)
    assert capacity()==expanded,capacity()
    assert abs(page.evaluate('()=>probe.game.damageOf(probe.game.guns[0])')-base_damage*1.01)<1e-8
    wait('probe.world.matrixRail.visible && probe.world.dynamic.get("matrix").mesh.count===1')
    capture('after')
    press('u')
    assert page.evaluate('()=>probe.game.coreLevel===2 && probe.game.matrices===0')
    button('#dismiss').click()
    button('[data-stock=ammo]').click()
    expect(button('.logistics')).to_have_count(7)
    button('#openCore').click()
    expect(button('#inspect .panelHead')).to_contain_text('LV. 2')
    press('Space')
    for w,h in [(320,568),(390,844),(640,360),(844,390),(768,1024),(1024,768),(1280,720),(1366,768),(1440,900),(1920,1080)]:
        page.set_viewport_size({'width':w,'height':h})
        wait('probe.world.width==='+str(w))
        assert capacity()==expanded
        issues=page.evaluate("""()=>{
          const errors=[]
          for(const btn of document.querySelectorAll('.stock,#upgrade')){
            const box=btn.getBoundingClientRect(), name=btn.dataset.stock||btn.id
            if(box.x<0||box.right>innerWidth+.5||box.top<0||box.bottom>innerHeight+.5||
               !btn.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))errors.push(name+' covered')
            for(const sub of btn.querySelectorAll('.stockCount,.stockName,.stockArt,.price')){
              const r=sub.getBoundingClientRect()
              if(r.x<box.x-.5||r.right>box.right+.5)errors.push(name+' '+sub.textContent+' overflow')
            }
          }
          return errors
        }""")
        assert not issues,(w,h,issues)
        if w in (320,390,844):
            capture(str(w))
    page.reload()
    page.locator('#menuLevels').click()
    button('#menuCampaign').click()
    wait('probe.game.coreLevel===2 && probe.game.matrices===0')
    wait('probe.world.matrixRail.visible && probe.world.dynamic.get("matrix").mesh.count===1')
    assert capacity()==expanded
    button('#reactorTag').click()
    expect(button('.coreLoot')).to_contain_text('矩阵核心 × 0')
    button('#dismiss').click()
    press('t')
    press('t')
    wait('probe.game.stock.ammo===162')
    cell(-3,3,.55)
    expect(button('#inspect')).to_contain_text('核心弹药仓空间不足')
    expect(button('#inspect')).to_contain_text('162 / 168')
    expect(button('#inspect')).to_contain_text('6 格仓位')
    expect(button('#rate-ammo')).to_have_text('待腾仓')
    capture('full')
    button('#dismiss').click()
    if button('#dockToggle').get_attribute('aria-expanded')=='true':
        press('j')
        wait('document.querySelector("#tools").getBoundingClientRect().top>=innerHeight-.5')
    cell(-1,6,.52)
    expect(button('#inspect .panelHead')).to_contain_text('LV. 2 / 4')
    for level,cost in [(3,55),(4,70)]:
        wait('probe.game.stock.metal>='+str(cost))
        button('#upgrade').click()
        wait('probe.game.buildings.get(905).level==='+str(level))
    expect(button('#inspect .panelHead')).to_contain_text('LV. 4 / 4')
    expect(button('#inspect')).to_contain_text('8 格')
    expect(button('#upgrade')).to_have_count(0)
    wait('probe.world.statics.get("level3").mesh.count>0')
    capture('relay-4')
    print('PASS cache, core and relay upgrades, tooltip, persistence, batch space and ten viewport sizes')
    assert not errors,errors


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':1440,'height':900})
        try:
            run(page)
        except Exception:
            page.screenshot(path=str(ROOT/'.checks'/'core-error.png'))
            raise
        finally:
            browser.close()
