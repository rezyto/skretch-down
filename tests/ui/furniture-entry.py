#!/usr/bin/env python3
"""Entrada da mobília (regressão v0.4.1): depois da atualização 0.3.2 → 0.4 o botão «Mobília» tem de estar à vista,
tocável (nada por cima, elementFromPoint no centro), com o nome visível mesmo com «nomes das ferramentas» desligados,
com o sofá centrado no botão (na coluna Minimal ficava encostado à borda), e abrir o catálogo com dedo e com caneta —
em Normal e Minimal, ao alto, deitado e tablet, com margem de gestos do Android, e depois de passar pela galeria.
Também: tecla O, pesquisa «mobilia», barra Colocar (Rodar/Medidas) sem a dica por cima, nome truncado escondido.
Corre: python3 tests/ui/furniture-entry.py [pasta/capturas]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP = 'file://' + os.path.join(ROOT, 'src', 'index.html')
FIX = json.load(open(os.path.join(ROOT, 'tests', 'fixtures', 'v032-localstorage.json'), encoding='utf-8'))
SH = sys.argv[1] if len(sys.argv) > 1 else '/tmp/furniture-entry'
CHROME = '/usr/bin/google-chrome'
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1; print('PASS', name)
    else: bad += 1; print('FAIL', name, extra)

PROBE = """() => { const b = document.querySelector('#tools button[data-tool="library"]'); if (!b) return {exists: false};
  const r = b.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, el = document.elementFromPoint(cx, cy);
  const sv = b.querySelector('svg').getBoundingClientRect(), sp = b.querySelector('span'), spr = sp.getBoundingClientRect();
  return {exists: true, r: [r.left, r.top, r.width, r.height].map(Math.round), lay: document.documentElement.dataset.lay,
    inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
    hit: !!el && (el === b || b.contains(el)), hitEl: el ? (el.id || String(el.className && el.className.baseVal != null ? el.className.baseVal : el.className) || el.tagName) : null,
    label: getComputedStyle(sp).display !== 'none' && spr.width > 0 ? sp.textContent : '',
    iconOff: Math.round(Math.abs(sv.left + sv.width / 2 - cx)), x: cx, y: cy}; }"""

async def page(br, vp, dpr, settings, safe=0):
    ctx = await br.new_context(viewport=vp, device_scale_factor=dpr, is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    ls = dict(FIX); ls['skretch.settings'] = json.dumps(settings); ls['skretch.penSeen'] = '1'
    await pg.add_init_script("(()=>{if(!sessionStorage.getItem('fe')){sessionStorage.setItem('fe','1');const o=%s;for(const k in o)localStorage.setItem(k,o[k]);}})();" % json.dumps(ls))
    if safe:
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=':root{--safe-b:%dpx!important;--safe-t:28px!important}';document.head.append(s)});" % safe)
    await pg.goto(APP)
    await pg.wait_for_function('window.SkretchProjects && SkretchProjects.ready', timeout=10000)
    await pg.wait_for_timeout(500)
    return ctx, pg, errs

async def tap(ctx, pg, x, y, pen):
    if not pen: await pg.touchscreen.tap(x, y); return
    cdp = await ctx.new_cdp_session(pg)
    for ty in ('mousePressed', 'mouseReleased'):
        await cdp.send('Input.dispatchMouseEvent', {'type': ty, 'x': x, 'y': y, 'button': 'left', 'clickCount': 1, 'pointerType': 'pen'})

async def lib_open(pg): return await pg.evaluate("document.getElementById('libSheet').classList.contains('show')")

async def main():
    os.makedirs(SH, exist_ok=True)
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        base = {'theme': 'light', 'ui': 'normal', 'wallThickness': 0.2, 'wallHeight': 2.7}
        cases = []
        for vp, dpr in [({'width': 412, 'height': 915}, 3.5), ({'width': 384, 'height': 854}, 3.5), ({'width': 412, 'height': 870}, 3.5),
                        ({'width': 915, 'height': 412}, 3.5), ({'width': 1280, 'height': 800}, 2)]:
            for ui in ('normal', 'minimal'):
                for extra, safe, pen in (({}, 0, False), ({'toolLabels': False, 'density': 'compact', 'theme': 'dark'}, 48, True), ({'density': 'large'}, 24, False)):
                    cases.append((vp, dpr, dict(base, ui=ui, **extra), safe, pen))
        for vp, dpr, s, safe, pen in cases:
            nm = f"{vp['width']}x{vp['height']}-{s['ui']}-{'nolab' if s.get('toolLabels') is False else 'lab'}-{s.get('density', 'normal')}-sb{safe}-{'pen' if pen else 'dedo'}"
            ctx, pg, errs = await page(br, vp, dpr, s, safe)
            r = await pg.evaluate(PROBE)
            await pg.screenshot(path=os.path.join(SH, nm + '.png'))
            t(f'{nm}: Mobília à vista e tocável', r.get('exists') and r['inView'] and r['hit'], r)
            # nome sempre visível no telemóvel (doca e coluna) e no tablet; deitado também (coluna)
            t(f'{nm}: nome «Mobília» visível', r.get('label') == 'Mobília', r.get('label'))
            t(f'{nm}: sofá centrado no botão', r.get('iconOff', 99) <= 2, r.get('iconOff'))
            if r.get('exists'):
                await tap(ctx, pg, r['x'], r['y'], pen); await pg.wait_for_timeout(700)
                t(f'{nm}: tocar abre o catálogo', await lib_open(pg))
            t(f'{nm}: sem erros', not errs, errs[:2])
            await ctx.close()

        # galeria → editor, tecla O, pesquisa, barra Colocar
        for ui in ('normal', 'minimal'):
            ctx, pg, errs = await page(br, {'width': 384, 'height': 780}, 3.5, dict(base, ui=ui), 24)
            await pg.tap('#projPill'); await pg.wait_for_timeout(500)
            await pg.evaluate("(async()=>{const L=await SkretchProjects.list(); await SkretchProjects.open(L[0].id);})()"); await pg.wait_for_timeout(900)
            r = await pg.evaluate(PROBE)
            t(f'{ui}: depois da galeria a Mobília continua tocável', r['inView'] and r['hit'], r)
            await pg.touchscreen.tap(r['x'], r['y']); await pg.wait_for_timeout(700)
            t(f'{ui}: e abre o catálogo', await lib_open(pg))
            await pg.tap('#libGrid [data-item="sofa-3"]'); await pg.wait_for_timeout(500)
            await pg.tap('#libPlace'); await pg.wait_for_timeout(600)
            pb = await pg.evaluate("""() => { const b = document.getElementById('placeBar'), r = b.getBoundingClientRect(), h = document.getElementById('hint'), hr = h.getBoundingClientRect();
              const hv = getComputedStyle(h).display !== 'none' && +getComputedStyle(h).opacity > 0 && hr.height > 0;
              const nm = document.getElementById('placeName'), nr = nm.getBoundingClientRect();
              return {shown: getComputedStyle(b).display === 'flex', txt: b.innerText, overlap: hv && hr.bottom > r.top + 1 && hr.top < r.bottom - 1,
                nameW: getComputedStyle(nm).display === 'none' ? -1 : Math.round(nr.width), tool: SkretchApp.tool}; }""")
            await pg.screenshot(path=os.path.join(SH, f'colocar-{ui}.png'))
            t(f'{ui}: barra Colocar com Rodar e Medidas/Personalizar', pb['shown'] and 'Rodar' in pb['txt'] and ('Medidas' in pb['txt'] or 'Personalizar' in pb['txt']) and pb['tool'] == 'place', pb)
            t(f'{ui}: a dica não tapa a barra Colocar', not pb['overlap'], pb)
            t(f'{ui}: nome do objeto não fica cortado numa letra', pb['nameW'] == -1 or pb['nameW'] >= 40, pb['nameW'])
            await pg.evaluate("SkretchApp.setTool('select')"); await pg.wait_for_timeout(200)
            await pg.keyboard.press('o'); await pg.wait_for_timeout(600)
            t(f'{ui}: tecla O abre o catálogo (atalho da 0.3.2)', await lib_open(pg))
            await pg.evaluate("document.querySelectorAll('.sheet.show').forEach(e=>e.classList.remove('show'))")
            await pg.evaluate("SkretchShell.search()"); await pg.wait_for_timeout(300)
            await pg.keyboard.type('mobilia'); await pg.wait_for_timeout(400)
            found = await pg.evaluate("document.body.innerText.includes('Mobília')")
            t(f'{ui}: pesquisa «mobilia» encontra a Mobília', found)
            t(f'{ui}: sem erros', not errs, errs[:2])
            await ctx.close()
        await br.close()
    print(f'\n{ok} PASS, {bad} FAIL'); sys.exit(1 if bad else 0)

asyncio.run(main())
