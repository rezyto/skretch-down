import asyncio, sys, json, random, numpy as np
sys.path.insert(0,'/home/claude/holdout')
import holdout as H
R=H.R
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=R.CHROME, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        s = await R.S(b, R.PHONE).open()
        await s.tool('paint')
        print(await s.ev("""(()=>{const a=document.getElementById('palette').getBoundingClientRect(), b=document.getElementById('value').getBoundingClientRect(); return [a.left,a.top,a.right,a.bottom,b.left,b.top,b.right,b.bottom]})()"""))
        await s.close()
        for seed in (1,2,3):
            s = await R.S(b, R.PHONE).open()
            random.seed(seed); H.random.Random = lambda x, _s=seed: random.Random(_s)
            H.RES.clear(); H.OPLOG.clear()
            await H.t13_random(s); print(seed, H.RES[-1])
            await s.close()
asyncio.run(main())
