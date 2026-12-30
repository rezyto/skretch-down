/* Skretch Down — v0.6 «Luz»: estilos Esboço, Realista e Noite.
   O Esboço é a cena de sempre (A.scene, sem passar por aqui). Nos outros estilos há uma segunda cena («mundo») com as mesmas
   formas e materiais físicos; as linhas, guias, seleção e pré-visualizações de A.scene desenham-se por cima, com a resolução toda.
   Um fotograma: mundo → alvo HDR → (parado: oclusão + acumulação de amostras) → tom e cor no ecrã + profundidade → linhas.
   Só se volta a desenhar o mundo quando a câmara, as formas ou a luz mudam; traçar uma linha custa só a última parte.
   window.SkretchRender: style, setStyle(s), sun {h, day, north}, set(o), exposure, quality, capture(w, h, o), photo(o), lamps, stats, touch(), effective */
(function (root) {
  'use strict';
  const A = root.SkretchApp; if (!A) return;
  const T = root.THREE, R = A.renderer, SKY = root.SkretchSky, LV = root.SkretchLightVol, EXT = A.EXT;
  const LAT = 38.72, LON = -9.14, STYLES = ['esboco', 'realista', 'noite'], LS = 'skretch.render';
  const now = () => performance.now(), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- aparelho ---------- */
  const gl = R.getContext(); let gpu = '';
  try { const e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) {}
  const soft = /swiftshader|llvmpipe|software|basic render/i.test(gpu), floatRT = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  let dev = {}; try { dev = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) {}
  const saveDev = () => { try { localStorage.setItem(LS, JSON.stringify(dev)); } catch (e) {} };
  // níveis: 0 = tudo; 1 e 2 = menos resolução e sombras a navegar; 3 = o aparelho não aguenta (Esboço, salvo escolha explícita)
  const LEVELS = [{nav: .72, still: 1, shadow: 2048, n: 20, lamps: 3, cube: 512, tex: 1}, {nav: .55, still: .85, shadow: 1536, n: 12, lamps: 2, cube: 384, tex: 1}, {nav: .42, still: .7, shadow: 1024, n: 8, lamps: 1, cube: 256, tex: .5}];
  const BAT = {nav: .5, still: .7, shadow: 1024, n: 0, lamps: 1, cube: 256, tex: .5};
  let level = clamp(dev.level | 0, 0, 3);
  const q = () => (dev.mode === 'bateria' ? BAT : LEVELS[dev.mode === 'alta' ? 0 : Math.min(level, 2)]);

  /* ---------- estado (guardado no projeto em meta.scene) ---------- */
  const DEF = {style: 'realista', h: 15.5, day: 150, north: 0, ev: 0, lights: true};
  const S = Object.assign({}, DEF); let chosen = false;
  function load() { const s = A.model.meta && A.model.meta.scene; Object.assign(S, DEF); chosen = false; if (s && typeof s === 'object') { for (const k in DEF) if (typeof s[k] === typeof DEF[k] && (typeof s[k] !== 'number' || isFinite(s[k]))) S[k] = s[k]; if (!STYLES.includes(S.style)) S.style = DEF.style; else chosen = !!s.style; S.h = clamp(S.h, 0, 24); S.day = clamp(Math.round(S.day), 1, 365); S.ev = clamp(S.ev, -2, 2); } }
  let saveT = 0;
  function persist() { if (EXT.sandbox) return; (A.model.meta = A.model.meta || {}).scene = Object.assign({}, S); clearTimeout(saveT); saveT = setTimeout(() => { if (!EXT.sandbox) A.save(); }, 400); }

  let lost = false, hidden = document.hidden, W3 = null, force = null; // force: a foto e o passeio pedem um estilo com luz
  const sketchOnly = () => !!EXT.sandbox || !!(root.RunBuilder && root.RunBuilder.state);
  function effective() {
    if (lost || !floatRT || sketchOnly()) return 'esboco';
    if (force) return force; if (S.style === 'esboco') return 'esboco';
    if (!chosen && (soft || level >= 3)) return 'esboco';
    return S.style;
  }

  /* ---------- mundo ---------- */
  const half = {type: T.HalfFloatType, depthBuffer: false, generateMipmaps: false};
  const U = {sdA: {value: null}, sdB: {value: null}, sdMin: {value: new T.Vector3()}, sdInv: {value: new T.Vector3(1, 1, 1)}, sdAmb: {value: new T.Vector3(.5, .5, .5)}, sdCell: {value: .2}, sdOn: {value: 0}, sdEnvL: {value: .5}};
  function quadPass(frag, uniforms, o) { return new T.ShaderMaterial(Object.assign({glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; precision highp sampler2D; in vec2 vUv; layout(location=0) out vec4 o;\n' + frag}, o)); }
  const AO_FRAG = `uniform sampler2D D; uniform mat4 PI_, PM; uniform vec2 PX; uniform float RAD, SEED; uniform vec4 VP;
float dz(vec2 u){ return textureLod(D, u*VP.xy, 0.).r; } vec2 sn(vec2 u){ return (floor(u/PX)+.5)*PX; }
vec3 pos(vec2 u, float d){ vec4 p = PI_*vec4(vec3(u, d)*2.-1., 1.); return p.xyz/p.w; }
void main(){ vec2 uv = sn(vUv); float d = dz(uv); if (d >= 1.) { o = vec4(1.); return; } vec3 P = pos(uv, d);
  vec2 ex = vec2(PX.x, 0.), ey = vec2(0., PX.y); vec3 r = pos(uv+ex, dz(uv+ex))-P, l = P-pos(uv-ex, dz(uv-ex)), t = pos(uv+ey, dz(uv+ey))-P, b = P-pos(uv-ey, dz(uv-ey));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b)); if (dot(n, P) > 0.) n = -n;
  float pr = clamp(RAD*PM[1][1]*.5/-P.z, PX.y*3., .16), ns = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))+SEED*.618), s = 0., asp = PX.x/PX.y;
  for (int i = 0; i < 12; i++) { float a = (float(i)+ns)/12., an = 6.2832*(ns+float(i)*.381966); vec2 u = sn(uv+vec2(cos(an)*asp, sin(an))*pr*(a*a*.9+.06)); if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) continue; vec3 v = pos(u, dz(u))-P; float vv = dot(v, v), c = dot(v, n)/sqrt(vv+1e-6); s += max(c-.12, 0.)*max(0., 1.-vv/(RAD*RAD)); }
  o = vec4(mix(1., clamp(1.-s/12.*2.5, 0., 1.), smoothstep(PX.y*4., PX.y*9., RAD*PM[1][1]*.5/-P.z)), 0., 0., 1.); }`;
  const MERGE_FRAG = `uniform sampler2D C, D, AO; uniform float ON, W; uniform vec4 VP; uniform vec2 APX, NF;
float lz(vec2 u){ float d = textureLod(D, u*VP.xy, 0.).r*2.-1.; return 2.*NF.x*NF.y/(NF.y+NF.x-d*(NF.y-NF.x)); }
void main(){ vec3 c = textureLod(C, vUv*VP.xy, 0.).rgb; float a = 1.; if (ON > .5) { float z = lz(vUv), s = 0., w = 0.; for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) { vec2 u = vUv+(vec2(x,y)+.5)*APX; float k = max(1e-3, 1.-abs(lz(u)-z)/(.02*z+.02)); s += textureLod(AO, u, 0.).r*k; w += k; } a = s/w; }
  vec3 al = clamp(c*.8, 0., 1.), m = max(vec3(a), ((a*(2.04*al-.332)-(4.795*al-.6417))*a+(2.755*al+.69))*a); o = vec4(min(c*m, vec3(24.)), W); }`;
  const TONE = `vec3 aces(vec3 c){ const mat3 a = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c = a*c; c = (c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(b*c, 0., 1.); }
vec3 srgb(vec3 c){ return mix(c*12.92, 1.055*pow(max(c, vec3(.0031308)), vec3(1./2.4))-.055, step(.0031308, c)); }`;
  const OUT_FRAG = `uniform sampler2D C, D, G; uniform float EXPO, GLOW, VIG, DEP, WASH; uniform vec3 PAPER; uniform vec4 VP, REG, FULL, NF; uniform vec2 DPX;
${TONE}
void main(){ vec2 u = REG.xy+vUv*REG.zw; vec3 c = textureLod(C, u*VP.xy, 0.).rgb; vec2 f = FULL.xy+u*FULL.zw; if (GLOW > 0.) { vec3 g = textureLod(G, f, 3.).rgb*.3+textureLod(G, f, 4.).rgb*.35+textureLod(G, f, 5.).rgb*.35; c += max(g-.75, 0.)*GLOW; }
  vec2 v = f-.5; c *= EXPO*(1.-VIG*dot(v, v)); c = mix(srgb(aces(c)), PAPER, WASH); float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); o = vec4(c+(n-.5)/255., 1.);
  if (DEP > .5) { float d = textureLod(D, u*VP.xy, 0.).r; d = max(d, max(max(textureLod(D, u*VP.xy+DPX, 0.).r, textureLod(D, u*VP.xy-DPX, 0.).r), max(textureLod(D, u*VP.xy+DPX*vec2(1,-1), 0.).r, textureLod(D, u*VP.xy+DPX*vec2(-1,1), 0.).r))); float z = d >= 1. ? NF.w : NF.x*NF.y/(NF.y-d*(NF.y-NF.x)); z *= 1.0004; gl_FragDepth = clamp(NF.w*(z-NF.z)/(z*(NF.w-NF.z)), 0., 1.); } else gl_FragDepth = 1.; }`;

  function world() { // criado no primeiro uso: quem fica no Esboço não paga nada
    if (W3) return W3;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    const sc = new T.Scene(), tx = root.SkretchTextures.create(R, {budget: (q().tex < 1 ? 56 : 144) * 1048576, used: () => W3.P.used()}); tx.scale = q().tex;
    const P = root.SkretchPBR.create({textures: tx, uniforms: U, onReady: () => { w.dirty = true; }});
    const sun = new T.DirectionalLight(0xffffff, 0); sun.castShadow = true; sun.shadow.autoUpdate = false; sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.2; sc.add(sun, sun.target);
    const model = new T.Group(), insts = new T.Group(), ext = new T.Group(); sc.add(model, insts, ext); sc.fog = new T.Fog(0xffffff, 45, 260);
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad); const qc = new T.PerspectiveCamera();
    const n0 = {value: null}, mk = () => new T.Vector4(1, 1, 0, 0);
    const pass = {
      ao: quadPass(AO_FRAG, {D: {value: null}, PI_: {value: new T.Matrix4()}, PM: {value: new T.Matrix4()}, PX: {value: new T.Vector2()}, RAD: {value: .42}, SEED: {value: 0}, VP: {value: mk()}}),
      merge: quadPass(MERGE_FRAG, {C: {value: null}, D: {value: null}, AO: {value: null}, ON: {value: 0}, W: {value: 1}, VP: {value: mk()}, APX: {value: new T.Vector2()}, NF: {value: new T.Vector2()}}, {transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation}),
      out: quadPass(OUT_FRAG, {C: {value: null}, D: {value: null}, G: {value: null}, EXPO: {value: 1}, GLOW: {value: 0}, VIG: {value: 0}, WASH: {value: 0}, PAPER: {value: new T.Vector3(1, 1, 1)}, DEP: {value: 1}, VP: {value: mk()}, REG: {value: new T.Vector4(0, 0, 1, 1)}, FULL: {value: new T.Vector4(0, 0, 1, 1)}, DPX: {value: new T.Vector2()}, NF: {value: new T.Vector4(.1, 100, .1, 100)}}, {depthTest: true, depthWrite: true, depthFunc: T.AlwaysDepth})
    };
    const skyMat = SKY.material(), skyBox = new T.Mesh(new T.BoxGeometry(2, 2, 2), skyMat), ss = new T.Scene(); skyBox.frustumCulled = false; ss.add(skyBox);
    const edge = new T.LineBasicMaterial({color: 0x1d1e20, transparent: true, opacity: .5}); void n0;
    const w = W3 = {sc, tx, P, sun, model, insts, ext, quad, qs, qc, pass, skyMat, ss, edge, ground: null, env: null, bg: null, lamps: [], lampList: [], dirty: true, shadowDirty: true, volDirty: true, lightKey: '', geoKey: 0, look: SKY.look(40), dir: [0, 1, 0], mir: new Map(), cs: new Set(), vol: null, tris: [], hash: -1, camKey: '', rt: {}, acc: 0, eye: 1, box: new T.Box3()};
    return w;
  }
  const runPass = (m, target, clear) => { const w = W3, ac = R.autoClear; w.quad.material = m; R.setRenderTarget(target); R.autoClear = !!clear; R.render(w.qs, w.qc); R.autoClear = ac; };

  /* ---------- formas ---------- */
  const lit = m => !!m && (m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial) && m.depthTest !== false && !(m.transparent && !m.depthWrite && !(m.userData && m.userData.world));
  function buildModel(opts) {
    const w = W3, geom = opts && opts.geom, r = w.P.modelGeometry(A.model, A.triangulate, A.K, geom, EXT.vis ? EXT.vis(A.model) : null), old = w.model.children[0]; if (old) { w.model.remove(old); old.geometry.dispose(); if (!geom && old.children[0]) old.children[0].geometry.dispose(); }
    const solid = r.mats.map(m => !(m.userData.sd && (m.userData.sd.glass || m.userData.sd.water)));
    const m = new T.Mesh(r.geo, r.mats); m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; w.model.add(m); void solid;
    if (!geom) { sills(m); w.tris = r.tris; } else if (old && old.children[0]) m.add(old.children[0]); w.geoStamp = (w.geoStamp | 0) + 1; w.shadowDirty = w.dirty = true; w.hasModel = true;
    if (!geom) { w.volDirty = true; w.lampsDirty = true; buildGround(); }
  }
  // soleiras: no vão das portas não há chão no modelo; uma pedra fina tapa a relva
  function sills(m) {
    const w = W3, P = [], N = [], UV = []; for (const it of A.model.inst || []) { const d = A.model.defs[it.def], o = it.opening; if (!d || !d.cut || (d.cut.sill || 0) > .02 || !o || !o.front || !o.back) continue; const [a, b] = o.front, [e, c] = o.back, up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0; for (const p of up ? [a, b, c, a, c, e] : [a, c, b, a, e, c]) { P.push(p[0], p[1] + .002, p[2]); N.push(0, 1, 0); UV.push(p[0] / 1.6, p[2] / 1.6); } }
    if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2));
    const s = new T.Mesh(g, w.P.material(w.P.catalog('microcimento'))); s.receiveShadow = true; m.add(s);
  }
  function buildGround() {
    const w = W3, holes = []; const st = A.model.site; if (st && Array.isArray(st.pools)) st.pools.forEach(p => { const L = p.poly || p.pts; if (Array.isArray(L) && L.length > 2) holes.push(L.map(x => (x.length > 2 ? [x[0], x[2]] : x))); }); (api.groundHoles || []).forEach(f => { try { (f(A.model) || []).forEach(L => holes.push(L)); } catch (e) {} });
    const k = JSON.stringify(holes); if (w.ground && w.ground.userData.k === k) return; if (w.ground) { w.sc.remove(w.ground); w.ground.geometry.dispose(); }
    const sh = new T.Shape(); for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 300, Math.sin(a) * 300); } holes.forEach(L => { const h = new T.Path(); L.forEach((p, i) => h[i ? 'lineTo' : 'moveTo'](p[0], -p[1])); sh.holes.push(h); });
    const g = new T.ShapeGeometry(sh, 1); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv, ps = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 2, ps.getZ(i) / 2);
    const m = new T.Mesh(g, w.P.material(w.P.catalog('relva'))); m.position.y = -.02; m.receiveShadow = true; m.renderOrder = -1; m.userData.k = k; w.ground = m; w.sc.add(m);
  }
  const defOf = m => m.userData.c && m.userData.c.def;
  // espelha as malhas de A.scene (objetos, telhados, jardim, pré-visualizações): partilha as matrizes, troca só os materiais
  function sync() {
    const w = W3, seen = w.seen || (w.seen = new Set()); seen.clear(); let h = 0; w.extLit = [];
    const mirror = (o, geo, mats, group, cast) => {
      let m = w.mir.get(o); if (m && (m.src !== geo)) { group.remove(m.a, m.b); if (m.own) m.own.dispose(); w.mir.delete(o); m = null; }
      if (!m) {
        const mk = (g, mt, c) => { if (!g) return null; const x = o.isInstancedMesh ? new T.InstancedMesh(g, mt, o.count) : new T.Mesh(g, mt); if (o.isInstancedMesh) { x.instanceMatrix = o.instanceMatrix; x.instanceColor = o.instanceColor; x.frustumCulled = false; } x.matrixAutoUpdate = false; x.matrixWorldAutoUpdate = false; x.matrix = o.matrix; x.matrixWorld = o.matrixWorld; x.castShadow = c; x.receiveShadow = true; group.add(x); return x; };
        m = {src: geo, a: mk(mats.geo, mats.mats, cast), b: mk(mats.glass, mats.gmats, false)}; if (m.b) m.b.receiveShadow = false; w.mir.set(o, m); w.shadowDirty = w.dirty = true; w.volDirty = w.lampsDirty = true;
      }
      const v = o.visible && !(api.hidden && api.hidden.has(o.userData.inst)); if (m.a) m.a.visible = v; if (m.b) m.b.visible = v; if (o.isInstancedMesh && m.a) m.a.count = o.count; seen.add(o);
      const e = o.matrixWorld.elements; h = (h * 31 + (v ? 1 : 0) + geo.id * 7 + e[0] * 911 + e[2] * 353 + e[5] * 77 + e[12] * 1291 + e[13] * 733 + e[14] * 419 + (o.count || 0) + (o.instanceMatrix ? o.instanceMatrix.version : 0)) % 1e9; return m;
    };
    const G = EXT.instGroup; if (G) for (const o of G.children) {
      if (!o.isMesh || !o.userData.inst) continue; const c = o.userData.c, d = c && c.def; if (!d || c.veg) continue;
      if (!c.sd || c.sd.gen !== w.gen) { c.sd = w.P.defGeometry(d); c.sd.gen = w.gen; c.sd.c = c; w.cs.add(c.sd); }
      mirror(o, c.g, c.sd, w.insts, d.cat !== 'iluminacao'); c.sd.live = true;
    }
    const H = A.helpers, skip = new Set([A.meshF, A.meshB, EXT.instGroup, EXT.matGroup, H.grid, H.fx, H.hl, H.selMesh, H.selLines, H.snapPt, H.guides, ...H.axLines, ...A.lines]);
    for (const c of A.scene.children) {
      // malhas soltas com cor por vértice são faces do modelo desenhadas pelo app.js: já estão no mundo
      if (skip.has(c) || c.isLight || !c.visible || (c.isMesh && !c.isInstancedMesh && !c.userData.matId && c.material && c.material.vertexColors)) continue;
      c.traverse(o => { if (!o.isMesh || !o.geometry) return; const mm = Array.isArray(o.material) ? o.material[0] : o.material; if (!lit(mm) || o.userData.overlay) return; let v = true; for (let p = o; p && p !== A.scene; p = p.parent) if (!p.visible) v = false; if (!v) return;
        const cm = w.P.convert(o.material, o); let g = o.geometry; if (o.userData.matId !== undefined && !o.isInstancedMesh && cm.userData && cm.userData.sd && cm.userData.sd.tile) { const h = w.mir.get(o); g = h && h.src === g && h.own ? h.own : (w.P.metricGeo(g, cm) || g); } const m = mirror(o, o.geometry, {geo: g, mats: cm}, w.ext, !mm.transparent && !(cm.userData && cm.userData.sd && cm.userData.sd.water) && o.userData.noShadow !== true); if (g !== o.geometry) m.own = g; if (m.a && m.a.material !== cm) { m.a.material = cm; w.dirty = true; } w.extLit.push(o); });
    }
    w.mir.forEach((m, o) => { if (seen.has(o)) return; for (const x of [m.a, m.b]) if (x) x.parent.remove(x); if (m.own) m.own.dispose(); w.mir.delete(o); w.shadowDirty = w.dirty = w.volDirty = w.lampsDirty = true; });
    if (w.cs.size > w.insts.children.length + 24) { const alive = new Set(); w.mir.forEach((m, o) => { const c = o.userData.c; if (c && c.sd) alive.add(c.sd); }); w.cs.forEach(s => { if (!alive.has(s)) { if (s.geo) s.geo.dispose(); if (s.glass) s.glass.dispose(); if (s.c.sd === s) s.c.sd = null; w.cs.delete(s); } }); }
    if (h !== w.hash) { w.hash = h; w.shadowDirty = w.dirty = true; w.moved = now(); w.lampsDirty = true; }
  }

  /* ---------- candeeiros ---------- */
  function lampsOf() {
    const w = W3, L = [], m = A.model, v = new T.Vector3(), M = new T.Matrix4(); if (!S.lights) return L;
    for (const it of m.inst || []) {
      const d = m.defs && m.defs[it.def]; if (!d) continue; let ls = d.lamp; const li = !ls && d.gen && root.Library && root.Library.get(d.gen); if (li && typeof li.lamp === 'function') { try { ls = li.lamp(d.params || {}); } catch (e) { ls = null; } }
      if (!ls && d.v === 2 && d.slots && Array.isArray(d.parts)) { ls = []; d.parts.forEach(p => { const s = d.slots[p[4]]; if (!s || s.mat !== 'led' || ls.length > 5) return; const c = [0, 0, 0]; let n = 0; for (let f = p[1]; f < p[2]; f++) d.geo.f[f].o.forEach(i => { n++; for (let a = 0; a < 3; a++) c[a] += d.geo.v[i][a]; }); if (n) ls.push({pos: c.map((x, a) => x / n + (a === 2 ? .06 : a === 1 ? -.04 : 0)), cor: '#ffd9a0', lm: 260, alcance: 3, strip: 1}); }); }
      if (!ls) continue; M.fromArray(it.T);
      for (const l of [].concat(ls)) { v.fromArray(l.pos || [0, 1, 0]).applyMatrix4(M); L.push({p: v.toArray(), cor: l.cor || '#ffc98a', lm: l.lm || 700, range: l.alcance || 7, tv: !!l.tv, strip: !!l.strip}); }
    }
    // divisões sem nenhum candeeiro: luz de teto suave, para a casa não ficar às escuras (não desenha objeto nenhum)
    try { if (A.K.sw && A.K.sw.rooms) A.K.sw.rooms(m).forEach(r => { const y0 = r.y || 0; if (L.some(l => !l.tv && !l.strip && A.K.inRegion([l.p[0], l.p[2]], r.poly, r.holes) && l.p[1] >= y0 && l.p[1] < y0 + 4)) return; let x = 0, z = 0; r.poly.forEach(p => { x += p[0]; z += p[1]; }); x /= r.poly.length; z /= r.poly.length; if (!A.K.inRegion([x, z], r.poly, r.holes)) return; L.push({p: [x, y0 + 2.25, z], cor: '#ffd2a0', lm: 620, range: 7, auto: 1}); }); } catch (e) {}
    void w; return L;
  }
  const cd = l => { const c = new T.Color(l.cor).convertSRGBToLinear(), g = (c.r * .2126 + c.g * .7152 + c.b * .0722), k = l.lm / (4 * Math.PI) * .05; return [c.r, c.g, c.b].map(x => (g + (x - g) * .8) / g * k); };
  function setLamps() {
    const w = W3, N = q().lamps, on = clamp(w.look.night, 0, 1); w.lampList = lampsOf(); w.lampsDirty = false;
    const real = on > .02 ? w.lampList.filter(l => !l.auto && !l.tv && !l.strip).sort((a, b) => b.lm - a.lm).slice(0, N) : []; w.lampList.forEach(l => { l.vol = !real.includes(l); });
    if (on > .02 || w.lamps.length) while (w.lamps.length < N) { const p = new T.PointLight(0xffffff, 0, 8, 2); p.castShadow = true; p.shadow.autoUpdate = false; p.shadow.needsUpdate = true; /* mesmo apagado precisa de um mapa: sem ele o desenho falha */ p.shadow.mapSize.set(q().cube, q().cube); p.shadow.bias = -.004; p.shadow.normalBias = .03; p.shadow.radius = 3; p.shadow.camera.near = .06; p.shadow.camera.far = 9; w.sc.add(p); w.lamps.push(p); }
    w.lamps.forEach((p, i) => { const l = real[i]; p.intensity = 0; if (!l) return; const c = cd(l), m = Math.max(...c); p.color.setRGB(c[0] / m, c[1] / m, c[2] / m); p.intensity = m * on * .74; p.decay = 1.25; /* decaimento suave: a parede atrás do candeeiro não queima */ p.distance = l.range + 2; p.position.fromArray(l.p); p.userData.p = l.p; p.shadow.needsUpdate = true; });
    const G = w.P.GLOWS; G.abajur.value = .85 * on; G.lampada.value = 4 * on; G.led.value = .25 + 3.2 * on; G.ecra.value = .1 + 1.3 * on; w.dirty = true;
  }

  /* ---------- sol, céu e volume de luz ---------- */
  const V3 = a => new T.Vector3(a[0], a[1], a[2]);
  function sunState() { if (effective() === 'noite') { const a = (200 + S.north) * Math.PI / 180; return {el: -14, dir: [Math.sin(a) * .8, .6, -Math.cos(a) * .8]}; } return SKY.sun({day: S.day, hour: S.h, lat: LAT, lon: LON, north: S.north}); }
  function setLight() {
    const w = W3, st = sunState(), key = [effective(), st.el.toFixed(2), st.dir.map(x => x.toFixed(3)), S.lights].join(); if (key === w.lightKey && w.env) return; w.lightKey = key;
    const L = w.look = SKY.look(st.el), u = w.skyMat.uniforms; if (w.night0 != null && Math.abs(L.night - w.night0) > .35) U.sdOn.value = 0; w.night0 = L.night; /* de dia para noite: luz uniforme até o volume novo chegar */ w.dir = st.dir; w.moon = effective() === 'noite' ? 1 : 0;
    u.ZEN.value.fromArray(L.zen); u.HOR.value.fromArray(L.hor); u.SUN.value.fromArray(st.dir); u.SUNC.value.fromArray(L.sunCol); u.SI.value = L.sunI; u.NIGHT.value = L.night;
    const mk = (n) => new T.WebGLCubeRenderTarget(n, {type: T.HalfFloatType, generateMipmaps: false, depthBuffer: false}), cap = (rt, pure) => { u.PURE.value = pure; const cc = new T.CubeCamera(.1, 10, rt); cc.update(R, w.ss); };
    if (!w.bg) { w.bg = mk(512); w.envC = mk(128); w.pm = new T.PMREMGenerator(R); } cap(w.bg, 0); cap(w.envC, 1);
    const e = w.pm.fromCubemap(w.envC.texture, w.env || undefined); w.env = e; w.sc.environment = e.texture; w.sc.background = w.bg.texture;
    w.sc.fog.color.setRGB(...SKY.haze(L));
    // luar: um fio de luz fria, sem sombras duras
    if (w.moon) { w.sun.color.setRGB(.5, .66, 1); w.sun.intensity = .34; } else { w.sun.color.setRGB(...L.sunCol); w.sun.intensity = L.sunI; }
    let s = 0; const N = 24; LV.dirsOf(N).forEach(d => { if (d[1] > 0) s += SKY.lum(SKY.radiance(L, st.dir, ...d)); }); w.skyL = s / (N / 2); U.sdEnvL.value = Math.max(.004, w.skyL * .8); U.sdAmb.value.setScalar(w.skyL * .7);
    w.shadowDirty = w.dirty = w.volDirty = w.lampsDirty = true;
  }
  function fitShadow() {
    const w = W3, b = w.box.makeEmpty(), t = new T.Box3(); const m = w.model.children[0]; if (m && m.geometry.attributes.position.count) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); }
    for (const g of [w.insts, w.ext]) for (const o of g.children) { if (!o.visible || o.isInstancedMesh && !o.count) continue; if (o.isInstancedMesh) { if (o.userData.bv !== o.instanceMatrix.version) { o.computeBoundingBox(); o.userData.bv = o.instanceMatrix.version; } t.copy(o.boundingBox).applyMatrix4(o.matrixWorld); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); } if (isFinite(t.min.x) && t.max.x - t.min.x < 120) b.union(t); }
    if (b.isEmpty()) b.set(new T.Vector3(-3, 0, -3), new T.Vector3(3, 1, 3));
    aimSun(w.dir);
    if (w.lamps.length) w.lamps.forEach(p => { if (p.intensity > 0) p.shadow.needsUpdate = true; });
  }
  const _v = new T.Vector3(), _m = new T.Matrix4(), _c = new T.Vector3();
  function aimSun(dir) { // caixa da sombra justa à casa, vista do sol
    const w = W3, b = w.box, c = b.getCenter(_c), s = w.sun, r = b.getBoundingSphere(new T.Sphere()).radius; const d = V3(dir).normalize(); s.position.copy(c).addScaledVector(d, r + 6); s.target.position.copy(c); s.updateMatrixWorld(); s.target.updateMatrixWorld();
    const cm = s.shadow.camera; _m.lookAt(s.position, c, Math.abs(d.y) > .98 ? new T.Vector3(0, 0, 1) : cm.up); _m.setPosition(s.position); _m.invert(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9;
    for (let i = 0; i < 8; i++) { _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(_m); x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); z0 = Math.min(z0, -_v.z); }
    cm.left = x0 - .3; cm.right = x1 + .3; cm.bottom = y0 - .3; cm.top = y1 + .3; cm.near = Math.max(.1, z0 - 1); cm.far = r * 2 + 90; cm.updateProjectionMatrix();
    const z = q().shadow; if (s.shadow.mapSize.x !== z) { s.shadow.mapSize.set(z, z); if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
    s.shadow.normalBias = clamp((cm.right - cm.left) / z * 2.2, .012, .06); s.shadow.needsUpdate = true;
  }
  // volume de luz: num Worker, no máximo um de cada vez; enquanto não chega fica o anterior
  let volBusy = false, volT = 0, volSeq = 0;
  function doorTris(out) { const m = A.model, M = new T.Matrix4(), v = new T.Vector3(); for (const it of m.inst || []) { const d = m.defs[it.def]; if (!d || !d.geo || d.cat !== 'portas') continue; M.fromArray(it.T); d.geo.f.forEach(f => { if ((f.c || '').toLowerCase() === '#bcd9e8' || f.o.length > 4) return; const P = f.o.map(i => v.fromArray(d.geo.v[i]).applyMatrix4(M).toArray()); for (let i = 1; i + 1 < P.length; i++) out.push({p: [...P[0], ...P[i], ...P[i + 1]], a: [.4, .36, .3]}); }); } }
  // telhados, lajes e escadas são objetos: também tapam a luz (dentro da caixa da casa)
  function shellTris(out, mn, mx) {
    const w = W3, v = new T.Vector3(); w.mir.forEach((m, o) => { const c = o.userData.c, d = c && c.def; if (!d || !m.a || !m.a.visible || !(/^casa/.test(d.gen || '') || d.cat === 'casa')) return; const g = m.a.geometry, p = g.attributes.position; g.groups.forEach(q => { const s = m.a.material[q.materialIndex].userData.sd, al = w.P.specAvg(s, s.color); for (let i = q.start; i < q.start + q.count; i += 3) { const P = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, i + k).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); if (v.y > mx[1]) mx[1] = Math.min(v.y, mn[1] + 16); } out.push({p: P, a: al}); } }); });
  }
  function solveVol() {
    const w = W3; if (!w || volBusy || !w.volDirty || effective() === 'esboco') return; w.volDirty = false; if (w.lampsDirty) setLamps();
    if (!w.tris.length) { U.sdOn.value = 0; w.vol = null; w.dirty = true; A.req(); return; }
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], tr = w.tris.slice(); tr.forEach(t => { for (let i = 0; i < 9; i++) { const a = i % 3; mn[a] = Math.min(mn[a], t.p[i]); mx[a] = Math.max(mx[a], t.p[i]); } }); for (let a = 0; a < 3; a += 2) { const k = 60 - (mx[a] - mn[a]); if (k < 0) { mn[a] -= k / 2; mx[a] += k / 2; } } mx[1] = Math.min(mx[1], mn[1] + 16); doorTris(tr); shellTris(tr, mn, mx);
    tr.forEach((t, i) => { const a = t.a, l = a[0] * .2126 + a[1] * .7152 + a[2] * .0722; tr[i] = {p: t.p, a: a.map(x => l + (x - l) * .5)}; }); // ressalto pouco saturado: as paredes brancas não ficam cor de soalho
    const g = LV.voxelize(tr, {min: mn, max: mx, max3: q().tex < 1 ? 45000 : 80000}), M = 36, sky = [], L = w.look, st = w.dir, gr = [.17, .18, .125].map((x, i) => x * (w.skyL * .9 + Math.max(0, st[1]) * w.sun.intensity * L.sunCol[i] / Math.PI));
    LV.dirsOf(M).forEach(d => sky.push(...(d[1] > 0 ? SKY.radiance(L, st, ...d) : gr)));
    const on = clamp(L.night, 0, 1), lamps = on > .02 ? w.lampList.map(l => ({p: l.p, c: (l.tv ? [.35, .5, .95].map(x => x * l.lm / 260) : cd(l)).map(x => x * on * (l.auto ? .8 : 1)), range: l.range, vol: l.vol})) : [];
    const id = ++volSeq; volBusy = true; const t0 = now();
    LV.solve(g, {sky, below: gr, fill: [1.02, 1, .96].map(x => x * w.skyL * (w.moon ? .02 : .055)), sun: st, sunE: w.moon ? [0, 0, 0] : L.sunCol.map(c => c * L.sunI), dirs: M, bounces: q().n ? 3 : 2, lamps}).then(r => {
      volBusy = false; if (W3 !== w || id !== volSeq) return; w.volMs = now() - t0;
      const mk = d => { const t = new T.Data3DTexture(d, g.n[0], g.n[1], g.n[2]); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
      if (U.sdA.value) { U.sdA.value.dispose(); U.sdB.value.dispose(); } U.sdA.value = mk(r.A); U.sdB.value = mk(r.B); U.sdMin.value.fromArray(g.min); U.sdInv.value.set(1 / (g.n[0] * g.cell), 1 / (g.n[1] * g.cell), 1 / (g.n[2] * g.cell)); U.sdCell.value = g.cell; U.sdOn.value = 1;
      w.vol = {g, lum: r.lum}; w.dirty = true; if (w.volDirty) askVol(60); A.req();
    }).catch(e => { console.warn(e); volBusy = false; });
  }
  function askVol(ms) { clearTimeout(volT); volT = setTimeout(solveVol, ms == null ? 260 : ms); }
  function volAt(p) { const v = W3 && W3.vol; if (!v) return null; const g = v.g, i = Math.floor((p.x - g.min[0]) / g.cell), j = Math.floor((p.y - g.min[1]) / g.cell), k = Math.floor((p.z - g.min[2]) / g.cell); if (i < 0 || j < 0 || k < 0 || i >= g.n[0] || j >= g.n[1] || k >= g.n[2]) return null; const o = (i + g.n[0] * (j + g.n[1] * k)) * 4, a = v.lum; return a[o + 3] < .5 ? -1 : a[o] * .2126 + a[o + 1] * .7152 + a[o + 2] * .0722; }
  // o olho habitua-se: dentro de casa a exposição sobe (como a câmara do telemóvel)
  function exposure(cam) {
    const w = W3, base = w.moon ? 2.1 : .98 * Math.pow(clamp(.62 / Math.max(.02, w.skyL + w.sun.intensity * .05), .55, 6), .55); let e = 1;
    if (w.vol) { let s = 0, n = 0; const p = cam.position.clone(), d = cam.getWorldDirection(new T.Vector3()); for (let i = 0; i < 7; i++) { const l = volAt(p); if (l === -1 && i) break; if (l != null && l >= 0) { s += Math.log(Math.max(1e-4, l)); n++; } else if (l == null && i === 0) break; p.addScaledVector(d, .5); } if (n) { const l = Math.exp(s / n), ref = w.moon ? .22 : w.skyL * .8; e = clamp(Math.pow(ref / l, w.moon ? .35 : .84), w.moon ? .8 : .95, w.moon ? 1.7 : 6.5); } }
    return base * e * Math.pow(2, S.ev);
  }

  /* ---------- alvos ---------- */
  function target(name, w, h, o) { const X = W3.rt; let t = X[name]; if (t && (t.width !== w || t.height !== h)) { t.dispose(); if (t.depthTexture) t.depthTexture.dispose(); t = null; } if (!t) { t = X[name] = new T.WebGLRenderTarget(w, h, Object.assign({}, half, o)); if (o && o.depth) { t.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); t.depthTexture.format = T.DepthFormat; } } return t; }
  function freeTargets(names) { const X = W3 && W3.rt; if (!X) return; (names || Object.keys(X)).forEach(k => { const t = X[k]; if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); delete X[k]; } }); }
  const NAVO = {depthBuffer: true, depth: 1, samples: 4, minFilter: T.LinearFilter, magFilter: T.LinearFilter}, STO = {depthBuffer: true, depth: 1, samples: 0};
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  function prepare() { // formas e luz em dia antes de desenhar
    const w = world(); if (!w.hasModel) buildModel(); sync(); setLight(); if (w.lampsDirty) setLamps(); if (w.shadowDirty) { fitShadow(); w.shadowDirty = false; w.sunJ = false; } if (w.volDirty) askVol(); return w;
  }
  // câmara do mundo: a mesma vista com planos perto/longe justos à cena (profundidade mais fina → oclusão sem bandas)
  const wc = new T.PerspectiveCamera(); wc.matrixAutoUpdate = false; wc.matrixWorldAutoUpdate = false;
  function worldCam(c) {
    const b = W3.box; c.updateMatrixWorld(); wc.fov = c.fov; wc.aspect = c.aspect; wc.zoom = c.zoom; wc.matrixWorld.copy(c.matrixWorld); wc.matrixWorldInverse.copy(c.matrixWorldInverse); wc.position.copy(c.position); wc.quaternion.copy(c.quaternion);
    const p = _v.setFromMatrixPosition(c.matrixWorld), d = b.isEmpty() ? 2 : b.distanceToPoint(p); wc.near = clamp(Math.min(d, Math.abs(p.y) + .3) * .45, .04, 40); wc.far = Math.max(420, d * 2 + 400); wc.updateProjectionMatrix(); return wc;
  }
  function restSun() { const w = W3; if (w.sunJ) { aimSun(w.dir); w.sunJ = false; w.lamps.forEach(p => { if (p.userData.p) { p.position.fromArray(p.userData.p); if (p.intensity > 0) p.shadow.needsUpdate = true; } }); } }
  // uma amostra para acumular: desvio de subpíxel, do sol (penumbra) e do ruído da oclusão
  function sample(cam, i, n, tg, acc, region, soften) {
    cam = worldCam(cam); const w = W3, W0 = tg.width, H0 = tg.height, jx = halton(i + 1, 2) - .5, jy = halton(i + 1, 3) - .5, r = region || [W0, H0, 0, 0];
    cam.setViewOffset(r[0], r[1], r[2] + jx, r[3] + jy, W0, H0);
    if (soften) { const a = .0075 * Math.sqrt(halton(i + 1, 5)), f = 6.2832 * halton(i + 1, 7), d = V3(w.dir), t1 = new T.Vector3(0, 1, 0).cross(d); if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0); t1.normalize(); const t2 = d.clone().cross(t1); d.addScaledVector(t1, Math.cos(f) * a).addScaledVector(t2, Math.sin(f) * a); aimSun(d.toArray()); w.sunJ = true; }
    R.setRenderTarget(tg); R.render(w.sc, cam);
    const aw = Math.max(1, W0 >> 1), ah = Math.max(1, H0 >> 1), ao = target('ao' + (region ? 'P' : ''), aw, ah, {type: T.UnsignedByteType, minFilter: T.NearestFilter, magFilter: T.NearestFilter}), a = w.pass.ao.uniforms, m = w.pass.merge.uniforms;
    a.D.value = tg.depthTexture; a.PI_.value.copy(cam.projectionMatrixInverse); a.PM.value.copy(cam.projectionMatrix); a.PX.value.set(1 / W0, 1 / H0); a.SEED.value = i; runPass(w.pass.ao, ao);
    m.C.value = tg.texture; m.D.value = tg.depthTexture; m.AO.value = ao.texture; m.ON.value = 1; m.W.value = 1 / (n + 1); m.APX.value.set(1 / aw, 1 / ah); m.NF.value.set(cam.near, cam.far); runPass(w.pass.merge, acc);
    cam.clearViewOffset(); R.setRenderTarget(null);
  }
  function present(src, depth, o) { const w = W3, u = w.pass.out.uniforms; u.C.value = src; u.D.value = depth; u.DEP.value = depth ? 1 : 0; u.EXPO.value = o.expo; u.GLOW.value = o.glow ? .22 : 0; u.G.value = o.glow || null; u.VIG.value = o.vig || 0; u.WASH.value = o.wash || 0; if (o.wash && A.scene.background && A.scene.background.isColor) u.PAPER.value.set(A.scene.background.r, A.scene.background.g, A.scene.background.b); u.REG.value.set(...(o.reg || [0, 0, 1, 1])); u.FULL.value.set(...(o.full || [0, 0, 1, 1])); if (depth) { u.NF.value.set(wc.near, wc.far, cam.near, cam.far); u.DPX.value.set(.75 / depth.image.width, .75 / depth.image.height); } runPass(w.pass.out, o.to || null, true); }

  /* ---------- o fotograma ---------- */
  const PRESENT = new Set(['select', 'library', 'place', 'floor', 'paint', 'skirt']);
  let settleT = 0, refineRaf = 0, lastNav = 0, navDt = [], still = false, clean = 0; // clean: passeio e foto sem linhas
  const cam = A.camera, camKey = c => c.matrixWorld.elements.map(x => x.toFixed(5)).join() + c.projectionMatrix.elements[0].toFixed(5) + c.projectionMatrix.elements[5].toFixed(5);
  function overlays(view) { // linhas, guias, seleção e pré-visualizações de A.scene, por cima do mundo
    if (clean) return; const w = W3, sc = A.scene, H = A.helpers, draw = !PRESENT.has(A.tool) || A.planMode, bg = sc.background, off = [], hide = o => { if (o && o.visible) { o.visible = false; off.push(o); } };
    sc.background = null; [A.meshF, A.meshB, EXT.matGroup].forEach(hide); (w.extLit || []).forEach(hide); if (!draw) { hide(H.grid); H.axLines.forEach(hide); } else if (A.planMode) hide(H.axLines[2]);
    const [ln, free] = A.lines, lm = ln && ln.material, dark = 0; void dark; if (ln) { if (draw) { w.edge.color.copy(lm.color); w.edge.opacity = A.planMode ? .85 : .5; w.edge.color.setHex(w.look.night > .5 ? 0xf2e9da : 0x1d1e20); ln.material = w.edge; } else hide(ln); }
    const fc = free && free.material.color.getHex(); if (free) free.material.color.setHex(w.look.night > .5 ? 0xffffff : 0x1d1e20);
    const G = EXT.instGroup; let sel = false; if (G && G.visible) { for (const o of G.children) if (o.userData.own) { sel = true; break; } if (!sel) hide(G); else G.children.forEach(o => { if (!o.userData.own) hide(o); }); }
    const go = H.grid.material.opacity; H.grid.material.opacity = .28; const ac = R.autoClear; R.autoClear = false;
    try { R.render(sc, view || cam); } finally { R.autoClear = ac; H.grid.material.opacity = go; if (ln) ln.material = lm; if (free) free.material.color.setHex(fc); off.forEach(o => { o.visible = true; }); sc.background = bg; }
  }
  function show(refined) {
    const w = W3, [W, H] = A.size, useAcc = refined && w.rt.acc, src = useAcc ? w.rt.acc : w.rt.nav, dep = useAcc ? w.rt.still : w.rt.nav; if (!src) return;
    // a desenhar e na planta, o mundo clareia para o papel: as linhas, medidas e nomes leem-se sempre
    const wash = clean ? 0 : A.planMode ? (PRESENT.has(A.tool) ? .3 : .46) : PRESENT.has(A.tool) ? 0 : .26;
    R.setScissorTest(false); R.setViewport(0, 0, W, H); present(src.texture, dep.depthTexture, {expo: w.expo, glow: useAcc && w.rt.acc.texture, vig: wash ? 0 : .22, wash}); overlays();
    const L = w.loupe; if (L) { const N = 130, z = N / 3, y = H - L.by - N; R.setScissorTest(true); R.setScissor(L.bx, y, N, N); R.setViewport(L.bx, y, N, N); present(src.texture, dep.depthTexture, {expo: w.expo, wash, reg: [(L.x - z / 2) / W, 1 - (L.y + z / 2) / H, z / W, z / H]}); cam.setViewOffset(W, H, L.x - z / 2, L.y - z / 2, z, z); overlays(); cam.clearViewOffset(); R.setScissorTest(false); R.setViewport(0, 0, W, H); }
  }
  function draw(loupe) {
    const ef = effective(); if (ef === 'esboco') { if (W3 && W3.on) leave(); return false; }
    const w = prepare(), t = now(); if (!w.on) { w.on = true; w.dirty = true; } w.loupe = loupe; const [W, H] = A.size, pr = R.getPixelRatio(), Q = q();
    if (w.tx.pending) { w.tx.step(1); if (w.tx.pending || w.dirty) A.req(); else w.tx.trim(); }
    const ck = camKey(cam) + W + 'x' + H, camMoved = ck !== w.camKey, changed = camMoved || w.dirty || !w.rt.nav;
    if (changed) {
      w.camKey = ck; w.dirty = false; w.acc = 0; still = false; restSun();
      const s = Q.nav * pr, rt = target('nav', Math.max(8, Math.round(W * s)), Math.max(8, Math.round(H * s)), NAVO); w.expo = exposure(cam);
      R.setRenderTarget(rt); R.render(w.sc, worldCam(cam)); R.setRenderTarget(null); w.frames = (w.frames | 0) + 1;
      if (camMoved) { const dt = t - lastNav; if (dt < 260) { navDt.push(dt); if (navDt.length >= 24) govern(); } else navDt.length = 0; lastNav = t; }
      cancelAnimationFrame(refineRaf); refineRaf = 0; clearTimeout(settleT); settleT = setTimeout(settle, 150);
    }
    show(!changed && w.acc >= 4 || (!changed && still)); return true;
  }
  function settle() { if (hidden || lost || !W3 || effective() === 'esboco' || !W3.on) return; if (A.ptrs > 1) { settleT = setTimeout(settle, 150); return; } cancelAnimationFrame(refineRaf); refineRaf = requestAnimationFrame(refine); }
  function refine() {
    refineRaf = 0; const w = W3; if (!w || !w.on || hidden || lost || busy || effective() === 'esboco') return; const Q = q(), N = api.samples || Q.n || 1; if (w.acc >= N) return; const t0 = now();
    const [W, H] = A.size, s = Math.min(R.getPixelRatio(), 2) * Q.still, tg = target('still', Math.max(8, Math.round(W * s)), Math.max(8, Math.round(H * s)), STO), acc = target('acc', tg.width, tg.height, {generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter});
    sample(cam, w.acc, w.acc, tg, acc, null, Q.n > 0 && w.sun.intensity > .1); w.acc++; w.lastRefine = now() - t0;
    if (w.acc >= Math.min(4, N)) { still = true; w.expo = exposure(cam); show(true); } if (w.acc < N) refineRaf = requestAnimationFrame(refine); else restSun();
  }
  // mede o intervalo entre fotogramas enquanto a vista mexe; se não chega, desce um nível (e fica assim neste aparelho)
  function govern() { const a = navDt.slice().sort((x, y) => x - y), m = a[a.length >> 1]; navDt.length = 0; api.navMs = m; if (dev.mode === 'alta' || dev.mode === 'bateria') return; if (m > 36 && level < 3) { level++; dev.level = level; saveDev(); if (level < 3) { W3.tx.scale = q().tex; W3.shadowDirty = W3.dirty = true; } else if (!chosen) { A.toast('Este aparelho fica mais leve no estilo Esboço. Podes mudar em Luz.'); A.req(); } api.emit(); } }
  function leave() { const w = W3; w.on = false; still = false; clearTimeout(settleT); clearTimeout(volT); cancelAnimationFrame(refineRaf); refineRaf = 0; freeTargets(); R.setScissorTest(false); }
  // liberta tudo o que o estilo com luz criou (passados uns segundos no Esboço)
  function dispose() {
    const w = W3; if (!w) return; leave(); w.mir.forEach(m => { for (const x of [m.a, m.b]) if (x && x.isInstancedMesh) { /* a matriz é do original */ } }); w.cs.forEach(s => { if (s.geo) s.geo.dispose(); if (s.glass) s.glass.dispose(); if (s.c.sd === s) s.c.sd = null; });
    const m = w.model.children[0]; if (m) m.geometry.dispose(); if (w.ground) w.ground.geometry.dispose(); w.P.reset(); w.tx.dispose(); for (const k in w.pass) w.pass[k].dispose(); w.quad.geometry.dispose(); w.ss.children[0].geometry.dispose(); w.skyMat.dispose(); w.edge.dispose(); if (w.env) w.env.dispose(); if (w.bg) { w.bg.dispose(); w.envC.dispose(); w.pm.dispose(); }
    w.sun.dispose(); w.lamps.forEach(p => p.dispose()); if (U.sdA.value) { U.sdA.value.dispose(); U.sdB.value.dispose(); U.sdA.value = U.sdB.value = null; } U.sdOn.value = 0; volSeq++; W3 = null;
  }

  /* ---------- imagem fora do ecrã: miniaturas, PNG e Foto ---------- */
  let busy = 0;
  const raf = () => new Promise(r => (hidden ? setTimeout(r, 16) : requestAnimationFrame(r)));
  function camFor(c, w, h) { const k = c.clone(); k.clearViewOffset(); k.aspect = w / h; k.updateProjectionMatrix(); k.updateMatrixWorld(); return k; }
  const MAXT = 1024, PAD = 48;
  // gera passo a passo (um passo por amostra e por mosaico): quem chama decide quando respirar
  function* render(c, w, h, n, out) {
    const w3 = prepare(), k = camFor(c, w, h), soften = n > 3 && w3.sun.intensity > .1; w3.tx.scale = 1; while (w3.tx.pending) { w3.tx.step(1); yield 0; } if (w3.shadowDirty) prepare();
    const expo = exposure(k), gw = Math.min(480, w), gh = Math.max(1, Math.round(gw * h / w)), gs = target('gS', gw, gh, STO), ga = target('gA', gw, gh, {generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter}); sample(k, 0, 0, gs, ga, [gw, gh, 0, 0], false);
    const nx = Math.ceil(w / MAXT), ny = Math.ceil(h / MAXT), tot = nx * ny * n; let done = 0;
    for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
      const x0 = tx * MAXT, y0 = ty * MAXT, tw = Math.min(MAXT, w - x0), th = Math.min(MAXT, h - y0), pw = tw + PAD * 2, ph = th + PAD * 2, tg = target('pS', pw, ph, STO), acc = target('pA', pw, ph, {minFilter: T.NearestFilter, magFilter: T.NearestFilter});
      for (let i = 0; i < n; i++) { sample(k, i, i, tg, acc, [w, h, x0 - PAD, y0 - PAD], soften); yield ++done / tot; }
      const fin = target('pO', tw, th, {type: T.UnsignedByteType, depthBuffer: false}); fin.viewport.set(0, 0, tw, th);
      const reg = [PAD / pw, PAD / ph, tw / pw, th / ph]; present(acc.texture, null, {to: fin, expo, glow: ga.texture, vig: .22, reg, full: [(x0 - PAD) / w, 1 - (y0 + th + PAD) / h, pw / w, ph / h]});
      const buf = new Uint8Array(tw * th * 4); R.readRenderTargetPixels(fin, 0, 0, tw, th, buf); R.setRenderTarget(null); const img = out.createImageData(tw, th), row = tw * 4; for (let y = 0; y < th; y++) img.data.set(buf.subarray((th - 1 - y) * row, (th - y) * row), y * row); out.putImageData(img, x0, y0);
    }
  }
  function finish() { if (W3) { freeTargets(['pS', 'pA', 'pO', 'gS', 'gA', 'aoP']); W3.tx.scale = q().tex; restSun(); W3.dirty = true; } A.req(); }
  function capture(w, h, o) { o = o || {}; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = render(o.cam || cam, w, h, o.samples || 6, c.getContext('2d')); busy++; try { while (!g.next().done); } finally { busy--; finish(); } return c; }
  async function photo(o) { // {w, h, cam, samples, style, progress(k), signal}
    o = o || {}; const c = document.createElement('canvas'); c.width = o.w || 1920; c.height = o.h || 1080; const old = force; if (o.style) force = o.style; else if (effective() === 'esboco') force = 'realista';
    busy++; cancelAnimationFrame(refineRaf); refineRaf = 0; if (W3) freeTargets(['nav', 'still', 'acc']);
    try { if (effective() === 'esboco') throw new Error('Este aparelho não consegue desenhar a foto realista.'); prepare(); clearTimeout(volT); if (W3.volDirty) solveVol(); for (let i = 0; i < 400 && (volBusy || W3.volDirty); i++) { if (o.signal && o.signal.aborted) return null; await new Promise(r => setTimeout(r, 25)); if (!volBusy && W3.volDirty) solveVol(); }
      const g = render(o.cam || cam, c.width, c.height, o.samples || 32, c.getContext('2d')); let t = now();
      for (;;) { const r = g.next(); if (r.done) break; if (lost) throw new Error('A placa gráfica foi reiniciada. Tenta outra vez.'); if (o.progress) o.progress(r.value || 0); if (now() - t > 24) { gl.flush(); await raf(); t = now(); } if (o.signal && o.signal.aborted) { g.return(); return null; } }
      return c;
    } finally { busy--; force = old; if (W3) W3.lightKey = ''; finish(); }
  }
  // miniaturas de projeto e «Imagem da vista»: o mesmo enquadramento de A.shot, com luz
  function shot(w, h, o) {
    if (effective() === 'esboco' || busy) return null; const k = cam.clone(); k.clearViewOffset(); k.aspect = w / h; const s = A.modelBox().getBoundingSphere(new T.Sphere()), r = Math.max(1, s.radius);
    if (o.iso) { const d = new T.Vector3(1, .8, 1.2).normalize(), vf = k.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * k.aspect); k.position.copy(s.center).addScaledVector(d, r / Math.sin(Math.min(vf, hf) / 2) * (o.pad || .8)); k.up.set(0, 1, 0); k.lookAt(s.center); k.near = Math.max(.02, k.position.distanceTo(s.center) / 500); k.far = 2000; }
    const small = o.iso ? .625 : 1, c = capture(Math.round(w * small), Math.round(h * small), {cam: k, samples: o.iso ? 4 : 12}); if (small === 1) return c; const b = document.createElement('canvas'); b.width = w; b.height = h; b.getContext('2d').drawImage(c, 0, 0, w, h); return b;
  }

  /* ---------- ligações ---------- */
  const subs = []; let dispT = 0;
  const api = root.SkretchRender = {
    hidden: null, STYLES, lat: LAT, lon: LON, gpu, soft, groundHoles: [], samples: 0,
    get style() { return S.style; }, get chosen() { return chosen; }, get effective() { return effective(); }, get exposure() { return S.ev; }, get lights() { return S.lights; },
    get sun() { return {h: S.h, day: S.day, north: S.north}; }, set sun(o) { api.set(o); }, get sunPos() { return SKY.sun({day: S.day, hour: S.h, lat: LAT, lon: LON, north: S.north}); }, times: () => SKY.times(S.day, LAT, LON),
    get quality() { return dev.mode || 'auto'; }, set quality(v) { dev.mode = v === 'auto' ? undefined : v; if (v === 'auto') { level = 0; dev.level = 0; } saveDev(); if (W3) { freeTargets(); W3.tx.scale = q().tex; W3.lamps.forEach(p => { W3.sc.remove(p); p.dispose(); }); W3.lamps = []; W3.lightKey = ''; W3.shadowDirty = W3.volDirty = true; } A.req(); api.emit(); }, get level() { return level; },
    setStyle(s, o) { if (!STYLES.includes(s)) return; S.style = s; chosen = true; if (!o || o.save !== false) persist(); clearTimeout(dispT); if (s === 'esboco') dispT = setTimeout(() => { if (effective() === 'esboco') dispose(); }, 8000); if (W3) W3.dirty = true; A.req(); api.emit(); },
    set(o) { for (const k of ['h', 'day', 'north', 'ev']) if (o && isFinite(o[k])) S[k] = +o[k]; if (o && 'lights' in o) S.lights = !!o.lights; S.north = ((S.north % 360) + 360) % 360; S.day = clamp(Math.round(S.day), 1, 365); S.h = clamp(S.h, 0, 24); if (W3) { W3.dirty = true; W3.lampsDirty = true; } chosen = chosen || S.style !== 'esboco'; persist(); A.req(); api.emit(); },
    on(f) { subs.push(f); return () => subs.splice(subs.indexOf(f), 1); }, emit() { subs.slice().forEach(f => { try { f(); } catch (e) { console.warn(e); } }); },
    capture, photo, dispose, touch() { if (W3) W3.dirty = W3.shadowDirty = true; A.req(); }, force(s) { force = s || null; if (W3) { W3.lightKey = ''; W3.dirty = true; } A.req(); }, clean(on) { clean = on ? 1 : 0; A.req(); },
    get lamps() { return W3 ? W3.lampList : []; }, get ready() { return !!W3 && W3.on && !W3.dirty && !W3.tx.pending && !volBusy && !W3.volDirty && !!W3.vol; }, get idle() { return api.ready && W3.acc >= (api.samples || q().n || 1); },
    get stats() { return {eff: effective(), level, acc: W3 ? W3.acc : 0, tex: W3 && W3.tx.stats(), mats: W3 && W3.P.stats(), mem: Object.assign({}, R.info.memory), programs: R.info.programs.length, volMs: W3 && W3.volMs, navMs: api.navMs, frames: W3 && W3.frames, vol: W3 && W3.vol && W3.vol.g.n, expo: W3 && W3.expo}; }, get _w() { return W3; }
  };
  EXT.draw = draw; EXT.shot = shot;
  EXT.onRebuild.push(o => { if (!W3) return; if (effective() === 'esboco') { W3.hasModel = false; return; } buildModel(o); });
  EXT.onTheme.push(() => { if (W3) W3.dirty = true; });
  const om = A.openModel; A.openModel = (m, o) => { om(m, o); load(); if (W3) W3.dirty = true; A.req(); api.emit(); };
  const ss = A.session.set; A.session.set = s => { ss(s); load(); if (W3) { W3.hasModel = false; W3.dirty = true; } A.req(); api.emit(); };
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (hidden) { cancelAnimationFrame(refineRaf); refineRaf = 0; clearTimeout(settleT); } else { navDt.length = 0; if (W3) W3.dirty = true; A.req(); } });
  A.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; cancelAnimationFrame(refineRaf); refineRaf = 0; clearTimeout(settleT); }, false);
  A.cv.addEventListener('webglcontextrestored', () => { lost = false; dispose(); A.rebuild(); api.emit(); }, false);
  load();
})(window);
