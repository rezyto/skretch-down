#!/usr/bin/env python3
"""Exame de aceitação automático para o modelador Casa 3D (estilo SketchUp, telemóvel).

Uso:  python3 run_exam.py [caminho/para/index.html]
Escreve /home/claude/exam/results.md e capturas em /home/claude/exam/shots/.

Regras: cada tarefa usa a interface real (botões, gestos de caneta/dedo via CDP,
caixa de medidas). window.__casa só é usado para LER o modelo; a câmara é lida de
__casa.camera se existir, senão de um "shim" que regista a PerspectiveCamera
criada pela app (injectado no three.min.js servido localmente, sem tocar no HTML).
"""
import asyncio, io, json, math, os, sys, time, traceback
import numpy as np
from playwright.async_api import async_playwright

APP = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/casa3d/index.html'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/home/claude/exam'   # 2.º argumento: pasta de saída (evita colisões entre corridas)
SHOTS = os.path.join(OUT, 'shots')
THREE_PATH = '/home/claude/t/node_modules/three/build/three.min.js'
CHROME = '/usr/bin/google-chrome'
PHONE = (412, 915)          # S24 Ultra (CSS px)
SMALL = (390, 800)
MM = 1e-3                   # tolerância de medidas: 1 mm
AXIS_DEG = 0.5              # tolerância angular: 0,5°
PEN_JITTER = (1.3, -1.1)    # desvio da caneta em px nos toques dirigidos a um ponto 3D
ESSENTIAL_TOOLS = ['select', 'line', 'rect', 'push', 'move', 'offset', 'tape', 'erase']

SHIM = r""";(function(){try{var T=window.THREE;if(!T||window.__exShimDone)return;window.__exShimDone=1;
var PC=T.PerspectiveCamera;var W=class extends PC{constructor(...a){super(...a);(window.__exCams=window.__exCams||[]).push(this);}};
T.PerspectiveCamera=W;var OC=T.OrthographicCamera;if(OC){T.OrthographicCamera=class extends OC{constructor(...a){super(...a);(window.__exCams=window.__exCams||[]).push(this);}};}
}catch(e){window.__exShimErr=String(e);}})();"""

HELPERS = r"""
window.__ex = {
  cam(){ const c = window.__casa; if (c && c.camera && c.camera.isCamera) return c.camera;
         if (c && c.cam && c.cam.isCamera) return c.cam; return (window.__exCams||[])[0]; },
  canvas(){ return [...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]; },
  rect(){ const r=this.canvas().getBoundingClientRect(); return [r.left,r.top,r.right,r.bottom]; },
  proj(p){ const c=this.cam(); c.updateMatrixWorld(); const r=this.canvas().getBoundingClientRect();
    const q=new THREE.Vector3(p[0],p[1],p[2]).project(c);
    return [r.left+(q.x+1)/2*r.width, r.top+(1-q.y)/2*r.height, q.z]; },
  projMany(ps){ return ps.map(p=>this.proj(p)); },
  ground(x,y,h){ h=h||0; const c=this.cam(); c.updateMatrixWorld(); const r=this.canvas().getBoundingClientRect();
    const rc=new THREE.Raycaster(); rc.setFromCamera({x:(x-r.left)/r.width*2-1,y:-(y-r.top)/r.height*2+1},c);
    const p=new THREE.Vector3(); const ok=rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-h),p);
    return ok?p.toArray():null; },
  camState(){ const c=this.cam(); c.updateMatrixWorld(); const e=c.matrixWorld.elements;
    return {pos:c.position.toArray(), right:[e[0],e[1],e[2]], up:[e[4],e[5],e[6]], back:[e[8],e[9],e[10]], fov:c.fov}; },
  model(){ const m=window.__casa && window.__casa.model; return m?JSON.parse(JSON.stringify(m)):null; },
  hint(){ const h=document.querySelector('[data-role=hint], #hintTx, #hint'); return h?h.innerText.trim():''; },
  vis(el){ if(!el) return false; const s=getComputedStyle(el); if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0) return false;
    const r=el.getBoundingClientRect(); return r.width>0&&r.height>0; },
};
"""

# --------------------------------------------------------------------------- resultados
RESULTS = []      # (id, section, status, title, reason)
SNAPS = []        # (label, model) para verificações globais de robustez
ERRORS = []       # erros de consola / página
HIDDEN_TOOLS = {} # ferramentas fora do ecrã numa barra com scroll (nota, não falha)
FIT_NEEDED = []   # vezes que foi preciso 'Ver tudo' para alcançar o ponto
TITLES = {}

def rec(tid, status, reason):
    sec = tid[0]
    RESULTS.append((tid, sec, status, TITLES.get(tid, ''), reason))
    print(f'{tid:4s} {status:16s} {reason}', flush=True)

# --------------------------------------------------------------------------- geometria
def nrm(v):
    n = np.linalg.norm(v); return v / n if n > 1e-15 else v

def newell(P):
    n = np.zeros(3)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1])
    return n

def basis(n):
    u = np.array([1., 0, 0]) if abs(n[1]) > 0.9 else np.cross([0, 1., 0], n)
    u = nrm(u - n * u.dot(n)); v = nrm(np.cross(n, u)); return u, v

def in_poly(pt, poly):
    c = False; j = len(poly) - 1
    for i in range(len(poly)):
        a, b = poly[i], poly[j]
        if (a[1] > pt[1]) != (b[1] > pt[1]) and pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
        j = i
    return c

class Face:
    def __init__(self, m, f, idx):
        V = m['v']; self.idx = idx; self.o = list(f['o']); self.h = [list(L) for L in (f.get('h') or [])]
        self.P = np.array([V[i] for i in self.o], float)
        self.H = [np.array([V[i] for i in L], float) for L in self.h]
        nv = newell(self.P); self.area_outer = np.linalg.norm(nv) / 2; self.n = nrm(nv)
        self.area = self.area_outer - sum(np.linalg.norm(newell(H)) / 2 for H in self.H)
        self.lo = self.P.min(0); self.hi = self.P.max(0); self.c = self.P.mean(0)
        self.u, self.v = basis(self.n); self.o0 = self.P[0]
        self.p2 = [self.to2(p) for p in self.P]; self.h2 = [[self.to2(p) for p in H] for H in self.H]
    def to2(self, p):
        d = np.asarray(p) - self.o0; return (d.dot(self.u), d.dot(self.v))
    def contains(self, p):   # p no plano: dentro do contorno e fora dos buracos
        q = self.to2(p)
        return in_poly(q, self.p2) and not any(in_poly(q, h) for h in self.h2)
    def plane_d(self): return self.n.dot(self.o0)
    def axis(self):
        return int(np.argmax(np.abs(self.n))) if np.max(np.abs(self.n)) > 0.9999 else None
    def dims(self):  # extents no plano para faces alinhadas com eixos
        a = self.axis();
        if a is None: return None
        ext = self.hi - self.lo; return sorted([ext[i] for i in range(3) if i != a])

def faces(m): return [Face(m, f, i) for i, f in enumerate(m['f'])] if m else []

def edges_of(m):
    E = set()
    for f in m['f']:
        for L in [f['o']] + list(f.get('h') or []):
            for i in range(len(L)):
                a, b = L[i], L[(i + 1) % len(L)]; E.add((min(a, b), max(a, b)))
    for e in (m.get('e') or []):
        a, b = e[0], e[1]; E.add((min(a, b), max(a, b)))
    return E

def axis_dev_deg(vec):
    vec = nrm(np.asarray(vec, float)); return math.degrees(math.acos(min(1.0, float(np.max(np.abs(vec))))))

def seg_hits_faces(m, a, b):
    a = np.asarray(a, float); b = np.asarray(b, float); hits = []
    for F in faces(m):
        da, db = F.n.dot(a) - F.plane_d(), F.n.dot(b) - F.plane_d()
        if da * db > 0 or abs(da - db) < 1e-12: continue
        t = da / (da - db); p = a + (b - a) * t
        if F.contains(p): hits.append(F.idx)
    return hits

def find_faces(m, pred):
    return [F for F in faces(m) if pred(F)]

def dims_close(F, want, tol=MM):
    d = F.dims(); return d is not None and all(abs(x - y) <= tol for x, y in zip(d, sorted(want)))

def fmtd(d): return '×'.join(f'{x:.4f}' for x in d) if d else 'n/a'

