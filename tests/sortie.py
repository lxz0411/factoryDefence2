"""UI regression for deployment, the live descent, separate saves and emergency repairs."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright,expect
from unlocked import start_sortie

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(page):
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    page.set_default_timeout(25000)
    page.goto((ROOT/'.checks/playtest.html').as_uri())
    loc,read,press=page.locator,page.evaluate,page.keyboard.press
    def click(id):
        loc('#'+id).click()
    def kit(name):
        return loc('[data-unit="'+name+'"]')
    def snapshot(mode):
        return read('m=>JSON.parse(localStorage.getItem("ashen-orbit:"+m))',mode)
    def cell(x,z):
        p=read('''([x,z])=>{
          const a=probe,w=a.world,s=w.project(x,0,z)
          return [s.x,s.y,document.elementFromPoint(s.x,s.y)?.id]
        }''',[x,z])
        assert p[2]=='world',p
        page.mouse.click(*p[:2])
    def sizes():
        for w,h in [(320,568),(390,844),(568,320),(844,390),(768,1024),(1024,768),(1280,720),(1920,1080),(1440,900)]:
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_function('w=>probe.world.width===w',arg=w)
            issues=read('''()=>{
              const all=[...document.querySelectorAll('#tablet button')],bad=[]
              for(const e of all){
                const r=e.getBoundingClientRect(),c=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
                if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||
                  !e.contains(c)||r.height<24||r.width<30||e.scrollHeight>e.clientHeight+2)
                  bad.push([e.dataset.unit||e.id,r.left,r.top,r.width,r.height,e.scrollHeight,c?.id])
              }
              return bad
            }''')
            assert not issues,(w,h,issues)
    click('menuLevels')
    expect(loc('#menuDunes')).to_be_disabled()
    click('menuAcademy')
    expect(kit('gun')).to_have_attribute('aria-disabled','true')
    expect(kit('beacon')).to_have_attribute('aria-pressed','true')
    expect(kit('beacon')).to_be_disabled()
    kit('beacon').click(force=True)
    expect(kit('beacon')).to_have_attribute('aria-pressed','true')
    press('Escape')
    assert snapshot('north-pass-v1') is None
    click('gmToggle')
    loc('[data-pass="campaign"]').click()
    click('gmToggle')
    expect(loc('#menuDunes')).to_be_enabled()
    click('menuDunes')
    expect(loc('#tablet')).to_be_visible()
    expect(loc('#tablet h1')).to_have_text('赤砂荒原')
    expect(loc('.kitCard')).to_have_count(8)
    expect(loc('.kitCard[aria-pressed=true]')).to_have_count(7)
    expect(loc('.kitDefault')).to_contain_text('防护墙')
    sizes()
    kit('charge').click()
    expect(loc('.kitHint')).to_contain_text('已选满')
    kit('rail').click()
    kit('depot').click()
    kit('charge').click()
    expect(kit('charge')).to_have_attribute('aria-pressed','true')
    expect(loc('[data-count=towers]')).to_have_text('3')
    expect(loc('[data-count=tactics]')).to_have_text('3')
    assert snapshot('dunes-v1') is None
    click('startCampaign')
    page.wait_for_function('probe.sortie?.elapsed > .35')
    assert read('probe.game.time===0&&probe.game.nextIn===90&&probe.world.zoom<.45')
    page.wait_for_function('probe.sortie?.elapsed > 1.4')
    assert read('probe.game.time===0&&probe.game.nextIn===90&&probe.world.pitch>1.1')
    page.wait_for_function('!probe.sortie')
    assert read('probe.world.zoom>=.6&&probe.world.zoom<=1&&probe.world.pitch===.936&&probe.game.time<1.5')
    assert read('''()=>{
      const w=probe.world,ores=w.sources.filter(o=>['iron','titanium','crystal'].includes(o.type))
      return ores.length===5&&ores.every(({i})=>{
        const p=w.project(i%37-18,0,Math.floor(i/37)-18)
        return document.elementFromPoint(p.x,p.y)?.id==='world'
      })
    }''')
    press('Space')
    assert read("probe.game.mode==='dunes'&&probe.paused")
    print('PASS tablet hit targets at nine sizes, equipment limits, tutorial constraints, cinematic and initial clock',flush=True)
    expect(loc('#sector')).to_contain_text('赤砂荒原')
    expect(loc('#card-depot')).to_be_hidden()
    expect(loc('#card-rail')).to_be_hidden()
    expect(loc('#card-charge')).to_be_visible()
    expect(loc('#card-repair')).to_be_visible()
    expect(loc('#card-wall')).to_be_visible()
    press('7')
    assert read('probe.tool===null')
    press('y')
    press('8')
    cell(-2,0)
    press('Escape')
    press('n')
    cell(-2,0)
    cell(-2,0)
    expect(loc('#inspect')).to_contain_text('下层防护墙')
    expect(loc('#upgrade')).to_have_count(0)
    click('dismiss')
    press('4')
    cell(-2,1)
    read('''()=>{
      const a=probe,g=a.game
      g.shock(-2,1,.5,100)
      a.handleEvents()
      a.hud.update(true)
      a.save()
    }''')
    page.wait_for_function("probe.world.statics.get('wreck-gun')?.mesh.count===1")
    cell(-2,1)
    expect(loc('#inspect')).to_contain_text('已摧毁')
    expect(loc('#upgrade')).to_have_count(0)
    press('Space')
    page.wait_for_function("probe.game.guns[0].hp>=6")
    page.wait_for_function("probe.world.flights.length===3")
    expect(loc('#inspect')).not_to_contain_text('已摧毁')
    press('Space')
    assert read("probe.game.guns[0].maxHp===100&&probe.game.stations[0].wall.type==='wall'")
    assert read("probe.world.statics.get('wreck-gun').mesh.count===0")
    press('Escape')
    press('Escape')
    click('returnTitle')
    saved=snapshot('dunes-v1')
    assert saved['mode']=='dunes' and saved['loadout']['towers']==['gun','mortar','arc']
    print('PASS equipped cards and hotkeys, stacked station, wrecked turret, three repair flights and restored model',flush=True)
    click('menuLevels')
    click('menuDunesNew')
    click('confirmNew')
    kit('repair').click()
    click('sortieBack')
    assert saved==snapshot('dunes-v1')
    click('menuCampaign')
    start_sortie(page)
    assert read("probe.game.mode==='campaign'&&probe.game.terrain.length===1369&&probe.game.seen.reduce((a,b)=>a+b)===137")
    assert read("probe.world.u.desert.value===0")
    press('Escape')
    click('returnTitle')
    active=snapshot('campaign-v5')
    assert saved==snapshot('dunes-v1')
    page.reload()
    click('menuLevels')
    click('menuDunes')
    expect(kit('gun')).to_have_attribute('aria-disabled','true')
    start_sortie(page)
    assert read("probe.game.stations.length===1&&probe.world.u.desert.value===1&&probe.game.terrain.length===1849")
    assert snapshot('dunes-v1')['seed']==saved['seed']
    assert snapshot('campaign-v5')==active
    expect(loc('#card-rail')).to_be_hidden()
    expect(loc('#card-repair')).to_be_visible()
    print('PASS cancelling restart, campaign isolation and terrain, kit and repair persistence after reload',flush=True)
    assert not errors,errors

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        try:
            page=browser.new_page(viewport={'width':1440,'height':900})
            try:run(page)
            except Exception:
                page.screenshot(path=str(ROOT/'.checks'/'sortie-failure.png'))
                raise
        finally:browser.close()
