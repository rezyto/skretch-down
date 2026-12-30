/* Skretch Down — v0.6 «Luz»: materiais físicos (PBR) e a geometria com UV em metros.
   const P = SkretchPBR.create({textures, uniforms, onReady});
   P.material(spec) → MeshStandardMaterial em cache. spec = {g, p, tile, rough, metal, nrm, size, color, glass, water, glow, vc, macro}
     a cor nasce plana e ganha textura quando ela fica pronta (gera-se 1 por fotograma).
   P.catalog(id, hex) · P.furn({mat, tint, fin}) · P.guess(hex, ctx) → specs a partir do catálogo, da Mobília v2 e das cores da Biblioteca v1
   P.modelGeometry(model, triangulate, K) → {geo, mats, tris} · P.defGeometry(def, id) → {geo, glass, mats, gmats}
   O shader do Three leva o volume de luz (lightvol.js) no lugar da luz ambiente. window.SkretchPBR */
(function (root) {
  'use strict';
  const T = root.THREE, SM = root.SkretchMaterials;
  const lin = hex => new T.Color(hex || '#ffffff').convertSRGBToLinear();
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const GLOWS = {}; // intensidade comum por tipo de luz própria: abajur, lampada, ecra, led
  for (const k of ['abajur', 'lampada', 'ecra', 'led']) GLOWS[k] = {value: 0};

  const VPARS = '#include <common>\nvarying vec3 vSdW; varying vec3 vSdN;';
  const VMAIN = `#include <project_vertex>
{ vec4 sdp = vec4(transformed, 1.); vec3 sdn = objectNormal;
#ifdef USE_INSTANCING
 sdp = instanceMatrix*sdp; sdn = mat3(instanceMatrix)*sdn;
#endif
 vSdW = (modelMatrix*sdp).xyz; vSdN = mat3(modelMatrix)*sdn; }`;
  const FPARS = `#include <common>
varying vec3 vSdW; varying vec3 vSdN; uniform highp sampler3D sdA, sdB; uniform vec3 sdMin, sdInv, sdAmb; uniform float sdCell, sdOn, sdEnvL, sdGlow;
vec3 sdMean; float sdOpen;
vec3 sdIrr(vec3 n){ if (sdOn < .5) { sdMean = sdAmb; sdOpen = 1.; return sdAmb*PI*(.78+.22*n.y); }
  vec3 g = normalize(vSdN); if (!gl_FrontFacing) g = -g; vec3 p = (vSdW+g*sdCell*.8-sdMin)*sdInv; vec4 a = texture(sdA, p), b = texture(sdB, p); float w = max(a.a, 1e-5); sdMean = a.rgb/w; float l = max(dot(a.rgb, vec3(.2126,.7152,.0722)), 1e-7); vec3 dir = b.xyz/l;
  float k = PI+2.0944*dot(dir, n); k = max(k, .22*PI); sdOpen = clamp(dot(sdMean, vec3(.2126,.7152,.0722))/sdEnvL*1.4, 0., 1.); return sdMean*k; }`;
  const LIGHT = `#if defined( RE_IndirectDiffuse )
 vec3 sdE = sdIrr(inverseTransformDirection(geometryNormal, viewMatrix)); irradiance += sdE;
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 { float sdR = material.roughness; vec3 sdS = getIBLRadiance(geometryViewDir, geometryNormal, mix(max(sdR, .42), sdR, sdOpen)); radiance += sdS*mix(vec3(dot(sdMean, vec3(.33))), sdMean, .6)/sdEnvL; }
#endif`;
  const MACRO = `#include <map_fragment>
{ vec2 q = vSdW.xz; float m = sin(q.x*.31+1.7*sin(q.y*.23))*sin(q.y*.37+1.3*sin(q.x*.19)); vec3 t2 = texture2D(map, vMapUv*.23+.37).rgb; float d = length(vViewPosition); diffuseColor.rgb = mix(diffuseColor.rgb, t2*diffuse, smoothstep(5., 40., d)*.55+.12)*(1.+.13*m); }`;

  const ROUGH = 'float roughnessFactor = roughness;\n#ifdef USE_NORMALMAP_TANGENTSPACE\nroughnessFactor = clamp(texture2D(normalMap, vNormalMapUv).a*roughness, .03, 1.);\n#endif';
  function patch(mat, U, o) {
    if (o.plain) { // estúdio e editor: luz normal do Three, só a rugosidade vem no canal A do relevo
      mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', ROUGH); }; mat.customProgramCacheKey = () => 'sdp'; return;
    }
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, {sdGlow: o.glow ? GLOWS[o.glow] : {value: 0}});
      sh.vertexShader = sh.vertexShader.replace('#include <common>', VPARS).replace('#include <project_vertex>', VMAIN);
      let f = sh.fragmentShader.replace('#include <common>', FPARS).replace('#include <lights_fragment_maps>', LIGHT)
        .replace('#include <roughnessmap_fragment>', ROUGH);
      if (o.macro) f = f.replace('#include <map_fragment>', '#ifdef USE_MAP\n' + MACRO + '\n#endif');
      if (o.glow) f = f.replace('#include <emissivemap_fragment>', o.glow === 'ecra' ? 'totalEmissiveRadiance *= sdGlow*(.55+.45*sin(vSdW.y*5.+1.)*sin(dot(vSdW.xz,vec2(3.1,2.3))));' : 'totalEmissiveRadiance *= sdGlow;');
      if (o.glass) f = f.replace('#include <opaque_fragment>', 'float sdF = clamp(max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b), 0., 1.);\ngl_FragColor = vec4(totalDiffuse*diffuseColor.a+totalSpecular, diffuseColor.a);');
      if (o.leaf) f = f.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing/g, 'true')).replace('if (!gl_FrontFacing) g = -g; ', ''); // folhagem em cartões: a mesma luz dos dois lados
      if (o.srgbv) f = f.replace('#include <color_fragment>', '#ifdef USE_COLOR\ndiffuseColor.rgb *= pow(vColor.rgb, vec3(2.2));\n#endif');
      sh.fragmentShader = f;
    };
    const tag = 'sd2|' + (o.macro ? 'm' : '') + (o.glass ? 'g' : '') + (o.glow || '') + (o.srgbv ? 'v' : '') + (o.leaf ? 'l' : ''); mat.customProgramCacheKey = () => tag;
  }

  /* ---------- da ficha do material (catálogo, mobília, cores) para a ficha física ---------- */
  function catalog(id, hex) {
    const m = SM && SM.get(id); if (!m) return null;
    if (m.glass) return {glass: 1, color: '#dcebef', rough: 0.04, op: 0.14};
    const s = {g: m.g, p: m.p, tile: m.tile, rough: m.rough, metal: m.metal || 0, nrm: m.nrm == null ? 1 : m.nrm, color: '#ffffff', water: m.water, macro: /^(grass|soil|asphalt)$/.test(m.g || '')};
    if (m.tintable) s.color = hex || m.color; else if (!m.g) s.color = hex || m.color;
    return s;
  }
  const mul = (hex, k, d) => { const c = new T.Color(hex), h = {}; c.getHSL(h); c.setHSL(h.h, Math.min(1, h.s * (d || 1)), Math.max(0, Math.min(1, h.l * k))); return '#' + c.getHexString(); };
  const veneer = (hex, rough) => ({g: 'veneer', p: {a: mul(hex, 1.13), b: mul(hex, .62, 1.05), n: [1, 12]}, tile: [1.2, 1.2], rough: rough || .48, nrm: .8, color: '#ffffff', wood: 1});
  const cloth = (hex, kind) => kind === 'linho' ? {g: 'linen', p: {a: '#ffffff', b: '#9b9891', n: 80}, tile: [.14, .14], rough: .96, nrm: .8, color: hex} : kind === 'boucle' ? {g: 'boucle', p: {a: '#ffffff', b: '#a8a39b', n: 26}, tile: [.12, .12], rough: 1, nrm: .9, color: hex}
    : kind === 'veludo' ? {g: 'velvet', p: {a: '#ffffff', b: '#b9b9b9'}, tile: [.25, .25], rough: .82, nrm: .5, color: hex}
    : kind === 'pele' ? {g: 'leather', p: {a: '#ffffff', b: '#a59c96'}, tile: [.25, .25], rough: .46, nrm: .9, color: hex}
    : {g: 'linen', p: {a: '#ffffff', b: '#9b9891', n: 110}, tile: [.2, .2], rough: .96, nrm: .8, color: hex};
  const plain = (hex, rough, metal) => ({g: null, color: hex, rough: rough == null ? .5 : rough, metal: metal || 0});
  const brushed = (hex, rough) => ({g: 'brushed', p: {a: mul(hex, 1.05), b: mul(hex, .88)}, tile: [.4, .4], rough: rough || .34, metal: 1, nrm: .3, color: '#ffffff'});
  const furnCache = new Map(), OWN = new Set(['carvalho', 'nogueira', 'betao', 'inox', 'metal-preto', 'vidro']); // ids que a Mobília já tinha com o mesmo nome
  function furn(spec) {
    let id = spec.mat; if (root.ExtMats && root.ExtMats.matId && SM && !SM.has(id) && !OWN.has(id)) { if (id === 'madeira-ext') return veneer(spec.tint || '#a97e57', .72); const x = root.ExtMats.matId(id); if (x && x !== id) id = x; }
    if (SM && SM.has(id) && !OWN.has(id)) { const k = 'c|' + id + '|' + spec.tint; if (!furnCache.has(k)) furnCache.set(k, catalog(id, spec.tint)); return furnCache.get(k); }
    const LIB = root.FurnMat && root.FurnMat.LIB, m = LIB && (LIB[spec.mat] || LIB.lacado); if (!m) return plain(spec.tint || '#dddddd', .5);
    const k = spec.mat + '|' + spec.tint + '|' + spec.fin; if (furnCache.has(k)) return furnCache.get(k);
    const col = m.tint && spec.tint ? spec.tint : m.color, FF = root.FurnMatFactory, r = FF ? FF.roughness(spec) : m.rough; let s;
    if (m.kind === 'madeira') s = {g: 'veneer', p: {a: mul(m.color, 1.1), b: m.dark || mul(m.color, .6), n: [1, 12], knots: m.knots ? 1 : 0}, tile: [m.tile, m.tile], rough: r, nrm: .8, color: '#ffffff', wood: 1};
    else if (m.kind === 'tecido') s = cloth(col, spec.mat);
    else if (m.kind === 'metal') s = m.tex === 'brushed' ? Object.assign(brushed(m.color, r), {tile: [m.tile, m.tile]}) : plain(m.color, r, m.metal || .5);
    else if (m.kind === 'vidro') s = m.opacity ? {glass: 1, color: col, rough: .05, op: m.opacity * .6} : plain(m.color, Math.max(.07, r));
    else if (m.kind === 'luz') s = {g: null, color: '#fff3dd', rough: .6, glow: 'led', emissive: m.emissive || '#ffd9a0'};
    else if (m.tex === 'marble') s = {g: 'marble', p: {a: m.color, b: m.vein || '#8f8b85', n: 0}, tile: [m.tile, m.tile], rough: Math.max(.12, r), nrm: .2, color: '#ffffff'};
    else if (m.tex === 'quartz') s = {g: 'granite', p: {a: m.color, b: m.color < '#5' ? '#5c5e63' : '#c4c0b8', fine: 1}, tile: [m.tile, m.tile], rough: Math.max(.16, r), nrm: 0, color: '#ffffff'};
    else if (m.tex === 'concrete') s = {g: 'concrete', p: {a: '#ffffff', b: '#d8d4cc', fine: 1}, tile: [m.tile, m.tile], rough: r, nrm: .3, color: col};
    else s = plain(col, r);
    furnCache.set(k, s); return s;
  }
  // cores da Biblioteca v1 (caixas e cilindros sem material): o que cada uma quer dizer
  const V1 = {'#8e939a': 'c', '#5d6168': 'c', '#fbfaf6': 'c', '#a3a8ad': 'mb', '#c3c7cb': 'mb', '#c9a55a': 'mb', '#2a2c30': 'mp', '#15181c': 'scr', '#bcd9e8': 'gl', '#d4e3ec': 'mir', '#f7f7f4': 'cer', '#5f8f4e': 'lf', '#4a7a3d': 'lf', '#4b3a2c': 'soil', '#b5653d': 'terra', '#e6e2da': 'cnt'};
  function guess(hex, ctx) {
    hex = (hex || '#d9d4c8').toLowerCase(); const cat = (ctx && ctx.cat) || '', gen = (ctx && ctx.gen) || '', k = V1[hex], h = {}; new T.Color(hex).getHSL(h);
    const woody = h.h > .035 && h.h < .13 && h.s > .16 && h.l > .12 && h.l < .8, soft = cat === 'sofas' || /^cama|cortinado|puff/.test(gen) || (/cadeira/.test(gen) && k !== 'mp');
    if (cat === 'iluminacao') { if (k === 'mp' || k === 'mb') return k === 'mp' ? plain(hex, .42, .4) : brushed(hex, .3); if (hex === '#f1ead6' || (gen !== 'candeeiro-pendente' && h.l > .72)) return Object.assign(cloth(hex), {glow: 'abajur', emissive: '#ffc98a'}); return plain(hex, .5); }
    if (gen === 'tapete') return {g: 'carpet', p: {a: '#ffffff', b: '#a9a49b'}, tile: [.6, .6], rough: 1, nrm: 1, color: hex};
    if (gen === 'planta' && h.h > .17 && h.h < .45) return Object.assign(plain(mul(hex, 1.05), .5), {leaf: 1});
    if (soft && h.l > .85) return Object.assign(cloth(hex), {p: {a: '#ffffff', b: '#cfccc6', n: 150}, nrm: .5}); // lençóis e almofadas claras
    if (k === 'c') return cloth(hex); if (k === 'mb') return brushed(hex, hex === '#c9a55a' ? .28 : .34); if (k === 'mp') return plain(hex, .42, .35);
    if (k === 'scr') return /televisao|monitor|portatil/.test(gen) ? Object.assign(plain('#07080a', .12), {glow: 'ecra', emissive: '#5f86c4'}) : plain('#0b0c0e', .12);
    if (k === 'gl') return {glass: 1, color: '#dcebef', rough: .03, op: .12}; if (k === 'mir') return plain('#e9eef0', .05, 1); if (k === 'cer') return plain('#f6f5f1', .12);
    if (k === 'lf') return Object.assign(plain(mul(hex, 1.05), .5), {leaf: 1}); if (k === 'soil') return catalog('terra'); if (k === 'terra') return plain(hex, .85); if (k === 'cnt') return {g: 'granite', p: {a: hex, b: '#b9b3a8', fine: 1}, tile: [.8, .8], rough: .22, nrm: 0, color: '#ffffff'};
    if (woody && gen !== 'tapete') return veneer(hex, .46); if (soft) return cloth(hex);
    return plain(hex, h.l > .85 ? .38 : .5);
  }

  function create(o) {
    const TX = o.textures, U = o.uniforms, cache = new Map(), live = new Set();
    const key = s => [s.g || '', s.g ? JSON.stringify(s.p || {}) + s.tile : '', s.rough, s.metal || 0, s.nrm, s.color, s.glass ? 'g' + s.op : '', s.water ? 'w' : '', s.glow || '', s.macro ? 'm' : '', s.vc ? 'v' : '', s.leaf ? 'l' : ''].join('|');
    function material(s, sync) {
      const k = key(s); let m = cache.get(k); if (m) { if (sync && m.userData.want) m.userData.want(TX.get(m.userData.tex, null, true)); return m; }
      m = new T.MeshStandardMaterial({color: lin(s.color), roughness: s.g ? 1 : s.rough == null ? .5 : s.rough, metalness: s.metal || 0, side: T.DoubleSide, vertexColors: !!s.vc, envMapIntensity: 1});
      m.shadowSide = T.DoubleSide; m.dithering = false;
      if (s.glass) { m.transparent = true; m.opacity = s.op || .14; m.depthWrite = false; m.premultipliedAlpha = true; }
      if (s.water) { m.roughness = 1; }
      if (s.glow) m.emissive = lin(s.emissive || '#ffd9a0');
      if (o.plain && s.glow) m.emissiveIntensity = s.glow === 'led' ? 2.2 : 0; if (o.plain && s.glass) { m.premultipliedAlpha = false; m.opacity = Math.max(.25, m.opacity * 1.6); }
      patch(m, U, o.plain ? {plain: 1} : s); m.userData.sd = s; cache.set(k, m);
      if (s.g) {
        const e0 = SM && s.p, avg = e0 && s.p.a && s.p.b ? lin(s.p.a).lerp(lin(s.p.b), .4) : null, base = m.color.clone(); if (avg) m.color.multiply(avg); // enquanto a textura não chega, a cor média
        const t = {g: s.g, p: s.p, tile: s.tile, rough: s.rough, size: s.size}; m.userData.tex = t;
        const want = m.userData.want = e => { if (!e) return; m.color.copy(base); m.map = e.map; m.normalMap = e.nr; const n = s.nrm == null ? 1 : s.nrm; m.normalScale.set(n, n); m.needsUpdate = true; m.userData.want = null; if (o.onReady) o.onReady(); };
        const e = TX.get(t, x => { if (m.userData.want === want) want(x); }, sync); if (e) want(e);
      }
      live.add(m); return m;
    }
    // depois de perder o contexto da GPU: as texturas voltam a ser pedidas
    function reset() { cache.forEach(m => m.dispose()); cache.clear(); live.clear(); }
    const used = () => { const S = new Set(); cache.forEach(m => { if (m.userData.tex) S.add(TX.keyOf(m.userData.tex)); }); return S; };

    /* ---------- faces do modelo ---------- */
    const FLOOR = '#d9c7a7', WHITE = '#f4f1ea', specs = new Map();
    function faceSpec(f, n) {
      const c = f.c || WHITE, k = (f.mat || '') + '|' + c + '|' + (n[1] > .9 && !f.w ? 1 : 0); let s = specs.get(k); if (s) return s;
      if (f.mat) s = catalog(f.mat, c);
      if (!s) { const lc = c.toLowerCase(); if (n[1] > .9 && !f.w && lc === FLOOR) s = catalog('madeira-clara'); else if (n[1] > .9 && f.fr != null && lc === WHITE) s = catalog('microcimento'); else s = Object.assign(catalog('tinta-branca'), {vc: 1, color: '#ffffff'}); }
      if (s.color !== '#ffffff' && !s.glass && s.g === 'plaster') s = Object.assign({}, s, {vc: 1, tint: s.color, color: '#ffffff'});
      specs.set(k, s); return s;
    }
    const cols = new Map(), colOf = h => { let c = cols.get(h); if (!c) { const t = lin(h); cols.set(h, c = [t.r, t.g, t.b]); } return c; };
    function specAvg(s, hex) { if (s.vc) return colOf(s.tint || hex); if (s.g && s.p && s.p.a) { const a = colOf(s.p.a), b = colOf(s.p.b || s.p.a), c = colOf(s.color); return [0, 1, 2].map(i => (a[i] * .6 + b[i] * .4) * c[i]); } return colOf(s.color); }
    function modelGeometry(model, tri, K, geoOnly, vis) { // vis.f[fi] = 0: face escondida (pisos)
      const F = model.f, V = model.v, B = new Map(); let nt = 0;
      for (let fi = 0; fi < F.length; fi++) { if (vis && !vis.f[fi]) continue; let t; try { t = tri(F[fi]); } catch (e) { continue; } if (!t.tris.length) continue; const s = faceSpec(F[fi], t.n), k = s; let b = B.get(k); if (!b) B.set(k, b = {s, n: 0, f: []}); b.n += t.tris.length; b.f.push([F[fi], t]); nt += t.tris.length; }
      const pos = new Float32Array(nt * 9), nor = new Float32Array(nt * 9), uv = new Float32Array(nt * 6), col = new Float32Array(nt * 9).fill(1), geo = new T.BufferGeometry(), mats = [], out = []; let k = 0, q = 0, start = 0;
      B.forEach(b => {
        const s = b.s, tu = s.tile ? s.tile[0] : 1, tv = s.tile ? s.tile[1] : 1;
        for (const [f, t] of b.f) {
          const n = t.n, {u, v} = K.basis(n), c = s.vc ? colOf(s.tint || f.c || WHITE) : null, al = geoOnly ? null : specAvg(s, f.c || WHITE);
          for (const x of t.tris) { const P = al && !s.glass && !s.water ? [] : null;
            for (let j = 0; j < 3; j++) { const p = V[x[j]]; pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2]; nor[k] = n[0]; nor[k + 1] = n[1]; nor[k + 2] = n[2]; if (c) { col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2]; } k += 3;
              uv[q++] = (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / tu; uv[q++] = (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) / tv; if (P) P.push(p[0], p[1], p[2]); }
            if (P) out.push({p: P, a: al}); }
        }
        const c = b.n * 3; geo.addGroup(start, c, mats.length); start += c; mats.push(material(s));
      });
      geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
      return {geo, mats, tris: out};
    }

    /* ---------- objetos: opacos numa malha, vidros noutra (para não fazerem sombra) ---------- */
    function pieces(def) { // grupos de faces ligadas por vértices, com a mesma cor
      const F = def.geo.f, par = def.geo.v.map((_, i) => i), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      F.forEach(f => [f.o, ...(f.h || [])].forEach(L => L.forEach(i => { par[find(i)] = find(f.o[0]); })));
      const M = new Map(); F.forEach((f, i) => { const k = find(f.o[0]) + '|' + (f.mat || '') + (f.c || ''); let a = M.get(k); if (!a) M.set(k, a = []); a.push(i); }); return [...M.values()];
    }
    // copa da planta: folhas arqueadas dentro da mesma caixa (na Biblioteca são cilindros verdes)
    function leaves(b, mn, mx) {
      const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, Rx = (mx[0] - mn[0]) / 2, Rz = (mx[2] - mn[2]) / 2, Hh = mx[1] - mn[1], N = Math.round(clamp(Hh * 60, 34, 90)); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const tri = (...P) => { const u = P[1].map((x, i) => x - P[0][i]), v = P[2].map((x, i) => x - P[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; P.forEach(p => { b.pos.push(...p); b.nor.push(n[0] / l, n[1] / l, n[2] / l); b.uv.push(0, 0); }); };
      for (let i = 0; i < N; i++) {
        const a = i * 2.39996 + rnd() * .5, t = (i + .5) / N, up = .25 + .75 * Math.sqrt(t), r0 = .06 + .1 * rnd(), y0 = mn[1] + Hh * (.02 + .5 * t * rnd()), L = (.55 + .45 * (1 - t * t)) * (.8 + .2 * rnd()), ca = Math.cos(a), sa = Math.sin(a), W = (.07 + .05 * rnd()) * Math.min(1, Math.max(Rx, Rz) * 2.6), top = mn[1] + Hh * up, S = 5, P = [];
        for (let k = 0; k <= S; k++) { const q = k / S, rr = r0 + (L - r0) * q, y = y0 + (top - y0) * (1 - (1 - q) * (1 - q)) - Hh * .16 * q * q * q * (1.2 - t), w = W * Math.pow(Math.sin(Math.PI * Math.min(.985, .04 + q * .96)), .8) * (q < .25 ? .35 + q * 2.6 : 1), bx = cx + ca * rr * Rx, bz = cz + sa * rr * Rz; P.push([[bx - sa * w, y + w * .22, bz + ca * w], [bx, y, bz], [bx + sa * w, y + w * .22, bz - ca * w]]); }
        for (let k = 0; k < S; k++) for (let e = 0; e < 2; e++) { tri(P[k][e], P[k + 1][e], P[k + 1][e + 1]); tri(P[k][e], P[k + 1][e + 1], P[k][e + 1]); }
      }
    }
    function defGeometry(def, sync) {
      const FF = root.FurnMatFactory, B = new Map(), it = root.Library && def.gen && root.Library.get ? root.Library.get(def.gen) : null, ctx = {cat: def.cat || (it && it.cat), gen: def.gen || ''}, V = def.geo.v; let crown = null;
      const put = (s, geo, f0, f1, grain, cross, uvb) => { const k = key(s); let b = B.get(k); if (!b) B.set(k, b = {s, pos: [], nor: [], uv: []}); const i0 = b.uv.length, t = s.tile || [1, 1]; FF.pushFaces(b, geo, f0, f1, grain, 1, cross, uvb); const j = (i0 * .6180339 + f0 * .37) % 1; for (let i = i0; i < b.uv.length; i += 2) { b.uv[i] = b.uv[i] / t[0] + (s.wood ? j : 0); b.uv[i + 1] = b.uv[i + 1] / t[1] + (s.wood ? (j * 7.3) % 1 : 0); } };
      if (def.v === 2) for (const p of FF.partSpecs(def)) { const s = furn(p.spec); put(s, def.geo, p.f0, p.f1, p.grain, p.cross && !!s.wood, p.uv); }
      else for (const L of pieces(def)) {
        const f = def.geo.f[L[0]], s = f.mat ? (catalog(f.mat, f.c) || (root.FurnMat && root.FurnMat.LIB[f.mat] ? furn({mat: f.mat, tint: f.c}) : guess(f.c, ctx))) : guess(f.c, ctx);
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; L.forEach(i => def.geo.f[i].o.forEach(j => { for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], V[j][a]); mx[a] = Math.max(mx[a], V[j][a]); } })); const e = mx.map((x, a) => x - mn[a]);
        if (s.leaf && ctx.gen === 'planta') { crown = crown || {s, mn: mn.slice(), mx: mx.slice()}; for (let a = 0; a < 3; a++) { crown.mn[a] = Math.min(crown.mn[a], mn[a]); crown.mx[a] = Math.max(crown.mx[a], mx[a]); } continue; }
        put(s, {v: V, f: L.map(i => def.geo.f[i])}, 0, L.length, 'xyz'[e.indexOf(Math.max(...e))], false);
      }
      if (crown) { const s = crown.s, k = key(s); let b = B.get(k); if (!b) B.set(k, b = {s, pos: [], nor: [], uv: []}); leaves(b, crown.mn, crown.mx); }
      const mk = want => { const G = {pos: [], nor: [], uv: []}, mats = [], gr = []; B.forEach(b => { if (!!b.s.glass !== want) return; const st = G.pos.length / 3; for (const k of ['pos', 'nor', 'uv']) { const a = b[k], g = G[k]; for (let i = 0; i < a.length; i++) g.push(a[i]); } gr.push([st, b.pos.length / 3, mats.length]); mats.push(material(b.s, sync)); }); if (!G.pos.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(G.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(G.nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(G.uv, 2)); gr.forEach(x => g.addGroup(...x)); return {g, mats}; };
      const a = mk(false), b = mk(true); return {geo: a && a.g, mats: a && a.mats, glass: b && b.g, gmats: b && b.mats};
    }
    // malhas vindas de outros módulos (ruas, telhados, pré-visualizações): mesmo desenho, material físico
    const conv = new WeakMap();
    function convert(m, mesh) {
      if (Array.isArray(m)) return m.map(x => convert(x, mesh));
      const id = (mesh && mesh.userData.matId) || (m.userData && m.userData.matId); if (mesh && mesh.userData.siteMat === 'madeira-ext') return material(veneer(mesh.userData.tint || '#a97e57', .72));
      if (id && SM && SM.has(id)) return material(catalog(id, (mesh && mesh.userData.tint) || (m.map || !m.color ? null : '#' + m.color.getHexString())));
      if (m.userData && m.userData.sd) return m;
      if (m.userData && m.userData.spec) return material(furn(m.userData.spec));
      let c = conv.get(m); const h = m.color ? '#' + m.color.getHexString() : '#ffffff', st = h + (m.map ? m.map.uuid : '') + m.opacity, leaf = !!(m.userData && m.userData.veg); if (c && c.userData.st === st) return c;
      if (!c) { c = new T.MeshStandardMaterial({side: T.DoubleSide}); c.userData.sd = {ext: 1}; patch(c, U, {srgbv: 1, leaf}); conv.set(m, c); }
      c.color.copy(m.map ? new T.Color(1, 1, 1) : lin(h)); c.vertexColors = !!m.vertexColors; c.roughness = m.roughness != null ? m.roughness : .7; c.metalness = m.metalness || 0; c.transparent = m.transparent; c.opacity = m.opacity; c.depthWrite = m.depthWrite; c.alphaTest = m.alphaTest || 0; if (leaf) c.roughness = .62;
      if (m.map && (!c.map || c.userData.src !== m.map)) { if (c.map) c.map.dispose(); c.map = m.map.clone(); c.map.colorSpace = T.SRGBColorSpace; c.map.needsUpdate = true; c.userData.src = m.map; if (m.color) c.color.copy(lin(h)); }
      c.userData.st = st; c.needsUpdate = true; return c;
    }
    // malhas soltas com matId trazem UV em metros: cópia com o UV no tamanho do padrão
    function metricGeo(g, mats) { const s = mats.userData && mats.userData.sd, t = s && s.tile, u = g.attributes.uv; if (!t || !u) return null; const c = g.clone(), a = c.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u.getX(i) / t[0], u.getY(i) / t[1]); return c; }
    return {metricGeo, material, catalog, furn, guess, modelGeometry, defGeometry, convert, reset, used, specAvg, stats: () => cache.size, GLOWS};
  }
  root.SkretchPBR = {create, catalog, furn, guess, GLOWS, lin, plain};
})(window);
