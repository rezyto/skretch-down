#!/usr/bin/env python3
"""Bench de fluidez da interface (R-14).
Constrói a casa mobilada (divisão 12×12 com janela, porta, chão, rodapé e 40 objetos) só pela interface,
mais uma caixa de 2×2×1 para o push/pull, e mede 60 movimentos da caneta/dedo em:
  push  — arrastar o push/pull no topo da caixa
  face  — Mover uma face (lado da caixa)
  inst  — Mover um objeto (sofá)
  orbit — rodar a vista com um dedo
Medida principal: tempo de JS da app por movimento (handler do pointermove + callbacks de requestAnimationFrame,
que incluem o rebuild, MENOS o tempo dentro de renderer.render, medido à parte), com 1 frame entre movimentos (sem juntar
movimentos: é o pior caso). Também o tempo total do fio principal (CDP TaskDuration: inclui estilos, layout, GC e
a medição em si, ~1 ms) e o tempo de relógio (inclui o processo da GPU em SwiftShader, que no telemóvel é a GPU).
Uso: python3 tests/perf/ui-bench.py [caminho/para/src/index.html] [--json saida.json] [--shot casa.png] [--reps 3]
Requer: playwright (python), /usr/bin/google-chrome e /home/claude/exam/run_exam.py (sessão e gestos).
"""
import asyncio, sys, os, json, time, statistics
args = sys.argv[1:]
APP = next((a for a in args if a.endswith('.html')), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'index.html'))
APP = os.path.abspath(APP)
OUT = args[args.index('--json') + 1] if '--json' in args else None
SHOT = args[args.index('--shot') + 1] if '--shot' in args else None
sys.argv = ['x', APP, '/tmp/ui_bench_tmp']
sys.path.insert(0, '/home/claude/exam')
import run_exam as R
from playwright.async_api import async_playwright

N = 60
REPS = int(args[args.index('--reps') + 1]) if '--reps' in args else 3
# mede o tempo de renderer.render à parte (o mesmo antes e depois; em SwiftShader inclui esperas pela GPU por software):
# quando o three.min.js cria window.THREE, THREE.WebGLRenderer passa a ser embrulhado ao ser atribuído
RENDER_HOOK = r"""
(() => { let T; window.__renderMs = 0;
  const wrap = R => { const W = function (...a) { const r = new R(...a), f = r.render;
      r.render = function (...b) { const t = performance.now(); try { return f.apply(this, b); } finally { window.__renderMs += performance.now() - t; } }; return r; };
    W.prototype = R.prototype; return W; };
  Object.defineProperty(window, 'THREE', {configurable: true, get() { return T; },
    set(x) { T = x; let R; Object.defineProperty(x, 'WebGLRenderer', {configurable: true, enumerable: true, get() { return R; }, set(v) { R = wrap(v); }}); }});
})();
"""
R.HELPERS = R.HELPERS + RENDER_HOOK
INSTR = r"""() => {
  if (window.__pb) return;
  const raf0 = window.requestAnimationFrame.bind(window); window.__raf0 = raf0;
  const pb = window.__pb = {busy: 0, t0: 0};
  window.requestAnimationFrame = cb => raf0(t => { const a = performance.now(); try { cb(t); } finally { pb.busy += performance.now() - a; } });
  addEventListener('pointermove', () => { pb.t0 = performance.now(); }, true);
  addEventListener('pointermove', () => { pb.busy += performance.now() - pb.t0; }, false);
}"""
FRAME = "() => new Promise(r => window.__raf0(() => window.__raf0(() => r())))"

async def pick(s, cat, item):
    await s.tool('library'); await s.pg.wait_for_timeout(200)
    await s.pg.tap(f'#libCats [data-cat="{cat}"]'); await s.pg.wait_for_timeout(100)
    await s.pg.tap(f'#libGrid [data-item="{item}"]'); await s.pg.wait_for_timeout(200)
    await s.pg.tap('#libPlace'); await s.pg.wait_for_timeout(150)

