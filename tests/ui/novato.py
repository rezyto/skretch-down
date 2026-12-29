#!/usr/bin/env python3
"""«Robô novato» da v0.5: desenha e mexe em paredes como uma pessoa sem prática, com eventos de caneta e de dedo a sério (CDP).

Uso: python3 tests/ui/novato.py [repetições=1] [filtro] [--shots pasta]
Caneta e dedo com tremor de ±4 px, pausas, ecrã 412×915 (dpr 2), vista de cima e 3D. Cada cenário confirma o MODELO (K.sw.info /
K.sw.rooms), nunca só o ecrã, e conta os toques. Antes de carregar num controlo verifica com elementFromPoint que nada o tapa.
"""
import asyncio, math, os, random, sys, time, traceback
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, '..', '..', 'src', 'index.html')
ARGS = [a for a in sys.argv[1:]]
SH = None
if '--shots' in ARGS: i = ARGS.index('--shots'); SH = ARGS[i + 1]; del ARGS[i:i + 2]; os.makedirs(SH, exist_ok=True)
if '--app' in ARGS: i = ARGS.index('--app'); APP = ARGS[i + 1]; del ARGS[i:i + 2]
APP = os.path.abspath(APP)
REPS = int(ARGS[0]) if ARGS and ARGS[0].isdigit() else 1
FILT = next((a for a in ARGS if not a.isdigit()), '')
CHROME = '/usr/bin/google-chrome'
J = 4

JS = r"""
window.__n = {
  proj(p) { const s = SkretchApp.scr(p); return [s.x, s.y]; },
  walls() { const K = Kernel, m = __casa.model, sw = m.w ? m.w.s : {}; return Object.keys(sw).map(id => { const i = K.sw.info(m, id); return {id, a: i.a, b: i.b, len: i.len, lenL: i.lenL, lenR: i.lenR, h: i.h, t: i.t, op: (i.openings || []).length}; }); },
  rooms() { return (Kernel.sw.rooms(__casa.model) || []).map(r => ({name: r.name, area: r.area, center: r.center})); },
  top(sel) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return 'não existe ' + sel; const r = e.getBoundingClientRect(); if (!r.width) return 'invisível ' + sel;
    const x = r.left + r.width / 2, y = r.top + r.height / 2, t = document.elementFromPoint(x, y); if (t && (e.contains(t) || t.contains(e) && t !== document.body && t.id !== 'stage' && t.id !== 'app' && t.id !== 'wallOv')) return [x, y, r.width, r.height]; return 'tapado ' + sel + ' por ' + (t && (t.id || t.className || t.tagName)) + ' @' + Math.round(x) + ',' + Math.round(y); },
  // todos os controlos à vista (doca, faixa, pegas, cotas, menu): algum está tapado, fora do ecrã ou é pequeno demais?
  covered() { const bad = [], sel = '#dock button, #strip .page button, #toolStrip.show button, #vcbRow button, #vcbIn, #rail button, header button, .wh, .wlab, .wcard.show button';
    document.querySelectorAll(sel).forEach(e => { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return;
      const pg = e.closest('#strip'); if (pg) { const s = pg.getBoundingClientRect(); if (r.left < s.left - 2 || r.right > s.right + 2) return; } if (e.disabled) return;
      const op = e.closest('#opts'); if (op) { const s = op.getBoundingClientRect(), c = r.left + r.width / 2; if (c < s.left || c > s.right - 14) return; }   // a linha das opções desliza
      const mini = e.closest('.mini'); if (mini) { const s = mini.getBoundingClientRect(); if (r.left < s.left || r.right > s.right) return; }
      const x = r.left + r.width / 2, y = r.top + r.height / 2, nm = (e.id || e.dataset.act || e.dataset.h || e.dataset.tool || e.dataset.ts || e.textContent.trim() || e.className); if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) { bad.push('fora: ' + nm); return; }
      const t = document.elementFromPoint(x, y); if (!t || !(e.contains(t) || t.contains(e))) bad.push(nm + ' ← ' + (t && (t.dataset.h || t.id || t.className.baseVal || t.className || t.tagName)));
      if (e.matches('.wh, .wcard.show button, #toolStrip button') && (r.width < 43.5 || r.height < 43.5)) bad.push('pequeno: ' + nm + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); });
    return bad; }
};
"""


