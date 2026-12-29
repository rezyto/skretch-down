#!/usr/bin/env python3
"""Atualização por OTA da v0.3.2 para a v0.4 com um desenho já feito (fixture tests/fixtures/v032-localstorage.json,
gravado pela própria v0.3.2): migra para «A minha casa», abre logo o editor com o desenho, sem ecrã vazio nem tutorial,
o topo mostra o nome e o estado real; editar na v0.4 atualiza o espelho que a 0.3.2 lê; um recuo para a 0.3.2
(construída a partir da etiqueta v0.3.2) vê o desenho mais recente, e o que se fizer lá volta para a v0.4.
Voltar: galeria aberta a partir do desenho → regressa ao desenho.
Corre: python3 tests/ui/ota-migration.py"""
import asyncio, json, os, subprocess, sys, tempfile
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP = 'file://' + os.path.join(ROOT, 'src', 'index.html')
FIX = json.load(open(os.path.join(ROOT, 'tests', 'fixtures', 'v032-localstorage.json'), encoding='utf-8'))
CHROME = '/usr/bin/google-chrome'
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1; print('PASS', name)
    else: bad += 1; print('FAIL', name, extra)

SEED = """(() => { try { if (location.search.indexOf('seed') >= 0) { const o = %s; for (const k in o) localStorage.setItem(k, o[k]); } } catch (e) {} })();""" % json.dumps(FIX)

def old_app():
    d = tempfile.mkdtemp(prefix='skretch-v032-')
    try:
        tar = subprocess.run(['git', '-C', ROOT, 'archive', 'v0.3.2', 'src'], capture_output=True, check=True).stdout
        subprocess.run(['tar', '-x', '-C', d], input=tar, check=True)
        return 'file://' + os.path.join(d, 'src', 'index.html')
    except Exception as e:
        print('(sem a etiqueta v0.3.2: recuo não testado)', e); return None

async def ready(pg):
    await pg.wait_for_function('window.SkretchProjects && SkretchProjects.ready', timeout=8000)
    await pg.wait_for_timeout(400)

