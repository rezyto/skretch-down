#!/usr/bin/env python3
"""v0.6 «Luz»: estilos, luz, Foto e Passear, na app real (Chrome sem placa gráfica: usa amostras reduzidas).
Uso: python3 tests/ui/render.py [caminho/para/index.html] [pasta/para/capturas]"""
import asyncio, base64, io, json, os, sys
import numpy as np
from PIL import Image
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/tmp/render-shots'
CHROME = '/usr/bin/google-chrome'
RES = []
def rec(k, ok, msg=''): RES.append((k, bool(ok))); print(('PASS ' if ok else 'FALHA'), k, msg, flush=True)

async def idle(pg, n=400):
    await pg.wait_for_timeout(350)   # a vista só começa a refinar no fotograma seguinte ao pedido
    for _ in range(n):
        if await pg.evaluate("SkretchRender.effective === 'esboco' || SkretchRender.idle"): break
        await pg.wait_for_timeout(150)
    await pg.wait_for_timeout(250)

async def grab(pg, only3d=False):
    # only3d: só a cena (sem a interface por cima)
    if only3d: b = base64.b64decode((await pg.evaluate("SkretchApp.shot(412, 700).toDataURL()")).split(',')[1])
    else: b = await pg.locator('#stage canvas').first.screenshot()
    return np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(int)

