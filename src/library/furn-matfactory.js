/* Skretch Down — fábrica de materiais e malhas da mobília v2 (three r128).
   Um só módulo para trocar quando a v0.4.1 «Luz» passar a cena principal a PBR:
   - material(spec, mode): spec {mat, tint, fin} → material three com cache.
       mode 'studio' (editor): MeshStandardMaterial (PBR, sRGB, para o ambiente PMREM do palco).
       mode 'main' (cena da casa, luz atual hemisférica + sol, sem sRGB): Lambert (mate) ou Phong (acetinado/brilho/metal).
   - texture(id, mode): CanvasTexture partilhada por material (as UV já vêm em unidades do padrão, repeat = 1).
     As texturas procedimentais (FurnMat.textures) geram-se fora do fotograma: o material nasce com a cor plana
     e ganha a textura quando ela fica pronta (onReady → redesenhar).
   - faceGeometry(geo, f0, f1, grain, tile, cross): triângulos com normais suavizadas (< 38°) e UV planar em metros,
     com o veio ao longo do eixo da peça (ou transversal).
   - forDef(def, mode): uma BufferGeometry com um grupo por material + lista de materiais (desenhar 1 objeto por móvel).
   - edges(g): só as arestas vincadas (> 40°), para as almofadas boleadas não ficarem riscadas.
   window.FurnMatFactory. */
