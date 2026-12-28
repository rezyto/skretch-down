#!/usr/bin/env python3
"""Editor de móveis (Mobília v2, F1+F2): pôr um sofá do catálogo, abrir o editor com toque duplo, mudar a largura
na cota do 3D (teclado de medidas, «2,6»), os lugares (Peças, +) e o tecido (Materiais, Bouclé), Concluir;
o modelo fica com um móvel v2 (tpl, slots, parts, faces com material), Anular repõe o modelo igual ao byte,
Refazer volta a aplicar e recarregar a página mantém o móvel editado (projetos).
Também: botão «Editar móvel» na barra do objeto, «Só este / Todos os iguais», teclado (contas 200+40),
Personalizar antes de colocar (catálogo), modo escuro e tablet sem erros.
Corre: python3 tests/ui/furniture-editor.py [pasta/capturas]"""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
APP = 'file://' + os.path.join(ROOT, 'src', 'index.html')
SH = sys.argv[1] if len(sys.argv) > 1 else '/tmp/furniture-editor'
ok = bad = 0
def t(name, cond, extra=''):
    global ok, bad
    if cond: ok += 1; print('PASS', name)
    else: bad += 1; print('FAIL', name, extra)

PT = """(p)=>{const c=__casa.camera;c.updateMatrixWorld();const r=document.querySelector('#stage canvas').getBoundingClientRect();const q=new THREE.Vector3(...p).project(c);return [r.left+(q.x+1)/2*r.width,r.top+(1-q.y)/2*r.height]}"""
PEN = """([x,y,kind])=>{const cv=document.querySelector('#stage canvas');const ev=(t,b)=>cv.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:9,pointerType:'pen',isPrimary:true,button:t==='pointermove'?-1:0,buttons:b}));
  if(kind==='hover'){ev('pointermove',0);ev('pointermove',0);}else{ev('pointerdown',1);ev('pointerup',0);}}"""

