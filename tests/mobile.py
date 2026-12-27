"""Touch-only smoke test using the finished page, including the two-panel phone layout."""
import os
from pathlib import Path
from unlocked import cleared_profile,start_sortie
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))


def mobile(t, url, prefix):
    folder=ROOT/'.checks'
    folder.mkdir(exist_ok=True)
    def shot(name):
        t.screenshot(path=str(folder/(prefix+'-'+name+'.png')))
    errors=[]
    external=[]
    t.on('pageerror',lambda e:errors.append(str(e)))
    t.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    t.on('request',lambda r:external.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
    t.set_default_timeout(30000)
    cleared_profile(t,fixed=True)
    response=t.goto(url)
    if url.startswith('http'):
        assert response.status==200 and response.headers['content-encoding']=='gzip'

    t.wait_for_selector('#menuLevels')
    shot('title')
    t.locator('#menuLevels').tap()
    shot('levels')
    t.locator('#menuCampaign').tap()
    start_sortie(t)
    expect(t.locator('#mission')).to_be_hidden()
    expect(t.locator('#focusTarget')).to_be_hidden()
    assert t.evaluate('typeof window.probe')=='undefined'

    t.wait_for_timeout(420)
    shot('start')
    expect(t.locator('#startWave')).to_be_visible()
    expect(t.locator('.group-0 #pipeLayer')).to_have_count(1)
    t.locator('#dockToggle').tap()
    expect(t.locator('#dockToggle')).to_have_attribute('aria-expanded','false')
    t.wait_for_function('()=>document.querySelector("#tools").getBoundingClientRect().top>innerHeight-1')
    t.locator('#dockToggle').tap()
    t.locator('#card-mine').tap()
    t.touchscreen.tap(352,442)
    t.locator('#card-foundry').tap()
    t.touchscreen.tap(301,418)
    t.locator('#pipeLayer').tap()
    expect(t.locator('#topView')).to_have_attribute('aria-pressed','true')
    t.touchscreen.tap(352,447)
    t.touchscreen.tap(301,417)
    t.touchscreen.tap(195,422)
    expect(t.locator('#amount-metal')).to_have_text('320')
    t.locator('#surface').tap()
    t.wait_for_function("()=>Number(document.querySelector('#amount-metal').textContent)>320")
    expect(t.locator('#arrival')).to_be_visible()
    t.locator('#card-mine').tap()
    t.touchscreen.tap(48,434)
    t.locator('#card-ammo').tap()
    t.touchscreen.tap(89,426)
    t.locator('#pipeLayer').tap()
    expect(t.locator('#topView')).to_have_attribute('aria-pressed','true')
    t.touchscreen.tap(48,434)
    t.touchscreen.tap(89,426)
    t.touchscreen.tap(195,422)
    t.wait_for_function("()=>Number(document.querySelector('#amount-ammo').textContent)>0")
    t.locator('#surface').tap()
    t.wait_for_timeout(650)
    t.locator('#card-gun').tap()
    t.touchscreen.tap(130,418)
    t.touchscreen.tap(130,418)
    t.locator('#upgrade').tap()
    expect(t.locator('#inspect .panelHead')).to_contain_text('LV. 2 / 10',timeout=15000)
    shot('level2')
    t.locator('#upgrade').tap()
    expect(t.locator('#inspect .panelHead')).to_contain_text('LV. 3 / 10',timeout=16000)
    t.wait_for_timeout(3200)
    shot('level3')
    expect(t.locator('#arrival')).to_be_visible()
    assert t.evaluate('''()=>{
      const a=document.querySelector('#inspect').getBoundingClientRect()
      const b=document.querySelector('#threat').getBoundingClientRect()
      return b.right<=a.left
    }''')
    t.locator('[data-skill="burst"]').tap()
    t.locator('.equipped').tap()
    expect(t.locator('#notifications')).to_contain_text('五连速射')
    t.locator('#dismiss').tap()
    # Fold the dock to move the radar away from the southern cache.
    t.locator('#card-beacon').tap()
    t.touchscreen.tap(79,532)
    t.locator('#dockToggle').tap()
    t.wait_for_function('()=>document.elementFromPoint(23,558)?.id==="world"')
    t.touchscreen.tap(23,558)
    expect(t.locator('#amount-matrix')).to_have_text('1')
    t.locator('#dockToggle').tap()
    t.locator('#coreAccess').tap()
    expect(t.locator('#upgrade.ready')).to_be_visible()
    t.locator('#upgrade').tap()
    expect(t.locator('#inspect .panelHead')).to_contain_text('LV. 2')
    expect(t.locator('#cap-ammo')).to_have_text('168')
    expect(t.locator('#amount-matrix')).to_have_text('0')
    t.wait_for_timeout(1200)
    shot('core')
    t.locator('#dismiss').tap()
    t.set_viewport_size({'width':844,'height':390})
    t.locator('#help').tap()
    t.locator('#practice').tap()
    expect(t.locator('#wave')).to_have_text('15')
    t.wait_for_timeout(590)
    shot('landscape')
    assert not errors,errors
    assert not external,external
    print('PASS touch controls, production, Lv.3, matrix recovery, reactor upgrade, landscape drill and no third-party requests',flush=True)


def run(url=(ROOT/'index.html').as_uri(),prefix='mobile'):
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        try:
            t=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
            mobile(t,url,prefix)
        finally:
            browser.close()


if __name__=='__main__':
    run()