(function (root) {
  'use strict';
  const T = root.THREE;
  const FM = () => root.FurnMat;
  const matCache = new Map(), texCache = new Map(), pend = new Map();
  const api = {onReady: null, studio: null,
    clone(m) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; }}; // o clone do Three perde o remendo do shader

  /* ---------- acabamento ---------- */
  const FINS = ['mate', 'acet', 'brilho'];
  function libOf(spec) { const L = FM() && FM().LIB; return (L && L[spec && spec.mat]) || (L && L.lacado) || {kind: 'lacado', color: '#eeeeee', rough: 0.5, tile: 1}; }
  function finishOf(spec) {
    if (spec && FINS.includes(spec.fin)) return spec.fin;
    const r = libOf(spec).rough; return r < 0.25 ? 'brilho' : r <= 0.56 ? 'acet' : 'mate';
  }
  function roughness(spec) {
    const m = libOf(spec), r = m.rough;
    if (!spec || !spec.fin) return r;
    if (m.kind === 'tecido' || m.kind === 'luz') return r;
    return spec.fin === 'mate' ? Math.max(r, 0.72) : spec.fin === 'brilho' ? Math.min(r, 0.1) : Math.min(0.5, Math.max(r, 0.32));
  }
  const hasGrain = m => m.kind === 'madeira' || m.tex === 'marble' || m.tex === 'brushed';

  /* ---------- texturas (assíncronas, partilhadas) ---------- */
  function idle(fn) { (root.requestIdleCallback || (f => setTimeout(f, 16)))(fn, {timeout: 400}); }
  // devolve a textura se já existir; senão agenda a geração e chama cb(tex) quando estiver pronta
  function texture(id, mode, kind, cb) {
    const k = id + '|' + mode + '|' + (kind || 'map');
    if (texCache.has(k)) return texCache.get(k);
    const m = FM() && FM().LIB[id]; if (!m || !m.tex) { texCache.set(k, null); return null; }
    const make = () => {
      const t = FM().textures(id), cv = kind === 'bump' ? t.bump : t.map; if (!cv) return null;
      const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.anisotropy = 4;
      if (mode === 'studio' && kind !== 'bump') tx.colorSpace = T.SRGBColorSpace;
      texCache.set(k, tx); return tx;
    };
    if (FM().ready && FM().ready(id)) return make();
    if (!cb) return make();  // pedido síncrono (miniaturas): gera já
    if (!pend.has(k)) { pend.set(k, []); idle(() => { const tx = make(); const l = pend.get(k) || []; pend.delete(k); l.forEach(f => f(tx)); if (api.onReady) api.onReady(); }); }
    pend.get(k).push(cb);
    return null;
  }
  /* ---------- materiais ---------- */
  function key(spec, mode) { return mode + '|' + (spec.mat || '') + '|' + (spec.tint || '') + '|' + finishOf(spec); }
  function material(spec, mode, opts) {
    spec = spec || {mat: 'lacado'}; mode = mode || 'main';
    // v0.6: o editor de móveis usa os materiais do src/render (api.studio, criado para o renderizador dele)
    if (mode === 'studio' && api.studio) return api.studio.material(root.SkretchPBR.furn(spec), !!(opts && opts.sync));
    const k = key(spec, mode) + (opts && opts.sync ? '|s' : '');
    if (matCache.has(k)) return matCache.get(k);
    const m = libOf(spec), fin = finishOf(spec), rough = roughness(spec);
    const tintable = !!m.tint, col = tintable ? (spec.tint || m.color) : m.color;
    let mat;
    const C = c => (mode === 'studio' ? new T.Color(c).convertSRGBToLinear() : new T.Color(c));
    if (mode === 'studio') {
      const P = {color: C(col), roughness: rough, metalness: m.metal || 0, envMapIntensity: m.kind === 'tecido' ? 0.55 : 1};
      mat = m.kind === 'vidro' && m.opacity ? new T.MeshPhysicalMaterial(Object.assign(P, {transparent: true, opacity: m.opacity})) : new T.MeshStandardMaterial(P);
      if (m.emissive) { mat.emissive = new T.Color(m.emissive); mat.emissiveIntensity = 2.2; }
    } else {
      const base = {color: C(col), side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1};
      if (m.kind === 'luz') mat = new T.MeshBasicMaterial(Object.assign(base, {color: C(m.emissive || m.color)}));
      else if (m.kind === 'metal' || m.kind === 'vidro' || fin !== 'mate') {
        const metal = m.kind === 'metal';
        mat = new T.MeshPhongMaterial(Object.assign(base, {
          shininess: fin === 'brilho' || m.kind === 'vidro' ? 90 : metal ? 45 : 18,
          specular: new T.Color(metal ? m.color : '#ffffff').multiplyScalar(metal ? 0.55 : fin === 'brilho' ? 0.32 : 0.1)
        }));
        if (metal) mat.color.multiplyScalar(0.82);
        if (m.kind === 'vidro' && m.opacity) { mat.transparent = true; mat.opacity = Math.min(0.85, m.opacity + 0.25); }
      } else mat = new T.MeshLambertMaterial(base);
    }
    mat.userData.spec = {mat: spec.mat, tint: spec.tint, fin};
    // textura: com textura, a cor vira multiplicador (branco nas madeiras, tingimento nos tecidos/lacados)
    if (m.tex && mode !== 'flat') {
      const apply = tx => {
        if (!tx) return;
        mat.map = tx; mat.color = C(tintable ? (spec.tint || m.color) : '#ffffff');
        if (mode !== 'studio' && m.kind === 'metal') mat.color.multiplyScalar(0.82);
        if (mode === 'studio' && (m.kind === 'tecido' || m.kind === 'madeira')) {
          const b = texture(spec.mat, mode, 'bump'); if (b) { mat.bumpMap = b; mat.bumpScale = m.kind === 'tecido' ? 0.0012 : 0.0004; }
        }
        mat.needsUpdate = true;
      };
      const tx = texture(spec.mat, mode, 'map', opts && opts.sync ? null : apply);
      if (tx) apply(tx);
    }
    matCache.set(k, mat);
    return mat;
  }

  /* ---------- geometria: normais suavizadas por peça + UV em metros ---------- */
  function newell(V, L) { let x = 0, y = 0, z = 0; for (let i = 0; i < L.length; i++) { const a = V[L[i]], b = V[L[(i + 1) % L.length]]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l, l]; }
  const pkey = q => Math.round(q[0] * 2e4) + ',' + Math.round(q[1] * 2e4) + ',' + Math.round(q[2] * 2e4);
  const COS = Math.cos(38 * Math.PI / 180);
  function tris(V, f, n) {
    const L = f.o;
    if (L.length <= 4 && !(f.h && f.h.length)) { const r = []; for (let i = 1; i + 1 < L.length; i++) r.push([L[0], L[i], L[i + 1]]); return r; }
    const an = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])], dom = an[0] > an[1] && an[0] > an[2] ? 0 : an[1] > an[2] ? 1 : 2, ax = [0, 1, 2].filter(a => a !== dom);
    const p2 = i => new T.Vector2(V[i][ax[0]], V[i][ax[1]]), all = L.concat(...(f.h || []));
    let t; try { t = T.ShapeUtils.triangulateShape(L.map(p2), (f.h || []).map(H => H.map(p2))); } catch (e) { t = []; }
    return t.map(x => {
      let tri = x.map(k => all[k]);
      const a = V[tri[0]], b = V[tri[1]], c = V[tri[2]], cr = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
      if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) tri = [tri[0], tri[2], tri[1]];
      return tri;
    });
  }
  /* escreve em out {pos, nor, uv} as faces f0..f1 de geo (uma peça) */
  function pushFaces(out, geo, f0, f1, grain, tile, cross, uvb) {   // uvb (v060-casa): eixos do padrão [ux,uy,uz, vx,vy,vz] (telhas a descer a água)
    const V = geo.v, F = geo.f, fn = [], inc = new Map();
    for (let k = f0; k < f1; k++) { fn.push(newell(V, F[k].o)); F[k].o.concat(...(F[k].h || [])).forEach(i => { const kk = pkey(V[i]); let l = inc.get(kk); if (!l) inc.set(kk, l = []); l.push(k - f0); }); }   // v042: os furos (bancada com cuba/placa) também contam
    const gAx = 'xyz'.indexOf(grain || 'x');
    for (let k = f0; k < f1; k++) {
      const f = F[k], n = fn[k - f0], an = [Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])];
      const dom = an[0] > an[1] && an[0] > an[2] ? 0 : an[1] > an[2] ? 1 : 2, axes = [0, 1, 2].filter(a => a !== dom);
      let ua = axes.includes(gAx) ? gAx : axes[0], va = axes.find(a => a !== ua);
      if (cross) { const t = ua; ua = va; va = t; }
      const vn = new Map();
      const normalAt = i => {
        if (vn.has(i)) return vn.get(i);
        const q = V[i], acc = [0, 0, 0];
        for (const j of inc.get(pkey(q)) || []) { const m = fn[j]; if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > COS) { acc[0] += m[0] * m[3]; acc[1] += m[1] * m[3]; acc[2] += m[2] * m[3]; } }
        const l = Math.hypot(acc[0], acc[1], acc[2]); const r = l > 1e-9 ? [acc[0] / l, acc[1] / l, acc[2] / l] : [n[0], n[1], n[2]]; vn.set(i, r); return r;
      };
      for (const tri of tris(V, f, n)) for (const i of tri) {
        const q = V[i], nn = normalAt(i);
        out.pos.push(q[0], q[1], q[2]); out.nor.push(nn[0], nn[1], nn[2]); if (uvb) out.uv.push((q[0] * uvb[0] + q[1] * uvb[1] + q[2] * uvb[2]) / tile, (q[0] * uvb[3] + q[1] * uvb[4] + q[2] * uvb[5]) / tile); else out.uv.push(q[ua] / tile, q[va] / tile);
      }
    }
  }
  function bufferGeo(o) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(o.uv, 2));
    return g;
  }
  function faceGeometry(geo, f0, f1, grain, tile, cross) { const o = {pos: [], nor: [], uv: []}; pushFaces(o, geo, f0, f1, grain, tile || 1, cross); return bufferGeo(o); }

  /* ranhura efetiva de cada peça de uma definição v2 (mat/tint/fin/grain) */
  function partSpecs(def) {
    const slots = def.slots || {}, parts = Array.isArray(def.parts) && def.parts.length ? def.parts : null;
    if (parts) return parts.map(p => {
      const f = def.geo.f[p[1]] || {}, s = slots[p[4]] || {mat: f.mat || 'lacado', tint: f.c};
      return {f0: p[1], f1: p[2], spec: s, grain: p[5] || 'x', cross: s.grain === 'cross', uv: p[6] || null};
    });
    // sem mapa de peças (p.ex. geometria vinda de outro sítio): uma «peça» por face, material da própria face
    return def.geo.f.map((f, k) => ({f0: k, f1: k + 1, spec: {mat: f.mat || 'lacado', tint: f.c}, grain: 'x', cross: false}));
  }
  /* uma geometria com um grupo por material, para a cena principal (1 objeto por móvel, poucos draw calls) */
  function forDef(def, mode) {
    mode = mode || 'main';
    const byKey = new Map();
    for (const p of partSpecs(def)) {
      const k = key(p.spec, mode); let b = byKey.get(k);
      if (!b) byKey.set(k, b = {spec: p.spec, pos: [], nor: [], uv: []});
      pushFaces(b, def.geo, p.f0, p.f1, p.grain, libOf(p.spec).tile || 1, p.cross && hasGrain(libOf(p.spec)), p.uv);
    }
    const all = {pos: [], nor: [], uv: []}, mats = [], g0 = [];
    byKey.forEach(b => { const start = all.pos.length / 3; all.pos.push(...b.pos); all.nor.push(...b.nor); all.uv.push(...b.uv); g0.push([start, b.pos.length / 3, mats.length]); mats.push(material(b.spec, mode)); });
    const g = bufferGeo(all); g0.forEach(([s, c, mi]) => g.addGroup(s, c, mi));
    return {g, mats};
  }
  function edges(g, deg) { return new T.EdgesGeometry(g, deg || 40); }

  /* liberta tudo (p.ex. ao fechar um projeto grande); as texturas voltam a gerar-se quando forem precisas */
  function dispose() { matCache.forEach(m => m.dispose()); matCache.clear(); texCache.forEach(t => t && t.dispose()); texCache.clear(); }
  function stats() { return {materials: matCache.size, textures: texCache.size}; }

  Object.assign(api, {material, texture, finishOf, roughness, hasGrain, faceGeometry, pushFaces, forDef, partSpecs, edges, dispose, stats, FINS});
  root.FurnMatFactory = api;
})(typeof window !== 'undefined' ? window : this);
