"""End-to-end checks of the actual offline release. Campaign tests use a cleared profile and no game hooks."""
import argparse
import os
from pathlib import Path
from unlocked import cleared_profile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.checks'
if os.name == 'nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))


def release_smoke(page, release, captures):
    page.set_default_timeout(25000)
    errors, outgoing = [], []
    page.on('pageerror', lambda e: errors.append(str(e) + (e.stack or '')))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: outgoing.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    cleared_profile(page)
    page.goto(release.resolve().as_uri())
    page.wait_for_selector('#menuLevels')
    assert page.evaluate('typeof window.probe') == 'undefined'
    assert page.locator('#world').is_visible()

    def click(key):
        page.locator('#' + key).click()

    def wait(text, selector,  timeout=24000):
        expect(page.locator(selector)).to_contain_text(text, timeout=timeout)

    def shot(key):
        if captures:
            page.mouse.move(1, 1)
            page.wait_for_timeout(350)
            page.screenshot(path=str(CACHE / ('release-' + key + '.png')))
        assert not errors, errors

    def tile(x, y):
        assert page.evaluate('p=>document.elementFromPoint(p[0],p[1]).id', [x, y]) == 'world'
        page.mouse.click(x, y)

    shot('title')
    click('menuLevels')
    click('menuCampaign')
    expect(page.locator('#mission')).to_be_hidden()
    expect(page.locator('#focusTarget')).to_be_hidden()
    expect(page.locator('#arrival')).to_be_visible()
    expect(page.locator('#startWave')).to_be_visible()
    expect(page.locator('.group-0 #pipeLayer')).to_have_count(1)
    expect(page.locator('#utilities #pipeLayer')).to_have_count(0)
    shot('landing')
    click('dockToggle')
    expect(page.locator('#dockToggle')).to_have_attribute('aria-expanded','false')
    page.wait_for_function("()=>document.querySelector('#tools').getBoundingClientRect().top>=innerHeight-.5")
    page.keyboard.press('j')
    expect(page.locator('#dockToggle')).to_have_attribute('aria-expanded','true')
    # Stable positions of a new basin with the default 1440 x 900 camera.
    click('card-mine')
    tile(1096,499)
    click('card-foundry')
    tile(975,440)
    click('pipeLayer')
    expect(page.locator('#topView')).to_have_attribute('aria-pressed','true')
    page.touchscreen.tap(1096,511)
    page.touchscreen.tap(975,438)
    tile(720,450)
    wait('320','#amount-metal')
    shot('smelter')
    click('surface')
    page.wait_for_function("()=>Number(document.querySelector('#amount-metal').textContent)>320")
    expect(page.locator('#arrival')).to_be_visible()
    expect(page.locator('#mission')).to_be_hidden()
    shot('alloy')
    # Isolate the second network for exact accounting.
    tile(975,440)
    click('switchB')
    click('dismiss')
    page.wait_for_timeout(1100)
    metal_before=int(page.locator('#amount-metal').inner_text())
    page.keyboard.press('8')
    page.mouse.move(647, 216)
    page.mouse.down()
    page.mouse.move(428, 508, steps=6)
    wait('预铺 7 格', '#activeTool')
    wait('绕行 +8 格', '#activeTool')
    page.keyboard.press('Escape')
    page.mouse.up()
    expect(page.locator('#activeTool')).to_be_hidden()
    click('card-mine')
    tile(368, 479)
    click('card-ammo')
    tile(465, 460)
    assert page.locator('#amount-ammo').inner_text()=='0'
    click('pipeLayer')
    expect(page.locator('#surface')).to_be_visible()
    # Switch to overhead projection before drawing the second line by touch.
    expect(page.locator('#topView')).to_have_attribute('aria-pressed','true')
    page.touchscreen.tap(368,486)
    wait('点选弹药厂','#pipeHint')
    page.touchscreen.tap(465,462)
    tile(720,450)
    wait(str(metal_before-100),'#amount-metal')
    shot('pipes')
    # Erase, then put back the exact same pipes with a drag.
    click('pipeRemove')
    page.mouse.move(368,486)
    page.mouse.down()
    page.mouse.move(465,462,steps=3)
    page.mouse.up()
    wait(str(metal_before-98),'#amount-metal')
    click('pipeRemove')
    page.mouse.move(368,486)
    page.mouse.down()
    page.mouse.move(465,462,steps=3)
    page.mouse.up()
    wait(str(metal_before-100),'#amount-metal')
    page.keyboard.press('p')
    page.wait_for_timeout(620)
    click('card-gun')
    tile(563, 440)
    tile(563, 440)
    page.locator('[data-priority="strong"]').click()
    expect(page.locator('[data-priority="strong"]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-priority="auto"]').click()
    click('dismiss')
    # A second gun covers the approach while the first magazine reloads.
    click('card-gun')
    tile(502,411)
    page.keyboard.press('t')
    page.keyboard.press('t')
    page.wait_for_function("()=>Number(document.querySelector('#amount-ammo').textContent)>0")
    click('startWave')
    wait('交战中', '#phase')
    page.wait_for_timeout(1600)
    shot('defense')
    wait('入侵倒计时', '#phase', 55000)
    wait('02', '#wave')
    wait('1000 / 1000', '#health')
    click('pause')
    frozen=page.locator('#arrival').inner_text()
    page.keyboard.press('9')
    page.wait_for_timeout(520)
    assert frozen==page.locator('#arrival').inner_text()
    expect(page.locator('#activeTool')).to_be_visible()
    tile(295, 245)
    wait('发现西部虫巢', '#notifications')
    assert frozen==page.locator('#arrival').inner_text()
    click('pauseNote')
    page.keyboard.press('t')
    page.reload()
    click('menuLevels')
    wait('继续战役','#menuCampaign')
    click('menuCampaign')
    expect(page.locator('#mission')).to_be_hidden()
    wait('02', '#wave')
    click('reactorTag')
    wait('12', '#inspect')
    click('dismiss')
    click('help')
    page.locator('[data-manual="1"]').last.click()
    expect(page.locator('.oreAtlas img')).to_have_count(3)
    page.locator('[data-manual="2"]').last.click()
    expect(page.locator('.guide')).to_contain_text('电弧塔')
    expect(page.locator('.guide')).not_to_contain_text('三极连锁')
    expect(page.locator('.guide')).not_to_contain_text('霜环脉冲')
    expect(page.locator('.guide')).not_to_contain_text('暂停扫描')
    page.locator('[data-manual="3"]').last.click()
    expect(page.locator('.guideItem img')).to_have_count(6)
    page.wait_for_function("()=>[...document.querySelectorAll('.guideItem img')].every(img=>img.src.startsWith('data:image/') && img.naturalWidth>=200)")
    page.locator('[data-manual="0"]').last.click()
    click('practice')
    wait('15', '#wave')
    wait('交战中', '#phase')
    page.wait_for_timeout(10000)
    shot('swarm')
    page.keyboard.press('c')
    expect(page.locator('#top')).to_be_hidden()
    page.keyboard.press('Escape')
    expect(page.locator('#top')).to_be_visible()
    page.keyboard.press('t')
    page.keyboard.press('t')
    wait('演练成功', '#modal h2', 160000)
    # Without manual targeting or refits only the boss breaches the core.
    wait('639', '#modal')
    wait('250', '#modal')
    click('returnGame')
    wait('02', '#wave')
    wait('入侵倒计时', '#phase')
    expect(page.locator('#modal')).to_be_hidden()
    page.set_viewport_size({'width': 390, 'height': 844})
    page.locator('#cinema').tap()
    page.wait_for_function('()=>document.querySelector(".watch.quiet")')
    page.touchscreen.tap(195, 424)
    page.locator('#viewBack').tap()
    expect(page.locator('#card-mine')).to_be_visible()
    shot('mobile')
    assert not errors, errors
    assert not outgoing, outgoing
    print('PASS offline build, production, battle, beacon, save/reload, drill, watch and touch', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--html', type=Path, default=ROOT / 'index.html')
    parser.add_argument('--screenshots', action='store_true')
    args = parser.parse_args()
    if args.screenshots:
        CACHE.mkdir(exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader'])
        try:
            page = browser.new_page(viewport={'width': 1440, 'height': 900}, has_touch=True)
            release_smoke(page, args.html, args.screenshots)
        finally:
            browser.close()