async def main():
    old = old_app()
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.add_init_script(SEED)
        await pg.goto(APP + '?seed'); await ready(pg)
        await pg.evaluate("history.replaceState(null, '', location.pathname)")
        fx = json.loads(FIX['skretch.model.v3'])
        # v0.5: ao abrir, as paredes são reconhecidas (as faces podem ser agrupadas de outra maneira): compara-se o que a pessoa vê
        def look(m):
            V = m['v']; used = {i for f in m['f'] for L in [f['o']] + (f.get('h') or []) for i in L}
            bb = [[round(fn(V[i][k] for i in used), 4) for k in range(3)] for fn in (min, max)]
            return {'caixa': bb, 'objetos': len(m.get('inst') or []), 'cores': sorted({f.get('c') or '' for f in m['f']}), 'materiais': sorted({f.get('mat') or '' for f in m['f']})}
        r = await pg.evaluate("""async () => { const L = await SkretchProjects.list(); const H = document.documentElement;
            return {n: L.length, name: L[0] && L[0].name, faces: SkretchApp.model.f.length, model: JSON.parse(JSON.stringify(SkretchApp.model)), gal: SkretchProjects.galleryOpen,
              empty: H.classList.contains('isEmpty'), touring: H.classList.contains('touring'), tour: document.getElementById('tour').classList.contains('show'),
              pname: document.getElementById('projName').textContent, ss: document.getElementById('saveState').textContent, sscls: document.getElementById('saveState').className,
              ls: localStorage.getItem('skretch.model.v3'), set: localStorage.getItem('skretch.settings'), tourKey: localStorage.getItem('skretch.tour')}; }""")
        t('migra para um projeto «A minha casa»', r['n'] == 1 and r['name'] == 'A minha casa', r)
        t('abre logo o editor com o desenho', not r['gal'] and look(r['model']) == look(fx), (r['gal'], look(r['model']), look(fx)))
        r.pop('model')
        t('sem ecrã vazio nem tutorial por cima do desenho', not r['empty'] and not r['touring'] and not r['tour'], r)
        t('topo: nome do projeto e «Guardado»', r['pname'] == 'A minha casa' and r['ss'].startswith('Guardado') and 'err' not in r['sscls'], (r['pname'], r['ss']))
        t('chave antiga intacta (byte a byte) e definições mantidas', r['ls'] == FIX['skretch.model.v3'] and r['set'] == FIX['skretch.settings'])
        # esperar um pouco mais: nada aparece sozinho
        await pg.wait_for_timeout(1500)
        t('o tutorial continua fechado depois de arrancar', not await pg.evaluate("document.getElementById('tour').classList.contains('show')"))

        # editar na v0.4: o espelho lido pela 0.3.x acompanha
        await pg.evaluate("""() => { const A = SkretchApp, b = A.snapJ(); A.model.f[0].c = '#7a9a5c'; A.commit(b); A.rebuild(); }""")
        st0 = await pg.evaluate("document.getElementById('saveState').textContent")
        await pg.wait_for_timeout(1400)
        r = await pg.evaluate("""async () => ({j: SkretchApp.snapJ(), ls: localStorage.getItem('skretch.model.v3'), ss: document.getElementById('saveState').textContent,
            head: await SkretchProjects._.store().head(SkretchProjects.current().id)})""")
        t('estado «A guardar…» → «Guardado»', st0 == 'A guardar…' and r['ss'].startswith('Guardado'), (st0, r['ss']))
        t('espelho skretch.model.v3 = desenho mais recente = IndexedDB', r['ls'] == r['j'] == r['head'])
        latest = r['j']

        # Voltar: galeria a partir do desenho → regressa ao desenho
        await pg.tap('#projPill'); await pg.wait_for_timeout(500)
        t('tocar no nome abre a galeria', await pg.evaluate("SkretchProjects.galleryOpen"))
        await pg.go_back(); await pg.wait_for_timeout(500)
        t('Voltar na galeria aberta do desenho regressa ao desenho', not await pg.evaluate("SkretchProjects.galleryOpen"))
        await pg.tap('#menu'); await pg.wait_for_timeout(300)
        await pg.go_back(); await pg.wait_for_timeout(300)
        t('Voltar fecha o menu do projeto', not await pg.evaluate("document.getElementById('menuSheet').classList.contains('show')"))

        if old:
            # recuo do OTA: a 0.3.2 lê o espelho
            await pg.goto(old); await pg.wait_for_timeout(1500)
            j = await pg.evaluate("JSON.stringify(window.__casa.model)")
            t('recuo para a 0.3.2: vê o desenho mais recente', json.loads(j)['f'][0].get('c') == '#7a9a5c' and len(json.loads(j)['f']) == len(json.loads(latest)['f']))
            await pg.evaluate("""() => { const C = window.__casa; C.model.f[1].c = '#b5653b'; if (window.SkretchApp && SkretchApp.save) SkretchApp.save(); else localStorage.setItem('skretch.model.v3', JSON.stringify(C.model)); }""")
            await pg.wait_for_timeout(300)
            # e volta a atualizar para a v0.4
            await pg.goto(APP); await ready(pg)
            r = await pg.evaluate("""async () => { const st = SkretchProjects._.store(), id = SkretchProjects.current().id;
                return {c1: SkretchApp.model.f[1].c, c0: SkretchApp.model.f[0].c, vs: (await st.versions(id)).map(v => v.name), n: (await SkretchProjects.list()).length}; }""")
            t('de volta à v0.4: fica o que se fez na 0.3.2', r['c1'] == '#b5653b' and r['c0'] == '#7a9a5c', r)
            t('o estado anterior fica numa versão de segurança', 'Antes de recuperar' in r['vs'] and r['n'] == 1, r)
        t('sem erros na página', not errors, errors)
        await br.close()
    print(f'\n{ok}/{ok + bad} passaram')
    sys.exit(1 if bad else 0)

asyncio.run(main())
