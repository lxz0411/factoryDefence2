"""Exercise title controls, independent saves and a mid-lesson reload in the offline game."""
from pathlib import Path
from unlocked import cleared_profile
import os
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(page):
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(35000)
    cleared_profile(page)
    page.goto((ROOT/'index.html').as_uri())
    loc=page.locator
    key=page.keyboard.press
    click=lambda id:loc('#'+id).click()
    def bank(course=False):
        slot='ashen-orbit:'+('north-pass-v1' if course else 'campaign-v5')
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',slot)
    def menu():
        expect(loc('#titleScreen')).to_be_visible()
        expect(loc('#mission')).to_be_hidden()
        expect(loc('#threat')).to_be_hidden()
        expect(loc('#tools')).to_be_hidden()
        expect(loc('#titleScreen h1')).to_have_text('烬星防线')
        assert page.evaluate('typeof window.probe')=='undefined'
    def follow(target):
        spot=loc('#focusTarget')
        expect(spot).to_have_attribute('data-target',str(target))
        expect(spot).to_be_visible()
        x,y=spot.evaluate('e=>{let r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}')
        page.mouse.click(x,y)
    def check_title():
        selectors=('menuAcademy','menuRange','menuCampaign','menuNew','levelsBack') if loc('#levels').is_visible() else ('menuLevels','menuAtlas','menuDrill','titleSound','titleHelp','titleSettings')
        for selector in selectors:
            assert loc('#'+selector).evaluate('''el=>{
                const r=el.getBoundingClientRect(),center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
                return r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&el.contains(center)
            }'''),(page.viewport_size,selector)
    menu()
    assert bank() is None and bank(True) is None
    expect(loc('#menuNew')).to_be_hidden()
    key('p')
    key('4')
    key('Space')
    click('titleSound')
    expect(loc('#titleSound')).to_have_attribute('aria-pressed','false')
    click('titleSettings')
    expect(loc('#modal [data-setting=sound]')).not_to_be_checked()
    click('resume')
    click('titleHelp')
    expect(loc('.guide')).to_contain_text('左键拖动旋转')
    expect(loc('.guide')).to_contain_text('中键拖动平移')
    key('Escape')
    menu()
    assert bank() is None and bank(True) is None
    click('menuLevels')
    click('menuCampaign')
    expect(loc('#arrival')).to_be_visible()
    expect(loc('#mission')).to_be_hidden()
    expect(loc('#guideLocate')).to_have_count(0)
    key('4')
    page.mouse.click(563,440)
    expect(loc('#amount-metal')).to_have_text('355')
    key('j')
    key('v')
    key('Escape')
    click('returnTitle')
    menu()
    saved=bank()
    assert len(saved['buildings'])==1 and saved['mode']=='campaign' and saved['lesson'] is None
    assert saved['nextIn']>0 and saved['stock']['metal']==355
    click('menuLevels')
    expect(loc('#menuCampaign b')).to_have_text('继续战役')
    click('menuNew')
    click('cancelNew')
    expect(loc('#modal')).to_be_hidden()
    menu()
    for w,h in [(320,568),(390,844),(844,390),(768,1024),(1024,768),(1280,720),(1920,1080),(1440,900)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(240)
        check_title()
        key('Escape')
        check_title()
        key('Enter')
    assert bank()==saved
    print('PASS main menu actions and saved-game buttons at eight sizes, no simulation on title',flush=True)

    click('menuAcademy')
    expect(loc('#paths')).to_have_attribute('aria-pressed','true')
    expect(loc('#dockToggle')).to_have_attribute('aria-expanded','true')
    expect(loc('#amount-metal')).to_have_text('162')
    follow('card-gun')
    follow(500)
    expect(loc('#focusTarget')).to_have_attribute('data-target','card-mine')
    click('guideSkip')
    menu()
    click('menuLevels')
    expect(loc('#menuAcademy b')).to_have_text('继续教学')
    assert bank()==saved
    lesson=bank(True)
    assert lesson['mode']=='academy' and len(lesson['buildings'])==1
    click('levelsBack')
    click('menuDrill')
    expect(loc('#wave')).to_have_text('15')
    key('Escape')
    click('returnGame')
    menu()
    assert bank(True)==lesson and bank()==saved
    page.reload()
    menu()
    key('Enter')
    click('menuAcademy')
    expect(loc('#focusTarget')).to_have_attribute('data-target','card-mine')
    expect(loc('#amount-metal')).to_have_text('102')
    follow('card-mine')
    follow(644)
    follow('card-ammo')
    follow(645)
    follow('pipeLayer')
    expect(loc('#topView')).to_have_attribute('aria-pressed','true')
    follow(644)
    follow(645)
    page.reload()
    menu()
    assert len(bank(True)['pipes'])==1
    click('menuLevels')
    click('menuAcademy')
    follow('pipeLayer')
    expect(loc('#topView')).to_have_attribute('aria-pressed','true')
    follow(645)
    follow(684)
    expect(loc('#missionTitle')).to_have_text('全线供弹',timeout=19000)
    click('guideAdvance')
    page.wait_for_timeout(750)
    follow(500)
    follow('upgrade')
    click('guideAdvance')
    expect(loc('#amount-metal')).to_have_text('95')
    click('guideSkip')
    menu()
    assert bank()==saved
    click('menuLevels')
    click('menuCampaign')
    expect(loc('#amount-metal')).to_have_text('355')
    expect(loc('#mission')).to_be_hidden()
    expect(loc('#paths')).to_have_attribute('aria-pressed','false')
    expect(loc('#dockToggle')).to_have_attribute('aria-expanded','false')
    assert bank()['buildings']==saved['buildings']
    key('Escape')
    click('returnTitle')
    saved=bank()
    click('menuLevels')
    click('menuAcademy')
    expect(loc('#amount-metal')).to_have_text('95')
    expect(loc('#missionText')).to_contain_text('钛金矿')
    key('Escape')
    click('newGame')
    expect(loc('#modal')).to_contain_text('重玩北境隘口')
    click('confirmNew')
    expect(loc('#amount-metal')).to_have_text('162')
    assert bank()==saved
    click('guideSkip')
    menu()
    lesson=bank(True)
    click('menuLevels')
    click('menuNew')
    click('confirmNew')
    expect(loc('#amount-metal')).to_have_text('415')
    assert bank(True)==lesson and len(bank()['buildings'])==0
    assert not errors,errors
    print('PASS separate saves, industry checkpoint, manual restarts, preferences and drill isolation',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:run(browser.new_page(viewport={'width':1440,'height':900}))
        finally:browser.close()
