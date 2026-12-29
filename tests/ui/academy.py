#!/usr/bin/env python3
"""Academia: joga TODAS as lições de ponta a ponta com entrada verdadeira (CDP: caneta, dedo, toque) nos alvos dos passos.

Uso: python3 tests/ui/academy.py [index.html] [--only id,id] [--thumbs pasta] [--shots pasta] [--quick]

  A1  cada lição acaba, passo a passo, só com os gestos que o fantasma mostra
  A2  o cartão nunca tapa o alvo (elementFromPoint em cada gesto) e Saltar/Repetir/Sair estão sempre à mão
  A3  um gesto errado não passa o passo
  A4  nível 1 só com o dedo
  A5  isolamento: projeto, espelho, base de dados, anular, câmara, ferramenta e seleção iguais depois de sair, de «Voltar» e de fechar a app a meio
  A6  «Mostra-me» completa todos os passos; Repetir e Saltar funcionam
  A7  ecrã da Academia, pesquisa «como fazer uma janela», «?» e continuar onde se ficou
"""
import asyncio, base64, json, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[1:]
def opt(n, d=None):
    if n in argv: i = argv.index(n); v = argv[i + 1]; del argv[i:i + 2]; return v
    return d
ONLY = [x for x in (opt('--only') or '').split(',') if x]; THUMBS = opt('--thumbs'); SHOTS = opt('--shots'); LAYS = (opt('--lay') or 'fone').split(',')
QUICK = '--quick' in argv; argv = [a for a in argv if a != '--quick']
APP = os.path.abspath(argv[0] if argv else os.path.join(HERE, '..', '..', 'src', 'index.html'))
CHROME = '/usr/bin/google-chrome'
RES = []
def rec(k, ok, msg=''): RES.append((k, bool(ok))); print('PASS ' if ok else 'FALHA', k, msg, flush=True)

LAY = {'fone': dict(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True),
       'estreito': dict(viewport={'width': 384, 'height': 854}, device_scale_factor=2, is_mobile=True, has_touch=True),
       'deitado': dict(viewport={'width': 915, 'height': 412}, device_scale_factor=2, is_mobile=True, has_touch=True),
       'tablet': dict(viewport={'width': 1280, 'height': 800}, device_scale_factor=1, is_mobile=True, has_touch=True)}
STATE = 'SkretchAcademy.state()'


class Hand:
    """caneta (ou dedo) verdadeira por CDP"""
    def __init__(s, pg, cdp, finger=False): s.pg, s.cdp, s.finger, s.at = pg, cdp, finger, None
    async def hover(s, x, y):
        # a caneta passa por cima do desenho a caminho do botão, como na mão
        a = s.at or (x, y)
        for k in range(1, 7): await s.mouse('mouseMoved', a[0] + (x - a[0]) * k / 6, a[1] + (y - a[1]) * k / 6, btn=False); await s.pg.wait_for_timeout(8)
        s.at = (x, y)
    async def mouse(s, t, x, y, down=False, btn=True):
        await s.cdp.send('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'button': 'left' if btn else 'none', 'buttons': 1 if down else 0, 'clickCount': 1 if btn else 0, 'pointerType': 'pen', 'force': .5 if down else 0})
    async def touch(s, t, pts): await s.cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': p[0], 'y': p[1], 'id': i} for i, p in enumerate(pts)]})
    async def stroke(s, pts, hold=0):
        # um tremor de 1 px: ninguém acerta no píxel
        pts = [(p[0] + .8, p[1] - .6) for p in pts]
        if s.finger:
            await s.touch('touchStart', [pts[0]])
            for a, b in zip(pts, pts[1:]):
                for k in range(1, 13): await s.touch('touchMove', [(a[0] + (b[0] - a[0]) * k / 12, a[1] + (b[1] - a[1]) * k / 12)]); await s.pg.wait_for_timeout(12)
            await s.pg.wait_for_timeout(40); await s.touch('touchEnd', []); return
        x, y = pts[0]; await s.hover(x - 8, y - 8)
        for d in (-5, -2, 0): await s.mouse('mouseMoved', x + d, y + d, btn=False); await s.pg.wait_for_timeout(8)
        await s.mouse('mousePressed', x, y, True)
        for a, b in zip(pts, pts[1:]):
            for k in range(1, 13): await s.mouse('mouseMoved', a[0] + (b[0] - a[0]) * k / 12, a[1] + (b[1] - a[1]) * k / 12, True); await s.pg.wait_for_timeout(12)
        await s.pg.wait_for_timeout(40); await s.mouse('mouseReleased', *pts[-1]); s.at = pts[-1]
    async def nav(s, kind, c, span):
        two = {'zoom': lambda k: [(c[0] - 26 - k * span * .8, c[1] + 16 + k * span * .4), (c[0] + 26 + k * span * .8, c[1] - 16 - k * span * .4)],
               'pan': lambda k: [(c[0] - 28 + (k - .5) * 1.6 * span, c[1]), (c[0] + 28 + (k - .5) * 1.6 * span, c[1] - 12)],
               'orbit': lambda k: [(c[0] + (k - .5) * 2 * span, c[1] + 6 * k)]}[kind]
        await s.pg.wait_for_timeout(330)   # a rejeição da palma ignora toques logo a seguir à caneta
        await s.touch('touchStart', two(0))
        for k in range(1, 17): await s.touch('touchMove', two(k / 16)); await s.pg.wait_for_timeout(14)
        await s.touch('touchEnd', [])


COVER = """(n)=>{ const card=document.getElementById('acCard'); if(!card) return 'sem cartão'; const r=card.getBoundingClientRect(); const bad=[];
  if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1) bad.push('cartão fora do ecrã '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  n.pts.forEach(p=>{ const e=document.elementFromPoint(p[0],p[1]); if(!e) bad.push('alvo fora do ecrã '+p.map(Math.round)); else if(card.contains(e)) bad.push('cartão por cima do alvo '+p.map(Math.round));
    else if(['pen','drag','dbl'].includes(n.k) && !n.hd && e!==SkretchApp.cv) bad.push('alvo do desenho tapado por '+(e.id||e.className||e.tagName)); });
  if(n.rect){ const b=n.rect, ox=Math.min(r.right,b[2])-Math.max(r.left,b[0]), oy=Math.min(r.bottom,b[3])-Math.max(r.top,b[1]); if(ox>1&&oy>1) bad.push('cartão sobre o botão'); }
  for(const id of ['acExit','acAgain','acSkip']){ const e=document.getElementById(id), q=e.getBoundingClientRect(); const t=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2); if(!t||!e.contains(t)) bad.push(id+' inacessível'); if(q.height<40) bad.push(id+' pequeno'); }
  return bad.join('; '); }"""


async def fresh(b, lay='fone', pen=True, extra=None):
    ctx = await b.new_context(**LAY[lay]); pg = await ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)))
    pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' and 'ERR_' not in m.text and 'font' not in m.text else None)
    await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
    ls = {'skretch.penSeen': '1'} if pen else {}
    ls.update(extra or {})
    await pg.add_init_script("(()=>{if(!sessionStorage.a1){sessionStorage.a1=1; const o=%s; for(const k in o) localStorage.setItem(k,o[k]);}; window.__acadDebug=1;})()" % json.dumps(ls))
    await pg.goto('file://' + APP); await pg.wait_for_function('window.SkretchAcademy && SkretchProjects.ready', timeout=15000); await pg.wait_for_timeout(300)
    cdp = await ctx.new_cdp_session(pg)
    return ctx, pg, Hand(pg, cdp, finger=not pen)


