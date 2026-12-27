"""Playtest UI checks. The probe is read-only and no in-game time is skipped."""
from pathlib import Path
from unlocked import cleared_profile,start_sortie
import os
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
if os.name == 'nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))


def run(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e) + (e.stack or '')))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.set_default_timeout(40000)
    cleared_profile(page,fixed=True)
    page.goto((ROOT / '.checks' / 'playtest.html').resolve().as_uri())
    page.wait_for_function('()=>!!window.probe')
    key = page.keyboard.press
    button = page.locator

    def click(sel):
        # A moving balance or cooldown can redraw the inspector between frames.
        # Resolve near the actual press and use normal pointer hit testing.
        button(sel).click()

    def tile(x, z, height=0):
        v = page.evaluate('''([x,z,h])=>{
          const p=probe.world.project(x,h,z)
          if(document.elementFromPoint(p.x,p.y).id!=="world")throw Error("Covered cell "+x+","+z)
          return [p.x,p.y]
        }''', [x,z,height])
        page.mouse.click(*v)

    def shot(name):
        page.mouse.move(1,1)
        page.screenshot(path=str(ROOT / '.checks' / ('progress-'+name+'.png')))

    def wait(js, timeout=60000):
        page.wait_for_function('()=>!!window.probe && ('+js+')', timeout=timeout)

    def tower():
        return page.evaluate('''()=>{let b=probe.game.guns[0]
          return [b.level,b.done,b.upgrade?.remaining,b.skills,probe.game.status(b)]}''')

    page.locator('#menuLevels').click()
    click('#menuCampaign')
    start_sortie(page)
    click('#card-mine')
    tile(5,-2)
    click('#card-foundry')
    tile(3,-2)
    click('#pipeLayer')
    wait('probe.underground && probe.world.topView')
    tile(5,-2)
    tile(3,-2)
    wait('probe.game.pipes.size===2')
    click('#dockToggle')
    wait('document.querySelector("#tools").inert')
    page.reload()
    page.locator('#menuLevels').click()
    click('#menuCampaign')
    start_sortie(page)
    wait('probe.game.phase==="prep" && probe.game.pipes.size===2 && probe.game.nextIn>0')
    expect(button('#dockToggle')).to_have_attribute('aria-expanded','false')
    key('p')
    wait('probe.world.topView')
    tile(3,-2)
    tile(0,0)
    wait('probe.game.smelting')
    key('p')
    wait('!probe.pipeCamera.transition')
    key('f')
    key('j')
    wait('document.querySelector("#dockToggle").ariaExpanded==="true"')
    key('1')
    tile(4,1)
    key('3')
    tile(3,2)
    click('#pipeLayer')
    wait('probe.world.topView')
    # The overhead view places the southern plant near the build tray.
    page.keyboard.down('Shift')
    page.mouse.move(480,360)
    page.mouse.down()
    page.mouse.move(480,260,steps=7)
    page.mouse.up()
    page.keyboard.up('Shift')
    tile(4,1)
    tile(3,2)
    tile(0,0)
    key('p')
    wait('!probe.pipeCamera.transition')
    # A short detour covers the real time it takes to select a tower and
    # service it during wave one. Without it a delayed click can leak a bug.
    key('8')
    for z in [-2,-1,0,1]:
        tile(-4,z)
    key('Escape')
    wait('probe.game.count("wall")===4')
    key('6')
    tile(-2,0)
    tile(-2,0,.45)
    wait('probe.game.guns.length===1 && probe.selected===682')
    print('PASS campaign reload, dock preference, factory taps and an electrical opening',flush=True)

    # A prepaid construction must survive pausing and a full reload.
    click('#upgrade')
    key('Space')
    frozen = tower()
    assert frozen[0]==1 and frozen[2]>0 and frozen[-1]=='upgrading', frozen
    assert page.evaluate('()=>probe.game.supply().power.usage===0')
    key('u')
    page.wait_for_timeout(700)
    assert tower()==frozen
    shot('stopped')
    page.reload()
    page.locator('#menuLevels').click()
    click('#menuCampaign')
    start_sortie(page)
    wait('probe.game.guns[0].level===2')
    assert tower()[1]==0
    tile(-2,0,.45)
    click('#upgrade')
    wait('probe.game.guns[0].level===3')
    expect(button('[data-skill]')).to_have_count(2)
    assert set(button('[data-skill]').evaluate_all('els=>els.map(el=>el.dataset.skill)'))=={'frost','chain'}
    expect(button('#upgrade')).to_have_count(0)
    click('#dismiss')
    expect(button('.signal.choice[data-choice="682"]')).to_be_visible()
    page.reload()
    page.locator('#menuLevels').click()
    click('#menuCampaign')
    start_sortie(page)
    wait('probe.game.guns[0].level===3')
    click('.signal.choice[data-choice="682"]')
    expect(button('#skillOptions')).to_be_visible()
    shot('choice')
    click('[data-skill="chain"]')
    wait('probe.world.dynamic.get("mod-chain").mesh.count===1')
    assert tower()[3]==['chain']
    assert page.evaluate('()=>probe.world.dynamic.get("mod-frost").mesh.count===0')
    shot('chain')
    key('h')
    button('[data-manual="2"]').last.click()
    expect(button('.upgradeGuide')).to_have_count(1)
    expect(button('.upgradeGuide img')).to_have_count(2)
    button('.upgradeGuide summary').click()
    expect(button('.upgradeGuide')).to_contain_text('霜环脉冲')
    expect(button('.upgradeGuide')).to_contain_text('三极连锁')
    expect(button('.upgradeGuide')).not_to_contain_text('过载电容')
    key('Escape')
    print('PASS timed shutdown, pause, reload, permanent level-3 choice and mesh',flush=True)

    # Cross the wave boundary, then order an independent refit mid-wave.
    click('#upgrade')
    key('Enter')
    wait('probe.game.phase==="combat"')
    assert page.evaluate('()=>probe.game.checkpoint.buildings.find(b=>b.type==="arc").upgrade.remaining>0')
    wait('probe.game.guns[0].level===4 && probe.game.guns[0].done>0')
    tile(-2,0,.45)
    key('u')
    wait('probe.game.guns[0].upgrade?.remaining>0')
    key('Space')
    stopped=tower()
    assert stopped[0]==4 and stopped[2]>0 and stopped[-1]=='upgrading'
    shot('cross-wave')
    page.reload()
    page.locator('#menuLevels').click()
    click('#menuCampaign')
    start_sortie(page)
    wait('probe.paused && probe.game.phase==="combat"')
    assert tower()==stopped
    key('Space')
    wait('probe.game.guns[0].level===5')
    assert tower()[3]==['chain']
    key('t')
    key('t')
    wait('probe.game.phase==="prep"')
    key('t')
    assert page.evaluate('()=>probe.game.hp===1000')
    print('PASS preparation into combat, live shutdown, stable checkpoint and resumed battle',flush=True)

    # The late drill supplies a real Lv.9 mortar that can be upgraded in battle.
    key('h')
    click('#practice')
    wait('probe.game.wave===15 && probe.training')
    wait('probe.world.dynamic.get("matrix").mesh.count===probe.game.coreLevel-1')
    key('f')
    key('r')
    tile(1,-2,.52)
    wait('probe.game.buildings.get(probe.selected)?.type==="mortar"')
    assert page.evaluate('()=>probe.game.buildings.get(probe.selected).level===9')
    click('#upgrade')
    key('t')
    key('t')
    wait('probe.game.buildings.get(probe.selected).level===10')
    key('t')
    expect(button('[data-skill]')).to_have_count(2)
    shot('final-choice')
    # Other mortars in the drill can already be fully specialized.
    previous=page.evaluate('()=>probe.world.dynamic.get("mod-cluster").mesh.count')
    click('[data-skill="cluster"]')
    wait('probe.world.dynamic.get("mod-cluster").mesh.count==='+str(previous+1))
    assert page.evaluate('''()=>{
        const m=probe.world.dynamic.get("mod-cluster").mesh
        return m.userData.cells.slice(0,m.count).includes(probe.selected)
    }''')
    expect(button('#upgrade')).to_have_count(0)
    expect(button('.master')).to_contain_text('已满级')
    assert page.evaluate('()=>probe.game.buildings.get(probe.selected).skills')==['chamber','echo','cluster']
    key('u')
    expect(button('#notifications')).to_contain_text('已达到最高等级')
    shot('master')
    key('h')
    click('#returnGame')
    wait('probe.game.wave===1 && !probe.training')
    assert tower()[0]==5 and tower()[3]==['chain']
    assert not errors,errors
    print('PASS in-combat Lv.10, cumulative modules, cap, non-destructive drill return',flush=True)


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page(viewport={'width':1366,'height':768},has_touch=True)
            try:
                run(page)
            except Exception:
                page.screenshot(path=str(ROOT / '.checks' / 'progress-failure.png'))
                print(page.evaluate('''()=>({phase:probe.game.phase,wave:probe.game.wave,
                  stock:probe.game.stock,selected:probe.selected,tool:probe.tool,
                  guns:probe.game.guns.map(b=>[b.type,b.i,b.level,b.upgrade,b.skills])})'''))
                raise
        finally:
            browser.close()