async def pen_tap(ctx, pg, x, y):
    cdp = await ctx.new_cdp_session(pg)
    await cdp.send('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y, 'pointerType': 'pen'})
    for ty in ('mousePressed', 'mouseReleased'):
        await cdp.send('Input.dispatchMouseEvent', {'type': ty, 'x': x, 'y': y, 'button': 'left', 'clickCount': 1, 'pointerType': 'pen'})

async def main():
    os.makedirs(SH, exist_ok=True)
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/*', lambda r: r.continue_() if r.request.url.startswith(('file:', 'data:', 'blob:')) else r.abort())
        await pg.add_init_script("localStorage.setItem('skretch.penSeen','1');localStorage.setItem('skretch.tourDone','1');")
        await pg.goto(APP); await pg.wait_for_function('window.SkretchProjects && SkretchProjects.ready', timeout=15000); await pg.wait_for_timeout(500)
        await pg.evaluate("()=>{__casa.setView('iso'); __casa.fit();}")
        await pg.wait_for_timeout(300)
        t('API exposta', await pg.evaluate("typeof FurnitureEditor.open==='function' && typeof FurnitureEditor.canEdit==='function' && !!window.Furn2Catalog && !!window.FurnMatFactory"))

        # pôr um sofá pelo catálogo
        await pg.tap('#tools button[data-tool="library"]'); await pg.wait_for_timeout(800)
        await pg.tap('#libCats [data-cat="sofas"]'); await pg.wait_for_timeout(300)
        await pg.tap('#libGrid [data-item="sofa-3"]'); await pg.wait_for_timeout(300)
        await pg.tap('#libPlace'); await pg.wait_for_timeout(300)
        xy = await pg.evaluate(PT, [3, 0, -2.5])
        await pg.evaluate(PEN, xy + ['hover']); await pg.wait_for_timeout(100); await pg.evaluate(PEN, xy + ['tap']); await pg.wait_for_timeout(300)
        inst = await pg.evaluate("(__casa.model.inst||[]).map(i=>({id:i.id,def:i.def,gen:__casa.model.defs[i.def].gen,T:i.T}))")
        t('sofá v1 posto', len(inst) == 1 and inst[0]['gen'] == 'sofa-3', inst)
        iid = inst[0]['id']; T0 = inst[0]['T']
        # num sítio conhecido, enquadrado
        await pg.evaluate("(id)=>{const m=__casa.model,i=m.inst.find(x=>x.id===id);i.T=__casa.K.M4.translation(3,0,-2.5);__casa.rebuild();__casa.setView('iso');__casa.fitBox?0:0;SkretchApp.fitBox(new THREE.Box3(new THREE.Vector3(1.5,0,-3.5),new THREE.Vector3(4.5,1,-1.5)))}", iid)
        T0 = await pg.evaluate("(id)=>__casa.model.inst.find(x=>x.id===id).T", iid)
        await pg.evaluate("__casa.setTool('select')"); await pg.wait_for_timeout(300)
        c = await pg.evaluate("(id)=>{const b=__casa.K.instBox(__casa.model,id);return [(b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])*0.6,(b[0][2]+b[1][2])/2]}", iid)
        xy = await pg.evaluate(PT, c)
        await pen_tap(ctx, pg, *xy); await pg.wait_for_timeout(250)
        lab = await pg.evaluate("[!!document.getElementById('instFurnRow'), document.getElementById('instFurn').style.display, document.querySelector('#instEdit span').textContent]")
        t('barra do objeto: «Editar móvel» na tabela e no botão principal (também no v1; o item repetido do Mais fica escondido)', lab[0] and lab[1] == 'none' and lab[2] == 'Editar móvel', lab)
        before = await pg.evaluate("SkretchApp.snapJ()")
        await pg.wait_for_timeout(500)
        await pen_tap(ctx, pg, *xy); await pg.wait_for_timeout(120); await pen_tap(ctx, pg, *xy); await pg.wait_for_timeout(900)
        st = await pg.evaluate("({open:FurnitureEditor.isOpen(), vis:!document.getElementById('furnEditor').hidden, tpl:FurnitureEditor.state&&FurnitureEditor.state.tpl.id, mig:!!(FurnitureEditor.state&&FurnitureEditor.state.migrated), canvas:document.getElementById('feCv').width})")
        t('toque duplo abre o editor (v1 → modelo v2)', st['open'] and st['vis'] and st['tpl'] == 'sofa-modular' and st['mig'] and st['canvas'] > 100, st)
        await pg.screenshot(path=os.path.join(SH, 'editor-aberto.png'))
        meshes = await pg.evaluate("FurnitureEditor._debug.G.meshes.length")
        t('palco 3D com uma malha por peça', meshes >= 10, meshes)

        # largura total na cota do 3D → teclado → «2,6» → OK
        await pg.tap('.fe-tag.x'); await pg.wait_for_timeout(300)
        t('cota abre o teclado de medidas', await pg.evaluate("MeasureKeypad.isOpen() && !!document.querySelector('.kp.show')"))
        for k in ['2', ',', '6']: await pg.tap(f'.kp [data-k="{k}"]')
        expr = await pg.evaluate("document.getElementById('kpF').textContent")
        t('linha do teclado: valor e consequência', '2,6 m' in expr and '260 cm' in expr, expr)
        await pg.tap('#kpNext'); await pg.wait_for_timeout(400)
        w = await pg.evaluate("FurnitureEditor.state.res.dims.w")
        t('largura total = 2,60 m (largura por lugar resolvida)', abs(w - 2.6) < 0.006, w)

        # lugares: Peças → +
        await pg.tap('#feTabs [data-tab="pecas"]'); await pg.wait_for_timeout(300)
        n0 = await pg.evaluate("FurnitureEditor.state.params.nL")
        await pg.tap('.fe-cnt .fe-step button[aria-label="Mais"] >> nth=0'); await pg.wait_for_timeout(400)
        n1 = await pg.evaluate("FurnitureEditor.state.params.nL")
        seats = await pg.evaluate("FurnitureEditor.state.res.parts.filter(p=>p.id==='assento').length")
        t('lugares +1 (almofadas de assento acompanham)', n1 == n0 + 1 and seats == n1, (n0, n1, seats))
        # tocar numa peça no 3D seleciona o grupo
        await pg.evaluate("FurnitureEditor._debug.select('braco')"); await pg.wait_for_timeout(300)
        sel = await pg.evaluate("({n:FurnitureEditor.state.sel&&FurnitureEditor.state.sel.keys.size, bar:document.getElementById('feSelbar').classList.contains('show'), row:!!document.querySelector('.fe-part.on')})")
        t('seleção de peças: braços ×2, mini-barra e linha', sel['n'] == 2 and sel['bar'] and sel['row'], sel)
        # 3D: tocar em vazio limpa
        await pg.evaluate("()=>{const cv=document.getElementById('feCv'),r=cv.getBoundingClientRect();const e=(t,b)=>cv.dispatchEvent(new PointerEvent(t,{bubbles:true,clientX:r.left+8,clientY:r.top+r.height-40,pointerId:3,pointerType:'touch',isPrimary:true,buttons:b}));e('pointerdown',1);e('pointerup',0);}")
        await pg.wait_for_timeout(250)
        t('toque no vazio limpa a seleção', await pg.evaluate("!FurnitureEditor.state.sel"))

        # material: Materiais → Bouclé no tecido
        await pg.tap('#feTabs [data-tab="materiais"]'); await pg.wait_for_timeout(500)
        await pg.tap('.fe-mat[aria-label="Bouclé"]'); await pg.wait_for_timeout(400)
        m = await pg.evaluate("FurnitureEditor.state.res.slots.tecido.mat")
        t('material por ranhura: tecido = bouclé', m == 'boucle', m)
        await pg.screenshot(path=os.path.join(SH, 'editor-materiais.png'))
        # anular/refazer dentro do editor
        await pg.tap('#feUndo'); await pg.wait_for_timeout(250); m1 = await pg.evaluate("FurnitureEditor.state.res.slots.tecido.mat")
        await pg.tap('#feRedo'); await pg.wait_for_timeout(250); m2 = await pg.evaluate("FurnitureEditor.state.res.slots.tecido.mat")
        t('anular/refazer no editor', m1 != 'boucle' and m2 == 'boucle', (m1, m2))

        # Concluir → modelo atualizado num só passo
        await pg.tap('#feDone'); await pg.wait_for_timeout(700)
        r = await pg.evaluate("""(id)=>{const m=__casa.model,i=m.inst.find(x=>x.id===id),d=m.defs[i.def];return {open:FurnitureEditor.isOpen(),v:d.v,tpl:d.tpl,nL:d.params.nL,slot:d.slots.tecido.mat,parts:d.parts.length,
          faces:d.geo.f.length,mat:d.geo.f.every(f=>f.mat),w:d.box[1][0]-d.box[0][0],T:i.T,ndefs:Object.keys(m.defs).length,v1:Object.values(m.defs).filter(x=>x.gen==='sofa-3').length}}""", iid)
        t('Concluir: definição v2 (tpl, ranhuras, mapa de peças, material por face)', not r['open'] and r['v'] == 2 and r['tpl'] == 'sofa-modular@1' and r['nL'] == n1 and r['slot'] == 'boucle' and r['parts'] > 8 and r['mat'], r)
        t('Concluir: transformação do móvel mantida e definição antiga apagada', r['T'] == T0 and r['v1'] == 0, r)
        main = await pg.evaluate("""(id)=>{let o=null;SkretchApp.scene.traverse(x=>{if(x.isMesh&&x.userData.inst===id)o=x});return o?{arr:Array.isArray(o.material),n:Array.isArray(o.material)?o.material.length:1,uv:!!o.geometry.attributes.uv,groups:o.geometry.groups.length}:null}""", iid)
        t('cena principal: malha com materiais por face, UV e grupos', main and main['arr'] and main['n'] >= 2 and main['uv'] and main['groups'] == main['n'], main)
        await pg.wait_for_timeout(600); await pg.screenshot(path=os.path.join(SH, 'cena-editada.png'))
        after = await pg.evaluate("SkretchApp.snapJ()")
        await pg.tap('#undo'); await pg.wait_for_timeout(500)
        und = await pg.evaluate("SkretchApp.snapJ()")
        t('Anular repõe o modelo igual ao byte', und == before, (len(und), len(before)))
        await pg.tap('#redo'); await pg.wait_for_timeout(500)
        t('Refazer volta a aplicar', await pg.evaluate("SkretchApp.snapJ()") == after)
        await pg.wait_for_timeout(1500)
        await pg.reload(); await pg.wait_for_function('window.SkretchProjects && SkretchProjects.ready', timeout=15000); await pg.wait_for_timeout(600)
        r2 = await pg.evaluate("""()=>{const m=__casa.model;return (m.inst||[]).map(i=>{const d=m.defs[i.def];return {v:d.v,tpl:d.tpl,slot:d.slots&&d.slots.tecido.mat}})}""")
        t('recarregar: o móvel editado continua v2 (projetos)', len(r2) == 1 and r2[0]['v'] == 2 and r2[0]['slot'] == 'boucle', r2)
        lab2 = await pg.evaluate("(()=>{SkretchFeatures.select(__casa.model.inst[0].id);return document.querySelector('#instEdit span').textContent})()")
        t('móvel v2: o botão «Medidas» passa a «Editar móvel»', lab2 == 'Editar móvel', lab2)
        await pg.tap('#instEdit'); await pg.wait_for_timeout(500)
        t('«Editar móvel» abre o editor', await pg.evaluate("FurnitureEditor.isOpen()")); await pg.evaluate("FurnitureEditor.close();SkretchFeatures.clearSel()")
        reopen = await pg.evaluate("(()=>{const i=__casa.model.inst[0];const o=FurnitureEditor.open({instId:i.id});const s=FurnitureEditor.state;const r={o,mig:!!s.migrated,nL:s.params.nL,mat:s.res.slots.tecido.mat};FurnitureEditor.close();return r})()")
        t('reabrir: lê os parâmetros e materiais guardados (sem migrar outra vez)', reopen['o'] and not reopen['mig'] and reopen['nL'] == n1 and reopen['mat'] == 'boucle', reopen)

        # dois iguais → «Só este / Todos os iguais»
        await pg.evaluate("()=>{const m=__casa.model,i=m.inst[0];__casa.K.place(m,i.def,__casa.K.M4.translation(1,0,-4));__casa.rebuild()}")
        await pg.evaluate("()=>{FurnitureEditor.open({instId:__casa.model.inst[0].id});FurnitureEditor._debug.setParam('hs',0.45)}")
        await pg.tap('#feDone'); await pg.wait_for_timeout(300)
        dlg = await pg.evaluate("!document.getElementById('feModal').hidden && document.getElementById('feModal').innerText")
        t('dois iguais: pergunta «Só este / Todos os iguais»', bool(dlg) and 'Só este' in dlg and 'Todos os iguais' in dlg, dlg)
        await pg.tap('.fe-dbtn.acc'); await pg.wait_for_timeout(500)
        same = await pg.evaluate("(()=>{const m=__casa.model;return [m.inst[0].def===m.inst[1].def, m.defs[m.inst[0].def].params.hs]})()")
        t('«Todos os iguais» muda os dois', same[0] and abs(same[1] - 0.45) < 1e-9, same)

        # teclado: contas
        pr = await pg.evaluate("[MeasureKeypad.parse('200+40','cm'), MeasureKeypad.parse('3×80','cm'), MeasureKeypad.parse('2m40','m'), MeasureKeypad.parse('2,4','m'), MeasureKeypad.parse('1,2+0,3','m')]")
        t('teclado aceita contas («200+40», «3×80», «2m40», vírgula)', [round(x, 4) for x in pr] == [2.4, 2.4, 2.4, 2.4, 1.5], pr)

        # Personalizar antes de colocar (catálogo)
        await pg.tap('#tools button[data-tool="library"]'); await pg.wait_for_timeout(700)
        await pg.tap('#libCats [data-cat="camas"]'); await pg.wait_for_timeout(300)
        box = await pg.evaluate("(()=>{const r=document.querySelector('#libGrid [data-item=cama-casal]').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/3]})()")
        await pg.mouse.move(*box); await pg.mouse.down(); await pg.wait_for_timeout(650); await pg.mouse.up(); await pg.wait_for_timeout(500)
        has = await pg.evaluate("!!document.getElementById('feCustom') && document.getElementById('feCustom').offsetParent!==null")
        t('detalhes do catálogo: «Personalizar antes de colocar»', has)
        await pg.tap('#feCustom'); await pg.wait_for_timeout(700)
        cs = await pg.evaluate("({open:FurnitureEditor.isOpen(), tpl:FurnitureEditor.state&&FurnitureEditor.state.tpl.id, lab:document.querySelector('#feDone span').textContent})")
        t('Personalizar abre o editor com o modelo «cama»', cs['open'] and cs['tpl'] == 'cama' and cs['lab'] == 'Colocar', cs)
        await pg.evaluate("FurnitureEditor._debug.setParam('colchao','180x200')")
        await pg.tap('#feDone'); await pg.wait_for_timeout(400)
        tool = await pg.evaluate("[__casa.tool, SkretchApp.EXT.lib.cur && !!SkretchApp.EXT.lib.cur.v2]")
        xy = await pg.evaluate(PT, [2, 0, -1.5])
        await pg.evaluate(PEN, xy + ['hover']); await pg.wait_for_timeout(100); await pg.evaluate(PEN, xy + ['tap']); await pg.wait_for_timeout(300)
        bed = await pg.evaluate("(()=>{const m=__casa.model,d=Object.values(m.defs).find(d=>d.tpl==='cama@1');return d?{w:d.box[1][0]-d.box[0][0],v:d.v,n:m.inst.filter(i=>i.def===d.id).length}:null})()")
        t('cama personalizada (180×200) posta como móvel v2', tool[0] == 'place' and tool[1] and bed and bed['v'] == 2 and bed['n'] == 1 and abs(bed['w'] - 1.87) < 0.01, (tool, bed))

        # modo escuro + tablet: abre sem erros
        await pg.evaluate("()=>{SkretchFeatures.set('theme','dark');FurnitureEditor.open({tpl:'estante',params:{}})}"); await pg.wait_for_timeout(700)
        bg = await pg.evaluate("getComputedStyle(document.querySelector('.fe-sheet')).backgroundColor")
        t('modo escuro: folha com o cartão escuro', bg in ('rgb(30, 32, 35)',), bg)
        await pg.screenshot(path=os.path.join(SH, 'escuro.png'))
        await pg.evaluate("FurnitureEditor.close();SkretchFeatures.set('theme','light')")
        await pg.set_viewport_size({'width': 1280, 'height': 800}); await pg.wait_for_timeout(300)
        await pg.evaluate("FurnitureEditor.open({tpl:'roupeiro',params:{}})"); await pg.wait_for_timeout(700)
        lay = await pg.evaluate("(()=>{const s=document.querySelector('.fe-sheet').getBoundingClientRect(),g=document.querySelector('.fe-stage').getBoundingClientRect();return [Math.round(s.left),Math.round(s.width),Math.round(g.width)]})()")
        t('tablet: palco à esquerda, painel de 440 px à direita', lay[1] == 440 and lay[0] == 840 and lay[2] == 840, lay)
        await pg.screenshot(path=os.path.join(SH, 'tablet.png'))
        await pg.evaluate("FurnitureEditor.close()")
        t('sem erros na página', not errs, errs[:5])
        await br.close()
    print(f'{ok} passaram, {bad} falharam')
    sys.exit(1 if bad else 0)

asyncio.run(main())