class Bot:
    """Uma pessoa: kind = 'pen' ou 'touch'."""
    def __init__(self, pg, cdp, rnd, kind): self.pg, self.cdp, self.r, self.kind, self.taps, self.last = pg, cdp, rnd, kind, 0, None
    def jit(self, x, y): return x + self.r.uniform(-J, J), y + self.r.uniform(-J, J)
    async def wait(self, ms): await self.pg.wait_for_timeout(ms)
    async def ev(self, js, a=None): return await self.pg.evaluate(js, a)
    async def _pen(self, typ, x, y, buttons=0, button='none'):
        p = {'type': typ, 'x': float(x), 'y': float(y), 'pointerType': 'pen', 'buttons': buttons, 'button': button}
        if typ != 'mouseMoved': p['clickCount'] = 1
        await self.cdp.send('Input.dispatchMouseEvent', p); self.last = (x, y)
    async def _touch(self, typ, pts): await self.cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [{'x': float(x), 'y': float(y), 'id': i} for i, x, y in pts]})
    async def down(self, x, y): await (self._pen('mousePressed', x, y, 1, 'left') if self.kind == 'pen' else self._touch('touchStart', [(1, x, y)]))
    async def move(self, x, y): await (self._pen('mouseMoved', x, y, 1, 'left') if self.kind == 'pen' else self._touch('touchMove', [(1, x, y)]))
    async def up(self, x, y): await (self._pen('mouseReleased', x, y, 0, 'left') if self.kind == 'pen' else self._touch('touchEnd', []))
    async def hover(self, x, y, n=6, ms=12):
        if self.kind != 'pen': return
        x0, y0 = self.last or (x - 30, y + 20)
        for i in range(1, n + 1): await self._pen('mouseMoved', x0 + (x - x0) * i / n, y0 + (y - y0) * i / n); await self.wait(ms)
    async def dwell(self, x, y, ms=260):
        await self.hover(x, y)
        for _ in range(int(ms / 40)): await self._pen('mouseMoved', x + self.r.uniform(-2, 2), y + self.r.uniform(-2, 2)); await self.wait(40)
    async def tapxy(self, x, y, jitter=True):
        x, y = self.jit(x, y) if jitter else (x, y); await self.hover(x, y)
        await self.down(x, y); await self.wait(self.r.randint(30, 110))
        if jitter: x, y = x + self.r.uniform(-2.5, 2.5), y + self.r.uniform(-2.5, 2.5); await self.move(x, y)
        await self.up(x, y); self.taps += 1; await self.wait(self.r.randint(160, 420))
    async def dragxy(self, a, b, jitter=True, up=True, n=14):
        (x0, y0), (x1, y1) = (self.jit(*a), self.jit(*b)) if jitter else (a, b)
        await self.hover(x0, y0); await self.down(x0, y0); await self.wait(self.r.randint(20, 120))
        for i in range(1, n + 1):
            t = i / n; w = self.r.uniform(-2.5, 2.5) if jitter and i < n else 0; await self.move(x0 + (x1 - x0) * t + w, y0 + (y1 - y0) * t - w); await self.wait(14)
        await self.wait(self.r.randint(20, 160))
        if up: await self.up(x1, y1); self.taps += 1; await self.wait(self.r.randint(180, 420))
        return x1, y1
    async def still(self):   # espera que a vista pare
        q = None; await self.ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,400))))')
        for _ in range(40):
            c = await self.ev('__casa.camera.position.toArray().join()')
            if c == q: return
            q = c; await self.wait(60)
    async def P(self, p): return await self.ev('p=>__n.proj(p)', list(p))
    async def tap(self, p): await self.tapxy(*await self.P(p))
    async def drag(self, a, b, **k): return await self.dragxy(await self.P(a), await self.P(b), **k)
    async def btn(self, sel, wait=140):
        q = None
        for _ in range(12):
            q = await self.ev('s=>__n.top(s)', sel)
            if isinstance(q, list): break
            await self.wait(60)
        if not isinstance(q, list) and await self.ev("s=>!!document.querySelector(s)?.closest('#opts, .mini')", sel): await self.ev("s=>document.querySelector(s).scrollIntoView({inline:'center',block:'nearest'})", sel); self.taps += 1; await self.wait(200); q = await self.ev('s=>__n.top(s)', sel)   # desliza a linha
        assert isinstance(q, list), q
        x, y = q[0] + self.r.uniform(-3, 3), q[1] + self.r.uniform(-3, 3)
        k = self.kind
        if k == 'pen': await self.hover(x, y, 4, 8)
        await self.down(x, y); await self.wait(50); await self.up(x, y); self.taps += 1; await self.wait(wait)
    async def tool(self, t):
        g = {'wall': 'draw', 'line': 'draw', 'rect': 'draw', 'tape': 'draw', 'push': 'edit', 'move': 'edit', 'erase': 'edit', 'floor': 'finish'}.get(t)
        if g and not isinstance(await self.ev('s=>__n.top(s)', f'#strip [data-tool="{t}"]'), list): await self.btn(f'#dock [data-group="{g}"]', 900)
        if await self.ev('__casa.tool') != t or await self.ev("document.documentElement.classList.contains('isEmpty')"): await self.btn(f'#tools [data-tool="{t}"]', 120)
        await self.wait(120); await self.still()
    async def keys(self, txt):   # teclado de medidas novo
        await self.wait(400)   # a folha acaba de subir
        for c in txt: await self.btn(f'#wallPad [data-k="{"×" if c == "x" else c}"]', 40)
        await self.btn('#kpNext', 260)
    async def vcb(self, txt, box=True):   # caixa de medidas de baixo
        if box: await self.btn('#vcbIn', 200)
        for c in txt: await self.btn(f'#padGrid [data-key="{c}"]', 40)
        await self.btn('#padGrid [data-key="Enter"]', 300)
    async def walls(self): return await self.ev('__n.walls()')
    async def rooms(self): return await self.ev('__n.rooms()')
    async def free(self, what): await self.wait(320); bad = await self.ev('__n.covered()'); assert not bad, what + ': ' + '; '.join(bad[:4])
    async def undo_n(self): return await self.ev("(()=>{let n=0; const A=SkretchApp; while(!document.getElementById('undo').disabled&&n<60){A.undo(); n++} return n})()")


