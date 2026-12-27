"""Keyboard navigation, correct modal stacking, 3D atlas and narrow layouts."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
if os.name=='nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH',str(Path.home()/'AppData/Local/ms-playwright'))


def run(browser):
    page=browser.new_page(viewport={'width':1440,'height':900},offline=True,reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    page.set_default_timeout(16000)
    loc,press,read=page.locator,page.keyboard.press,page.evaluate
    page.goto((ROOT/'.checks/playtest.html').as_uri())
    page.wait_for_function('!!window.probe')

    def contained(selector):
        bad=loc(selector).evaluate_all("""els=>els.filter(el=>{
          const b=el.getBoundingClientRect()
          return b.width>0&&b.height>0&&(b.top<-.6||b.left<-.6||b.bottom>innerHeight+.6||b.right>innerWidth+.6)
        }).map(el=>[el.id,el.className])""")
        assert not bad,bad

    def unique():
        dupe=read("""()=>[...document.querySelectorAll('[id]')].map(el=>el.id).filter((id,i,a)=>id&&a.indexOf(id)!==i)""")
        assert not dupe,dupe

    def show(tab):
        loc('.tabs [data-manual="'+str(tab)+'"]').click()
        expect(loc('.tabs .on')).to_have_attribute('data-manual',str(tab))

    press('ArrowDown')
    expect(loc('#menuLevels')).to_be_focused()
    press('ArrowDown')
    expect(loc('#menuAtlas')).to_be_focused()
    press('Enter')
    expect(loc('.atlasFocus .live')).to_be_visible()
    unique()
    press('ArrowDown')
    expect(loc('[data-atlas="swift"]')).to_have_attribute('aria-pressed','true')
    loc('[data-atlas=devourer]').click()
    expect(loc('[data-specimen=devourer].live')).to_be_visible()
    canvas=loc('.atlasFocus canvas')
    box=canvas.bounding_box()
    angle=read('probe.hud.dialogs.specimen.angle')
    x,y=box['x']+box['width']*.25,box['y']+box['height']*.55
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+box['width']*.35,y,steps=8)
    page.mouse.up()
    assert abs(angle-read('probe.hud.dialogs.specimen.angle'))>.5
    assert read('probe.hud.dialogs.specimen.drag===null')
    for tab in [1,2,4,0]:
        show(tab)
        unique()
        for _ in range(3):
            press('Tab')
            assert read("!!document.activeElement.closest('#modal')")
    press('Escape')
    expect(loc('#menuAtlas')).to_be_focused()
    press('Enter')
    expect(loc('[data-specimen=devourer].live')).to_be_visible()
    press('Escape')
    loc('#titleSettings').click()
    slider=loc('[data-setting=sfx]')
    slider.focus()
    press('Home')
    expect(slider).to_have_value('0')
    expect(loc('[data-setting=sfx]+output')).to_have_text('0%')
    assert read('probe.prefs.sfx')==0
    loc('#dismissModal').click()
    loc('#menuLevels').click()
    for w,h in [(320,568),(390,844),(844,390),(1280,720),(1920,1080)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_function('w=>probe.world.width===w',arg=w)
        contained('#levelsBack,#gmToggle,.levelCard')
        assert read("[...document.querySelectorAll('.levelCard img')].every(i=>i.naturalWidth>0)")
    print('PASS keyboard, 3D drag and selection, settings, modal focus, level cards',flush=True)
    press('Escape')
    read("""()=>{
      const a=probe,g=new a.game.constructor(2137,'dunes')
      a.replace(g)
      g.build(682,'gun')
      a.select(682)
      a.hud.update(true)
    }""")
    expect(loc('#inspect #upgrade')).to_be_visible()
    press('h')
    expect(loc('#modal #dismissModal')).to_be_visible()
    unique()
    clock=read('probe.game.nextIn')
    show(3)
    for w,h in [(1440,900),(320,568),(390,844),(844,390),(1024,768),(1280,720)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_function('w=>probe.world.width===w',arg=w)
        for tab in [0,1,2,3,4]:
            show(tab)
            contained('#modal>article,#modal .tabs button,#dismissModal')
            overflowing=read("""()=>[...document.querySelectorAll('#modal>article,.guide,.tabs,.dossier')]
              .filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.scrollWidth,el.clientWidth])""")
            assert not overflowing,((w,h,tab),overflowing)
    assert read('probe.game.nextIn')==clock
    loc('#dismissModal').click()
    expect(loc('#inspect #upgrade')).to_be_visible()
    assert read('probe.selected')==682
    loc('#settings').click()
    unique()
    press('Escape')
    loc('#inspect #dismiss').click()
    expect(loc('#inspect')).to_be_hidden()
    assert not errors,errors
    print('PASS overlay stacking, pause, return to selected machine and 30 responsive manual layouts')
    page.close()


def check_fallback(browser):
    page=browser.new_page(viewport={'width':1280,'height':720},offline=True,reduced_motion='reduce')
    page.set_default_timeout(20000)
    page.goto((ROOT/'index.html').as_uri())
    expect(page.locator('#menuAtlas')).to_be_visible()
    no_new_context="""(()=>{
      const native=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl')?null:native.call(this,type,...args)
      }
    })()"""
    # Existing battle contexts still work. Deny just the additional turntable.
    page.evaluate(no_new_context)
    page.locator('#menuAtlas').click()
    page.locator('[data-atlas=devourer]').click()
    page.wait_for_function("document.querySelector('.atlasFocus [data-specimen=devourer] img')?.naturalWidth>0")
    expect(page.locator('.atlasFocus canvas')).to_have_count(0)
    expect(page.locator('.atlasFocus .specimen>span')).to_be_hidden()
    # No WebGL at startup. The shell must remain readable and offer a retry.
    page.add_init_script(no_new_context)
    page.reload()
    expect(page.locator('#boot.failed #reload')).to_be_visible()
    expect(page.locator('#reload')).to_be_enabled()
    expect(page.locator('#bootStatus')).to_contain_text('WebGL 2')
    page.close()
    print('PASS offline static atlas fallback and actionable WebGL startup error')


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader'])
        run(browser)
        check_fallback(browser)
        browser.close()