# --------------------------------------------------------------------------- dispositivo
class Dev:
    def __init__(self, pg, cdp): self.pg, self.cdp = pg, cdp
    async def _m(self, typ, x, y, buttons, button='left'):
        p = {'type': typ, 'x': float(x), 'y': float(y), 'pointerType': 'pen', 'buttons': buttons, 'button': button}
        if typ in ('mousePressed', 'mouseReleased'): p['clickCount'] = 1
        await self.cdp.send('Input.dispatchMouseEvent', p)
    async def pen_hover(self, x, y): await self._m('mouseMoved', x, y, 0, 'none')
    async def pen_down(self, x, y): await self._m('mousePressed', x, y, 1)
    async def pen_move(self, x, y): await self._m('mouseMoved', x, y, 1)
    async def pen_up(self, x, y): await self._m('mouseReleased', x, y, 0)
    async def pen_tap(self, x, y):
        await self.pen_hover(x, y); await self.pg.wait_for_timeout(20)
        await self.pen_down(x, y); await self.pg.wait_for_timeout(40); await self.pen_up(x, y); await self.pg.wait_for_timeout(60)
    async def pen_hover_path(self, x0, y0, x1, y1, steps=8):
        for i in range(1, steps + 1):
            t = i / steps; await self.pen_hover(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); await self.pg.wait_for_timeout(10)
    async def pen_drag(self, pts):
        await self.pen_hover(*pts[0]); await self.pen_down(*pts[0]); await self.pg.wait_for_timeout(20)
        for p in pts[1:]: await self.pen_move(*p); await self.pg.wait_for_timeout(12)
        await self.pen_up(*pts[-1]); await self.pg.wait_for_timeout(80)
    async def touch(self, typ, pts):
        await self.cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [{'x': float(x), 'y': float(y), 'id': i} for i, (x, y) in pts]})
    async def finger_drag(self, x0, y0, x1, y1, steps=20, sample=None):
        await self.touch('touchStart', [(1, (x0, y0))]); await self.pg.wait_for_timeout(20)
        out = []
        for i in range(1, steps + 1):
            t = i / steps; await self.touch('touchMove', [(1, (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t))])
            await self.pg.wait_for_timeout(20)
            if sample: out.append(await sample())
        await self.touch('touchEnd', []); await self.pg.wait_for_timeout(60); return out
    async def two(self, a0, b0, a1, b1, steps=15):
        await self.touch('touchStart', [(1, a0), (2, b0)]); await self.pg.wait_for_timeout(20)
        for i in range(1, steps + 1):
            t = i / steps
            a = (a0[0] + (a1[0] - a0[0]) * t, a0[1] + (a1[1] - a0[1]) * t)
            b = (b0[0] + (b1[0] - b0[0]) * t, b0[1] + (b1[1] - b0[1]) * t)
            await self.touch('touchMove', [(1, a), (2, b)]); await self.pg.wait_for_timeout(20)
        await self.touch('touchEnd', []); await self.pg.wait_for_timeout(80)
    async def pinch(self, cx, cy, d0, d1, steps=15):
        await self.two((cx - d0 / 2, cy), (cx + d0 / 2, cy), (cx - d1 / 2, cy), (cx + d1 / 2, cy), steps)
    async def pan2(self, cx, cy, dx, dy, sep=80, steps=15):
        await self.two((cx - sep / 2, cy), (cx + sep / 2, cy), (cx - sep / 2 + dx, cy + dy), (cx + sep / 2 + dx, cy + dy), steps)

# --------------------------------------------------------------------------- sessão
class S:
    """Uma página com o app carregado."""
    def __init__(self, browser, size): self.browser, self.size = browser, size
    async def open(self):
        self.ctx = await self.browser.new_context(viewport={'width': self.size[0], 'height': self.size[1]}, device_scale_factor=2,
                                                  is_mobile=True, has_touch=True)
        pg = self.pg = await self.ctx.new_page()
        own = os.path.join(os.path.dirname(os.path.abspath(APP)) if 'APP' in globals() else '', 'vendor', 'three.min.js')
        three = open(own if os.path.exists(own) else THREE_PATH).read() + SHIM  # v0.6: o Three da própria app, não o r128 antigo
        async def route(r):
            u = r.request.url
            if 'three' in u and u.endswith('.js'): await r.fulfill(body=three, content_type='application/javascript')
            elif 'fonts' in u: await r.fulfill(body='', content_type='text/css')
            elif u.startswith('file:') or u.startswith('data:'): await r.continue_()
            else: await r.fulfill(status=404, body='')
        await pg.route('**/*', route)
        await pg.add_init_script(HELPERS)
        pg.on('pageerror', lambda e: ERRORS.append(f'pageerror: {e}'))
        pg.on('console', lambda m: ERRORS.append(f'console.error: {m.text}') if m.type == 'error' else None)
        self.cdp = await self.ctx.new_cdp_session(pg); self.d = Dev(pg, self.cdp)
        await pg.goto('file://' + APP); await pg.wait_for_timeout(700)
        await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(700)
        return self
    async def close(self): await self.ctx.close()
    async def ev(self, js, *a): return await self.pg.evaluate(js, *a)
    async def model(self): return await self.ev('__ex.model()')
    async def proj(self, p):
        r = await self.ev('p=>__ex.proj(p)', list(map(float, p))); return r
    async def crect(self): return await self.ev('__ex.rect()')
    async def cam(self): await self.pg.wait_for_timeout(34); return await self.ev('__ex.camState()')
    async def has_tool(self, name): return await self.ev(f'!!document.querySelector(\'#tools button[data-tool="{name}"]\')')
    async def tool(self, name):
        sel = f'#tools button[data-tool="{name}"]'
        if not await self.pg.query_selector(sel): return False
        await self.pg.tap(sel); await self.pg.wait_for_timeout(60); return True
    async def vcb(self, text):
        """escreve na caixa de medidas como um utilizador: toca no campo; se a app tiver teclado próprio
        ([data-key=...]) toca nas teclas, senão usa o teclado do sistema."""
        await self.pg.tap('#vcbIn'); await self.pg.wait_for_timeout(60)
        keys = await self.ev("[...document.querySelectorAll('[data-key]')].filter(__ex.vis).map(b=>b.dataset.key)")
        if keys:
            import re
            for tok in re.findall(r'mm|cm|m|.', text):
                if tok in keys: await self.pg.tap(f'[data-key="{tok}"]')
                else: await self.pg.keyboard.type(tok)
                await self.pg.wait_for_timeout(15)
            ent = next((k for k in ('enter', 'ok', 'Enter', '=') if k in keys), None)
            if ent: await self.pg.tap(f'[data-key="{ent}"]')
            else: await self.pg.keyboard.press('Enter')
        else:
            await self.pg.keyboard.type(text); await self.pg.keyboard.press('Enter')
        await self.pg.wait_for_timeout(120)
    async def onscreen(self, p, margin=4):
        x, y, z = await self.proj(p); r = await self.crect()
        return r[0] + margin <= x <= r[2] - margin and r[1] + margin <= y <= r[3] - margin and z < 1, (x, y)
    async def pen_tap_world(self, p, dy=0, dx=0):
        ok, (x, y) = await self.onscreen(p)
        if not ok:   # um utilizador real carregaria em "Ver tudo"; regista-se
            FIT_NEEDED.append(str(p)); await self.view('fit'); ok, (x, y) = await self.onscreen(p)
        if not ok: raise RuntimeError(f'ponto {p} fora do ecrã ({x:.0f},{y:.0f})')
        # erro humano realista: a ponta da S Pen nunca cai na fração exata do píxel (≈1,7 px)
        x, y = round(x + dx) + PEN_JITTER[0], round(y + dy) + PEN_JITTER[1]
        await self.d.pen_tap(x, y); return x, y
    async def rect_typed(self, p, text):
        await self.tool('rect'); await self.pen_tap_world(p); await self.vcb(text)
    async def push_typed(self, p, text):
        await self.tool('push'); await self.pen_tap_world(p); await self.vcb(text)
    async def view(self, name):
        """abre uma vista pela interface: botão visível [data-view=name] ou via #views."""
        btn = f'[data-view="{name}"]'
        taps = 0
        if not await self.ev(f'__ex.vis(document.querySelector(\'{btn}\'))'):
            if await self.pg.query_selector('#views'): await self.pg.tap('#views'); taps += 1; await self.pg.wait_for_timeout(150)
        if not await self.ev(f'__ex.vis(document.querySelector(\'{btn}\'))'): return None
        await self.pg.tap(btn); taps += 1; await self.pg.wait_for_timeout(200); return taps
    async def shot(self, name): await self.pg.screenshot(path=os.path.join(SHOTS, name))
    async def snap(self, label):
        m = await self.model()
        if m: SNAPS.append((label, m))
        return m

async def build_box(s, w='6;4', h='2,7', at=(0, 0, 0)):
    await s.rect_typed(at, w)
    m = await s.model(); F = faces(m)
    if not F: return m
    c = F[-1].c
    await s.push_typed(c, h)
    await s.view('iso')
    return await s.model()

def bbox(m):
    if not m or not m.get('v'): return np.zeros(3), np.zeros(3)
    V = np.array(m['v'], float); return V.min(0), V.max(0)

class SetupError(Exception): pass
def need_faces(m, n, what):
    if not m or len(m['f']) < n: raise SetupError(f'preparação falhou: {what} não foi criado pela interface ({len(m["f"]) if m else 0} faces)')

