#!/usr/bin/env python3
"""Miniaturas da biblioteca (v0.4.0).

Desenha cada objeto da biblioteca com os geradores reais (src/library/library.js), em vista 3/4
ortográfica, luz de estúdio suave e sombra de contacto, num fundo transparente (o cartão dá a cor,
por isso servem no tema claro e no escuro). Grava src/library/thumbs/<id>.webp e uma folha de
contacto em /tmp/thumbs-contact.png para ver o resultado.

Uso:  python3 scripts/build-thumbs.py [--size 288] [--q 62] [--aq 40] [--only id1,id2] [--contact caminho.png]
Precisa de Playwright (python) e do Chrome em /usr/bin/google-chrome (WebGL por SwiftShader).
"""
import argparse, asyncio, base64, io, json, os, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(SRC, 'library', 'thumbs')
CHROME = '/usr/bin/google-chrome'

JS = r"""
async ({size, only, ext}) => {
  const T = THREE, K = window.Kernel, L = window.Library;
  const S = size * 2;  // superamostragem 2× e redução no fim (arestas limpas)
  const cvs = document.createElement('canvas'); cvs.width = cvs.height = S;
  const r = new T.WebGLRenderer({canvas: cvs, antialias: true, alpha: true, preserveDrawingBuffer: true});
  r.setPixelRatio(1); r.setSize(S, S, false);
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
  r.physicallyCorrectLights = false;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function tris(geo){
    const pos=[],nor=[],col=[],c=new T.Color();
    (geo.f||[]).forEach(f=>{
      const n=K.newell(geo,f.o), {u,v}=K.basis(n);
      const p2=i=>new T.Vector2(dot(geo.v[i],u),dot(geo.v[i],v));
      let tr; try{tr=T.ShapeUtils.triangulateShape(f.o.map(p2),(f.h||[]).map(H=>H.map(p2)));}catch(e){return;}
      const all=[...f.o,...(f.h||[]).flat()];
      const mat=f.mat?(L.materials||[]).find(m=>m.id===f.mat):null;
      c.set(f.c||(mat&&mat.color)||'#d9d4c8'); c.convertSRGBToLinear();
      tr.forEach(t=>{let q=t.map(k=>all[k]);const a=geo.v[q[0]],b=geo.v[q[1]],cc=geo.v[q[2]];
        if(dot(cross(sub(b,a),sub(cc,a)),n)<0)q=[q[0],q[2],q[1]];
        q.forEach(i=>{pos.push(...geo.v[i]);nor.push(...n);col.push(c.r,c.g,c.b);});});
    });
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));return g;
  }
  function edges(geo){
    const seg=[],n=new Map(),fn=(geo.f||[]).map(f=>K.newell(geo,f.o));
    (geo.f||[]).forEach((f,fi)=>[f.o,...(f.h||[])].forEach(Lp=>Lp.forEach((a,i)=>{const b=Lp[(i+1)%Lp.length],k=a<b?a+'_'+b:b+'_'+a;(n.get(k)||n.set(k,[]).get(k)).push(fi);})));
    n.forEach((fs,k)=>{ if(fs.length===2&&Math.abs(dot(fn[fs[0]],fn[fs[1]]))>0.97)return; const [a,b]=k.split('_').map(Number); seg.push(...geo.v[a],...geo.v[b]); });
    const g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(seg,3)); return g;
  }
  const out = {};
  for (const it of L.items) {
    if (only && !only.includes(it.id)) continue; if (ext != null && ext !== !!it.grp) continue;
    r.toneMappingExposure = it.grp ? .74 : 1;
    const params = {}; (it.params||[]).forEach(p => params[p.key] = p.default);
    // candeeiros de teto: só um bocadinho de cabo (o teto não aparece)
    (it.params||[]).forEach(p => { if (p.key==='ceil') params.ceil = Math.max(p.min ?? 0, (params.drop||0) + (params.height||0.2) + 0.25); });
    let b; try { b = it.build(params); } catch(e) { out[it.id] = {err: String(e)}; continue; }
    const sc = new T.Scene();
    sc.add(new T.HemisphereLight(0xffffff, 0x8d8a86, 0.95));
    const key = new T.DirectionalLight(0xffffff, 1.25);
    key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.bias = -0.0006;
    sc.add(key); sc.add(key.target);
    const fill = new T.DirectionalLight(0xe9f0ff, 0.35); fill.position.set(5, 2.5, 1); sc.add(fill);
    const rim = new T.DirectionalLight(0xffffff, 0.25); rim.position.set(-2, 3, -5); sc.add(rim);
    // v060: plantas com as folhas todas e peças de rua com os materiais v2 (o resto continua com a cor plana)
    let g, mat = null, eg0 = null;
    if (b.veg) { const g0 = ExtMats.vegGeo(b.veg.id, b.veg.params); g = g0.clone(); const cc = g.attributes.color, k = new T.Color(); for (let i = 0; i < cc.count; i++) { k.setRGB(cc.getX(i), cc.getY(i), cc.getZ(i)).convertSRGBToLinear(); cc.setXYZ(i, k.r, k.g, k.b); } mat = ExtMats.veg().clone(); mat.onBeforeCompile = ExtMats.veg().onBeforeCompile; eg0 = new T.BufferGeometry(); eg0.setAttribute('position', new T.Float32BufferAttribute([], 3)); }
    else if (b.v2) { const q = FurnMatFactory.forDef(b.v2, 'studio'); g = q.g; mat = q.mats.map(m => { const s = m.userData.spec; return FurnMatFactory.material(s, 'studio', {sync: true}); }); mat.forEach(m => { m.side = T.DoubleSide; }); eg0 = FurnMatFactory.edges(g); }
    else g = tris(b.geo);
    g.computeBoundingBox(); const bb = g.boundingBox.clone();
    const mesh = new T.Mesh(g, mat || new T.MeshStandardMaterial({vertexColors: true, roughness: .72, metalness: 0, side: T.DoubleSide, flatShading: true}));
    mesh.castShadow = true; mesh.receiveShadow = true;
    const eg = eg0 || edges(b.geo);
    const lines = new T.LineSegments(eg, new T.LineBasicMaterial({color: 0x23262b, transparent: true, opacity: .22}));
    const grp = new T.Group(); grp.add(mesh, lines);
    const cx=(bb.min.x+bb.max.x)/2, cz=(bb.min.z+bb.max.z)/2, y0=bb.min.y;
    grp.position.set(-cx, -y0, -cz); sc.add(grp); grp.updateMatrixWorld(true);
    const s = bb.getSize(new T.Vector3());
    const ground = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({opacity: .2}));
    ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; sc.add(ground);
    const R = Math.max(s.x, s.y, s.z);
    // luz principal: alta, à esquerda e à frente — a sombra cai para trás e um pouco para a direita
    key.position.set(-0.55*R - 1, 3*R + 3, 0.9*R + 1.2); key.target.position.set(0, 0, 0);
    const sc2 = Math.max(s.x, s.z, s.y) * 1.6 + 0.3;
    Object.assign(key.shadow.camera, {left: -sc2, right: sc2, top: sc2, bottom: -sc2, near: 0.1, far: 12*R + 20}); key.shadow.camera.updateProjectionMatrix();
    // câmara ortográfica 3/4, enquadramento pela caixa projetada (todos com a mesma margem)
    const dir = new T.Vector3(0.78, 0.62, 1.15).normalize();
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 100);
    cam.position.copy(dir.clone().multiplyScalar(30)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
    const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    let x0=1e9,x1=-1e9,y0s=1e9,y1=-1e9;
    const P = g.attributes.position, v = new T.Vector3();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(grp.matrixWorld); const a=v.dot(right), c=v.dot(up); x0=Math.min(x0,a);x1=Math.max(x1,a);y0s=Math.min(y0s,c);y1=Math.max(y1,c); }
    const w = x1-x0, h = y1-y0s, half = Math.max(w, h) / 2 / 0.80;   // 80 % do quadro
    const mx=(x0+x1)/2, my=(y0s+y1)/2 + half*0.02;
    Object.assign(cam, {left: mx-half, right: mx+half, top: my+half, bottom: my-half}); cam.updateProjectionMatrix();
    r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam);
    out[it.id] = {png: cvs.toDataURL('image/png'), w: s.x, d: s.z, h: s.y, veg: !!b.veg};
    g.dispose(); eg.dispose(); if (!mat) mesh.material.dispose();
  }
  return out;
}
"""