async def build_house(s):
    await s.tool('wall'); await s.pen_tap_world((0, 0, 0))
    await s.pg.tap('#locks button[data-lock="0"]'); await s.vcb('12')
    await s.pg.tap('#locks button[data-lock="1"]'); await s.vcb('-12')
    await s.pg.tap('#locks button[data-lock="0"]'); await s.vcb('-12')
    await s.pg.evaluate('__casa.fit()'); await s.pg.wait_for_timeout(300)
    await s.pen_tap_world((0, 0, 0)); await s.pg.wait_for_timeout(200)
    await s.pg.evaluate('__casa.setView("iso")'); await s.pg.wait_for_timeout(400)
    await pick(s, 'janelas', 'janela-batente-2'); await s.pen_tap_world((4, 1.5, 0.075))
    await pick(s, 'portas', 'porta-simples'); await s.pen_tap_world((8, 1.0, 0.075))
    await s.tool('select')
    placed = [('sofas', 'sofa-3', (6, 0, -6)), ('mesas', 'mesa-jantar', (3, 0, -3)), ('cadeiras', 'cadeira-jantar', (2, 0, -9)),
              ('quartos', 'cama-casal', (9, 0, -9)), ('armarios', 'roupeiro', (10, 0, -3)), ('armarios', 'estante', (2, 0, -6))]
    cats = await s.ev("Library.items.reduce((o,i)=>(o[i.id]=i.cat,o),{})")
    for _, item, p in placed:
        if item not in cats: continue
        await pick(s, cats[item], item); await s.pen_tap_world(p); await s.tool('select')
    await s.tool('floor'); await s.pg.wait_for_timeout(150); await s.pen_tap_world((3, 0, -9))
    await s.tool('skirt'); await s.pen_tap_world((3, 0, -9)); await s.tool('select')
    # completar até 40 objetos com cópias (mesmas definições, como o «Copiar» da app) numa grelha dentro da divisão
    await s.ev("""() => { const c = __casa, m = c.model, K = c.K;
      const src = m.inst.filter(i => { const d = m.defs[i.def]; return d && !d.cut && d.gen !== 'skirting'; });
      let k = 0; while (m.inst.length < 40) { const it = src[k % src.length]; const x = 1.5 + (k % 6) * 1.8, z = -1.5 - Math.floor(k / 6) * 1.6;
        const T = it.T.slice(); T[12] = x; T[14] = z; K.place(m, it.def, T); k++; }
      c.rebuild(); }""")
    # caixa para o push/pull, fora da casa
    await s.rect_typed((14, 0, -2), '2;2')
    c = await s.ev("""() => { const m = __casa.model, K = __casa.K; const f = m.f.filter(f => f.o.every(i => Math.abs(m.v[i][1]) < 1e-9 && m.v[i][0] > 13)).pop();
      const P = f.o.map(i => m.v[i]); return [P.reduce((a, p) => a + p[0], 0) / P.length, 0, P.reduce((a, p) => a + p[2], 0) / P.length]; }""")
    await s.push_typed(c, '1')
    await s.tool('select')
    return c
    await s.pg.evaluate("(()=>{const c=__casa.camera,t=__casa.target;t.set(8,0,-5);c.position.set(8+11,13,-5+13);})()"); await s.pg.wait_for_timeout(400)

async def cam(s, t, p):
    await s.ev(f"(()=>{{const c=__casa.camera,t=__casa.target;t.set({t[0]},{t[1]},{t[2]});c.position.set({p[0]},{p[1]},{p[2]});}})()")
    await s.ev('window.SkretchApp.req()'); await s.pg.wait_for_timeout(250)

async def hist_len(s):
    # n.º de vértices, faces e objetos: muda se o Desfazer for longe demais
    return await s.ev('(()=>{const m=__casa.model;return m.v.length*1e6+m.f.length*1e3+m.inst.length})()')

async def undo_to(s, n0):
    # desfaz o passo medido; se ele não entrou no histórico, o Desfazer apanhou a casa/caixa e o Refazer repõe-na
    await s.ev('window.SkretchApp.undo()')
    if await hist_len(s) != n0: await s.ev('window.SkretchApp.redo()')

async def task_dur(s):
    r = await s.cdp.send('Performance.getMetrics')
    return next(x['value'] for x in r['metrics'] if x['name'] == 'TaskDuration')