async def main():
    os.makedirs(SHOTS, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=1, is_mobile=True, has_touch=True, accept_downloads=True)
        pg = await ctx.new_page(); pg.set_default_timeout(90000); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text[:300]) if m.type in ('error', 'warning') and ('GL_INVALID' in m.text or m.type == 'error') and 'ERR_' not in m.text and 'fonts' not in m.text else None)
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        await pg.goto('file://' + APP); await pg.wait_for_timeout(1200)
        await pg.evaluate("""async () => { SkretchRender.samples = 2; const P = SkretchPlans.plan('t1'); await SkretchProjects.create({name: 'Luz A', model: P.model});
            const A = SkretchApp; A.openModel(A.model); A.setTool('select'); A.fit(); }"""); await pg.wait_for_timeout(1500)

        # 1. arranque
        st = await pg.evaluate("[SkretchRender.style, SkretchRender.effective, SkretchRender.soft, !!(SkretchApp.model.meta || {}).scene, SkretchRender.stats.tex]")
        rec('L1 Realista por omissão, com recuo automático para Esboço sem placa gráfica', st == ['realista', 'esboco', True, False, None], st)
        base = await grab(pg); base3 = await grab(pg, True)

        # 2. cartão e troca de estilo
        await pg.tap('#lightBtn'); await pg.wait_for_timeout(500)
        rec('L2 o cartão abre acima da doca', await pg.evaluate("(()=>{const c=luz.getBoundingClientRect(),d=document.getElementById('bottom').getBoundingClientRect();return c.height>120&&c.bottom<=d.top+1})()"))
        small = await pg.evaluate("[...luz.querySelectorAll('button,input')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().height<43.5&&e.type!=='checkbox')).map(e=>e.outerHTML.slice(0,80))")
        rec('L2b alvos ≥ 44 px', not small, small)
        await pg.tap('#luz [data-style=realista]'); await idle(pg); await pg.tap('#luz .lz-x'); await pg.wait_for_timeout(500); await idle(pg)
        real = await grab(pg); await pg.screenshot(path=os.path.join(SHOTS, 'realista.png'))
        rec('L3 Realista desenha outra imagem, sem zonas vazias', np.abs(real - base).mean() > 12 and real[150:700].std() > 15, round(float(np.abs(real - base).mean()), 1))
        blown = float((real[90:740].min(2) >= 253).mean()); rec('L3b sem brancos queimados', blown < 0.03, f'{blown:.3f}')
        await pg.evaluate("SkretchRender.setStyle('noite')"); await idle(pg); noite = await grab(pg); await pg.screenshot(path=os.path.join(SHOTS, 'noite.png'))
        n3, r3 = noite[330:640, 20:325], real[330:640, 20:325]; w = n3[n3.sum(2) > 330]; rec('L4 Noite: escuro fora, luz quente dentro', n3.mean() < r3.mean() * .75 and len(w) > 500 and w[:, 0].mean() > w[:, 2].mean() + 10, [round(float(n3.mean()), 1), round(float(r3.mean()), 1), len(w), [round(float(x)) for x in w.mean(0)] if len(w) else None])
        await pg.evaluate("SkretchRender.setStyle('esboco')"); await pg.wait_for_timeout(600); back = await grab(pg, True)
        d = np.abs(back - base3); rec('L5 voltar ao Esboço repõe a imagem exata', d.max() <= 2, int(d.max()))

        # 3. sem fugas
        async def swap(n):
            for i in range(n):
                await pg.evaluate("s => SkretchRender.setStyle(s, {save: false})", ['realista', 'noite', 'esboco'][i % 3]); await pg.wait_for_timeout(120)
            await pg.evaluate("SkretchRender.setStyle('realista')"); await idle(pg); return await pg.evaluate("({g: SkretchRender.stats.mem.geometries, t: SkretchRender.stats.mem.textures, p: SkretchRender.stats.programs, x: SkretchRender.stats.tex.bytes})")
        a = await swap(6); c = await swap(30); rec('L6 30 trocas de estilo sem fugas', c['g'] <= a['g'] + 2 and c['t'] <= a['t'] + 3 and c['p'] <= a['p'] + 1 and c['x'] <= a['x'] * 1.02, [a, c])
        await pg.evaluate("SkretchRender.setStyle('esboco'); SkretchRender.dispose()"); z = await pg.evaluate("SkretchRender.stats"); rec('L6b libertar tudo', z['tex'] is None and z['mem']['textures'] <= 12, z['mem'])

        # 4. traçar e passar a caneta não volta a desenhar o mundo
        await pg.evaluate("SkretchRender.setStyle('realista')"); await idle(pg); f0 = await pg.evaluate("SkretchRender.stats.frames")
        for i in range(12): await pg.evaluate("i => { SkretchApp.setHL([i]); SkretchApp.req(); }", i); await pg.wait_for_timeout(40)
        await pg.evaluate("SkretchApp.setHL([])"); f1 = await pg.evaluate("SkretchRender.stats.frames"); rec('L7 realces e linhas não redesenham o mundo', f1 == f0, [f0, f1])
        s0 = await pg.evaluate("(()=>{const s=SkretchRender._w.sun.shadow;let n=0,v=s.needsUpdate;window.__sh=()=>n;Object.defineProperty(s,'needsUpdate',{configurable:true,get(){return v},set(x){if(x&&!SkretchRender._w.sunJ)n++;v=x}});return 0})()")
        await pg.evaluate("(()=>{const A=SkretchApp;for(let i=0;i<5;i++)setTimeout(()=>{A.camera.position.x+=.4;A.req()},i*60)})()"); await pg.wait_for_timeout(500)
        rec('L7b rodar a vista não refaz as sombras', await pg.evaluate("window.__sh()") <= 1, await pg.evaluate("window.__sh()"))

        # 5. guardado por projeto; o anular não mexe na luz
        await pg.evaluate("SkretchRender.set({h: 9.25, day: 200, north: 45, ev: .5})"); await pg.wait_for_timeout(600)
        await pg.evaluate("(()=>{const A=SkretchApp,b=A.snapJ();A.model.f[0].c='#123456';A.commit(b);A.rebuild();SkretchRender.set({h:18});A.undo()})()"); s = await pg.evaluate("[SkretchRender.sun, SkretchRender.exposure, SkretchApp.model.f[0].c, SkretchApp.model.meta.scene.h]")
        rec('L8 anular o desenho não muda a hora', s[0]['h'] == 18 and s[3] == 18 and s[2] != '#123456', s)
        await pg.evaluate("SkretchProjects.flush()"); ida = await pg.evaluate("SkretchProjects.current().id"); await pg.evaluate("SkretchProjects.create({name: 'Luz B', model: SkretchPlans.plan('estudio').model})"); await pg.wait_for_timeout(500)
        nb = await pg.evaluate("[SkretchRender.style, SkretchRender.sun.h, SkretchRender.chosen]"); await pg.evaluate("id => SkretchProjects.open(id)", ida); await pg.wait_for_timeout(800); na = await pg.evaluate("[SkretchRender.style, SkretchRender.sun, SkretchRender.exposure]")
        rec('L9 cada projeto tem a sua luz', nb == ['realista', 15.5, False] and na == ['realista', {'h': 18, 'day': 200, 'north': 45}, .5], [nb, na])
        await pg.reload(); await pg.wait_for_timeout(2500); await pg.evaluate("id => SkretchProjects.open(id)", ida); await pg.wait_for_timeout(900); await pg.evaluate("SkretchRender.samples = 2"); nr = await pg.evaluate("[SkretchRender.style, SkretchRender.sun.h, SkretchRender.effective]")
        rec('L10 e fica depois de fechar a app', nr == ['realista', 18, 'realista'], nr)
        await pg.evaluate("SkretchRender.set({h: 15, north: 0, ev: 0, day: 150})")

        await idle(pg); t15 = await grab(pg); await pg.evaluate("SkretchRender.set({h: 8.5})"); await idle(pg); t9 = await grab(pg); dt = np.abs(t15 - t9)[100:640, 20:320].mean(); os.environ.get('DBG') and (Image.fromarray(t15.astype('uint8')).save('/tmp/l1.png'), Image.fromarray(t9.astype('uint8')).save('/tmp/l2.png')); rec('L10b mudar a hora muda o sol e as sombras', dt > 4 and await pg.evaluate("SkretchRender._w.dir[0] > .5"), round(float(dt), 1)); await pg.evaluate("SkretchRender.set({h: 15})")
        # 6. foto
        await pg.evaluate("SkretchFoto.open()"); await pg.wait_for_timeout(500); await pg.evaluate("Object.assign(SkretchFoto.opts, {ar: '16:9', fmt: 'png'}); SkretchFoto.sync()"); await pg.wait_for_timeout(200)
        r = await pg.evaluate("async () => { const c = await SkretchFoto.shoot({w: 1280, h: 720, samples: 2}); return c && [c.width, c.height, c.toDataURL('image/png').length]; }")
        rec('L11 foto com o tamanho pedido', r and r[:2] == [1280, 720] and r[2] > 100000, r)
        async with pg.expect_download() as dl: await pg.tap('#foto .ft-save')
        f = await (await dl.value).path(); im = Image.open(f); rec('L12 guardada pelo caminho das exportações', im.format == 'PNG' and im.size == (1280, 720), [im.format, im.size]); im.convert('RGB').save(os.path.join(SHOTS, 'foto.jpg'))
        await pg.evaluate("document.querySelectorAll('.pj-scrim button.pri').forEach(b => b.click())"); await pg.wait_for_timeout(300)
        r = await pg.evaluate("async () => { const p = SkretchFoto.shoot({w: 1920, h: 1080, samples: 8}); await new Promise(r => setTimeout(r, 400)); document.querySelector('.ft-cancel').click(); return [await p, document.querySelector('.ft-busy').hidden, SkretchFoto.active]; }"); rec('L13 cancelar a foto', r == [None, True, True], r)
        # mosaicos: a mesma foto feita de uma vez e em 2 colunas não mostra costuras
        r = await pg.evaluate("""() => { const c = SkretchRender.capture(1100, 300, {samples: 1}), x = c.getContext('2d'), d = x.getImageData(1016, 0, 16, 300).data; const col = k => { let s = 0; for (let y = 0; y < 300; y++) s += d[(y * 16 + k) * 4 + 1]; return s / 300; }; const L = [...Array(16).keys()].map(col), D = L.slice(1).map((v, i) => Math.abs(v - L[i])); return [D[7], Math.max(...D)]; }"""); rec('L14 sem costura entre mosaicos', r[0] <= max(2.5, r[1] * 1.01) and r[0] < 6, r)
        await pg.evaluate("SkretchFoto.close()"); await pg.wait_for_timeout(300); rec('L15 fechar a Foto repõe a interface', not await pg.evaluate("document.documentElement.classList.contains('luz-full')"))

        # 7. passear
        cam0 = await pg.evaluate("SkretchApp.camera.position.toArray()"); await pg.evaluate("SkretchWalk.open()"); await pg.wait_for_timeout(400)
        eye = await pg.evaluate("SkretchApp.camera.position.y - SkretchWalk.pos.y"); rec('L16 olhos a 1,60 m', abs(eye - 1.6) < 1e-6, eye)
        await pg.evaluate("SkretchWalk.yaw = 0"); p0 = await pg.evaluate("SkretchWalk.pos"); await pg.evaluate("(()=>{for(let i=0;i<80;i++)SkretchWalk.step(0,.25)})()"); p1 = await pg.evaluate("SkretchWalk.pos")
        inside = await pg.evaluate("(()=>{const b=SkretchApp.modelBox(),p=SkretchWalk.pos;return p.x>b.min.x&&p.x<b.max.x&&p.z>b.min.z+.2&&p.z<b.max.z})()"); rec('L17 a parede trava', inside and p1['z'] <= p0['z'], [p0, p1])
        await pg.evaluate("SkretchWalk.close()")
        # porta interior: do lado de cá para o lado de lá
        r = await pg.evaluate("""() => { const m = SkretchApp.model, it = m.inst.find(i => m.defs[i.def].gen === 'porta-simples'), T = it.T, n = [T[8], T[10]], x = T[12] + n[0] * .9, z = T[14] + n[1] * .9; SkretchWalk.open({at: [x, 0, z], yaw: Math.atan2(-n[0], n[1])});
          for (let i = 0; i < 20; i++) SkretchWalk.step(0, .1); const p = SkretchWalk.pos, s = (p.x - T[12]) * n[0] + (p.z - T[14]) * n[1]; return s; }"""); rec('L18 as portas deixam passar', r < -.6, r)
        await pg.evaluate("history.back()"); await pg.wait_for_timeout(400); cam1 = await pg.evaluate("SkretchApp.camera.position.toArray()"); rec('L19 Voltar sai do passeio e repõe a vista', not await pg.evaluate("SkretchWalk.active") and max(abs(a - c) for a, c in zip(cam0, cam1)) < 1e-3, [cam0, cam1])

        # 8. perder o contexto da GPU
        await idle(pg); before = await grab(pg)
        r = await pg.evaluate("""async () => { const g = SkretchApp.renderer.getContext(), e = g.getExtension('WEBGL_lose_context'); e.loseContext(); await new Promise(r => setTimeout(r, 300)); const a = SkretchRender.effective; SkretchApp.req(); e.restoreContext(); await new Promise(r => setTimeout(r, 900)); return [a, SkretchRender.effective]; }"""); await idle(pg); after = await grab(pg)
        dd = float(np.abs(after - before).mean()); rec('L20 perder o contexto: recupera a mesma imagem', r == ['esboco', 'realista'] and dd < 4, [r, round(dd, 2)])

        # 9. exportação 3D e Academia
        r = await pg.evaluate("async () => { const n = SkretchApp.model.f.length; await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/GLTFExporter.js'; s.onload = res; s.onerror = rej; document.head.append(s); }); const g = new THREE.Group(); g.add(SkretchApp.meshF.clone()); const ab = await new Promise((r, j) => new THREE.GLTFExporter().parse(g, r, j, {binary: true, onlyVisible: false})); return new DataView(ab).getUint32(0, true) === 0x46546C67 && ab.byteLength > 2000; }"); rec('L21 exportador GLTF da r182', r)
        r = await pg.evaluate("(()=>{SkretchApp.EXT.sandbox = () => {}; const a = SkretchRender.effective; SkretchApp.EXT.sandbox = null; return a})()"); rec('L22 na Academia é sempre Esboço', r == 'esboco', r)
        rec('L23 sem erros na consola', not errs, errs[:4]); await b.close()
    bad = [k for k, ok in RES if not ok]; print(f'\n{len(RES) - len(bad)}/{len(RES)} PASS'); sys.exit(1 if bad else 0)

asyncio.run(main())