HTML = """<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff">
<script src="file://{src}/vendor/three.min.js"></script>
<script src="file://{src}/kernel/kernel.js"></script>
<script src="file://{src}/library/library.js"></script>""" + ''.join('<script src="file://{src}/library/%s.js"></script>' % x for x in (
    'exterior-veg', 'exterior-mats', 'exterior', 'furn2', 'furn2-shapes', 'furn-materials', 'furn2-defs/sofa', 'furn2-defs/interior', 'furn2-defs/exterior', 'furn2-migrate', 'furn2-catalog', 'furn-matfactory'))


async def render(size, only, ext=None):
    from playwright.async_api import async_playwright
    with tempfile.TemporaryDirectory() as td:
        page_path = os.path.join(td, 'thumbs.html')
        open(page_path, 'w').write(HTML.format(src=SRC))
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'])
            pg = await b.new_page(viewport={'width': 400, 'height': 400})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto('file://' + page_path)
            await pg.wait_for_function('window.Library && window.Kernel && window.THREE')
            res = await pg.evaluate(JS, {'size': size, 'only': only, 'ext': ext})
            await b.close()
            if errs: print('erros:', errs)
            return res


GARDEN = r"""
async (style) => {
  const A = SkretchApp, K = A.K, L = Library, m = K.create(); A.openModel(m); const M = A.model;
  K.sw.addPath(M, [[-5, 4], [5, 4], [5, -4], [-5, -4]], {t: .25, h: 2.9, al: 'center'}, true);
  const op = (gen, p, n) => { const id = L.defFor(K, M, gen, {}), d = M.defs[id], a = Math.atan2(n[0], n[1]), z = 0.0005 - d.box[0][2]; const i = K.place(M, id, [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, p[0] + n[0] * z, 0, p[1] + n[1] * z, 1]); K.openingForInst(M, i); };
  op('porta-entrada', [1.5, 4.125], [0, 1]); op('janela-batente-2', [-2.5, 4.125], [0, 1]); op('porta-janela', [5.125, -1], [1, 0]);
  K.addLines(M, [[-5.4, 2.92, 4.4], [5.4, 2.92, 4.4], [5.4, 2.92, -4.4], [-5.4, 2.92, -4.4]], true, {hint: [0, 1, 0], color: '#e9e6df'}); const f = M.f.length - 1; K.pushPull(M, f, 0.26);
  ExtGarden.plan(M, style, {seed: 3}); A.rebuild(); await new Promise(r => setTimeout(r, 1600)); A.rebuild(); A.setView('iso');
  const B = K.site.bounds(M), c = A.shot(720, 507, {iso: true, pad: .7}); return c.toDataURL('image/png');
}
"""


