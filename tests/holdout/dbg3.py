import asyncio, sys, json, numpy as np
sys.path.insert(0,'/home/claude/holdout')
import holdout as H
R=H.R
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=R.CHROME, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        s = await R.S(b, R.PHONE).open()
        await s.rect_typed((0,0,0), '6;4'); F = R.faces(await s.model())[0]; c = F.c; lo0 = F.lo
        await s.tool('offset'); a = await s.proj(c.tolist()); await s.d.pen_tap(a[0], a[1])
        bb = await s.proj([lo0[0]+0.5, 0, c[2]]); await s.d.pen_hover(bb[0], bb[1]); await s.vcb('0,2')
        await s.push_typed((lo0[0]+0.1, 0, c[2]), '2,7'); await s.view('iso'); m = await s.model(); lo, hi = R.bbox(m)
        cam = await s.ev('__ex.camState()'); zf = hi[2] if cam['pos'][2] > c[2] else lo[2]
        print('zf', zf, 'lo', lo, 'hi', hi)
        await s.tool('tape'); await s.pen_tap_world((lo[0]+2.3, 0, zf)); await H.hover_world(s, (lo[0]+2.3, 0.5, zf)); await s.vcb('0,9')
        print('g1', (await s.model())['g'])
        await s.tool('tape'); await s.pen_tap_world((lo[0], 2.1, zf)); print('state', await s.ev('JSON.stringify(__casa.state)'))
        await H.hover_world(s, (lo[0]+0.8, 2.1, zf)); print('hover inf', await s.ev('JSON.stringify(__casa.state.cur)')); await s.vcb('1')
        print('g2', (await s.model())['g'])
        await s.tool('rect'); x,y = await s.pen_tap_world((lo[0]+1, 0.9, zf), dx=2, dy=2); print('rect state', await s.ev('JSON.stringify(__casa.state)'))
        print(await s.ev(f'JSON.stringify(__casa.infer({x},{y},{{}}))'))
        await s.vcb('1,2;1,1'); m1=await s.model()
        W = R.find_faces(m1, lambda G: G.axis()==2 and abs(G.c[2]-zf)<1e-6 and R.dims_close(G,[1.2,1.1])); G=W[0]; print('win', G.lo, G.hi)
        c = G.c; a = await s.proj(c.tolist()); bb = await s.proj((c + np.array([0,0,-0.2])).tolist()); dv = R.nrm(np.array([bb[0]-a[0], bb[1]-a[1]]))
        await s.tool('push'); await s.d.pen_drag([(a[0]+dv[0]*3*t, a[1]+dv[1]*3*t) for t in range(11)]); await s.vcb('0,2')
        m2=await s.model(); c2=H.edge_count(m2); V=np.array(m2['v'])
        for k,v in c2.items():
            if v!=2: print('bad', v, V[k[0]].round(3).tolist(), V[k[1]].round(3).tolist())
        print(R.check_model(m2)['overlap'], R.seg_hits_faces(m2,[c[0],c[1],0.3],[c[0],c[1],-0.5]))
        await s.shot('t14_dbg.png')
asyncio.run(main())