async def measure(s, name, start, gen, finger=False):
    """start(): prepara; gen: lista de N pontos de ecrã; devolve ms/movimento"""
    per, wall, task, rend = [], [], [], []
    first = gen[0]
    if finger: await s.d.touch('touchStart', [(1, first)])
    else: await s.d.pen_hover(*first); await s.d.pen_down(*first)
    await s.pg.wait_for_timeout(120)
    for (x, y) in gen[1:]:
        td0 = await task_dur(s); b0, r0 = await s.ev('[__pb.busy, __renderMs]'); t0 = time.perf_counter()
        if finger: await s.d.touch('touchMove', [(1, (x, y))])
        else: await s.d.pen_move(x, y)
        await s.ev(FRAME)
        wall.append((time.perf_counter() - t0) * 1000); b1, r1 = await s.ev('[__pb.busy, __renderMs]'); per.append(b1 - b0 - (r1 - r0)); rend.append(r1 - r0); task.append((await task_dur(s) - td0) * 1000)
    if finger: await s.d.touch('touchEnd', [])
    else: await s.d.pen_up(*gen[-1])
    await s.pg.wait_for_timeout(200)
    r = {'cpu_mean': statistics.mean(per), 'cpu_median': statistics.median(per), 'cpu_p90': sorted(per)[int(len(per) * 0.9)],
         'render_mean': statistics.mean(rend), 'render_median': statistics.median(rend), 'task_mean': statistics.mean(task), 'wall_mean': statistics.mean(wall), 'n': len(per)}
    print(f"{name:6s} app (JS sem render): média {r['cpu_mean']:6.2f} ms  mediana {r['cpu_median']:6.2f}  p90 {r['cpu_p90']:6.2f} | render {r['render_median']:6.2f} ms | fio principal {r['task_mean']:6.1f} ms | relógio {r['wall_mean']:6.1f} ms", flush=True)
    return r

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=R.CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        s = await R.S(b, R.PHONE).open()
        errs = []; s.pg.on('pageerror', lambda e: errs.append(str(e)))
        bc = await build_house(s)
        m = await s.model()
        print(f"casa: {len(m['v'])} vértices, {len(m['f'])} faces, {len(m['inst'])} objetos, JSON {len(json.dumps(m)) / 1024:.0f} KB", flush=True)
        if SHOT: await s.pg.screenshot(path=SHOT)
        await s.ev(INSTR); await s.cdp.send('Performance.enable')
        res = {k: [] for k in ('push', 'face', 'inst', 'orbit')}
        n0 = await hist_len(s)
        for rep in range(REPS):
            print(f'-- ronda {rep + 1}/{REPS}', flush=True)
            # push/pull: topo da caixa, vista de perto (passo de 5 cm), arrastar para cima: quase todos os movimentos mudam a distância
            await cam(s, (bc[0], 0.5, bc[2]), (bc[0] + 4, 3.5, bc[2] + 5))
            await s.tool('push')
            x, y, _ = await s.proj((bc[0], 1, bc[2]))
            res['push'].append(await measure(s, 'push', None, [(x, y - i * 4) for i in range(N + 1)]))
            await s.ev('__casa.setTool("select")'); await undo_to(s, n0)
            # mover face: lado da caixa (x = máximo), para a direita
            await s.tool('move')
            x, y, _ = await s.proj((bc[0] + 1, 0.5, bc[2]))
            res['face'].append(await measure(s, 'face', None, [(x + i * 1.5, y + i * 0.3) for i in range(N + 1)]))
            await undo_to(s, n0)
            await cam(s, (8, 0, -5), (19, 13, 8))
            # mover objeto: o sofá
            sofa = await s.ev("""() => { const m = __casa.model, it = m.inst.find(i => (m.defs[i.def] || {}).gen === 'sofa-3'); const b = __casa.K.instBox(m, it.id); return [(b[0][0]+b[1][0])/2, b[1][1]*0.8, (b[0][2]+b[1][2])/2]; }""")
            await s.tool('move'); x, y, _ = await s.proj(sofa)
            res['inst'].append(await measure(s, 'inst', None, [(x - i * 1.2, y + i * 0.6) for i in range(N + 1)]))
            await undo_to(s, n0)
            # rodar a vista: um dedo (e repor a câmara)
            await s.tool('select')
            res['orbit'].append(await measure(s, 'orbit', None, [(200 + i * 2, 500 + i * 0.5) for i in range(N + 1)], finger=True))
        print(f'== resumo (mediana das {REPS} rondas da mediana por movimento)')
        summ = {}
        for k, L in res.items():
            summ[k] = {'app_ms': statistics.median([r['cpu_median'] for r in L]), 'app_mean_ms': statistics.median([r['cpu_mean'] for r in L]), 'render_ms': statistics.median([r['render_median'] for r in L])}
            print(f"{k:6s} app {summ[k]['app_ms']:6.2f} ms (média {summ[k]['app_mean_ms']:6.2f}) | render {summ[k]['render_ms']:6.2f} ms")
        res['summary'] = summ
        print('erros:', errs or 'nenhum')
        res['errors'] = errs; res['model'] = {'v': len(m['v']), 'f': len(m['f']), 'inst': len(m['inst'])}
        if OUT: json.dump(res, open(OUT, 'w'), indent=1)
        await b.close()

asyncio.run(main())
