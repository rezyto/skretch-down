#!/usr/bin/env python3
"""Entrada automática caneta/dedos (sem botão «Dedo»).

Uso: python3 tests/ui/touch-nav.py [caminho/para/index.html]
Simula PointerEvents (pointerType 'touch'/'pen') no canvas com page.evaluate e verifica:
  T1 caneta desenha uma linha; depois um dedo roda a vista (câmara muda, modelo igual)
  T2 palma (toque) durante um traço da caneta é ignorada
  T3 só dedos: um dedo desenha uma linha
  T4 só dedos: 2.º dedo a meio de uma operação cancela-a e o modelo fica byte a byte igual (retângulo, empurrar, linha encadeada)
  T5 pinça com dois dedos muda o zoom
  T6 toque (com tremor < 8 px) não roda a vista (caneta presente e só dedos com Selecionar)
  T7 só dedos + Selecionar: arrastar no vazio roda a vista, modelo igual
  T8 girar dois dedos roda a vista
  T9 o botão «Dedo» já não existe; definição «Desenhar com o dedo quando há caneta» faz o dedo desenhar
  T10 definições de toque lidas ao vivo: «Sensibilidade de deslocar» 2 → dobra o deslocamento; «Sensibilidade do zoom» 2 →
      pinça ao quadrado; «Inverter zoom da roda» troca o sentido; «Toque duplo para ver tudo» desligado → toque com 2 dedos desfaz já
"""
import asyncio, json, math, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
CHROME = '/usr/bin/google-chrome'

JS = r"""
window.__tn = {
  id: 100,
  ev(type, x, y, o) {
    const cv = document.querySelector('#stage canvas');
    o = o || {};
    const e = new PointerEvent(type, {bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y,
      pointerId: o.id, pointerType: o.pt, isPrimary: !!o.primary, button: o.button ?? (type === 'pointermove' ? -1 : 0),
      buttons: o.buttons ?? (type === 'pointerup' ? 0 : 1), width: o.w || 1, height: o.h || 1, pressure: 0.5});
    cv.dispatchEvent(e);
  },
  cam() { const c = __casa.camera, t = __casa.target; return [c.position.x, c.position.y, c.position.z, t.x, t.y, t.z]; },
  model() { return JSON.stringify(__casa.model); },
  hist() { const u = document.getElementById('undo'); return u.disabled; },
};
"""

async def sleep(pg, ms): await pg.wait_for_timeout(ms)

class P:
    def __init__(self, pg): self.pg = pg
    async def ev(self, t, x, y, **o): await self.pg.evaluate('([t,x,y,o])=>__tn.ev(t,x,y,o)', [t, x, y, o])
    async def cam(self): await sleep(self.pg, 30); return await self.pg.evaluate('__tn.cam()')
    async def model(self): return await self.pg.evaluate('__tn.model()')
    async def edges(self): return await self.pg.evaluate('__casa.model.e.length')
    async def faces(self): return await self.pg.evaluate('__casa.model.f.length')
    async def tool(self, t): await self.pg.evaluate('t=>__casa.setTool(t)', t); await sleep(self.pg, 30)
    async def stroke(self, pt, pid, pts, hover=False, dt=16):
        if hover and pt == 'pen': await self.ev('pointermove', *pts[0], id=pid, pt=pt, buttons=0)
        await self.ev('pointerdown', *pts[0], id=pid, pt=pt, primary=True)
        for p in pts[1:]: await self.ev('pointermove', *p, id=pid, pt=pt); await sleep(self.pg, dt)
        await self.ev('pointerup', *pts[-1], id=pid, pt=pt)
        await sleep(self.pg, 30)

