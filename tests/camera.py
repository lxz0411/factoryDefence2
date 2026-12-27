"""UI verification for small full-store flags, overhead camera and fog bearings."""
from pathlib import Path
from unlocked import cleared_profile,start_sortie
import os
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))

def run(page):
    page.set_default_timeout(45000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack or str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    cleared_profile(page,fixed=True)
    page.goto((ROOT/'.checks/playtest.html').as_uri())
    e=page.evaluate
    loc=page.locator
    click=lambda s:loc(s).click()
    press=page.keyboard.press
    mouse=page.mouse
    wait=lambda s:page.wait_for_function('()=>!!window.probe && ('+s+')')
    def shot(tag):
        mouse.move(2,1)
        page.wait_for_timeout(260)
        page.screenshot(path=str(ROOT/'.checks'/('angle-'+tag+'.png')))
    def cell(x,z,y=0):
        p=e('''p=>{const v=probe.world.project(...p)
          return [v.x,v.y,document.elementFromPoint(v.x,v.y)?.id]}''',[x,y,z])
        assert p[2]=='world',p
        mouse.click(*p[:2])
    def rotate(dx,dy):
        mouse.move(700,399)
        mouse.down(button='middle')
        mouse.move(700+dx,399+dy,steps=7)
        mouse.up(button='middle')
        mouse.move(2,2)
        wait('!probe.cameraDrag')
    def badge():
        info=e('''()=>{
          const el=document.querySelector('.machineSignal[data-cell="792"] .full svg')
          if(!el)return null
          const r=el.getBoundingClientRect(),w=probe.world
          const p=w.project(-3,1.25,3),map=document.querySelector('#radarPlate')
          return {w:r.width,dx:r.x+r.width*.5-p.x,dy:r.y+r.height*.5-p.y,
              zoom:w.zoom,scale:w.scale,yaw:w.yaw,pitch:w.pitch,animation:el.getAnimations().length,
              map:parseFloat(map.style.transform.slice(7))}
        }''')
        assert info, 'missing badge'
        assert info['animation']==0 and 10<info['w']<=23,info
        assert abs(info['yaw']-info['map'])<1e-4,info
        assert 0<info['dx']<info['scale']*.5 and -info['scale']*.6<info['dy']<-1,info
        return info
    page.locator('#menuLevels').click()
    click('#menuCampaign')
    start_sortie(page)
    expect(loc('#arrival')).to_be_visible()
    for key,x,z in [('1',-4,3),('2',-3,3),('p',-4,3),(None,-3,3),(None,0,0)]:
        if key:press(key)
        if key=='p':wait('probe.world.topView')
        cell(x,z)
    press('p')
    wait('!probe.pipeCamera.transition')
    press('t')
    press('t')
    wait('probe.game.stock.ammo===120')
    wait('probe.game.status(probe.game.buildings.get(792))==="full"')
    press('t')
    a=badge()
    page.wait_for_timeout(525)
    assert a==badge()
    assert e('''()=>document.querySelector('#radarSweep').getAnimations()[0]?.playState==='running' ''')
    shot('full')
    rotate(182,50)
    b=badge()
    assert abs(a['yaw']-b['yaw'])>1
    click('#topView')
    wait('probe.world.topView')
    assert badge()['pitch']==1.5707963267948966
    rotate(-315,0)
    assert badge()['pitch']==1.5707963267948966
    press('y')
    assert abs(badge()['pitch']-b['pitch'])<.00001
    press('f')
    rotate(90,-86)
    assert badge()['pitch']<.65
    shot('low')
    press('f')
    press('y')
    press('p')
    cell(-4,3)
    wait('probe.pipeAnchor===791')
    click('#topView')
    wait('probe.pipeAnchor===791 && !probe.world.topView')
    press('p')
    press('f')
    press('y')
    cell(-3,3)
    expect(loc('#inspect .panelHead')).to_contain_text('弹药厂')
    click('#switchB')
    expect(loc('.machineSignal[data-cell="792"] .idle')).to_be_visible()
    expect(loc('.machineSignal[data-cell="792"] .full')).to_have_count(0)
    click('#switchB')
    click('#dismiss')
    print('PASS stationary world badge, orbital movement, low tilt, vertical picks, underground selection and manual stop',flush=True)
    press('b')
    wait('probe.world.zoom<.7')
    expect(loc('#worldNotes')).not_to_contain_text('虫巢未定位')
    shot('bearing')
    press('v')
    expect(loc('#paths')).to_have_attribute('aria-pressed','false')
    press('v')
    expect(loc('#paths')).to_have_attribute('aria-pressed','true')
    press('9')
    cell(-6,0)
    press('9')
    cell(-7,0)
    wait('probe.game.known.size===1')
    expect(loc('#worldNotes')).not_to_contain_text('虫巢未定位')
    shot('discovered')
    press('f')
    press('y')
    shot('top')
    press('Space')
    assert not errors,errors
    print('PASS radar orientation, hidden and known sources, no floating fog labels and path toggle',flush=True)

if __name__=='__main__':
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True,args=['--enable-gpu' if os.name=='nt' else '--enable-unsafe-swiftshader'])
        t=b.new_page(viewport={'width':1440,'height':900})
        try:run(t)
        except Exception:
            t.screenshot(path=str(ROOT/'.checks'/'angle-error.png'))
            raise
        finally:b.close()
