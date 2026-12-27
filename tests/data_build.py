"""Edit a throwaway CSV set, build both artifacts, then exercise them offline."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import shutil
import subprocess
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
if os.name == 'nt':
    os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))


def change(root, table, before, after):
    path = root / 'data' / (table + '.csv')
    text = path.read_text(encoding='utf-8-sig')
    assert text.count(before) == 1, (table, before)
    path.write_text(text.replace(before, after), encoding='utf-8-sig')


def build(root, *args, valid=True):
    result = subprocess.run(['node', 'tools/build.mjs', *args], cwd=root, capture_output=True, encoding='utf8')
    if valid:
        assert not result.returncode, result.stderr
    else:
        assert result.returncode and 'controls.csv' in result.stderr, result.stderr


def run(root):
    # Keep the real tables, index.html, server and player saves untouched.
    for folder in ('src', 'tools', 'data'):
        shutil.copytree(ROOT / folder, root / folder)
    license_file = Path('node_modules/three/LICENSE')
    (root / license_file).parent.mkdir(parents=True)
    shutil.copyfile(ROOT / license_file, root / license_file)
    change(root, 'units', '机枪塔,4,60,', '机枪塔,4,74,')
    change(root, 'rules', 'firstPrep,90,', 'firstPrep,107,')
    change(root, 'controls', 'pipeLayer,P,', 'pipeLayer,I,')
    # Dense packs used to lose a worm when its slot overlapped the queen.
    change(root, 'waves', '\n1,12,11,0,0,0,0,0,1,1\n', '\n1,5,11,0,0,0,1,3,1,1\n')
    change(root, 'stages', '灰烬盆地,ASH BASIN', '测试盆地,ASH BASIN')
    change(root, 'tutorial', '北侧雾区侦测到虫群', '东区收到测试信号')
    build(root)
    build(root, '--playtest')
    original = (root / 'index.html').read_bytes()
    change(root, 'controls', 'pipeLayer,I,', 'pipeLayer,V,')
    build(root, valid=False)
    assert (root / 'index.html').read_bytes() == original

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1440, 'height': 900}, offline=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto((root / 'index.html').as_uri())
        page.click('#menuLevels')
        expect(page.locator('#menuCampaign')).to_contain_text('测试盆地')
        assert page.evaluate('typeof window.probe') == 'undefined'
        page.click('#menuAcademy')
        page.click('#startCampaign')
        if page.locator('#skipEntry').is_visible():
            page.keyboard.press('Escape')
        expect(page.locator('#missionText')).to_contain_text('东区收到测试信号')
        expect(page.locator('#card-gun .cost')).to_have_text('74')
        expect(page.locator('#pipeLayer')).to_have_attribute('data-key', 'I')

        page.goto((root / '.checks/playtest.html').as_uri())
        page.wait_for_function('!!window.probe')
        assert page.evaluate("""() => {
          const g = new probe.game.constructor(2137, 'dunes')
          probe.replace(g)
          const before = g.stock.metal
          g.build(682, 'gun')
          return [g.nextIn, before - g.stock.metal]
        }""") == [107, 74]
        mix = page.evaluate('probe.game.plan.mix')
        assert mix == {'queen': 1, 'worm': 3, 'crawler': 1}, mix
        page.keyboard.press('p')
        assert not page.evaluate('probe.underground')
        page.keyboard.press('i')
        page.wait_for_function('probe.underground')
        page.keyboard.press('i')
        page.wait_for_function('!probe.underground')
        assert not errors, errors
        browser.close()
    print('PASS offline CSV build, last valid artifact, price, timer, dense wave, stage, guide and keyboard remap')


if __name__ == '__main__':
    checks = ROOT / '.checks'
    checks.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=checks, prefix='csv-check-') as sample:
        run(Path(sample))