# --------------------------------------------------------------------------- A: navegação
async def section_A(br):
    s = await (S(br, PHONE)).open()
    try:
        m = await build_box(s)
        have_model = bool(m and len(m['f']) >= 6)
        setup_msg = 'preparação falhou: a caixa 6×4×2,7 não foi construída pela interface'
        lo, hi = bbox(m) if m and m['v'] else (np.zeros(3), np.zeros(3))
        center = ((lo + hi) / 2).tolist()
        r = await s.crect(); cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        await s.shot('A0_box_inicial.png')

        # A1 órbita horizontal suave
        try:
            async def smp():
                st = await s.ev('__ex.camState()'); pc = await s.proj(center); return st, pc
            c0 = await s.cam()
            samples = await s.d.finger_drag(cx - 100, cy + 60, cx + 100, cy + 60, 20, smp)
            az = lambda st: math.degrees(math.atan2(st['back'][0], st['back'][2]))
            el = lambda st: math.degrees(math.asin(max(-1, min(1, st['back'][1]))))
            seq = [c0] + [x[0] for x in samples]
            d = []
            for a, b in zip(seq, seq[1:]):
                x = az(b) - az(a); x = (x + 180) % 360 - 180; d.append(abs(x))
            total = sum(d); med = float(np.median(d)) if d else 0
            roll = max(abs(st['right'][1]) for st in seq); upmin = min(st['up'][1] for st in seq)
            dpitch = abs(el(seq[-1]) - el(seq[0]))
            off = [pc for _, pc in samples if not (r[0] <= pc[0] <= r[2] and r[1] <= pc[1] <= r[3])]
            probs = []
            if not (20 <= total <= 200): probs.append(f'rotação total {total:.1f}° para 200 px (esperado 20–200°)')
            if d and (max(d) > 12 or (med > 0 and max(d) > 3 * med + 0.5)): probs.append(f'salto de {max(d):.1f}° num passo de 10 px (mediana {med:.1f}°)')
            if math.degrees(math.asin(min(1, roll))) > AXIS_DEG: probs.append(f'rolamento {math.degrees(math.asin(min(1,roll))):.2f}°')
            if upmin <= 0: probs.append('câmara virou ao contrário')
            if dpitch > 2: probs.append(f'inclinação mudou {dpitch:.1f}° num arrasto horizontal')
            if off and have_model: probs.append('o modelo saiu do ecrã durante a órbita')
            if not have_model: probs.append('(aviso: modelo de teste não foi construído)')
            rec('A1', 'PASS' if not probs else 'FAIL', '; '.join(probs) or f'{total:.0f}° em 200 px, passos uniformes (máx {max(d):.1f}°), sem rolamento')
        except Exception as e: rec('A1', 'FAIL', f'erro: {e}')

        # A2 órbita vertical sem virar
        try:
            seqs = []
            async def smp2(): return await s.ev('__ex.camState()')
            seqs += [await s.cam()]
            seqs += await s.d.finger_drag(cx, cy - 200, cx, cy + 300, 30, smp2)
            seqs += await s.d.finger_drag(cx, cy + 300, cx, cy - 330, 40, smp2)
            seqs += await s.d.finger_drag(cx, cy - 300, cx, cy + 300, 30, smp2)
            probs = []
            if any(not all(map(math.isfinite, st['pos'] + st['back'])) for st in seqs): probs.append('NaN na câmara')
            if min(st['up'][1] for st in seqs) <= 0: probs.append('câmara ficou de cabeça para baixo')
            rl = max(abs(st['right'][1]) for st in seqs)
            if math.degrees(math.asin(min(1, rl))) > AXIS_DEG: probs.append(f'rolamento {math.degrees(math.asin(min(1,rl))):.1f}°')
            jumps = [math.degrees(math.acos(max(-1, min(1, float(np.dot(a['back'], b['back'])))))) for a, b in zip(seqs, seqs[1:])]
            if max(jumps) > 15: probs.append(f'salto brusco de {max(jumps):.0f}° na direção da vista')
            rec('A2', 'PASS' if not probs else 'FAIL', '; '.join(probs) or f'sem virar, maior variação por passo {max(jumps):.1f}°')
        except Exception as e: rec('A2', 'FAIL', f'erro: {e}')

        await s.view('iso'); await s.pg.wait_for_timeout(100)
        # A3 pinça aproxima para o ponto da pinça
        try:
            px, py = r[0] + 0.27 * (r[2] - r[0]), r[1] + 0.68 * (r[3] - r[1])
            W = await s.ev('a=>__ex.ground(a[0],a[1])', [px, py])
            c0 = await s.cam(); d0 = np.linalg.norm(np.array(c0['pos']) - W)
            await s.d.pinch(px, py, 70, 210, 15)
            c1 = await s.cam(); d1 = np.linalg.norm(np.array(c1['pos']) - W)
            q = await s.proj(W); err = math.hypot(q[0] - px, q[1] - py); ratio = d1 / d0
            probs = []
            if err > 12: probs.append(f'o ponto sob a pinça fugiu {err:.0f} px (máx 12)')
            if not (0.2 <= ratio <= 0.7): probs.append(f'distância ao ponto ×{ratio:.2f} para pinça ×3 (esperado 0,2–0,7)')
            rec('A3', 'PASS' if not probs else 'FAIL', '; '.join(probs) or f'ponto fica sob os dedos ({err:.1f} px), zoom ×{1/ratio:.1f}')
        except Exception as e: rec('A3', 'FAIL', f'erro: {e}')

        await s.view('iso'); await s.pg.wait_for_timeout(100)
        # A4 pan com dois dedos
        try:
            px, py = cx + 30, r[1] + 0.62 * (r[3] - r[1])
            W = await s.ev('a=>__ex.ground(a[0],a[1])', [px, py])
            c0 = await s.cam()
            await s.d.pan2(px, py, 90, 70, 80, 15)
            c1 = await s.cam(); q = await s.proj(W)
            err = math.hypot(q[0] - px - 90, q[1] - py - 70)
            rot = math.degrees(math.acos(max(-1, min(1, float(np.dot(c0['back'], c1['back']))))))
            probs = []
            if err > 12: probs.append(f'o chão sob os dedos não acompanhou: erro {err:.0f} px (máx 12)')
            if rot > 0.5: probs.append(f'a vista rodou {rot:.1f}° durante o pan')
            rec('A4', 'PASS' if not probs else 'FAIL', '; '.join(probs) or f'chão segue os dedos ({err:.1f} px)')
        except Exception as e: rec('A4', 'FAIL', f'erro: {e}')

        # A5 voltar a uma vista sensata
        try:
            if not have_model: raise SetupError(setup_msg)
            for _ in range(2): await s.d.pan2(cx, cy, 160, 200)
            for _ in range(2): await s.d.pinch(cx, cy, 240, 60)
            taps = None
            if await s.ev("__ex.vis(document.querySelector('[data-action=fit]'))"):
                await s.pg.tap('[data-action=fit]'); taps = 1; await s.pg.wait_for_timeout(200)
            else: taps = await s.view('fit')
            if taps is None: rec('A5', 'NOT-IMPLEMENTED', 'não há controlo "ver tudo" ([data-action=fit] ou [data-view=fit])')
            else:
                await s.pg.wait_for_timeout(100)
                P = await s.ev('ps=>__ex.projMany(ps)', m['v']); P = np.array(P)
                inside = np.all((P[:, 0] >= r[0]) & (P[:, 0] <= r[2]) & (P[:, 1] >= r[1]) & (P[:, 1] <= r[3]) & (P[:, 2] < 1))
                ext = max(P[:, 0].max() - P[:, 0].min(), P[:, 1].max() - P[:, 1].min()) / min(r[2] - r[0], r[3] - r[1])
                st = await s.cam(); above = st['back'][1] > 0.05
                probs = []
                if not inside: probs.append('parte do modelo fica fora do ecrã')
                if ext < 0.35: probs.append(f'modelo ocupa só {ext*100:.0f}% do ecrã (mín 35%)')
                if not above: probs.append('vista ficou por baixo/rasante ao chão')
                await s.shot('A5_ver_tudo.png')
                rec('A5', 'PASS' if not probs else 'FAIL', ('; '.join(probs) or f'modelo enquadrado ({ext*100:.0f}% do ecrã)') + f' — {taps} toque(s)')
        except Exception as e: rec('A5', 'FAIL', f'erro: {e}')

        # A6 o modelo nunca se perde
        try:
            if not have_model: raise SetupError(setup_msg)
            for _ in range(6): await s.d.pan2(cx, cy, 160, 120)
            for _ in range(4): await s.d.pinch(cx, cy, 260, 40)
            P = np.array(await s.ev('ps=>__ex.projMany(ps)', m['v']))
            w = r[2] - r[0]; h = r[3] - r[1]
            vis = np.any((P[:, 0] >= r[0]) & (P[:, 0] <= r[2]) & (P[:, 1] >= r[1]) & (P[:, 1] <= r[3]) & (P[:, 2] < 1))
            size = max(np.ptp(P[:, 0]), np.ptp(P[:, 1])) / min(w, h)
            one_tap = await s.ev("__ex.vis(document.querySelector('[data-action=fit]'))")
            await s.shot('A6_depois_de_abusar.png')
            ok = (vis and size >= 0.03) or one_tap
            rec('A6', 'PASS' if ok else 'FAIL',
                f'modelo {"visível" if vis else "fora do ecrã"} (tamanho {size*100:.1f}% do ecrã) depois de 6 pans + 4 pinças; '
                f'botão de recentrar com 1 toque no ecrã principal: {"sim" if one_tap else "não"}')
        except Exception as e: rec('A6', 'FAIL', f'erro: {e}')
        await s.snap('A box')
    finally: await s.close()

# --------------------------------------------------------------------------- B: precisão
def new_faces(m0, m1):
    k0 = {tuple(sorted(tuple(round(c, 9) for c in m0['v'][i]) for i in f['o'])) for f in m0['f']} if m0 else set()
    return [F for F in faces(m1) if tuple(sorted(tuple(round(c, 9) for c in m1['v'][i]) for i in F.o)) not in k0]

