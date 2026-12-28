#!/usr/bin/env python3
"""Mobília v2 F3: construtor de corridas (cozinha, roupeiro, estante).

Cozinha numa parede de 3,00 m: menu da parede → construtor, 5 módulos da paleta, ajuste exato, Concluir (1 passo),
anular idêntico ao byte, reeditar (tocar no móvel → «Editar cozinha»), esticar a parede (a corrida recalcula-se),
L / ilha / roupeiro / estante, catálogo «Construir», tema escuro e tablet. Capturas em 412×915 (dpr 2) e 1280×800.

Uso: python3 tests/ui/run-builder.py [index.html] [pasta/capturas]
"""
import asyncio, os, sys, json
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
SH = sys.argv[2] if len(sys.argv) > 2 else '/tmp/run-builder-shots'
CHROME = '/usr/bin/google-chrome'
RES = []
def rec(k, ok, msg=''): RES.append((k, ok)); print('PASS ' if ok else 'FALHA', k, msg)

# divisão de 3,00 × 3,40 m (interior): a parede norte (a face olha para +Z) tem 3,00 m; janela na parede este
ROOM = """(o)=>{const K=__casa.K; SkretchApp.model=K.create(); const m=__casa.model; K.walls(m,[[0,0,0],[3,0,0],[3,0,-3.4],[0,0,-3.4]],{thickness:.15,height:2.6,align:'outside',closed:true});
 m.f.forEach(f=>{ if (f.o.every(i=>Math.abs(m.v[i][1])<1e-6) && K.faceNormal(m,f)[1]>0.5) f.c='#d9c7a7'; });
 if (o && o.win) { const w=Runs.walls(m).find(w=>w.inside&&w.n[0]<-0.9); K.cutOpening(m,w.fi,{u0:1.6,v0:1.0,w:1.1,h:1.1},'through'); }
 __casa.rebuild(); __casa.setView('iso'); __casa.fit(); return Runs.walls(m).filter(w=>w.inside).map(w=>w.name+' '+w.L).join(', ');}"""
NORTH = "Runs.walls(__casa.model).find(w=>w.inside&&w.n[2]>0.9)"


async def setup(pg, win=False, theme=None):
    await pg.goto('file://' + APP); await pg.wait_for_timeout(400)
    # projeto novo de verdade: o projects.js guarda no IndexedDB (sobrevive ao recarregar)
    await pg.evaluate("async()=>{localStorage.clear(); try{const dbs=await indexedDB.databases(); await Promise.all(dbs.map(d=>new Promise(r=>{const q=indexedDB.deleteDatabase(d.name); q.onsuccess=q.onerror=q.onblocked=()=>r();})));}catch(e){}}")
    if theme: await pg.evaluate("t=>localStorage.setItem('skretch.settings', JSON.stringify({theme:t}))", theme)
    await pg.reload(); await pg.wait_for_timeout(700)
    return await pg.evaluate(ROOM, {'win': win})


