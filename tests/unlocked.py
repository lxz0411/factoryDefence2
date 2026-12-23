"""Campaign-only tests start on a profile with credit for both lessons.
The full progression and migration path is exercised from an empty profile by academy.py.
"""
def cleared_profile(page):
    page.add_init_script("""{
        const key='ashen-orbit:progress-v1'
        if (!localStorage.getItem(key)) localStorage.setItem(key,JSON.stringify({cleared:2,contacts:{}}))
    }""")
