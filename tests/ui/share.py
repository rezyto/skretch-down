#!/usr/bin/env python3
"""Partilhar do Android com plugins simulados: APK com Share (0.5.1+) e APK antigo sem Share."""
import asyncio, os, sys
from playwright.async_api import async_playwright
APP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'index.html')
MOCK = '''has=>{window.__calls=[];const P={Filesystem:{stat:async()=>{throw 1},writeFile:async o=>{__calls.push(['write',o.directory,o.path,o.data.length]);return {uri:'file:///x/'+o.path}}},Share:{share:async o=>{__calls.push(['share',o.files])}}};
window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'android',isPluginAvailable:n=>n in P&&(n!=='Share'||has),registerPlugin:n=>P[n],Plugins:P}}'''
async def main():
    bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for has in (True, False):
            pg = await b.new_page(viewport={'width': 412, 'height': 915}); er = []; pg.on('pageerror', lambda e: er.append(str(e)))
            await pg.goto('file://' + os.path.abspath(APP)); await pg.wait_for_timeout(1200)
            await pg.evaluate("SkretchProjects.newFromTemplate('estudio')"); await pg.wait_for_timeout(1200)
            await pg.evaluate(MOCK, has); await pg.evaluate("SkretchProjects.exportAs('skretch')"); await pg.wait_for_timeout(500)
            n = await pg.locator('.pj-btn', has_text='Partilhar').count()
            if has:
                if len(sys.argv) > 1: await pg.screenshot(path=sys.argv[1])
                await pg.locator('.pj-btn', has_text='Partilhar').click(); await pg.wait_for_timeout(500)
                c = await pg.evaluate('__calls'); ok = n == 1 and c[1][1] == 'CACHE' and c[1][3] == c[0][3] and c[2][0] == 'share' and c[2][1][0].endswith('.skretch')
            else: ok = n == 0
            ok = ok and not er; bad += not ok; print('PASS' if ok else 'FALHA', 'com Share' if has else 'sem Share', er)
        await b.close()
    sys.exit(bad > 0)
asyncio.run(main())
