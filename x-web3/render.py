# Usage : python3 render.py page.html sortie.png  (page 1080x1350, logo.png dans le même dossier)
import sys, pathlib
from playwright.sync_api import sync_playwright
src = pathlib.Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width':1080,'height':1350})
    pg.goto(src.as_uri()); pg.wait_for_timeout(500)
    pg.screenshot(path=sys.argv[2]); b.close()