def near(a, b, tol=2e-3): return abs(a - b) <= tol
def wall_at(W, a, b, tol=0.012):
    d = lambda p, q: max(abs(p[0] - q[0]), abs(p[1] - q[1])) < tol
    return next((w for w in W if (d(w['a'], a) and d(w['b'], b)) or (d(w['a'], b) and d(w['b'], a))), None)
ROOM = [(0, 0), (4, 0), (4, -3), (0, -3)]
MK = """o=>{const A=SkretchApp,b=A.snapJ(); Kernel.sw.addPath(A.model,o.pts,{t:.15,h:2.7,al:'center',y:0},o.closed!==false); A.commit(b); A.rebuild(); A.planMode||0; __casa.setView(o.view||'iso');}"""
async def room(B, view='iso', pts=ROOM, closed=True): await B.ev(MK, {'pts': [list(p) for p in pts], 'closed': closed, 'view': view}); await B.wait(300); await B.still()
g = lambda p, y=0: (p[0], y, p[1])
async def shape_ok(B, n=4, area=11.0):
    W = await B.walls(); R = await B.rooms(); assert len(W) == n, f'{len(W)} paredes em vez de {n}: {[(w["a"], w["b"]) for w in W]}'
    assert len(R) == 1 and near(R[0]['area'], area, 0.02), f'divisão: {R}'; return W


# ------------------------------------------------------------------------------------------------ cenários
async def s_arrastos(B):
    await B.tool('wall'); P = [(-2, 1.5), (2, 1.5), (2, -1.5), (-2, -1.5)]
    for i in range(4): await B.drag(g(P[i]), g(P[(i + 1) % 4]))
    await B.wait(700); await shape_ok(B, 4, 3.85 * 2.85); n = await B.undo_n(); assert n == 4, f'{n} passos de anular'
async def s_toques(B):
    await B.tool('wall'); P = [(-2, 1.5), (2, 1.5), (2, -1.5), (-2, -1.5), (-2, 1.5)]
    for p in P: await B.tap(g(p))
    await B.wait(700); await shape_ok(B, 4, 3.85 * 2.85); assert await B.ev('SkretchApp.st===null'), 'a corrente devia acabar ao fechar'
async def s_misto(B):
    await B.tool('wall'); await B.tap(g((-2, 1.5))); await B.tap(g((2, 1.5))); await B.drag(g((2, 1.5)), g((2, -1.5))); await B.drag(g((2, -1.5)), g((-2, -1.5))); await B.tap(g((-2, -1.5))); await B.tap(g((-2, 1.5)))
    await B.wait(500); await shape_ok(B, 4, 3.85 * 2.85)
async def s_separadas(B):
    await B.tool('wall'); await B.drag(g((-2, 1.5)), g((2, 1.5))); await B.drag(g((-2, -2)), g((1, -2)))
    W = await B.walls(); assert len(W) == 2 and wall_at(W, (-2, 1.5), (2, 1.5)) and wall_at(W, (-2, -2), (1, -2)), W
    st = await B.ev('SkretchApp.st'); assert st is None, 'ficou uma corrente pendente'
