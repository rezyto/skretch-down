import asyncio,sys,json,re
from playwright.async_api import async_playwright
APP='/home/claude/skretch/src/index.html'
src=open('/home/claude/skretch/tests/ui/house.py').read()
JS=re.search(r'JS = r"""(.*?)"""',src,re.S).group(1)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    async def fresh():
      c=await b.new_context(viewport={'width':412,'height':915},device_scale_factor=2,is_mobile=True,has_touch=True)
      pg=await c.new_page(); await pg.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('file:','data:','blob:')) else r.abort())
      await pg.add_init_script(JS); await pg.goto('file://'+APP); await pg.wait_for_timeout(900)
      return pg
    async def P(pg,q): return await pg.evaluate('p=>__h.proj(p)',list(q))
    async def drag(pg,a,c,n=10):
      (x0,y0),(x1,y1)=a,c
      await pg.evaluate('([x,y])=>__h.ev("pointermove",x,y)',[x0,y0])
      await pg.evaluate('([x,y])=>__h.ev("pointerdown",x,y)',[x0,y0])
      for i in range(1,n+1):
        await pg.evaluate('''([x,y])=>{const e=new PointerEvent("pointermove",{bubbles:true,cancelable:true,clientX:x,clientY:y,pointerId:7,pointerType:"pen",isPrimary:true,button:-1,buttons:1,pressure:.5});__h.cv().dispatchEvent(e)}''',[x0+(x1-x0)*i/n,y0+(y1-y0)*i/n]); await pg.wait_for_timeout(16)
      await pg.evaluate('([x,y])=>__h.ev("pointerup",x,y)',[x1,y1]); await pg.wait_for_timeout(120)
    async def tap(pg,q):
      x,y=q
      await pg.evaluate('([x,y])=>{__h.ev("pointermove",x,y);__h.ev("pointerdown",x,y);__h.ev("pointerup",x,y)}',[x,y]); await pg.wait_for_timeout(500)
    st='''()=>({st:SkretchApp.st&&{k:SkretchApp.st.kind,n:(SkretchApp.st.pts||[]).length,pts:SkretchApp.st.pts},faces:__casa.model.f.length,verts:__casa.model.v.length,hint:document.querySelector("#hintTx").textContent,xs:[...new Set(__casa.model.v.map(v=>v.map(n=>+n.toFixed(3)).join(",")))].slice(0,40)})'''
    tool=lambda pg,n: pg.evaluate('n=>document.querySelector(`#tools button[data-tool="${n}"]`).click()',n)
    # E1 duas paredes por arrasto, dedo/caneta com tremor
    pg=await fresh(); await tool(pg,'wall'); await pg.wait_for_timeout(200)
    A,B,C=[await P(pg,q) for q in((0,0,0),(4,0,0),(4,0,-3))]
    await drag(pg,A,B); print('E1 arrasto1',json.dumps(await pg.evaluate(st)))
    await pg.screenshot(path='e1.png')
    B2=[B[0]+3,B[1]-4]; await drag(pg,B2,C); print('E1 arrasto2',json.dumps(await pg.evaluate(st)))
    # E1b segunda parede separada
    pg=await fresh(); await tool(pg,'wall'); await pg.wait_for_timeout(200)
    D,E=[await P(pg,q) for q in((0,0,-3),(3,0,-3))]
    await drag(pg,A,B); await drag(pg,D,E); print('E1b separada',json.dumps(await pg.evaluate(st)))
    # E2 sala + mexer uma parede
    pg=await fresh()
    await pg.evaluate('''()=>{const A=SkretchApp;const b=A.snapJ();A.K?0:0;Kernel.walls(A.model,[[0,0,0],[4,0,0],[4,0,-3],[0,0,-3]],{thickness:.15,height:2.7,align:"center",closed:true});A.commit(b);A.rebuild();__casa.setView("iso")}'''); await pg.wait_for_timeout(700)
    await pg.evaluate('__casa.fit()'); await pg.wait_for_timeout(500)
    print('sala',(await pg.evaluate(st))['faces'],'faces')
    await tool(pg,'select'); w=await P(pg,(2,1.3,0.075)); await tap(pg,w)
    await pg.screenshot(path='e2-sel.png')
    print('E2 sel', await pg.evaluate('()=>({f:[...SkretchApp.sel.f],e:[...SkretchApp.sel.e].length})'), (await pg.evaluate(st))['hint'])
    await tool(pg,'move'); await pg.wait_for_timeout(200)
    a=await P(pg,(2,1.3,0.075)); d=await P(pg,(2,1.3,1.075)); await tap(pg,a); await tap(pg,d)
    r=await pg.evaluate(st); print('E2 mover',json.dumps(r)); await pg.evaluate('__casa.fit()'); await pg.wait_for_timeout(400); await pg.screenshot(path='e2-move.png')
    # E3 apagar parede
    pg2=await fresh(); await pg2.evaluate('''()=>{const A=SkretchApp;const b=A.snapJ();Kernel.walls(A.model,[[0,0,0],[4,0,0],[4,0,-3],[0,0,-3]],{thickness:.15,height:2.7,align:"center",closed:true});A.commit(b);A.rebuild();__casa.setView("iso");}'''); await pg2.wait_for_timeout(600); await pg2.evaluate('__casa.fit()'); await pg2.wait_for_timeout(500)
    await tool(pg2,'erase'); await pg2.wait_for_timeout(200); await tap(pg2,await P(pg2,(2,1.3,0.075))); print('E3 apagar faces',(await pg2.evaluate(st))['faces']); await pg2.screenshot(path='e3.png')
    # E5 parede divisória em T
    print('E5', await pg2.evaluate('''()=>{const m={v:[],e:[],f:[]};const o={thickness:.15,height:2.7,align:"center"};const a=Kernel.walls(m,[[0,0,0],[4,0,0],[4,0,-3],[0,0,-3]],{...o,closed:true});const b=Kernel.walls(m,[[2,0,0],[2,0,-3]],o);return [a.ok,b.ok,b.reason,m.f.length]}'''))
    await b.close()
asyncio.run(main())
