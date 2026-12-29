#!/usr/bin/env python3
"""Teste de interface dos projetos (v0.4): migração da v0.3, galeria, criar/renomear/duplicar/apagar/restaurar,
gravação automática depois de recarregar, .skretch ida e volta, versões, exportar GLB/PNG.
Corre: python3 tests/ui/projects.py [caminho/para/index.html]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP = 'file://' + (os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'src', 'index.html'))
CHROME = '/usr/bin/google-chrome'
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1; print('PASS', name)
    else: bad += 1; print('FAIL', name, extra)

# modelo «da v0.3» (texto exato como a app o grava, com acentos e componentes)
V03 = json.dumps({"v": [[0, 0, 0], [4, 0, 0], [4, 0, 3], [0, 0, 3], [0, 2.7, 0], [4, 2.7, 0], [4, 2.7, 3], [0, 2.7, 3]],
    "e": [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]],
    "f": [{"o": [0, 3, 2, 1], "c": "#d9c7a7"}, {"o": [4, 5, 6, 7], "c": "#f4f1ea"}, {"o": [0, 1, 5, 4], "c": "#f4f1ea"}, {"o": [1, 2, 6, 5], "c": "#f4f1ea"},
          {"o": [2, 3, 7, 6], "c": "#f4f1ea"}, {"o": [3, 0, 4, 7], "c": "#f4f1ea"}],
    "g": [], "defs": {}, "inst": [], "meta": {"version": 3, "units": "m", "settings": {"nota": "Sala da avó — ção"}, "seq": 4}}, ensure_ascii=False, separators=(',', ':'))

# só na primeira abertura (?seed): o localStorage antes de a app arrancar, como uma instalação v0.3 atualizada por OTA
SEED = """(() => { try { if (location.search.indexOf('seed') >= 0) localStorage.setItem('skretch.model.v3', %s); } catch (e) {} })();""" % json.dumps(V03)

BAD_JS = """async ([k, txt]) => { const out = await Promise.race([SkretchProjects.importFile(new File([txt], k + '.json'), {auto: 'new'}), new Promise(r => setTimeout(() => r('dlg'), 1500))]);
    const d = document.querySelector('.pj-scrim h3'); const msg = d ? d.textContent : null; document.querySelectorAll('.pj-scrim').forEach(x => x.remove());
    let ok = true; try { SkretchApp.rebuild(); } catch (e) { ok = false; } return {out: out && out.name ? 'ok' : String(out), msg, ok, polluted: ({}).polluted === undefined}; }"""
CRASH_JS = """async () => { const A = SkretchApp, o = A.openModel; let n = 0; A.openModel = function (m) { if (!n++) throw new Error('teste'); return o.apply(this, arguments); };
    try { await SkretchProjects.create({name: 'Rebenta', json: '{"v":[]}'}); } finally { A.openModel = o; }
    let ok = true; try { A.rebuild(); } catch (e) { ok = false; } return {j: A.snapJ(), ok, n: (await SkretchProjects.list()).filter(p => p.name === 'Rebenta').length}; }"""

async def wait_ready(pg):
    await pg.wait_for_function('window.SkretchProjects && SkretchProjects.ready', timeout=8000)
    await pg.wait_for_timeout(150)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True, accept_downloads=True)
        pg = await ctx.new_page()
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        await pg.add_init_script(SEED)
        await pg.goto(APP + '?seed'); await wait_ready(pg)
        await pg.evaluate("history.replaceState(null, '', location.pathname)")  # recarregar já não volta a semear

        # ---------- migração ----------
        r = await pg.evaluate("""async () => { const L = await SkretchProjects.list(), st = SkretchProjects._.store();
            return {n: L.length, name: L[0] && L[0].name, head: L[0] && await st.head(L[0].id), ls: localStorage.getItem('skretch.model.v3'),
                    cur: SkretchProjects.current() && SkretchProjects.current().id, id: L[0] && L[0].id, gal: SkretchProjects.galleryOpen,
                    faces: SkretchApp.model.f.length, mig: await st.kvGet('migration.v4')}; }""")
        t('migração: 1 projeto «A minha casa»', r['n'] == 1 and r['name'] == 'A minha casa', r)
        t('migração: modelo igual byte a byte', r['head'] == V03)
        t('migração: chave antiga intacta', r['ls'] == V03)
        t('migração: abre logo o editor (1 projeto)', r['cur'] == r['id'] and not r['gal'] and r['faces'] == 6)
        t('migração: marcada como feita', r['mig'] and r['mig']['done'] and r['mig']['projectId'] == r['id'])
        mid = r['id']

        # ---------- gravação automática sobrevive a recarregar ----------
        await pg.evaluate("""() => { const A = SkretchApp, b = A.snapJ(); A.model.f[3].c = '#e9d8a6'; A.commit(b); }""")
        await pg.wait_for_timeout(1200)
        old_pair = await pg.evaluate("[localStorage.getItem('skretch.model.v3'), localStorage.getItem('skretch.mirror.v4')]")
        await pg.evaluate("""() => { const A = SkretchApp, b = A.snapJ(); A.model.f[1].c = '#4f6d7a'; A.commit(b); A.rebuild(); }""")
        await pg.wait_for_timeout(1300)
        st = await pg.evaluate("SkretchProjects.status")
        t('gravação automática: «Guardado»', st == 'saved', st)
        before = await pg.evaluate("SkretchApp.snapJ()")
        await pg.reload(); await wait_ready(pg)
        r = await pg.evaluate("""async () => ({j: SkretchApp.snapJ(), cur: SkretchProjects.current().id, head: await SkretchProjects._.store().head(SkretchProjects.current().id)})""")
        t('recarregar: mesmo projeto e mesmo modelo', r['cur'] == mid and r['j'] == before and r['head'] == before)
        # gravação a meio (fecha antes dos 800 ms): o espelho ganha e nada se perde
        await pg.evaluate("""() => { const A = SkretchApp, b = A.snapJ(); A.model.f[2].c = '#b5653b'; A.commit(b); }""")
        before = await pg.evaluate("SkretchApp.snapJ()")
        await pg.reload(); await wait_ready(pg)
        r = await pg.evaluate("""async () => ({j: SkretchApp.snapJ(), head: await SkretchProjects._.store().head(SkretchProjects.current().id)})""")
        t('recarregar logo a seguir a editar: nada se perde', r['j'] == before and r['head'] == before)

        # desfazer até um estado já gravado e recarregar logo: fica o estado do desfazer
        await pg.evaluate("""() => { const A = SkretchApp, b = A.snapJ(); A.model.f[4].c = '#2f3237'; A.commit(b); }""")
        await pg.wait_for_timeout(1200)
        await pg.tap('#undo'); await pg.wait_for_timeout(50)
        before = await pg.evaluate("SkretchApp.snapJ()")
        await pg.reload(); await wait_ready(pg)
        t('desfazer para um estado antigo + recarregar logo: mantém', await pg.evaluate("SkretchApp.snapJ()") == before)
        # espelho antigo (rev menor, como uma leitura atrasada) → o IndexedDB ganha; espelho mudado por fora (a 0.3.x depois de um recuo) → o espelho ganha
        cur_j = await pg.evaluate("SkretchApp.snapJ()")
        await pg.evaluate("(p) => { localStorage.setItem('skretch.model.v3', p[0]); localStorage.setItem('skretch.mirror.v4', p[1]); }", old_pair)
        await pg.reload(); await wait_ready(pg)
        t('espelho antigo: abre o mais recente do IndexedDB', await pg.evaluate("SkretchApp.snapJ()") == cur_j)
        t('espelho antigo: o espelho é reposto', await pg.evaluate("localStorage.getItem('skretch.model.v3')") == cur_j)
        old_edit = V03.replace('#d9c7a7', '#7a9a5c')
        await pg.evaluate("(t) => localStorage.setItem('skretch.model.v3', t)", old_edit)
        await pg.reload(); await wait_ready(pg)
        r = await pg.evaluate("""async () => { const st = SkretchProjects._.store(), id = SkretchProjects.current().id;
            return {head: await st.head(id), ed: SkretchApp.model.f[0].c, vs: (await st.versions(id)).map(v => v.name)}; }""")
        t('recuo para a 0.3.x: as edições feitas lá entram no projeto', r['head'] == old_edit and r['ed'] == '#7a9a5c', r['vs'])
        t('recuo: o estado anterior fica em «Antes de recuperar»', 'Antes de recuperar' in r['vs'])

        # ---------- galeria pela interface ----------
        await pg.tap('#menu'); await pg.wait_for_timeout(250)
        await pg.tap('#mProjects'); await pg.wait_for_timeout(700)
        t('menu › Os meus projetos abre a galeria', await pg.evaluate("SkretchProjects.galleryOpen"))
        t('galeria mostra «Continuar»', await pg.locator('.pj-cont').count() == 1)
        await pg.tap('.pj-new'); await pg.wait_for_timeout(600)
        await pg.fill('.pj-scrim .pj-in', 'Casa de teste T1')
        await pg.tap('.pj-tpl[data-k="t1"]'); await pg.tap('.pj-scrim .pj-btn.pri'); await pg.wait_for_timeout(1200)
        r = await pg.evaluate("""async () => ({cur: SkretchProjects.current(), n: (await SkretchProjects.list()).length, faces: SkretchApp.model.f.length, gal: SkretchProjects.galleryOpen})""")
        t('novo projeto T1 pela folha', r['cur']['name'] == 'Casa de teste T1' and r['n'] == 2 and r['faces'] > 20 and not r['gal'], r)
        t1 = r['cur']['id']
        t('estatísticas do T1 (47,0 m² úteis, 8 portas e janelas)', (r['cur']['stats'] or {}).get('area') == 47.0 and r['cur']['stats'].get('objects') == 8, r['cur']['stats'])
        # divisão com medidas
        await pg.evaluate("SkretchProjects.newProject('room')"); await pg.wait_for_timeout(500)
        await pg.fill('.pj-num input[data-k="w"]', '5,5'); await pg.fill('.pj-num input[data-k="d"]', '3')
        await pg.tap('.pj-scrim .pj-btn.pri'); await pg.wait_for_timeout(1000)
        r = await pg.evaluate("({s: SkretchProjects.current().stats, xs: SkretchApp.model.v.map(p => p[0])})")
        t('divisão 5,5 × 3 cria paredes com o interior certo', abs(r['s']['area'] - 16.5) < 0.05, r['s'])
        room = await pg.evaluate("SkretchProjects.current().id")

        # renomear (pela interface: menu do projeto › Renomear)
        await pg.evaluate("SkretchProjects.showGallery()"); await pg.wait_for_timeout(700)
        await pg.evaluate("(id) => SkretchProjects.menu(id)", t1); await pg.wait_for_timeout(500)
        await pg.locator('.pj-li', has_text='Renomear').tap(); await pg.wait_for_timeout(400)
        await pg.fill('.pj-scrim.dlg .pj-in', '  T1 em Benfica  '); await pg.tap('.pj-scrim.dlg .pj-btn.pri'); await pg.wait_for_timeout(400)
        r = await pg.evaluate("async (id) => (await SkretchProjects.list()).find(p => p.id === id).name", t1)
        t('renomear (nome limpo)', r == 'T1 em Benfica', r)
        t('cartão mostra o nome novo', await pg.locator('.pj-card b', has_text='T1 em Benfica').count() >= 1)
        # duplicar
        d = await pg.evaluate("async (id) => { const p = await SkretchProjects.duplicate(id); const st = SkretchProjects._.store(); return {p, same: (await st.head(p.id)) === (await st.head(id))}; }", t1)
        t('duplicar copia o modelo', d['same'] and d['p']['name'] == 'T1 em Benfica (cópia)')
        # apagar → reciclagem → anular / restaurar / apagar de vez
        await pg.evaluate("(id) => SkretchProjects.trash(id)", d['p']['id']); await pg.wait_for_timeout(300)
        t('apagar mostra «Anular»', await pg.locator('.pj-snack button', has_text='Anular').count() == 1)
        n_act = await pg.evaluate("async () => (await SkretchProjects.list()).length")
        n_tr = await pg.evaluate("async () => (await SkretchProjects.list({trash: true})).length")
        t('apagar vai para a Reciclagem', n_act == 3 and n_tr == 1, (n_act, n_tr))
        await pg.tap('.pj-snack button'); await pg.wait_for_timeout(400)
        t('Anular devolve o projeto', await pg.evaluate("async () => (await SkretchProjects.list()).length") == 4)
        await pg.evaluate("(id) => SkretchProjects.trash(id)", d['p']['id']); await pg.wait_for_timeout(300)
        await pg.locator('.pj-chip', has_text='Reciclagem').tap(); await pg.wait_for_timeout(400)
        t('filtro Reciclagem mostra o cartão', await pg.locator('.pj-card.trash').count() == 1)
        await pg.evaluate("(id) => SkretchProjects.restore(id)", d['p']['id']); await pg.wait_for_timeout(300)
        t('restaurar da Reciclagem', await pg.evaluate("async () => (await SkretchProjects.list()).length") == 4)
        await pg.evaluate("(id) => SkretchProjects.trash(id)", d['p']['id']); await pg.wait_for_timeout(300)
        await pg.locator('.pj-card.trash').first.tap(); await pg.wait_for_timeout(400)
        await pg.locator('.pj-li', has_text='Apagar de vez').tap(); await pg.wait_for_timeout(400)
        await pg.tap('.pj-scrim.dlg .pj-btn.danger'); await pg.wait_for_timeout(400)
        t('apagar de vez (com confirmação)', await pg.evaluate("async () => (await SkretchProjects.list({trash: true})).length") == 0)
        await pg.locator('.pj-chip', has_text='Recentes').tap(); await pg.wait_for_timeout(300)
        # pesquisa
        await pg.fill('.pj-search input', 'benfica'); await pg.wait_for_timeout(200)
        t('pesquisa filtra (sem acentos/maiúsculas)', await pg.locator('.pj-grid .pj-card:not(.pj-new)').count() == 1)
        await pg.fill('.pj-search input', ''); await pg.wait_for_timeout(200)
        # abrir pelo cartão
        await pg.locator('.pj-card', has_text='A minha casa').first.tap(); await pg.wait_for_timeout(900)
        r = await pg.evaluate("({cur: SkretchProjects.current().id, gal: SkretchProjects.galleryOpen, f: SkretchApp.model.f.length})")
        t('tocar no cartão abre o projeto', r['cur'] == mid and not r['gal'] and r['f'] == 6, r)
        t('abrir outro projeto limpa o desfazer', await pg.evaluate("document.getElementById('undo').disabled"))
        t('o espelho segue o projeto aberto', await pg.evaluate("localStorage.getItem('skretch.model.v3') === SkretchApp.snapJ()"))

        # ---------- .skretch ida e volta ----------
        r = await pg.evaluate("""async (id) => {
            const P = SkretchProjects, st = P._.store(), b = await P._.buildSkretch(id);
            const u8 = new Uint8Array(await b.blob.arrayBuffer());
            const head = String.fromCharCode(...u8.slice(0, 4)), mt = new TextDecoder().decode(u8.slice(30, 38));
            const f = new File([b.blob], b.name + '.skretch');
            const info = await P._.readProjectFile(f);
            const p = await P.importFile(f, {auto: 'new'});
            return {zip: head === 'PK\\u0003\\u0004', mt, verified: info.verified, name: p.name, same: (await st.head(p.id)) === (await st.head(id)), thumb: !!(await st.getThumb(p.id))}; }""", mid)
        t('.skretch é ZIP com «mimetype» primeiro', r['zip'] and r['mt'] == 'mimetype', r)
        t('.skretch verificado (SHA-256)', r['verified'] is True, r)
        t('.skretch importado: modelo idêntico', r['same'], r)
        t('.skretch importado: nome sem colisão', r['name'] == 'A minha casa (2)', r['name'])
        t('.skretch importado: traz a miniatura', r['thumb'])
        # ficheiros hostis
        r = await pg.evaluate("""async () => { const P = SkretchProjects._; const tryF = async (name, data) => { try { await P.readProjectFile(new File([data], name)); return 'aceite'; } catch (e) { return e.message; } };
            const F = window.fflate;
            return {
              lixo: await tryF('x.skretch', 'olá'),
              proto: await tryF('p.json', '{"v":[[0,0,0]],"__proto__":{"polluted":1}}'),
              idx: await tryF('i.json', '{"v":[[0,0,0]],"f":[{"o":[0,1,2]}]}'),
              nan: await tryF('n.json', '{"v":[[0,"a",0]]}'),
              novo: await tryF('n.skretch', F.zipSync({mimetype: F.strToU8('x'), 'manifest.json': F.strToU8(JSON.stringify({format:'skretch', container:1, schema:99})), 'model.json': F.strToU8('{"v":[]}')})),
              mexido: await tryF('m.skretch', F.zipSync({'manifest.json': F.strToU8(JSON.stringify({format:'skretch', container:1, schema:3, files:[{path:'model.json', sha256:'0'.repeat(64)}]})), 'model.json': F.strToU8('{"v":[]}')})),
              caminho: await tryF('c.skretch', F.zipSync({'../x': F.strToU8('a'), 'manifest.json': F.strToU8('{}'), 'model.json': F.strToU8('{"v":[]}')})),
              poluiu: ({}).polluted === 1 }; }""")
        t('recusa ficheiro que não é projeto', r['lixo'] != 'aceite', r['lixo'])
        t('__proto__ não polui (projeto aceite e limpo)', r['proto'] == 'aceite' and not r['poluiu'], r)
        t('recusa índices fora dos limites', r['idx'] != 'aceite', r['idx'])
        t('recusa números inválidos', r['nan'] != 'aceite', r['nan'])
        t('ficheiro mais recente pede atualização', 'mais recente' in r['novo'], r['novo'])
        t('SHA-256 errado é recusado', 'não confere' in r['mexido'], r['mexido'])
        t('caminho com «..» é recusado', 'caminho' in r['caminho'], r['caminho'])
        # JSON antigo pela folha de importação (com conflito de nome → substituir)
        await pg.evaluate("""() => { const f = new File([localStorage.getItem('skretch.model.v3')], 'A minha casa.json'); SkretchProjects.importFile(f); }""")
        await pg.wait_for_timeout(900)
        t('importar .json antigo mostra o conflito de nome', await pg.locator('.pj-opt').count() == 2)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)

        # ---------- versões ----------
        await pg.evaluate("(id) => SkretchProjects.open(id)", mid); await pg.wait_for_timeout(500)
        r = await pg.evaluate("""async () => {
            const P = SkretchProjects, st = P._.store(), id = P.current().id;
            await P.flush(); const j0 = await st.head(id);
            const v = await st.addVersion(id, {kind: 'named', name: 'Antes das mudanças', json: j0});
            const A = SkretchApp, b = A.snapJ(); A.model.f[0].c = '#2f3237'; A.commit(b); await P.flush();
            const j1 = await st.head(id);
            return {id, vid: v.vid, j0, changed: j1 !== j0}; }""")
        t('versão com nome guardada e projeto mudou', r['changed'])
        await pg.evaluate("SkretchProjects.versions()"); await pg.wait_for_timeout(900)
        rows = await pg.locator('.pj-vr').count()
        t('folha de versões lista agora + versões', rows >= 3, rows)
        await pg.locator('.pj-vr', has_text='Antes das mudanças').tap(); await pg.wait_for_timeout(200)
        await pg.tap('.pj-scrim.full .pj-btn.pri'); await pg.wait_for_timeout(400)
        await pg.tap('.pj-scrim.dlg .pj-btn.pri'); await pg.wait_for_timeout(1500)
        r2 = await pg.evaluate("""async (id) => { const st = SkretchProjects._.store(); const vs = await st.versions(id);
            return {head: await st.head(id), ed: SkretchApp.snapJ(), safety: vs.some(v => v.kind === 'safety' && v.name === 'Antes de restaurar'), ls: localStorage.getItem('skretch.model.v3')}; }""", r['id'])
        t('restaurar: cabeça = versão', r2['head'] == r['j0'])
        t('restaurar: editor mostra a versão', r2['ed'] == r['j0'])
        t('restaurar: guarda «Antes de restaurar»', r2['safety'])
        t('restaurar: espelho atualizado', r2['ls'] == r['j0'])

        # ---------- exportar ----------
        r = await pg.evaluate("""async () => { const P = SkretchProjects._; const g = await P.exportGLB(), png = await P.exportPNG(), o = P.exportOBJ('casa');
            const dv = new DataView(await g.arrayBuffer()), pu = new Uint8Array(await png.arrayBuffer()), ot = await o.obj.text();
            return {glb: dv.getUint32(0, true) === 0x46546C67 && dv.getUint32(4, true) === 2, glbSize: g.size, png: pu[1] === 0x50 && pu[2] === 0x4e, pngSize: png.size,
                    obj: (ot.match(/^f /gm) || []).length, mtl: (await o.mtl.text()).includes('newmtl')}; }""")
        t('GLB válido (glTF 2)', r['glb'] and r['glbSize'] > 500, r)
        t('PNG da vista', r['png'] and r['pngSize'] > 2000, r)
        t('OBJ + MTL com faces e materiais', r['obj'] >= 12 and r['mtl'], r)
        async with pg.expect_download() as dl:
            await pg.evaluate("SkretchProjects.exportSheet()"); await pg.wait_for_timeout(500)
            await pg.locator('.pj-fmt', has_text='Projeto').tap()
        d = await dl.value
        t('exportar .skretch descarrega no browser', d.suggested_filename == 'A minha casa.skretch', d.suggested_filename)
        await pg.wait_for_timeout(400)
        t('aviso «Ficheiro descarregado»', await pg.locator('.pj-done').count() == 1)

        # ---------- arranque com vários projetos: abre a galeria ----------
        await pg.reload(); await wait_ready(pg); await pg.wait_for_timeout(400)
        t('com vários projetos arranca na galeria', await pg.evaluate("SkretchProjects.galleryOpen"))
        await pg.go_back(); await pg.wait_for_timeout(300)
        t('Voltar na galeria não sai logo (pede 2.º toque)', await pg.evaluate("SkretchProjects.galleryOpen"))
        await pg.evaluate("SkretchProjects.newProject()"); await pg.wait_for_timeout(400)
        await pg.go_back(); await pg.wait_for_timeout(500)
        t('Voltar fecha a folha', await pg.locator('.pj-scrim').count() == 0)

        t('sem erros de JavaScript', not errors, errors)
        await ctx.close()

        # ---------- armazenamento vazio: editor vazio, sem galeria; o 1.º traço cria o projeto ----------
        ctx = await br.new_context(viewport={'width': 412, 'height': 915})
        pg = await ctx.new_page(); await pg.goto(APP); await wait_ready(pg)
        r = await pg.evaluate("async () => ({n: (await SkretchProjects.list()).length, gal: SkretchProjects.galleryOpen, f: SkretchApp.model.f.length})")
        t('vazio: editor vazio, sem projetos, sem galeria', r == {'n': 0, 'gal': False, 'f': 0}, r)
        await pg.evaluate("""() => { const A = SkretchApp, b = A.snapJ(); A.K.addLines(A.model, [[0,0,0],[2,0,0],[2,0,2],[0,0,2]], true); A.commit(b); A.rebuild(); }""")
        await pg.wait_for_timeout(1300)
        r = await pg.evaluate("async () => ({L: await SkretchProjects.list(), cur: SkretchProjects.current()})")
        t('vazio: o primeiro desenho cria o projeto', len(r['L']) == 1 and r['cur'] and r['cur']['name'].startswith('Casa '), r)

        # ---------- ficheiros estragados: recusados com aviso; o editor nunca fica com um modelo partido ----------
        bad_files = {'guias': '{"v":[[0,0,0]],"g":[[1,2],null]}', 'objeto sem componente': '{"v":[],"inst":[{"def":"x","T":[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}]}',
                     'meta': '{"v":[],"meta":"x"}', 'proto': '{"v":[[0,0,0]],"__proto__":{"polluted":1},"meta":{"constructor":{"prototype":{"polluted":2}}}}'}
        for k, txt in bad_files.items():
            r = await pg.evaluate(BAD_JS, [k, txt])
            if k == 'proto': t('importar: __proto__/constructor não poluem', r['ok'] and r['polluted'], r)
            else: t('importar estragado (' + k + '): recusado com aviso', r['out'] == 'dlg' and r['msg'] == 'Não deu para abrir' and r['ok'], r)
        # o kernel rebenta ao abrir: o editor volta ao modelo anterior
        await pg.evaluate("(async () => { const L = await SkretchProjects.list(); await SkretchProjects.open(L.find(p => p.name.startsWith('Casa ')).id); })()")
        await pg.wait_for_timeout(500)
        before = await pg.evaluate("SkretchApp.snapJ()")
        r = await pg.evaluate(CRASH_JS)
        t('abrir rebenta: o editor volta ao desenho anterior e não nasce projeto', r['ok'] and r['j'] == before and r['n'] == 0, r)
        await ctx.close()
        await br.close()
    print(f'\n{ok} passaram, {bad} falharam')
    sys.exit(1 if bad else 0)

asyncio.run(main())
