"""Complete the guided mission from the actual UI, including touch and reloads."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import os, sys

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(b,width,height,release=False):
    touch=width<1000
    page=b.new_page(viewport={'width':width,'height':height},is_mobile=touch,has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.set_default_timeout(30000)
    loc=page.locator
    spot=loc('#focusTarget')
    mission=loc('#mission')
    def shot(name):
        if not touch:page.mouse.move(1,1)
        page.screenshot(path=str(ROOT/'.checks'/f'lesson-{width}-{name}.png'))
    def button(name):
        if touch:loc('#'+name).tap()
        else:loc('#'+name).click()
    def locate():
        page.wait_for_function('()=>!document.querySelector("#focusTarget").hidden||!document.querySelector("#guideLocate").hidden')
        if loc('#guideLocate').is_visible():
            button('guideLocate')
        expect(spot).to_be_visible()
    def visit(target):
        if isinstance(target,int):locate()
        expect(spot).to_have_attribute('data-target',str(target),timeout=12000)
        expect(spot).to_be_visible()
        expect(loc('#arrival')).to_be_hidden()
        assert '倒计时' not in mission.inner_text()
        point=spot.evaluate("""el=>{
            const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
            const hit=document.elementFromPoint(x,y)
            return [x,y,hit.closest('button')?.id||hit.id]
        }""")
        assert point[2]==('world' if isinstance(target,int) else target),(target,point)
        if touch:page.touchscreen.tap(*point[:2])
        else:page.mouse.click(*point[:2])
        if target=='pipeLayer':expect(loc('#topView')).to_have_attribute('aria-pressed','true')
    def cell(x,z):
        visit(684+x+37*z)
    def advance():
        expect(loc('#guideAdvance')).to_be_visible()
        button('guideAdvance')
    try:
        page.goto((ROOT/('index.html' if release else '.checks/playtest.html')).as_uri())
        expect(loc('#guideSkip')).to_be_visible()
        mr=mission.bounding_box()
        assert mr['y']+mr['height']>.56*height and mr['y']+mr['height']<height,mr
        if release:assert page.evaluate('typeof window.probe')=='undefined'
        shot('hello')
        visit('card-mine')
        cell(5,-2)
        visit('card-foundry')
        cell(3,-2)
        visit('pipeLayer')
        cell(5,-2)
        cell(3,-2)
        cell(0,0)
        expect(loc('#missionText')).to_contain_text('西侧敌袭',timeout=25000)
        page.wait_for_timeout(550)
        expect(loc('#threat')).to_be_hidden()
        shot('alarm')
        if not touch:
            page.keyboard.press('Enter')
            expect(loc('#waveProgress')).to_be_hidden()
        visit('card-gun')
        cell(-2,1)
        expect(loc('#missionText')).to_contain_text('弹药')
        shot('empty')
        visit('card-mine')
        cell(-4,3)
        visit('card-ammo')
        cell(-3,3)
        visit('pipeLayer')
        cell(-4,3)
        cell(-3,3)
        shot('ammo')
        cell(0,0)
        expect(loc('#phase')).to_have_text('交战中',timeout=25000)
        expect(loc('#wave')).to_have_text('01')
        button('speed')
        button('speed')
        expect(loc('#missionText')).to_contain_text('多亏',timeout=45000)
        expect(loc('#health')).to_have_text('1000 / 1000')
        shot('thanks')
        print('PASS',width,'paid lines, real first raid, full health and debrief',flush=True)
        button('speed')
        advance()
        visit('card-beacon')
        cell(-7,0)
        expect(loc('#missionText')).to_contain_text('巢穴')
        if loc('#guideLocate').is_visible():shot('locate')
        locate()
        expect(spot).to_have_attribute('data-target','671')
        shot('nest')
        if not touch:
            page.reload()
            expect(loc('#guideLocate')).to_be_visible()
            locate()
            expect(spot).to_have_attribute('data-target','671')
        advance()
        locate()
        if not touch:
            # A stray shortcut must not swallow the subsequent salvage tap.
            page.keyboard.press('x')
            expect(loc('#sell')).to_be_disabled()
        shot('cache')
        cell(-7,-4)
        expect(loc('#amount-matrix')).to_have_text('1')
        cell(0,0)
        expect(loc('#upgrade.ready')).to_be_visible()
        assert page.evaluate("""()=>{
            const a=document.querySelector('#mission').getBoundingClientRect()
            const b=document.querySelector('#inspect').getBoundingClientRect()
            return b.bottom<=a.top||a.right<=b.left
        }"""), 'Upgrade panel obscures the dialogue'
        shot('upgrade')
        visit('upgrade')
        expect(loc('#amount-matrix')).to_have_text('0')
        expect(loc('#coreLevel')).to_have_text('Lv.2')
        expect(loc('#missionText')).to_contain_text('停产或停火')
        shot('handoff')
        advance()
        expect(loc('#arrival')).to_be_visible()
        expect(loc('#wave')).to_have_text('02')
        expect(loc('#sell')).to_be_enabled()
        expect(spot).to_be_hidden()
        button('topView')
        expect(loc('#topView')).to_have_attribute('aria-pressed','true')
        shot('overhead')
        button('topView')
        expect(loc('#topView')).to_have_attribute('aria-pressed','false')
        assert not errors,errors
        print('PASS',width,'nest, cache, matrix, core, normal wave 2 clock, overhead controls',flush=True)
    except Exception:
        shot('error')
        print('FAIL',width,mission.inner_text(),spot.get_attribute('data-target'),errors,flush=True)
        if not release:print(page.evaluate('()=>[probe.game.lesson,probe.game.stock,probe.tool,probe.hover,probe.selected,probe.underground,probe.pipeAnchor]'),flush=True)
        raise
    finally:
        page.close()

if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True,args=['--enable-gpu' if os.name=='nt' else '--enable-unsafe-swiftshader'])
        try:
            sizes=[arg for arg in sys.argv[1:] if 'x' in arg] or ['1440x900','390x844','844x390','320x568']
            for size in sizes:run(b,*map(int,size.split('x')),release='--release' in sys.argv)
        finally:b.close()