async def s_duplo(B):
    await B.tool('wall'); await B.tap(g((-2, 1))); await B.tap(g((2, 1))); x, y = await B.P(g((2, 1)))
    await B.wait(500); L = []   # sem esperar pela resposta: num computador lento o próprio robô demorava mais do que um toque duplo
    for _ in range(2): L.append(asyncio.ensure_future(B.down(x, y))); await asyncio.sleep(.03); L.append(asyncio.ensure_future(B.up(x, y))); await asyncio.sleep(.06)
    await asyncio.gather(*L)
    await B.wait(500)
    assert await B.ev('SkretchApp.st===null'), 'toque duplo não acabou'; W = await B.walls(); assert len(W) == 1, W
    await B.wait(1300); await B.still(); await B.drag(g((-1, -2)), g((1, -2))); assert len(await B.walls()) == 2
async def s_divisoria(B):
    await room(B, 'plan'); await B.tool('wall'); await B.drag(g((2, 0)), g((2, -3)))
    await B.wait(300); R = await B.rooms(); W = await B.walls(); assert len(R) == 2 and wall_at(W, (2, 0), (2, -3)), (R, [(w['a'], w['b']) for w in W])
async def s_sala(B):
    await B.tool('wall'); await B.btn('#toolStrip [data-ts=room]'); await B.drag(g((-2, 1.5)), g((2, -1.5))); await B.wait(700)
    await shape_ok(B, 4, 12.0); assert await B.undo_n() == 1
async def s_sala_medidas(B):
    await B.tool('wall'); await B.btn('#toolStrip [data-ts=room]'); await B.drag(g((-2, 1.5)), g((2, -1.5))); await B.wait(1500); await B.still()
    await B.free('Divisão'); await B.btn('#wallOv .wlab >> nth=0'.split(' >>')[0], 300); await B.keys('4,2'); await B.wait(300); R = await B.rooms(); assert near(R[0]['area'], 4.2 * 3, 0.01), R
async def s_comprimento(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); await B.free('parede selecionada')
    await B.btn('#wallCard [data-act=dims]'); await B.free('Medidas'); q = await B.ev("[...document.querySelectorAll('#wallCard .wc-r')].map(e=>[e.dataset.act,e.innerText])")
    act = next(a for a, t in q if 'dentro' in t); await B.btn(f'#wallCard [data-act={act}]', 350); await B.keys('4,20')
    W = await B.walls(); L = [w for w in W if near(w['lenL'], 4.2) or near(w['lenR'], 4.2)]; R = await B.rooms(); assert len(L) == 2 and near(R[0]['area'], 4.2 * 2.85, 0.01), (R, W)
async def s_cota(B):
    await room(B, 'plan'); await B.tool('select'); await B.tap(g((2, 0), 2.7)); await B.free('planta')
    k = await B.ev("[...document.querySelectorAll('.wlab')].find(e=>/dentro/.test(e.innerText)).dataset.h"); await B.btn(f'.wlab[data-h={k}]', 350); await B.keys('4,20')
    R = await B.rooms(); assert near(R[0]['area'], 4.2 * 2.85, 0.01), R
async def s_logo(B):   # escrever a medida logo depois de desenhar: a caneta passa por cima do desenho até à caixa
    await B.tool('wall'); await B.tap(g((-2, 1))); await B.tap(g((2.2, 1))); await B.vcb('4,20'); W = await B.walls(); assert len(W) == 1 and near(W[0]['len'], 4.2), W
    await B.tool('select'); await B.tool('wall'); await B.drag(g((-2, -1)), g((1, -1))); await B.vcb('2,85'); W = await B.walls(); assert len(W) == 2 and any(near(w['len'], 2.85) for w in W), W
async def s_empurrar(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); await B.wait(200)
    a = await B.P((2, 0, 0.0)); b = await B.P((2, 0, 1.0)); q = await B.ev("__n.top('.wh-push')"); assert isinstance(q, list), q
    ex, ey = B.r.uniform(-J, J), B.r.uniform(-J, J)
    await B.dragxy((q[0] + ex, q[1] + ey), (q[0] + ex + b[0] - a[0], q[1] + ey + b[1] - a[1]), jitter=False); W = await B.walls(); R = await B.rooms()
    assert all(near(w['t'], .15) for w in W) and near(R[0]['area'], 3.85 * 3.85, 0.02), (R, [(w['a'], w['b']) for w in W]); await B.free('depois de empurrar')
async def s_empurrar_planta(B):
    await room(B, 'plan'); await B.tool('select'); await B.tap(g((4, -1.5), 2.7)); a = await B.P((4, 2.7, -1.5)); b = await B.P((5, 2.7, -1.5)); q = await B.ev("__n.top('.wh-push')"); assert isinstance(q, list), q
    a0, b0 = await B.P((4, 0, -1.5)), await B.P((5, 0, -1.5)); await B.dragxy((q[0], q[1]), (q[0] + b0[0] - a0[0], q[1] + b0[1] - a0[1]), jitter=False)
    R = await B.rooms(); assert near(R[0]['area'], 4.85 * 2.85, 0.02), R
