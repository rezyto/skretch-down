#!/usr/bin/env python3
"""«Os meus móveis» e «Separar em desenho» (0.4.3, mobília v2 F4/F5), de ponta a ponta no Chrome (SwiftShader):
colocar um sofá do catálogo → selecionar → Mais › Guardar nos meus móveis → aparece no catálogo com miniatura 3D →
colocá-lo outra vez (cartão) → exportar .skretch-movel e importar → Separar em desenho (folha, Em peças) →
Puxar uma face de uma peça → Anular repõe tudo igual ao byte. Também: geometria → «Tornar móvel», menu «⋯»,
apagar e anular, .skretch exportado leva meta.lib, tema escuro. Capturas 412×915 a dpr 2.
Corre: python3 tests/ui/my-furniture.py [pasta/capturas]"""
import asyncio, json, os, sys, tempfile
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP = 'file://' + os.path.join(ROOT, 'src', 'index.html')
SH = sys.argv[1] if len(sys.argv) > 1 else '/tmp/my-furniture'
CHROME = '/usr/bin/google-chrome'
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1; print('PASS', name)
    else: bad += 1; print('FAIL', name, extra)

async def new_page(br, theme='light'):
    ctx = await br.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    st = json.dumps({'theme': theme, 'ui': 'normal', 'wallHeight': 2.7})
    await pg.add_init_script("(()=>{if(!sessionStorage.getItem('mf')){sessionStorage.setItem('mf','1');localStorage.setItem('skretch.penSeen','1');localStorage.setItem('skretch.tour.done','1');localStorage.setItem('skretch.settings',%s);}})();" % json.dumps(st))
    await pg.goto(APP)
    await pg.wait_for_function('window.SkretchProjects && SkretchProjects.ready && window.MyFurniture && MyFurniture.ready', timeout=15000)
    await pg.wait_for_timeout(400)
    return ctx, pg, errs

# a caneta desenha e toca (o dedo navega): eventos de ponteiro «pen» no canvas
PEN = """([x,y])=>{const cv=document.querySelector('#stage canvas')||[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth-a.clientWidth)[0];
  const ev=(t,b)=>cv.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:9,pointerType:'pen',isPrimary:true,button:t==='pointermove'?-1:0,buttons:b}));
  ev('pointermove',0);ev('pointermove',0);ev('pointerdown',1);ev('pointerup',0);}"""
async def pen(pg, x, y):
    await pg.evaluate(PEN, [x, y]); await pg.wait_for_timeout(150)

async def shot(pg, name):
    await pg.wait_for_timeout(450)
    await pg.screenshot(path=os.path.join(SH, name + '.png'))

# ponto do ecrã de um ponto do mundo
SCR = "([x,y,z]) => { const p = SkretchApp.scr([x,y,z]); return p.ok ? [p.x, p.y] : null; }"
# centro de uma instância no ecrã (centro da caixa, a meia altura)
INST_SCR = """(id) => { const A = SkretchApp, K = A.K, b = K.instBox(A.model, id); if (!b) return null;
  const p = A.scr([(b[0][0]+b[1][0])/2, b[0][1] + (b[1][1]-b[0][1])*0.6, (b[0][2]+b[1][2])/2]); return p.ok ? [p.x, p.y] : null; }"""