async def settle(pg):
    for _ in range(60):
        st = await pg.evaluate(STATE)
        if not st or not st['busy']: break
        await pg.wait_for_timeout(50)
    await pg.wait_for_timeout(60)


async def do_next(pg, hand, n):
    if n['k'] == 'tap':
        if hand.finger: await hand.touch('touchStart', [n['pts'][0]]); await pg.wait_for_timeout(20); await hand.touch('touchEnd', [])
        else: x, y = n['pts'][0]; await hand.hover(x, y); await hand.mouse('mousePressed', x, y, True); await hand.mouse('mouseReleased', x, y)
        await pg.wait_for_timeout(60 if n.get('key') else 330)
    elif n['k'] == 'nav': await hand.nav(n['nav'], n['pts'][0], n['span']); await pg.wait_for_timeout(260)
    elif n['k'] == 'dbl': await hand.stroke(n['pts']); await pg.wait_for_timeout(90); await hand.stroke(n['pts']); await pg.wait_for_timeout(300)
    else: await hand.stroke(n['pts']); await pg.wait_for_timeout(240)


async def play(pg, hand, lid, cover=None, on_step=None, limit=26):
    """joga uma lição; devolve (acabou, passos presos, problemas do cartão)"""
    stuck, cov = [], []; last = -1; n_in = 0
    for _ in range(900):
        st = await pg.evaluate(STATE)
        if not st: return False, stuck + ['saiu'], cov
        if st['fin']: return True, stuck, cov
        if st['i'] != last:
            last, n_in = st['i'], 0; await settle(pg)
            if on_step: await on_step(st)
            continue
        if st['ok'] or st['busy']: await pg.wait_for_timeout(70); continue
        n = await pg.evaluate('SkretchAcademy._next()')
        if not n:
            await pg.wait_for_timeout(150); n_in += 1
        else:
            await pg.wait_for_timeout(210)  # o cartão arruma-se
            n = await pg.evaluate('SkretchAcademy._next()') or n
            if cover:
                c = await pg.evaluate(COVER, n)
                if c:
                    await pg.wait_for_timeout(300); n = await pg.evaluate('SkretchAcademy._next()') or n; c = await pg.evaluate(COVER, n)
                    if c and not any(x.startswith(f'passo {last + 1}:') for x in cov): cov.append(f"passo {last + 1}: {c}")
            st2 = await pg.evaluate(STATE)
            if st2 and st2['i'] == last and not st2['ok']: await do_next(pg, hand, n)
            n_in += 1
        if n_in > limit:
            stuck.append(f"passo {last + 1} preso: {st['msg'] or '—'} (gesto {n and n['k']} {n and n['i']} {n and n['tag']})")
            if SHOTS: await pg.screenshot(path=f'{SHOTS}/preso-{lid}-{last + 1}.png')
            await pg.evaluate("document.getElementById('acSkip').click()"); await pg.wait_for_timeout(200)
    return False, stuck + ['sem fim'], cov
