#!/usr/bin/env python3
"""Gate v0.3.2 — máquina de estados dos gestos, definições e aspeto (complementa touch-nav.py).

Uso: python3 tests/ui/gate-state.py [caminho/para/index.html]
  S1 só dedos: toque com 2 dedos e logo a seguir (< 300 ms) um dedo desenha → o desfazer acontece ANTES e a linha nova fica
  S2 só dedos: toque duplo com 2 dedos → ver tudo, modelo e histórico iguais (o desfazer do 1.º toque é anulado)
  S3 caneta: toque com 2 dedos e a caneta pousa logo a seguir → desfaz primeiro, o traço da caneta fica
  S4 pointercancel do sistema num toque com 2 dedos → não desfaz
  S5 só dedos: 2.º dedo a meio de um retângulo → modelo, histórico e seleção iguais; lupa escondida
  S6 botão Voltar a meio de uma linha da caneta → operação cancelada, depois a caneta desenha normalmente
  S7 pointercancel a meio de um push/pull com o dedo → modelo igual; nada fica preso (um dedo a seguir roda a vista)
  S8 definições antigas da v0.3.1 (tema escuro, orbit 1,5, parede 3 m) → lidas; fundo 3D escuro; mudar para Claro ao vivo
  S9 alternar Normal/Minimal e temas 10× → sem ouvintes duplicados, sem erros, cores 3D seguem o tema
  S10 teclado de medidas aberto + gesto de 2 dedos → sem estado preso; teclado fecha com Voltar
"""
import asyncio, json, math, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import types
# reutiliza os auxiliares de touch-nav.py (sem correr os testes dele)
_src = open(os.path.join(HERE, 'touch-nav.py'), encoding='utf-8').read().rsplit('asyncio.run(main())', 1)[0]
tn = types.ModuleType('tn'); tn.__file__ = os.path.join(HERE, 'touch-nav.py'); exec(compile(_src, tn.__file__, 'exec'), tn.__dict__)
APP = tn.APP

COUNT = r"""(()=>{ window.__lc = 0; const o = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function(...a){ window.__lc++; return o.apply(this, a); }; })();"""

