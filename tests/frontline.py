"""Six waves of the offline release, using only normal game controls and its HUD."""
from pathlib import Path
from unlocked import cleared_profile,start_sortie
import math, os
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(t):
    w,h=1680,1050
    errors=[]
    t.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    t.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    t.set_default_timeout(80000)
    cleared_profile(t,fixed=True)
    t.goto((ROOT/'index.html').as_uri())
    loc=t.locator
    key=t.keyboard.press
    click=lambda id:loc('#'+id).click()
    click('menuLevels')
    expect(loc('#menuCampaign')).to_be_visible(timeout=55000)
    assert t.evaluate('typeof window.probe')=='undefined'
    def shot(name):
        t.mouse.move(5,10)
        t.wait_for_timeout(170)
        t.screenshot(path=str(ROOT/'.checks'/('front-'+name+'.png')))
    def project(x,z,depth=0):
        scale=min(w/18.6,h/12.72)
        c,s=math.cos(.54),math.sin(.54)
        pitch=math.pi/2 if loc('#surface').is_visible() else .936
        a=w/2+scale*(x*c-z*s)
        b=h/2+scale*((x*s+z*c)*math.sin(pitch)-depth*math.cos(pitch))
        assert t.evaluate('p=>document.elementFromPoint(...p).id',[a,b])=='world',(x,z,a,b)
        return a,b
    def build(item,x,z):
        key(item)
        t.mouse.click(*project(x,z))
    def select(x,z):
        t.mouse.click(*project(x,z,.5))
        expect(loc('#inspect')).to_be_visible()
    def level(n):
        expect(loc('#inspect .panelHead')).to_contain_text('LV. '+str(n)+' / 10',timeout=30000)
    def prep():
        expect(loc('#phase')).to_contain_text('入侵倒计时',timeout=88000)
        key('Space')
        expect(loc('#pauseNote')).to_be_visible()
    def repair(cost):
        click('coreAccess')
        expect(loc('#repair')).to_be_enabled()
        expect(loc('#repair .price')).to_contain_text(str(cost))
        before=int(loc('#amount-metal').inner_text())
        click('repair')
        expect(loc('#repair')).to_be_disabled()
        expect(loc('#repair')).to_contain_text('维修冷却 20 秒')
        expect(loc('#repair .price')).to_contain_text(str(cost+50))
        assert int(loc('#amount-metal').inner_text())==before-cost
        if cost==100:shot('repair')
        click('dismiss')
    click('menuCampaign')
    start_sortie(t)
    key('Space')
    key('t')
    key('t')
    build('1',-4,3)
    build('2',-3,3)
    key('p')
    expect(loc('#topView')).to_have_attribute('aria-pressed','true',timeout=20000)
    for pt in [(-4,3),(-3,3),(0,0)]:t.mouse.click(*project(*pt))
    key('p')
    expect(loc('#topView')).to_have_attribute('aria-pressed','false',timeout=20000)
    t.wait_for_timeout(700)
    key('8')
    t.mouse.move(*project(-4,-3))
    t.mouse.down()
    t.mouse.move(*project(-4,2),steps=15)
    expect(loc('#activeTool')).to_contain_text('预铺 6 格')
    t.mouse.up()
    key('Escape')
    # This corner covers both legs of the western detour. Leave this tower
    # at level two until its own kills earn the first specialization.
    primary=(-3,1)
    build('4',*primary)
    select(*primary)
    click('upgrade')
    expect(loc('#upgradeProgress')).to_be_visible()
    key('Space')
    level(2)
    click('dismiss')
    t.wait_for_function('()=>Number(document.querySelector("#amount-ammo").textContent)>=48')
    main=loc('.signal.choice[data-choice="718"]')
    promoted=False
    for n in range(1,7):
        if n>1:key('Space')
        expect(loc('#startWave')).to_be_enabled()
        key('Enter')
        expect(loc('#phase')).to_contain_text('交战中')
        expect(loc('#wave')).to_have_text(str(n).zfill(2))
        if n>=5 and not promoted:
            t.wait_for_function('''()=>document.querySelector('.signal.choice[data-choice="718"]')
                ||document.querySelector('#phase').textContent.includes('入侵倒计时')''')
            if main.is_visible():
                key('Space')
                main.click()
                level(3)
                expect(loc('#upgradeProgress')).to_have_count(0)
                expect(loc('[data-skill]')).to_have_count(2)
                shot('promotion')
                loc('[data-skill="burst"]').click()
                expect(loc('.killProgress')).to_contain_text('/ 120')
                click('dismiss')
                key('Space')
                promoted=True
        prep()
        assert loc('#arrival').inner_text() in ('00:40','00:39','00:38','00:37'), loc('#arrival').inner_text()
        select(*primary)
        print('Wave',n,loc('#health').inner_text(),loc('#inspect .panelHead').inner_text().strip(),
              loc('.killProgress').inner_text(),flush=True)
        if n<=4:level(2)
        if n==4:shot('progress')
        click('dismiss')
        if 3<=n<=5:repair(100+50*(n-3))
        if n==3:
            build('4',0,-2)
            select(0,-2)
            click('upgrade')
            key('Space')
            level(2)
            click('upgrade')
            level(3)
            key('Space')
            loc('[data-skill="burst"]').click()
            click('dismiss')
        if n==2:
            # Third-wave armor needs a charged arc tower at the western bend.
            build('1',4,1)
            build('3',3,1)
            key('p')
            expect(loc('#topView')).to_have_attribute('aria-pressed','true',timeout=20000)
            for pt in [(4,1),(3,1),(0,0)]:t.mouse.click(*project(*pt))
            key('p')
            expect(loc('#topView')).to_have_attribute('aria-pressed','false',timeout=20000)
            t.wait_for_timeout(700)
            build('6',-2,3)
            select(-2,3)
            click('upgrade')
            key('Space')
            level(2)
            click('upgrade')
            level(3)
            key('Space')
            loc('[data-skill="chain"]').click()
            click('dismiss')
        if n==4:
            # Cover the northern approach to the queen with the new, slower mortar.
            build('5',1,-2)
    assert promoted
    assert not errors,errors
    print('PASS six waves on the offline release, three genuine repairs and an 80-kill promotion',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        (ROOT/'.checks').mkdir(exist_ok=True)
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page(viewport={'width':1680,'height':1050})
            try:run(page)
            except Exception:
                page.screenshot(path=str(ROOT/'.checks/front-failure.png'))
                raise
        finally:browser.close()
