"""Play North Pass solely from the advisor's cutout on desktop and touch screens."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def course(browser,w,h,release=False,choice=0,shots=True,resume=False,url=None):
    touch=w<=1024
    t=browser.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
    t.set_default_timeout(42000)
    errors=[]
    t.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    t.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
    t.on('request',lambda r:errors.append('Unexpected request') if r.url.startswith(('http:','https:')) and r.url!=url else None)
    t.goto(url or (ROOT/('index.html' if release else '.checks/playtest.html')).as_uri())
    loc=t.locator
    spot=loc('#focusTarget')
    def click(id):
        target=loc('#'+id)
        if touch:target.tap()
        else:target.click()
    def shot(tag):
        if shots or tag=='error':
            if not touch:t.mouse.move(2,1)
            t.wait_for_timeout(160)
            t.screenshot(path=str(ROOT/'.checks'/(('resume-' if resume else 'pass-')+str(w)+'-'+tag+'.png')))
    def follow(expected):
        target=str(expected)
        expect(spot).to_have_attribute('data-target',target,timeout=18000)
        expect(spot).to_be_visible(timeout=5000)
        t.wait_for_timeout(130)
        x,y,hit=spot.evaluate('''e=>{
           const r=e.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5
           const a=document.elementFromPoint(x,y)
           return [x,y,a?.closest("button")?.id||a?.id]}''')
        assert hit==('world' if type(expected)==int else target),(target,x,y,hit)
        if touch:t.touchscreen.tap(x,y)
        else:t.mouse.click(x,y)
    def title(text):
        expect(loc('#missionTitle')).to_have_text(text,timeout=30000)
    def advance():
        expect(loc('#guideAdvance')).to_be_visible()
        click('guideAdvance')
    def saved_campaign():
        return t.evaluate('JSON.parse(localStorage.getItem("ashen-orbit:campaign-v5"))')
    def line(ore,factory,code):
        follow('card-mine')
        shot('mine-'+code)
        follow(ore)
        follow('card-'+code)
        shot('place-'+code)
        follow(factory)
        follow('pipeLayer')
        expect(loc('#topView')).to_have_attribute('aria-pressed','true')
        shot('pipe-'+code)
        follow(ore)
        shot('feed-'+code)
        follow(factory)
        shot('return-'+code)
        follow(684)
    def rejoin():
        t.reload()
        expect(loc('#menuAcademy b')).to_have_text('继续教学',timeout=45000)
        click('menuAcademy')
        expect(loc('#missionText')).not_to_have_text('')
    def combat(n):
        expect(loc('#phase')).to_have_text('交战中')
        expect(loc('#wave')).to_have_text('0'+str(n))
        expect(loc('#maxWave')).to_contain_text('3')
        expect(loc('#arrival')).to_be_hidden()
    def nest(visible):
        save=t.evaluate('JSON.parse(localStorage.getItem("ashen-orbit:north-pass-v1"))')
        assert (203 in save['known'])==visible
        assert any(b['type']=='beacon' and b['i']==389 for b in save['buildings'])==visible
        if not release:
            t.wait_for_function('''visible=>!!probe.game.seen[203]===visible &&
                probe.world.sources.some(s=>s.type==='nest' && s.i===203)===visible''',arg=visible)
    try:
        expect(loc('#titleScreen')).to_be_visible(timeout=50000)
        expect(loc('#menuCampaign b')).to_have_text('进入第一关')
        assert t.evaluate('!!window.probe')!=release
        shot('title')
        if resume:
            click('menuCampaign')
            click('startWave')
            expect(loc('#phase')).to_have_text('交战中')
            t.wait_for_timeout(650)
            click('pause')
            click('settings')
            click('returnTitle')
            campaign=saved_campaign()
            assert campaign['phase']=='combat' and campaign['elapsed']>0
            expect(loc('#menuCampaign b')).to_have_text('继续战役')
        click('menuAcademy')
        expect(loc('#guideLocate')).to_have_count(0)
        expect(loc('#mission')).to_be_visible()
        expect(loc('#missionText')).to_contain_text('虫群')
        expect(loc('#amount-metal')).to_have_text('162')
        expect(loc('#arrival')).to_be_hidden()
        shot('incoming')
        follow('card-gun')
        if resume:
            t.mouse.move(w*.5,h*.42)
            t.mouse.down()
            t.mouse.move(w*.5+61,h*.42-48,steps=8)
            t.mouse.up()
        shot('emplacement')
        follow(500)
        expect(loc('#missionText')).to_contain_text('弹药')
        line(644,645,'ammo')
        title('全线供弹')
        expect(loc('#amount-metal')).to_have_text('5')
        expect(loc('#missionText')).to_contain_text('自动分配')
        shot('supply')
        advance()
        if resume:rejoin()
        follow(500)
        shot('check')
        follow('upgrade')
        title('合金不足')
        expect(loc('#amount-metal')).to_have_text('5')
        shot('shortage')
        advance()
        expect(loc('#amount-metal')).to_have_text('95')
        if resume:
            click('pause')
            expect(loc('#pauseNote')).to_be_visible()
        line(571,572,'foundry')
        if resume:
            expect(spot).to_have_attribute('data-target','pauseNote')
            click('pauseNote')
        title('合金到位')
        expect(loc('#missionText')).to_contain_text('修复核心')
        shot('forged')
        advance()
        follow(500)
        follow('upgrade')
        expect(loc('#upgradeProgress')).to_be_visible()
        if resume:rejoin()
        title('迎战第一波')
        shot('straight')
        click('speed')
        click('speed')
        advance()
        combat(1)
        nest(False)
        t.wait_for_timeout(1350)
        shot('first')
        title('侦察北侧雾区')
        expect(loc('#missionText')).to_contain_text('视野塔')
        nest(False)
        shot('scout')
        if resume:rejoin()
        follow('card-beacon')
        shot('beacon')
        nest(False)
        follow(389)
        title('锁定虫巢')
        nest(True)
        expect(spot).to_have_attribute('data-target','203')
        expect(spot).to_be_visible()
        expect(loc('#missionText')).to_contain_text('16')
        expect(loc('#missionText')).to_contain_text('防护墙')
        t.wait_for_timeout(680)
        shot('located')
        if resume:
            rejoin()
            title('锁定虫巢')
            nest(True)
        if choice:follow(203)
        else:advance()
        title('封住岩隙')
        shot('walls')
        follow('card-wall')
        shot('gap')
        follow(425)
        if resume:
            rejoin()
            follow('card-wall')
        follow(536)
        title('防线成形')
        expect(loc('#missionText')).to_contain_text('27 格')
        shot('detour')
        advance()
        combat(2)
        if resume:
            rejoin()
            combat(2)
            expect(spot).to_have_attribute('data-target','pauseNote')
            click('pauseNote')
            click('speed')
            click('speed')
        t.wait_for_timeout(3200)
        shot('second')
        title('高威胁目标')
        expect(loc('#missionText')).to_contain_text('巢母')
        follow(500)
        follow('upgrade')
        title('选择首次特化')
        if resume:
            rejoin()
            follow(500)
        expect(spot).to_have_attribute('data-target','skillOptions')
        expect(loc('[data-skill]')).to_have_count(2)
        shot('choice')
        for option in loc('[data-skill]').all():
            assert option.evaluate('''el=>{const r=el.getBoundingClientRect()
              return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}'''), 'hidden specialization'
        loc('[data-skill]').nth(choice).click()
        title('迎战巢母')
        advance()
        combat(3)
        t.wait_for_timeout(2300)
        shot('elite')
        title('北隘守住了')
        expect(loc('#health')).to_contain_text('1000 / 1000')
        shot('complete')
        expect(loc('#guideAdvance')).to_contain_text('前往灰烬盆地')
        if resume:
            assert campaign==saved_campaign()
        advance()
        if resume:
            expect(loc('#phase')).to_have_text('交战中')
            expect(loc('#pauseNote')).to_be_visible()
            assert saved_campaign()==campaign, 'the previous campaign must resume at the exact saved battle'
        else:
            expect(loc('#arrival')).to_be_visible()
        expect(loc('#mission')).to_be_hidden()
        expect(loc('#focusTarget')).to_be_hidden()
        expect(loc('#passStatus')).to_be_hidden()
        expect(loc('#wave')).to_have_text('01')
        expect(loc('#maxWave')).to_contain_text('15')
        expect(loc('#amount-metal')).to_have_text('415')
        expect(loc('#amount-ammo')).to_have_text('0')
        shot('basin')
        key='ashen-orbit:north-pass-v1'
        lesson=t.evaluate('k=>JSON.parse(localStorage.getItem(k))',key)
        assert lesson['lesson']=='complete' and lesson['kills']==23
        click('settings')
        click('returnTitle')
        expect(loc('#menuAcademy b')).to_have_text('重玩教学关')
        expect(loc('#menuCampaign b')).to_have_text('继续战役')
        shot('cleared')
        assert not errors,errors
        print('PASS',w,h,'both networks, real shortage, hidden nest, scouting, three waves, two walls, specialization',choice,'and handoff',flush=True)
    except Exception:
        shot('error')
        print('FAIL',w,errors[:1],loc('#mission').inner_text(),spot.get_attribute('data-target'),flush=True)
        if not release:print(t.evaluate('''()=>{const a=probe,g=a.game;return [g.lesson,g.wave,g.stock,a.tool,a.underground,a.pipeAnchor,a.selected,g.guns[0]?.level]}'''),flush=True)
        raise
    finally:t.close()

if __name__=='__main__':
    (ROOT/'.checks').mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            for k,size in enumerate([s for s in sys.argv[1:] if 'x' in s] or ['1440x900','390x844','844x390','320x568']):
                course(browser,*map(int,size.split('x')),release='--release' in sys.argv,choice=k%2,resume='--resume' in sys.argv)
        finally:browser.close()
