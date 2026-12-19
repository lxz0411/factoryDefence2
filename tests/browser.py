"""End-to-end checks of the actual offline release. No test hooks or game state edits."""
import argparse
import os
from pathlib import Path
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
    page.goto(release.resolve().as_uri())
    page.wait_for_selector('#card-mine')
    assert page.evaluate('typeof window.probe') == 'undefined'
    assert page.locator('#world').is_visible()

    def click(key):
        page.locator('#' + key).click()

    def wait(text, selector='#missionTitle', timeout=24000):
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

    # Stable basin locations under the default 1440 x 900 camera. Click just as a player would.
    wait('开采赤铁矿')
    shot('landing')
    page.keyboard.press('8')
    page.mouse.move(647, 216)
    page.mouse.down()
    page.mouse.move(428, 508, steps=6)
    wait('预铺 7 格', '#activeTool')
    wait('绕行 +8 格', '#activeTool')
    page.keyboard.press('Escape')
    page.mouse.up()
    expect(page.locator('#activeTool')).to_be_hidden()
    click('objective')
    tile(368, 479)
    wait('建造弹药厂')
    click('card-ammo')
    tile(465, 460)
    wait('铺设地下管线')
    assert page.locator('#amount-ammo').inner_text()=='0'
    click('pipeLayer')
    wait('运输原料')
    expect(page.locator('#surface')).to_be_visible()
    # The mouse targets don't change between layers. Use touch for the first
    # feed, then the retained plant port to finish on the core.
    page.touchscreen.tap(368,479)
    wait('点选弹药厂','#pipeHint')
    page.touchscreen.tap(465,460)
    wait('回传成品')
    tile(720,450)
    wait('220','#amount-metal')
    shot('pipes')
    # Erase, then put back the exact same pipes with a drag.
    click('pipeRemove')
    page.mouse.move(368,479)
    page.mouse.down()
    page.mouse.move(465,460,steps=3)
    page.mouse.up()
    wait('222','#amount-metal')
    click('pipeDraw')
    page.mouse.move(368,479)
    page.mouse.down()
    page.mouse.move(465,460,steps=3)
    page.mouse.up()
    wait('220','#amount-metal')
    page.keyboard.press('p')
    wait('架设机枪塔')
    click('card-gun')
    tile(563, 440)
    wait('接通合金生产线')
    tile(563, 440)
    page.locator('[data-priority="strong"]').click()
    expect(page.locator('[data-priority="strong"]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-priority="auto"]').click()
    click('dismiss')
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
    expect(page.locator('#activeTool')).to_be_hidden()
    click('pauseNote')
    page.keyboard.press('t')
    click('card-beacon')
    tile(295, 245)
    wait('发现西部虫巢', '#notifications')
    page.reload()
    page.wait_for_selector('#card-mine')
    wait('02', '#wave')
    click('reactorTag')
    wait('12', '#inspect')
    click('dismiss')
    click('help')
    page.locator('[data-manual="1"]').last.click()
    expect(page.locator('.oreAtlas img')).to_have_count(4)
    page.locator('[data-manual="3"]').last.click()
    expect(page.locator('.guideItem img')).to_have_count(5)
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
    wait('演练成功', '#modal h2', 85000)
    wait('640', '#modal')
    wait('1000', '#modal')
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
