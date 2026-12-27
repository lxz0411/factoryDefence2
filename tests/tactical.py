"""Verify tactical tools and HUD targets in the rendered basin without modifying the simulation."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect
from unlocked import cleared_profile,start_sortie

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(t):
    errors=[]
    t.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    t.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
    t.set_default_timeout(35000)
    cleared_profile(t,fixed=True)
    t.goto((ROOT/'.checks/playtest.html').as_uri())
    loc=t.locator
    key=t.keyboard.press
    read=t.evaluate
    def wait(expr):
        t.wait_for_function('()=>!!window.probe && ('+expr+')')
    def click(id):
        loc('#'+id).click()
    def stock():
        return int(loc('#amount-metal').inner_text())
    def shot(name,hover=False):
        if not hover:t.mouse.move(2,1)
        t.wait_for_timeout(190)
        t.screenshot(path=str(ROOT/'.checks'/('tactical-'+name+'.png')))
        assert not errors,errors
    def cell(x,z,h=0,hover=False):
        p=read('''([x,z,y])=>{const v=probe.world.project(x,y,z)
            return [v.x,v.y,document.elementFromPoint(v.x,v.y)?.id]}''',[x,z,h])
        assert p[2]=='world',(x,z,p)
        if hover:t.mouse.move(*p[:2])
        else:t.mouse.click(*p[:2])
    def badges():
        bad=read('''()=>[...document.querySelectorAll('#hud button[data-key]')].filter(el=>{
            if(!el.checkVisibility({visibilityProperty:true})||!el.offsetWidth)return false
            const c=getComputedStyle(el,el.classList.contains('tool')?'::before':'::after')
            return c.content!=='"'+el.dataset.key+'"'||c.top==='auto'||c.right==='auto'||
                c.visibility==='hidden'||c.display==='none'||getComputedStyle(el).position==='static'
        }).map(el=>el.id)''')
        assert not bad,bad
    wait('probe.inMenu')
    badges()
    click('menuAtlas')
    expect(loc('.atlasEntry')).to_have_count(8)
    expect(loc('.guide')).to_contain_text('银盾')
    shot('atlas')
    for w,h in [(320,568),(844,390),(1440,900)]:
        t.set_viewport_size({'width':w,'height':h})
        wait('probe.world.width==='+str(w))
        t.wait_for_timeout(130)
        assert loc('.guide').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        expect(loc('.atlasRanks .resistance')).to_have_count(16)
        expect(loc('.guide')).not_to_contain_text('抗性值')
        expect(loc('.guide')).not_to_contain_text('减伤')
        if w==320:shot('atlas-mobile')
    key('Escape')
    key('Enter')
    expect(loc('#levels')).to_be_visible()
    badges()
    key('Escape')
    expect(loc('#levels')).to_be_hidden()
    key('Enter')
    key('Enter')
    start_sortie(t)
    wait('!probe.inMenu')
    key('Space')
    wait('probe.paused')
    badges()
    assert stock()==415
    expect(loc('.signal.treasure')).to_have_count(0)
    expect(loc('#card-depot')).to_have_attribute('data-key','K')
    expect(loc('#card-charge')).to_have_attribute('data-key','L')
    key('k')
    wait('probe.tool==="depot"')
    cell(-2,0)
    expect(loc('#inspect')).to_contain_text('未指定物资')
    expect(loc('#inspect .cargoOptions button')).to_have_count(6)
    expect(loc('.machineSignal[data-cell="682"] .fault')).to_be_visible()
    expect(loc('#cap-ammo')).to_have_text('36')
    assert stock()==385
    badges()
    shot('depot')
    loc('[data-cargo="ammo"]').click()
    expect(loc('#cap-ammo')).to_have_text('156')
    expect(loc('.machineSignal[data-cell="682"] .fault')).to_have_count(0)
    wait('probe.world.statics.get("cargo-ammo")?.mesh.count===1')
    shot('expanded')
    loc('[data-cargo="power"]').click()
    expect(loc('#cap-power')).to_have_text('260')
    expect(loc('#cap-ammo')).to_have_text('36')
    wait('probe.world.statics.get("cargo-power")?.mesh.count===1 && !probe.world.statics.get("cargo-ammo").mesh.count')
    for w,h in [(390,844),(320,568),(844,390),(1440,900)]:
        t.set_viewport_size({'width':w,'height':h})
        wait('probe.world.width==='+str(w))
        t.wait_for_timeout(220)
        badges()
        if w<=844:
            loc('[data-cargo="iron"]').tap()
            expect(loc('#cap-iron')).to_have_text('80')
            expect(loc('#cap-power')).to_have_text('60')
            loc('[data-cargo="power"]').tap()
            expect(loc('#cap-power')).to_have_text('260')
            expect(loc('#cap-iron')).to_have_text('0')
        shot('depot-'+str(w))
    click('dismiss')
    key('-')
    key('l')
    wait('probe.tool==="charge"')
    cell(-4,3)
    assert stock()==385
    cell(-6,-2,hover=True)
    shot('charge',True)
    cell(-6,-2)
    wait('probe.game.cleared.length===1')
    assert stock()==305
    key('8')
    cell(-6,-2)
    key('Escape')
    wait('probe.game.buildings.has(604)')
    key('l')
    cell(-6,2)
    wait('probe.game.cleared.length===2')
    cell(-5,-4,.35)
    expect(loc('#placeCharge')).to_be_visible()
    click('placeCharge')
    wait('probe.game.cleared.length===3')
    assert stock()==140
    key('9')
    cell(-6,0)
    key('-')
    key('Space')
    wait('!probe.paused')
    coin=loc('.signal.treasure[data-cache="529"]')
    expect(coin).to_be_visible()
    t.wait_for_timeout(2850)
    assert coin.locator('svg').evaluate('e=>getComputedStyle(e).animationName')=='signalBob'
    shot('gold')
    key('p')
    expect(coin).to_have_count(0)
    wait('!probe.pipeCamera.transition')
    badges()
    key('p')
    wait('!probe.pipeCamera.transition')
    expect(coin).to_be_visible()
    coin.click()
    expect(coin).to_have_count(0)
    expect(loc('#amount-matrix')).to_have_text('1')
    assert stock()==175
    t.reload()
    click('menuLevels')
    click('menuCampaign')
    start_sortie(t)
    wait('probe.game.cleared.length===3 && probe.game.buildings.has(604)')
    expect(loc('#cap-power')).to_have_text('260')
    expect(loc('#amount-matrix')).to_have_text('1')
    expect(coin).to_have_count(0)
    before=stock()
    bonus=int(loc('#earlyBonus').inner_text())
    click('startWave')
    expect(loc('#phase')).to_have_text('交战中')
    assert stock()-before in (bonus,bonus-1)
    expect(loc('#contacts [data-enemy="crawler"]')).to_be_visible(timeout=23000)
    shot('sighting')
    click('coreAccess')
    expect(loc('#inspect')).to_be_visible()
    expect(loc('#contacts [data-enemy="crawler"]')).to_be_visible()
    assert read('''()=>document.querySelector('#contacts').getBoundingClientRect().right <
        document.querySelector('#inspect').getBoundingClientRect().left''')
    shot('sighting-inspect')
    loc('#contacts [data-enemy="crawler"]').click()
    wait("probe.modal==='enemy'")
    opening=read('probe.game.elapsed')
    t.wait_for_timeout(350)
    assert read('probe.game.elapsed')==opening
    key('Escape')
    expect(loc('#contacts')).to_be_hidden()
    click('dismiss')
    key('Space')
    wait('probe.paused')
    for item,(x,z) in zip(['metal','iron','crystal','ammo','titanium'],[(-3,0),(-3,1),(-2,1),(-3,2),(-2,2)]):
        key('k')
        cell(x,z)
        loc('[data-cargo="'+item+'"]').click()
        wait('probe.world.statics.get("cargo-'+item+'")?.mesh.count===1')
        click('dismiss')
    t.mouse.move(535,422)
    t.mouse.wheel(0,-415)
    t.wait_for_timeout(2480)
    shot('six-depots')
    assert not errors,errors
    print('PASS clickable gold, warehouse assignment, three blast targets, hotkeys, saves, wave payout and sighting pause',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        t=browser.new_page(viewport={'width':1440,'height':900},has_touch=True)
        try:run(t)
        except Exception:
            t.screenshot(path=str(ROOT/'.checks/tactical-error.png'))
            print(t.evaluate('()=>window.probe?[probe.tool,probe.selected,probe.game.stock,probe.game.cleared,probe.paused]:null'),flush=True)
            raise
        finally:browser.close()
