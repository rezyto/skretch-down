/* Skretch Down 0.4.3 — «Os meus móveis» (F4) e «Separar em desenho» (F5) da Mobília v2 (docs/mobilia/mobilia-v2.md §2.3, §7.6, §8).
   · Os teus móveis ficam no IndexedDB (store «moveis», platform/store.js) e servem em todos os projetos.
   · Catálogo: chip «Os meus móveis», cartão «Criar móvel», cartões com miniatura 3D, medidas, materiais, «Na casa ×n» e menu «⋯».
   · Menu do objeto (Mais): «Guardar nos meus móveis» e «Separar em desenho» (folha que explica o que se perde).
   · Geometria solta selecionada → «Tornar móvel» (peça livre: grupo com origem no centro da base).
   · Puxar funciona nas peças separadas (e em qualquer grupo sem medidas paramétricas): só essa peça muda, um passo de Anular.
   · Ficheiros .skretch-movel (platform/movel-file.js) e meta.lib nos .skretch exportados.
   Expõe window.MyFurniture = {list, save, remove, rename, duplicate, place, edit, export, import, open, separate, onChange}. */
(function () {
  'use strict';
  const A = window.SkretchApp, MV = window.SkretchMovel, SS = window.SkretchStore;
  if (!A || !MV || !window.THREE) return;
  const K = A.K, T3 = window.THREE, Lib = window.Library;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const NF = new Intl.NumberFormat('pt-PT', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const m2 = v => NF.format(Math.abs(v) < 5e-4 ? 0 : v);
  const buzz = ms => { try { A.buzz ? A.buzz(ms) : navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  const clone = o => JSON.parse(JSON.stringify(o));
  const raf2 = fn => requestAnimationFrame(() => requestAnimationFrame(fn));

  /* ---------------- ícones ---------------- */
  const IC = {
    star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.6-5 2.6.9-5.6-4-4 5.6-.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    variants: '<rect x="3.5" y="6" width="11" height="12" rx="2"/><path d="M17.5 8.5h1a2 2 0 0 1 2 2v5"/><path d="M8 10v4M11 10v4"/>',
    kitchen: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 11h17M12 11v9M8 7.5h0M16 7.5h0M8.5 15.5h1M14.5 15.5h1"/>',
    draw: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>',
    upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4.5 14v4.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V14"/>',
    more: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
    house: '<path d="M4 11 12 4.5l8 6.5"/><path d="M6 9.5V19h12V9.5"/>',
    place: '<path d="M12 21s-6.5-5.6-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    edit: '<path d="m14.5 4.5 5 5L9 20l-5.5.5L4 15z"/><path d="m12.5 6.5 5 5"/>',
    text: '<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
    share: '<path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M5 12v6.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12"/>',
    trash: '<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6.5 6.5l.9 13.5h9.2l.9-13.5"/><path d="M10 10.5v6M14 10.5v6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    chev: '<path d="m7 10 5 5 5-5"/>',
    sort: '<path d="M7 5v14M4 16l3 3 3-3M17 19V5M14 8l3-3 3 3"/>',
    explode: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/><path d="M13.5 3.5h7v7M3.5 13.5v7h7" stroke-dasharray="1.5 1.8"/>',
    parts: '<rect x="3.5" y="4" width="7.5" height="7" rx="1.5"/><rect x="13" y="4" width="7.5" height="7" rx="1.5"/><rect x="3.5" y="13" width="17" height="7" rx="1.5"/>',
    mesh: '<path d="m12 3.5 8 4.5v8l-8 4.5-8-4.5V8z"/><path d="m4 8 8 4.5L20 8M12 12.5v8"/>',
    keep: '<path d="M12 3.5 19 6v5.5c0 4.2-3 7.6-7 9-4-1.4-7-4.8-7-9V6z"/><path d="m8.8 12 2.3 2.3 4.3-4.6"/>',
    lose: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>',
    push: '<path d="m3.5 15.5 8.5 4.5 8.5-4.5L12 11z"/><path d="M12 14V3.5M8.8 6.7 12 3.5l3.2 3.2"/>',
    select: '<path d="M5.5 3.8 18.2 11l-5.7 1.5-2.9 5.7z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    folder: '<path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'
  };
  const svg = (k, c) => `<svg class="mf-i${c ? ' ' + c : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
  // símbolos no sprite da app (para os botões do menu do objeto, que usam <use href="#i-…">)
  (function sprite() {
    const defs = document.querySelector('svg defs'); if (!defs) return;
    const add = (id, k) => { if (document.getElementById(id)) return; const s = document.createElementNS('http://www.w3.org/2000/svg', 'symbol'); s.id = id; s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = IC[k]; defs.append(s); };
    add('i-star', 'star'); add('i-parts', 'parts');
  })();

  /* ---------------- dados ---------------- */
  let store = null, all = [], ready = false, sortBy = 'recent';
  const listeners = new Set();
  try { sortBy = localStorage.getItem('skretch.meus.sort') || 'recent'; } catch (e) {}
  const live = () => all.filter(e => !e.deletedAt);
  const byId = id => all.find(e => e.id === id) || null;
  function emit() {
    listeners.forEach(fn => { try { fn(list()); } catch (e) { console.warn(e); } });
    if (window.SkretchLibraryUI && window.SkretchLibraryUI.refresh) window.SkretchLibraryUI.refresh();
  }
  // memória (quando não há IndexedDB): a mesma interface, sem persistir
  function memStore() {
    const M = new Map();
    return {moveisList: async () => [...M.values()].sort((a, b) => b.modified - a.modified), moveisGet: async id => M.get(id) || null,
      moveisPut: async e => { M.set(e.id, e); return e; }, moveisDelete: async id => { M.delete(id); }};
  }
  async function getStore() {
    if (store) return store;
    const P = window.SkretchProjects;
    for (let i = 0; i < 60 && P && !P.ready && P.available !== false; i++) await new Promise(r => setTimeout(r, 50));
    try { const s = P && P._ && P._.store && P._.store(); if (s && s.moveisList) store = s; } catch (e) {}
    if (!store && SS) { try { store = await SS.open(); } catch (e) { store = null; } }
    if (!store || !store.moveisList) store = memStore();
    return store;
  }
  async function load() {
    const st = await getStore();
    try { all = await st.moveisList(); } catch (e) { console.warn('moveis', e); all = []; }
    // reciclagem: apagados há mais de 30 dias saem de vez
    const old = all.filter(e => e.deletedAt && Date.now() - e.deletedAt > 30 * 864e5);
    for (const e of old) { try { await st.moveisDelete(e.id); } catch (x) {} }
    all = all.filter(e => !old.includes(e));
    ready = true; emit();
    // miniaturas em falta (importados sem miniatura): fazem-se aos poucos
    setTimeout(() => all.filter(e => !e.thumb && !e.deletedAt).slice(0, 12).forEach(e => { e.thumb = thumbOf(e.def); if (e.thumb) put(e, true); }), 400);
  }
  async function put(e, quiet) {
    const st = await getStore();
    await st.moveisPut(e); if (st !== store) return e;   // (saiu-se do treino da Academia entretanto)
    const i = all.findIndex(x => x.id === e.id); if (i >= 0) all[i] = e; else all.unshift(e);
    if (!quiet) emit(); else if (window.SkretchLibraryUI) window.SkretchLibraryUI.refresh();
    return e;
  }
  // v0.5 Academia: durante uma lição os móveis guardam-se só em memória; no fim voltam os verdadeiros
  let real = null;
  function sandbox(on) {
    if (on && !real) { real = {store, all, ready}; store = memStore(); all = []; ready = true; }
    else if (!on && real) { ({store, all, ready} = real); real = null; if (!store) load(); }
    emit();
  }
  function inHouse(id) { const m = A.model || {}; let n = 0; (m.inst || []).forEach(it => { const d = m.defs && m.defs[it.def]; if (d && d.my === id) n++; }); return n; }
  function sorted() {
    const L = live();
    if (sortBy === 'name') return L.sort((a, b) => a.name.localeCompare(b.name, 'pt-PT'));
    if (sortBy === 'used') return L.sort((a, b) => (b.uses || 0) - (a.uses || 0) || b.modified - a.modified);
    return L.sort((a, b) => b.modified - a.modified);
  }
  const SORTS = {recent: 'Recentes', name: 'Nome', used: 'Mais usados'};
  const pub = e => ({id: e.id, name: e.name, cat: e.cat, base: e.base, mount: e.mount, thumb: e.thumb, created: e.created, modified: e.modified, uses: e.uses || 0,
    inHouse: inHouse(e.id), dims: MV.dims(e.def), faces: e.def.geo.f.length, v2: e.def.v === 2, tpl: e.def.tpl || null});
  function list() { return sorted().map(pub); }

  /* ---------------- miniatura 3D (igual às do catálogo: 3/4 ortográfica, luz de estúdio, sombra de contacto, fundo transparente) ---------------- */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  function matColor(f) {
    if (f.c) return f.c;
    const L = Lib && (Lib.materials || []).find(m => m.id === f.mat); if (L) return L.color;
    const FM = window.FurnMat; if (FM && FM.LIB && FM.LIB[f.mat]) return FM.LIB[f.mat].color || '#d9d4c8';
    return '#d9d4c8';
  }
  function tris(geo, linear) {
    const pos = [], nor = [], col = [], c = new T3.Color();
    (geo.f || []).forEach(f => {
      const n = K.newell(geo, f.o), {u, v} = K.basis(n);
      const p2 = i => new T3.Vector2(dot(geo.v[i], u), dot(geo.v[i], v));
      let tr; try { tr = T3.ShapeUtils.triangulateShape(f.o.map(p2), (f.h || []).map(H => H.map(p2))); } catch (e) { return; }
      const ln = Math.hypot(n[0], n[1], n[2]) || 1, nn = [n[0] / ln, n[1] / ln, n[2] / ln];
      const allV = [...f.o, ...(f.h || []).flat()];
      c.set(matColor(f)); if (linear) c.convertSRGBToLinear();
      tr.forEach(t => {
        let q = t.map(k => allV[k]); const a = geo.v[q[0]], b = geo.v[q[1]], cc = geo.v[q[2]];
        if (dot(cross(sub(b, a), sub(cc, a)), n) < 0) q = [q[0], q[2], q[1]];
        q.forEach(i => { pos.push(...geo.v[i]); nor.push(...nn); col.push(c.r, c.g, c.b); });
      });
    });
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return g;
  }
  function edges(geo) {
    const seg = [], n = new Map(), fn = (geo.f || []).map(f => K.newell(geo, f.o)), nl = v => Math.hypot(v[0], v[1], v[2]) || 1;
    (geo.f || []).forEach((f, fi) => [f.o, ...(f.h || [])].forEach(Lp => Lp.forEach((a, i) => { const b = Lp[(i + 1) % Lp.length], k = a < b ? a + '_' + b : b + '_' + a; (n.get(k) || n.set(k, []).get(k)).push(fi); })));
    n.forEach((fs, k) => { if (fs.length === 2 && Math.abs(dot(fn[fs[0]], fn[fs[1]])) / nl(fn[fs[0]]) / nl(fn[fs[1]]) > 0.97) return; const [a, b] = k.split('_').map(Number); seg.push(...geo.v[a], ...geo.v[b]); });
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(seg, 3)); return g;
  }
  let TR = null;
  function thumbOf(def, size) {
    if (!def || !def.geo || !def.geo.f || !def.geo.f.length) return null;
    size = size || 288;
    if (window.SkretchStudio && window.SkretchStudio.can) { try { return MV.cleanThumb(window.SkretchStudio.thumb(def, size)); } catch (e) { console.warn('miniatura', e); } }
    try {
      const S = size * 2;
      if (!TR) {
        const cv = document.createElement('canvas'); cv.width = cv.height = S;
        const r = new T3.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true});
        r.setPixelRatio(1); r.setSize(S, S, false); r.shadowMap.enabled = true; r.shadowMap.type = T3.PCFShadowMap;
        r.outputColorSpace = T3.SRGBColorSpace; r.toneMapping = T3.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
        const out = document.createElement('canvas'); out.width = out.height = size;
        TR = {cv, r, out, S};
      }
      if (TR.S !== S) { TR.r.setSize(S, S, false); TR.cv.width = TR.cv.height = S; TR.out.width = TR.out.height = size; TR.S = S; }
      const sc = new T3.Scene();
      sc.add(new T3.HemisphereLight(0xffffff, 0x8d8a86, 0.95 * Math.PI));
      const key = new T3.DirectionalLight(0xffffff, 1.25 * Math.PI); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 8; key.shadow.bias = -0.0006;
      sc.add(key, key.target);
      const fill = new T3.DirectionalLight(0xe9f0ff, 0.35 * Math.PI); fill.position.set(5, 2.5, 1); sc.add(fill);
      const rim = new T3.DirectionalLight(0xffffff, 0.25 * Math.PI); rim.position.set(-2, 3, -5); sc.add(rim);
      const g = tris(def.geo, true); g.computeBoundingBox(); const bb = g.boundingBox.clone();
      const mat = new T3.MeshStandardMaterial({vertexColors: true, roughness: 0.72, metalness: 0, side: T3.DoubleSide, flatShading: true});
      const mesh = new T3.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = true;
      const eg = edges(def.geo), lm = new T3.LineBasicMaterial({color: 0x23262b, transparent: true, opacity: 0.22});
      const grp = new T3.Group(); grp.add(mesh, new T3.LineSegments(eg, lm));
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, y0 = bb.min.y;
      grp.position.set(-cx, -y0, -cz); sc.add(grp); grp.updateMatrixWorld(true);
      const s = bb.getSize(new T3.Vector3()), R = Math.max(s.x, s.y, s.z, 0.05);
      const pg = new T3.PlaneGeometry(60, 60), sm = new T3.ShadowMaterial({opacity: 0.2});
      const ground = new T3.Mesh(pg, sm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
      key.position.set(-0.55 * R - 1, 3 * R + 3, 0.9 * R + 1.2); key.target.position.set(0, 0, 0);
      const sc2 = R * 1.6 + 0.3; Object.assign(key.shadow.camera, {left: -sc2, right: sc2, top: sc2, bottom: -sc2, near: 0.1, far: 12 * R + 20}); key.shadow.camera.updateProjectionMatrix();
      const dir = new T3.Vector3(0.78, 0.62, 1.15).normalize(), cam = new T3.OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
      cam.position.copy(dir.multiplyScalar(40)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
      const right = new T3.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new T3.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      let x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9; const P = g.attributes.position, v = new T3.Vector3();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(grp.matrixWorld); const a = v.dot(right), c = v.dot(up); x0 = Math.min(x0, a); x1 = Math.max(x1, a); ya = Math.min(ya, c); yb = Math.max(yb, c); }
      const half = Math.max(x1 - x0, yb - ya) / 2 / 0.8, mx = (x0 + x1) / 2, my = (ya + yb) / 2 + half * 0.02;
      Object.assign(cam, {left: mx - half, right: mx + half, top: my + half, bottom: my - half}); cam.updateProjectionMatrix();
      TR.r.setClearColor(0x000000, 0); TR.r.clear(); TR.r.render(sc, cam);
      const ctx = TR.out.getContext('2d'); ctx.clearRect(0, 0, size, size); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(TR.cv, 0, 0, size, size);
      let url = TR.out.toDataURL('image/webp', 0.86); if (!/^data:image\/webp/.test(url)) url = TR.out.toDataURL('image/png');
      g.dispose(); eg.dispose(); mat.dispose(); lm.dispose(); pg.dispose(); sm.dispose(); key.shadow.map && key.shadow.map.dispose();
      return MV.cleanThumb(url);
    } catch (e) { console.warn('miniatura', e); return null; }
  }
  // cores principais (por área) para os pontos do cartão
  function swatches(def) {
    const acc = new Map(), g = def.geo;
    g.f.forEach(f => { const n = K.newell(g, f.o), a = Math.hypot(n[0], n[1], n[2]) / 2, c = (f.mat || '') + '|' + matColor(f); acc.set(c, (acc.get(c) || 0) + a); });
    const out = [], seen = new Set();
    [...acc.entries()].sort((a, b) => b[1] - a[1]).forEach(([k]) => { const c = k.split('|')[1].toLowerCase(); if (!seen.has(c) && out.length < 3) { seen.add(c); out.push(c); } });
    return out;
  }

  /* ---------------- guardar ---------------- */
  const libItem = id => (Lib && id ? Lib.get(id) : null);
  const tplOf = def => { const id = def && typeof def.tpl === 'string' ? def.tpl.split('@')[0] : def && def.tpl && def.tpl.id; return id && window.Furn2Defs && Object.prototype.hasOwnProperty.call(window.Furn2Defs, id) ? window.Furn2Defs[id] : null; };
  function originName(def) {
    if (!def) return '';
    if (def.piece && def.piece.of) return def.piece.of;
    const t = tplOf(def); if (t && t.name) return t.name;
    const it = libItem(def.gen); return it ? it.name : '';
  }
  function mountOf(def) {
    const t = tplOf(def); if (t && t.mount) return t.mount;
    const it = libItem(def.gen); if (it && it.mount) return it.mount === 'wall' && def.box && def.box[0][1] <= 0.01 ? 'floor' : it.mount;
    return 'floor';
  }
  // definição pronta a guardar (sem id, sem ligação a uma ficha) a partir de uma definição do modelo
  function defFrom(d) { const o = clone(d); delete o.id; delete o.my; delete o.myRev; delete o.piece; return o; }
  // várias instâncias (ou as peças de um móvel separado) → uma definição só, na orientação da primeira; o mapa de peças guarda os nomes
  function mergeInsts(ids) {
    const m = A.model, its = ids.map(id => K.getInst(m, id)).filter(Boolean); if (!its.length) return null;
    const R = its[0].T.slice(); R[12] = R[13] = R[14] = 0; const Ri = K.M4.invert(R) || K.M4.identity();
    const v = [], f = [], parts = []; let name0 = null;
    its.forEach(it => {
      const g = K.instGeo(m, it.id), d = m.defs[it.def]; if (!g) return;
      const off = v.length, f0 = f.length;
      g.v.forEach(p => v.push(K.M4.applyToPoint(Ri, p)));
      g.f.forEach(F => { const o = {o: F.o.map(i => i + off), h: (F.h || []).map(L => L.map(i => i + off)), c: F.c}; if (F.mat) o.mat = F.mat; f.push(o); });
      parts.push([(d.piece && d.piece.key) || 'peca#' + parts.length, f0, f.length, (d.piece && d.piece.role) || null, d.name || 'Peça']);
      if (!name0) name0 = (d.piece && d.piece.of) || null;
    });
    const bb = K.geoBox(v), org = [(bb[0][0] + bb[1][0]) / 2, bb[0][1], (bb[0][2] + bb[1][2]) / 2];
    return {name: name0 || (its.length > 1 ? 'Conjunto' : (m.defs[its[0].def] || {}).name) || 'Móvel', cat: 'geral', geo: {v: v.map(p => sub(p, org).map(x => Math.round(x * 1e9) / 1e9)), e: [], f}, parts};
  }
  /* save({def | instId | instIds, name, cat, base, mount, thumb, link}) → ficha. Com instId, a definição do modelo fica ligada à ficha (Na casa ×n). */
  async function save(o) {
    o = o || {};
    let def = null, link = null, from = null;
    if (o.instIds && o.instIds.length > 1) def = mergeInsts(o.instIds);
    else if (o.instId || (o.instIds && o.instIds.length === 1)) {
      const id = o.instId || o.instIds[0], it = K.getInst(A.model, id), d = it && A.model.defs[it.def];
      if (!d) throw new Error('Objeto inexistente');
      if (d.piece && it.sep) {   // peça de um móvel separado: guarda o móvel inteiro (todas as peças)
        const sibs = A.model.inst.filter(x => x.sep === it.sep).map(x => x.id);
        def = mergeInsts(sibs); from = d.piece.of;
      } else { def = defFrom(d); link = d; from = originName(d); if (it.c) def.geo.f.forEach(f => { f.c = it.c; }); }
    } else if (o.def) { const r = o.def && o.def.def ? o.def.def : o.def; def = r.geo ? clone(r) : null; from = originName(r); }
    if (!def) throw new Error('Nada para guardar');
    const now = Date.now();
    const e = MV.cleanEntry({name: o.name || def.name || 'Móvel', cat: o.cat || (def.cat && def.cat !== 'grupo' && def.cat !== 'peca' ? def.cat : 'geral'),
      base: o.base != null ? o.base : from || '', mount: o.mount || mountOf(def), created: now, modified: now, def, thumb: o.thumb || null}, {newId: true});
    if (!e.thumb) e.thumb = thumbOf(e.def);
    await put(e);
    if (link && o.link !== false) { link.my = e.id; link.myRev = e.modified; try { A.save && A.save(); } catch (x) {} }
    return pub(e);
  }
  async function update(id, patch) {
    const e = byId(id); if (!e) return null;
    const n = MV.cleanEntry(Object.assign({}, e, patch, {modified: Date.now()}));
    n.id = e.id; n.created = e.created;
    if (patch.def) n.thumb = thumbOf(n.def) || e.thumb;
    await put(n); return pub(n);
  }
  const rename = (id, name) => update(id, {name});
  async function duplicate(id) {
    const e = byId(id); if (!e) return null;
    const c = MV.cleanEntry(Object.assign({}, e, {name: e.name + ' (cópia)', uses: 0, created: Date.now(), modified: Date.now()}), {newId: true});
    c.thumb = e.thumb; await put(c); return pub(c);
  }
  // apagar vai para a reciclagem (30 dias) e dá para anular
  async function remove(id, o) {
    const e = byId(id); if (!e) return false;
    e.deletedAt = Date.now(); await put(e);
    if (!(o && o.silent)) snack(`<b>${esc(e.name)}</b> apagado`, 'Anular', async () => { e.deletedAt = null; await put(e); });
    return true;
  }
  async function restore(id) { const e = byId(id); if (!e) return false; e.deletedAt = null; await put(e); return true; }

  /* ---------------- colocar ---------------- */
  function place(id) {
    const e = byId(id); if (!e || !A.EXT.lib) return false;
    const item = {id: e.id, name: e.name, cat: e.cat, mount: e.mount, params: [], myDef: clone(e.def), myRev: e.modified, build: () => ({geo: e.def.geo, cut: e.def.cut})};
    item.myDef.name = e.name;
    if (window.SkretchLibraryUI && window.SkretchLibraryUI.isOpen) window.SkretchLibraryUI.close();
    A.EXT.lib.select(item);
    A.setTool('place');
    e.uses = (e.uses || 0) + 1; put(e, true).catch(() => {});
    return true;
  }
  // «Medidas» da barra Colocar quando o objeto é um dos meus: abre o editor (se houver) em vez dos detalhes do catálogo
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('#placeEdit'); if (!b) return;
    const cur = A.EXT.lib && A.EXT.lib.cur; if (!cur || !cur.myDef) return;
    ev.stopImmediatePropagation(); ev.preventDefault(); edit(cur.id);
  }, true);

  /* ---------------- editar ---------------- */
  function editor() { const FE = window.FurnitureEditor; return FE && typeof FE.open === 'function' ? FE : null; }
  const resDef = r => { const d = r && (r.def || r); return d && d.geo && Array.isArray(d.geo.v) ? d : null; };
  function edit(id) {
    const e = byId(id); if (!e) return;
    const FE = editor(), t = tplOf(e.def), CAT = window.Furn2Catalog;
    // v1 com modelo v2 (sofá, roupeiro, mesa, cómoda, cama, estante do catálogo antigo): migra ao abrir o editor
    const mig = !t && e.def.gen && CAT && CAT.forLib ? CAT.forLib(e.def.gen, e.def.params || {}) : null;
    if (FE && (t || mig)) {
      try {
        const o = t ? {tpl: t.id, params: clone(e.def.params || {}), slots: clone(e.def.slots || {}), ov: clone(e.def.ov || {}), alt: e.def.alt ? clone(e.def.alt) : null}
          : {tpl: mig.tpl, params: mig.params, slots: mig.slots || {}, ov: {}};
        FE.open(Object.assign(o, {name: e.name, myId: mig ? null : e.id, doneLabel: 'Guardar',
          onDone: r => { const d = resDef(r); if (d) afterEdit(e, Object.assign(clone(d), {name: e.name})); }}));
        return;
      } catch (x) { console.warn('editor', x); }
    }
    infoSheet(e);
  }
  // depois de editar um dos meus: a ficha muda; os iguais na casa só mudam se a pessoa quiser (um passo de Anular)
  async function afterEdit(e, def) {
    await update(e.id, {def});
    const n = inHouse(e.id);
    if (n) snack(`<b>${esc(e.name)}</b> atualizado · ${n === 1 ? 'há 1 na casa' : 'há ' + n + ' na casa'}`, 'Atualizar na casa', () => updateHouse(e.id), null, 8000);
    else snack(`<b>${esc(e.name)}</b> atualizado`, 'Ver', openMine);
  }
  function updateHouse(id) {
    const e = byId(id), m = A.model; if (!e || !m) return 0;
    const olds = Object.keys(m.defs).filter(k => m.defs[k].my === id); if (!olds.length) return 0;
    const base = A.snapJ();
    const nid = K.defFromGeo(m, Object.assign(clone(e.def), {name: e.name}));
    m.defs[nid].my = e.id; m.defs[nid].myRev = e.modified;
    let n = 0; m.inst.forEach(it => { if (olds.includes(it.def)) { it.def = nid; n++; } });
    olds.forEach(k => { if (!m.inst.some(it => it.def === k)) delete m.defs[k]; });
    A.lastOp = null; A.commit(base); A.rebuild();
    snack(`${n === 1 ? '1 móvel atualizado' : n + ' móveis atualizados'} na casa`, 'Anular', () => A.undo());
    return n;
  }
  // ganchos do editor de móveis: «Guardar como meu móvel» e «Separar» da barra da peça
  async function saveFromEditor(pl) {
    try {
      const d = resDef(pl); if (!d) throw new Error('Nada para guardar');
      const e = await save({def: d, name: d.name, cat: d.cat});
      buzz(12); snack(`<b>${esc(e.name)}</b> guardado nos teus móveis`, 'Ver', openMine);
      return e;
    } catch (x) { snack(esc(x.message || 'Não consegui guardar'), null, null, 'warn'); return null; }
  }
  function wireEditor() {
    const FE = editor(); if (!FE || !FE.hooks) return false;
    FE.hooks.saveMine = pl => { saveFromEditor(pl); };
    FE.hooks.split = (instId, keys) => separateSheet(instId, {keys});
    return true;
  }
  // sem editor paramétrico: nome, categoria e o caminho para mudar a forma (colocar → separar → puxar)
  function infoSheet(e) {
    const d = MV.dims(e.def);
    const s = sheet({title: 'Editar móvel', sub: e.base ? 'de «' + e.base + '»' : 'Desenhado por ti'});
    const nameIn = h('input', {class: 'mf-in', value: e.name, maxlength: 60, 'aria-label': 'Nome do móvel', enterkeyhint: 'done'});
    s.body.append(h('div', {class: 'mf-hero'}, h('span', {class: 'mf-hth'}, e.thumb ? h('img', {src: e.thumb, alt: ''}) : ''),
      h('div', {class: 'mf-hdims'}, ...[['Largura', d.w], ['Fundo', d.d], ['Altura', d.h]].map(([k, v]) => h('div', null, h('span', {text: k}), h('b', {text: m2(v)}))))));
    s.body.append(h('label', {class: 'mf-lbl', text: 'Nome'}), nameIn, h('label', {class: 'mf-lbl', text: 'Categoria'}), catChips(e.cat, c => { e._cat = c; }));
    s.body.append(h('div', {class: 'mf-tip', html: svg('push') + '<span><b>Para mudar a forma</b> coloca-o na casa, toca nele › Mais › <b>Separar em desenho</b> e usa o <b>Puxar</b> nas peças. Depois guarda de novo.</span>'}));
    s.foot.append(h('button', {class: 'mf-btn sec', text: 'Cancelar', onclick: () => s.close()}),
      h('button', {class: 'mf-btn pri', text: 'Guardar', onclick: async () => { s.close(); await update(e.id, {name: nameIn.value, cat: e._cat || e.cat}); }}));
  }
  function catChips(cur, onPick) {
    const cats = (Lib && Lib.cats || []).filter(c => !['janelas', 'portas', 'rodapes'].includes(c.id)).concat([{id: 'geral', name: 'Outros'}]);
    const wrap = h('div', {class: 'mf-cats', role: 'radiogroup', 'aria-label': 'Categoria'});
    cats.forEach(c => wrap.append(h('button', {type: 'button', class: 'mf-cat' + (c.id === cur ? ' on' : ''), role: 'radio', 'aria-checked': String(c.id === cur), text: c.name,
      onclick: ev => { wrap.querySelectorAll('.mf-cat').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); }); ev.currentTarget.classList.add('on'); ev.currentTarget.setAttribute('aria-checked', 'true'); onPick(c.id); }})));
    return wrap;
  }

  /* ---------------- ficheiros ---------------- */
  function needZip() {
    if (window.fflate) return Promise.resolve(window.fflate);
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'vendor/fflate.min.js'; s.onload = () => (window.fflate ? res(window.fflate) : rej(new Error('fflate'))); s.onerror = () => rej(new Error('fflate')); document.head.append(s); });
  }
  const appVersion = () => { try { return (window.SkretchPlatform && window.SkretchPlatform.version) || null; } catch (e) { return null; } };
  const safeFile = n => String(n || 'Móvel').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 60) || 'Móvel';
  async function exportOne(id) {
    const e = byId(id); if (!e) return null;
    const F = await needZip(), u8 = await MV.pack(e, F, appVersion()), blob = new Blob([u8], {type: MV.MIME}), name = safeFile(e.name) + '.skretch-movel';
    const P = window.SkretchProjects, sf = P && P._ && P._.saveFile;
    let r;
    if (sf) r = await sf(blob, name);
    else { const u = URL.createObjectURL(blob), a = h('a', {href: u, download: name, style: 'display:none'}); document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000); r = {where: 'Transferências'}; }
    snack(`<b>${esc(e.name)}</b> exportado${r && r.where ? ' para ' + esc(r.where) : ''}`);
    return Object.assign({name, size: u8.length}, r || {});
  }
  async function importFile(file) {
    if (!file) return null;
    let e;
    try {
      if (file.size > MV.LIMITS.file) throw new Error('O ficheiro é demasiado grande (máximo 20 MB).');
      const u8 = new Uint8Array(await file.arrayBuffer());
      e = await MV.unpack(u8, await needZip());
    } catch (x) { snack(esc(x.message || 'Não deu para abrir o ficheiro.'), null, null, 'warn'); return null; }
    const have = byId(e.id);
    if (have && !have.deletedAt && JSON.stringify(have.def.geo) === JSON.stringify(e.def.geo)) { snack(`Já tens <b>${esc(have.name)}</b> nos teus móveis`, 'Colocar', () => place(have.id)); return pub(have); }
    if (have) e.id = MV.uid();
    e.modified = Date.now(); e.uses = 0; e.deletedAt = null;
    if (!e.thumb) e.thumb = thumbOf(e.def);
    await put(e);
    snack(`<b>${esc(e.name)}</b> importado`, 'Colocar', () => place(e.id));
    return pub(e);
  }
  let fileIn = null;
  function pickFile() {
    if (!fileIn) {
      fileIn = h('input', {type: 'file', hidden: true, 'aria-hidden': 'true'});
      const native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
      if (!native) fileIn.accept = '.skretch-movel,.zip,.json,application/zip,application/json,' + MV.MIME;
      fileIn.addEventListener('change', () => { const f = fileIn.files && fileIn.files[0]; fileIn.value = ''; if (f) importFile(f); });
      document.body.append(fileIn);
    }
    fileIn.click();
  }
  // projetos: os meus móveis usados vão dentro do .skretch (meta.lib)
  async function embed(json) { if (!ready) await load(); return MV.embedLib(json, id => byId(id)); }
  // ao abrir um projeto que traz móveis de outra pessoa: oferecer guardá-los
  const offered = new Set();
  function checkProjectLib() {
    const m = A.model; if (!m || !m.meta || !m.meta.lib) return;
    const fresh = MV.readLib(m).filter(e => !byId(e.id) && !offered.has(e.id)); if (!fresh.length) return;
    fresh.forEach(e => offered.add(e.id));
    snack(fresh.length === 1 ? `Este projeto traz o móvel <b>${esc(fresh[0].name)}</b>` : `Este projeto traz <b>${fresh.length} móveis</b>`, 'Guardar', async () => {
      for (const e of fresh) { e.modified = Date.now(); e.uses = 0; if (!e.thumb) e.thumb = thumbOf(e.def); await put(e, true); }
      emit(); snack(fresh.length === 1 ? `<b>${esc(fresh[0].name)}</b> guardado nos teus móveis` : `${fresh.length} móveis guardados nos teus móveis`, 'Ver', openMine);
    }, null, 7000);
  }

  /* ---------------- pequenos componentes: elemento, folha, menu, snackbar ---------------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => { if (c != null && c !== '') el.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return el;
  }
  let openSheets = 0;
  function sheet(o) {
    const scrim = h('div', {class: 'mf-scrim', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || ''});
    const panel = h('div', {class: 'mf-sheet' + (o.cls ? ' ' + o.cls : '')});
    const head = h('div', {class: 'mf-shead'}, h('div', {class: 'mf-grab'}), h('div', {class: 'mf-strow'}, h('div', {class: 'mf-stx'}, h('h2', {text: o.title || ''}), o.sub ? h('p', {text: o.sub}) : ''),
      h('button', {class: 'mf-x', 'aria-label': 'Fechar', html: svg('close'), onclick: () => close()})));
    const body = h('div', {class: 'mf-sbody'}), foot = h('div', {class: 'mf-sfoot'});
    panel.append(head, body, foot); scrim.append(panel); document.body.append(scrim);
    openSheets++; document.documentElement.classList.add('mfSheet');
    raf2(() => scrim.classList.add('in'));
    let done = false;
    function close(v) {
      if (done) return; done = true; scrim.classList.remove('in'); scrim.classList.add('out');
      setTimeout(() => { scrim.remove(); if (--openSheets <= 0) { openSheets = 0; document.documentElement.classList.remove('mfSheet'); } }, 260);
      if (o.onClose) o.onClose(v);
    }
    scrim.addEventListener('click', ev => { if (ev.target === scrim) close(); });
    // arrastar a pega para baixo fecha
    let dy = null;
    head.addEventListener('pointerdown', ev => { if (ev.target.closest('button')) return; dy = {y: ev.clientY, id: ev.pointerId}; try { head.setPointerCapture(ev.pointerId); } catch (x) {} });
    head.addEventListener('pointermove', ev => { if (!dy || ev.pointerId !== dy.id) return; const d = Math.max(0, ev.clientY - dy.y); panel.style.transform = `translateY(${d}px)`; panel.style.transition = 'none'; });
    const end = ev => { if (!dy) return; const d = Math.max(0, ev.clientY - dy.y); dy = null; panel.style.transition = ''; panel.style.transform = ''; if (d > 90) close(); };
    head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
    const onKey = ev => { if (ev.key === 'Escape' && !done) { ev.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    const o2 = o.onClose; o.onClose = v => { document.removeEventListener('keydown', onKey, true); if (o2) o2(v); };
    return {el: scrim, panel, body, foot, close};
  }
  let popEl = null;
  function closePop() { if (popEl) { const p = popEl; popEl = null; p.classList.remove('in'); setTimeout(() => p.remove(), 180); } }
  function popMenu(anchor, items, o) {
    closePop();
    const pop = popEl = h('div', {class: 'mf-pop', role: 'menu', 'aria-label': (o && o.label) || 'Opções'});
    if (o && o.head) pop.append(o.head);
    items.forEach(it => {
      if (it === '-') { pop.append(h('div', {class: 'mf-psep'})); return; }
      pop.append(h('button', {type: 'button', class: 'mf-pi' + (it.danger ? ' danger' : '') + (it.on ? ' on' : ''), role: 'menuitem', 'data-k': it.k || '',
        html: svg(it.icon) + '<span>' + esc(it.label) + '</span>' + (it.hint ? '<small>' + esc(it.hint) + '</small>' : '') + (it.on ? svg('check', 'mf-pchk') : ''),
        onclick: ev => { ev.stopPropagation(); closePop(); it.fn(); }}));
    });
    document.body.append(pop);
    const r = anchor.getBoundingClientRect(), W = pop.offsetWidth, H = pop.offsetHeight, m = 10;
    let x = Math.min(innerWidth - W - m, Math.max(m, r.right - W)), y = r.bottom + 6;
    if (y + H > innerHeight - m) y = Math.max(m, r.top - H - 6);
    pop.style.left = Math.round(x) + 'px'; pop.style.top = Math.round(y) + 'px';
    pop.style.transformOrigin = (r.right - x) + 'px ' + (y > r.top ? '0' : '100%');
    raf2(() => pop.classList.add('in'));
    setTimeout(() => { const f = pop.querySelector('.mf-pi'); if (f) f.focus({preventScroll: true}); }, 30);
    return pop;
  }
  document.addEventListener('pointerdown', ev => { if (popEl && !popEl.contains(ev.target)) { ev.stopPropagation(); closePop(); } }, true);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && popEl) { ev.stopPropagation(); closePop(); } }, true);
  let snackEl = null, snackT = 0;
  function snack(html, action, fn, kind, ms) {
    if (snackEl) snackEl.remove();
    const el = snackEl = h('div', {class: 'mf-snack' + (kind ? ' ' + kind : ''), role: 'status'}, h('span', {class: 'mf-sic', html: svg(kind === 'warn' ? 'lose' : 'check')}), h('span', {class: 'mf-stx', html}));
    if (action) el.append(h('button', {type: 'button', text: action, onclick: () => { hide(); if (fn) fn(); }}));
    document.body.append(el); raf2(() => el.classList.add('in'));
    function hide() { el.classList.remove('in'); setTimeout(() => el.remove(), 300); if (snackEl === el) snackEl = null; }
    clearTimeout(snackT); snackT = setTimeout(hide, ms || (action ? 5000 : 2800));
    return el;
  }

  /* ---------------- catálogo: secção «Os meus móveis» ---------------- */
  function openMine() { const SL = window.SkretchLibrary; if (SL && SL.open) SL.open({cat: 'meus'}); }
  function sec(title, n, extra) { return `<div class="lb-sec"><span>${esc(title)}${n != null ? `<em>${n}</em>` : ''}</span>${extra || ''}</div>`; }
  function card(e, i) {
    const d = MV.dims(e.def), n = inHouse(e.id), fresh = !n && !(e.uses) && Date.now() - e.created < 864e5 * 2;
    const sw = swatches(e.def).map(c => `<i style="background:${esc(c)}"></i>`).join('');
    return `<div class="mf-card" data-id="${esc(e.id)}" style="--i:${i || 0}">
      <button class="mf-hit" data-my="${esc(e.id)}" aria-label="Colocar ${esc(e.name)}, ${m2(d.w)} por ${m2(d.d)} por ${m2(d.h)} metros">
        <span class="mf-th">${e.thumb ? `<img src="${esc(e.thumb)}" alt="" draggable="false">` : `<span class="mf-noimg">${svg('mesh')}</span>`}</span>
        <span class="mf-meta"><b>${esc(e.name)}</b><span class="mf-dim">${m2(d.w)}<i>×</i>${m2(d.d)}<i>×</i>${m2(d.h)}</span>
        <span class="mf-from">${sw ? `<span class="mf-sw">${sw}</span>` : ''}<span>${e.base && e.base !== e.name ? 'de «' + esc(e.base) + '»' : e.base ? 'do catálogo' : 'desenhado por ti'}</span></span></span>
      </button>
      ${n ? `<span class="mf-badge">${svg('house')}Na casa ×${n}</span>` : fresh ? '<span class="mf-badge soft">Novo</span>' : ''}
      <button class="mf-more" data-my-more="${esc(e.id)}" aria-label="Opções: ${esc(e.name)}" aria-haspopup="menu">${svg('more')}</button>
    </div>`;
  }
  function createCard() {
    const o = (k, ic, t) => `<button class="mf-copt" data-create="${k}">${svg(ic)}<span>${t}</span></button>`;
    return `<div class="mf-create"><div class="mf-chead"><span class="mf-cplus">${svg('plus')}</span><span><b>Criar móvel</b><small>Fica guardado aqui e em todos os projetos</small></span></div>
      <div class="mf-copts">${o('tpl', 'variants', 'A partir de<br>um modelo')}${o('run', 'kitchen', 'Cozinha ou<br>roupeiro')}${o('draw', 'draw', 'Desenhar<br>do zero')}${o('import', 'upload', 'Importar<br>ficheiro')}</div></div>`;
  }
  const EXT = {
    id: 'meus', label: 'Os meus móveis', icon: svg('star', 'lb-i mf-star'),
    count: () => live().length,
    sub: () => { const n = live().length; return n ? `+ ${n} ${n === 1 ? 'tua' : 'tuas'}` : ''; },
    html() {
      const L = sorted();
      let s = createCard();
      s += sec('Os meus móveis', L.length || null, L.length > 1 ? `<button class="lb-link mf-sortb" data-my-sort>${esc(SORTS[sortBy] || 'Recentes')} ${svg('chev', 'lb-i')}</button>` : '');
      if (!ready) s += '<div class="mf-grid">' + '<div class="mf-card mf-skel"></div>'.repeat(2) + '</div>';
      else if (L.length) s += `<div class="mf-grid">${L.map(card).join('')}</div>`;
      else s += `<div class="mf-empty"><span class="mf-eart">${svg('star')}</span><b>Ainda não tens móveis teus</b>
        <span>Toca num móvel da casa › <b>Mais</b> › <b>Guardar nos meus móveis</b>. Ou cria um aqui em cima.</span></div>`;
      return s;
    },
    top() {
      const L = sorted(); if (!L.length) return '';
      return sec('Os meus móveis', L.length, '<button class="lb-link" data-goto="meus">Ver <svg class="lb-i" viewBox="0 0 24 24" aria-hidden="true"><path d="m10 7 5 5-5 5"/></svg></button>') +
        `<div class="lb-row">${L.slice(0, 10).map(e => `<button class="lb-mini mf-mini" data-my="${esc(e.id)}" aria-label="Colocar ${esc(e.name)}"><span class="lb-th">${e.thumb ? `<img src="${esc(e.thumb)}" alt="" class="ok" draggable="false">` : ''}</span><span>${esc(e.name)}</span></button>`).join('')}</div>`;
    },
    search(q) {
      const toks = fold(q).split(/\s+/).filter(Boolean); if (!toks.length) return '';
      const L = sorted().filter(e => { const hs = fold(e.name + ' ' + e.base + ' ' + e.cat); return toks.every(t => hs.includes(t)); });
      return L.length ? sec('Os meus móveis', L.length) + `<div class="mf-grid">${L.map(card).join('')}</div>` : '';
    }
  };
  function hookLibrary() {
    const SLU = window.SkretchLibraryUI; if (!SLU || !SLU.extend) return false;
    SLU.extend(EXT);
    const grid = $('libGrid');
    grid.addEventListener('click', ev => {
      const more = ev.target.closest('[data-my-more]'); if (more) { ev.stopPropagation(); cardMenu(more.dataset.myMore, more); return; }
      const sort = ev.target.closest('[data-my-sort]'); if (sort) { sortMenu(sort); return; }
      const cr = ev.target.closest('[data-create]'); if (cr) { buzz(6); create(cr.dataset.create); return; }
      const my = ev.target.closest('[data-my]'); if (my) { buzz(8); place(my.dataset.my); }
    });
    // toque longo num cartão meu = menu
    let lp = null;
    grid.addEventListener('pointerdown', ev => { const c = ev.target.closest('.mf-card [data-my]'); if (!c) return; lp = {x: ev.clientX, y: ev.clientY, t: setTimeout(() => { lp.fired = true; buzz(14); cardMenu(c.dataset.my, c.closest('.mf-card').querySelector('.mf-more')); }, 480)}; });
    const cancel = () => { if (lp) clearTimeout(lp.t); };
    grid.addEventListener('pointermove', ev => { if (lp && Math.hypot(ev.clientX - lp.x, ev.clientY - lp.y) > 10) cancel(); });
    grid.addEventListener('pointerup', cancel); grid.addEventListener('pointercancel', cancel);
    grid.addEventListener('click', ev => { if (lp && lp.fired && ev.target.closest('.mf-card')) { ev.stopImmediatePropagation(); ev.preventDefault(); } lp = null; }, true);
    grid.addEventListener('contextmenu', ev => { if (ev.target.closest('.mf-card')) ev.preventDefault(); });
    return true;
  }
  function cardMenu(id, anchor) {
    const e = byId(id); if (!e) return;
    const n = inHouse(id);
    const head = h('div', {class: 'mf-phead'}, h('span', {class: 'mf-pth'}, e.thumb ? h('img', {src: e.thumb, alt: ''}) : ''), h('div', null, h('b', {text: e.name}), h('small', {text: n ? 'Na casa ×' + n : e.uses ? 'Colocado ' + e.uses + (e.uses === 1 ? ' vez' : ' vezes') : 'Ainda não está nesta casa'})));
    popMenu(anchor, [
      {k: 'place', icon: 'place', label: 'Colocar', fn: () => place(id)},
      {k: 'edit', icon: 'edit', label: 'Editar', hint: editor() && (tplOf(e.def) || e.def.v === 2) ? 'medidas e peças' : 'nome e categoria', fn: () => edit(id)},
      {k: 'rename', icon: 'text', label: 'Renomear', fn: () => renameSheet(id)},
      {k: 'dup', icon: 'copy', label: 'Duplicar', fn: () => duplicate(id).then(c => c && snack(`<b>${esc(c.name)}</b> criado`))},
      {k: 'export', icon: 'share', label: 'Exportar', hint: '.skretch-movel', fn: () => exportOne(id).catch(x => snack(esc(x.message), null, null, 'warn'))},
      '-',
      {k: 'delete', icon: 'trash', label: 'Apagar', danger: true, fn: () => remove(id)}
    ], {label: 'Opções de ' + e.name, head});
  }
  function sortMenu(anchor) {
    popMenu(anchor, Object.keys(SORTS).map(k => ({k, icon: 'sort', label: SORTS[k], on: sortBy === k, fn: () => { sortBy = k; try { localStorage.setItem('skretch.meus.sort', k); } catch (e) {} emit(); }})), {label: 'Ordenar'});
  }
  function renameSheet(id) {
    const e = byId(id); if (!e) return;
    const s = sheet({title: 'Renomear', sub: 'O nome aparece no catálogo e no objeto quando o colocas', cls: 'small'});
    const inp = h('input', {class: 'mf-in', value: e.name, maxlength: 60, 'aria-label': 'Nome do móvel', enterkeyhint: 'done'});
    const ok = async () => { const v = inp.value.trim(); s.close(); if (v && v !== e.name) await rename(id, v); };
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') ok(); });
    s.body.append(inp);
    s.foot.append(h('button', {class: 'mf-btn sec', text: 'Cancelar', onclick: () => s.close()}), h('button', {class: 'mf-btn pri', text: 'Renomear', onclick: ok}));
    setTimeout(() => { inp.focus(); inp.select(); }, 280);
  }

  /* ---------------- Criar móvel ---------------- */
  let pending = null;   // modelo v1 escolhido sem editor: guarda-se sozinho quando for colocado
  function create(kind) {
    if (kind === 'import') { pickFile(); return; }
    if (kind === 'draw') { drawCoach(); return; }
    if (kind === 'run') {
      const RB = window.RunBuilder, fn = RB && (RB.open || RB.start);
      if (fn) { try { if (window.SkretchLibraryUI) window.SkretchLibraryUI.close(); fn.call(RB, {onDone: r => { const d = resDef(r); if (d) save({def: d, name: d.name || 'Cozinha'}).then(e => snack(`<b>${esc(e.name)}</b> guardado nos teus móveis`, 'Ver', openMine)); }}); return; } catch (x) { console.warn(x); } }
      templates({only: ['roupeiro', 'estante', 'armario-cozinha', 'cozinha'], title: 'Cozinha ou roupeiro', sub: 'O construtor por módulos chega em breve. Por agora, começa por um destes.'});
      return;
    }
    templates({});
  }
  function templates(o) {
    const FE = editor(), FD = window.Furn2Defs || {}, F2 = window.Furn2;
    const v2 = FE && F2 ? Object.keys(FD).map(k => FD[k]).filter(t => t && t.parts && (!o.only || o.only.some(x => t.id.includes(x)))) : [];
    const v1ids = ['sofa-3', 'sofa-chaise', 'roupeiro', 'comoda', 'cama-casal', 'mesa-jantar', 'estante', 'mesa-cabeceira', 'secretaria', 'movel-tv', 'armario-cozinha', 'banco'];
    const v1 = Lib ? (o.only ? Lib.items.filter(i => o.only.some(x => i.id.includes(x))) : v1ids.map(id => Lib.get(id)).filter(Boolean)) : [];
    const s = sheet({title: o.title || 'A partir de um modelo', sub: o.sub || (v2.length ? 'Escolhe o modelo e ajusta medidas, peças e materiais' : 'Ajusta as medidas e coloca: fica guardado nos teus móveis')});
    const grid = h('div', {class: 'mf-tgrid'});
    const tile = (name, sub, img, fn) => h('button', {type: 'button', class: 'mf-tile', onclick: () => { s.close(); fn(); }}, h('span', {class: 'mf-tth'}, img ? h('img', {src: img, alt: ''}) : ''), h('b', {text: name}), sub ? h('small', {text: sub}) : '');
    v2.forEach(t => {
      let img = null; try { img = thumbOf(F2.build(t, {}).geo, 200) || null; } catch (e) {}
      grid.append(tile(t.name, 'editável ao pormenor', img, () => { try { FE.open({tpl: t.id, params: {}, onDone: r => { const d = resDef(r); if (d) save({def: Object.assign({v: 2, tpl: t.id + '@' + (t.rev || 1)}, d), name: d.name || t.name, base: t.name}).then(e => snack(`<b>${esc(e.name)}</b> guardado nos teus móveis`, 'Ver', openMine)); }}); } catch (x) { console.warn(x); } }));
    });
    const seen = new Set(v2.map(t => t.name));
    v1.filter(it => !seen.has(it.name)).forEach(it => grid.append(tile(it.name, 'medidas à tua escolha', window.SkretchLibrary ? window.SkretchLibrary.thumbUrl(it.id) : null, () => {
      pending = {gen: it.id, name: it.name, t: Date.now(), known: new Set((A.model.inst || []).map(i => i.id))};
      const SL = window.SkretchLibrary; if (SL) { SL.open({item: it.id}); setTimeout(() => A.EXT.lib && A.EXT.lib.openItem(it), 30); }
      snack('Ajusta as medidas e toca em <b>Colocar</b>: fica guardado nos teus móveis', null, null, null, 4200);
    })));
    s.body.append(grid);
  }
  // modelo v1 a partir do «Criar móvel»: a primeira colocação guarda-se sozinha
  A.EXT.onRebuild.push(() => {
    if (!pending) return;
    if (Date.now() - pending.t > 15 * 60e3) { pending = null; return; }
    const m = A.model, it = (m.inst || []).find(i => !pending.known.has(i.id) && m.defs[i.def] && m.defs[i.def].gen === pending.gen);
    if (!it) return;
    const p = pending; pending = null;
    setTimeout(() => save({instId: it.id, name: p.name}).then(e => snack(`<b>${esc(e.name)}</b> guardado nos teus móveis`, 'Ver', openMine)).catch(() => {}), 0);
  });
  function drawCoach() {
    if (window.SkretchLibraryUI) window.SkretchLibraryUI.close();
    document.querySelectorAll('.mf-coach').forEach(c => c.remove());
    const steps = [['draw', 'Desenha a base', 'Retângulo no chão (ou em cima de outra peça)'], ['push', 'Dá-lhe altura', 'Puxar: toca na face e escreve a medida'], ['select', 'Seleciona e guarda', 'Selecionar as faces › «Tornar móvel»']];
    const el = h('div', {class: 'mf-coach', role: 'dialog', 'aria-label': 'Desenhar um móvel'},
      h('div', {class: 'mf-chd'}, h('b', {text: 'Desenhar um móvel'}), h('button', {class: 'mf-x', 'aria-label': 'Fechar', html: svg('close'), onclick: () => el.remove()})),
      h('ol', null, ...steps.map(([ic, t, s], i) => h('li', null, h('span', {class: 'mf-cn', text: String(i + 1)}), h('span', null, h('b', {text: t}), h('small', {text: s}))))));
    document.body.append(el); raf2(() => el.classList.add('in'));
    A.setTool('rect');
    setTimeout(() => { if (el.isConnected) { el.classList.remove('in'); setTimeout(() => el.remove(), 300); } }, 20000);
  }

  /* ---------------- geometria selecionada → «Tornar móvel» (peça livre) ---------------- */
  const pill = h('div', {class: 'mf-pill', role: 'toolbar', 'aria-label': 'Seleção'},
    h('span', {class: 'mf-pn', id: 'mfPillN'}),
    h('button', {type: 'button', class: 'mf-pb', id: 'mfPillAll', html: svg('link') + '<span>Ligadas</span>', title: 'Selecionar todas as faces ligadas', onclick: () => selectConnected()}),
    h('button', {type: 'button', class: 'mf-pb pri', id: 'mfPillMake', html: svg('star') + '<span>Tornar móvel</span>', onclick: () => makeSheet()}));
  document.body.append(pill);
  let pillKey = '';
  function updPill() {
    const n = A.sel && A.sel.f ? A.sel.f.size : 0, on = n > 0 && A.tool === 'select' && !A.st && !(A.EXT.wallSel && A.EXT.wallSel()) && !document.querySelector('.mf-scrim');
    const k = on + ':' + n;
    if (k === pillKey) return; pillKey = k;
    pill.classList.toggle('show', on);
    if (on) {
      $('mfPillN').textContent = n + (n === 1 ? ' face' : ' faces');
      const b = $('bottom'), r = b && b.getBoundingClientRect();
      pill.style.bottom = r && r.height && document.documentElement.dataset.lay === 'dock' ? Math.round(innerHeight - r.top + 12) + 'px' : '';
    }
  }
  A.EXT.onFrame.push(updPill);
  function selectConnected() {
    const m = A.model, S = A.sel.f; if (!S.size) return;
    const byV = new Map(); m.f.forEach((f, fi) => [f.o, ...(f.h || [])].forEach(L => L.forEach(v => { (byV.get(v) || byV.set(v, []).get(v)).push(fi); })));
    const q = [...S], seen = new Set(q);
    while (q.length) { const fi = q.pop(); const f = m.f[fi]; if (!f) continue; [f.o, ...(f.h || [])].forEach(L => L.forEach(v => (byV.get(v) || []).forEach(g => { if (!seen.has(g)) { seen.add(g); q.push(g); } }))); }
    // não apanhar a casa inteira: faces ligadas a paredes/chão ficam de fora se a seleção começou numa peça solta
    seen.forEach(fi => S.add(fi)); A.drawSel(); A.req(); pillKey = ''; buzz(8);
    A.hint(S.size + ' faces selecionadas');
  }
  function makeSheet() {
    const faces = [...A.sel.f]; if (!faces.length) return;
    const m = A.model, vs = new Set(); faces.forEach(fi => { const f = m.f[fi]; if (f) [f.o, ...(f.h || [])].forEach(L => L.forEach(v => vs.add(v))); });
    const bb = K.geoBox([...vs].map(i => m.v[i])), d = {w: bb[1][0] - bb[0][0], d: bb[1][2] - bb[0][2], h: bb[1][1] - bb[0][1]};
    const geo = {v: m.v, f: faces.map(fi => m.f[fi])};
    const img = thumbOf({geo}, 200);
    const s = sheet({title: 'Tornar móvel', sub: 'As faces selecionadas passam a um móvel teu, que podes pôr em qualquer projeto'});
    let cat = 'geral';
    const nameIn = h('input', {class: 'mf-in', value: 'O meu móvel', maxlength: 60, 'aria-label': 'Nome do móvel', enterkeyhint: 'done'});
    s.body.append(h('div', {class: 'mf-hero'}, h('span', {class: 'mf-hth'}, img ? h('img', {src: img, alt: ''}) : ''),
      h('div', {class: 'mf-hdims'}, ...[['Largura', d.w], ['Fundo', d.d], ['Altura', d.h]].map(([k, v]) => h('div', null, h('span', {text: k}), h('b', {text: m2(v)}))))));
    s.body.append(h('label', {class: 'mf-lbl', text: 'Nome'}), nameIn, h('label', {class: 'mf-lbl', text: 'Categoria'}), catChips(cat, c => { cat = c; }));
    s.body.append(h('div', {class: 'mf-tip', html: svg('keep') + `<span>A origem fica no <b>centro da base</b>: o móvel assenta no chão ou encosta à parede ao colocar. ${faces.length} ${faces.length === 1 ? 'face' : 'faces'}.</span>`}));
    s.foot.append(h('button', {class: 'mf-btn sec', text: 'Cancelar', onclick: () => s.close()}),
      h('button', {class: 'mf-btn pri', id: 'mfMakeOk', text: 'Tornar móvel', onclick: async () => {
        s.close();
        const name = MV.safeParse(JSON.stringify(nameIn.value.trim() || 'O meu móvel'));
        const base = A.snapJ();
        const iid = K.groupFromFaces(A.model, faces, name);
        if (!iid) { A.toast('Não consegui agrupar estas faces'); return; }
        const it = K.getInst(A.model, iid), def = A.model.defs[it.def]; def.cat = cat;
        A.lastOp = null; A.commit(base); A.rebuild();
        const e = await save({instId: iid, name, cat, base: '', mount: 'floor'});
        snack(`<b>${esc(e.name)}</b> guardado nos teus móveis`, 'Ver', openMine);
      }}));
  }

  /* ---------------- menu do objeto: «Guardar nos meus móveis» e «Separar em desenho» ---------------- */
  const FS = () => window.SkretchFeatures;
  const selIds = () => { try { return FS() ? FS().selected() : []; } catch (e) { return []; } };
  function instMenu() {
    const more = $('instMore'); if (!more || $('instSaveMy')) return;
    const mk = (id, icon, label, fn) => { const b = h('button', {class: 'mi', id, role: 'menuitem', type: 'button', html: `<svg class="i" aria-hidden="true"><use href="#${icon}"/></svg><span>${label}</span>`}); b.addEventListener('click', fn); return b; };
    const saveB = mk('instSaveMy', 'i-star', 'Guardar nos meus móveis', () => { $('instBar').classList.remove('more'); saveSelected(); });
    const sepB = mk('instSeparate', 'i-parts', 'Separar em desenho', () => { $('instBar').classList.remove('more'); const ids = selIds(); if (ids.length === 1) separateSheet(ids[0]); });
    more.prepend(saveB, sepB);
    // o antigo «Separar em geometria» passa a ser uma das opções da folha «Separar em desenho»
    const old = $('instExplode'); if (old) old.style.display = 'none';
    // mostrar só o que faz sentido para a seleção (antes de o menu abrir)
    document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#instMoreBtn')) updInstMenu(); }, true);
  }
  function updInstMenu() {
    const ids = selIds(), m = A.model, it = ids.length === 1 ? K.getInst(m, ids[0]) : null, d = it && m.defs[it.def];
    const sep = $('instSeparate'), sv = $('instSaveMy');
    if (sv) { sv.style.display = ids.length ? '' : 'none'; sv.querySelector('span').textContent = ids.length > 1 ? 'Guardar os ' + ids.length + ' como um móvel' : d && d.piece && it.sep ? 'Guardar o móvel inteiro' : 'Guardar nos meus móveis'; }
    if (sep) { const n = d ? K.partsOf(d).length : 0; sep.style.display = d && (n > 1 || d.gen || d.tpl) && !d.cut ? '' : 'none'; }
  }
  async function saveSelected() {
    const ids = selIds(); if (!ids.length) return;
    const m = A.model, it = K.getInst(m, ids[0]), d = it && m.defs[it.def];
    if (ids.length === 1 && d && d.my && byId(d.my) && !byId(d.my).deletedAt && d.myRev === byId(d.my).modified) { const e = byId(d.my); snack(`<b>${esc(e.name)}</b> já está nos teus móveis`, 'Ver', openMine); return; }
    try {
      const e = await save(ids.length > 1 ? {instIds: ids} : {instId: ids[0]});
      buzz(12); snack(`<b>${esc(e.name)}</b> guardado nos teus móveis`, 'Ver', openMine);
    } catch (x) { snack(esc(x.message || 'Não consegui guardar'), null, null, 'warn'); }
  }
  // nomes das peças a partir do modelo v2 (se o motor estiver carregado)
  function partNames(def) {
    const t = tplOf(def); if (!t) return null;
    const idx = new Map(); (function walk(L) { (L || []).forEach(p => { if (p.id && p.name) idx.set(p.id, p.name); walk(p.parts); }); })(t.parts);
    // «col#2/porta#0» → «Porta 1 · Coluna 3» (as portas de colunas diferentes não ficam todas «Porta 1»)
    return key => {
      const segs = String(key).split('/').map(x => /^(.*?)(?:#(\d+))?$/.exec(x)), last = segs.pop(), n = idx.get(last[1]); if (!n) return null;
      const up = segs.filter(m => m[2] != null && idx.get(m[1])).map(m => idx.get(m[1]) + ' ' + (+m[2] + 1));
      return n + (last[2] != null ? ' ' + (+last[2] + 1) : '') + (up.length ? ' · ' + up.reverse().join(' · ') : '');
    };
  }
  function separateSheet(instId, so) {
    so = so || {};
    const m = A.model, it = K.getInst(m, instId), d = it && m.defs[it.def]; if (!d) return;
    const parts = K.partsOf(d), np = parts.length, img = thumbOf(d, 200);
    const linked = d.my && byId(d.my) && !byId(d.my).deletedAt;
    let level = 'parts', keep = !linked;
    const s = sheet({title: 'Separar em desenho', sub: 'Para mudar a forma à mão: puxar uma porta, apagar uma prateleira, mover uma peça', cls: 'sep'});
    s.body.append(h('div', {class: 'mf-sobj'}, h('span', {class: 'mf-hth'}, img ? h('img', {src: img, alt: ''}) : ''), h('div', null, h('b', {text: d.name || 'Móvel'}), h('small', {text: np + (np === 1 ? ' peça' : ' peças') + ' · ' + d.geo.f.length + ' faces'}))));
    const opt = (k, icon, title, sub) => h('button', {type: 'button', class: 'mf-opt' + (level === k ? ' on' : ''), role: 'radio', 'aria-checked': String(level === k), 'data-k': k,
      onclick: () => { level = k; s.body.querySelectorAll('.mf-opt').forEach(b => { const on = b.dataset.k === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); updLists(); }},
      h('span', {class: 'mf-oic', html: svg(icon)}), h('span', {class: 'mf-otx'}, h('b', {text: title}), h('small', {text: sub})), h('span', {class: 'mf-rd'}));
    s.body.append(h('div', {class: 'mf-opts', role: 'radiogroup', 'aria-label': 'Como separar'},
      opt('parts', 'parts', 'Em peças', `${np} grupos com nome e material · recomendado`),
      opt('mesh', 'mesh', 'Em geometria solta', 'Faces pegajosas, como qualquer desenho')));
    const lists = h('div', {class: 'mf-kl'});
    function updLists() {
      const keepL = level === 'parts' ? ['Forma exata', 'Material de cada face', 'Nomes das peças'] : ['Forma exata', 'Material de cada face'];
      const loseL = level === 'parts' ? ['Medidas editáveis e fórmulas', 'Materiais por ranhura (mudar «frentes» muda todas)'] : ['Medidas editáveis e fórmulas', 'Grupos e nomes das peças'];
      lists.innerHTML = `<div class="mf-k keep"><b>${svg('keep')}Mantém</b>${keepL.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="mf-k lose"><b>${svg('lose')}Perde</b>${loseL.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    }
    updLists(); s.body.append(lists);
    const tg = h('button', {type: 'button', class: 'mf-tog' + (keep ? ' on' : ''), role: 'switch', 'aria-checked': String(keep), id: 'mfKeep',
      onclick: () => { keep = !keep; tg.classList.toggle('on', keep); tg.setAttribute('aria-checked', String(keep)); }},
      h('span', {class: 'mf-ttx'}, h('b', {text: 'Guardar uma cópia editável'}), h('small', {text: linked ? 'Já está nos teus móveis' : 'Fica em «Os meus móveis», com as medidas'})), h('span', {class: 'mf-sw2'}));
    s.body.append(tg);
    s.foot.append(h('button', {class: 'mf-btn sec', text: 'Cancelar', onclick: () => s.close()}),
      h('button', {class: 'mf-btn pri', id: 'mfSepOk', text: 'Separar', onclick: async () => { s.close(); await separate(instId, {level, keep, keys: so.keys}); }}));
  }
  async function separate(instId, o) {
    o = o || {};
    const m = A.model, it = K.getInst(m, instId), d = it && m.defs[it.def]; if (!d) return null;
    const T0 = it.T.slice();
    const base = A.snapJ();   // antes de tudo: Anular volta exatamente ao modelo de antes (igual ao byte)
    if (o.keep) { try { await save({instId, link: true}); } catch (x) { console.warn(x); } }
    const names = partNames(d);
    let ids;
    if (o.level === 'mesh') { ids = K.explode(A.model, instId) ? [] : null; }
    else ids = K.explodeToGroups(A.model, instId, {names: names || undefined});
    if (!ids) { A.toast('Não consegui separar este objeto'); return null; }
    A.lastOp = null; A.commit(base); A.rebuild();
    // vindo do editor (peça escolhida → Separar): fica selecionada a peça, pronta para Puxar/Mover
    const want = o.keys && o.keys.length && ids.length ? ids.filter(nid => { const x = K.getInst(A.model, nid), dd = x && A.model.defs[x.def]; return dd && dd.piece && o.keys.includes(dd.piece.key); }) : [];
    try {
      if (want.length && FS() && FS().selectMany) {
        FS().selectMany(want);
        // enquadrar as peças vistas de frente do móvel (a vista de antes podia estar atrás de uma parede)
        const box = new T3.Box3(); want.forEach(nid => { const x = K.getInst(A.model, nid), dd = x && A.model.defs[x.def]; if (!dd || !dd.box) return; for (let i = 0; i < 8; i++) box.expandByPoint(new T3.Vector3(...K.M4.applyToPoint(x.T, [dd.box[i & 1][0], dd.box[(i >> 1) & 1][1], dd.box[(i >> 2) & 1][2]]))); });
        const fz = [T0[8], T0[10]], fl = Math.hypot(fz[0], fz[1]) || 1;
        if (!box.isEmpty() && A.fitBox) A.fitBox(box.expandByScalar(0.5), new T3.Vector3(fz[0] / fl * 0.55, 1.5, fz[1] / fl * 0.55).normalize());
      } else if (FS()) FS().clearSel();
    } catch (x) { console.warn(x); }
    buzz(14);
    snack(o.level === 'mesh' ? 'Separado: agora é geometria solta' : `Separado em <b>${ids.length} ${ids.length === 1 ? 'peça' : 'peças'}</b> · usa o <b>Puxar</b> numa peça`, 'Anular', () => A.undo(), null, 6000);
    return ids;
  }

  /* ---------------- Puxar numa peça (grupo) ---------------- */
  const rc = new T3.Raycaster();
  function pickInstFace(x, y) {
    const R = A.cv.getBoundingClientRect();
    rc.setFromCamera({x: (x - R.left) / R.width * 2 - 1, y: -(y - R.top) / R.height * 2 + 1}, A.camera);
    const meshes = []; A.scene.traverse(o => { if (o.isMesh && o.userData && o.userData.inst && o.visible) meshes.push(o); });
    const hit = rc.intersectObjects(meshes, false)[0]; if (!hit || !hit.face) return null;
    const fh = A.hitFace(x, y); if (fh && fh.dist < hit.distance - 1e-6) return null;   // geometria solta à frente
    const it = K.getInst(A.model, hit.object.userData.inst), d = it && A.model.defs[it.def]; if (!d) return null;
    const Ti = K.M4.invert(it.T); if (!Ti) return null;
    const pW = [hit.point.x, hit.point.y, hit.point.z], nW = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    const pL = K.M4.applyToPoint(Ti, pW); let nL = K.M4.applyToDir(Ti, [nW.x, nW.y, nW.z]); const l = Math.hypot(...nL) || 1; nL = nL.map(c => c / l);
    let fi = K.defFaceAt(d, pL, nL); if (fi < 0) fi = K.defFaceAt(d, pL, nL.map(c => -c));
    if (fi < 0) return null;
    const fn = K.newell(d.geo, d.geo.f[fi].o), nw = K.M4.applyToDir(it.T, fn), ln = Math.hypot(...nw) || 1;
    return {it, d, fi, p: pW, n: nw.map(c => c / ln)};
  }
  const editableGroup = d => !d.gen && !d.tpl && !d.cut;
  A.EXT.downHooks.push((tool, x, y) => {
    if (tool !== 'push') return false;
    if (A.st && A.st.kind === 'pushInst') { pushCommit(A.st.d); return true; }
    if (A.st) return false;
    const pk = pickInstFace(x, y); if (!pk) return false;
    if (pk.d.cut) return false;   // portas e janelas: o Puxar normal (paredes) continua
    if (!editableGroup(pk.d)) { A.toast('Para puxar as faces deste móvel: toca nele › Mais › Separar em desenho'); return true; }
    const base = A.snapJ();
    // definição partilhada por outras instâncias: esta passa a ter a sua (antes da pré-visualização, para não criar uma a cada movimento)
    if (A.model.inst.some(o => o !== pk.it && o.def === pk.it.def)) { const nid = K.defFromGeo(A.model, Object.assign(clone(pk.d), {id: undefined})); const nd = A.model.defs[nid]; if (pk.d.piece) nd.piece = clone(pk.d.piece); pk.it.def = nid; }
    const def = A.model.defs[pk.it.def];
    const ray = A.setRay(x, y);
    A.st = {kind: 'pushInst', base, id: pk.it.id, defId: pk.it.def, geo0: clone(def.geo), box0: clone(def.box), fi: pk.fi, p0: pk.p, n: pk.n, s0: A.closestOnLine(ray, pk.p, pk.n), y0: y, d: 0};
    A.hint('Arrasta, toca para terminar, ou escreve a distância'); A.vlabel('ex. 0,05');
    return true;
  });
  function pushApply(d) {
    const s = A.st, def = A.model.defs[s.defId]; if (!def) return;
    def.geo = clone(s.geo0); def.box = clone(s.box0);
    if (Math.abs(d) > 1e-6) { const r = K.pushPullInst(A.model, s.id, s.fi, d); s.res = r; }
    s.ad = d; A.rebuild();
  }
  A.EXT.moveHooks.push((tool, x, y) => {
    const s = A.st; if (!s || s.kind !== 'pushInst') return false;
    const sp = A.closestOnLine(A.setRay(x, y), s.p0, s.n);
    let d = sp == null || s.s0 == null ? (s.y0 - y) / A.pxPerM(s.p0) : sp - s.s0;
    d = A.roundTo(d, A.stepAt(s.p0));
    A.clearFx(); A.fxLine(s.p0, s.p0.map((c, k) => c + s.n[k] * d), 0x1a6fe0, true);
    if (Math.abs(d - s.d) > 1e-9) { s.d = d; const s0 = s; A.preview(() => { if (A.st === s0) pushApply(s0.d); }); }
    A.vlabel(A.fmt(d)); A.chip(x, y, A.fmt(d) + ' m'); A.req();
    return true;
  });
  function pushCommit(d) {
    const s = A.st; if (!s) return;
    if (A.flushPreview) try { A.flushPreview(); } catch (e) {}
    A.st = null; A.chip(0, 0, ''); A.clearFx();
    if (Math.abs(d) < 1e-6) { A.model = JSON.parse(s.base); A.rebuild(); A.hint('Toca numa face para a puxar'); A.vlabel(); return; }
    const def = A.model.defs[s.defId]; def.geo = clone(s.geo0); def.box = clone(s.box0);
    const r = K.pushPullInst(A.model, s.id, s.fi, d);
    if (!r || !r.ok) { A.model = JSON.parse(s.base); A.rebuild(); A.toast('Não deu para puxar esta face'); return; }
    A.lastOp = {type: 'pushInst', base: s.base, id: s.id, defId: s.defId, geo0: s.geo0, box0: s.box0, fi: s.fi, sign: Math.sign(d) || 1};
    A.commit(s.base); A.rebuild(); A.hint('Feito. Escreve outro valor para corrigir'); A.vlabel(A.fmt(d));
  }
  A.registerTool({id: 'pushInst', label: 'Distância', anchor: () => A.st && A.st.p0,
    up() { const s = A.st; if (s && Math.abs(s.d) > 1e-6) pushCommit(s.d); },
    value(nums) { const s = A.st; pushCommit(nums[0] * (Math.sign(s.d) || 1)); },
    revalue(nums, L0) {
      A.model = JSON.parse(L0.base); const def = A.model.defs[L0.defId]; if (!def) return;
      def.geo = clone(L0.geo0); def.box = clone(L0.box0);
      const it = K.getInst(A.model, L0.id); if (it) it.def = L0.defId;
      const r = K.pushPullInst(A.model, L0.id, L0.fi, nums[0] * L0.sign);
      if (!r || !r.ok) { A.model = JSON.parse(L0.base); A.rebuild(); return; }
      A.lastOp = Object.assign({}, L0); A.commit(L0.base); A.rebuild();
    }});

  /* ---------------- arranque ---------------- */
  function start() {
    hookLibrary() || setTimeout(hookLibrary, 0);
    instMenu();
    wireEditor() || setTimeout(wireEditor, 0);
    load().catch(e => console.warn('moveis', e));
    const P = window.SkretchProjects;
    if (P && P.onChange) P.onChange(why => { if (why === 'open' || why === 'ready') setTimeout(checkProjectLib, 300); if (why === 'open' && window.SkretchLibraryUI) window.SkretchLibraryUI.refresh(); });
    setTimeout(checkProjectLib, 1500);
  }
  start();

  window.MyFurniture = {
    list: async () => { if (!ready) await load(); return list(); },
    get: id => { const e = byId(id); return e && !e.deletedAt ? Object.assign(pub(e), {def: clone(e.def)}) : null; },
    save, remove, restore, rename, duplicate, place, edit, update, updateHouse,
    export: exportOne, import: importFile, pickFile, open: openMine, separate, separateSheet,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    thumb: (def, size) => thumbOf(def, size),
    get ready() { return ready; },
    _sandbox: sandbox, _embed: embed, _selectConnected: selectConnected, _makeSheet: makeSheet
  };
})();