async def s_apagar(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); await B.btn('#wallCard [data-act=del]', 300); W = await B.walls(); assert len(W) == 3 and not wall_at(W, (0, 0), (4, 0)), W
    await B.btn('#undo', 300); await shape_ok(B, 4, 3.85 * 2.85); await B.tool('erase'); await B.tap((2, 1.3, 0.075)); assert len(await B.walls()) == 3
async def s_espessura(B):
    await room(B); await B.tool('wall'); await B.btn('#toolStrip [data-ts=t]'); await B.btn('.ts-pop [data-v="0.25"]'); await B.btn('#toolStrip [data-ts=t]'); await B.btn('.ts-pop [data-v=all]', 300)
    W = await B.walls(); assert all(near(w['t'], .25) for w in W) and len(W) == 4, W
async def s_janela(B):
    await room(B); await B.tool('select'); await B.tap((1.4, 1.3, 0.075)); await B.btn('#wallCard [data-act=window]', 500); W = await B.walls(); assert sum(w['op'] for w in W) == 1, W
    await B.ev("document.getElementById('instClose').click()"); await B.wait(150); await B.tap((3.3, 1.3, 0.075)); await B.wait(200); await B.free('com janela')
    a, b = await B.P((4, 0, 0)), await B.P((5, 0, 0)); q = await B.ev("(()=>{const e=[...document.querySelectorAll('.wh-a,.wh-b')].sort((p,q)=>q.getBoundingClientRect().x-p.getBoundingClientRect().x)[0].getBoundingClientRect(); return [e.x+24,e.y+24]})()")
    await B.dragxy(q, (q[0] + b[0] - a[0], q[1] + b[1] - a[1]), jitter=False); W = await B.walls(); R = await B.rooms(); it = await B.ev("(()=>{const i=__casa.model.inst[0]; return [i.T[12],i.T[14]]})()")
    assert near(R[0]['area'], 4.85 * 2.85, 0.02) and sum(w['op'] for w in W) == 1 and abs(it[0] - 1.4) < 0.15, (R, W, it)
async def s_segundo_dedo(B):   # 2.º dedo a meio do desenho: o que está feito fica, a corrente continua
    await B.tool('wall'); await B.tap(g((-2, 1))); await B.tap(g((2, 1))); assert len(await B.walls()) == 1
    x, y = await B.P(g((1.6, -.4))); c = 206, 330   # os dedos andam pouco: o ponto seguinte continua no ecrã
    if B.kind == 'touch':
        await B._touch('touchStart', [(1, x, y)]); await B.wait(40); await B._touch('touchMove', [(1, x - 30, y - 30)]); await B.wait(40)
    else: await B._touch('touchStart', [(1, *c)]); x, y = c
    await B._touch('touchStart', [(1, x - 30, y - 30), (2, x - 120, y - 60)]); await B.wait(40)
    for i in range(6): await B._touch('touchMove', [(1, x - 30 - 2 * i, y - 30 + 3 * i), (2, x - 120 - 4 * i, y - 60 + 3 * i)]); await B.wait(30)
    await B._touch('touchEnd', []); await B.wait(500); W = await B.walls(); assert len(W) == 1, f'perdeu-se: {W}'
    await B.tap(g((2, -1))); W = await B.walls(); assert len(W) == 2 and wall_at(W, (2, 1), (2, -1)), [(w['a'], w['b']) for w in W]
async def s_nada_se_perde(B):
    await B.tool('wall'); await B.drag(g((-2, 1)), g((2, 1))); await B.tap(g((2, 1))); await B.tap(g((2, -1))); await B.tool('select'); assert len(await B.walls()) == 2
    await B.tool('wall'); await B.tap(g((-1, -2))); await B.tap(g((1, -2))); await B.ev('history.back()'); await B.wait(300); assert len(await B.walls()) == 3, 'Voltar apagou uma parede'
async def s_copiar_dividir(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); await B.btn('#wallCard [data-act=split]', 300); assert len(await B.walls()) == 5; await B.btn('#undo', 300)
    await B.tap((2, 1.3, 0.075)) if not await B.ev('SkretchWalls.selected.length') else None; await B.btn('#wallCard [data-act=copy]', 400); R = await B.rooms(); assert len(R) == 2, R