def line(a, b, n=10): return [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
def camdiff(a, b): return max(abs(x - y) for x, y in zip(a, b))
def dist(c): return math.dist(c[:3], c[3:])

RESULTS = []
def rec(k, ok, msg): RESULTS.append((k, ok, msg)); print(f"{k:4} {'PASS' if ok else 'FAIL'}  {msg}")

async def fresh(br, pen=False, extra=None):
    ctx = await br.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script(JS)
    await pg.goto('file://' + APP); await sleep(pg, 500)
    await pg.evaluate('localStorage.clear()')
    if pen: await pg.evaluate("localStorage.setItem('skretch.penSeen','1')")
    if extra: await pg.evaluate(extra)
    await pg.reload(); await sleep(pg, 600)
    return ctx, pg, P(pg), errs

async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        cx, cy = 206, 430

        # ---------- T1 caneta desenha, dedo roda
        ctx, pg, d, errs = await fresh(br)
        await d.tool('line')
        e0 = await d.edges()
        await d.stroke('pen', 2, line((cx - 80, cy + 60), (cx + 60, cy + 60)), hover=True)
        e1 = await d.edges()
        await d.pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await sleep(pg, 30)
        pen_saved = await pg.evaluate("localStorage.getItem('skretch.penSeen')")
        await sleep(pg, 400)  # fora da janela de rejeição da palma
        m0, c0 = await d.model(), await d.cam()
        await d.stroke('touch', 10, line((cx - 60, cy - 100), (cx + 80, cy - 90), 14))
        m1, c1 = await d.model(), await d.cam()
        rec('T1', e1 > e0 and camdiff(c0, c1) > 1e-3 and m0 == m1 and pen_saved == '1',
            f'caneta: arestas {e0}→{e1}; dedo: câmara Δ={camdiff(c0, c1):.3f}, modelo {"igual" if m0 == m1 else "MUDOU"}; penSeen={pen_saved}')

        # ---------- T2 palma durante o traço
        await sleep(pg, 400)
        await d.tool('line'); e0 = await d.edges(); c0 = await d.cam()
        pts = line((cx - 70, cy + 150), (cx + 70, cy + 150), 12)
        await d.ev('pointermove', *pts[0], id=3, pt='pen', buttons=0)
        await d.ev('pointerdown', *pts[0], id=3, pt='pen', primary=True)
        await d.ev('pointerdown', 330, 800, id=11, pt='touch', w=40, h=50)   # palma larga
        await d.ev('pointerdown', 300, 700, id=12, pt='touch')               # palma estreita (caneta pousada)
        for i, q in enumerate(pts[1:]):
            await d.ev('pointermove', *q, id=3, pt='pen')
            await d.ev('pointermove', 330 - 8 * i, 800 - 6 * i, id=11, pt='touch')
            await d.ev('pointermove', 300 + 9 * i, 700 - 7 * i, id=12, pt='touch')
            await sleep(pg, 16)
        await d.ev('pointerup', *pts[-1], id=3, pt='pen')
        await d.ev('pointerup', 230, 730, id=11, pt='touch'); await d.ev('pointerup', 400, 620, id=12, pt='touch')
        await sleep(pg, 30)
        e1 = await d.edges(); c1 = await d.cam()
        rec('T2', e1 > e0 and camdiff(c0, c1) < 1e-6, f'linha da caneta: arestas {e0}→{e1}; câmara Δ={camdiff(c0, c1):.2e} com a palma a arrastar')

        # ---------- T6a toque com caneta presente não roda
        await sleep(pg, 400); c0 = await d.cam()
        await d.stroke('touch', 13, [(cx, cy), (cx + 3, cy + 2), (cx + 5, cy - 2)], dt=10)
        c1 = await d.cam()
        t6a = camdiff(c0, c1) < 1e-9
        await ctx.close(); e_t1 = list(errs)

        # ---------- T3 só dedos: um dedo desenha
        ctx, pg, d, errs = await fresh(br)
        await d.tool('line'); e0 = await d.edges(); c0 = await d.cam()
        await d.stroke('touch', 20, line((cx - 90, cy + 80), (cx + 50, cy + 80), 14))
        e1 = await d.edges(); c1 = await d.cam()
        rec('T3', e1 > e0 and camdiff(c0, c1) < 1e-9, f'arestas {e0}→{e1}, câmara Δ={camdiff(c0, c1):.2e}')

        # ---------- T4 2.º dedo cancela, modelo byte a byte igual
        await d.pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await sleep(pg, 50)
        await d.tool('rect')
        await d.stroke('touch', 21, line((cx - 100, cy + 120), (cx + 40, cy + 200), 10))   # um retângulo real
        await d.pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await sleep(pg, 50)
        f_rect = await d.faces()
        sub = []
        for name, tl, pts0 in [('rect', 'rect', line((cx - 120, cy - 60), (cx - 20, cy + 10), 8)),
                               ('push', 'push', line((cx - 30, cy + 160), (cx - 30, cy + 60), 8)),
                               ('line-chain', 'line', None)]:
            await d.tool(tl); await sleep(pg, 30)
            if name == 'line-chain':
                # um segmento feito (com dedo), depois começa outro e pousa o 2.º dedo a meio
                await d.stroke('touch', 30, line((cx - 100, cy - 150), (cx, cy - 150), 8))
                pts0 = line((cx, cy - 150), (cx + 60, cy - 220), 8)
            m0 = await d.model(); u0 = await pg.evaluate("document.getElementById('undo').disabled")
            n0 = await pg.evaluate("__casa.model.f.length")
            await d.ev('pointerdown', *pts0[0], id=40, pt='touch', primary=True)
            for q in pts0[1:]: await d.ev('pointermove', *q, id=40, pt='touch'); await sleep(pg, 16)
            mid = await d.model()
            changed_mid = mid != m0
            c0 = await d.cam()
            await d.ev('pointerdown', cx + 80, cy + 250, id=41, pt='touch')
            m1 = await d.model(); st = await pg.evaluate('__casa.state');
            # os dois dedos agora navegam (pinça)
            for i in range(1, 9):
                await d.ev('pointermove', pts0[-1][0] - 6 * i, pts0[-1][1] - 6 * i, id=40, pt='touch')
                await d.ev('pointermove', cx + 80 + 6 * i, cy + 250 + 6 * i, id=41, pt='touch'); await sleep(pg, 16)
            await d.ev('pointerup', 0, 0, id=40, pt='touch'); await d.ev('pointerup', 0, 0, id=41, pt='touch'); await sleep(pg, 400)
            m2 = await d.model(); c1 = await d.cam(); u1 = await pg.evaluate("document.getElementById('undo').disabled")
            ok = m1 == m0 and m2 == m0 and st is None and u0 == u1 and camdiff(c0, c1) > 1e-3
            sub.append((name, ok, f"{name}: {'mexia no modelo a meio' if changed_mid else 'pré-visualização'}, depois {'igual' if m2 == m0 else 'DIFERENTE'}, estado {'limpo' if st is None else st.get('kind')}, câmara Δ={camdiff(c0, c1):.3f}"))
            await d.pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await sleep(pg, 50)
        rec('T4', f_rect >= 1 and all(o for _, o, _ in sub), f'(retângulo de base: {f_rect} face) ' + '; '.join(m for _, _, m in sub))

        # ---------- T5 pinça muda o zoom
        c0 = await d.cam(); d0 = dist(c0)
        await d.ev('pointerdown', cx - 40, cy, id=50, pt='touch', primary=True); await d.ev('pointerdown', cx + 40, cy, id=51, pt='touch')
        for i in range(1, 13):
            await d.ev('pointermove', cx - 40 - 10 * i, cy, id=50, pt='touch'); await d.ev('pointermove', cx + 40 + 10 * i, cy, id=51, pt='touch'); await sleep(pg, 16)
        await d.ev('pointerup', cx - 160, cy, id=50, pt='touch'); await d.ev('pointerup', cx + 160, cy, id=51, pt='touch'); await sleep(pg, 50)
        d1 = dist(await d.cam())
        rec('T5', d1 < d0 * 0.8, f'distância da câmara {d0:.2f} → {d1:.2f} (afastar os dedos aproxima)')

        # ---------- T6b só dedos + Selecionar: toque não roda; T7 arrastar no vazio roda
        await d.tool('select'); await sleep(pg, 400); c0 = await d.cam(); m0 = await d.model()
        await d.stroke('touch', 60, [(cx, 120), (cx + 4, 122), (cx + 2, 119)], dt=10)
        c1 = await d.cam()
        rec('T6', t6a and camdiff(c0, c1) < 1e-9, f'caneta presente: {"parada" if t6a else "RODOU"}; só dedos/Selecionar: câmara Δ={camdiff(c0, c1):.2e}')
        await sleep(pg, 400)
        await d.stroke('touch', 61, line((cx - 60, 140), (cx + 90, 160), 14))
        c2 = await d.cam(); m1 = await d.model()
        rec('T7', camdiff(c1, c2) > 1e-3 and m0 == m1, f'câmara Δ={camdiff(c1, c2):.3f}, modelo {"igual" if m0 == m1 else "MUDOU"}')

        # ---------- T8 girar dois dedos roda a vista
        await sleep(pg, 400); c0 = await d.cam(); r = 70
        await d.ev('pointerdown', cx - r, cy, id=70, pt='touch', primary=True); await d.ev('pointerdown', cx + r, cy, id=71, pt='touch')
        for i in range(1, 16):
            a = math.radians(4 * i)
            await d.ev('pointermove', cx - r * math.cos(a), cy - r * math.sin(a), id=70, pt='touch')
            await d.ev('pointermove', cx + r * math.cos(a), cy + r * math.sin(a), id=71, pt='touch'); await sleep(pg, 16)
        await d.ev('pointerup', 0, 0, id=70, pt='touch'); await d.ev('pointerup', 0, 0, id=71, pt='touch'); await sleep(pg, 50)
        c1 = await d.cam()
        az = lambda c: math.degrees(math.atan2(c[0] - c[3], c[2] - c[5]))
        daz = (az(c1) - az(c0) + 180) % 360 - 180
        rec('T8', abs(daz) > 20, f'azimute mudou {daz:.1f}° com um giro de 60°')
        await ctx.close(); e_t3 = list(errs)

        # ---------- T9 sem botão; definição para o dedo desenhar com caneta
        ctx, pg, d, errs = await fresh(br, pen=True, extra="localStorage.setItem('skretch.settings', JSON.stringify({fingerDrawsWithPen:true}))")
        no_btn = await pg.evaluate("!document.getElementById('fingerBtn') && !document.body.innerText.includes('Dedo:')")
        await pg.click('#settingsBtn'); await sleep(pg, 100)
        has_set = await pg.evaluate("!!document.getElementById('set_fingerDrawsWithPen') && document.getElementById('set_fingerDrawsWithPen').checked")
        await pg.evaluate("document.getElementById('setSheet').classList.remove('show')")
        await d.tool('line'); e0 = await d.edges()
        await d.stroke('touch', 80, line((cx - 90, cy + 80), (cx + 50, cy + 80), 14))
        e1 = await d.edges()
        await ctx.close()
        ctx, pg, d, errs2 = await fresh(br, pen=True)
        await d.tool('line'); f0 = await d.edges(); c0 = await d.cam()
        await d.stroke('touch', 81, line((cx - 90, cy + 80), (cx + 50, cy + 80), 14))
        f1 = await d.edges(); c1 = await d.cam()
        await ctx.close()
        rec('T9', no_btn and has_set and e1 > e0 and f1 == f0 and camdiff(c0, c1) > 1e-3,
            f'sem botão «Dedo»: {no_btn}; definição visível e ligada: {has_set}; com ela o dedo desenha ({e0}→{e1}); sem ela, com caneta memorizada, o dedo navega (arestas {f0}→{f1})')

        # ---------- T10 definições de toque e navegação
        ctx, pg, d, errs3 = await fresh(br, pen=True)
        save = "window.__c0=[__casa.camera.position.clone(),__casa.target.clone()]"
        restore = "__casa.camera.position.copy(__c0[0]);__casa.target.copy(__c0[1]);__casa.camera.lookAt(__casa.target);__casa.camera.updateMatrixWorld()"
        await pg.evaluate(save)
        async def pan2(pid):
            await d.ev('pointerdown', cx - 40, cy, id=pid, pt='touch', primary=True); await d.ev('pointerdown', cx + 40, cy, id=pid + 1, pt='touch')
            for i in range(1, 11):
                await d.ev('pointermove', cx - 40 + 6 * i, cy + 3 * i, id=pid, pt='touch'); await d.ev('pointermove', cx + 40 + 6 * i, cy + 3 * i, id=pid + 1, pt='touch'); await sleep(pg, 16)
            await d.ev('pointerup', 0, 0, id=pid, pt='touch'); await d.ev('pointerup', 0, 0, id=pid + 1, pt='touch'); await sleep(pg, 60)
            return await d.cam()
        async def pinch(pid):
            await d.ev('pointerdown', cx - 40, cy, id=pid, pt='touch', primary=True); await d.ev('pointerdown', cx + 40, cy, id=pid + 1, pt='touch')
            for i in range(1, 9):
                await d.ev('pointermove', cx - 40 - 5 * i, cy, id=pid, pt='touch'); await d.ev('pointermove', cx + 40 + 5 * i, cy, id=pid + 1, pt='touch'); await sleep(pg, 16)
            await d.ev('pointerup', 0, 0, id=pid, pt='touch'); await d.ev('pointerup', 0, 0, id=pid + 1, pt='touch'); await sleep(pg, 60)
            return await d.cam()
        c0 = await d.cam(); c1 = await pan2(90); p1 = math.dist(c0[3:], c1[3:])
        await pg.evaluate(restore); await pg.evaluate('window.SkretchSettings.panSpeed=2'); await sleep(pg, 400)
        c2 = await pan2(92); p2 = math.dist(c0[3:], c2[3:])
        await pg.evaluate(restore); await pg.evaluate('window.SkretchSettings.panSpeed=1'); await sleep(pg, 400)
        z1 = dist(await pinch(94)) / dist(c0)
        await pg.evaluate(restore); await pg.evaluate('window.SkretchSettings.zoomSpeed=2'); await sleep(pg, 400)
        z2 = dist(await pinch(96)) / dist(c0)
        await pg.evaluate(restore); await pg.evaluate('window.SkretchSettings.zoomSpeed=1')
        wheel = "new WheelEvent('wheel',{deltaY:100,clientX:206,clientY:430,bubbles:true,cancelable:true})"
        await pg.evaluate(f"document.querySelector('#stage canvas').dispatchEvent({wheel})"); w1 = dist(await d.cam()) / dist(c0)
        await pg.evaluate(restore); await pg.evaluate('window.SkretchSettings.invertWheel=true')
        await pg.evaluate(f"document.querySelector('#stage canvas').dispatchEvent({wheel})"); w2 = dist(await d.cam()) / dist(c0)
        await pg.evaluate('window.SkretchSettings.invertWheel=false')
        # toque com dois dedos sem «toque duplo»: desfaz logo
        await d.tool('line'); await sleep(pg, 400)
        await d.stroke('pen', 4, line((cx - 80, cy + 60), (cx + 60, cy + 60)), hover=True)
        await pg.evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))")
        e_before = await d.edges(); await pg.evaluate('window.SkretchSettings.dblTapFit=false'); await sleep(pg, 400)
        await d.ev('pointerdown', cx - 30, cy, id=98, pt='touch', primary=True); await d.ev('pointerdown', cx + 30, cy, id=99, pt='touch')
        await d.ev('pointerup', cx - 30, cy, id=98, pt='touch'); await d.ev('pointerup', cx + 30, cy, id=99, pt='touch')
        e_after = await d.edges()
        await ctx.close()
        ok = 1.7 < p2 / max(p1, 1e-9) < 2.3 and abs(math.log(z2) - 2 * math.log(z1)) < 0.15 * abs(math.log(z1)) + 0.02 and (w1 - 1) * (w2 - 1) < 0 and e_before > 0 and e_after < e_before
        rec('T10', ok, f'deslocar ×2: {p1:.2f} → {p2:.2f} m (×{p2 / max(p1, 1e-9):.2f}); zoom ×2: fator {z1:.3f} → {z2:.3f}; roda {w1:.3f} vs invertida {w2:.3f}; toque 2 dedos sem toque duplo: arestas {e_before}→{e_after} sem esperar')

        allerr = errs3 + e_t1 + e_t3 + errs + errs2
        rec('ERR', not allerr, 'sem erros na página' if not allerr else '; '.join(allerr[:3]))
        await br.close()
    bad = [k for k, ok, _ in RESULTS if not ok]
    print(f"\n{len(RESULTS) - len(bad)}/{len(RESULTS)} passaram" + (f" — falharam: {', '.join(bad)}" if bad else ''))
    sys.exit(1 if bad else 0)

asyncio.run(main())