def axis_report(F):
    devs = [axis_dev_deg(F.P[(i + 1) % len(F.P)] - F.P[i]) for i in range(len(F.P))]
    return max(devs), devs

async def section_B(br):
    async def fresh(): return await (S(br, PHONE)).open()

    # B1 retângulo à mão (iso), arrasto ligeiramente torto
    s = await fresh()
    try:
        await s.tool('rect')
        ok, (x, y) = await s.onscreen((0, 0, 1))
        pts = [(x + 160 * t / 12, y - 9 * t / 12 + (2 if t % 3 == 1 else 0)) for t in range(13)]
        m0 = await s.model(); await s.d.pen_drag(pts); m1 = await s.snap('B1')
        nf = new_faces(m0, m1)
        if len(nf) != 1: rec('B1', 'FAIL', f'esperado 1 face nova, há {len(nf)}')
        else:
            F = nf[0]; mx, _ = axis_report(F); plan = np.max(np.abs(F.P[:, 1]))
            probs = []
            if mx > AXIS_DEG: probs.append(f'aresta a {mx:.2f}° do eixo')
            if plan > 1e-6: probs.append(f'não está no chão (y até {plan:.2e})')
            rec('B1', 'PASS' if not probs else 'FAIL', '; '.join(probs) or f'arestas alinhadas (desvio máx {mx:.3f}°), {fmtd(F.dims())} m')
    except Exception as e: rec('B1', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B2 vista de cima, traço tremido
    s = await fresh()
    try:
        taps = await s.view('top')
        if taps is None: rec('B2', 'NOT-IMPLEMENTED', 'sem vista de cima [data-view=top]')
        else:
            await s.tool('rect'); r = await s.crect()
            x0, y0 = r[0] + 0.3 * (r[2] - r[0]), r[1] + 0.35 * (r[3] - r[1])
            pts = [(x0 + 150 * t / 15 + (3 if t % 2 else -3), y0 + 170 * t / 15 + (4 if t % 3 == 0 else -2)) for t in range(16)]
            m0 = await s.model(); await s.d.pen_drag(pts); m1 = await s.snap('B2'); nf = new_faces(m0, m1)
            if len(nf) != 1: rec('B2', 'FAIL', f'esperado 1 face nova, há {len(nf)}')
            else:
                mx, _ = axis_report(nf[0])
                rec('B2', 'PASS' if mx <= AXIS_DEG else 'FAIL', f'desvio máx {mx:.3f}°, {fmtd(nf[0].dims())} m')
    except Exception as e: rec('B2', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B3 medidas escritas 4;3
    s = await fresh()
    try:
        await s.rect_typed((0, 0, 0), '4;3'); m = await s.snap('B3'); F = faces(m)
        if len(F) != 1: rec('B3', 'FAIL', f'{len(F)} faces depois de "4;3"')
        else: rec('B3', 'PASS' if dims_close(F[0], [4, 3]) else 'FAIL', f'face {fmtd(F[0].dims())} m (pedido 4×3)')
    except Exception as e: rec('B3', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B4 vírgula decimal
    s = await fresh()
    try:
        await s.rect_typed((0, 0, 0), '4,5;3,25'); m = await s.model(); F = faces(m)
        okr = len(F) == 1 and dims_close(F[0], [4.5, 3.25]); dr = fmtd(F[0].dims()) if F else 'nenhuma face'
        h = None
        if F:
            await s.push_typed(F[0].c, '2,7'); m = await s.snap('B4'); lo, hi = bbox(m); h = (lo[1], hi[1])
        okh = h is not None and abs(h[0]) <= MM and abs(h[1] - 2.7) <= MM
        rec('B4', 'PASS' if okr and okh else 'FAIL', f'"4,5;3,25" → {dr}; "2,7" → y {h[0]:.4f}…{h[1]:.4f}' if h else f'"4,5;3,25" → {dr}')
    except Exception as e: rec('B4', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B5 unidades
    s = await fresh()
    try:
        await s.rect_typed((0, 0, 0), '450cm;325cm'); m = await s.model(); F = faces(m)
        okr = len(F) == 1 and dims_close(F[0], [4.5, 3.25]); out = [f'"450cm;325cm" → {fmtd(F[0].dims()) if F else "nada"}']
        okh = okh2 = False
        if F:
            await s.push_typed(F[0].c, '270cm'); await s.view('iso'); m = await s.model(); lo, hi = bbox(m)
            okh = abs(lo[1]) <= MM and abs(hi[1] - 2.7) <= MM; out.append(f'"270cm" → altura {hi[1]-lo[1]:.4f}')
            top = find_faces(m, lambda F: F.axis() == 1 and abs(F.c[1] - hi[1]) < 1e-6)
            if top:
                await s.push_typed(top[0].c, '300mm'); m = await s.snap('B5'); lo, hi = bbox(m)
                okh2 = abs(hi[1] - 3.0) <= MM and len(m['f']) == 6; out.append(f'"300mm" no topo → altura {hi[1]:.4f}, {len(m["f"])} faces')
        rec('B5', 'PASS' if okr and okh and okh2 else 'FAIL', '; '.join(out))
    except Exception as e: rec('B5', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B6 corrigir escrevendo depois de desenhar à mão
    s = await fresh()
    try:
        await s.tool('rect'); ok, (x, y) = await s.onscreen((0, 0, 0)); xe, ye, _ = await s.proj((2.3, 0, -1.6))
        await s.d.pen_drag([(x + (xe - x) * i / 10 + (2 if i % 2 else 0), y + (ye - y) * i / 10) for i in range(11)])
        await s.vcb('5;2'); m = await s.snap('B6'); F = faces(m)
        rec('B6', 'PASS' if len(F) == 1 and dims_close(F[0], [5, 2]) else 'FAIL', f'{len(F)} face(s), {fmtd(F[0].dims()) if F else "-"} (pedido 5×2)')
    except Exception as e: rec('B6', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B7/B8/B9 encaixes num retângulo existente 4×3
    for tid, kind in (('B7', 'end'), ('B8', 'mid'), ('B9', 'edge')):
        s = await fresh()
        try:
            await s.rect_typed((0, 0, 0), '4;3'); await s.view('iso'); m0 = await s.model(); need_faces(m0, 1, 'retângulo 4×3'); F = faces(m0)[0]
            lo, hi = F.lo, F.hi
            if kind == 'end': target = np.array([hi[0], 0, hi[2]])
            elif kind == 'mid': target = np.array([(lo[0] + hi[0]) / 2, 0, hi[2]])
            else: target = np.array([lo[0] + 0.25 * (hi[0] - lo[0]), 0, hi[2]])
            tx, ty, _ = await s.proj(target.tolist()); fx, fy, _ = await s.proj(F.c.tolist())
            dvec = nrm(np.array([tx - fx, ty - fy])); off = {'end': 7, 'mid': 6, 'edge': 5}[kind]
            sx, sy = tx + dvec[0] * off, ty + dvec[1] * off
            ex, ey, _ = await s.proj((target + np.array([1.4, 0, 1.1])).tolist())
            await s.tool('rect')
            await s.d.pen_drag([(sx + (ex - sx) * t / 10, sy + (ey - sy) * t / 10) for t in range(11)])
            m1 = await s.snap(tid); nf = new_faces(m0, m1)
            if not nf: rec(tid, 'FAIL', 'nenhuma face nova'); continue
            Pn = np.vstack([G.P for G in nf])
            if kind in ('end', 'mid'):
                dist = float(np.min(np.linalg.norm(Pn - target, axis=1)))
                rec(tid, 'PASS' if dist < 1e-6 else 'FAIL', f'canto mais próximo do {"vértice" if kind=="end" else "ponto médio"} a {dist*1000:.1f} mm (pedido exato) — começou a {off} px')
            else:
                dz = float(np.min(np.abs(Pn[:, 2] - hi[2])))
                rec(tid, 'PASS' if dz < 1e-6 else 'FAIL', f'primeiro canto a {dz*1000:.1f} mm da aresta (pedido exato) — começou a {off} px')
        except Exception as e: rec(tid, 'FAIL', f'erro: {e}')
        finally: await s.close()

    # B10 linha trava no eixo
    s = await fresh()
    try:
        if not await s.has_tool('line'): rec('B10', 'NOT-IMPLEMENTED', 'não existe ferramenta Linha (data-tool="line")')
        else:
            await s.tool('line'); m0 = await s.model()
            a = (0, 0, 0); b = (3, 0, -3 * math.tan(math.radians(3)))
            x0, y0 = await s.pen_tap_world(a); xb, yb, _ = await s.proj(b)
            await s.d.pen_hover_path(x0, y0, xb, yb); await s.d.pen_tap(xb, yb)
            await s.pg.keyboard.press('Escape'); m1 = await s.snap('B10')
            E = edges_of(m1) - edges_of(m0) if m0 else edges_of(m1)
            V = np.array(m1['v']) if m1['v'] else np.zeros((0, 3))
            if not E: rec('B10', 'FAIL', 'nenhuma aresta criada')
            else:
                dev = min(axis_dev_deg(V[j] - V[i]) for i, j in E)
                rec('B10', 'PASS' if dev <= AXIS_DEG else 'FAIL', f'aresta a {dev:.2f}° do eixo vermelho (desenhada a 3°)')
    except Exception as e: rec('B10', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # B11 linha com comprimento escrito
    s = await fresh()
    try:
        if not await s.has_tool('line'): rec('B11', 'NOT-IMPLEMENTED', 'não existe ferramenta Linha (data-tool="line")')
        else:
            await s.tool('line'); m0 = await s.model()
            x0, y0 = await s.pen_tap_world((0, 0, 2)); xb, yb, _ = await s.proj((1, 0, 2.03))
            await s.d.pen_hover_path(x0, y0, xb, yb); await s.vcb('3,5'); await s.pg.keyboard.press('Escape')
            m1 = await s.snap('B11'); V = np.array(m1['v']) if m1['v'] else np.zeros((0, 3))
            E = edges_of(m1) - (edges_of(m0) if m0 else set())
            best = min(((abs(np.linalg.norm(V[j] - V[i]) - 3.5), axis_dev_deg(V[j] - V[i])) for i, j in E), default=None)
            if best is None: rec('B11', 'FAIL', 'nenhuma aresta criada')
            else: rec('B11', 'PASS' if best[0] <= MM and best[1] <= AXIS_DEG else 'FAIL', f'erro de comprimento {best[0]*1000:.1f} mm, desvio {best[1]:.2f}°')
    except Exception as e: rec('B11', 'FAIL', f'erro: {e}')
    finally: await s.close()

# --------------------------------------------------------------------------- C: construir
async def section_C(br):
    s = await (S(br, PHONE)).open()
    try:
        # C1 chão 6×4
        await s.rect_typed((0, 0, 0), '6;4'); m = await s.snap('C1'); F = faces(m)
        okc1 = len(F) == 1 and dims_close(F[0], [6, 4]) and np.max(np.abs(F[0].P[:, 1])) < 1e-9
        rec('C1', 'PASS' if okc1 else 'FAIL', f'{len(F)} face(s), {fmtd(F[0].dims()) if F else "-"} no chão')
        # C2 paredes 2,7 (caixa)
        if F:
            await s.push_typed(F[0].c, '2,7')
        m = await s.snap('C2'); lo, hi = bbox(m) if m['v'] else (np.zeros(3), np.zeros(3))
        cnt = {}
        for f in m['f']:
            for L in [f['o']] + list(f.get('h') or []):
                for i in range(len(L)):
                    k = tuple(sorted((L[i], L[(i + 1) % len(L)]))); cnt[k] = cnt.get(k, 0) + 1
        closed = cnt and all(v == 2 for v in cnt.values())
        okc2 = abs(lo[1]) <= MM and abs(hi[1] - 2.7) <= MM and len(m['f']) == 6 and closed
        rec('C2', 'PASS' if okc2 else 'FAIL', f'y {lo[1]:.4f}…{hi[1]:.4f}, {len(m["f"])} faces, sólido fechado: {bool(closed)}')
        await s.view('iso')
        zf = hi[2]; x0 = lo[0]
        if not okc2:
            for t in ('C3', 'C4'): rec(t, 'FAIL', 'preparação falhou: a caixa 6×4×2,7 (C1/C2) não foi construída')
            return
        front = lambda m: find_faces(m, lambda G: G.axis() == 2 and G.n[2] > 0 and abs(G.c[2] - zf) < 1e-4 and G.area > 5)
        # C3 janela 1,2×1,1 com peitoril 0,9
        try:
            m0 = await s.model(); how = 'toque direto'
            if await s.has_tool('tape'):
                how = 'guias com fita métrica'
                await s.tool('tape')
                xa, ya = await s.pen_tap_world((x0 + 3, 0, zf)); xb, yb, _ = await s.proj((x0 + 3, 0.5, zf))
                await s.d.pen_hover_path(xa, ya, xb, yb); await s.vcb('0,9')
                await s.tool('tape')
                xa, ya = await s.pen_tap_world((x0, 1.5, zf)); xb, yb, _ = await s.proj((x0 + 0.5, 1.5, zf))
                await s.d.pen_hover_path(xa, ya, xb, yb); await s.vcb('1')
            await s.rect_typed((x0 + 1.0, 0.9, zf), '1,2;1,1')
            m1 = await s.snap('C3')
            W = find_faces(m1, lambda G: G.axis() == 2 and abs(G.c[2] - zf) < 5e-3 and dims_close(G, [1.2, 1.1]))
            if not W: rec('C3', 'FAIL', 'não apareceu face 1,2×1,1 na parede da frente')
            else:
                G = W[0]; sill = G.lo[1]; xo = G.lo[0] - x0
                is_hole = any(set(L) == set(G.o) for Fr in front(m1) for L in Fr.h)
                probs = []
                if abs(sill - 0.9) > MM: probs.append(f'peitoril ficou a {sill:.3f} m (pedido 0,900; não há forma de o pôr exato: sem guias/mover)')
                if abs(G.c[2] - zf) > 1e-6: probs.append(f'janela fora do plano da parede ({(G.c[2]-zf)*1000:.1f} mm)')
                if not is_hole: probs.append('janela não recorta a parede')
                rec('C3', 'PASS' if not probs else 'FAIL', ('; '.join(probs) or f'peitoril {sill:.4f}, a {xo:.3f} m do canto') + f' [{how}]')
        except Exception as e: rec('C3', 'FAIL', f'erro: {e}')
        # C4 porta 0,9×2,1 a tocar no chão
        try:
            m0 = await s.model()
            await s.tool('rect'); await s.pen_tap_world((x0 + 3.5, 0.0, zf), dy=-2); await s.vcb('0,9;2,1')
            m1 = await s.snap('C4'); await s.shot('C4_casa_janela_porta.png')
            D = new_faces(m0, m1)
            D = [G for G in D if dims_close(G, [0.9, 2.1], 0.02)]
            if not D: rec('C4', 'FAIL', 'não apareceu face 0,9×2,1 (o toque junto à aresta do chão caiu fora da parede ou noutro plano)')
            else:
                G = D[0]; probs = []
                if not dims_close(G, [0.9, 2.1]): probs.append(f'medidas {fmtd(G.dims())}')
                if abs(G.lo[1]) > MM: probs.append(f'fundo da porta a {G.lo[1]*1000:.0f} mm do chão (sem encaixe na aresta)')
                if G.axis() != 2 or abs(G.c[2] - zf) > 1e-6: probs.append(f'porta não está no plano da parede (desvio {(G.c[2]-zf)*1000:.1f} mm, eixo {G.axis()})')
                cover = [Fr.idx for Fr in faces(m1) if Fr.idx != G.idx and Fr.axis() == 2 and abs(Fr.c[2] - zf) < 5e-3 and Fr.contains(np.array([G.c[0], G.c[1], Fr.o0[2]]))]
                if cover: probs.append('a parede continua por trás da porta (faces sobrepostas)')
                rec('C4', 'PASS' if not probs else 'FAIL', '; '.join(probs) or 'porta assente no chão e recortada na parede')
        except Exception as e: rec('C4', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # C5/C6 parede com espessura e abertura real
    s = await (S(br, PHONE)).open()
    try:
        await s.rect_typed((0, 0, 0), '6;0,2'); m = await s.model(); F = faces(m)
        if F: await s.push_typed(F[0].c, '2,7')
        m = await s.model(); need_faces(m, 6, 'parede 6×0,2×2,7'); lo, hi = bbox(m); zf = hi[2]; x0 = lo[0]
        await s.view('iso')
        await s.rect_typed((x0 + 2.4, 0.9, zf), '1,2;1,1'); m = await s.model()
        W = find_faces(m, lambda G: G.axis() == 2 and abs(G.c[2] - zf) < 5e-3 and dims_close(G, [1.2, 1.1]))
        if not W: rec('C5', 'FAIL', 'não foi possível desenhar a janela na parede')
        else:
            G = W[0]; c = G.c
            a = await s.proj(c.tolist()); b = await s.proj((c - np.array([0, 0, 0.1])).tolist())
            dv = nrm(np.array([b[0] - a[0], b[1] - a[1]]))
            await s.tool('push')
            await s.d.pen_drag([(a[0] + dv[0] * 3 * t, a[1] + dv[1] * 3 * t) for t in range(11)])
            await s.vcb('0,2'); m1 = await s.snap('C5'); await s.shot('C5_parede_abertura.png')
            hits = seg_hits_faces(m1, [c[0], c[1], zf + 0.05], [c[0], c[1], lo[2] - 0.05])
            cnt = {}
            for f in m1['f']:
                for L in [f['o']] + list(f.get('h') or []):
                    for i in range(len(L)):
                        k = tuple(sorted((L[i], L[(i + 1) % len(L)]))); cnt[k] = cnt.get(k, 0) + 1
            bad = sum(1 for v in cnt.values() if v != 2)
            probs = []
            if hits: probs.append(f'a janela continua tapada: {len(hits)} face(s) no vão (faces {hits})')
            if bad: probs.append(f'{bad} arestas não-manifold')
            rec('C5', 'PASS' if not probs else 'FAIL', '; '.join(probs) or 'vão aberto de lado a lado, sólido fechado')
        # C6 esticar topo da parede
        m0 = await s.model(); lo, hi = bbox(m0)
        top = find_faces(m0, lambda G: G.axis() == 1 and G.n[1] > 0 and abs(G.c[1] - hi[1]) < 1e-6)
        if not top: rec('C6', 'FAIL', 'topo da parede não encontrado')
        else:
            await s.push_typed(top[0].c, '0,3'); m1 = await s.snap('C6'); lo1, hi1 = bbox(m1)
            ok = abs(hi1[1] - hi[1] - 0.3) <= MM and len(m1['f']) == len(m0['f']) and abs(lo1[1]) < MM
            rec('C6', 'PASS' if ok else 'FAIL', f'altura {hi[1]:.3f}→{hi1[1]:.4f}, faces {len(m0["f"])}→{len(m1["f"])}')
    except Exception as e:
        for t in ('C5', 'C6'):
            if not any(r[0] == t for r in RESULTS): rec(t, 'FAIL', f'erro: {e}')
    finally: await s.close()

    # C7 paredes com espessura via Offset
    s = await (S(br, PHONE)).open()
    try:
        if not await s.has_tool('offset'): rec('C7', 'NOT-IMPLEMENTED', 'não existe ferramenta Offset (data-tool="offset"): não há forma de fazer paredes ocas com espessura a partir do chão')
        else:
            await s.rect_typed((0, 0, 0), '6;4'); m0 = await s.model(); need_faces(m0, 1, 'chão 6×4'); F = faces(m0)[0]
            await s.tool('offset'); a = await s.proj(F.c.tolist()); e = await s.proj(F.P[0].tolist())
            sx, sy = e[0] + (a[0] - e[0]) * 0.3, e[1] + (a[1] - e[1]) * 0.3
            await s.d.pen_drag([(sx + (a[0] - sx) * t / 8 * 0.3, sy + (a[1] - sy) * t / 8 * 0.3) for t in range(9)])
            await s.vcb('0,2')
            await s.push_typed((F.lo[0] + 0.1, 0, (F.lo[2] + F.hi[2]) / 2), '2,7'); m1 = await s.snap('C7')
            V = np.array(m1['v']); top = V[np.abs(V[:, 1] - 2.7) < MM]
            inner = find_faces(m1, lambda G: G.axis() == 1 and abs(G.c[1]) < 1e-6 and dims_close(G, [5.6, 3.6]))
            ok = len(top) >= 8 and bool(inner)
            rec('C7', 'PASS' if ok else 'FAIL', f'{len(top)} vértices a 2,7 m; chão interior 5,6×3,6: {"sim" if inner else "não"}')
    except Exception as e: rec('C7', 'FAIL', f'erro: {e}')
    finally: await s.close()

    # C8 forma fechada com a Linha → face
    s = await (S(br, PHONE)).open()
    try:
        if not await s.has_tool('line'): rec('C8', 'NOT-IMPLEMENTED', 'não existe ferramenta Linha (data-tool="line")')
        else:
            await s.tool('line'); pts = [(-2, 0, 1), (1, 0, 1), (1, 0, -1), (-0.5, 0, -2.5), (-2, 0, -1), (-2, 0, 1)]
            for p in pts: await s.pen_tap_world(p)
            await s.pg.keyboard.press('Escape'); m = await s.snap('C8')
            P5 = np.array(pts[:5], float)
            ok = [G for G in faces(m) if len(G.o) == 5 and np.max(np.abs(G.P[:, 1])) < 1e-9
                  and all(np.min(np.linalg.norm(G.P - q, axis=1)) < 0.05 for q in P5)]
            rec('C8', 'PASS' if ok else 'FAIL', 'face de 5 lados criada' if ok else f'nenhuma face de 5 lados ({len(m["f"])} faces, {len(m.get("e") or [])} arestas soltas)')
    except Exception as e: rec('C8', 'FAIL', f'erro: {e}')
    finally: await s.close()

# --------------------------------------------------------------------------- D: robustez
def eqm(a, b, tol=1e-9):
    if a is None or b is None: return a == b
    if len(a['v']) != len(b['v']) or len(a['f']) != len(b['f']): return False
    if a['v'] and np.max(np.abs(np.array(a['v'], float) - np.array(b['v'], float))) > tol: return False
    norm = lambda m: [(f['o'], [list(L) for L in (f.get('h') or [])], f.get('c')) for f in m['f']]
    return norm(a) == norm(b) and (a.get('e') or []) == (b.get('e') or [])

def check_model(m):
    """devolve dict de problemas por categoria."""
    out = {'nan': [], 'planar': 0.0, 'dup': [], 'orient': [], 'overlap': []}
    V = np.array(m['v'], float) if m['v'] else np.zeros((0, 3))
    if not np.all(np.isfinite(V)): out['nan'].append('vértices não finitos')
    F = faces(m)
    for G in F:
        for L in [G.P] + G.H:
            dev = float(np.max(np.abs((L - G.o0) @ G.n))) if len(L) else 0; out['planar'] = max(out['planar'], dev)
        if len(set(G.o)) < 3 or G.area < 1e-8: out['dup'].append(f'face degenerada {G.idx}')
    keys = {}
    for G in F:
        k = tuple(sorted(G.o)); keys.setdefault(k, []).append(G.idx)
    out['dup'] += [f'faces duplicadas {v}' for v in keys.values() if len(v) > 1]
    if len(V) > 1:
        for i in range(len(V)):
            d = np.linalg.norm(V[i + 1:] - V[i], axis=1)
            if np.any(d < 1e-6): out['dup'].append(f'vértice {i} duplicado'); break
    directed = {}
    for f in m['f']:
        for L in [f['o']] + list(f.get('h') or []):
            for i in range(len(L)):
                e = (L[i], L[(i + 1) % len(L)]); directed[e] = directed.get(e, 0) + 1
    und = {}
    for (a, b), c in directed.items(): und[tuple(sorted((a, b)))] = und.get(tuple(sorted((a, b))), 0) + c
    nm = [k for k, c in und.items() if c > 2]
    if nm: out['dup'].append(f'{len(nm)} arestas usadas por >2 faces')
    out['orient'] = [e for e, c in directed.items() if c > 1 or (und[tuple(sorted(e))] == 2 and directed.get((e[1], e[0]), 0) != 1)]
    for i in range(len(F)):
        for j in range(len(F)):
            if i == j: continue
            A, B = F[i], F[j]
            if abs(A.n.dot(B.n)) < 0.9999: continue
            if abs(B.n.dot(A.o0) - B.plane_d()) > 5e-3: continue
            if np.any(A.hi < B.lo - 5e-3) or np.any(B.hi < A.lo - 5e-3): continue
            hit = False
            for s_ in np.linspace(0.08, 0.92, 7):
                for t_ in np.linspace(0.08, 0.92, 7):
                    p2 = (min(x for x, _ in A.p2) + s_ * (max(x for x, _ in A.p2) - min(x for x, _ in A.p2)),
                          min(y for _, y in A.p2) + t_ * (max(y for _, y in A.p2) - min(y for _, y in A.p2)))
                    if not (in_poly(p2, A.p2) and not any(in_poly(p2, h) for h in A.h2)): continue
                    p3 = A.o0 + A.u * p2[0] + A.v * p2[1]
                    p3b = p3 - B.n * (B.n.dot(p3) - B.plane_d())
                    if B.contains(p3b): hit = True; break
                if hit: break
            if hit and (j, i) not in [(x[1], x[0]) for x in out['overlap']]: out['overlap'].append((i, j))
    return out

async def section_D(br):
    s = await (S(br, PHONE)).open()
    try:
        try:
            states = [await s.model()]
            await s.rect_typed((-2, 0, 1.5), '4;3'); states.append(await s.model()); need_faces(states[-1], 1, 'retângulo 4×3')
            F = faces(states[-1]); await s.push_typed(F[0].c, '2,7'); states.append(await s.model()); need_faces(states[-1], 6, 'caixa')
            lo, hi = bbox(states[-1]); await s.view('iso')
            await s.rect_typed((lo[0] + 1, 1, hi[2]), '1;1'); states.append(await s.model())
            await s.snap('D1 final')
        except Exception as e:
            for t in ('D1', 'D2', 'D9'): rec(t, 'FAIL', f'{e}')
            return
        # D1 desfazer/refazer
        try:
            ok = True; notes = []
            if not await s.pg.query_selector('#undo'): rec('D1', 'NOT-IMPLEMENTED', 'sem botão #undo/#redo')
            else:
                for k in range(3, 0, -1):
                    await s.pg.tap('#undo'); await s.pg.wait_for_timeout(80)
                    if not eqm(await s.model(), states[k - 1]): ok = False; notes.append(f'desfazer #{4-k} não repôs o estado')
                for k in range(1, 4):
                    await s.pg.tap('#redo'); await s.pg.wait_for_timeout(80)
                    if not eqm(await s.model(), states[k]): ok = False; notes.append(f'refazer #{k} não repôs o estado')
                rec('D1', 'PASS' if ok else 'FAIL', '; '.join(notes) or '3× desfazer e 3× refazer repõem o modelo exato')
        except Exception as e: rec('D1', 'FAIL', f'erro: {e}')
        # D2 recarregar
        try:
            before = await s.model(); await s.pg.reload(); await s.pg.wait_for_timeout(800); after = await s.model()
            rec('D2', 'PASS' if eqm(before, after) and before['f'] else 'FAIL', f'{len(before["f"])} faces antes, {len(after["f"]) if after else 0} depois de recarregar')
        except Exception as e: rec('D2', 'FAIL', f'erro: {e}')
        # D9 texto inválido
        try:
            b = await s.model(); n0 = len(ERRORS)
            await s.tool('push'); await s.vcb('abc'); await s.tool('rect'); await s.vcb('4;;x')
            a = await s.model()
            rec('D9', 'PASS' if eqm(a, b) and len(ERRORS) == n0 else 'FAIL', 'texto inválido rejeitado sem mexer no modelo' if eqm(a, b) else 'texto inválido alterou o modelo')
        except Exception as e: rec('D9', 'FAIL', f'erro: {e}')
    finally: await s.close()

def global_D():
    nan = []; pl = 0; dup = []; ori = []; ov = []
    for label, m in SNAPS:
        c = check_model(m)
        if c['nan']: nan.append(label)
        pl = max(pl, c['planar'])
        if c['dup']: dup.append(f'{label}: {c["dup"][0]}')
        if c['orient']: ori.append(f'{label} ({len(c["orient"])} arestas)')
        if c['overlap']: ov.append(f'{label}: faces {c["overlap"][0]}')
    errs = sorted(set(ERRORS))
    rec('D3', 'PASS' if not errs else 'FAIL', 'sem erros na consola' if not errs else f'{len(errs)} erro(s): ' + ' | '.join(errs[:3]))
    rec('D4', 'PASS' if not nan else 'FAIL', f'{len(SNAPS)} modelos verificados' if not nan else 'NaN em ' + ', '.join(nan))
    rec('D5', 'PASS' if pl < 1e-6 else 'FAIL', f'desvio máximo de planaridade {pl:.2e} m')
    rec('D6', 'PASS' if not dup else 'FAIL', 'sem duplicados/degenerados/não-manifold' if not dup else '; '.join(dup[:4]))
    rec('D7', 'PASS' if not ori else 'FAIL', 'normais coerentes' if not ori else 'orientação incoerente em ' + ', '.join(ori[:4]))
    rec('D8', 'PASS' if not ov else 'FAIL', 'sem faces sobrepostas (z-fighting)' if not ov else 'faces coplanares sobrepostas em ' + '; '.join(ov[:4]))

# --------------------------------------------------------------------------- E: UX telemóvel
TARGET_JS = r"""() => {
  const sel='button, input:not([type=hidden]), select, textarea, [role=button], label.row, a[href]';
  const out=[];
  for (const el of document.querySelectorAll(sel)) {
    if (!__ex.vis(el)) continue; if (el.type==='file' && el.hidden) continue;
    const r=el.getBoundingClientRect(); if (r.bottom<0||r.top>innerHeight) continue;
    if (r.width<44-0.5||r.height<44-0.5) out.push((el.id?'#'+el.id:(el.dataset.tool?'[data-tool='+el.dataset.tool+']':(el.dataset.view?'[data-view='+el.dataset.view+']':el.tagName.toLowerCase()+(el.getAttribute('aria-label')?'['+el.getAttribute('aria-label')+']':''))))+' '+Math.round(r.width)+'×'+Math.round(r.height));
  }
  return out; }"""

async def section_E(br):
    small_targets = {}; overflow = {}
    for size in (PHONE, SMALL):
        s = await (S(br, size)).open()
        try:
            tag = f'{size[0]}px'
            bad = await s.ev(TARGET_JS)
            await s.tool('paint'); bad += await s.ev(TARGET_JS); await s.tool('rect')
            if await s.pg.query_selector('#views'):
                await s.pg.tap('#views'); await s.pg.wait_for_timeout(120); bad += await s.ev(TARGET_JS); await s.pg.touchscreen.tap(size[0] / 2, 20); await s.pg.wait_for_timeout(120)
            if await s.pg.query_selector('#menu'):
                await s.pg.tap('#menu'); await s.pg.wait_for_timeout(120); bad += await s.ev(TARGET_JS); await s.pg.touchscreen.tap(size[0] / 2, 20); await s.pg.wait_for_timeout(120)
            small_targets[tag] = sorted(set(bad))
            ov = await s.ev(r"""() => { const W=innerWidth, out=[];
              if (document.documentElement.scrollWidth>W+0.5) out.push('página mais larga que o ecrã ('+document.documentElement.scrollWidth+'px)');
              for (const el of document.querySelectorAll('body *')) { if(!__ex.vis(el)) continue; const r=el.getBoundingClientRect();
                if (r.right>W+0.5||r.left<-0.5) { let a=el.parentElement, clipped=false;
                  while(a&&a!==document.body){ const ox=getComputedStyle(a).overflowX; if(ox!=='visible'){ const ar=a.getBoundingClientRect(); if(ar.right<=W+0.5&&ar.left>=-0.5){clipped=true;break;} } a=a.parentElement; }
                  if(!clipped && !(el.parentElement && el.parentElement.closest('svg'))) out.push((el.id||el.dataset.tool||el.tagName)+' sai do ecrã'); } }
              for (const b of document.querySelectorAll('#tools button')) if (b.scrollWidth>b.clientWidth+1) out.push('texto cortado em '+b.dataset.tool);
              const ctr=[...document.querySelectorAll('#stage button, #stage input, #stage form')].filter(__ex.vis).map(e=>[e,e.getBoundingClientRect()]);
              for (let i=0;i<ctr.length;i++) for (let j=i+1;j<ctr.length;j++){ const [a,ra]=ctr[i],[b,rb]=ctr[j]; if(a.contains(b)||b.contains(a)) continue;
                if (ra.left<rb.right&&rb.left<ra.right&&ra.top<rb.bottom&&rb.top<ra.bottom) out.push((a.id||a.tagName)+' sobrepõe '+(b.id||b.tagName)); }
              return [...new Set(out)].slice(0,8); }""")
            overflow[tag] = ov
            hid = await s.ev("[...document.querySelectorAll('#tools button')].filter(b=>{const r=b.getBoundingClientRect();return r.right>innerWidth+0.5||r.left<-0.5}).map(b=>b.dataset.tool)")
            if hid: HIDDEN_TOOLS[tag] = hid
            await s.shot(f'E_ecra_{tag}.png')
        finally: await s.close()
    rec('E1', 'PASS' if not any(small_targets.values()) else 'FAIL',
        '; '.join(f'{k}: ' + (', '.join(v[:6]) + (f' (+{len(v)-6})' if len(v) > 6 else '') if v else 'ok') for k, v in small_targets.items()))
    note = ('; nota: barra com scroll esconde ' + '; '.join(f'{k}: {v}' for k, v in HIDDEN_TOOLS.items())) if HIDDEN_TOOLS else ''
    rec('E2', 'PASS' if not any(overflow.values()) else 'FAIL', '; '.join(f'{k}: ' + (', '.join(v) if v else 'ok') for k, v in overflow.items()) + note)

    s = await (S(br, PHONE)).open()
    try:
        # E3 caixa de medidas com teclado aberto
        try:
            meta = await s.ev("(document.querySelector('meta[name=viewport]')||{}).content||''")
            await s.tool('rect'); r = await s.crect(); cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            W = await s.ev('a=>__ex.ground(a[0],a[1])', [cx, cy]); await s.d.pen_tap(cx, cy)
            await s.pg.tap('#vcbIn'); await s.pg.wait_for_timeout(100)
            kb = 360; H = PHONE[1] - kb
            if 'resizes-content' in meta:
                await s.pg.set_viewport_size({'width': PHONE[0], 'height': H}); await s.pg.wait_for_timeout(250)
                win = (0, H); mode = 'layout redimensionado (interactive-widget=resizes-content)'
            else:
                ib = await s.ev("(()=>{const r=document.querySelector('#vcbIn').getBoundingClientRect();return [r.top,r.bottom]})()")
                bottom = min(PHONE[1], ib[1] + 8); win = (bottom - H, bottom); mode = 'Chrome Android: só o visual viewport encolhe; o browser desloca até ao campo'
            ib = await s.ev("(()=>{const r=document.querySelector('#vcbIn').getBoundingClientRect();return [r.top,r.bottom]})()")
            r2 = await s.crect(); vis_canvas = max(0, min(r2[3], win[1]) - max(r2[1], win[0]))
            # zona do canvas tapada pela própria caixa e botões
            anchor = await s.proj(W)
            probs = []
            if not (ib[0] >= win[0] and ib[1] <= win[1]): probs.append('campo de medidas tapado pelo teclado')
            if vis_canvas < 0.45 * H: probs.append(f'só {vis_canvas:.0f}px de desenho visíveis com teclado ({vis_canvas/H*100:.0f}%)')
            if not (win[0] <= anchor[1] <= win[1]): probs.append('o canto que estava a desenhar ficou escondido')
            await s.pg.keyboard.type('4;3'); await s.pg.keyboard.press('Enter'); await s.pg.wait_for_timeout(150)
            m = await s.snap('E3'); F = faces(m)
            if not (len(F) == 1 and dims_close(F[0], [4, 3])): probs.append('o retângulo em curso perdeu-se ao abrir o teclado')
            await s.pg.set_viewport_size({'width': PHONE[0], 'height': PHONE[1]})
            rec('E3', 'PASS' if not probs else 'FAIL', ('; '.join(probs) or f'campo visível, {vis_canvas:.0f}px de desenho, retângulo 4×3 criado') + f' [{mode}]')
        except Exception as e: rec('E3', 'FAIL', f'erro: {e}')
    finally: await s.close()

    s = await (S(br, PHONE)).open()
    try:
        # E4 dica diz o passo seguinte
        try:
            h = [await s.ev('__ex.hint()')]
            await s.tool('rect'); h.append(await s.ev('__ex.hint()'))
            await s.pen_tap_world((-2, 0, 1.5)); h.append(await s.ev('__ex.hint()'))
            await s.vcb('4;3'); h.append(await s.ev('__ex.hint()'))
            m = await s.model(); F = faces(m)
            await s.tool('push'); h.append(await s.ev('__ex.hint()'))
            if F: await s.pen_tap_world(F[0].c.tolist())
            h.append(await s.ev('__ex.hint()'))
            await s.vcb('2,7'); h.append(await s.ev('__ex.hint()'))
            probs = []
            if any(not x for x in h): probs.append('dica vazia nalgum passo')
            if h[2] == h[1]: probs.append('dica não muda depois do 1.º canto')
            if not any(k in h[2].lower() for k in ('medid', 'escreve', ';', 'canto')): probs.append('depois do 1.º canto não diz como acabar/escrever medidas')
            if not any(k in h[3].lower() for k in ('push', 'altura', 'volume', 'puxa')): probs.append('depois do retângulo não sugere dar altura')
            if h[5] == h[4]: probs.append('dica não muda ao começar push/pull')
            if any(len(x) > 90 for x in h): probs.append('dica demasiado longa')
            rec('E4', 'PASS' if not probs else 'FAIL', '; '.join(probs) or 'dicas: ' + ' → '.join(f'"{x}"' for x in h[2:4]))
        except Exception as e: rec('E4', 'FAIL', f'erro: {e}')
        # E5 teclado permite escrever separador e unidades
        try:
            im = await s.ev("document.querySelector('#vcbIn').getAttribute('inputmode')||''")
            keys = await s.ev("[...document.querySelectorAll('[data-key]')].map(b=>b.dataset.key)")
            numeric = im in ('decimal', 'numeric', 'tel')
            ok = (not numeric) or (';' in keys and any(k in keys for k in ('cm', 'm')))
            rec('E5', 'PASS' if ok else 'FAIL', f'inputmode="{im}"' + ('' if ok else ': o teclado numérico do Android não tem ";" nem letras, logo "4;3" e "270cm" não se conseguem escrever no telemóvel, e a app não tem teclas próprias [data-key]'))
        except Exception as e: rec('E5', 'FAIL', f'erro: {e}')
    finally: await s.close()

    s = await (S(br, PHONE)).open()
    try:
        # E6 dedo navega, caneta desenha
        try:
            await s.tool('rect'); r = await s.crect(); cx, cy = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
            # v0.3.2: sem botão «Dedo» — o dedo navega quando há caneta; a S Pen passa por cima antes (como num S24 Ultra real)
            await s.d.pen_hover(cx, cy - 200); await s.pg.wait_for_timeout(400)
            c0 = await s.cam(); await s.d.finger_drag(cx - 80, cy, cx + 80, cy + 30, 12)
            # espera a inércia parar (até 3 s; antes era um tempo fixo e o resultado dependia da carga da máquina)
            prev = None
            for _ in range(30):
                await s.pg.wait_for_timeout(100); c1 = await s.cam()
                if prev is not None and np.linalg.norm(np.array(prev['pos']) - np.array(c1['pos'])) < 1e-6: break
                prev = c1
            m = await s.model(); moved = np.linalg.norm(np.array(c0['pos']) - np.array(c1['pos'])) > 1e-3
            nf = len(m['f']) if m else 0
            # a caneta desenha onde o chão está à vista depois de rodar (um utilizador não desenha no céu)
            px, py = cx - 60, cy + 40
            ok_o, (ox, oy) = await s.onscreen((0, 0, 0), margin=90)
            if ok_o: px, py = min(max(ox - 60, r[0] + 40), r[2] - 170), min(max(oy - 30, r[1] + 220), r[3] - 260)  # longe das barras
            t_before = await s.ev('window.__casa ? __casa.tool : null')
            await s.d.pen_drag([(px + 12 * i, py + 6 * i) for i in range(11)])
            m2 = await s.model(); nf2 = len(m2['f'])
            ok = moved and nf == 0 and nf2 == 1
            diag = '' if ok else f' [ferramenta {t_before}, estado {await s.ev("window.__casa && __casa.state ? __casa.state.kind : null")}, caneta em ({px:.0f},{py:.0f})]'
            rec('E6', 'PASS' if ok else 'FAIL', f'dedo: câmara {"mexeu" if moved else "parada"}, {nf} faces; caneta: {nf2} face(s)' + diag)
            if nf2: await s.pg.tap('#undo'); await s.pg.wait_for_timeout(80)  # E8 começa sem o retângulo do E6 (antes dependia de onde ele caía)
        except Exception as e: rec('E6', 'FAIL', f'erro: {e}')
        # E7 ferramentas essenciais
        tools = await s.ev("[...document.querySelectorAll('#tools button[data-tool]')].map(b=>b.dataset.tool)")
        miss = [t for t in ESSENTIAL_TOOLS if t not in tools]
        rec('E7', 'PASS' if not miss else 'FAIL', f'existem {tools}; faltam {miss}' if miss else f'todas presentes: {tools}')
        # E8 a caneta a pairar mostra o que vai acontecer
        try:
            from PIL import Image, ImageChops
            await s.rect_typed((-2, 0, 1.5), '4;3'); m = await s.model(); F = faces(m)
            await s.push_typed(F[0].c, '2'); await s.view('iso'); m = await s.model(); lo, hi = bbox(m)
            await s.tool('push'); await s.d.pen_hover(5, (await s.crect())[1] + 5); await s.pg.wait_for_timeout(150)
            a = Image.open(io.BytesIO(await s.pg.screenshot())).convert('RGB')
            x, y, _ = await s.proj([(lo[0] + hi[0]) / 2, 1.0, hi[2]]); await s.d.pen_hover(x, y); await s.pg.wait_for_timeout(150)
            b = Image.open(io.BytesIO(await s.pg.screenshot())).convert('RGB')
            diff = np.array(ImageChops.difference(a, b)).sum(2); n = int((diff > 30).sum())
            rec('E8', 'PASS' if n > 400 else 'FAIL', f'{n} píxeis mudaram ao pairar a caneta sobre uma face com Push/Pull')
        except Exception as e: rec('E8', 'FAIL', f'erro: {e}')
    finally: await s.close()

# --------------------------------------------------------------------------- relatório
def load_titles():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'exam.md')
    if not os.path.exists(p): return
    import re
    for line in open(p, encoding='utf-8'):
        mm = re.match(r'^###\s+([A-E]\d+)\s*[—-]\s*(.+)$', line.strip())
        if mm: TITLES[mm.group(1)] = mm.group(2).strip()

def write_results(t0):
    order = lambda r: (r[0][0], int(r[0][1:]))
    rs = sorted(RESULTS, key=order)
    names = {'A': 'Navegação', 'B': 'Precisão', 'C': 'Construir', 'D': 'Robustez', 'E': 'UX telemóvel'}
    tot = len(rs); ok = sum(1 for r in rs if r[2] == 'PASS')
    L = [f'# Resultados do exame — Casa 3D', '', f'App: `{APP}`  ', f'Data: {time.strftime("%Y-%m-%d %H:%M")} · duração {time.time()-t0:.0f}s · ecrã {PHONE[0]}×{PHONE[1]} (+{SMALL[0]}×{SMALL[1]} nos testes E1/E2)', '',
         f'## Nota: {ok}/{tot} ({ok/tot*100:.0f}%)', '', '| Secção | Passou | Total |', '|---|---|---|']
    for k, n in names.items():
        sec = [r for r in rs if r[1] == k]; L.append(f'| {k} — {n} | {sum(1 for r in sec if r[2]=="PASS")} | {len(sec)} |')
    L += ['', 'NOT-IMPLEMENTED conta como falha.', '', '| ID | Tarefa | Resultado | Motivo / medição |', '|---|---|---|---|']
    for r in rs: L.append(f'| {r[0]} | {r[3]} | **{r[2]}** | {r[4].replace("|", "/")} |')
    if FIT_NEEDED: L += ['', f'Nota: foi preciso carregar em "Ver tudo" {len(FIT_NEEDED)}× porque o ponto a tocar estava fora do ecrã (ex.: {FIT_NEEDED[0]}).']
    L += ['', f'Toques de caneta dirigidos a pontos 3D têm um desvio realista de {PEN_JITTER} px.', '', 'Capturas: `shots/`']
    open(os.path.join(OUT, 'results.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    print(f'\nNOTA {ok}/{tot}')

async def main():
    os.makedirs(SHOTS, exist_ok=True); load_titles(); t0 = time.time()
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        for sec in (section_A, section_B, section_C, section_D, section_E):
            try: await sec(br)
            except Exception as e:
                traceback.print_exc(); rec(sec.__name__[-1] + '0', 'FAIL', f'secção rebentou: {e}')
        global_D()
        await br.close()
    write_results(t0)

if __name__ == '__main__':
    asyncio.run(main())
