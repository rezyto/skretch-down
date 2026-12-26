import asyncio, sys, json, numpy as np
sys.path.insert(0,'/home/claude/holdout')
ARGS=sys.argv[1:]
import holdout as H
R=H.R
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=R.CHROME, args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for name in ARGS:
            s = await R.S(b, R.PHONE).open()
            await getattr(H, name)(s)
            m = await s.model()
            json.dump(m, open(f'/home/claude/holdout/{name}.json','w'))
            c = H.edge_count(m); bad=[k for k,v in c.items() if v!=2]
            V=np.array(m['v'])
            print(name, 'faces', len(m['f']), 'bad edges:')
            for k in bad: print('  ', c[k], V[k[0]].round(3).tolist(), V[k[1]].round(3).tolist())
            print(R.check_model(m)['overlap'])
            await s.close()
asyncio.run(main())
