#!/usr/bin/env python3
"""Casa de demonstração de ponta a ponta (antes em t/house.py), pela interface real.

Uso: python3 tests/ui/house.py [caminho/para/index.html] [pasta/para/capturas]

Desenha 4 paredes de 12 × 12 m com a ferramenta Parede e medidas escritas, põe janela e porta na fachada,
sofá, cama, mesa de centro, candeeiro em cima da mesa, planta num canto, chão de madeira e rodapé — tudo com
toques de caneta numa vista em perspetiva (como no telemóvel) — e verifica:
  H1 as paredes fazem-se (faces verticais nos 4 lados)
  H2 janela e porta abrem vão na parede da frente
  H3 cama tocada num ponto do chão escondido pela parede da frente fica DENTRO da casa, no chão, encostada por dentro
  H4 todos os objetos de chão ficam dentro da divisão (nenhum dentro ou fora das paredes)
  H5 candeeiro de mesa tocado no tampo fica em cima da mesa
  H6 planta tocada num canto não entra nas paredes
  H7 tocar na face de fora da parede com um sofá põe-no encostado por dentro, virado para a sala
  H8 chão com material e rodapé colocados; sem erros na consola
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/tmp/house-shots'
CHROME = '/usr/bin/google-chrome'
IN = (0.075, 11.925, -11.925, -0.075)   # interior: x0, x1, z0, z1 (paredes de 15 cm centradas em 0 e 12)

JS = r"""
window.__h = {
  cv() { return document.querySelector('#stage canvas') || [...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0]; },
  proj(p) { const c = __casa.camera; c.updateMatrixWorld(); const r = this.cv().getBoundingClientRect();
    const q = new THREE.Vector3(p[0], p[1], p[2]).project(c); return [r.left + (q.x + 1) / 2 * r.width, r.top + (1 - q.y) / 2 * r.height]; },
  ev(type, x, y) { const e = new PointerEvent(type, {bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 7,
      pointerType: 'pen', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : (type === 'pointermove' ? 0 : 1), pressure: .5});
    this.cv().dispatchEvent(e); },
  boxes() { const m = __casa.model; return (m.inst || []).map(it => { const d = m.defs[it.def], b = d.box, T = new THREE.Matrix4().fromArray(it.T);
    const bx = new THREE.Box3(); for (const x of [b[0][0], b[1][0]]) for (const y of [b[0][1], b[1][1]]) for (const z of [b[0][2], b[1][2]]) bx.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(T));
    return {id: it.id, gen: d.gen, T: it.T, box: [bx.min.toArray(), bx.max.toArray()]}; }); },
  // o primeiro que o raio do ecrã encontra é uma parede? (pré-condição do teste H3)
  firstHitIsWall(p) { const [x, y] = this.proj(p); const r = this.cv().getBoundingClientRect(), rc = new THREE.Raycaster();
    rc.setFromCamera({x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1}, __casa.camera);
    const mf = SkretchApp.meshF || SkretchApp.scene.children.find(o => o.isMesh && o.material && o.material.side === THREE.FrontSide && o.material.vertexColors); const hs = rc.intersectObject(mf, false); if (!hs.length) return false; return Math.abs(hs[0].face.normal.y) < .2; }
};
"""

RES = []
def rec(k, ok, msg): RES.append((k, ok, msg)); print(('PASS ' if ok else 'FALHA'), k, msg)


async def main():
    os.makedirs(SHOTS, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'fonts' not in m.text and 'ERR_' not in m.text else None)
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        await pg.add_init_script(JS)
        await pg.goto('file://' + APP); await pg.wait_for_timeout(600)
        await pg.evaluate('localStorage.clear()'); await pg.reload(); await pg.wait_for_timeout(700)

        async def tool(n): await pg.tap(f'#tools button[data-tool="{n}"]'); await pg.wait_for_timeout(80)
        async def pen(pt):
            x, y = await pg.evaluate('p=>__h.proj(p)', list(pt))
            x, y = round(x) + 1.3, round(y) - 1.1
            for dx in (-6, -2, 0):
                await pg.evaluate('([x,y])=>__h.ev("pointermove",x,y)', [x + dx, y + dx])
            await pg.evaluate('([x,y])=>{__h.ev("pointerdown",x,y);__h.ev("pointerup",x,y)}', [x, y]); await pg.wait_for_timeout(90)
        async def vcb(text):
            await pg.tap('#vcbIn'); await pg.wait_for_timeout(60)
            keys = await pg.evaluate("[...document.querySelectorAll('[data-key]')].filter(b=>b.offsetParent).map(b=>b.dataset.key)")
            for ch in text:
                if ch in keys: await pg.tap(f'[data-key="{ch}"]')
                else: await pg.keyboard.type(ch)
            ent = next((k for k in ('enter', 'ok', 'Enter', '=') if k in keys), None)
            if ent: await pg.tap(f'[data-key="{ent}"]')
            else: await pg.keyboard.press('Enter')
            await pg.wait_for_timeout(120)
        async def pick(cat, item):
            await tool('library'); await pg.wait_for_timeout(250)
            await pg.tap(f'#libCats [data-cat="{cat}"]'); await pg.wait_for_timeout(100)
            await pg.tap(f'#libGrid [data-item="{item}"]'); await pg.wait_for_timeout(150)
            await pg.tap('#libPlace'); await pg.wait_for_timeout(150)
        async def place(cat, item, pt):
            n0 = len(await pg.evaluate('__h.boxes()'))
            await pick(cat, item); await pen(pt)
            B = await pg.evaluate('__h.boxes()')
            return B[-1] if len(B) > n0 else None
        def inside(it, tol=2e-3):
            (x0, y0, z0), (x1, y1, z1) = it['box']
            return x0 >= IN[0] - tol and x1 <= IN[1] + tol and z0 >= IN[2] - tol and z1 <= IN[3] + tol

        # ---- paredes
        await tool('wall'); await pen((0, 0, 0))
        await pg.tap('#locks button[data-lock="0"]'); await vcb('12')
        await pg.tap('#locks button[data-lock="1"]'); await vcb('-12')
        await pg.tap('#locks button[data-lock="0"]'); await vcb('-12')
        await pg.evaluate('__casa.fit()'); await pg.wait_for_timeout(300)
        await pen((0, 0, 0)); await pg.wait_for_timeout(200)
        await pg.evaluate('__casa.setView("iso")'); await pg.wait_for_timeout(400)
        m = await pg.evaluate('__casa.model')
        V = m['v']; vert = [f for f in m['f'] if len(set(round(V[i][1], 3) for i in f['o'])) > 1]
        rec('H1', len(vert) >= 8, f'paredes: {len(vert)} faces verticais, {len(m["f"])} faces')

        # ---- janela e porta na fachada da frente (z = 0)
        win = await place('janelas', 'janela-batente-2', (4, 1.5, 0.075))
        door = await place('portas', 'porta-simples', (8, 1.0, 0.075))
        m = await pg.evaluate('__casa.model')
        holes = sum(len(f.get('h') or []) for f in m['f'])
        rec('H2', bool(win and door) and holes >= 2, f'janela e porta: {"ok" if win and door else "faltam"}, vãos nas faces: {holes}')
        await tool('select')

        # ---- cama tocada num ponto do chão escondido pela parede da frente
        hidden = (1.8, 0, -0.9)
        pre = await pg.evaluate('p=>__h.firstHitIsWall(p)', list(hidden))
        bed = await place('camas', 'cama-casal', hidden)
        ok = bool(bed) and inside(bed) and abs(bed['box'][0][1]) < 1e-6
        rec('H3', ok and pre, f'cama em ponto escondido (raio bate primeiro na parede: {pre}): caixa {bed and [[round(v, 3) for v in c] for c in bed["box"]]}')
        await tool('select')

        # ---- sofá a meio, mesa de centro, candeeiro no tampo
        sofa = await place('sofas', 'sofa-3', (6, 0, -6))
        await tool('select')
        table = await place('mesas', 'mesa-centro', (6, 0, -8.2))
        await tool('select')
        top = table['box'][1][1] if table else 0
        lamp = await place('iluminacao', 'candeeiro-mesa', (6.2, top, -8.1))
        rec('H5', bool(lamp) and abs(lamp['box'][0][1] - top) < 2e-3, f'candeeiro em cima da mesa: base y={lamp and round(lamp["box"][0][1], 4)} (tampo {round(top, 4)})')
        await tool('select')

        # ---- planta num canto (o ponto tocado fica a 10 cm das paredes)
        plant = await place('decoracao', 'planta', (11.8, 0, -11.8))
        corner = await place('armarios', 'roupeiro', (11.9, 1.0, -11.5))
        rec('H6', bool(plant and corner) and inside(plant) and inside(corner), f'planta e roupeiro no canto: {[[[round(v, 3) for v in c] for c in x["box"]] for x in (plant, corner) if x]}')
        await tool('select')

        # ---- sofá tocado na face de fora da parede da frente → encostado por dentro, virado para a sala
        sofa2 = await place('sofas', 'sofa-2', (10.5, 1.2, 0.075))
        ok7 = bool(sofa2) and inside(sofa2) and sofa2['box'][1][2] > IN[3] - 0.01 and sofa2['T'][10] < -0.99
        rec('H7', ok7, f'sofá pela face de fora: caixa {sofa2 and [[round(v, 3) for v in c] for c in sofa2["box"]]}, frente z={sofa2 and round(sofa2["T"][10], 3)}')
        await tool('select')

        # ---- todos os objetos de chão dentro da divisão
        B = await pg.evaluate('__h.boxes()')
        floor = [x for x in B if x['gen'] not in ('janela-batente-2', 'porta-simples')]
        bad = [x['gen'] for x in floor if not inside(x)]
        rec('H4', not bad and len(floor) >= 6, f'{len(floor)} objetos de chão; fora/dentro das paredes: {bad or "nenhum"}')

        # ---- chão e rodapé
        await tool('floor'); await pg.wait_for_timeout(150); await pen((3, 0, -10.5))
        await tool('skirt'); await pen((3, 0, -10.5))
        m = await pg.evaluate('__casa.model')
        mats = [f.get('mat') for f in m['f'] if f.get('mat')]
        B = await pg.evaluate('__h.boxes()')
        await tool('select')
        await pg.screenshot(path=os.path.join(SHOTS, 'house-iso.png'))
        rec('H8', bool(mats) and len(B) > len(floor) + 2 and not errs, f'chão {mats[:1]}, objetos {len(B)}, erros {errs[:3]}')
        json.dump(m, open(os.path.join(SHOTS, 'house.json'), 'w'))
        await b.close()
    bad = [k for k, ok, _ in RES if not ok]
    print(f'\n{len(RES) - len(bad)}/{len(RES)} passaram' + (f' — falharam: {", ".join(bad)}' if bad else ''))
    sys.exit(1 if bad else 0)

asyncio.run(main())
