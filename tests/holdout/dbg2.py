import asyncio, sys, json, numpy as np
ARGS=sys.argv[1:]
sys.path.insert(0,'/home/claude/holdout')
import holdout as H
R=H.R
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=R.CHROME, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        s = await R.S(b, R.PHONE).open()
        await H.t13_random(s)
        for o in H.OPLOG: print(o)
        m = await s.model(); V=np.array(m['v'])
        for i,f in enumerate(m['f']): print(i,[V[j].round(3).tolist() for j in f['o']], 'h',[[V[j].round(3).tolist() for j in L] for L in f.get('h') or []])
        await s.shot('t13_dbg.png')
asyncio.run(main())