async def gardens(q):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width': 720, 'height': 507}); total = 0
        pg.on('pageerror', lambda e: print('erro:', e))
        await pg.goto('file://' + os.path.join(SRC, 'index.html')); await pg.wait_for_function('window.ExtGarden && window.SkretchSite')
        for s in ('mediterraneo', 'moderno', 'familia', 'simples'):
            im = Image.open(io.BytesIO(base64.b64decode((await pg.evaluate(GARDEN, s)).split(',')[1]))).convert('RGB').resize((360, 253), Image.LANCZOS)
            path = os.path.join(OUT, 'jardim-' + s + '.webp'); im.save(path, 'WEBP', quality=min(q, 50), method=6); total += os.path.getsize(path)
        await b.close(); print(f'jardins: {total/1024:.0f} KB')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--size', type=int, default=288)
    ap.add_argument('--q', type=int, default=62)
    ap.add_argument('--aq', type=int, default=40, help='qualidade do canal alfa')
    ap.add_argument('--only', default='')
    ap.add_argument('--contact', default='/tmp/thumbs-contact.png')
    ap.add_argument('--ext', action='store_true', help='só rua e jardim (exterior.js): mais pequenas, para caberem no pacote')
    ap.add_argument('--gardens', action='store_true', help='as 4 imagens do «Jardim pronto» (abre a app e desenha cada estilo)')
    a = ap.parse_args()
    if a.gardens: return asyncio.run(gardens(a.q))
    only = [x for x in a.only.split(',') if x] or None
    res = asyncio.run(render(a.size, only, True if a.ext else None))
    os.makedirs(OUT, exist_ok=True)
    total, tiles = 0, []
    for k, v in res.items():
        if 'err' in v: print('FALHOU', k, v['err']); continue
        im = Image.open(io.BytesIO(base64.b64decode(v['png'].split(',')[1]))).convert('RGBA')
        q = a.q
        if a.ext and v.get('veg'): a_size, q = int(a.size * 0.8), a.q - 6   # as folhas comprimem mal e veem-se pequenas
        else: a_size = a.size
        im = im.resize((a_size, a_size), Image.LANCZOS)
        path = os.path.join(OUT, k + '.webp')
        im.save(path, 'WEBP', quality=q, method=6, alpha_quality=a.aq)
        total += os.path.getsize(path); tiles.append((k, im))
    print(f'{len(tiles)} miniaturas, {total/1024:.0f} KB no total ({total/1024/max(1,len(tiles)):.1f} KB cada)')
    # folha de contacto: metade em fundo claro, metade em fundo escuro (como nos cartões)
    if tiles and a.contact:
        from PIL import ImageDraw
        C, cell = 8, 168
        rows = (len(tiles) + C - 1) // C
        sheet = Image.new('RGB', (C * cell * 2 + 24, rows * (cell + 18)), (255, 255, 255))
        d = ImageDraw.Draw(sheet)
        for half, bg in enumerate([(240, 241, 244), (31, 33, 37)]):
            ox = half * (C * cell + 24)
            for i, (k, im) in enumerate(tiles):
                x, y = ox + (i % C) * cell, (i // C) * (cell + 18)
                d.rounded_rectangle([x + 4, y + 4, x + cell - 4, y + cell - 4], 14, fill=bg)
                t = im.resize((cell - 16, cell - 16), Image.LANCZOS); sheet.paste(t, (x + 8, y + 8), t)
                d.text((x + 6, y + cell - 2), k[:24], fill=(90, 90, 90))
        sheet.save(a.contact); print('folha de contacto:', a.contact)


if __name__ == '__main__':
    main()