async def main():
    os.makedirs(SH, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        shot = lambda n: pg.screenshot(path=os.path.join(SH, n))
        walls = await setup(pg)
        rec('R0', 'Parede norte 3' in walls and await pg.evaluate("!!window.RunBuilder && !!window.Runs && !!window.Furn2"), walls)

        # 1) menu da parede selecionada → «Cozinha nesta parede»
        await pg.evaluate(f"()=>{{const w={NORTH}; SkretchApp.setTool('select'); SkretchApp.sel.f.add(w.fi); SkretchApp.drawSel(); SkretchApp.req();}}")
        await pg.wait_for_timeout(300)
        vis = await pg.evaluate("(()=>{const m=document.getElementById('rbWallMenu'); return m && m.classList.contains('show') ? m.innerText : ''})()")
        rec('R1', 'Cozinha nesta parede' in vis and 'Parede norte' in vis and '3,00 m' in vis, repr(vis[:80]))
        await pg.tap('#rbWallMenu [data-wm="cozinha"]'); await pg.wait_for_timeout(900)
        st = await pg.evaluate("(()=>{const s=RunBuilder.state; return s && {step:s.step, n:s.spec.runs[0].modules.length, L:s.built[0].env.L, sub:document.getElementById('rbSub').textContent, on:document.documentElement.classList.contains('rb-on')}})()")
        rec('R2', st and st['L'] == 3 and st['on'] and 'Parede norte' in st['sub'] and st['n'] > 0, json.dumps(st, ensure_ascii=False))
        base = await pg.evaluate("SkretchApp.snapJ()")
        # passo Parede (captura)
        await pg.tap('#rb [data-step="parede"]'); await pg.wait_for_timeout(1500); await shot('cozinha-parede.png')
        await pg.tap('#rb [data-step="modulos"]'); await pg.wait_for_timeout(500)

        # 2) apagar os módulos de partida e acrescentar 5 pela paleta (miniaturas reais)
        n0 = st['n']
        for _ in range(n0):
            await pg.tap('#rb [data-mod="0"]'); await pg.wait_for_timeout(80); await pg.tap('#rb [data-act="del"]'); await pg.wait_for_timeout(120)
        empty = await pg.evaluate("RunBuilder.state.spec.runs[0].modules.length")
        await pg.wait_for_timeout(1500)
        thumbs = await pg.evaluate("[...document.querySelectorAll('#rb .rb-card img.ok')].filter(i=>i.naturalWidth>100).length")
        names = await pg.evaluate("[...document.querySelectorAll('#rb .rb-card b')].map(b=>b.textContent)")
        def idx(nm): return next(i for i, x in enumerate(names) if x.startswith(nm))
        for nm in ['Coluna frigo', 'Gaveteiro 3', 'Lava-loiça', 'Máquina da loiça', 'Forno + placa']:
            await pg.tap(f'#rb [data-pal="{idx(nm)}"]'); await pg.wait_for_timeout(180)
        fit = await pg.evaluate("(()=>{const s=RunBuilder.state; return {mods:s.spec.runs[0].modules.map(m=>m.type+':'+m.w), fit:s.built[0].layout.fit.state, txt:document.querySelector('#rb .rb-fit').innerText}})()")
        rec('R3', empty == 0 and thumbs >= 4 and fit['fit'] == 'exato' and '3,00 de 3,00 m' in fit['txt'] and 'sem folgas' in fit['txt'] and len(fit['mods']) == 5,
            f"vazio={empty}, miniaturas={thumbs}, {fit}")
        # escolher o 3.º (lava) e ver a etiqueta azul no chão
        await pg.tap('#rb [data-mod="2"]'); await pg.wait_for_timeout(900)
        tags = await pg.evaluate("[...document.querySelectorAll('#rbTags .rb-tag')].map(t=>t.textContent+(t.classList.contains('on')?'*':''))")
        rec('R4', '80*' in tags and len(tags) == 5, str(tags))
        await shot('cozinha-modulos.png')
        # arrastar na faixa: lava (3.º) para o 1.º lugar com o dedo
        bx = await pg.evaluate("(()=>{const a=document.querySelector('#rb [data-mod=\"2\"]').getBoundingClientRect(), z=document.querySelector('#rb [data-mod=\"0\"]').getBoundingClientRect(); return [a.x+a.width/2,a.y+a.height/2,z.x+4,z.y+z.height/2]})()")
        cdp = await ctx.new_cdp_session(pg)
        async def touch(t, x, y): await cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
        await touch('touchStart', bx[0], bx[1])
        for k in range(1, 9): await touch('touchMove', bx[0] + (bx[2] - bx[0]) * k / 8, bx[1]); await pg.wait_for_timeout(16)
        await touch('touchEnd', 0, 0); await pg.wait_for_timeout(300)
        order = await pg.evaluate("RunBuilder.state.spec.runs[0].modules.map(m=>m.type)")
        rec('R5', order[0] == 'lava' and order[1] == 'coluna-frigo', str(order))
        # repor a ordem com os botões ◀ ▶
        await pg.evaluate("(()=>{const s=RunBuilder.state; s.sel=0})()")
        await pg.tap('#rb [data-mod="0"]'); await pg.wait_for_timeout(100)
        for _ in range(2): await pg.tap('#rb [data-act="right"]'); await pg.wait_for_timeout(120)
        order = await pg.evaluate("RunBuilder.state.spec.runs[0].modules.map(m=>m.type)")
        rec('R6', order == ['coluna-frigo', 'gav-3', 'lava', 'maquina-loica', 'placa-forno'], str(order))

        # 3) acabamentos: frentes azul petróleo, bancada mármore, gola
        await pg.tap('#rb [data-step="acab"]'); await pg.wait_for_timeout(400)
        await pg.tap('#rb [data-expand="frentes"]'); await pg.wait_for_timeout(200)
        await pg.tap('#rb [data-tint="frentes:#2d4b5a"]'); await pg.wait_for_timeout(200)
        await pg.tap('#rb [data-expand="bancada"]'); await pg.wait_for_timeout(200)
        await pg.tap('#rb [data-mat="bancada:marmore-branco"]'); await pg.wait_for_timeout(300)
        sl = await pg.evaluate("JSON.stringify(RunBuilder.state.spec.slots)")
        sws = await pg.evaluate("document.querySelectorAll('#rb .rb-mat img').length")
        rec('R7', '#2d4b5a' in sl and 'marmore-branco' in sl and sws >= 4, sl)
        await pg.evaluate("(()=>{document.querySelector('#rb [data-expand=\"bancada\"]').click()})()"); await pg.wait_for_timeout(1200)
        await shot('cozinha-acabamentos.png')

        # 4) Concluir: um passo, componentes v2 presos à parede
        await pg.tap('#rbDone'); await pg.wait_for_timeout(700)
        res = await pg.evaluate("""(()=>{const m=__casa.model, ks=Runs.kitchens(m), k=Object.values(ks)[0]; const d=k&&m.defs[k.insts[0].def];
          return {kit:Object.keys(ks).length, insts:k?k.insts.length:0, v:d&&d.v, parts:d&&d.parts.length, open:!!RunBuilder.state, on:document.documentElement.classList.contains('rb-on'),
            undo:!document.getElementById('undo').disabled, faces:d&&d.geo.f.length, mat: d && d.geo.f.some(f=>f.mat==='marmore-branco')}})()""")
        rec('R8', res['kit'] == 1 and res['insts'] == 1 and res['v'] == 2 and res['parts'] > 60 and not res['open'] and not res['on'] and res['undo'] and res['mat'], json.dumps(res))
        await pg.wait_for_timeout(1200)
        await shot('resultado-na-casa.png')
        after = await pg.evaluate("SkretchApp.snapJ()")
        # anular → idêntico ao byte; refazer → volta
        await pg.tap('#undo'); await pg.wait_for_timeout(500)
        same = await pg.evaluate("SkretchApp.snapJ()") == base
        await pg.tap('#redo'); await pg.wait_for_timeout(500)
        back = await pg.evaluate("SkretchApp.snapJ()") == after
        rec('R9', same and back, f'anular idêntico={same}, refazer={back}')

        # 5) reeditar: tocar na cozinha → «Editar cozinha» → construtor com a corrida
        await pg.evaluate("__casa.setView('top')"); await pg.wait_for_timeout(900)
        pt = await pg.evaluate("""(()=>{const m=__casa.model, it=m.inst[0], T=it.T; const p=SkretchApp.scr([T[12]-0.1, 0.92, T[14]+0.05]); return [p.x,p.y]})()""")
        await pg.evaluate("SkretchApp.setTool('select')"); await pg.wait_for_timeout(100)
        await pg.touchscreen.tap(pt[0], pt[1]); await pg.wait_for_timeout(500)
        lab = await pg.evaluate("(()=>{const b=document.getElementById('instEdit'); return b && getComputedStyle(document.getElementById('instBar')).display!=='none' ? b.innerText : ''})()")
        await pg.tap('#instEdit'); await pg.wait_for_timeout(900)
        ed = await pg.evaluate("(()=>{const s=RunBuilder.state; return s && {kid:s.kid, n:s.spec.runs[0].modules.length, sel:s.sel, step:s.step, hidden: (()=>{let h=0; SkretchApp.scene.traverse(o=>{if(o.userData&&o.userData.inst&&!o.visible)h++}); return h})()}})()")
        rec('R10', 'Editar cozinha' in lab and ed and ed['kid'] == 'k1' and ed['n'] == 5 and ed['step'] == 'modulos' and ed['hidden'] >= 1, f'{lab!r} {ed}')
        await pg.tap('#rb [data-mod="1"]'); await pg.wait_for_timeout(100)
        await pg.evaluate("document.querySelector('#rb [data-swap=\"gav-4\"]').click()"); await pg.wait_for_timeout(200)
        await pg.tap('#rbDone'); await pg.wait_for_timeout(600)
        re = await pg.evaluate("(()=>{const m=__casa.model, ks=Runs.kitchens(m); return {n:m.inst.length, t:ks.k1.spec.runs[0].modules.map(x=>x.type).join(',')}})()")
        rec('R11', re['n'] == 1 and 'gav-4' in re['t'], str(re))

        # 6) esticar a parede este 50 cm (como a ferramenta Mover): a corrida recalcula-se e avisa
        await pg.evaluate("""(()=>{const K=__casa.K, m=__casa.model, base=SkretchApp.snapJ(); const vis=m.v.map((p,i)=>p[0]>2.99?i:-1).filter(i=>i>=0);
          K.moveVerts(m, vis, [0.5,0,0]); SkretchApp.lastOp=null; SkretchApp.commit(base); SkretchApp.rebuild();})()""")
        await pg.wait_for_timeout(700)
        sr = await pg.evaluate("(()=>{const m=__casa.model, k=Runs.kitchens(m).k1, T=k.insts[0].T; return {L:k.spec.runs[0].L, x:T[12], order:k.spec.runs[0].modules.map(x=>x.type).join(','), toast:document.getElementById('toast').textContent}})()")
        rec('R12', abs(sr['L'] - 3.5) < 1e-6 and abs(sr['x'] - 1.75) < 1e-6 and sr['order'].startswith('coluna-frigo,gav-4,lava') and 'recalculada' in sr['toast'], json.dumps(sr, ensure_ascii=False))
        await pg.tap('#undo'); await pg.wait_for_timeout(500)
        ur = await pg.evaluate("Runs.kitchens(__casa.model).k1.spec.runs[0].L")
        rec('R13', abs(ur - 3.0) < 1e-6, f'depois de anular L={ur}')

        # 7) catálogo → «Construir» → Cozinha em L
        await setup(pg)
        await pg.evaluate("SkretchLibrary.open({cat:'all'})"); await pg.wait_for_timeout(700)
        has = await pg.evaluate("document.querySelectorAll('#libGrid [data-build]').length")
        await pg.tap('#libGrid [data-build="cozinha"]'); await pg.wait_for_timeout(800)
        await pg.tap('#rb [data-step="parede"]'); await pg.wait_for_timeout(300)
        nidx = await pg.evaluate("Runs.walls(__casa.model).filter(w=>w.inside).findIndex(w=>w.n[2]>0.9)")
        await pg.tap(f'#rb [data-wall="{nidx}"]'); await pg.wait_for_timeout(300)
        await pg.tap('#rb [data-shape="L"]'); await pg.wait_for_timeout(400)
        await pg.tap('#rb .rb-next'); await pg.wait_for_timeout(1800)
        lr = await pg.evaluate("(()=>{const s=RunBuilder.state; return {roles:s.spec.runs.map(r=>r.role).join(','), canto:s.spec.runs[0].modules.some(m=>m.type==='canto'), w:[].concat(...s.built.map(b=>b.warnings.map(x=>x.k))).join(',')}})()")
        rec('R14', has == 3 and lr['roles'] in ('main,right', 'main,left') and lr['canto'] and 'canto' not in lr['w'], f'cartões={has} {lr}')
        await shot('cozinha-L.png')
        # ilha
        await pg.tap('#rb [data-step="parede"]'); await pg.wait_for_timeout(200)
        await pg.tap('#rb [data-shape="ilha"]'); await pg.wait_for_timeout(300)
        await pg.tap('#rb .rb-next'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#rb [data-run=\"1\"]') && document.querySelector('#rb [data-run=\"1\"]').click()"); await pg.wait_for_timeout(1800)
        il = await pg.evaluate("(()=>{const s=RunBuilder.state; return s.spec.runs.map(r=>r.role).join(',')})()")
        rec('R15', il == 'main,ilha', il)
        await shot('ilha.png')
        await pg.tap('#rb [data-act="back"]'); await pg.wait_for_timeout(300)
        if await pg.evaluate("!!RunBuilder.state"): await pg.tap('#rb [data-act="back"]'); await pg.wait_for_timeout(500)
        rec('R16', await pg.evaluate("!RunBuilder.state && !document.documentElement.classList.contains('rb-on') && Object.keys(Runs.kitchens(__casa.model)).length==0"), 'sair sem criar não mexe no modelo')
        # cozinha na parede norte (para o roupeiro ao lado reservar o canto)
        await pg.evaluate(f"(()=>{{const w={NORTH}; RunBuilder.open('cozinha',{{fi:w.fi}}); RunBuilder.done();}})()"); await pg.wait_for_timeout(500)

        # 8) roupeiro na parede oeste: interior por coluna, portas escondidas, aviso de cabide
        await pg.evaluate("(()=>{const w=Runs.walls(__casa.model).find(w=>w.inside&&w.n[0]>0.9); RunBuilder.open('roupeiro',{fi:w.fi});})()"); await pg.wait_for_timeout(600)
        await pg.tap('#rb [data-mod="1"]'); await pg.wait_for_timeout(150)
        await pg.tap('#rb [data-int="gavetas"]'); await pg.wait_for_timeout(150)
        await pg.tap('#rb [data-act="clothes"]'); await pg.wait_for_timeout(1800)
        ro = await pg.evaluate("(()=>{const s=RunBuilder.state, b=s.built[0]; return {hide:s.hideDoors, portas:b.res.parts.filter(p=>p.role==='porta').length, notes:b.notes.map(n=>n.msg).join(' | '), ints:s.spec.runs[0].modules.map(m=>m.int).join(',')}})()")
        rec('R17', ro['hide'] and ro['portas'] == 0 and 'livres para cabide' in ro['notes'] and ro['ints'].split(',')[1] == 'gavetas', json.dumps(ro, ensure_ascii=False))
        await shot('roupeiro-interior.png')
        await pg.tap('#rbDone'); await pg.wait_for_timeout(500)
        # 9) estante na parede sul (com livros)
        await pg.evaluate("(()=>{const w=Runs.walls(__casa.model).find(w=>w.inside&&w.n[2]<-0.9); RunBuilder.open('estante',{fi:w.fi}); const s=RunBuilder.state; s.spec.auto.livros=true; s.spec.slots.frentes={mat:'lacado',tint:'#b06a3b'};})()")
        await pg.tap('#rb [data-mod="0"]'); await pg.wait_for_timeout(1800)
        es = await pg.evaluate("(()=>{const b=RunBuilder.state.built[0]; return {n:b.layout.list.length, prat:b.res.parts.filter(p=>p.id.startsWith('prat')).length, h:b.res.dims.h}})()")
        rec('R18', es['n'] >= 3 and es['prat'] >= 8 and abs(es['h'] - 2.0) < 1e-6, str(es))
        await shot('estante.png')
        await pg.tap('#rbDone'); await pg.wait_for_timeout(500)
        kinds = await pg.evaluate("Object.values(Runs.kitchens(__casa.model)).map(k=>k.spec.type).sort().join(',')")
        rec('R19', kinds == 'cozinha,estante,roupeiro', kinds)

        # 10) janela: superiores param antes da janela (parede com janela)
        await setup(pg, win=True)
        await pg.evaluate("(()=>{const w=Runs.walls(__casa.model).find(w=>w.inside&&w.n[0]<-0.9); RunBuilder.open('cozinha',{fi:w.fi});})()"); await pg.wait_for_timeout(500)
        wn = await pg.evaluate("(()=>{const b=RunBuilder.state.built[0]; return {ops:b.env.openings.map(o=>o.kind).join(','), notes:b.notes.map(n=>n.k).join(','), strip:document.querySelectorAll('#rb .rb-ops i.janela').length}})()")
        rec('R20', wn['ops'] == 'janela' and 'janela-sup' in wn['notes'] and wn['strip'] == 1, str(wn))
        await pg.tap('#rb [data-act="back"]'); await pg.wait_for_timeout(300)

        # 11) tema escuro
        await setup(pg, theme='dark')
        await pg.evaluate(f"(()=>{{const w={NORTH}; RunBuilder.open('cozinha',{{fi:w.fi}}); RunBuilder.state.sel=2;}})()"); await pg.wait_for_timeout(300)
        await pg.tap('#rb [data-mod="2"]'); await pg.wait_for_timeout(1800)
        dk = await pg.evaluate("getComputedStyle(document.getElementById('rbSheet')).backgroundColor")
        rec('R21', dk in ('rgb(30, 32, 35)',), dk)
        await shot('escuro.png')

        # 12) tablet/computador 1280×800: folha à direita, o 3D à esquerda
        ctx2 = await b.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
        pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        await setup(pg2)
        for nm, js in [('cozinha-modulos', f"(()=>{{const w={NORTH}; RunBuilder.open('cozinha',{{fi:w.fi}}); RunBuilder.state.sel=2;}})()"),
                       ('cozinha-L', f"(()=>{{const w={NORTH}; RunBuilder.open('cozinha',{{fi:w.fi}}); const s=RunBuilder.state; s.shape='L'; s.side='right'; document.querySelector('#rb [data-step=\"parede\"]').click(); document.querySelector('#rb [data-shape=\"L\"]').click(); document.querySelector('#rb .rb-next').click();}})()"),
                       ('ilha', f"(()=>{{const w={NORTH}; RunBuilder.open('cozinha',{{fi:w.fi}}); document.querySelector('#rb [data-step=\"parede\"]').click(); document.querySelector('#rb [data-shape=\"ilha\"]').click(); document.querySelector('#rb .rb-next').click();}})()"),
                       ('roupeiro-interior', "(()=>{const w=Runs.walls(__casa.model).find(w=>w.inside&&w.n[0]>0.9); RunBuilder.open('roupeiro',{fi:w.fi}); RunBuilder.state.spec.auto.roupa=true; RunBuilder.state.sel=1; document.querySelector('#rb [data-mod=\"1\"]').click();})()"),
                       ('estante', "(()=>{const w=Runs.walls(__casa.model).find(w=>w.inside&&w.n[2]<-0.9); RunBuilder.open('estante',{fi:w.fi}); RunBuilder.state.spec.auto.livros=true; document.querySelector('#rb [data-mod=\"0\"]').click();})()")]:
            await pg2.evaluate(js); await pg2.wait_for_timeout(1800)
            await pg2.screenshot(path=os.path.join(SH, nm + '-1280.png'))
            await pg2.evaluate("RunBuilder.close()"); await pg2.wait_for_timeout(300)
        side = await pg2.evaluate(f"(()=>{{const w={NORTH}; RunBuilder.open('cozinha',{{fi:w.fi}}); const r=document.getElementById('rbSheet').getBoundingClientRect(); return [r.left, r.width, r.height]}})()")
        rec('R22', side[0] > 700 and side[2] > 700, f'folha {side}')
        await pg2.evaluate("RunBuilder.done()"); await pg2.wait_for_timeout(1400)
        await pg2.screenshot(path=os.path.join(SH, 'resultado-na-casa-1280.png'))

        rec('R23', not errs, '; '.join(errs[:4]))
        await b.close()
    bad = [k for k, ok in RES if not ok]
    print(f"\n{len(RES) - len(bad)} passaram, {len(bad)} falharam" + (' — ' + ', '.join(bad) if bad else ''))
    sys.exit(1 if bad else 0)

asyncio.run(main())
