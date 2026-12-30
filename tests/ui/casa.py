#!/usr/bin/env python3
"""«Casa»: pisos, telhado, escada e guardas pela interface real, com caneta e com dedo.

Uso: python3 tests/ui/casa.py [caminho/para/index.html] [pasta/para/capturas]

Faz do zero uma casa de dois pisos com escada e telhado (contando os toques) e confirma tudo no modelo; depois mexe nela:
arrasta a escada, puxa as pegas do telhado, troca lados, esconde pisos, desenha e mobila em cima, move uma parede e a alinhada, anula tudo.
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/tmp/casa-shots'
JS = r"""
window.__h = {
  type: 'pen', cv() { return SkretchApp.cv; }, V: () => SkretchApp.K.levels, m: () => SkretchApp.model,
  proj(p) { const c = SkretchApp.camera; c.updateMatrixWorld(); const r = this.cv().getBoundingClientRect(), q = new THREE.Vector3(...p).project(c); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; },
  ev(t, x, y) { this.cv().dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7, pointerType: this.type, isPrimary: true, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, pressure: .5})); },
  gen(g) { const m = this.m(); return m.inst.filter(i => m.defs[i.def].gen === 'casa-' + g).map(i => ({id: i.id, T: i.T, p: m.defs[i.def].params, box: SkretchApp.K.instBox(m, i.id)})); },
  roof() { return (this.m().roofs || [])[0] || null; },
  // o que está à vista: alturas das faces apontáveis e objetos visíveis
  live() { const s = new Set(), m = this.m(); (SkretchApp.triFace || []).forEach(f => { const g = m.f[f]; if (g && g.w) s.add(m.w.s[g.w].y); }); return [...s].sort((a, b) => a - b); },
  shown(g) { const m = this.m(); let n = 0; SkretchApp.scene.traverse(o => { if (o.isMesh && o.userData.inst && o.visible) { const it = m.inst.find(i => i.id === o.userData.inst); if (it && m.defs[it.def].gen === g) n++; } }); return n; }
};
"""
RES = []
def rec(k, ok, msg=''): RES.append(bool(ok)); print(('PASS ' if ok else 'FALHA'), k, msg)

async def main():
    os.makedirs(SHOTS, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') and 'GL' not in m.text and 'fonts' not in m.text and 'ERR_' not in m.text else None)
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        await pg.add_init_script(JS); await pg.goto('file://' + APP); await pg.wait_for_timeout(800)
        E = pg.evaluate
        async def wait(ms=350): await pg.wait_for_timeout(ms)
        async def shot(n): await wait(500); await pg.screenshot(path=os.path.join(SHOTS, n + '.png'))
        async def scr(q): return await E('p => __h.proj(p)', q)
        async def drag(a, c, n=10, screen=False):
            if not screen: a, c = await scr(a), await scr(c)
            await E('p => __h.ev("pointerdown", ...p)', a); await wait(40)
            for i in range(1, n + 1): await E('p => __h.ev("pointermove", ...p)', [a[0] + (c[0] - a[0]) * i / n, a[1] + (c[1] - a[1]) * i / n]); await wait(30)
            await E('p => __h.ev("pointerup", ...p)', c); await wait(250)
        async def tap(q, screen=False):
            q = q if screen else await scr(q); await E('p => { __h.ev("pointerdown", ...p); __h.ev("pointerup", ...p); }', q); await wait(250)
        taps = [0]
        async def click(sel):
            taps[0] += 1; await pg.click(sel, timeout=4000); await wait(330)
        J = lambda: E('() => JSON.stringify(SkretchApp.model)')

        # ---------- do zero ----------
        await click('[data-group=house]'); await click('[data-tool=roof]')
        rec('C1 telhado sem paredes explica e abre a Parede', await E('() => SkretchApp.tool') == 'wall' and not await E('() => !!SkretchHouse.panel'))
        await click('[data-ts=room]'); await wait(600)
        await drag([-4, 0, -3], [4, 0, 3]); await click('[data-tool=select]'); await wait(600)
        r = await E('() => SkretchApp.K.sw.rooms(__h.m()).map(r => r.area)'); rec('C2 divisão de fora feita com a caneta', len(r) == 1 and r[0] > 40, r)
        rec('C3 um só piso: sem seletor de pisos', await E('() => getComputedStyle(document.querySelector(".lvbox")).display === "none" && !__h.m().levels'))
        s0 = await J()

        taps[0] = 0; await click('[data-group=house]'); await click('[data-tool=level]')
        rec('C4 piso novo vê-se antes de aceitar', await E('() => __h.m().levels.length === 2 && SkretchHouse.panel.ok') and await E('() => !document.getElementById("undo").disabled') is not None); await shot('1-piso')
        cov = await E('() => 1 - document.getElementById("housePanel").offsetHeight / innerHeight'); rec('C5 painel do piso deixa ver a casa', cov > 0.6, round(cov, 2))
        await click('[data-act=ok]'); rec('C6 1.º andar feito em %d toques' % taps[0], taps[0] < 5 and await E('() => __h.m().levels.length === 2 && __h.gen("laje").length === 1'))
        rec('C7 está-se no 1.º andar', await E('() => SkretchApp.baseY') == 2.95 and await E('() => __h.live()') == [2.95])

        taps[0] = 0; await click('[data-group=house]'); await click('[data-tool=stair]'); await shot('2-escada')
        q = await E('() => { const p = SkretchHouse.panel; return {ok: p.ok, lv: p.lv, regras: p.chk.ok, head: p.chk.head && p.chk.head.v}; }'); rec('C8 escada do R/C para cima, com regras certas', q['ok'] and q['lv'] == 'p0' and q['regras'] and (q['head'] is None or q['head'] >= 2), q)
        t0 = await E('() => SkretchHouse.panel.T.slice()'); room = await E('() => SkretchApp.K.sw.rooms(__h.m())[0].poly')
        # arrastar a escada para a parede em frente, com a caneta
        c = [t0[12], 0, t0[14]]; other = [-c[0], 0, -c[2]]; await drag(c, other); t1 = await E('() => SkretchHouse.panel.T.slice()')
        rec('C9 arrasta-se a escada para outra parede', abs(t1[12] - t0[12]) + abs(t1[14] - t0[14]) > 1 and await E('() => SkretchHouse.panel.ok'), [round(x, 2) for x in (t1[12], t1[14])])
        await click('[data-act=ok]'); rec('C10 escada feita (%d toques), com vão na laje, no chão e guarda' % taps[0], taps[0] < 5 and await E('() => __h.gen("escada").length === 1 && __h.gen("guarda").length === 1 && __h.m().levels[1].cut.length === 1'))
        await shot('3-escada-feita')

        taps[0] = 0; await click('[data-group=house]'); await click('[data-tool=roof]'); await shot('4-telhado')
        await click('.hc [data-v=duas]'); rec('C11 forma em imagem: duas águas ao vivo', await E('() => __h.gen("telhado")[0].p.planes') == 2)
        await click('.hc [data-v=quatro]'); taps[0] -= 1; await click('[data-act=ok]')
        rec('C12 telhado feito (%d toques) no andar de cima' % taps[0], taps[0] < 5 and await E('() => __h.roof().level === __h.m().levels[1].id && __h.gen("telhado")[0].T[13] === 5.65'))
        await shot('5-casa')
        # pegas: cumeeira e beiral
        for k, f, name in (('ridge', 'pitch', 'inclinação'), ('eave', 'overhang', 'beiral')):
            v0 = await E('f => SkretchApp.K.roofs.fill(__h.roof())[f]', f); h = await pg.query_selector('.hov .wh-' + k); bx = await h.bounding_box(); x, y = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
            dx, dy = (0, -40) if k == 'ridge' else await E('() => { const e = document.querySelector(".hov .wh-eave"), a = parseFloat(e.style.getPropertyValue("--r")) * Math.PI / 180; return [Math.cos(a) * 26, Math.sin(a) * 26]; }')
            await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + dx / 2, y + dy / 2, steps=4); await pg.mouse.move(x + dx, y + dy, steps=4); await wait(200); await pg.mouse.up(); await wait(500)
            v1 = await E('f => SkretchApp.K.roofs.fill(__h.roof())[f]', f); rec('C13 pega: ' + name, v1 > v0 and not await E('() => !!SkretchHouse.panel'), '%s → %s' % (v0, v1))
        rec('C14 alvos do cartão e das pegas ≥ 44 px', await E('() => [...document.querySelectorAll("#houseCard button, .hov .wh, .lvbox button")].every(b => { const r = b.getBoundingClientRect(); return !r.width || (r.width >= 43.5 && r.height >= 43.5); })'))
        await pg.click('#houseCard [data-act=close]'); await wait()

        # ---------- ver e esconder ----------
        await pg.click('.lvbox [data-lv="0"]'); await wait(); rec('C15 cortar no R/C: sem telhado nem 1.º andar', await E('() => __h.live()') == [0] and await E('() => __h.shown("casa-telhado") + __h.shown("casa-laje")') == 0); await shot('6-corte')
        await pg.click('.lvbox [data-lv="tudo"]'); await wait(); rec('C16 casa toda outra vez', await E('() => __h.live()') == [0, 2.95] and await E('() => __h.shown("casa-telhado")') == 1)
        await pg.click('[data-group=draw]'); await pg.click('[data-tool=wall]'); await wait(700); rec('C17 a ferramenta Parede esconde o telhado sozinha', await E('() => __h.shown("casa-telhado")') == 0)
        await pg.click('.lvbox [data-lv="1"]'); await wait(500); n0 = await E('() => SkretchApp.K.sw.list(__h.m()).length'); await shot('7-planta-em-cima')
        free = await E('() => { const s = [0, 0]; for (let x = 6; x < innerWidth; x += 12) for (let y = 6; y < innerHeight; y += 12) { s[1]++; if (document.elementFromPoint(x, y) === SkretchApp.cv) s[0]++; } return s[0] / s[1]; }'); rec('C18 ≥ 65 % do ecrã livre a desenhar', free >= 0.65, round(free, 3))
        await pg.click('[data-ts=room]'); await wait(200); await drag([0, 2.95, -3], [0, 2.95, 3]); y = await E('() => { const w = __h.m().w, k = Object.keys(w.s).pop(); return Object.values(w.s).filter(s => s.y === 2.95).length + "/" + SkretchApp.K.sw.rooms(__h.m()).filter(r => r.y === 2.95).length; }')
        rec('C19 divisória no 1.º andar, à cota dele', y.endswith('/2') and await E('() => SkretchApp.K.sw.list(__h.m()).length') > n0, y)
        rec('C20 a divisória não mexeu no R/C', await E('() => SkretchApp.K.sw.rooms(__h.m()).filter(r => r.y === 0).length') == 1)
        # mobília em cima, com o dedo
        await pg.click('[data-tool=select]'); await wait(400); await pg.click('#v3dBtn'); await wait(700)
        await E("() => { SkretchFeatures.openItem(Library.get ? Library.get('mesa-centro') || Library.items.find(i => i.mount !== 'wall') : Library.items[0]); }"); await pg.click('#libPlace'); await wait(400); await E('() => { __h.type = "pen"; }'); await tap([2, 2.95, 1.2])
        it = await E('() => { const m = __h.m(), i = m.inst[m.inst.length - 1]; return [m.defs[i.def].gen, i.T[13]]; }'); rec('C21 a mobília pousa no chão do 1.º andar', abs(it[1] - 2.95) < 1e-6, it); await pg.click('#placeDone') if await pg.is_visible('#placeDone') else None; await wait()

        # ---------- paredes que mudam ----------
        await pg.click('.lvbox [data-lv="0"]'); await wait(400); a0 = await E('() => __h.gen("telhado")[0].p.sig'); w = await E('() => { const K = SkretchApp.K, m = __h.m(); return K.levels.exterior(m, 0).map(i => K.sw.info(m, i)).filter(q => Math.abs(q.dir[0]) > .9).sort((a, b) => b.a[1] - a.a[1])[0]; }')
        await E('id => { const A = SkretchApp, b = A.snapJ(), m = Object.assign({}, A.model), r = A.K.sw.move(m, id, (m.w.n[m.w.s[id].b][0] > m.w.n[m.w.s[id].a][0] ? -1 : 1) * 0.5, {force: true}); if (!r.ok) throw Error(r.reason); A.model = m; A.lastOp = null; A.commit(b); A.rebuild(); A.emit("wall:edit", {what: "move"}); }', w['id']); await wait(500)
        rec('C22 mover a parede de baixo propõe mover a de cima', await pg.inner_text('#snackAct') == 'Mover também', await pg.inner_text('#snackTx')); await pg.click('#snackAct'); await wait(500)
        z = await E('() => { const K = SkretchApp.K, m = __h.m(), f = y => Math.max(...K.levels.outlines(m, y).flat().map(p => -p[1])); return [f(0), f(2.95)]; }'); rec('C23 ficam outra vez alinhadas e o telhado acompanha', abs(z[0] - z[1]) < 1e-6 and await E('() => __h.gen("telhado")[0].p.sig') != a0 and not await E('() => __h.roof().err'), z)

        # ---------- lados do telhado e varanda, com o dedo ----------
        await E('() => { __h.type = "touch"; SkretchFeatures.set("fingerDrawsWithPen", true); }'); await pg.click('.lvbox [data-lv="tudo"]'); await wait(); await E('() => SkretchHouse.select(__h.roof().inst)'); await wait(); await pg.click('#houseCard [data-act=edit]'); await wait(400); await pg.click('[data-tab=b]'); await wait(200)
        await pg.click('[data-side="0:1"]', force=True) ; await wait(400); rec('C24 trocar um lado para empena', await E('() => __h.gen("telhado")[0].p.planes') == 3); await shot('8-lados'); await pg.click('[data-act=ok]'); await wait(400); await pg.click('#houseCard [data-act=close]')
        taps[0] = 0; await click('[data-group=house]'); await click('[data-tool=rail]'); await shot('9-varanda'); v = await E('() => [SkretchHouse.panel.ok, SkretchHouse.panel.T && SkretchHouse.panel.T.slice(), SkretchHouse.panel.why]'); rec('C25 a varanda propõe-se numa fachada do 1.º andar', v[0] and abs(v[1][13] - 2.95) < 1e-6, v[2])
        n = await E('() => { const T = SkretchHouse.panel.T; return [T[12] + T[0] * 1.2, 2.95, T[14] + T[2] * 1.2]; }'); await drag([v[1][12], 2.95, v[1][14]], n); v2 = await E('() => SkretchHouse.panel.T.slice()'); rec('C26 arrasta-se ao longo da parede com o dedo', abs(v2[12] - v[1][12]) + abs(v2[14] - v[1][14]) > 0.4, [round(v2[12], 2), round(v2[14], 2)])
        await click('[data-act=ok]'); rec('C27 varanda feita (%d toques), com porta-janela' % taps[0], taps[0] < 5 and await E('() => __h.gen("varanda").length === 1 && __h.m().inst.some(i => __h.m().defs[i.def].gen === "porta-janela" && i.opening)')); await pg.click('#houseCard [data-act=close]'); await E('() => SkretchApp.setView("iso")'); await shot('10-casa-final')

        # ---------- cancelar, anular, voltar a abrir ----------
        j = await J(); await pg.click('[data-group=house]'); await pg.click('[data-tool=roof]'); await wait(); await pg.click('.hc [data-v=mansarda]'); await wait(200); await pg.click('[data-act=cancel]'); await wait(300); rec('C28 cancelar deixa tudo igual', await J() == j)
        steps = 0
        while not await E('() => document.getElementById("undo").disabled') and steps < 60: await pg.click('#undo'); await wait(60); steps += 1; 
        rec('C29 anular até ao início', await E('() => __h.m().v.length') == 0, steps)
        for _ in range(steps): await pg.click('#redo'); await wait(60)
        rec('C30 refazer tudo dá o mesmo modelo, byte a byte', await J() == j, len(j)); await wait(1200)
        await pg.reload(); await wait(1500); rec('C31 fechar e abrir: a casa está lá', await E('() => __h.m().levels.length === 2 && !!__h.roof() && __h.gen("escada").length === 1'))
        k = await E('() => { const K = SkretchApp.K, m = JSON.parse(JSON.stringify(__h.m())), a = JSON.stringify(m); K.levels.sync(m); return a === JSON.stringify(m); }'); rec('C32 nada por acertar depois de abrir', k)
        rec('C33 sem erros na consola', not errs, errs[:3]); await b.close()
    print('\n%d/%d' % (sum(RES), len(RES))); sys.exit(0 if all(RES) else 1)
asyncio.run(main())