async def s_varias(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); await B.btn('#wallCard [data-act=multi]'); await B.tap((4.075, 1.3, -1.5)); await B.free('duas paredes'); await B.btn('#wallCard [data-act=h]', 350); await B.keys('3')
    W = await B.walls(); assert sorted(w['h'] for w in W) == [2.7, 2.7, 3, 3], W
async def s_altura(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); q = await B.ev("__n.top('.wh-h')"); a, b = await B.P((2, 2.7, 0)), await B.P((2, 1.7, 0)); assert isinstance(q, list), q
    await B.dragxy((q[0], q[1]), (q[0] + b[0] - a[0], q[1] + b[1] - a[1]), jitter=False); W = await B.walls(); assert near(wall_at(W, (0, 0), (4, 0))['h'], 1.7, 0.051), W
async def s_mover(B):
    await room(B, 'iso', [(0, 0), (4, 0)], False); await B.tool('move'); await B.drag((2, 1.3, 0.075), (2, 1.3, 1.075)); W = await B.walls(); assert len(W) == 1 and near(W[0]['len'], 4) and near(W[0]['a'][1], 1, 0.26), W
    await B.btn('#toolStrip [data-ts=cp]'); z = W[0]['a'][1]; await B.drag((2, 1.3, z + .075), (2, 1.3, z - .925)); assert len(await B.walls()) == 2
async def s_nome(B):
    await room(B, 'plan'); await B.tool('select'); await B.btn('.wroom', 250); await B.btn('#roomName [data-n=Quarto]', 300); R = await B.rooms(); assert R[0]['name'] == 'Quarto', R
async def s_face(B):
    await room(B); await B.tool('select'); await B.tap((2, 1.3, 0.075)); assert await B.ev('SkretchWalls.selected.length') == 1; await B.wait(300)
    await B.tap((1.2, 0.9, 0.075)); assert await B.ev('SkretchWalls.face && SkretchApp.sel.f.size===1'), 'o 2.º toque devia entrar na face'; await B.free('face')
async def s_linha(B):
    await B.tool('line'); P = [(-2, 1), (2, 1), (2, -1), (-2, -1)]
    for i in range(4): await B.drag(g(P[i]), g(P[(i + 1) % 4]))
    m = await B.ev('({f:__casa.model.f.length,e:__casa.model.e.length})'); assert m == {'f': 1, 'e': 4}, m
async def s_linha_fechar(B):
    if B.kind != 'pen': return 'só caneta'   # o encaixe do dedo é maior: fecha sozinho
    await B.tool('line'); await B.ev("SkretchSettings.snapPoints=true"); await B.ev("""()=>{const A=SkretchApp,b=A.snapJ(); Kernel.addLines(A.model,[[-2,0,1],[2,0,1],[2,0,-1],[-2,0,-1]],false,{}); A.commit(b); A.rebuild();}""")
    await B.drag(g((-2, -1)), g((-2, .4)))
    t = await B.ev("document.getElementById('snack').innerText"); assert 'para fechar' in t, t; await B.btn('#snackAct', 300); assert await B.ev('__casa.model.f.length') == 1
# medida escrita: a direção é a do sítio onde a caneta parou, não a do caminho até à caixa
async def aim(B, tool, start, dwell):
    await B.tool(tool); await B.tap(start); x, y = await B.P(dwell); await B.dwell(x, y)
async def s_mira_parede(B):
    if B.kind != 'pen': return 'só caneta'
    await aim(B, 'wall', g((0, 0)), g((0, -1.4))); await B.vcb('3'); W = await B.walls(); assert wall_at(W, (0, 0), (0, -3)), W
async def s_mira_linha(B):
    if B.kind != 'pen': return 'só caneta'
    await aim(B, 'line', g((0, 0)), g((-1.4, 0))); await B.vcb('3'); v = await B.ev('__casa.model.v'); assert any(near(p[0], -3) and near(p[2], 0) for p in v), v
async def s_mira_fita(B):
    if B.kind != 'pen': return 'só caneta'
    await B.ev("""()=>{const A=SkretchApp,b=A.snapJ(); Kernel.addLines(A.model,[[-2,0,0],[2,0,0]],false,{}); A.commit(b); A.rebuild();}"""); await aim(B, 'tape', (.5, 0, 0), (.5, 0, -1)); await B.vcb('2'); G = await B.ev('__casa.model.g'); assert len(G) == 1 and near(G[0]['p'][2], -2), G
async def s_mira_mover(B):
    if B.kind != 'pen': return 'só caneta'
    await B.ev("""()=>{const A=SkretchApp,b=A.snapJ(); Kernel.addLines(A.model,[[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1]],true,{}); A.commit(b); A.rebuild(); __casa.setView('plan')}"""); await B.wait(500); await aim(B, 'move', g((0, 0)), g((-1.2, 0))); await B.vcb('2'); v = await B.ev('__casa.model.v'); assert near(min(p[0] for p in v), -3), v
