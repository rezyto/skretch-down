#!/usr/bin/env python3
"""Academia: joga TODAS as lições de ponta a ponta com entrada verdadeira (CDP: caneta, dedo, toque) nos alvos dos passos.

Uso: python3 tests/ui/academy.py [index.html] [--only id,id] [--thumbs pasta] [--shots pasta] [--quick] [--part iso,play,dedo,ecras,mostra]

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
PART = [x for x in (opt('--part') or 'iso,play,dedo,ecras,mostra').split(',')]; QUICK = '--quick' in argv; argv = [a for a in argv if a != '--quick']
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
    async def dbl(s, x, y):
        if s.finger:
            for _ in (0, 1): await s.touch('touchStart', [(x, y)]); await s.touch('touchEnd', [])
            return
        await s.hover(x, y)
        for _ in (0, 1): await s.mouse('mousePressed', x, y, True); await s.mouse('mouseReleased', x, y)
    async def nav(s, kind, c, span):
        two = {'zoom': lambda k: [(c[0] - 26 - k * span * .8, c[1] + 16 + k * span * .4), (c[0] + 26 + k * span * .8, c[1] - 16 - k * span * .4)],
               'pan': lambda k: [(c[0] - 28 + (k - .5) * 1.6 * span, c[1]), (c[0] + 28 + (k - .5) * 1.6 * span, c[1] - 12)],
               'orbit': lambda k: [(c[0] + (k - .5) * 2 * span, c[1] + 6 * k)]}[kind]
        await s.pg.wait_for_timeout(330)   # a rejeição da palma ignora toques logo a seguir à caneta
        await s.touch('touchStart', two(0))
        for k in range(1, 17): await s.touch('touchMove', two(k / 16)); await s.pg.wait_for_timeout(14)
        await s.touch('touchEnd', [])


COVER = """(n)=>{ const card=document.getElementById('acCard'); if(!card) return 'sem cartão'; if(card.classList.contains('ok')) return ''; const r=card.getBoundingClientRect(); const bad=[];
  if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1) bad.push('cartão fora do ecrã '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  n.pts.forEach(p=>{ const e=document.elementFromPoint(p[0],p[1]); if(!e) bad.push('alvo fora do ecrã '+p.map(Math.round)); else if(card.contains(e) && !/^ac/.test(n.tag)) bad.push('cartão por cima do alvo '+p.map(Math.round));
    else if(['pen','drag','dbl'].includes(n.k) && !n.hd && e!==SkretchApp.cv) bad.push('alvo do desenho tapado por '+(e.id||e.className||e.tagName)); });
  if(n.rect && !/^ac/.test(n.tag)){ const b=n.rect, ox=Math.min(r.right,b[2])-Math.max(r.left,b[0]), oy=Math.min(r.bottom,b[3])-Math.max(r.top,b[1]); if(ox>1&&oy>1) bad.push('cartão sobre o botão'); }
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
    elif n['k'] == 'dbl': await hand.dbl(*n['pts'][0]); await pg.wait_for_timeout(300)
    else: await hand.stroke(n['pts']); await pg.wait_for_timeout(240)
    # depois de uma divisão a app volta sozinha ao 3D (420 ms): ninguém desenha a meio da mudança de vista
    if (n['k'] == 'drag' or n.get('key') == 'ok') and await pg.evaluate('SkretchApp.planMode && !SkretchApp.st'): await pg.wait_for_timeout(700)


async def play(pg, hand, lid, cover=None, on_step=None, limit=14):
    """joga uma lição; devolve (acabou, passos presos, problemas do cartão)"""
    stuck, cov = [], []; last = -1; n_in = 0; psig = None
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
            for _k in range(12):  # folhas a abrir: espera que o alvo pare, como quem olha antes de tocar
                await pg.wait_for_timeout(90); n2 = await pg.evaluate('SkretchAcademy._next()')
                if n2 and n2['pts'] == n['pts']: break
                n = n2 or n
            if cover:
                c = await pg.evaluate(COVER, n)
                for _k in range(3):
                    if not c: break
                    await pg.wait_for_timeout(300); n = await pg.evaluate('SkretchAcademy._next()') or n; c = await pg.evaluate(COVER, n)
                    if c and not any(x.startswith(f'passo {last + 1}:') for x in cov): cov.append(f"passo {last + 1}: {c}")
            st2 = await pg.evaluate(STATE)
            if st2 and st2['i'] == last and not st2['ok']: await do_next(pg, hand, n)
            sig = (n['i'], n.get('key'), n['tag'])   # avançou no gesto: não conta como preso
            n_in = n_in + 1 if sig == psig else max(0, n_in - 1); psig = sig
        if n_in > limit:
            stuck.append(f"passo {last + 1} preso: {st['msg'] or '—'} (gesto {n and n['k']} {n and n['i']} {n and n['tag']})")
            if SHOTS: await pg.screenshot(path=f'{SHOTS}/preso-{lid}-{last + 1}.png')
            await pg.evaluate("document.getElementById('acSkip').click()"); await pg.wait_for_timeout(200)
    return False, stuck + ['sem fim'], cov


# tudo o que é do utilizador: base de dados inteira (menos miniaturas em bruto: tamanho), localStorage do desenho e estado do editor
DUMP = """async()=>{ const db=await new Promise((r,j)=>{const q=indexedDB.open('skretch'); q.onsuccess=()=>r(q.result); q.onerror=()=>j(q.error);}); const out={};
  for(const n of [...db.objectStoreNames]) out[n]=await new Promise(r=>{const q=db.transaction(n).objectStore(n).getAll(); q.onsuccess=()=>r(q.result.map(o=>{const c=Object.assign({},o); for(const k in c) if(c[k] instanceof Blob) c[k]='blob:'+c[k].size; return c;}));}); db.close();
  const ls={}; for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i); if(/model|mirror|settings|casa3d/.test(k)) ls[k]=localStorage.getItem(k);}
  const L={}; Object.keys(ls).sort().forEach(k=>L[k]=ls[k]); return JSON.stringify({db:out,ls:L}); }"""
LIVE = """()=>{ const s=SkretchApp.session.get(); return JSON.stringify({m:JSON.stringify(s.model),u:s.undoStack,r:s.redoStack,op:s.lastOp,tool:s.tool,plan:s.planMode,f:[...s.f].sort(),e:s.e,cam:s.cam.map(p=>p.map(x=>+x.toFixed(6))),w:SkretchWalls.selected,i:SkretchFeatures.selected(),cur:(SkretchProjects.current()||{}).id,name:document.getElementById('projName').textContent}); }"""
USER = """async()=>{ const A=SkretchApp,K=A.K; const step=f=>{const b=A.snapJ(); f(A.model); A.lastOp=null; A.commit(b); A.rebuild();};
  step(m=>K.sw.addPath(m,[[0,0],[5,0],[5,-4],[0,-4]],{t:.25,h:2.5,al:'center',y:0},true)); step(m=>K.sw.add(m,[2.5,0],[2.5,-4],{t:.11,h:2.5,al:'center',y:0})); step(m=>{m.g=[{p:[1,0,1],d:[1,0,0]}];}); A.undo();
  await SkretchProjects.flush(); await SkretchProjects.rename(null,'A minha casa'); A.setTool('select'); SkretchFeatures.set('wallThickness',0.2); A.camera.position.set(7.123,5.5,8.25); A.target.set(1.5,.75,-2); const f=A.model.f.find(f=>f.w); SkretchWalls.select([f.w]); A.req();
  await new Promise(r=>setTimeout(r,1600)); await SkretchProjects._.saveThumb(); }"""


async def click(pg, sel): await pg.evaluate("s=>document.querySelector(s).click()", sel); await pg.wait_for_timeout(120)
async def steps(pg, hand, n):
    """anda n passos dentro da lição aberta"""
    for _ in range(500):
        st = await pg.evaluate(STATE)
        if not st or st['i'] >= n: return
        if st['ok'] or st['busy']: await pg.wait_for_timeout(70); continue
        g = await pg.evaluate('SkretchAcademy._next()')
        if g: await do_next(pg, hand, g)
        else: await pg.wait_for_timeout(100)


async def t_isolation(b):
    ctx, pg, hand = await fresh(b); await pg.evaluate(USER)
    d0, l0 = await pg.evaluate(DUMP), await pg.evaluate(LIVE); x = json.loads(l0)
    rec('A5.0', len(x['u']) == 2 and len(x['r']) == 1 and x['w'] and x['name'] == 'A minha casa', f"desenho de partida: {len(x['m'])} bytes, 2 passos de anular, 1 de refazer, parede escolhida")
    async def same(k, what):
        await pg.wait_for_timeout(900); d, l = await pg.evaluate(DUMP), await pg.evaluate(LIVE); dbs = await pg.evaluate("indexedDB.databases().then(L=>L.map(d=>d.name))")
        diff = [q for q in x if json.loads(l)[q] != x[q]]
        if d != d0: a, z = json.loads(d0), json.loads(d); print('   mudou:', [(t, str(a['db'][t])[:300], str(z['db'][t])[:300]) for t in z['db'] if a['db'].get(t) != z['db'][t]], [q for q in z['ls'] if z['ls'][q] != a['ls'].get(q)])
        rec(k, d == d0 and not diff and 'skretch-academia' not in dbs, f'{what}: base e espelho iguais={d == d0}, estado do editor {"igual" if not diff else diff}, bases {dbs}')
    await pg.evaluate("SkretchAcademy.open()"); await pg.evaluate("SkretchAcademy.start('corrigir',{from:'academia'})"); await steps(pg, hand, 2)
    inside = await pg.evaluate("({n:document.getElementById('projName').textContent,t:SkretchSettings.wallThickness,cur:SkretchProjects.current().name})")
    rec('A5.1', inside['n'] == 'Corrigir uma parede' and inside['t'] == 0.15, f'dentro da lição: {inside}')
    await click(pg, '#acExit'); await pg.wait_for_timeout(600); await click(pg, '#acClose'); await same('A5.2', 'Sair a meio')
    # Voltar do Android
    await pg.evaluate("SkretchAcademy.start('chao',{from:'app'})"); await steps(pg, hand, 1); await pg.evaluate("history.back()"); await pg.wait_for_timeout(500)
    rec('A5.3', not await pg.evaluate("SkretchAcademy.on"), 'Voltar sai da lição'); await same('A5.4', 'Voltar a meio')
    # versões dentro do treino, até ao fim
    await pg.evaluate("SkretchAcademy.start('guardar',{from:'app'})"); ok, stuck, _ = await play(pg, hand, 'guardar'); await click(pg, '#acHome'); await same('A5.5', f'lição de versões completa ({ok}, {stuck})')
    # móvel guardado no treino não fica nos móveis do utilizador
    await pg.evaluate("SkretchAcademy.start('criar',{from:'app'})"); await play(pg, hand, 'criar'); await click(pg, '#acHome'); n = await pg.evaluate("MyFurniture.list().then(L=>L.length)"); rec('A5.6', n == 0, f'os meus móveis depois da lição: {n}'); await same('A5.7', 'lição de criar um móvel')
    # a app morre a meio (com o desenho do treino já mudado)
    await pg.evaluate("SkretchAcademy.start('corrigir',{from:'app'})"); await steps(pg, hand, 3); mid = await pg.evaluate("SkretchApp.snapJ()")
    await pg.close(run_before_unload=False); pg = await ctx.new_page(); await pg.add_init_script("sessionStorage.a1=1"); await pg.goto('file://' + APP); await pg.wait_for_function('window.SkretchAcademy && SkretchProjects.ready'); await pg.wait_for_timeout(900)
    d = await pg.evaluate(DUMP); m = await pg.evaluate("JSON.stringify(SkretchApp.model)"); dbs = await pg.evaluate("indexedDB.databases().then(L=>L.map(d=>d.name))")
    rec('A5.8', d == d0 and m == x['m'] and mid != x['m'] and 'skretch-academia' not in dbs, f'app fechada a meio: projeto igual ao byte={m == x["m"]}, base igual={d == d0}, bases {dbs}')
    # continuar onde ficou
    r = await pg.evaluate("(()=>{SkretchAcademy.open(); const h=document.querySelector('.acHero'); return h.innerText})()")
    rec('A7.1', 'Continua' in r and 'Passo 4' in r, repr(r)); await click(pg, '.acHero'); await pg.wait_for_timeout(900); st = await pg.evaluate(STATE); rec('A7.2', st and st['id'] == 'corrigir' and st['i'] == 3 and await pg.evaluate("SkretchApp.snapJ()") == mid, f'retoma: {st and st["i"] + 1}')
    await click(pg, '#acExit'); await ctx.close()
    # sem projeto nenhum (primeira vez): a primeira lição não cria nada
    ctx, pg, hand = await fresh(b); await pg.evaluate("document.getElementById('emDraw').click()"); await pg.wait_for_timeout(1200); st = await pg.evaluate(STATE)
    rec('A5.9', st and st['id'] == 'parede', 'primeira vez: «Desenhar paredes» abre a primeira lição'); await steps(pg, hand, 1); await click(pg, '#acExit'); await pg.wait_for_timeout(1200)
    r = await pg.evaluate("({n:0,cur:SkretchProjects.current(),empty:document.documentElement.classList.contains('isEmpty'),f:SkretchApp.model.f.length,t:localStorage.getItem('skretch.tour')})"); n = len(json.loads(await pg.evaluate(DUMP))['db']['projects'])
    rec('A5.10', n == 0 and not r['cur'] and r['f'] == 0 and r['empty'], f'sair repõe o ecrã vazio, sem projetos: {r}'); await pg.evaluate("document.getElementById('emDraw').click()"); await pg.wait_for_timeout(600)
    rec('A5.11', not await pg.evaluate("SkretchAcademy.on") and await pg.evaluate("SkretchApp.tool") == 'wall', 'da segunda vez desenha-se logo'); rec('A5.12', not pg.errs, str(pg.errs)); await ctx.close()


async def t_buttons(b, ids):
    """Mostra-me em todos os passos, Repetir, Saltar e gestos errados"""
    ctx, pg, hand = await fresh(b); bad = []; passed = []; n = 0; seen = set()
    for lid in ids:
        await pg.evaluate("id=>SkretchAcademy.start(id,{from:'academia'})", lid); last = -1; t = 0
        for _ in range(1500):
            st = await pg.evaluate(STATE)
            if not st or st['fin']: break
            if st['i'] != last:
                last = st['i']; n += 1; t = 0; await settle(pg)
                # passos dentro do mesmo ecrã: Repetir volta (de propósito) ao início da sequência; aqui só se vê o Mostra-me
                if (lid, last) in seen or await pg.evaluate("([l,i])=>i>0&&!!SkretchAcademy.lessons.find(x=>x.id===l).steps[i-1].stay", [lid, last]): seen.add((lid, last)); await click(pg, '#acShow'); continue
                seen.add((lid, last))
                # gestos errados: um toque num canto vazio com a ferramenta que estiver e uma ferramenta trocada não podem passar o passo
                j0 = await pg.evaluate("SkretchApp.snapJ()"); w = await pg.evaluate("(()=>{const b=SkretchApp.stage.getBoundingClientRect(); for(const [x,y] of [[b.left+24,b.top+b.height*.62],[b.right-24,b.top+b.height*.66],[b.left+30,b.top+b.height*.5]]) if(document.elementFromPoint(x,y)===SkretchApp.cv) return [x,y]; return null})()")
                if w: await hand.stroke([w]); await pg.wait_for_timeout(330)
                s2 = await pg.evaluate(STATE)
                if s2 and (s2['ok'] or s2['i'] != last): passed.append(f'{lid} {last + 1}')
                elif w and await pg.evaluate("SkretchApp.snapJ()") != j0 or w: await click(pg, '#acAgain'); await settle(pg); ok = await pg.evaluate("SkretchApp.snapJ()") == j0; (None if ok else bad.append(f'{lid} {last + 1}: Repetir não repôs o modelo'))
                await click(pg, '#acShow'); continue
            await pg.wait_for_timeout(100); t += 1
            if t > 400: bad.append(f"{lid} {last + 1}: Mostra-me não acabou ({st['msg']})"); await click(pg, '#acSkip'); await pg.wait_for_timeout(200)
        await click(pg, '#acExit')
        if await pg.evaluate("SkretchAcademy.on"): await pg.evaluate("SkretchAcademy.exit()"); await pg.wait_for_timeout(200)
    rec('A6.1 ' + ids[0], not bad, f'Mostra-me e Repetir em {n} passos: {bad or "todos"}'); rec('A3 ' + ids[0], not passed, f'gesto errado passou: {passed or "nunca"}'); rec('A6.2 ' + ids[0], not pg.errs, str(pg.errs)[:300]); await ctx.close()


async def t_screen(b):
    ctx, pg, hand = await fresh(b)
    await pg.evaluate("SkretchFeatures.openSettings()"); await click(pg, '#set_tour'); r = await pg.evaluate("({on:document.querySelector('#academy').classList.contains('show'),n:document.querySelectorAll('.acL').length,img:0})"); await pg.wait_for_timeout(600)
    r['img'] = await pg.evaluate("[...document.querySelectorAll('.acL img')].filter(i=>{i.loading='eager'; return true}).length"); await pg.wait_for_timeout(900); r['img'] = await pg.evaluate("[...document.querySelectorAll('.acL img')].filter(i=>i.naturalWidth>100).length")
    rec('A7.3', r['on'] and r['n'] == 25 and r['img'] == 25, f'Definições → Academia: {r}')
    await click(pg, '#acClose'); await click(pg, '#menu'); await click(pg, '#mTour'); rec('A7.4', await pg.evaluate("document.querySelector('#academy').classList.contains('show')"), 'menu do projeto → Academia'); await pg.evaluate("history.back()"); await pg.wait_for_timeout(300); rec('A7.5', not await pg.evaluate("document.querySelector('#academy').classList.contains('show')"), 'Voltar fecha a Academia')
    want = {'como fazer uma janela': 'Porta e janela', 'como fazer uma cozinha': 'Cozinha por módulos', 'porque é que a face não fecha': None, 'como mudo o comprimento de uma parede': 'Corrigir uma parede', 'como por moveis': None, 'rodapé': None}
    got = {}
    for q in want: got[q] = await pg.evaluate("q=>{document.getElementById('searchBtn').click(); const i=document.getElementById('findIn'); i.value=q; i.dispatchEvent(new Event('input')); const t=[...document.querySelectorAll('#findRes .fr')].filter(b=>/Lição/.test(b.textContent)).map(b=>b.querySelector('b').textContent); document.getElementById('findClose').click(); return t}", q)
    rec('A7.6', all(got[q] and (not w or got[q][0] == w) for q, w in want.items()), f'pesquisa: { {k: v[:2] for k, v in got.items()} }')
    await pg.evaluate("SkretchApp.setTool('push')"); await pg.wait_for_timeout(500); h = await pg.evaluate("(()=>{const b=document.getElementById('hintHelp'),r=b.getBoundingClientRect(),e=document.elementFromPoint(r.left+22,r.top+22); return {w:r.width,h:r.height,hit:e===b}})()"); await click(pg, '#hintHelp'); await pg.wait_for_timeout(400); t = await pg.evaluate("document.querySelector('#acHelp').innerText")
    rec('A7.7', h['hit'] and h['w'] >= 44 and 'Puxar' in t and 'Retângulo e Puxar' in t, f'«?»: {h} {t.splitlines()[:2]}'); await click(pg, '#acHelp [data-lesson]'); await pg.wait_for_timeout(900); st = await pg.evaluate(STATE); rec('A7.8', st and st['id'] == 'puxar', '«?» abre a lição da ferramenta')
    # 12 s parado: aparece a dica
    await pg.wait_for_timeout(12600); m = (await pg.evaluate(STATE))['msg']; rec('A7.9', m.startswith('Carrega num canto'), f'dica aos 12 s: {m!r}'); await click(pg, '#acExit'); rec('A7.10', not pg.errs, str(pg.errs)[:300]); await ctx.close()


async def t_play(b, ids, lay, pen, tag, extra=None):
    ctx, pg, hand = await fresh(b, lay, pen, extra)
    for lid in ids:
        await pg.evaluate("id=>SkretchAcademy.start(id,{from:'academia'})", lid); ok, stuck, cov = await play(pg, hand, lid, cover=True); st = await pg.evaluate(STATE)
        rec(f'A1 {tag} {lid}', ok and not stuck, f"{st and st['n']} passos{'' if not stuck else ' · ' + '; '.join(stuck)}"); rec(f'A2 {tag} {lid}', not cov, '; '.join(cov) or 'cartão nunca tapa o alvo')
        if THUMBS and lay == 'fone' and pen and ok and not stuck:
            u = await pg.evaluate("SkretchAcademy._portrait(320,240).toDataURL('image/png')"); os.makedirs(THUMBS, exist_ok=True)
            from io import BytesIO; from PIL import Image
            Image.open(BytesIO(base64.b64decode(u.split(',')[1]))).resize((280, 210), Image.LANCZOS).save(f'{THUMBS}/{lid}.webp', quality=41, alpha_quality=20, method=6)
    rec(f'A1 {tag} consola', not pg.errs, str(pg.errs)[:300]); await ctx.close()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx, pg, _ = await fresh(b); L = await pg.evaluate("SkretchAcademy.lessons.map(l=>[l.id,l.level])"); await ctx.close()
        ids = [i for i, _ in L if not ONLY or i in ONLY]; l1 = [i for i, v in L if v == 1 and i in ids]
        if not THUMBS and not ONLY and 'iso' in PART: await t_isolation(b); await t_screen(b)
        k = max(1, (len(ids) + 2) // 3); parts = [ids[i:i + k] for i in range(0, len(ids), k)]
        if 'play' in PART:
            await asyncio.gather(*[t_play(b, x, 'fone', True, 'caneta') for x in parts[:2]])
            await asyncio.gather(*[t_play(b, x, 'fone', True, 'caneta') for x in parts[2:]])
        if not THUMBS:
            if l1 and 'dedo' in PART: await t_play(b, l1, 'fone', False, 'dedo')
            if not QUICK and 'ecras' in PART:
                few = [i for i in ('medida', 'corrigir', 'cozinha', 'puxar', 'planta') if i in ids]
                if few:
                    await t_play(b, few, 'estreito', True, '384'); await t_play(b, few, 'deitado', True, 'deitado'); await t_play(b, few, 'tablet', True, 'tablet')
                    await t_play(b, few, 'fone', True, 'minimal', {'skretch.settings': json.dumps({'ui': 'minimal', 'theme': 'dark'})})
            if 'mostra' in PART:
                for x in parts: await t_buttons(b, x)
        await b.close()
    n = sum(1 for r in RES if not r[1]); print(f'\n{len(RES) - n} passaram, {n} falharam')
    sys.exit(1 if n else 0)

if __name__ == '__main__': asyncio.run(main())
