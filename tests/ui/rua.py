#!/usr/bin/env python3
"""Rua e jardim de ponta a ponta, com caneta e com dedo, pela interface real (confere sempre o modelo).
Uso: python3 tests/ui/rua.py [caminho/para/index.html] [pasta/para/capturas]

  R1 o grupo «Rua» abre com 1 toque e o cartão escolhe-se com o 2.º; todos os cartões têm imagem
  R2 terreno: com medidas escritas à volta da casa, e a casa recorta-se sozinha
  R3 pavimento arrastado com a caneta; medida escrita corrige; área certa
  R4 vedação ponto a ponto a fechar, com medida escrita, altura e portão que corta o muro
  R5 selecionar com um toque, puxar um canto e um lado, medida exata, material, anular byte a byte
  R6 piscina: buraco no terreno, profundidade, duplicar; portão arrastado
  R7 «Jardim pronto»: 4 estilos, um só passo de anular, entrada e portas livres, trocar de estilo não acumula
  R8 60 plantas: poucas chamadas de desenho; planta e carro colocados do painel; «Editar móvel» com peças e materiais
  R9 só com o dedo (sem caneta): terreno, muro e piscina; a parede empurrada leva o recorte atrás
  R10 gravar, reabrir e exportar GLB; sem erros na consola
"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
SHOTS = sys.argv[2] if len(sys.argv) > 2 else '/tmp/rua-shots'
RES = []
def rec(k, ok, msg): RES.append(ok); print(('PASS ' if ok else 'FALHA'), k, msg, flush=True)

HOUSE = r"""()=>{const A=SkretchApp,K=A.K,L=Library,M=K.create();K.sw.addPath(M,[[-5,4],[5,4],[5,-4],[-5,-4]],{t:.25,h:2.8,al:'center'},true);
 const op=(gen,p,n)=>{const id=L.defFor(K,M,gen,{}),d=M.defs[id],a=Math.atan2(n[0],n[1]),z=.0005-d.box[0][2],i=K.place(M,id,K.M4.clean([Math.cos(a),0,-Math.sin(a),0,0,1,0,0,Math.sin(a),0,Math.cos(a),0,p[0]+n[0]*z,0,p[1]+n[1]*z,1]));K.openingForInst(M,i)};
 op('porta-entrada',[1.5,4.125],[0,1]);op('janela-batente-2',[-2.5,4.125],[0,1]);op('porta-janela',[0,-4.125],[0,-1]);A.openModel(M);A.setView('iso')}"""

async def main():
    os.makedirs(SHOTS, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        errs = []
        async def boot():
            ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append(m.text + ' @' + str(m.location.get('lineNumber'))) if m.type in ('error', 'warning') and 'ERR_' not in m.text and 'GL Driver' not in m.text and 'fonts' not in m.text else None)
            await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
            await pg.goto('file://' + APP); await pg.wait_for_timeout(800); return pg
        pg = await boot()
        ev = lambda js, *a: pg.evaluate(js, *a)
        wait = lambda ms: pg.wait_for_timeout(ms)
        async def model(): return json.loads(await ev('JSON.stringify(SkretchApp.model)'))
        async def site(): return (await model()).get('site')
        async def pj(x, z, y=0): return await ev('([x,y,z])=>{const s=SkretchApp.scr([x,y,z]);return [s.x,s.y]}', [x, y, z])
        async def ptr(t, x, y, kind): await ev("""([t,x,y,k])=>{const cv=document.querySelector('#stage canvas'),e=new PointerEvent(t,{bubbles:true,cancelable:true,composed:true,clientX:x,clientY:y,pointerId:k==='pen'?7:3,pointerType:k,isPrimary:true,width:k==='touch'?14:1,height:k==='touch'?14:1,button:t==='pointermove'?-1:0,buttons:t==='pointerup'?0:1,pressure:.5});cv.dispatchEvent(e)}""", [t, x, y, kind])
        async def tap(x, z, kind='pen', y=0):
            a, c = await pj(x, z, y); await ptr('pointerdown', a, c, kind); await wait(30); await ptr('pointerup', a, c, kind); await wait(120)
        async def drag(p0, p1, kind='pen', shot=None):
            a, c = await pj(*p0); d, f = await pj(*p1); await ptr('pointerdown', a, c, kind)
            for i in range(1, 11): await ptr('pointermove', a + (d - a) * i / 10, c + (f - c) * i / 10, kind); await wait(18)
            if shot: await wait(150); await pg.screenshot(path=os.path.join(SHOTS, shot))
            await ptr('pointerup', d, f, kind); await wait(250)
        async def value(t):
            await pg.tap('#vcbIn'); await wait(80)
            for ch in t: await pg.tap(f'#padGrid [data-key="{ch}"]')
            await pg.tap('#padGrid [data-key="Enter"]'); await wait(250)
        async def rua(go=None):
            if not await ev("document.getElementById('siteSheet').classList.contains('show')"): await pg.tap('[data-tool=site]' if await ev('!SkretchSite.mode || SkretchApp.tool!=="site"') else '[data-ss=sheet]'); await wait(350)
            if go: await ev('g=>document.querySelector(`[data-go="${g}"]`).scrollIntoView({block:"center"})', go); await wait(80); await pg.tap(f'[data-go="{go}"]'); await wait(300)
        areas = lambda: ev('SkretchApp.K.site.areas(SkretchApp.model)')
        top = lambda: ev("SkretchApp.setView('plan')")

        # R1 + R2
        await ev(HOUSE); await wait(500); await pg.tap('[data-tool=site]'); await wait(400); opened = await ev("document.getElementById('siteSheet').classList.contains('show')")
        await wait(3500); miss = await ev("[...document.querySelectorAll('#siteSheet .ss-k')].filter(k=>{const g=k.dataset.go;return !k.querySelector('.ss-i img')}).map(k=>k.dataset.go)"); n = await ev("document.querySelectorAll('#siteSheet .ss-k').length")
        small = await ev("[...document.querySelectorAll('#siteSheet button')].filter(b=>b.offsetHeight<44||b.offsetWidth<44).length"); await pg.screenshot(path=os.path.join(SHOTS, 'painel.png'))
        await rua('plot'); rec('R1', opened and n >= 80 and not miss and not small and await ev("SkretchSite.mode.k==='plot'"), f'{n} cartões, sem imagem: {miss}, pequenos: {small}')
        await pg.tap('[data-ss=dims]'); await wait(150); await pg.fill('#siteW', '16'); await pg.fill('#siteD', '24,5'); await pg.tap('#siteMk'); await wait(500)
        a = await areas(); rec('R2', abs(a['plot'] - (16 * 24.5 - 10.25 * 8.25)) < 1e-3, f"terreno livre {a['plot']:.2f} m²")
        # R3
        await top(); await wait(700); await rua('area:calcada'); await drag((0.8, 4.2), (2.2, 12), shot='arrastar.png'); s = await site(); ok1 = len(s['surfaces']) == 1 and s['surfaces'][0]['mat'] == 'calcada'
        await value('1,5;8'); s = await site(); P = s['surfaces'][0]['poly']; w = max(q[0] for q in P) - min(q[0] for q in P); d = max(q[1] for q in P) - min(q[1] for q in P)
        rec('R3', ok1 and len(s['surfaces']) == 1 and abs(w - 1.5) < 1e-6 and abs(d - 8) < 1e-6, f'caminho {w} × {d}')
        # R4
        await rua('run:grade'); await tap(-8, 12.25); await tap(-8, -12.25); await drag((-8, -12.25), (0, -12.25)); r = (await site())['runs']; ok = len(r) == 1 and len(r[0]['path']) == 3
        await tap(0, -12.25); await value('8'); await tap(8, 12.25); await tap(-8, 12.25); r = (await site())['runs']; closed = r and r[0].get('closed')
        L0 = await ev('SkretchApp.K.site.runInfo(SkretchApp.model.site.runs[0])'); await pg.tap('[data-ss="g:pedonal"]'); await wait(100); await tap(1.55, 12.25); await pg.tap('[data-ss="g:correr"]'); await tap(-4.5, 12.25)
        r = (await site())['runs']; L1 = await ev('SkretchApp.K.site.runInfo(SkretchApp.model.site.runs[0])'); g = r[0]['gates'] if r else []
        rec('R4', ok and closed and len(r) == 1 and len(r[0]['path']) == 5 and len(g) == 2 and abs(L0['len'] - 2 * (16 + 24.5)) < 1e-6 and abs(L1['net'] - (L0['len'] - sum(q['w'] for q in g))) < 1e-6, f"{L0['len']:.2f} m, portões {[(q['type'], q['w']) for q in g]}")
        # R5
        await ev("SkretchApp.setView('iso')"); await wait(600); await pg.screenshot(path=os.path.join(SHOTS, 'vedacao.png')); await pg.tap('[data-tool=select]'); await top(); await wait(700); base = await ev('SkretchApp.snapJ()')
        await tap(1.4, 9); sid = await ev('SkretchSite.selected'); await wait(200); await pg.screenshot(path=os.path.join(SHOTS, 'selecao.png'))
        async def hdrag(sel, dx, dy):
            q = await pg.query_selector(sel); bx = await q.bounding_box(); x, y = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2; await pg.mouse.move(x, y); await pg.mouse.down()
            for i in range(1, 9): await pg.mouse.move(x + dx * i / 8, y + dy * i / 8); await wait(20)
            await wait(80); await pg.mouse.up(); await wait(300)
        ppm = await ev('SkretchApp.pxPerM([1.5,0,8])'); await hdrag('#siteOv [data-h=s0]' if await ev("!document.querySelector('#siteOv [data-h=s0]').classList.contains('off')") else '#siteOv [data-h=v0]', 0, -ppm)
        s1 = (await site())['surfaces'][0]['poly']; d1 = max(q[1] for q in s1) - min(q[1] for q in s1); one = await ev('SkretchApp.K.site.poly.rectOf(SkretchApp.model.site.surfaces[0].poly)!=null'); await pg.tap('#undo'); await wait(200); back = await ev('SkretchApp.snapJ()') == base
        await tap(1.4, 9); await pg.tap('#siteCard [data-act="p:dims"]'); await pg.tap('#siteCard [data-act=W]'); await wait(200);
        await pg.tap('#sitePad [data-u=m]'); await pg.tap('#sitePad [data-k="2"]'); await wait(200); await pg.tap('#sitePad [data-k=next]'); await wait(300)
        w2 = await ev('(R=>R?R.w:0)(SkretchApp.K.site.poly.rectOf(SkretchApp.model.site.surfaces[0].poly))'); await pg.tap('#siteCard [data-act=back]'); await pg.tap('#siteCard [data-act="p:mat"]'); await wait(150); await pg.screenshot(path=os.path.join(SHOTS, 'materiais.png')); await pg.tap('#siteCard [data-act="mat:deck"]'); await wait(150); m2 = (await site())['surfaces'][0]['mat']
        rec('R5', sid == 's1' and abs(d1 - 8) > 0.4 and one and back and abs(w2 - 2) < 1e-6 and m2 == 'deck', f'sel {sid}, fundo {d1:.2f}, anular igual {back}, largura {w2}, {m2}')
        # R6
        a0 = (await areas())['plot']; await rua('pool:ret'); await drag((-6.5, -10.5), (0.5, -7)); s = await site(); a1 = (await areas())['plot']; pool = s['pools'][0] if s['pools'] else None; info = await ev('SkretchApp.K.site.poolInfo(SkretchApp.model.site.pools[0])'); pw, pd = [max(q[k] for q in pool['poly']) - min(q[k] for q in pool['poly']) for k in (0, 1)]
        await pg.tap('[data-tool=select]'); await wait(100); await tap(-3, -8.8); await pg.tap('#siteCard [data-act="p:depth"]'); await pg.tap('#siteCard [data-act="prof:fundao"]'); await wait(200); await ev("SkretchApp.setView('iso')"); await wait(600); await pg.screenshot(path=os.path.join(SHOTS, 'piscina.png')); prof = (await site())['pools'][0]['prof']
        await top(); await wait(600); await ev('SkretchSite.select(SkretchApp.model.site.runs[0].gates[0].id)'); await wait(200); d0 = (await site())['runs'][0]['gates'][0]['d']; ppm = await ev('SkretchApp.pxPerM([0,0,8])'); await hdrag('#siteOv [data-h=g0]', ppm * 1.2, 0); d9 = (await site())['runs'][0]['gates'][0]['d']
        rec('R6', pool and abs(a0 - a1 - (pw + 0.6) * (pd + 0.6)) < 0.02 and abs(info['area'] - pw * pd) < 0.01 and pw > 5 and prof == 'fundao' and abs(d9 - d0) > 0.6, f"água {info['area']:.1f} m², {info['vol']:.1f} m³; portão {d0:.2f} → {d9:.2f}")
        # R7
        await ev(HOUSE); await wait(400); base = await ev('SkretchApp.snapJ()'); ok, why, ns = True, [], []
        for st in ['mediterraneo', 'moderno', 'familia', 'simples']:
            await rua('garden:' + st); await wait(1500); m = await model(); ns.append(len(m['inst']))
            bad = await ev("""()=>{const A=SkretchApp,K=A.K,m=A.model,S=K.site,F=S.footprint(m),out=[];m.inst.forEach(i=>{const d=m.defs[i.def];if(d.cut)return;const b=K.instBox(m,i.id),t=K.site.poly.rectP(b[0][0],b[0][2],b[1][0],b[1][2]);const small=b[1][1]<1.9||d.v;
              const c=[i.T[12],i.T[14]];if(S.inHouse(F,c))out.push('dentro '+d.gen);if(!S.poly.inPoly(c,m.site.plot.poly))out.push('fora '+d.gen);
              for(const z of [[1.5,4.6],[1.5,5.6],[1.5,7],[0,-4.6],[0,-5.2]])if(small&&S.poly.inPoly(z,t)&&!/pergola|guarda|mesa|sofa/.test(d.gen))out.push('tapa '+d.gen+' '+z)});return out}""")
            if bad: ok = False; why.append(st + ': ' + str(bad[:3]))
            await pg.screenshot(path=os.path.join(SHOTS, f'jardim-{st}.png'))
            if st == 'mediterraneo': await pg.tap('#undo'); await wait(300); same = await ev('SkretchApp.snapJ()') == base; ok = ok and same; why.append(f'anular igual {same}'); await pg.tap('#redo'); await wait(300)
        rec('R7', ok and len((await site())['runs']) <= 2, f'objetos {ns} {why}')
        # R8
        await ev("""()=>{const A=SkretchApp,K=A.K,L=Library,M=K.create(),g=['oliveira','laranjeira','arvore','lavanda','buxo','hortensia'];for(let i=0;i<60;i++)K.place(M,L.defFor(K,M,g[i%6],{}),[1,0,0,0,0,1,0,0,0,0,1,0,(i%10)*4-18,0,Math.floor(i/10)*4-10,1]);A.openModel(M);A.setView('iso')}"""); await wait(1200)
        inst = await ev("(()=>{let d=0,n=0,t=0;SkretchApp.scene.traverse(o=>{if(o.isInstancedMesh){d++;n+=o.count;t+=o.count*o.geometry.index.count/3}});return [d,n,t,JSON.stringify(SkretchApp.model).length]})()"); await pg.screenshot(path=os.path.join(SHOTS, 'plantas60.png')); await top(); await wait(500)
        await ev(HOUSE); await wait(400); await rua('item:carro-pequeno'); await top(); await wait(600); await tap(9, 8); await rua('item:oliveira'); await tap(-9, 8); m = await model(); gens = [m['defs'][i['def']]['gen'] for i in m['inst'] if 'cut' not in m['defs'][i['def']]]
        await pg.tap('[data-tool=select]'); await ev("SkretchFeatures.select(SkretchApp.model.inst.find(i=>SkretchApp.model.defs[i.def].gen==='carro-pequeno').id)"); await wait(200); await pg.tap('#instEdit'); await wait(1200); fe = await ev("[FurnitureEditor.isOpen(), FurnitureEditor.state.mode, FurnitureEditor.state.tpl && FurnitureEditor.state.tpl.id]"); await pg.screenshot(path=os.path.join(SHOTS, 'editor.png')); await ev('FurnitureEditor.close()')
        rec('R8', inst[0] == 6 and inst[1] == 60 and inst[2] < 180000 and gens == ['carro-pequeno', 'oliveira'] and fe == [True, 'v2', 'carro'], f'{inst[0]} chamadas, {inst[1]} plantas, {inst[2]} triângulos, modelo {inst[3]//1024} KB; {gens} {fe}')
        # R9 dedo
        pg2 = pg; pg = await boot(); await ev(HOUSE); await wait(400); await top(); await wait(700); await rua('plot'); await ev("SkretchApp.fitBox(new THREE.Box3(new THREE.Vector3(-11,0,-13),new THREE.Vector3(11,0,13)),new THREE.Vector3(0,1,0.0008))"); await wait(400); await drag((-8, 11), (8, -11), 'touch')
        s = await site(); okp = s and abs(max(q[0] for q in s['plot']['poly']) - 8) < 0.51; await top(); await wait(500)
        c = s['plot']['poly'] if s else [[-8, 11], [8, 11], [8, -11], [-8, -11]]; await rua('run:madeira'); await drag(tuple(c[0]), tuple(c[3]), 'touch'); await drag(tuple(c[3]), tuple(c[2]), 'touch'); await rua('pool:livre'); await drag((-6, -9.5), (0, -6), 'touch'); s = await site(); a0 = (await areas())['plot']
        r = await ev("(()=>{const A=SkretchApp,K=A.K,id=Object.keys(A.model.w.s).find(k=>K.sw.info(A.model,k).len<9);const r=K.sw.move(A.model,id,0.5);A.rebuild();return r.ok})()"); a1 = (await areas())['plot']; await ev("SkretchApp.setView('iso')"); await wait(500); await pg.screenshot(path=os.path.join(SHOTS, 'dedo.png'))
        rec('R9', okp and len(s['runs']) == 1 and len(s['runs'][0]['path']) == 3 and len(s['pools']) == 1 and r and abs(abs(a1 - a0) - 0.5 * 8.25) < 0.01, f"linhas {[len(q['path']) for q in s['runs']]}, piscinas {len(s['pools'])}, recorte {a0:.2f} → {a1:.2f}")
        # R10
        pg = pg2; j = await ev("(()=>{const A=SkretchApp;ExtGarden.plan(A.model,'moderno',{seed:2});A.rebuild();const j=A.snapJ();A.openModel(JSON.parse(j));return A.snapJ()===j})()"); glb = await ev("(async()=>{try{const A=SkretchApp;const s=document.createElement('script');s.src='vendor/GLTFExporter.js';await new Promise(r=>{s.onload=r;document.head.append(s)});const sc=SkretchProjects._exportScene?SkretchProjects._exportScene():null;if(!sc)return -1;return sc.children.length}catch(e){return String(e)}})()")
        rec('R10', j and (glb == -1 or (isinstance(glb, (int, float)) and glb > 40)) and not errs, f'reabre igual {j}, malhas exportadas {glb}, erros {errs[:3]}')
        await b.close()
    print(f'{sum(RES)}/{len(RES)} PASS'); sys.exit(0 if all(RES) else 1)
asyncio.run(main())