async def s_mira_eixo(B):
    if B.kind != 'pen': return 'só caneta'
    await B.tool('line'); await B.tap(g((0, 0))); await B.btn('#locks [data-lock="0"]'); x, y = await B.P(g((-1.5, 0.2))); await B.dwell(x, y); await B.btn('#vcbIn', 200)
    gv = await B.ev('SkretchApp.st.cur && SkretchApp.st.cur.p'); assert gv and gv[0] < -0.5, f'o fantasma devia ficar à vista para −X: {gv}'; await B.vcb('3', False); v = await B.ev('__casa.model.v'); assert any(near(p[0], -3) for p in v), v
    await B.tool('select'); await B.tool('line'); await B.tap(g((0, -2))); await B.btn('#locks [data-lock="0"]'); x, y = await B.P(g((-1.5, -2))); await B.dwell(x, y); await B.btn('#vcbIn', 200); await B.vcb('-1', False); v = await B.ev('__casa.model.v'); assert any(near(p[0], 1) and near(p[2], -2) for p in v), v
async def s_mira_direto(B):   # toca no início e vai logo à caixa: direção por omissão, à vista
    await B.tool('wall'); await B.tap(g((0, 0))); await B.btn('#vcbIn', 250); vis = await B.ev('SkretchApp.st.cur'); assert vis, 'sem fantasma'; await B.vcb('3', False); W = await B.walls(); assert len(W) == 1 and near(W[0]['len'], 3) and wall_at(W, (0, 0), (3, 0)), W

async def s_pegas(B):   # qualquer ângulo e zoom, de cima e em 3D: todas as pegas se conseguem agarrar pelo centro
    bad = []; n = 0
    for view in ('plan', 'iso'):
        for deg in range(0, 181, 15):
            a = math.radians(deg); L = 4 if deg % 30 else 2.2; await B.ev('()=>{const A=SkretchApp; A.model=Kernel.create(); A.rebuild();}'); await B.ev("""([L,a,view])=>{const A=SkretchApp; const x=Math.cos(a)*L/2,z=Math.sin(a)*L/2; Kernel.sw.add(A.model,[-x,-z],[x,z],{t:.15,h:2.7,al:"center",y:0}); A.rebuild(); if(A.tool!=="select")A.setTool("select"); A.setPlan(view==="plan",true); SkretchWalls.select(SkretchWalls.segs().map(q=>q.id)); }""", [L, a, view])
            for d in (3.5, 6, 11, 24, 60):
                r = await B.ev("""([d,view,deg])=>new Promise(ok=>{const A=SkretchApp,v=view==="plan"?[0,1,0.0008]:[.55,.48,.68]; A.target.set(d<5?.6:0,view==="plan"?0:1.2,0); A.camera.position.set(A.target.x+v[0]*d,A.target.y+v[1]*d,A.target.z+v[2]*d); A.req(); requestAnimationFrame(()=>requestAnimationFrame(()=>{ const out=[]; let n=0; document.querySelectorAll(".wh:not(.off),.wlab:not(.off)").forEach(e=>{n++; const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); if(!t||!e.contains(t)) out.push(view+" "+deg+"° d="+d+" "+e.dataset.h+" ← "+(t&&(t.dataset.h||t.id||t.className.baseVal||t.className||t.tagName)));}); if(n<(view==="plan"?5:5)) out.push(view+" "+deg+"° d="+d+" só "+n+" controlos"); ok([out,n]); }))})""", [d, view, deg]); bad += r[0]; n += r[1]
    assert not bad, f'{len(bad)} de {n}: ' + '; '.join(bad[:6])
async def s_antigo(B):   # projeto feito na 0.4.2 (só faces): ao abrir, as paredes são reconhecidas, com versão de segurança
    await B.ev('''()=>{const A=SkretchApp,b=A.snapJ(); Kernel.walls(A.model,[[0,0,0],[4,0,0],[4,0,-3],[0,0,-3]],{thickness:.15,height:2.7,align:"center",closed:true}); A.commit(b); A.rebuild();}'''); await B.wait(1800)
    before = await B.ev('SkretchApp.snapJ()'); assert not await B.walls(); await B.pg.reload(); await B.wait(2200); W = await B.walls(); R = await B.rooms(); assert len(W) == 4 and near(R[0]['area'], 3.85 * 2.85, .01), (W, R)
    v = await B.ev('(async()=>{const s=SkretchProjects._.store(),c=SkretchProjects.current(); const V=(await s.versions(c.id)).filter(v=>v.name==="Antes das paredes novas"); return [V.length, localStorage.getItem("skretch.model.v3")]})()'); assert v[0] == 1 and v[1] == before, 'versão de segurança ou cópia antiga'
    t = await B.ev("document.getElementById('hintTx').textContent"); assert 'Reconheci 4 paredes' in t, t
    await B.pg.reload(); await B.wait(2000); assert await B.ev('(async()=>(await SkretchProjects._.store().versions(SkretchProjects.current().id)).filter(v=>v.name==="Antes das paredes novas").length)()') == 1