RES = []
def rec(k, ok, msg): RES.append((k, ok)); print(f"{k:4} {'PASS' if ok else 'FAIL'}  {msg}", flush=True)

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=tn.CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        allerr = []
        cx, cy = 206, 420
        async def two_tap(P, pg, base=500):
            await P.ev('pointerdown', cx - 40, cy, id=base, pt='touch', primary=True); await P.ev('pointerdown', cx + 40, cy, id=base + 1, pt='touch')
            await tn.sleep(pg, 40)
            await P.ev('pointerup', cx - 40, cy, id=base, pt='touch'); await P.ev('pointerup', cx + 40, cy, id=base + 1, pt='touch')

        # S1
        ctx, pg, P, errs = await tn.fresh(br); allerr += errs
        await P.tool('line'); await P.stroke('touch', 1, tn.line((120, 300), (300, 300)))
        await pg.evaluate("__casa.setTool('select')"); await pg.evaluate("__casa.setTool('line')")
        e1 = await P.edges()
        await P.stroke('touch', 2, tn.line((120, 500), (300, 500))); await pg.evaluate("__casa.setTool('select')"); await pg.evaluate("__casa.setTool('line')")
        e2 = await P.edges()
        await two_tap(P, pg); await tn.sleep(pg, 60)
        await P.stroke('touch', 3, tn.line((150, 650), (300, 650)), dt=10); await pg.evaluate("__casa.setTool('select')")
        await tn.sleep(pg, 400)
        e3 = await P.edges()
        rec('S1', e1 == 1 and e2 == 2 and e3 == 2, f'arestas {e1}→{e2}→{e3} (esperado 1→2→2: desfaz a 2.ª linha, fica a nova)')
        await ctx.close()

        # S2
        ctx, pg, P, errs = await tn.fresh(br); allerr += errs
        await P.tool('line'); await P.stroke('touch', 1, tn.line((120, 300), (300, 300))); await pg.evaluate("__casa.setTool('select')"); await pg.evaluate("__casa.setTool('rect')")
        m0 = await P.model(); c0 = await P.cam()
        await two_tap(P, pg, 600); await tn.sleep(pg, 80); await two_tap(P, pg, 700); await tn.sleep(pg, 450)
        m1 = await P.model(); c1 = await P.cam(); undoDis = await pg.evaluate("document.getElementById('undo').disabled")
        rec('S2', m0 == m1 and not undoDis and tn.camdiff(c0, c1) > 1e-3, f'modelo igual {m0 == m1}, desfazer ainda disponível {not undoDis}, câmara mudou (ver tudo) {tn.camdiff(c0, c1) > 1e-3}')
        await ctx.close()

        # S3
        ctx, pg, P, errs = await tn.fresh(br, pen=True); allerr += errs
        await P.tool('line'); await P.stroke('pen', 9, tn.line((120, 300), (300, 300)), hover=True); await pg.evaluate("__casa.setTool('select')"); await pg.evaluate("__casa.setTool('line')")
        await tn.sleep(pg, 350)
        await two_tap(P, pg); await tn.sleep(pg, 60)
        await P.stroke('pen', 9, tn.line((120, 600), (300, 600)), hover=True); await pg.evaluate("__casa.setTool('select')")
        await tn.sleep(pg, 400)
        e = await P.edges()
        rec('S3', e == 1, f'arestas no fim: {e} (esperado 1: a 1.ª linha desfeita, o traço novo da caneta mantém-se)')
        await ctx.close()

        # S4
        ctx, pg, P, errs = await tn.fresh(br); allerr += errs
        await P.tool('line'); await P.stroke('touch', 1, tn.line((120, 300), (300, 300))); await pg.evaluate("__casa.setTool('select')")
        await P.ev('pointerdown', cx - 40, cy, id=800, pt='touch'); await P.ev('pointerdown', cx + 40, cy, id=801, pt='touch'); await tn.sleep(pg, 40)
        await P.ev('pointercancel', cx - 40, cy, id=800, pt='touch'); await P.ev('pointercancel', cx + 40, cy, id=801, pt='touch'); await tn.sleep(pg, 450)
        e = await P.edges()
        rec('S4', e == 1, f'arestas {e} (esperado 1: gesto cancelado não desfaz)')
        await ctx.close()

        # S5
        ctx, pg, P, errs = await tn.fresh(br); allerr += errs
        await P.tool('rect'); await P.stroke('touch', 1, tn.line((100, 300), (250, 420))); await pg.evaluate("__casa.setTool('select')")
        await P.ev('pointerdown', 175, 360, id=2, pt='touch'); await P.ev('pointerup', 175, 360, id=2, pt='touch'); await tn.sleep(pg, 400)
        sel0 = await pg.evaluate("document.querySelectorAll('.selcount, #selInfo').length")
        await P.tool('rect')
        m0 = await P.model(); u0 = await pg.evaluate("document.getElementById('undo').disabled")
        await P.ev('pointerdown', 120, 550, id=3, pt='touch', primary=True)
        for i in range(1, 8): await P.ev('pointermove', 120 + i * 15, 550 + i * 10, id=3, pt='touch'); await tn.sleep(pg, 16)
        lp = await pg.evaluate("getComputedStyle(document.getElementById('loupe')).display")
        await P.ev('pointerdown', 300, 700, id=4, pt='touch')
        for i in range(1, 6): await P.ev('pointermove', 300 + i * 10, 700, id=4, pt='touch'); await tn.sleep(pg, 16)
        await P.ev('pointerup', 350, 700, id=4, pt='touch'); await P.ev('pointerup', 225, 620, id=3, pt='touch'); await tn.sleep(pg, 400)
        m1 = await P.model(); u1 = await pg.evaluate("document.getElementById('undo').disabled")
        st = await pg.evaluate("!!__casa.state"); lp2 = await pg.evaluate("getComputedStyle(document.getElementById('loupe')).display")
        rec('S5', m0 == m1 and u0 == u1 and not st and lp2 == 'none', f'modelo igual {m0 == m1}, histórico igual {u0 == u1}, estado limpo {not st}, lupa {lp}→{lp2}')
        await ctx.close()

        # S6
        ctx, pg, P, errs = await tn.fresh(br, pen=True); allerr += errs
        await P.tool('line')
        await P.ev('pointermove', 120, 300, id=9, pt='pen', buttons=0); await P.ev('pointerdown', 120, 300, id=9, pt='pen'); await P.ev('pointerup', 120, 300, id=9, pt='pen')
        await P.ev('pointermove', 250, 300, id=9, pt='pen', buttons=0); await tn.sleep(pg, 50)
        s0 = await pg.evaluate("!!__casa.state")
        await pg.go_back(); await tn.sleep(pg, 200)
        s1 = await pg.evaluate("!!__casa.state"); e0 = await P.edges()
        await tn.sleep(pg, 350)
        await P.stroke('pen', 9, tn.line((120, 500), (300, 500)), hover=True); await pg.evaluate("__casa.setTool('select')")
        e1 = await P.edges(); url = pg.url
        rec('S6', s0 and not s1 and e0 == 0 and e1 == 1 and url.startswith('file:'), f'estado {s0}→{s1} com Voltar, arestas {e0}, depois a caneta desenha: {e1}')
        await ctx.close()

        # S7
        ctx, pg, P, errs = await tn.fresh(br); allerr += errs
        await P.tool('rect'); await P.stroke('touch', 1, tn.line((100, 350), (300, 500))); await P.tool('push')
        m0 = await P.model()
        await P.ev('pointerdown', 200, 430, id=5, pt='touch', primary=True)
        for i in range(1, 8): await P.ev('pointermove', 200, 430 - i * 12, id=5, pt='touch'); await tn.sleep(pg, 16)
        await P.ev('pointercancel', 200, 346, id=5, pt='touch'); await tn.sleep(pg, 100)
        m1 = await P.model(); st = await pg.evaluate("!!__casa.state")
        await P.tool('select'); c0 = await P.cam()
        await P.stroke('touch', 6, tn.line((60, 700), (250, 720)))
        await tn.sleep(pg, 600); c1 = await P.cam()
        rec('S7', m0 == m1 and not st and tn.camdiff(c0, c1) > 1e-3, f'modelo igual {m0 == m1}, estado limpo {not st}, dedo seguinte roda a vista {tn.camdiff(c0, c1) > 1e-3}')
        await ctx.close()

        # S8
        old = json.dumps({'wallHeight': 3, 'wallThickness': 0.15, 'wallAlign': 'center', 'skirtHeight': 0.08, 'skirtThickness': 0.015, 'loupe': True, 'haptics': False, 'orbit': 1.5, 'snapAxes': True, 'snapPoints': True, 'theme': 'dark', 'units': 'm'})
        ctx, pg, P, errs = await tn.fresh(br, extra=f"localStorage.setItem('skretch.settings', {json.dumps(old)})"); allerr += errs
        th = await pg.evaluate("document.documentElement.dataset.theme"); ui = await pg.evaluate("document.documentElement.dataset.ui")
        bg = await pg.evaluate("SkretchApp.scene.background.getHex()")
        await pg.click('#settingsBtn'); await tn.sleep(pg, 250)
        h = await pg.input_value('#set_wallHeight'); orb = await pg.input_value('#set_orbit')
        await pg.click('#set_theme button[data-v="light"]'); await tn.sleep(pg, 100)
        bg2 = await pg.evaluate("SkretchApp.scene.background.getHex()"); th2 = await pg.evaluate("document.documentElement.dataset.theme")
        saved = json.loads(await pg.evaluate("localStorage.getItem('skretch.settings')"))
        dark = (bg >> 16) < 0x60 and ((bg >> 8) & 255) < 0x60; light = (bg2 >> 16) > 0xc0
        ok = th == 'dark' and ui == 'normal' and dark and float(h) == 3 and abs(float(orb) - 1.5) < 1e-9 and light and th2 == 'light' and saved.get('theme') == 'light' and saved.get('wallHeight') == 3
        rec('S8', ok, f'tema {th}/ui {ui}, fundo 3D #{bg:06x}→#{bg2:06x} ({th2}), altura {h}, rotação {orb}, guardado {saved.get("theme")}')
        await ctx.close()

        # S9
        ctx = await br.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        await pg.add_init_script(COUNT); await pg.add_init_script(tn.JS)
        await pg.goto('file://' + APP); await tn.sleep(pg, 500); await pg.evaluate('localStorage.clear()'); await pg.reload(); await tn.sleep(pg, 700)
        await pg.click('#settingsBtn'); await tn.sleep(pg, 200)
        await pg.click('#set_ui button[data-v="minimal"]'); await pg.click('#set_ui button[data-v="normal"]'); await tn.sleep(pg, 100)
        n0 = await pg.evaluate('__lc'); bgs = set()
        for i in range(10):
            await pg.click('#set_ui button[data-v="minimal"]'); await pg.click('#set_theme button[data-v="dark"]'); await tn.sleep(pg, 30)
            bgs.add(await pg.evaluate("SkretchApp.scene.background.getHex()"))
            await pg.click('#set_ui button[data-v="normal"]'); await pg.click('#set_theme button[data-v="light"]'); await tn.sleep(pg, 30)
            bgs.add(await pg.evaluate("SkretchApp.scene.background.getHex()"))
        n1 = await pg.evaluate('__lc')
        await pg.click('#setClose'); await tn.sleep(pg, 100)
        ntools = await pg.evaluate("document.querySelectorAll('#tools button[data-tool]').length")
        await pg.click('#settingsBtn'); await tn.sleep(pg, 150); await pg.click('#setClose')
        n2 = await pg.evaluate('__lc')
        allerr += errs
        rec('S9', n1 - n0 <= 0 and len(bgs) == 2 and ntools == 14 and not errs, f'ouvintes novos em 20 trocas: {n1 - n0} (reabrir definições: +{n2 - n1}, só nos elementos recriados), fundos 3D distintos {len(bgs)}, ferramentas {ntools}, erros {len(errs)}')
        await ctx.close()

        # S10
        ctx, pg, P, errs = await tn.fresh(br); allerr += errs
        await P.tool('rect'); await P.stroke('touch', 1, tn.line((100, 300), (250, 420)))
        await pg.click('#vcbIn'); await tn.sleep(pg, 200)
        pad = await pg.evaluate("document.getElementById('pad').classList.contains('show')")
        c0 = await P.cam()
        await P.ev('pointerdown', 150, 250, id=20, pt='touch'); await P.ev('pointerdown', 260, 250, id=21, pt='touch')
        for i in range(1, 8): await P.ev('pointermove', 150 - i * 5, 250, id=20, pt='touch'); await P.ev('pointermove', 260 + i * 5, 250, id=21, pt='touch'); await tn.sleep(pg, 16)
        await P.ev('pointerup', 115, 250, id=20, pt='touch'); await P.ev('pointerup', 295, 250, id=21, pt='touch'); await tn.sleep(pg, 400)
        c1 = await P.cam(); f = await P.faces()
        await pg.go_back(); await tn.sleep(pg, 200)
        pad2 = await pg.evaluate("document.getElementById('pad').classList.contains('show')")
        rec('S10', pad and not pad2 and f == 1, f'teclado {pad}→{pad2} com Voltar, faces {f}, câmara {"mexeu" if tn.camdiff(c0, c1) > 1e-3 else "parada"}')
        await ctx.close()

        rec('ERR', not allerr, f'erros na página: {allerr[:3]}')
        await br.close()
    n = sum(1 for _, ok in RES if ok); print(f'\n{n}/{len(RES)} passaram'); sys.exit(0 if n == len(RES) else 1)

asyncio.run(main())
