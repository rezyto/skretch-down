#!/usr/bin/env python3
"""Catálogo de objetos (v0.4.0): folha, pesquisa, categorias, favoritos, recentes, detalhes e colocar.

Uso: python3 tests/ui/library.py [caminho/para/index.html] [pasta/para/capturas]
"""
import asyncio, os, sys
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'src', 'index.html'))
SH = sys.argv[2] if len(sys.argv) > 2 else '/tmp/lib-shots'
CHROME = '/usr/bin/google-chrome'
RES = []
def rec(k, ok, msg): RES.append((k, ok)); print('PASS ' if ok else 'FALHA', k, msg)


async def main():
    os.makedirs(SH, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        await pg.goto('file://' + APP); await pg.wait_for_timeout(500)
        await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(700)
        # uma divisão para haver onde pôr as coisas
        await pg.evaluate("""()=>{const K=__casa.K,m=__casa.model; K.walls(m,[[0,0,0],[6,0,0],[6,0,-5],[0,0,-5]],{thickness:.15,height:2.7,align:'center',closed:true}); __casa.rebuild(); __casa.setView('iso'); __casa.fit();}""")
        await pg.wait_for_timeout(300)
        shot = lambda n: pg.screenshot(path=os.path.join(SH, n))

        await pg.tap('#tools button[data-tool="library"]'); await pg.wait_for_timeout(900)
        t = await pg.evaluate("document.querySelector('.lb-h1').textContent + ' · ' + document.getElementById('lbSub').textContent")
        n = await pg.evaluate("document.querySelectorAll('#libGrid .lb-card').length")
        chips = await pg.evaluate("document.querySelectorAll('#libCats .lb-chip').length")
        await pg.wait_for_timeout(500)
        imgs = await pg.evaluate("[...document.querySelectorAll('#libGrid .lb-card img')].slice(0,4).filter(i=>i.complete&&i.naturalWidth>0).length")
        rec('L1', '124 peças' in t and n == 124 and chips == 19 and imgs == 4, f'{t!r}; {n} cartões, {chips} chips, miniaturas visíveis carregadas {imgs}/4')  # 0.4.3: +1 chip «Os meus móveis»
        await shot('biblioteca-claro.png')

        # pesquisa sem acentos e com sinónimos (pela API e pela interface)
        q = await pg.evaluate("""()=>{const s=q=>SkretchLibrary.search(q).map(x=>x.id);return {sofa:s('sofá'),SOFA:s('SOFA'),luz:s('luz'),cand:s('candeeiro'),arm:s('armário'),roup:s('roupeiro'),tv:s('tv'),wc:s('wc'),frigo:s('frigo')}}""")
        ok = ('sofa-3' in q['sofa'] and q['sofa'][:2] == q['SOFA'][:2] and 'candeeiro-pe' in q['luz'] and 'plafonier' in q['cand']
              and 'roupeiro' in q['arm'] and 'roupeiro' in q['roup'] and 'televisao' in q['tv'] and 'sanita' in q['wc'] and 'frigorifico' in q['frigo'])
        rec('L2', ok, {k: v[:4] for k, v in q.items()})
        await pg.tap('#lbQ'); await pg.keyboard.type('sofá'); await pg.wait_for_timeout(400)
        found = await pg.evaluate("[...document.querySelectorAll('#libGrid [data-item]')].map(b=>b.dataset.item)")
        await pg.evaluate("document.activeElement.blur()"); await pg.wait_for_timeout(300)
        await shot('pesquisa-sofa.png')
        rec('L3', set(['sofa-2', 'sofa-3', 'sofa-chaise']) <= set(found), f'«sofá» na interface: {found}')
        await pg.tap('#lbQx'); await pg.wait_for_timeout(200)
        await pg.evaluate("document.activeElement.blur()")

        # categoria
        await pg.tap('#libCats [data-cat="camas"]'); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("[...document.querySelectorAll('#libGrid [data-item]')].map(b=>b.dataset.item)")
        rec('L4', ids == ['cama-solteiro', 'cama-casal', 'cama-king', 'mesa-cabeceira'], f'Quarto: {ids}')
        # favorito
        await pg.tap('#libGrid [data-fav="cama-casal"]'); await pg.wait_for_timeout(250)
        fav = await pg.evaluate("JSON.parse(localStorage.getItem('skretch.lib.fav')||'[]')")
        # tocar → marcado + barra
        await pg.tap('#libGrid [data-item="cama-casal"]'); await pg.wait_for_timeout(450)
        bar = await pg.evaluate("[getComputedStyle(document.getElementById('libBar')).opacity, document.getElementById('lbBarName').textContent, document.getElementById('lbBarDims').textContent, !!document.querySelector('.lb-card.sel[data-id=cama-casal]')]")
        await shot('categoria.png')
        rec('L5', fav == ['cama-casal'] and bar[0] == '1' and bar[1] == 'Cama de casal' and 'cm' in bar[2] and bar[3], f'favorito {fav}; barra {bar}')

        # toque longo → detalhes
        box = await pg.evaluate("(()=>{const r=document.querySelector('#libGrid [data-item=cama-king]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/3]})()")
        await pg.mouse.move(*box); await pg.mouse.down(); await pg.wait_for_timeout(650); await pg.mouse.up(); await pg.wait_for_timeout(500)
        det = await pg.evaluate("[getComputedStyle(document.getElementById('libItem')).display, document.getElementById('libTitle').textContent, !!document.getElementById('lp_width'), document.getElementById('lbDims').innerText.replace(/\\s+/g,' ')]")
        await pg.fill('#lp_width', '2.0'); await pg.press('#lp_width', 'Tab'); await pg.wait_for_timeout(300)
        det2 = await pg.evaluate("document.getElementById('lbDims').innerText.replace(/\\s+/g,' ')")
        await shot('detalhes.png')
        rec('L6', det[0] == 'block' and det[1] == 'Cama king size' and det[2] and det[3] != det2, f'detalhes {det[:3]}; medidas {det[3]!r} → {det2!r}')
        await pg.tap('#libBack'); await pg.wait_for_timeout(300)

        # colocar: marcar e Colocar → ferramenta Colocar → toque no chão
        await pg.tap('#libGrid [data-item="cama-casal"]'); await pg.wait_for_timeout(200)
        await pg.tap('#libPlace'); await pg.wait_for_timeout(300)
        tool = await pg.evaluate("__casa.tool")
        xy = await pg.evaluate("(()=>{const c=__casa.camera;c.updateMatrixWorld();const r=document.querySelector('#stage canvas')?.getBoundingClientRect()||[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth-a.clientWidth)[0].getBoundingClientRect();const q=new THREE.Vector3(3,0,-3).project(c);return [r.left+(q.x+1)/2*r.width,r.top+(1-q.y)/2*r.height]})()")
        await pg.evaluate("""([x,y])=>{const cv=document.querySelector('#stage canvas')||[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth-a.clientWidth)[0];
          const ev=(t,b)=>cv.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:9,pointerType:'pen',isPrimary:true,button:t==='pointermove'?-1:0,buttons:b}));
          ev('pointermove',0);ev('pointermove',0);}""", xy)
        await pg.wait_for_timeout(150); await shot('colocar.png')
        await pg.evaluate("""([x,y])=>{const cv=document.querySelector('#stage canvas')||[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth-a.clientWidth)[0];
          const ev=(t,b)=>cv.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:9,pointerType:'pen',isPrimary:true,button:0,buttons:b}));
          ev('pointerdown',1);ev('pointerup',0);}""", xy)
        await pg.wait_for_timeout(200)
        ninst = await pg.evaluate("(__casa.model.inst||[]).length")
        rec('L7', tool == 'place' and ninst == 1, f'ferramenta {tool}, objetos {ninst}')

        # reabrir: recentes, selo «Na casa ×1», favoritos
        await pg.tap('#tools button[data-tool="library"]'); await pg.wait_for_timeout(900)
        await pg.tap('#libCats [data-mode="all"]'); await pg.wait_for_timeout(300)
        r = await pg.evaluate("[[...document.querySelectorAll('.lb-row .lb-mini')].map(b=>b.dataset.item), document.querySelector('.lb-card[data-id=cama-casal] .lb-badge')?.textContent, document.querySelector('#libCats [data-mode=fav] em')?.textContent]")
        rec('L8', r[0][:1] == ['cama-casal'] and r[1] == 'Na casa ×1' and r[2] == '1', f'recentes {r[0]}, selo {r[1]!r}, favoritos {r[2]}')
        await pg.wait_for_timeout(300); await shot('biblioteca-recentes.png')

        # arrastar a folha: para baixo → meia altura; mais → fecha
        h0 = await pg.evaluate("document.querySelector('#libSheet>.lb-panel').offsetHeight")
        g = await pg.evaluate("(()=>{const r=document.querySelector('.lb-grab').getBoundingClientRect();return [r.x+r.width/2,r.y+4]})()")
        await pg.mouse.move(*g); await pg.mouse.down()
        for i in range(1, 9): await pg.mouse.move(g[0], g[1] + i * 40); await pg.wait_for_timeout(16)
        await pg.wait_for_timeout(120); await pg.mouse.up(); await pg.wait_for_timeout(900)
        h1 = await pg.evaluate("document.querySelector('#libSheet>.lb-panel').offsetHeight")
        await shot('biblioteca-meia.png')
        g = await pg.evaluate("(()=>{const r=document.querySelector('.lb-grab').getBoundingClientRect();return [r.x+r.width/2,r.y+4]})()")
        await pg.mouse.move(*g); await pg.mouse.down()
        for i in range(1, 9): await pg.mouse.move(g[0], g[1] + i * 45); await pg.wait_for_timeout(16)
        await pg.wait_for_timeout(120); await pg.mouse.up(); await pg.wait_for_timeout(600)
        shown = await pg.evaluate("document.getElementById('libSheet').classList.contains('show')")
        rec('L9', h1 < h0 * 0.75 and not shown, f'altura {h0} → {h1} px, depois fechada: {not shown}')

        # API open + tema escuro
        await pg.evaluate("document.documentElement.dataset.theme='dark'")
        await pg.evaluate("SkretchLibrary.open({cat:'sofas'})"); await pg.wait_for_timeout(1000)
        ok = await pg.evaluate("document.querySelector('#libCats .lb-chip.on')?.dataset.cat")
        await shot('biblioteca-escuro.png')
        await pg.evaluate("SkretchLibrary.open({query:'luz'})"); await pg.wait_for_timeout(500)
        await shot('pesquisa-luz-escuro.png')
        await pg.evaluate("SkretchLibrary.open({cat:'all'})"); await pg.wait_for_timeout(500)
        await pg.evaluate("document.getElementById('lbBody').scrollTop=0"); await pg.wait_for_timeout(300)
        await shot('biblioteca-escuro-tudo.png')
        api = await pg.evaluate("[SkretchLibrary.items().length, SkretchLibrary.thumbUrl('sofa-3'), Object.keys(SkretchLibrary.search('mesa')[0]||{}).join(',')]")
        rec('L10', ok == 'sofas' and api[0] == 124 and api[1].endswith('sofa-3.webp') and not errs, f'open(cat) → {ok}; API {api}; erros {errs[:2]}')
        await b.close()
    bad = [k for k, o in RES if not o]
    print(f'\n{len(RES) - len(bad)}/{len(RES)} passaram' + (' — falharam: ' + ', '.join(bad) if bad else ''))
    sys.exit(1 if bad else 0)

asyncio.run(main())