async def s_espaco(B):   # a desenhar paredes, pelo menos 65 % da altura fica livre; e qualquer ferramenta está a 2 toques
    for w, h in ((412, 915), (384, 854)):
        await B.pg.set_viewport_size({'width': w, 'height': h}); await B.wait(300)
        if h == 915: await B.tool('wall'); await B.drag(g((-2, 1)), g((2, 1)))
        await B.tap(g((-1, -1))); await B.tap(g((1, -1))); await B.wait(3400); await B.free(f'a desenhar {w}×{h}')
        f = await B.ev("(()=>{const top=document.getElementById('top').getBoundingClientRect().bottom, hi=document.getElementById('hint'), hv=getComputedStyle(hi).opacity>0.05?hi.getBoundingClientRect().bottom:0, b=Math.min(document.getElementById('vcbRow').getBoundingClientRect().top, document.getElementById('strip').getBoundingClientRect().top); return (b-Math.max(top,hv))/innerHeight})()")
        assert f >= .65, f'{w}×{h}: só {f:.0%} livre'
        for t in ('push', 'erase', 'floor', 'tape', 'library', 'select', 'wall'):
            n0 = B.taps; await B.tool(t); assert B.taps - n0 <= 2, t; assert await B.ev('__casa.tool') == t, t
            if t == 'library': await B.ev("document.querySelectorAll('.sheet.show').forEach(e=>e.classList.remove('show'))"); await B.wait(200)

SC = {k[2:]: v for k, v in list(globals().items()) if k.startswith('s_')}


ISO = ('arrastos', 'toques', 'misto', 'separadas', 'duplo', 'divisoria', 'sala', 'logo', 'mira_parede', 'mira_direto', 'segundo_dedo', 'nada_se_perde')
async def main():
    seed0 = int(os.environ.get('SEED', '1')); R = []; sem = asyncio.Semaphore(int(os.environ.get('JOBS', '3')))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        async def one(rep, name, fn, kind, view):
            async with sem:
                rnd = random.Random(f'{seed0 + rep}{name}{kind}{view}'); ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
                pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') and not any(k in m.text for k in ('ERR_', 'GL', 'GPU')) else None)
                await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
                await pg.add_init_script(JS + f"try{{localStorage.setItem('skretch.settings',JSON.stringify({{wallTop:{'true' if view == 'plan' else 'false'}}}));localStorage.setItem('skretch.tour','\"done\"')}}catch(e){{}}")
                await pg.goto('file://' + APP); await pg.wait_for_timeout(700)
                B = Bot(pg, await ctx.new_cdp_session(pg), rnd, kind)
                if kind == 'pen': await pg.evaluate("localStorage.setItem('skretch.penSeen','1')"); await B._pen('mouseMoved', 200, 400); await B.wait(60)
                ok = True; msg = ''
                try: msg = await fn(B) or ''; assert not errs, 'erros: ' + '; '.join(errs[:3])
                except Exception as e: ok = False; msg = (repr(e) if not isinstance(e, AssertionError) else str(e))[:420]; msg += '' if isinstance(e, AssertionError) else traceback.format_exc()[-300:]
                R.append((ok, name, kind, view, rep, B.taps))
                if not ok or rep == 0: print('PASS ' if ok else 'FALHA', f'{name} [{kind}, {view}, semente {seed0 + rep}] {B.taps} toques', msg, flush=True)
                if SH and (not ok or rep == 0): await pg.screenshot(path=os.path.join(SH, f'{name}-{kind}-{view}{"" if ok else "-FALHA"}.png'))
                await ctx.close()
        await asyncio.gather(*[one(rep, n, fn, k, v) for rep in range(REPS) for n, fn in SC.items() if not FILT or FILT in n for k in ('pen', 'touch') for v in (('plan', 'iso') if n in ISO else ('plan',))])
        await b.close()
    ok = sum(r[0] for r in R); print(f'\n{ok}/{len(R)} passaram ({REPS} repetições)'); sys.exit(0 if ok == len(R) else 1)
asyncio.run(main())