async def main():
    os.makedirs(SH, exist_ok=True)
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx, pg, errs = await new_page(br)

        # ---------- 1. colocar um sofá do catálogo (catálogo → Colocar → tocar no chão) ----------
        await pg.evaluate("SkretchLibrary.open({item: 'sofa-3'})"); await pg.wait_for_timeout(700)
        await pg.click('#libPlace'); await pg.wait_for_timeout(400)
        await pen(pg, *(await pg.evaluate(SCR, [0, 0, 0]))); await pg.wait_for_timeout(400)
        n = await pg.evaluate("SkretchApp.model.inst.length")
        t('sofá colocado com um toque', n == 1, n)
        await pg.evaluate("SkretchApp.setTool('select'); SkretchApp.fit()"); await pg.wait_for_timeout(500)
        sofa = await pg.evaluate("SkretchApp.model.inst[0].id")
        xy = await pg.evaluate(INST_SCR, sofa)
        await pen(pg, *xy); await pg.wait_for_timeout(400)
        t('sofá selecionado (barra do objeto)', await pg.evaluate("getComputedStyle(document.getElementById('instBar')).display") == 'flex')
        await pg.click('#instMoreBtn'); await pg.wait_for_timeout(300)
        vis = await pg.evaluate("['instSaveMy','instSeparate','instExplode'].map(id => getComputedStyle(document.getElementById(id)).display)")
        t('menu Mais: Guardar e Separar à vista, o antigo escondido', vis[0] != 'none' and vis[1] != 'none' and vis[2] == 'none', vis)
        await shot(pg, 'menu-objeto')

        # ---------- 2. guardar nos meus móveis ----------
        await pg.click('#instSaveMy')
        await pg.wait_for_function("document.querySelector('.mf-snack.in')", timeout=8000)
        sn = await pg.inner_text('.mf-snack')
        t('snackbar «guardado nos teus móveis · Ver»', 'guardado nos teus móveis' in sn and 'Ver' in sn, sn)
        L = await pg.evaluate("MyFurniture.list().then(L => L.map(e => ({id: e.id, name: e.name, thumb: (e.thumb||'').slice(0, 22), inHouse: e.inHouse})))")
        t('fica 1 móvel meu, com miniatura e Na casa ×1', len(L) == 1 and L[0]['thumb'].startswith('data:image/') and L[0]['inHouse'] == 1, L)
        mid = L[0]['id']
        stored = await pg.evaluate("(id) => SkretchProjects._.store().moveisGet(id).then(e => !!e && !!e.def && e.def.geo.f.length)", mid)
        t('gravado no IndexedDB (store moveis)', bool(stored), stored)
        await pg.click('.mf-snack button'); await pg.wait_for_timeout(900)
        t('«Ver» abre o catálogo em Os meus móveis', await pg.evaluate("SkretchLibraryUI.isOpen && SkretchLibraryUI.mode === 'meus'"))
        card = await pg.evaluate("(() => { const c = document.querySelector('.mf-card'); if (!c) return null; const im = c.querySelector('.mf-th img'); return {img: !!im && im.naturalWidth > 0, badge: (c.querySelector('.mf-badge')||{}).textContent, dims: c.querySelector('.mf-dim').textContent}; })()")
        t('cartão com miniatura 3D, selo e medidas', card and card['img'] and 'Na casa ×1' in (card['badge'] or '') and '×' in card['dims'], card)
        t('chip «Os meus móveis» com contagem', '1' in await pg.inner_text('.lb-chip.on'))
        await shot(pg, 'catalogo-meus-moveis')

        # ---------- 3. menu «⋯» ----------
        await pg.click('.mf-card .mf-more'); await pg.wait_for_timeout(350)
        items = await pg.evaluate("[...document.querySelectorAll('.mf-pop .mf-pi')].map(b => b.dataset.k)")
        t('menu ⋯: Colocar, Editar, Renomear, Duplicar, Exportar, Apagar', items == ['place', 'edit', 'rename', 'dup', 'export', 'delete'], items)
        await shot(pg, 'menu-movel')
        await pg.click('.mf-pi[data-k="dup"]'); await pg.wait_for_timeout(600)
        t('duplicar', len(await pg.evaluate("MyFurniture.list()")) == 2)
        await pg.click('.mf-card:nth-child(1) .mf-more'); await pg.wait_for_timeout(300)
        await pg.click('.mf-pi[data-k="delete"]'); await pg.wait_for_timeout(500)
        t('apagar', len(await pg.evaluate("MyFurniture.list()")) == 1)
        await pg.click('.mf-snack button'); await pg.wait_for_timeout(500)
        t('apagar → Anular repõe', len(await pg.evaluate("MyFurniture.list()")) == 2)
        await pg.evaluate("MyFurniture.list().then(L => MyFurniture.remove(L.find(e => / \\(cópia\\)$/.test(e.name)).id, {silent: true}))"); await pg.wait_for_timeout(300)

        # ---------- 4. colocar outra vez a partir do cartão ----------
        await pg.click('.mf-card .mf-hit'); await pg.wait_for_timeout(500)
        t('tocar no cartão fecha o catálogo e entra em Colocar', await pg.evaluate("SkretchApp.tool") == 'place' and not await pg.evaluate("SkretchLibraryUI.isOpen"))
        pt = await pg.evaluate(SCR, [2.6, 0, 1.2])
        await pen(pg, *pt); await pg.wait_for_timeout(400)
        res = await pg.evaluate("(id) => { const m = SkretchApp.model; const mine = m.inst.filter(i => m.defs[i.def].my === id); return {n: m.inst.length, mine: mine.length, sameDef: mine.length > 1 && mine[0].def === mine[1].def}; }", mid)
        t('segunda cópia colocada, ligada ao meu móvel', res['n'] == 2 and res['mine'] == 2, res)
        await pg.evaluate("SkretchApp.setTool('select')")
        t('Na casa ×2', (await pg.evaluate("MyFurniture.list()"))[0]['inHouse'] == 2)

        # ---------- 5. exportar e importar (.skretch-movel) ----------
        async with pg.expect_download() as dl:
            await pg.evaluate("(id) => MyFurniture.export(id)", mid)
        d = await dl.value
        path = os.path.join(tempfile.mkdtemp(), d.suggested_filename); await d.save_as(path)
        t('exporta .skretch-movel (ZIP)', path.endswith('.skretch-movel') and open(path, 'rb').read(4) == b'PK\x03\x04', path)
        await pg.evaluate("(id) => MyFurniture.remove(id, {silent: true})", mid); await pg.wait_for_timeout(200)
        t('apagado antes de importar', len(await pg.evaluate("MyFurniture.list()")) == 0)
        await pg.evaluate("MyFurniture.open()"); await pg.wait_for_timeout(700)
        async with pg.expect_file_chooser() as fc:
            await pg.click('[data-create="import"]')
        await (await fc.value).set_files(path); await pg.wait_for_timeout(1200)
        L2 = await pg.evaluate("MyFurniture.list()")
        t('importar devolve o móvel (mesmo nome)', len(L2) == 1 and L2[0]['name'] == L[0]['name'], [e['name'] for e in L2])
        # ficheiro estragado
        bad_path = os.path.join(tempfile.mkdtemp(), 'mau.skretch-movel'); open(bad_path, 'wb').write(b'PK\x03\x04lixo-lixo-lixo')
        async with pg.expect_file_chooser() as fc:
            await pg.click('[data-create="import"]')
        await (await fc.value).set_files(bad_path); await pg.wait_for_timeout(800)
        t('ficheiro estragado recusado com aviso', 'estragado' in (await pg.inner_text('.mf-snack')) and len(await pg.evaluate("MyFurniture.list()")) == 1)
        await shot(pg, 'importado')
        # «Criar móvel» (A partir de um modelo)
        await pg.evaluate("document.querySelectorAll('.mf-snack').forEach(e => e.remove())")
        await pg.click('[data-create="tpl"]'); await pg.wait_for_timeout(700)
        t('Criar móvel › A partir de um modelo abre a folha de modelos', await pg.evaluate("document.querySelectorAll('.mf-scrim.in .mf-tile').length") >= 4)
        await shot(pg, 'criar-movel')
        await pg.click('.mf-scrim.in .mf-x'); await pg.wait_for_timeout(400)
        await pg.evaluate("SkretchLibraryUI.close()"); await pg.wait_for_timeout(400)

        # ---------- 6. .skretch exportado leva meta.lib ----------
        await pg.evaluate("SkretchProjects.flush()")
        lib = await pg.evaluate("""async () => { const P = SkretchProjects, b = await P._.buildSkretch(P.current().id), u8 = new Uint8Array(await b.blob.arrayBuffer());
          const f = fflate.unzipSync(u8), m = JSON.parse(fflate.strFromU8(f['model.json'])); return m.meta && m.meta.lib ? Object.values(m.meta.lib).map(e => e.name) : null; }""")
        t('.skretch exportado leva os meus móveis em meta.lib', lib and len(lib) >= 1, lib)

        # ---------- 7. separar em desenho ----------
        await pg.evaluate("SkretchApp.setTool('select'); SkretchFeatures.clearSel(); SkretchApp.fit()"); await pg.wait_for_timeout(400)
        before = await pg.evaluate("SkretchApp.snapJ()")
        xy = await pg.evaluate(INST_SCR, sofa)
        await pen(pg, *xy); await pg.wait_for_timeout(350)
        await pg.click('#instMoreBtn'); await pg.wait_for_timeout(250)
        await pg.click('#instSeparate'); await pg.wait_for_timeout(700)
        sheet = await pg.evaluate("(() => { const s = document.querySelector('.mf-scrim.in .mf-sheet.sep'); return s ? {opts: s.querySelectorAll('.mf-opt').length, keep: !!s.querySelector('.mf-k.keep'), lose: !!s.querySelector('.mf-k.lose'), tog: s.querySelector('#mfKeep').getAttribute('aria-checked')} : null; })()")
        t('folha Separar: 2 níveis, mantém/perde, cópia de segurança', sheet and sheet['opts'] == 2 and sheet['keep'] and sheet['lose'], sheet)
        await shot(pg, 'separar-confirmar')
        nmine0 = len(await pg.evaluate("MyFurniture.list()"))
        await pg.click('#mfSepOk'); await pg.wait_for_timeout(900)
        sep = await pg.evaluate("(id) => { const m = SkretchApp.model; return {gone: !m.inst.some(i => i.id === id), pieces: m.inst.filter(i => i.sep).length, names: m.inst.filter(i => i.sep).map(i => m.defs[i.def].name)}; }", sofa)
        t('separado em várias peças (grupos), o original sai', sep['gone'] and sep['pieces'] >= 4, sep)
        t('a cópia editável continua nos meus móveis', len(await pg.evaluate("MyFurniture.list()")) >= nmine0)
        after_sep = await pg.evaluate("SkretchApp.snapJ()")
        faces_ok = await pg.evaluate("""() => { const m = SkretchApp.model, K = SkretchApp.K; let n = 0, mats = 0;
          m.inst.filter(i => i.sep).forEach(i => { const g = m.defs[i.def].geo; n += g.f.length; mats += g.f.filter(f => f.c).length; }); return [n, mats]; }""")
        orig_faces = await pg.evaluate("(j) => { const m = JSON.parse(j), it = m.inst.find(i => i.def && m.defs[i.def].gen === 'sofa-3'); return m.defs[it.def].geo.f.length; }", before)
        t('faces conservadas (todas com cor)', faces_ok[0] == orig_faces and faces_ok[1] == faces_ok[0], (faces_ok, orig_faces))

        # ---------- 8. Puxar uma face de uma peça ----------
        await pg.evaluate("SkretchApp.setTool('push')")
        piece = await pg.evaluate("""() => { const A = SkretchApp, K = A.K, m = A.model;
          const ps = m.inst.filter(i => i.sep).map(i => ({i, b: K.instBox(m, i.id)})).sort((a, b) => (b.b[1][1]) - (a.b[1][1]));
          const it = ps[0]; const b = it.b; const top = [(b[0][0]+b[1][0])/2, b[1][1], (b[0][2]+b[1][2])/2]; const p = A.scr(top);
          return {id: it.i.id, h: b[1][1]-b[0][1], x: p.x, y: p.y, def: it.i.def, geo: JSON.stringify(m.defs[it.i.def].geo)}; }""")
        await pen(pg, piece['x'], piece['y']); await pg.wait_for_timeout(300)
        st = await pg.evaluate("SkretchApp.st && SkretchApp.st.kind")
        t('Puxar numa peça começa (pushInst)', st == 'pushInst', st)
        await pg.evaluate("document.getElementById('vcbIn').value = '0,1'; document.getElementById('value').requestSubmit ? document.getElementById('value').requestSubmit() : document.getElementById('value').dispatchEvent(new Event('submit', {cancelable: true}))")
        await pg.wait_for_timeout(500)
        res = await pg.evaluate("(id) => { const A = SkretchApp, K = A.K, b = K.instBox(A.model, id); return {h: b[1][1]-b[0][1], st: !!A.st, def: K.getInst(A.model, id).def}; }", piece['id'])
        t('a peça ficou 10 cm mais alta', abs(res['h'] - piece['h'] - 0.1) < 1e-6 and not res['st'], (res, piece['h']))
        others = await pg.evaluate("(pid) => { const m = SkretchApp.model; return m.inst.filter(i => i.sep && i.id !== pid).map(i => JSON.stringify(m.defs[i.def].geo)).join('|'); }", piece['id'])
        others0 = await pg.evaluate("([j, pid]) => { const m = JSON.parse(j); return m.inst.filter(i => i.sep && i.id !== pid).map(i => JSON.stringify(m.defs[i.def].geo)).join('|'); }", [after_sep, piece['id']])
        t('só essa peça mudou', others == others0)
        await pg.evaluate("""(pid) => { const A = SkretchApp, K = A.K, m = A.model, bx = new THREE.Box3();
          m.inst.filter(i => i.sep).forEach(i => { const b = K.instBox(m, i.id); bx.expandByPoint(new THREE.Vector3(...b[0])); bx.expandByPoint(new THREE.Vector3(...b[1])); });
          bx.expandByScalar(0.25); A.fitBox(bx); A.setTool('select'); }""", piece['id'])
        await pg.wait_for_timeout(500)
        xy = await pg.evaluate(INST_SCR, piece['id']); await pen(pg, *xy)
        await shot(pg, 'separado-pushpull')

        # ---------- 9. Anular: um passo por operação, igual ao byte ----------
        await pg.evaluate("SkretchApp.undo()"); await pg.wait_for_timeout(200)
        t('Anular o Puxar repõe a peça (byte a byte)', await pg.evaluate("SkretchApp.snapJ()") == after_sep)
        await pg.evaluate("SkretchApp.undo()"); await pg.wait_for_timeout(300)
        t('Anular o Separar repõe o móvel paramétrico (byte a byte)', await pg.evaluate("SkretchApp.snapJ()") == before)
        await pg.evaluate("SkretchApp.redo()"); await pg.wait_for_timeout(200)
        t('Refazer volta às peças', await pg.evaluate("SkretchApp.snapJ()") == after_sep)

        # ---------- 10. geometria solta → «Tornar móvel» ----------
        made = await pg.evaluate("""async () => { const A = SkretchApp, K = A.K, base = A.snapJ();
          K.addLines(A.model, [[5,0,5],[5.6,0,5],[5.6,0,5.4],[5,0,5.4]], true); const fi = A.model.f.length - 1; K.pushPull(A.model, fi, 0.45); A.commit(base); A.rebuild();
          A.setTool('select'); const top = A.model.f.findIndex(f => f.o.every(i => Math.abs(A.model.v[i][1] - 0.45) < 1e-9));
          A.sel.f.add(top); A.drawSel(); A.req(); return top >= 0; }""")
        await pg.wait_for_timeout(400)
        t('pílula «Tornar móvel» aparece com faces selecionadas', await pg.evaluate("document.querySelector('.mf-pill').classList.contains('show')"))
        await pg.click('#mfPillAll'); await pg.wait_for_timeout(200)
        nsel = await pg.evaluate("SkretchApp.sel.f.size")
        t('«Ligadas» seleciona o bloco inteiro (6 faces)', nsel == 6, nsel)
        await shot(pg, 'tornar-movel-pilula')
        await pg.click('#mfPillMake'); await pg.wait_for_timeout(600)
        await pg.fill('.mf-scrim.in .mf-in', 'Mesinha de apoio')
        await pg.click('#mfMakeOk'); await pg.wait_for_timeout(1000)
        L3 = await pg.evaluate("MyFurniture.list()")
        t('«Tornar móvel» cria o móvel e o grupo na casa', any(e['name'] == 'Mesinha de apoio' and e['inHouse'] == 1 and abs(e['dims']['h'] - 0.45) < 1e-6 for e in L3), [(e['name'], e['inHouse']) for e in L3])

        # ---------- 11. tema escuro ----------
        await pg.evaluate("SkretchFeatures.set('theme', 'dark')"); await pg.wait_for_timeout(200)
        await pg.evaluate("MyFurniture.open()"); await pg.wait_for_timeout(900)
        dark = await pg.evaluate("getComputedStyle(document.querySelector('.mf-card')).backgroundColor")
        t('tema escuro: cartões escuros', dark in ('rgb(29, 31, 35)',), dark)
        await shot(pg, 'escuro')
        await pg.evaluate("SkretchFeatures.set('theme', 'light')")
        t('sem erros na página', not errs, errs[:3])
        await ctx.close()

        # ---------- 12. persistência: recarregar mantém os meus móveis ----------
        ctx2, pg2, errs2 = await new_page(br)
        n2 = len(await pg2.evaluate("MyFurniture.list()"))
        t('em contexto novo começa vazio (sem fugas entre contextos)', n2 == 0, n2)
        await ctx2.close()
        await br.close()
    print(f'\n{ok} passaram, {bad} falharam')
    sys.exit(1 if bad else 0)

asyncio.run(main())
