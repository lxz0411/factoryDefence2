"""Campaign-only tests start on a profile with credit for both lessons.
The full progression and migration path is exercised from an empty profile by academy.py.
"""
from pathlib import Path
import json,subprocess

def start_sortie(page):
    page.locator('#startCampaign').click()
    if page.locator('#skipEntry').is_visible():
        page.keyboard.press('Escape')
    page.locator('#sortie').wait_for(state='detached')

def cleared_profile(page,fixed=False):
    if fixed:
        # The original coordinate-based pipe and picking cases use a saved
        # basin. Fresh randomized starts are covered by sortie.py.
        script="""import {Game} from './src/game/sim.js'
        const game=new Game(712,'campaign',null,{classic:true})
        console.log(JSON.stringify(game.save()))"""
        saved=subprocess.check_output(['node','--input-type=module','-e',script],cwd=Path(__file__).resolve().parents[1],encoding='utf8')
        page.add_init_script("""{
            const key='ashen-orbit:campaign-v5'
            if(!localStorage.getItem(key))localStorage.setItem(key,%s)
        }"""%json.dumps(saved))
    page.add_init_script("""{
        const key='ashen-orbit:progress-v1'
        if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({cleared:2,contacts:{}}))
    }""")
