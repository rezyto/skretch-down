/* Skretch Down — Mobília v2 F3: construtor de corridas (cozinha, roupeiro, estante).
   Fluxo em 3 passos (Parede → Módulos → Acabamentos) por cima da cena principal: a câmara enquadra a parede, a
   corrida aparece ao vivo com materiais reais (PBR + texturas procedimentais), os módulos estão numa faixa à escala
   (tocar = escolher, arrastar = reordenar, com o dedo ou a S Pen), «3,00 de 3,00 m · sem folgas» com remate
   automático, paleta com miniaturas 3D reais e interruptores de bancada/superiores/rodapé com amostras.
   Concluir grava a corrida como componentes v2 (um passo de anular). Tocar num móvel da corrida → «Editar cozinha».
   Quando uma parede muda (mexer, esticar), as corridas presas a ela voltam a calcular-se (Runs.refresh).
   Entradas: catálogo («Construir»), menu da parede selecionada, window.RunBuilder.open(type, {fi|anchor|instId}). */
(function () {
  'use strict';
  const A = window.SkretchApp, R = window.Runs, F2 = window.Furn2, FM = window.FurnMat;
  if (!A || !R || !F2) return;
  const THREE = A.THREE, K = A.K;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const m2 = v => (Math.round(v * 100) / 100).toFixed(2).replace('.', ',');
  const cm = v => String(Math.round(v * 100));
  const clone = o => JSON.parse(JSON.stringify(o));
  const buzz = ms => { try { A.buzz && A.buzz(ms); } catch (e) {} };
  const TYPE_NAME = {cozinha: 'Cozinha', roupeiro: 'Roupeiro', estante: 'Estante'};
  const STEP_NAME = {cozinha: ['Parede', 'Módulos', 'Acabamentos'], roupeiro: ['Parede', 'Corpos', 'Acabamentos'], estante: ['Parede', 'Colunas', 'Acabamentos']};
  const STEPS = ['parede', 'modulos', 'acab'];

  /* ------------------------------------------------------------------ ícones (24×24, traço) */
  const IC = {
    back: '<path d="m14.5 5-7 7 7 7"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
    swap: '<path d="M7 7h12l-3-3M17 17H5l3 3"/>', trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1 1 0 0 1 1-1h9"/>',
    left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>', edit: '<path d="M5 19h4L19 9l-4-4L5 15z"/>', eye: '<path d="M3 3l18 18M10.6 6.2A9 9 0 0 1 21 12a12 12 0 0 1-2.4 3.2M6.3 7.5A12 12 0 0 0 3 12s3 6 9 6a8.6 8.6 0 0 0 3.6-.8"/>',
    hanger: '<path d="M12 7a2 2 0 1 1 2-2M12 7v1.5L3.5 15h17L12 8.5"/>', warn: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17v.5"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    wall: '<path d="M3 20V6h18v14"/><path d="M3 10h18M3 15h18M8 6v4M15 6v4M11 10v5M6 15v5M17 15v5"/>',
    door1: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M15 10v4"/>', door2: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M10 10v4M14 10v4"/>',
    drawer: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 10h14M5 16h14M10 7h4M10 13h4M10 18.5h4"/>', drawer2: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 12h14M10 7.5h4M10 16.5h4"/>',
    drawer4: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 8h14M5 12.5h14M5 17h14M10 5.5h4M10 10h4M10 15h4M10 19h4"/>',
    oven: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 7h14"/><rect x="7.5" y="9.5" width="9" height="7" rx="1"/><path d="M8 5h1M11 5h1"/>',
    sink: '<path d="M4 10h16M6 10v3a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3v-3M14 10V5h-3"/><path d="M8 19h8"/>', sink2: '<path d="M3 10h18M5 10v3a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-3M12 10v3a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-3M12 10V5h-2"/>',
    dish: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 7h14M8 5h1"/><circle cx="12" cy="14" r="3.5"/>',
    washer: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 7h14"/><circle cx="12" cy="14" r="4"/>', corner: '<path d="M4 4h16v16H11V11H4z"/><path d="M14 14v3"/>',
    fridge: '<rect x="6" y="2.5" width="12" height="19" rx="1.2"/><path d="M6 10h12M15 5.5v2.5M15 12.5v3"/>', fridge2: '<rect x="4" y="2.5" width="16" height="19" rx="1.2"/><path d="M12 2.5v19M10 9v4M14 9v4"/>',
    tallOven: '<rect x="6" y="2.5" width="12" height="19" rx="1"/><path d="M6 7h12M6 12.5h12M6 16.5h12"/><rect x="8" y="8" width="8" height="3.5" rx=".5"/>', pantry: '<rect x="6" y="2.5" width="12" height="19" rx="1"/><path d="M6 12h12M15 6v3M15 14.5v3"/>',
    filler: '<path d="M10 3h4v18h-4z"/>', hood: '<path d="M10 3h4v7l6 4H4l6-4z"/><path d="M4 14v2h16v-2"/>',
    ward: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M12 3v18M10 11v3M14 11v3"/>', bookcase: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 8h14M5 13h14M5 18h14M8 5v3M10 5v3M14 10v3"/>',
    hang: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M4 7h16M7 9h10M10 9v9M12 9v10M14 9v8"/>', hang2: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M7 6h10M7 13h10M4 12h16M9 6v5M12 6v5M15 6v4M9 13v5M12 13v6M15 13v5"/>',
    shelves: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M4 7.5h16M4 12h16M4 16.5h16"/>', drawers: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M4 8h16M4 13h16M4 16h16M4 18.5h16M10 14.5h4M10 17.2h4M10 19.8h4"/>',
    shoes: '<rect x="4" y="3" width="16" height="18" rx="1"/><path d="M4 9l16-2M4 14l16-2M4 19l16-2"/>',
    linear: '<path d="M3 6h18v5H3z"/>', shapeL: '<path d="M3 4h18v5H8v11H3z"/>', shapeU: '<path d="M3 4h18v16h-5V9H8v11H3z"/>', island: '<path d="M3 4h18v5H3zM7 14h10v5H7z"/>',
    win: '<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M12 5v14M5 12h14"/>'
  };
  const svg = (k, cls) => `<svg class="rb-i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || IC.door1}</svg>`;
  const iconOf = (type, m) => {
    if (type === 'roupeiro') return m.type === 'filler' ? 'filler' : (R.INTERIOR[m.int || 'cabide'] || {}).icon || 'ward';
    if (type === 'estante') return m.type === 'filler' ? 'filler' : 'bookcase';
    return (R.MOD[m.type] || {}).icon || 'door1';
  };
  const catOf = type => R.CATALOG[type];
  const modName = (type, m) => type === 'roupeiro' && m.type === 'corpo' ? (R.INTERIOR[m.int || 'cabide'] || {}).name : type === 'estante' && m.type === 'coluna' ? 'Coluna · ' + (m.nPr == null ? 4 : m.nPr) + ' prat.' : (catOf(type)[m.type] || {}).name || m.type;

  /* ------------------------------------------------------------------ estado */
  let S = null;            // sessão aberta
  let root = null, tagLayer = null, sheet = null, body = null;
  const prevGroup = new THREE.Group(); prevGroup.name = 'runBuilderPreview'; prevGroup.visible = false; A.scene.add(prevGroup);

  /* ------------------------------------------------------------------ materiais e geometria da pré-visualização */
  let envTex = null;
  function env() {
    if (envTex) return envTex;
    try {
      const sc = new THREE.Scene();
      const room = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({color: 0xaeb2ba, side: THREE.BackSide})); room.position.y = 2.5; sc.add(room);
      const sb = (w, h, x, y, z, i, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(i, i, i), side: THREE.DoubleSide})); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); sc.add(m); };
      sb(5, 2.5, 0, 5.4, 0, 3.2, 0, Math.PI / 2); sb(2.5, 3, -5.8, 2.5, 1, 2.2, Math.PI / 2); sb(3, 2, 3, 2.6, 5.8, 1.6, Math.PI);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({color: 0x5e5850})); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.49; sc.add(fl);
      const pm = new THREE.PMREMGenerator(A.renderer); envTex = pm.fromScene(sc, 0.03).texture; pm.dispose();
    } catch (e) { envTex = null; }
    return envTex;
  }
  const matCache = new Map(), texCache = new Map();
  function canvasTex(cv, rot) {
    const key = cv; let t = texCache.get(key);
    if (!t) { t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; texCache.set(key, t); }
    if (!rot) return t;
    const k2 = 'r'; let r = t.userData[k2]; if (!r) { r = t.clone(); r.needsUpdate = true; r.rotation = Math.PI / 2; t.userData[k2] = r; } return r;
  }
  // material de uma ranhura: cor (com tingimento), rugosidade, metal, textura procedimental e reflexos do estúdio
  function material(slot, rot) {
    const lib = FM ? FM.LIB : {}, m = lib[slot && slot.mat] || lib.lacado || {color: '#dddddd', rough: 0.5};
    const key = (slot && slot.mat) + '|' + (slot && slot.tint) + '|' + (rot ? 1 : 0);
    let mt = matCache.get(key); if (mt) return mt;
    const col = m.tint && slot.tint ? slot.tint : m.color;
    const P = {color: new THREE.Color(m.tex && !m.tint ? '#ffffff' : col), roughness: m.rough == null ? 0.5 : m.rough, metalness: m.metal || 0, envMap: env(), envMapIntensity: m.kind === 'metal' ? 1.25 : m.kind === 'tecido' ? 0.25 : 0.55};
    if (m.kind === 'vidro' && m.opacity) Object.assign(P, {transparent: true, opacity: m.opacity, depthWrite: false});
    mt = new THREE.MeshStandardMaterial(P);
    if (m.emissive) { mt.emissive = new THREE.Color(m.emissive); mt.emissiveIntensity = 1.4; }
    try {
      const t = FM && FM.textures && m.tex ? FM.textures(slot.mat) : null;
      if (t && t.map) {
        mt.map = canvasTex(t.map, rot);
        if (m.tint && col) mt.color = new THREE.Color(col);
        if (t.bump && (m.kind === 'madeira' || m.kind === 'tecido')) { mt.bumpMap = canvasTex(t.bump, rot); mt.bumpScale = m.kind === 'tecido' ? 0.0012 : 0.0004; }
      }
    } catch (e) {}
    matCache.set(key, mt); return mt;
  }
  // uma malha por peça: normais suavizadas (< 38°) e UV em metros com o veio no lado comprido
  function partGeometry(res, p, tile) {
    const Vv = res.geo.v, Fs = res.geo.f.slice(p.f0, p.f1), pos = [], nor = [], uv = [];
    const ext = [p.box[1][0] - p.box[0][0], p.box[1][1] - p.box[0][1], p.box[1][2] - p.box[0][2]];
    const gAx = p.grain ? 'xyz'.indexOf(p.grain) : ext.indexOf(Math.max(...ext));
    const fn = Fs.map(f => { const n = K.newell(res.geo, f.o); return n; });
    const key = q => Math.round(q[0] * 2e4) + ',' + Math.round(q[1] * 2e4) + ',' + Math.round(q[2] * 2e4);
    const inc = new Map(); Fs.forEach((f, k) => [...f.o, ...(f.h || []).flat()].forEach(i => { const kk = key(Vv[i]); (inc.get(kk) || inc.set(kk, []).get(kk)).push(k); }));
    const cosT = Math.cos(38 * Math.PI / 180);
    Fs.forEach((f, k) => {
      const n = fn[k], an = n.map(Math.abs), dom = an[0] > an[1] && an[0] > an[2] ? 0 : an[1] > an[2] ? 1 : 2;
      const axes = [0, 1, 2].filter(a => a !== dom), ua = axes.includes(gAx) ? gAx : axes[0], va = axes.find(a => a !== ua);
      const {u, v} = K.basis(n), p2 = i => new THREE.Vector2(Vv[i][0] * u[0] + Vv[i][1] * u[1] + Vv[i][2] * u[2], Vv[i][0] * v[0] + Vv[i][1] * v[1] + Vv[i][2] * v[2]);
      let tris; try { tris = THREE.ShapeUtils.triangulateShape(f.o.map(p2), (f.h || []).map(H => H.map(p2))); } catch (e) { return; }
      const all = [...f.o, ...(f.h || []).flat()];
      const nrm = i => { const q = Vv[i], acc = [0, 0, 0]; for (const j of inc.get(key(q)) || []) { const mm = fn[j]; if (mm[0] * n[0] + mm[1] * n[1] + mm[2] * n[2] > cosT) { acc[0] += mm[0]; acc[1] += mm[1]; acc[2] += mm[2]; } } const l = Math.hypot(...acc); if (!l) { const ln = Math.hypot(...n) || 1; return [n[0] / ln, n[1] / ln, n[2] / ln]; } return [acc[0] / l, acc[1] / l, acc[2] / l]; };
      tris.forEach(t => {
        let tri = t.map(x => all[x]); const a = Vv[tri[0]], b = Vv[tri[1]], c = Vv[tri[2]];
        const cr = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
        if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) tri = [tri[0], tri[2], tri[1]];
        tri.forEach(i => { const q = Vv[i]; pos.push(q[0], q[1], q[2]); nor.push(...nrm(i)); uv.push(q[ua] / tile, q[va] / tile); });
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  function meshesFor(res, group) {
    const lib = FM ? FM.LIB : {};
    for (const p of res.parts) {
      const slot = res.slots[p.slot] || {mat: 'lacado'}, m = lib[slot.mat] || {tile: 1};
      const ext = [p.box[1][0] - p.box[0][0], p.box[1][1] - p.box[0][1], p.box[1][2] - p.box[0][2]];
      const g = partGeometry(res, p, m.tile || 1);
      const mesh = new THREE.Mesh(g, material(slot, false)); mesh.userData.part = p; mesh.renderOrder = m.kind === 'vidro' ? 2 : 0;
      group.add(mesh); void ext;
    }
  }
  let contactTex = null;
  function contact(w, d) {
    if (!contactTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.18, 'rgba(0,0,0,.32)'); g.addColorStop(0.82, 'rgba(0,0,0,.32)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const g2 = x.createLinearGradient(0, 0, 128, 0); g2.addColorStop(0, 'rgba(255,255,255,1)'); g2.addColorStop(0.08, 'rgba(255,255,255,0)'); g2.addColorStop(0.92, 'rgba(255,255,255,0)'); g2.addColorStop(1, 'rgba(255,255,255,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g2; x.fillRect(0, 0, 128, 128); contactTex = new THREE.CanvasTexture(c); }
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({map: contactTex, transparent: true, depthWrite: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2}));
    pl.rotation.x = -Math.PI / 2; pl.renderOrder = 1; return pl;
  }

  /* ------------------------------------------------------------------ miniaturas 3D reais (renderizador da app, alvo fora do ecrã) */
  const thumbCache = new Map(); let thumbScene = null, thumbQ = [], thumbBusy = false;
  function thumbKey(type, mt, w, extra) { return type + '|' + mt + '|' + w + '|' + JSON.stringify(S ? S.spec.slots : {}) + '|' + (extra || ''); }
  function thumbSetup() {
    if (thumbScene) return thumbScene;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8d8a86, 0.58)); const dl = new THREE.DirectionalLight(0xffffff, 0.62); dl.position.set(-2, 5, 4); sc.add(dl); const fl = new THREE.DirectionalLight(0xe9f0ff, 0.16); fl.position.set(5, 2.5, 1); sc.add(fl);
    thumbScene = {sc, cam: new THREE.PerspectiveCamera(28, 4 / 3, 0.02, 40), grp: null};
    return thumbScene;
  }
  function thumb(type, mt, w, mod, cb) {
    const k = thumbKey(type, mt, w, JSON.stringify(mod || {}));
    if (thumbCache.has(k)) { cb(thumbCache.get(k)); return; }
    thumbQ.push({k, type, mt, w, mod, cb}); if (!thumbBusy) { thumbBusy = true; setTimeout(thumbRun, 30); }
  }
  function thumbRun() {
    const job = thumbQ.shift(); if (!job) { thumbBusy = false; return; }
    if (thumbCache.has(job.k)) { job.cb(thumbCache.get(job.k)); setTimeout(thumbRun, 0); return; }
    let url = null;
    try {
      const T = thumbSetup(), slots = S ? S.spec.slots : undefined;
      const tpl = R.moduleTpl(job.mt, job.w, {kind: job.type === 'cozinha' ? null : job.type, slots, mod: job.mod, opts: S ? S.spec.opts : undefined, auto: job.type === 'roupeiro' ? {portas: 'batente'} : undefined});
      const res = F2.build(tpl, {pux: S && S.spec.opts && S.spec.opts.pux || 'barra'});
      if (T.grp) { T.sc.remove(T.grp); T.grp.traverse(o => o.geometry && o.geometry.dispose()); }
      T.grp = new THREE.Group(); meshesFor(res, T.grp); T.sc.add(T.grp);
      const bb = new THREE.Box3(new THREE.Vector3(...res.dims.box[0]), new THREE.Vector3(...res.dims.box[1])), s = bb.getBoundingSphere(new THREE.Sphere());
      const dir = new THREE.Vector3(0.55, 0.42, 1).normalize(), d = s.radius / Math.sin(14 * Math.PI / 180) * 0.98;
      T.cam.position.copy(s.center).addScaledVector(dir, d); T.cam.lookAt(s.center); T.cam.near = d / 20; T.cam.far = d * 4; T.cam.updateProjectionMatrix();
      const W = 192, H = 144, rt = new THREE.WebGLRenderTarget(W, H, {samples: 0}); const buf = new Uint8Array(W * H * 4);
      const r = A.renderer, prevBg = T.sc.background; T.sc.background = null;
      const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(T.sc, T.cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); r.setRenderTarget(null); r.setClearColor(cc, ca); rt.dispose(); T.sc.background = prevBg;
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), img = x.createImageData(W, H);
      for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
      x.putImageData(img, 0, 0); url = c.toDataURL('image/png');
    } catch (e) { console.warn(e); }
    thumbCache.set(job.k, url); job.cb(url); A.req();
    setTimeout(thumbRun, 0);
  }

  /* ------------------------------------------------------------------ construção ao vivo */
  function built() {
    try { return R.realize(A.model, S.spec, {hideRoles: S.hideDoors ? ['porta', 'puxador'] : null}); } catch (e) { console.warn(e); return []; }
  }
  function draw() {
    if (!S) return;
    while (prevGroup.children.length) { const g = prevGroup.children.pop(); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    S.built = built();
    S.built.forEach(b => {
      const g = new THREE.Group(); g.matrixAutoUpdate = false; g.matrix.fromArray(b.T); g.userData.run = b.i;
      meshesFor(b.res, g);
      const [mn, mx] = b.res.dims.box; const cp = contact(mx[0] - mn[0] + 0.25, (b.run.role === 'ilha' ? 0.95 : 0.6) + 0.3);
      cp.position.set((mn[0] + mx[0]) / 2, 0.003, b.run.role === 'ilha' ? -0.14 : 0.0); g.add(cp);
      if (b.i === S.ri) selBox(b, g);
      prevGroup.add(g);
    });
    prevGroup.visible = true; prevGroup.updateMatrixWorld(true);
    setClip(true);
    A.req();
  }
  const ACC = 0x1a6fe0;
  function selBox(b, g) {
    if (S.sel == null || S.step !== 'modulos') return;
    const k = b.layout.list.findIndex(x => x.i === S.sel); if (k < 0) return;
    const bb = new THREE.Box3();
    b.res.parts.forEach(p => { if (p.key.startsWith('m' + k + '/') || p.key.startsWith('w' + k + '/')) { bb.expandByPoint(new THREE.Vector3(...p.box[0])); bb.expandByPoint(new THREE.Vector3(...p.box[1])); } });
    if (bb.isEmpty()) return; bb.expandByScalar(0.012);
    const h = new THREE.Box3Helper(bb, ACC); h.material.depthTest = false; h.material.transparent = true; h.material.opacity = 0.95; h.renderOrder = 9; g.add(h);
    const sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
    const f = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), new THREE.MeshBasicMaterial({color: ACC, transparent: true, opacity: 0.09, depthWrite: false})); f.position.copy(c); f.renderOrder = 8; g.add(f);
  }
  /* corte da casa (como nos planeadores): as paredes sem móveis e tudo o que fica à frente das corridas deixam de se
     desenhar (acima do chão); as paredes com corridas ficam. Feito no shader (descarta fragmentos) com uniformes
     partilhados, para funcionar com «e»/«ou» que os planos de corte do three não fazem. */
  const CU = {rbOn: {value: 0}, rbO: {value: new THREE.Vector3()}, rbU: {value: new THREE.Vector3(1, 0, 0)}, rbN: {value: new THREE.Vector3(0, 0, 1)},
    rbY: {value: 0.02}, rbW1: {value: 1e9}, rbU0: {value: -1e9}, rbU1: {value: 1e9}};
  const patched = new WeakSet(), secMats = [];
  function patch(m) {
    if (patched.has(m)) return; patched.add(m);
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      Object.assign(sh.uniforms, CU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRbW;').replace('#include <project_vertex>', '#include <project_vertex>\nvRbW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRbW;\nuniform float rbOn, rbY, rbW1, rbU0, rbU1;\nuniform vec3 rbO, rbU, rbN;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (rbOn > 0.5) { vec3 q = vRbW - rbO; float uu = dot(q, rbU), ww = dot(q, rbN); if (q.y > rbY && (ww > rbW1 || uu < rbU0 || uu > rbU1)) discard; }');
    };
    const ck = m.customProgramCacheKey; m.customProgramCacheKey = () => (ck ? ck.call(m) : '') + '|rbcut';
    m.needsUpdate = true;
  }
  function setClip(on) {
    secMats.forEach(m => { if (m.userData.rbCol != null) { m.color.setHex(m.userData.rbCol); delete m.userData.rbCol; } }); secMats.length = 0;
    CU.rbOn.value = 0;
    if (!on || !S || !S.built || !S.built.length) { A.req(); return; }
    const main = S.built.find(b => b.run.role === 'main' || b.run.role === 'livre') || S.built[0];
    const T = main.T, n = new THREE.Vector3(T[8], 0, T[10]).normalize(), u = new THREE.Vector3(n.z, 0, -n.x);
    const D = main.run.role === 'livre' ? 0 : (S.type === 'estante' ? (S.spec.opts.D || 0.35) : 0.6) / 2;
    const o = new THREE.Vector3(T[12], T[13], T[14]).addScaledVector(n, -D);
    let u0 = Infinity, u1 = -Infinity, w1 = 0.6;
    S.built.forEach(b => { const M = new THREE.Matrix4().fromArray(b.T), [mn, mx] = b.res.dims.box; for (let i = 0; i < 8; i++) { const q = new THREE.Vector3(i & 1 ? mx[0] : mn[0], 0, i & 4 ? mx[2] : mn[2]).applyMatrix4(M).sub(o); u0 = Math.min(u0, q.dot(u)); u1 = Math.max(u1, q.dot(u)); w1 = Math.max(w1, q.dot(n)); } });
    const roles = S.spec.runs.map(r => r.role), multi = roles.includes('left') || roles.includes('right');
    CU.rbO.value.copy(o); CU.rbU.value.copy(u); CU.rbN.value.copy(n); CU.rbY.value = o.y + 0.02;
    CU.rbW1.value = multi ? w1 - 0.01 : w1 + 0.45;
    CU.rbU0.value = multi && !roles.includes('left') ? u0 + 0.012 : -1e9;
    CU.rbU1.value = multi && !roles.includes('right') ? u1 - 0.012 : 1e9;
    CU.rbOn.value = main.run.role === 'livre' ? 0 : 1;
    const visit = o2 => {
      if (o2 === prevGroup || o2.type === 'GridHelper' || o2.userData.own) return;
      if (o2.material) (Array.isArray(o2.material) ? o2.material : [o2.material]).forEach(m => {
        patch(m);
        // o interior das paredes cortadas vê-se como corte de arquitetura (escuro), não como face azulada
        if (m.side === THREE.BackSide && m.color && m.userData.rbCol == null) { m.userData.rbCol = m.color.getHex(); m.color.setHex(document.documentElement.dataset.theme === 'dark' ? 0x2a2c30 : 0x4a4d53); secMats.push(m); }
      });
      if (o2.isGroup) o2.children.forEach(visit);
    };
    A.scene.children.forEach(visit);
    A.req();
  }
  function hideEditedInsts(on) {
    if (!S || !S.instIds) return;
    A.scene.traverse(o => { if (o.userData && o.userData.inst && S.instIds.includes(o.userData.inst)) { o.visible = !on; } });
    // as arestas (LineSegments) do mesmo objeto vêm logo a seguir à malha no grupo
    A.scene.traverse(o => { if (o.isLineSegments && o.parent && o.parent.children) { const i = o.parent.children.indexOf(o), prev = o.parent.children[i - 1]; if (prev && prev.userData && S.instIds.includes(prev.userData.inst)) o.visible = !on; } });
  }

  /* ------------------------------------------------------------------ câmara: enquadra a corrida na área livre (acima da folha) */
  let camAnim = null, viewOff = null;
  function freeRect() {
    const st = A.stage.getBoundingClientRect(), top = root ? root.querySelector('.rb-steps').getBoundingClientRect().bottom + 6 : st.top;
    const sh = sheet.getBoundingClientRect(), side = sh.width < st.width * 0.7;
    return side ? {x0: st.left, x1: sh.left, y0: top - 60, y1: st.bottom, st} : {x0: st.left, x1: st.right, y0: top, y1: sh.top, st};
  }
  function applyOffset() {
    const cam = A.camera; if (!S) { if (viewOff) { cam.clearViewOffset(); viewOff = null; } return; }
    const r = freeRect(), W = r.st.width, H = r.st.height;
    const cx = (r.x0 + r.x1) / 2 - r.st.left, cy = (r.y0 + r.y1) / 2 - r.st.top;
    const ox = Math.round(W / 2 - cx), oy = Math.round(H / 2 - cy), k = W + 'x' + H + ':' + ox + ',' + oy;
    if (viewOff === k) return; viewOff = k;
    cam.setViewOffset(W, H, ox, oy, W, H); cam.updateProjectionMatrix(); A.req();
  }
  function frameRun(instant, o) {
    o = o || {};
    if (!S || !S.built || !S.built.length) return;
    const box = new THREE.Box3();
    S.built.forEach(b => { const M = new THREE.Matrix4().fromArray(b.T), [mn, mx] = b.res.dims.box; for (let i = 0; i < 8; i++) box.expandByPoint(new THREE.Vector3(i & 1 ? mx[0] : mn[0], i & 2 ? Math.min(mx[1], 2.4) : mn[1], i & 4 ? mx[2] + (S.step === 'modulos' ? 0.6 : 0.1) : mn[2]).applyMatrix4(M)); });
    const main = S.built.find(b => b.run.role === 'main' || b.run.role === 'livre') || S.built[0];
    const T = main.T, n = new THREE.Vector3(T[8], 0, T[10]).normalize();
    const c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const r = o.full ? {x0: 0, x1: 1, y0: 0, y1: 1, st: {width: 1, height: 1}} : freeRect(), W = r.st.width, H = r.st.height, fw = (r.x1 - r.x0) / W, fh = (r.y1 - r.y0) / H;
    const cam = A.camera, vf = cam.fov * Math.PI / 180, hfE = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect * fw), vfE = 2 * Math.atan(Math.tan(vf / 2) * fh);
    const roles = S.spec.runs.map(x => x.role), hasL = roles.includes('left'), hasR = roles.includes('right');
    const yawD = hasL && hasR ? 0 : hasR ? -34 : hasL ? 34 : -11, pitchD = roles.includes('ilha') ? 30 : hasL && hasR ? 38 : hasL || hasR ? 26 : 10;
    const yaw = (o.yaw != null ? o.yaw : yawD) * Math.PI / 180, pitch = (o.pitch != null ? o.pitch : pitchD) * Math.PI / 180;
    const dir = n.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); dir.y = Math.tan(pitch); dir.normalize();
    // distância exata para caberem os 8 cantos (com margem) na área livre
    const up0 = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3().crossVectors(up0, dir).normalize().negate(), upv = new THREE.Vector3().crossVectors(dir, right).normalize().negate();
    const tx = Math.tan(hfE / 2) * 0.9, ty = Math.tan(vfE / 2) * 0.9;
    let dist = 1;
    for (let i = 0; i < 8; i++) {
      const q = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c);
      const along = q.dot(dir);
      dist = Math.max(dist, Math.abs(q.dot(right)) / tx + along, Math.abs(q.dot(upv)) / ty + along);
    }
    const pos = c.clone().addScaledVector(dir, dist);
    if (instant) { cam.position.copy(pos); A.target.copy(c); A.req(); return; }
    camAnim = {t0: performance.now(), p0: cam.position.clone(), p1: pos, q0: A.target.clone(), q1: c, dur: 420}; A.req();
  }
  function camStep() {
    if (!camAnim) return;
    const k = Math.min(1, (performance.now() - camAnim.t0) / camAnim.dur), e = 1 - Math.pow(1 - k, 3);
    A.camera.position.lerpVectors(camAnim.p0, camAnim.p1, e); A.target.lerpVectors(camAnim.q0, camAnim.q1, e);
    if (k >= 1) camAnim = null; A.req();
  }

  /* ------------------------------------------------------------------ etiquetas de largura no chão (mono) */
  function tags() {
    if (!S || !tagLayer) return;
    let h = '';
    if (S.step === 'modulos' && S.built) {
      const stR = A.stage.getBoundingClientRect(), rr = root.getBoundingClientRect();
      const b = S.built.find(x => x.i === S.ri);
      if (b) {
        const M = new THREE.Matrix4().fromArray(b.T), L = b.env.L;
        b.layout.list.forEach(m => {
          if (m.kind === 'filler' && m.w < 0.1) return;
          const zf = b.run.role === 'ilha' ? 0.36 : (S.spec.type === 'estante' ? (S.spec.opts && S.spec.opts.D || 0.35) / 2 + 0.06 : 0.36);
          const p = new THREE.Vector3((m.x0 + m.x1) / 2 - L / 2, 0.02, zf).applyMatrix4(M), s = A.scr([p.x, p.y, p.z]);
          if (!s.ok) return;
          const x = s.x - rr.left, y = s.y - rr.top + 16, sr = sheet.getBoundingClientRect(), side = sr.top < rr.top + 40;
          if (y < 0 || (side ? x > sr.left - rr.left - 20 || y > rr.height - 10 : y > sr.top - rr.top - 4)) return;
          h += `<span class="rb-tag${m.i === S.sel ? ' on' : ''}${m.auto ? ' auto' : ''}${m.over ? ' over' : ''}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px">${m.auto ? '+' : ''}${cm(m.w)}</span>`;
        });
        void stR;
      }
    }
    if (tagLayer._h !== h) { tagLayer.innerHTML = h; tagLayer._h = h; }
  }

  /* ------------------------------------------------------------------ abrir / fechar */
  function wallsInside() { return R.walls(A.model).filter(w => w.inside); }
  function defaultSpec(type) {
    return {v: 2, kind: 'run', type, runs: [], auto: clone(R.DEF_AUTO[type]), opts: clone(R.DEF_OPTS[type]), slots: {}};
  }
  function open(type, o) {
    o = o || {};
    if (S) close(false);
    type = R.CATALOG[type] ? type : 'cozinha';
    S = {type, spec: defaultSpec(type), ri: 0, sel: null, step: 'modulos', shape: 'linear', side: 'right', hideDoors: type === 'roupeiro', pal: false, dirty: false, expand: null,
      cam0: {p: A.camera.position.clone(), t: A.target.clone()}};
    if (o.instId) {
      const m = A.model, it = (m.inst || []).find(i => i.id === o.instId), d = it && m.defs[it.def];
      if (!d || !d.run) { S = null; return false; }
      const ks = R.kitchens(m)[d.run.kid]; if (!ks) { S = null; return false; }
      S.type = type = ks.spec.type || 'cozinha'; S.spec = ks.spec; S.kid = ks.spec.kid; S.instIds = ks.insts.map(i => i.id);
      S.ri = Math.max(0, d.run.idx || 0); S.shape = shapeOf(S.spec); S.hideDoors = type === 'roupeiro';
      const mods = S.spec.runs[S.ri].modules; S.sel = o.sel != null ? o.sel : mods.length ? 0 : null; if (o.step) S.step = o.step;
    } else {
      let an = o.anchor || (o.fi != null ? R.anchorOf(A.model, o.fi) : null);
      if (!an && o.fi == null) { const ws = wallsInside(); if (ws.length) { an = ws[0].anchor; S.step = 'parede'; } }
      setWall(an, true);
      if (!an) S.step = 'parede';
    }
    build(); document.documentElement.classList.add('rb-on');
    A.clearSel && A.clearSel(); if (window.SkretchFeatures && SkretchFeatures.clearSel) SkretchFeatures.clearSel();
    if (A.setTool && A.tool !== 'select') A.setTool('select');
    draw(); render(); hideEditedInsts(true);
    requestAnimationFrame(() => { applyOffset(); frameRun(false); });
    return true;
  }
  function shapeOf(spec) { const rs = spec.runs.map(r => r.role); return rs.includes('ilha') ? 'ilha' : rs.includes('left') && rs.includes('right') ? 'U' : rs.includes('left') || rs.includes('right') ? 'L' : 'linear'; }
  // escolhe a parede (ou nenhuma: corrida livre) e monta as corridas da forma escolhida
  function setWall(an, fresh) {
    const t = S.type, spec = S.spec, old = spec.runs;
    const keep = role => { const r = old.find(x => x.role === role); return r ? r.modules : null; };
    const runs = [];
    if (!an) {
      const L = (old[0] && old[0].L) || 3;
      runs.push({role: 'livre', L, modules: keep('livre') || keep('main') || R.preset(t, L), T: freeT()});
    } else {
      const we = R.wallEnv(A.model, an), L = we ? we.L : 3;
      const nb = R.neighbors(A.model, an);
      const sh = t === 'cozinha' ? S.shape : 'linear';
      const wantR = (sh === 'L' && S.side === 'right') || sh === 'U', wantL = (sh === 'L' && S.side === 'left') || sh === 'U';
      // pontas já ocupadas por outros móveis (outra corrida no canto, um frigorífico solto…)
      const occ = R.occupied(A.model, an, S.instIds || [], t === 'estante' ? 0.45 : 0.62);
      const resv = occ.reserve.some(x => x > 0) ? occ.reserve : null;
      let mm = keep('main');
      if (!mm || fresh) mm = R.preset(t, L - (resv ? resv[0] + resv[1] : 0));
      if (t === 'cozinha') {
        mm = mm.filter(x => x.type !== 'canto');
        const sum = () => mm.reduce((s, x) => s + x.w, 0);
        if (wantR && nb.right) { while (sum() + 1.1 > L + 1e-6 && mm.length) mm.pop(); mm.push({type: 'canto', w: 1.1}); }
        if (wantL && nb.left) { while (sum() + 1.1 > L + 1e-6 && mm.length) mm.pop(); mm.unshift({type: 'canto', w: 1.1, blind: 'esq'}); }
      }
      runs.push(Object.assign({role: 'main', anchor: we ? we.anchor : an, modules: mm}, resv ? {reserve: resv} : {}));
      if (wantL && nb.left) { const e = R.wallEnv(A.model, nb.left); runs.push({role: 'left', anchor: nb.left, modules: keep('left') || sideMods(t, e ? e.L - 0.65 : 1.2, 'left')}); }
      if (wantR && nb.right) { const e = R.wallEnv(A.model, nb.right); runs.push({role: 'right', anchor: nb.right, modules: keep('right') || sideMods(t, e ? e.L - 0.65 : 1.2, 'right')}); }
      if (sh === 'ilha') runs.push({role: 'ilha', L: Math.min(2.4, Math.max(1.2, Math.floor(L * 0.7 / 0.6) * 0.6)), island: {aisle: 1.1, off: 0}, modules: keep('ilha') || [{type: 'gav-3', w: 0.6}, {type: 'base-2p', w: 0.6}, {type: 'gav-3', w: 0.6}].slice(0, Math.max(2, Math.floor(L * 0.7 / 0.6)))});
      if (sh === 'ilha') { const isl = runs[runs.length - 1]; isl.L = isl.modules.reduce((s, x) => s + x.w, 0); }
    }
    spec.runs = runs;
    if (S.ri >= runs.length) S.ri = 0;
    S.sel = runs[S.ri] && runs[S.ri].modules.length ? Math.min(S.sel == null ? 0 : S.sel, runs[S.ri].modules.length - 1) : null;
  }
  function sideMods(t, L) {
    if (t !== 'cozinha') return R.preset(t, L);
    const opts = [{type: 'placa-forno', w: 0.6}, {type: 'gav-3', w: 0.6}, {type: 'base-2p', w: 0.8}, {type: 'gav-3', w: 0.4}, {type: 'coluna-forno', w: 0.6}];
    const out = []; let s = 0; for (const m of opts) if (s + m.w <= L + 1e-6) { out.push(Object.assign({}, m)); s += m.w; }
    return out;
  }
  function freeT() { const p = A.target; return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, Math.round(p.x * 100) / 100, 0, Math.round(p.z * 100) / 100, 1]; }
  function close(restoreCam) {
    if (!S) return;
    hideEditedInsts(false);
    const c0 = S.cam0; S = null;
    while (prevGroup.children.length) { const g = prevGroup.children.pop(); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    prevGroup.visible = false; setClip(false);
    document.documentElement.classList.remove('rb-on');
    if (root) root.classList.remove('show');
    applyOffset(); A.setHL && A.setHL([]);
    if (restoreCam !== false && c0) camAnim = {t0: performance.now(), p0: A.camera.position.clone(), p1: c0.p, q0: A.target.clone(), q1: c0.t, dur: 380};
    A.req();
  }
  function done() {
    if (!S) return;
    const base = A.snapJ();
    let r;
    try { r = R.apply(A.model, K, S.spec, S.kid); } catch (e) { console.warn(e); A.toast('Não foi possível criar: ' + e.message); return; }
    const n = S.spec.runs.reduce((s, x) => s + x.modules.length, 0), t = S.type, editing = !!S.kid;
    const warns = [].concat(...r.built.map(b => b.warnings));
    S.built = r.built; S.step = 'fim';
    frameRun(true, {full: true, pitch: 52, yaw: S.spec.runs.length > 1 ? -30 : -18});
    const camTo = {p: A.camera.position.clone(), t: A.target.clone()};
    close(false);
    A.camera.clearViewOffset(); A.camera.position.copy(camTo.p); A.target.copy(camTo.t); A.req();
    A.lastOp = null; A.commit(base); A.rebuild();
    A.toast((editing ? TYPE_NAME[t] + ' atualizada' : TYPE_NAME[t] + ' criada') .replace('Roupeiro atualizada', 'Roupeiro atualizado').replace('Roupeiro criada', 'Roupeiro criado') + ' · ' + n + (n === 1 ? ' módulo' : ' módulos') + (warns.length ? ' · ' + warns[0].msg : ''));
    buzz(12);
    window.__rbLast = r.ids;
  }
  function back() {
    if (!S) return;
    if (S.step !== 'parede' && STEPS.indexOf(S.step) > 0 && !S.kid && S.backArm !== true && S.dirty) { S.backArm = true; A.toast('Toca outra vez para sair sem criar'); setTimeout(() => { if (S) S.backArm = false; }, 2500); return; }
    close(true);
  }

  /* ------------------------------------------------------------------ DOM */
  function build() {
    if (!root) {
      root = document.createElement('div'); root.id = 'rb'; root.className = 'rb'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Construtor de móveis');
      root.innerHTML = `<div class="rb-top"><button class="rb-ib" data-act="back" aria-label="Voltar">${svg('back')}</button><div class="rb-ttl"><b id="rbTitle"></b><span id="rbSub"></span></div><button class="rb-done" id="rbDone" data-act="done">${svg('check')}<span>Concluir</span></button></div>
        <div class="rb-steps" id="rbSteps" role="tablist"></div>
        <div class="rb-float" id="rbFloat"></div>
        <div class="rb-tags" id="rbTags" aria-hidden="true"></div>
        <div class="rb-sheet" id="rbSheet"><button class="rb-grab" data-act="grab" aria-label="Expandir ou recolher"></button><div class="rb-body" id="rbBody"></div></div>`;
      document.body.append(root);
      tagLayer = $('rbTags'); sheet = $('rbSheet'); body = $('rbBody');
      root.addEventListener('click', onClick);
      body.addEventListener('pointerdown', stripDown);
      new ResizeObserver(() => { viewOff = null; }).observe(sheet);
    }
    root.dataset.type = S.type; root.classList.add('show');
  }
  function render() {
    if (!S) return;
    root.dataset.step = S.step; root.dataset.type = S.type;
    const run = S.spec.runs[S.ri], b = S.built && S.built[S.ri];
    $('rbTitle').textContent = TYPE_NAME[S.type] + (S.kid ? '' : '');
    const wname = b && b.env.anchor ? R.wallName(b.env.anchor.n) : run && run.role === 'ilha' ? 'Ilha' : 'Sem parede';
    $('rbSub').innerHTML = esc(run && run.role === 'ilha' ? 'Ilha · ' : wname + ' · ') + `<i class="rb-mono">${b ? m2(b.env.L) : '—'} m</i>`;
    const names = STEP_NAME[S.type], si = STEPS.indexOf(S.step);
    $('rbSteps').innerHTML = names.map((n, i) => `${i ? '<span class="rb-sep"></span>' : ''}<button role="tab" aria-selected="${i === si}" class="rb-step${i < si ? ' done' : ''}${i === si ? ' on' : ''}" data-step="${STEPS[i]}"><i>${i < si ? svg('check') : i + 1}</i><span>${n}</span></button>`).join('');
    renderFloat();
    body.innerHTML = S.step === 'parede' ? stepWall() : S.step === 'modulos' ? stepModules() : stepFinish();
    body.querySelectorAll('img[data-thumb]').forEach(img => { const [type, mt, w, mod] = JSON.parse(img.dataset.thumb); thumb(type, mt, w, mod, url => { if (url) { img.src = url; img.classList.add('ok'); } }); });
    tagLayer._h = null; tags();
  }
  function renderFloat() {
    const f = $('rbFloat'); let h = '';
    if (S.spec.runs.length > 1 && S.step === 'modulos') {
      const lab = {main: 'Principal', left: 'Esquerda', right: 'Direita', ilha: 'Ilha', livre: 'Corrida'};
      h += `<div class="rb-runs" role="tablist">${S.spec.runs.map((r, i) => `<button class="rb-chip${i === S.ri ? ' on' : ''}" data-run="${i}">${lab[r.role]}</button>`).join('')}</div>`;
    }
    if (S.type === 'roupeiro') h += `<div class="rb-view"><button class="rb-chip${S.hideDoors ? ' dark' : ''}" data-act="doors" aria-pressed="${S.hideDoors}">${svg('eye')}Portas escondidas</button><button class="rb-chip${S.spec.auto.roupa ? ' dark' : ''}" data-act="clothes" aria-pressed="${!!S.spec.auto.roupa}">${svg('hanger')}Roupa</button></div>`;
    else if (S.step !== 'parede') h += `<div class="rb-view"><button class="rb-chip${S.hideDoors ? ' dark' : ''}" data-act="doors" aria-pressed="${S.hideDoors}">${svg('eye')}Portas escondidas</button></div>`;
    f.innerHTML = h;
  }
  /* passo 1: parede e forma */
  function wallStrip(L, ops) {
    return `<span class="rb-wstrip">${(ops || []).map(o => `<i class="${o.kind}" style="left:${(o.u0 / L * 100).toFixed(1)}%;width:${((o.u1 - o.u0) / L * 100).toFixed(1)}%"></i>`).join('')}</span>`;
  }
  function stepWall() {
    const ws = wallsInside(), run = S.spec.runs[0], cur = run && run.anchor;
    let h = `<div class="rb-sec"><div class="rb-lab">Parede <span class="rb-note">ou toca numa parede no 3D</span></div>`;
    if (!ws.length) h += `<div class="rb-empty">${svg('wall')}<b>Ainda não há paredes</b><span>Constrói à mesma e encosta depois, ou desenha as paredes primeiro.</span></div>`;
    h += `<div class="rb-walls">` + ws.slice(0, 12).map((w, i) => {
      const e = R.wallEnv(A.model, w.anchor), on = cur && Math.abs(cur.p0[0] - w.anchor.p0[0]) < 1e-4 && Math.abs(cur.p0[2] - w.anchor.p0[2]) < 1e-4 && Math.abs(cur.n[0] - w.anchor.n[0]) < 1e-4 && Math.abs(cur.n[2] - w.anchor.n[2]) < 1e-4;
      const nO = e ? e.openings.length : 0;
      return `<button class="rb-wall${on ? ' on' : ''}" data-wall="${i}"><span class="rb-wn">${esc(w.name)}</span><b class="rb-mono">${m2(w.L)} m</b>${wallStrip(w.L, e && e.openings)}<small>${nO ? nO + (nO === 1 ? ' abertura' : ' aberturas') : 'sem aberturas'}</small></button>`;
    }).join('') + `<button class="rb-wall free${!cur ? ' on' : ''}" data-wall="free"><span class="rb-wn">Sem parede</span><b class="rb-mono">${m2(run && !run.anchor ? run.L : 3)} m</b><span class="rb-wstrip"></span><small>móvel solto</small></button></div>`;
    if (run && !run.anchor && run.role === 'livre') h += `<div class="rb-row"><div class="rb-nm"><b>Comprimento</b><span>da corrida livre</span></div>${stepper('freeL', m2(run.L) + ' m')}</div>`;
    h += `</div>`;
    if (S.type === 'cozinha') {
      const nb = cur ? R.neighbors(A.model, cur) : {};
      const sh = [['linear', 'Linear', 'linear', true], ['L', 'Em L', 'shapeL', !!(nb.left || nb.right)], ['U', 'Em U', 'shapeU', !!(nb.left && nb.right)], ['ilha', 'Com ilha', 'island', !!cur]];
      h += `<div class="rb-sec"><div class="rb-lab">Forma</div><div class="rb-shapes">${sh.map(([k, n, ic, ok]) => `<button class="rb-shape${S.shape === k ? ' on' : ''}" data-shape="${k}" ${ok ? '' : 'disabled'}>${svg(ic)}<span>${n}</span></button>`).join('')}</div>`;
      if (S.shape === 'L') h += `<div class="rb-seg2" style="margin-top:10px">${[['left', 'Canto à esquerda', !!nb.left], ['right', 'Canto à direita', !!nb.right]].map(([k, n, ok]) => `<button class="${S.side === k ? 'on' : ''}" data-side="${k}" ${ok ? '' : 'disabled'}>${n}</button>`).join('')}</div>`;
      h += `</div>`;
    }
    if (S.type === 'roupeiro') {
      const H = S.spec.opts.H;
      h += `<div class="rb-sec"><div class="rb-lab">Altura</div><div class="rb-seg2">${[[2.01, '2,01 m'], [2.36, '2,36 m'], ['teto', 'Até ao teto']].map(([v, n]) => `<button class="${H === v ? 'on' : ''}" data-opt="H" data-v="${v}">${n}</button>`).join('')}</div>`;
      h += `<div class="rb-lab" style="margin-top:14px">Portas</div><div class="rb-seg2">${[['batente', 'Batente'], ['correr', 'De correr'], ['nenhuma', 'Sem portas']].map(([v, n]) => `<button class="${S.spec.auto.portas === v ? 'on' : ''}" data-auto="portas" data-v="${v}">${n}</button>`).join('')}</div></div>`;
    }
    if (S.type === 'estante') {
      const o = S.spec.opts, kind = o.H === 0.55 ? 'tv' : o.H === 'teto' ? 'teto' : 'livre';
      h += `<div class="rb-sec"><div class="rb-lab">Tipo</div><div class="rb-shapes">${[['livre', 'Estante', 'bookcase'], ['teto', 'Até ao teto', 'shelves'], ['tv', 'Móvel de TV', 'drawer2']].map(([k, n, ic]) => `<button class="rb-shape${kind === k ? ' on' : ''}" data-shelfkind="${k}">${svg(ic)}<span>${n}</span></button>`).join('')}</div></div>`;
    }
    h += `<div class="rb-sec"><button class="rb-next" data-step="modulos">Seguinte: ${STEP_NAME[S.type][1]} ${svg('right')}</button></div>`;
    return h;
  }
  const stepper = (k, v, sub) => `<div class="rb-stepper"><button data-dec="${k}" aria-label="Menos">−</button><b class="rb-mono">${v}</b><button data-inc="${k}" aria-label="Mais">+</button></div>${sub || ''}`;
  /* passo 2: módulos */
  function fitHTML(b) {
    if (!b) return '';
    const f = b.layout.fit, L = b.env.L, used = f.state === 'folga' || f.state === 'excesso' ? L - f.gap : L, show = used;
    if (f.state === 'exato') return `<div class="rb-fit ok">${svg('ok')}<span><b class="rb-mono">${m2(show)}</b> de <b class="rb-mono">${m2(L)} m</b> · sem folgas</span></div>`;
    if (f.state === 'remate') return `<div class="rb-fit ok">${svg('ok')}<span><b class="rb-mono">${m2(L)}</b> de <b class="rb-mono">${m2(L)} m</b> · remate de ${cm(f.fill)} cm</span></div>`;
    if (f.state === 'folga' && f.gap > 1.25 && f.total > 0 && L >= 4.5) return `<div class="rb-fit ok">${svg('ok')}<span><b class="rb-mono">${m2(used)}</b> de <b class="rb-mono">${m2(L)} m</b> · ${m2(f.gap)} m de parede livres</span></div>`;
    if (f.state === 'folga') return `<div class="rb-fit warn">${svg('warn')}<span><b class="rb-mono">${m2(used)}</b> de <b class="rb-mono">${m2(L)} m</b> · faltam <b class="rb-mono">${cm(f.gap)}</b></span></div>`;
    return `<div class="rb-fit bad">${svg('warn')}<span><b class="rb-mono">${m2(used)}</b> de <b class="rb-mono">${m2(L)} m</b> · a mais <b class="rb-mono">${cm(-f.gap)}</b></span></div>`;
  }
  function paletteList() {
    const t = S.type, run = S.spec.runs[S.ri];
    if (t === 'roupeiro') return Object.keys(R.INTERIOR).map(k => ({mt: 'corpo', name: R.INTERIOR[k].name, ws: '50 · 75 · 100', w: k === 'sapateira' || k === 'gavetas' ? 0.5 : 1.0, mod: {int: k, nPr: 4, nG: 3}})).concat([{mt: 'filler', name: 'Remate', ws: '3–15', w: 0.07}]);
    if (t === 'estante') return [['aberto', 'Aberta'], ['portas', 'Com portas'], ['gavetas', 'Com gavetas'], ['vidro', 'Portas de vidro']].map(([k, n]) => ({mt: 'coluna', name: n, ws: '40–100', w: 0.8, mod: {base: k, nPr: k === 'aberto' ? 5 : 3}})).concat([{mt: 'filler', name: 'Remate', ws: '3–15', w: 0.05}]);
    const order = ['base-2p', 'gav-3', 'placa-forno', 'lava', 'maquina-loica', 'coluna-frigo', 'base-1p', 'gav-2', 'gav-4', 'lava-dupla', 'coluna-forno', 'despenseiro', 'frigo-livre', 'maq-roupa', 'canto', 'filler'];
    const isl = run && run.role === 'ilha';
    return order.filter(k => !isl || R.MOD[k].kind !== 'tall').map(k => { const d = R.MOD[k], ws = d.widths; return {mt: k, name: d.name.replace(' integrada', '').replace('Frigorífico encastrado', 'Coluna frigo'), ws: ws.length === 1 ? cm(ws[0]) : ws.length === 2 ? cm(ws[0]) + ' · ' + cm(ws[1]) : cm(ws[0]) + '–' + cm(ws[ws.length - 1]), w: k === 'filler' ? 0.05 : d.w}; });
  }
  function stepModules() {
    const run = S.spec.runs[S.ri], b = S.built && S.built[S.ri];
    if (!run) return '';
    const L = b ? b.env.L : 3, lay = b && b.layout;
    let h = `<div class="rb-sec"><div class="rb-lab">Corrida · esquerda <span class="rb-arrow">→</span> direita <button class="rb-link" data-act="reverse">Inverter</button></div>`;
    // faixa à escala (com portas/janelas por cima)
    h += `<div class="rb-strip" id="rbStrip" style="--L:${L}">`;
    if (lay) {
      h += `<div class="rb-ops">${(b.env.openings || []).map(o => `<i class="${o.kind}" title="${o.kind === 'janela' ? 'Janela' : 'Porta'}" style="left:${(o.u0 / L * 100).toFixed(2)}%;width:${((o.u1 - o.u0) / L * 100).toFixed(2)}%"></i>`).join('')}</div>`;
      if (lay.start > 0) h += `<span class="rb-res" style="flex:${lay.start}" title="Canto"></span>`;
      lay.list.forEach(m => {
        const tall = m.kind === 'tall', bad = b.warnings.some(w => w.i === m.i && m.i != null);
        if (m.auto) { h += `<span class="rb-fill" style="flex:${m.w}" title="Remate ${cm(m.w)} cm"></span>`; return; }
        h += `<button class="rb-mod${m.i === S.sel ? ' on' : ''}${tall ? ' tall' : ''}${m.over ? ' over' : ''}${bad ? ' bad' : ''}" style="flex:${m.w}" data-mod="${m.i}" aria-label="${esc(modName(S.type, run.modules[m.i]))}, ${cm(m.w)} cm">${svg(iconOf(S.type, run.modules[m.i]))}<b class="rb-mono">${cm(m.w)}</b></button>`;
      });
      if (lay.fit.state === 'folga') h += `<button class="rb-gap" style="flex:${lay.fit.gap}" ${lay.fit.suggest ? `data-addw="${lay.fit.suggest}"` : ''} aria-label="Acrescentar um módulo de ${cm(lay.fit.suggest || 0)} cm">${svg('plus')}<i class="rb-mono">${cm(lay.fit.gap)}</i></button>`;
      if (L - lay.end > 0.001) h += `<span class="rb-res" style="flex:${L - lay.end}" title="Canto"></span>`;
    }
    h += `</div><div class="rb-totrow">${fitHTML(b)}<button class="rb-add" data-act="palall">${svg('plus')}<span>Módulo</span></button></div></div>`;
    // módulo escolhido
    if (S.sel != null && run.modules[S.sel]) h += selPanel(run, run.modules[S.sel]);
    // acrescentar (miniaturas reais)
    const pal = paletteList();
    h += `<div class="rb-sec"><div class="rb-lab">Acrescentar <button class="rb-link" data-act="palall">${S.pal ? 'Menos' : 'Todos · ' + pal.length}</button></div><div class="rb-pal${S.pal ? ' all' : ''}">` +
      pal.map((p, k) => `<button class="rb-card" data-pal="${k}"><span class="rb-th"><img alt="" data-thumb='${esc(JSON.stringify([S.type, p.mt, p.w, p.mod || null]))}'></span><b>${esc(p.name)}</b><span class="rb-mono">${p.ws} cm</span></button>`).join('') + `</div></div>`;
    h += msgs(b);
    return h;
  }
  function msgs(b) {
    if (!b) return '';
    const w = b.warnings.map(x => `<div class="rb-msg warn">${svg('warn')}<span>${esc(x.msg)}</span>${x.k === 'folga' && b.layout.fit.suggest ? `<button class="rb-mini" data-addw="${b.layout.fit.suggest}">Acrescentar</button>` : ''}</div>`);
    const seen = new Set(), n = b.notes.filter(x => { if (seen.has(x.msg)) return false; seen.add(x.msg); return true; }).map(x => `<div class="rb-msg ok">${svg('ok')}<span>${esc(x.msg)}</span></div>`);
    const all = w.concat(n);
    return all.length ? `<div class="rb-sec rb-msgs">${all.slice(0, 6).join('')}</div>` : '';
  }
  function chips(name, list, cur, fmtF) { return `<div class="rb-chips">${list.map(v => `<button class="rb-wch${Math.abs((+v || 0) - (+cur || 0)) < 1e-6 || v === cur ? ' on' : ''}" data-${name}="${v}">${fmtF ? fmtF(v) : cm(v)}</button>`).join('')}</div>`; }
  function selPanel(run, m) {
    const t = S.type, C = R.CATALOG[t], d = C[m.type] || R.MOD[m.type] || {}, i = S.sel;
    let h = `<div class="rb-sec rb-selp"><div class="rb-selh"><span class="rb-selic">${svg(iconOf(t, m))}</span><div class="rb-nm"><b>${esc(modName(t, m))}</b><span>Módulo ${i + 1} de ${run.modules.length} · <i class="rb-mono">${cm(m.w)} cm</i></span></div>
      <div class="rb-acts"><button class="rb-ib2" data-act="left" aria-label="Para a esquerda" ${i ? '' : 'disabled'}>${svg('left')}</button><button class="rb-ib2" data-act="right" aria-label="Para a direita" ${i < run.modules.length - 1 ? '' : 'disabled'}>${svg('right')}</button><button class="rb-ib2" data-act="dup" aria-label="Duplicar">${svg('copy')}</button><button class="rb-ib2 del" data-act="del" aria-label="Apagar">${svg('trash')}</button></div></div>`;
    h += `<div class="rb-lab sm">Largura</div>` + chips('w', d.widths || [m.w], m.w);
    if (t === 'cozinha') {
      if (d.kind === 'base') {
        const wt = m.wall || 'auto', opts = [['auto', 'Auto'], ['sup-1p', '1 porta'], ['sup-2p', '2 portas'], ['sup-bas', 'Basculante'], ['sup-vidro', 'Vidro'], ['sup-aberto', 'Aberto'], ['exaustor', 'Exaustor'], ['prateleira', 'Prateleira'], ['nenhum', 'Nada']];
        h += `<div class="rb-lab sm">Por cima</div><div class="rb-chips">${opts.map(([k, n]) => `<button class="rb-wch txt${wt === k ? ' on' : ''}" data-wallt="${k}">${n}</button>`).join('')}</div>`;
      }
      if (m.type === 'canto') h += `<div class="rb-lab sm">Lado cego</div><div class="rb-seg2">${[['esq', 'Esquerda'], ['dir', 'Direita']].map(([k, n]) => `<button class="${(m.blind || 'dir') === k ? 'on' : ''}" data-blind="${k}">${n}</button>`).join('')}</div>`;
      else if (/1p$|despenseiro/.test(m.type) || (m.type === 'lava' && m.w <= 0.5)) h += `<div class="rb-lab sm">Abertura</div><div class="rb-seg2">${[['esq', 'Puxador à esquerda'], ['dir', 'À direita']].map(([k, n]) => `<button class="${(m.hand || 'dir') === k ? 'on' : ''}" data-hand="${k}">${n}</button>`).join('')}</div>`;
      h += `<div class="rb-lab sm">Trocar por</div><div class="rb-chips">${['base-1p', 'base-2p', 'gav-2', 'gav-3', 'gav-4', 'lava', 'lava-dupla', 'placa-forno', 'maquina-loica', 'maq-roupa', 'coluna-frigo', 'frigo-livre', 'coluna-forno', 'despenseiro', 'canto'].filter(k => k !== m.type).map(k => `<button class="rb-wch txt" data-swap="${k}">${esc(R.MOD[k].short)}</button>`).join('')}</div>`;
    } else if (t === 'roupeiro' && m.type === 'corpo') {
      h += `<div class="rb-lab sm">Interior</div><div class="rb-ints">${Object.keys(R.INTERIOR).map(k => `<button class="rb-int${(m.int || 'cabide') === k ? ' on' : ''}" data-int="${k}">${svg(R.INTERIOR[k].icon)}<span>${R.INTERIOR[k].name}</span></button>`).join('')}</div>`;
      if (m.int === 'gavetas') h += `<div class="rb-row"><div class="rb-nm"><b>Gavetas</b><span>18 cm cada · até 1,20 m de altura</span></div>${stepper('nG', m.nG || 3)}</div>`;
      if (m.int === 'gavetas' || m.int === 'prateleiras' || m.int === 'sapateira') h += `<div class="rb-row"><div class="rb-nm"><b>${m.int === 'gavetas' ? 'Prateleiras por cima' : m.int === 'sapateira' ? 'Prateleiras de sapatos' : 'Prateleiras'}</b><span>${m.int === 'sapateira' ? 'inclinadas, com barra' : 'distribuídas por igual'}</span></div>${stepper('nPr', m.nPr || (m.int === 'sapateira' ? 6 : 4))}</div>`;
      h += `<div class="rb-row"><div class="rb-nm"><b>Espelho na porta</b><span>porta da esquerda deste corpo</span></div><button class="rb-tog${m.espelho ? ' on' : ''}" data-modtog="espelho" role="switch" aria-checked="${!!m.espelho}"></button></div>`;
      h += `<div class="rb-copy"><button class="rb-link" data-act="copyall">Copiar interior para todos</button></div>`;
    } else if (t === 'estante' && m.type === 'coluna') {
      h += `<div class="rb-lab sm">Base</div><div class="rb-seg2">${Object.keys(R.BASES).map(k => `<button class="${(m.base || 'aberto') === k ? 'on' : ''}" data-base="${k}">${R.BASES[k]}</button>`).join('')}</div>`;
      h += `<div class="rb-row"><div class="rb-nm"><b>Prateleiras</b><span>distribuídas por igual</span></div>${stepper('nPr', m.nPr == null ? 4 : m.nPr)}</div>`;
    }
    if (window.FurnitureEditor && typeof window.FurnitureEditor.open === 'function' && t === 'cozinha') h += `<div class="rb-copy"><button class="rb-link" data-act="editmod">${svg('edit')} Editar módulo ao pormenor</button></div>`;
    return h + `</div>`;
  }
  /* passo 3: acabamentos */
  const MAT_SETS = {
    frentes: ['lacado', 'lacado-brilho', 'carvalho', 'carvalho-claro', 'carvalho-fumado', 'nogueira', 'pinho', 'melamina'],
    corpo: ['melamina', 'lacado', 'carvalho-claro', 'carvalho', 'nogueira'],
    bancada: ['quartzo-branco', 'marmore-branco', 'marmore-verde', 'granito-preto', 'betao', 'carvalho', 'nogueira', 'inox'],
    salpico: ['quartzo-branco', 'marmore-branco', 'marmore-verde', 'granito-preto', 'betao', 'lacado', 'inox'],
    rodape: ['lacado', 'aluminio', 'inox', 'carvalho', 'melamina'],
    puxadores: ['latao', 'metal-preto', 'inox', 'aluminio'],
    interior: ['carvalho-claro', 'melamina', 'carvalho', 'lacado'],
    varao: ['aluminio', 'inox', 'latao', 'metal-preto'],
    espelho: ['vidro', 'vidro-fumado']
  };
  const slotsOf = t => t === 'cozinha' ? ['frentes', 'bancada', 'corpo', 'puxadores', 'rodape', 'salpico'] : t === 'roupeiro' ? ['frentes', 'corpo', 'interior', 'puxadores', 'varao'] : ['corpo', 'frentes', 'interior', 'puxadores'];
  const slotVal = k => Object.assign({}, R.DEF_SLOTS[S.type][k], S.spec.slots[k] || {});
  const matName = s => { const m = FM && FM.LIB[s.mat]; if (!m) return s.mat; const tn = m.tint && s.tint && FM.TINTS.find(x => x.c.toLowerCase() === String(s.tint).toLowerCase()); return tn ? m.name.replace(' mate', '') + ' ' + tn.name.toLowerCase() : m.name; };
  const sw = (id, tint, size) => { try { return FM.swatch(id, tint, size || 64); } catch (e) { return ''; } };
  function stepFinish() {
    const t = S.type, A2 = S.spec.auto, O = S.spec.opts;
    let h = '';
    // peças automáticas: interruptores com amostra e regra (cozinha.png)
    if (t === 'cozinha') {
      const bs = slotVal('bancada'), fs = slotVal('frentes'), rs = slotVal('rodape');
      h += `<div class="rb-sec"><div class="rb-lab">Peças automáticas</div>`;
      h += tog('bancada', A2.bancada !== false, sw(bs.mat, bs.tint), 'Bancada contínua', `${esc(matName(bs))} · ${cm(O.bt)} cm · altura ${cm(0.86 + O.bt)} cm`);
      if (A2.bancada !== false) h += `<div class="rb-sub">${chips('bt', [0.02, 0.03, 0.04, 0.06], O.bt, v => cm(v) + ' cm')}</div>`;
      h += tog('superiores', A2.superiores !== false, sw(fs.mat, fs.tint), 'Armários superiores', `a ${m2(O.ws)} m · fundo 35 cm${A2.led ? ' · LED por baixo' : ''}`);
      if (A2.superiores !== false) h += `<div class="rb-sub">${tog('led', !!A2.led, '', 'Fita LED por baixo', 'luz quente sobre a bancada', true)}</div>`;
      h += tog('rodape', A2.rodape !== false, sw(rs.mat, rs.tint), 'Rodapé contínuo', '10 cm · recuado 5 cm');
      h += `<div class="rb-row"><div class="rb-nm"><b>Frente entre bancada e superiores</b><span>salpico na mesma pedra</span></div></div><div class="rb-seg2">${[['sem', 'Sem'], ['baixo', '10 cm'], ['total', 'Até aos superiores']].map(([k, n]) => `<button class="${(A2.salpico || 'sem') === k ? 'on' : ''}" data-auto="salpico" data-v="${k}">${n}</button>`).join('')}</div>`;
      h += tog('paineis', A2.paineis !== false, '', 'Painéis de topo', 'nos lados soltos, na cor das frentes');
      h += `</div>`;
    }
    if (t === 'roupeiro') {
      h += `<div class="rb-sec"><div class="rb-lab">Portas e corpo</div><div class="rb-seg2">${[['batente', 'Batente'], ['correr', 'De correr'], ['nenhuma', 'Sem portas']].map(([v, n]) => `<button class="${A2.portas === v ? 'on' : ''}" data-auto="portas" data-v="${v}">${n}</button>`).join('')}</div>`;
      h += tog('rodape', A2.rodape !== false, '', 'Rodapé', '8 cm, recuado');
      if (O.H === 'teto') h += tog('sobre', A2.sobre !== false, '', 'Sobre-roupeiro', 'portas pequenas até ao teto');
      h += `</div>`;
    }
    if (t === 'estante') {
      h += `<div class="rb-sec"><div class="rb-lab">Estrutura</div>`;
      h += tog('costas', A2.costas !== false, '', 'Costas', 'fecha por trás (cor à parte)');
      h += tog('rodape', A2.rodape !== false, '', 'Rodapé', '6 cm, recuado');
      h += tog('livros', !!A2.livros, '', 'Mostrar livros', 'só para ver as proporções');
      h += `<div class="rb-row"><div class="rb-nm"><b>Fundo</b><span>profundidade das prateleiras</span></div></div>${chips('D', [0.30, 0.35, 0.40, 0.45], O.D, v => cm(v) + ' cm')}</div>`;
    }
    h += `<div class="rb-sec"><div class="rb-lab">Puxadores</div><div class="rb-seg2">${[['barra', 'Barra'], ['botao', 'Botão'], ['gola', t === 'cozinha' ? 'Gola' : 'Sem puxador']].map(([k, n]) => `<button class="${(O.pux || 'barra') === k ? 'on' : ''}" data-opt="pux" data-v="${k}">${n}</button>`).join('')}</div></div>`;
    // materiais por ranhura
    h += `<div class="rb-sec"><div class="rb-lab">Materiais</div>`;
    slotsOf(t).forEach(k => {
      const s = slotVal(k), open = S.expand === k, m = FM && FM.LIB[s.mat];
      h += `<button class="rb-mrow${open ? ' open' : ''}" data-expand="${k}"><img class="rb-sw" alt="" src="${sw(s.mat, s.tint, 72)}"><span class="rb-nm"><b>${esc(s.label || k)}</b><span>${esc(matName(s))}</span></span>${svg('right', 'chev')}</button>`;
      if (open) {
        h += `<div class="rb-mats">${(MAT_SETS[k] || MAT_SETS.frentes).filter(id => FM && FM.LIB[id]).map(id => `<button class="rb-mat${id === s.mat ? ' on' : ''}" data-mat="${k}:${id}"><img alt="" src="${sw(id, id === s.mat ? s.tint : (FM.LIB[id].tint ? (s.tint || FM.LIB[id].color) : null), 72)}"><span>${esc(FM.LIB[id].name.replace(' escovado', ''))}</span></button>`).join('')}</div>`;
        if (m && m.tint) h += `<div class="rb-tints">${FM.TINTS.map(c => `<button class="rb-tint${String(s.tint).toLowerCase() === c.c.toLowerCase() ? ' on' : ''}" data-tint="${k}:${c.c}" style="--c:${c.c}" aria-label="${esc(c.name)}" title="${esc(c.name)}"></button>`).join('')}</div>`;
      }
    });
    h += `</div>` + msgs(S.built && S.built[S.ri]);
    return h;
  }
  function tog(k, on, swatch, name, sub, small) {
    return `<div class="rb-row${small ? ' sm' : ''}">${swatch ? `<img class="rb-sw" alt="" src="${swatch}">` : ''}<div class="rb-nm"><b>${esc(name)}</b><span>${esc(sub)}</span></div><button class="rb-tog${on ? ' on' : ''}" data-tog="${k}" role="switch" aria-checked="${on}" aria-label="${esc(name)}"></button></div>`;
  }

  /* ------------------------------------------------------------------ ações */
  function changed(reframe) { S.dirty = true; draw(); render(); if (reframe) frameRun(false); }
  function curRun() { return S.spec.runs[S.ri]; }
  function onClick(e) {
    if (!S) return;
    const el = e.target.closest('button'); if (!el || el.disabled) return;
    const d = el.dataset, run = curRun(), mods = run ? run.modules : [], mm = S.sel != null ? mods[S.sel] : null;
    if (el._drag) { el._drag = false; return; }
    if (d.act === 'back') return back();
    if (d.act === 'done') return done();
    if (d.act === 'grab') { sheet.classList.toggle('low'); viewOff = null; setTimeout(() => frameRun(false), 260); return; }
    if (d.step) { S.step = d.step; draw(); render(); body.scrollTop = 0; frameRun(false); return; }
    if (d.run != null) { S.ri = +d.run; S.sel = curRun().modules.length ? 0 : null; draw(); render(); body.scrollTop = 0; return; }
    if (d.act === 'doors') { S.hideDoors = !S.hideDoors; draw(); render(); return; }
    if (d.act === 'clothes') { S.spec.auto.roupa = !S.spec.auto.roupa; changed(); return; }
    if (d.wall != null) {
      const ws = wallsInside();
      if (d.wall === 'free') setWall(null, true); else setWall(ws[+d.wall].anchor, true);
      changed(true); return;
    }
    if (d.shape) { S.shape = d.shape; if (d.shape === 'L') { const nb = R.neighbors(A.model, S.spec.runs[0].anchor); S.side = nb.right ? 'right' : 'left'; } setWall(S.spec.runs[0].anchor, false); changed(true); return; }
    if (d.side) { S.side = d.side; setWall(S.spec.runs[0].anchor, false); changed(true); return; }
    if (d.shelfkind) { const o = S.spec.opts; if (d.shelfkind === 'tv') { o.H = 0.55; o.D = 0.45; } else if (d.shelfkind === 'teto') { o.H = 'teto'; o.D = 0.35; } else { o.H = 2.0; o.D = 0.35; } if (d.shelfkind === 'tv') run.modules.forEach(x => { x.base = x.base === 'aberto' ? 'aberto' : x.base; x.nPr = 0; }); else run.modules.forEach(x => { if (!x.nPr) x.nPr = 4; }); changed(true); return; }
    if (d.opt) { const v = d.v === 'teto' ? 'teto' : isNaN(+d.v) ? d.v : +d.v; S.spec.opts[d.opt] = v; changed(d.opt === 'H'); return; }
    if (d.auto) { S.spec.auto[d.auto] = d.v; changed(); return; }
    if (d.tog) { const k = d.tog; const cur = k === 'led' || k === 'livros' ? !!S.spec.auto[k] : S.spec.auto[k] !== false; S.spec.auto[k] = !cur; changed(); return; }
    if (d.bt) { S.spec.opts.bt = +d.bt; changed(); return; }
    if (d.D) { S.spec.opts.D = +d.D; changed(); return; }
    if (d.expand) { S.expand = S.expand === d.expand ? null : d.expand; render(); return; }
    if (d.mat) { const [k, id] = d.mat.split(':'); const cur = slotVal(k); S.spec.slots[k] = Object.assign({}, S.spec.slots[k] || {}, {mat: id}); if (!(FM.LIB[id] && FM.LIB[id].tint)) delete S.spec.slots[k].tint; else if (!cur.tint) S.spec.slots[k].tint = FM.LIB[id].color; if (k === 'frentes' && S.type === 'cozinha' && !S.spec.slots.rodape) S.spec.slots.rodape = Object.assign({}, S.spec.slots.frentes); thumbCache.clear(); changed(); return; }
    if (d.tint) { const [k, c] = d.tint.split(':'); S.spec.slots[k] = Object.assign({}, slotVal(k), S.spec.slots[k] || {}, {tint: c}); delete S.spec.slots[k].label; if (k === 'frentes' && S.type === 'cozinha') { const rs = slotVal('rodape'); if (rs.mat === 'lacado') S.spec.slots.rodape = {mat: 'lacado', tint: c}; } thumbCache.clear(); changed(); return; }
    if (d.act === 'freeL' || d.inc === 'freeL' || d.dec === 'freeL') { run.L = Math.max(0.3, Math.min(8, Math.round((run.L + (d.inc ? 0.1 : -0.1)) * 100) / 100)); changed(true); return; }
    if (d.mod != null) { S.sel = +d.mod; buzz(6); draw(); render(); return; }
    if (d.act === 'reverse') { run.modules.reverse(); run.modules.forEach(x => { if (x.type === 'canto') x.blind = x.blind === 'esq' ? 'dir' : 'esq'; }); if (S.sel != null) S.sel = run.modules.length - 1 - S.sel; changed(); return; }
    if (d.act === 'palall') { if (el.classList.contains('rb-add')) { S.pal = true; render(); const p = body.querySelector('.rb-pal'); if (p) p.scrollIntoView({block: 'nearest', behavior: 'smooth'}); return; } S.pal = !S.pal; render(); return; }
    if (d.pal != null) { const p = paletteList()[+d.pal]; const nm = Object.assign({type: p.mt, w: p.w}, p.mod || {}); const at = S.sel == null ? mods.length : S.sel + 1; mods.splice(at, 0, nm); S.sel = at; buzz(8); changed(); return; }
    if (d.addw) { const w = +d.addw, nm = S.type === 'cozinha' ? {type: w >= 0.6 ? 'base-2p' : 'base-1p', w} : S.type === 'roupeiro' ? {type: 'corpo', w: [1, 0.75, 0.5].find(x => x <= w + 1e-6) || 0.5, int: 'prateleiras', nPr: 4} : {type: 'coluna', w, nPr: 4}; if (S.type === 'cozinha' && w >= 0.6 && w > 1.0) nm.w = 1.0; mods.push(nm); S.sel = mods.length - 1; changed(); return; }
    if (!mm) return;
    if (d.w) { mm.w = +d.w; changed(); return; }
    if (d.wallt) { if (d.wallt === 'auto') delete mm.wall; else mm.wall = d.wallt; changed(); return; }
    if (d.blind) { mm.blind = d.blind; changed(); return; }
    if (d.hand) { mm.hand = d.hand; changed(); return; }
    if (d.swap) { const def = R.MOD[d.swap]; mm.type = d.swap; if (!def.widths.some(x => Math.abs(x - mm.w) < 1e-6)) mm.w = def.widths.reduce((a, b) => Math.abs(b - mm.w) < Math.abs(a - mm.w) ? b : a, def.widths[0]); delete mm.wall; changed(); return; }
    if (d.int) { mm.int = d.int; if (d.int === 'sapateira' && !mm.nPr) mm.nPr = 6; changed(); return; }
    if (d.base) { mm.base = d.base; changed(); return; }
    if (d.inc === 'nG' || d.dec === 'nG') { mm.nG = Math.max(1, Math.min(6, (mm.nG || 3) + (d.inc ? 1 : -1))); changed(); return; }
    if (d.inc === 'nPr' || d.dec === 'nPr') { mm.nPr = Math.max(0, Math.min(10, (mm.nPr == null ? 4 : mm.nPr) + (d.inc ? 1 : -1))); changed(); return; }
    if (d.modtog) { mm[d.modtog] = !mm[d.modtog]; changed(); return; }
    if (d.act === 'copyall') { mods.forEach(x => { if (x.type === mm.type) { x.int = mm.int; x.nPr = mm.nPr; x.nG = mm.nG; } }); changed(); A.toast('Interior copiado para todos os corpos'); return; }
    if (d.act === 'left' && S.sel > 0) { mods.splice(S.sel - 1, 0, mods.splice(S.sel, 1)[0]); S.sel--; changed(); return; }
    if (d.act === 'right' && S.sel < mods.length - 1) { mods.splice(S.sel + 1, 0, mods.splice(S.sel, 1)[0]); S.sel++; changed(); return; }
    if (d.act === 'dup') { mods.splice(S.sel + 1, 0, clone(mm)); S.sel++; changed(); return; }
    if (d.act === 'del') { mods.splice(S.sel, 1); S.sel = mods.length ? Math.min(S.sel, mods.length - 1) : null; changed(); return; }
    if (d.act === 'editmod') {
      try {
        // o módulo leva as suas alterações por peça (mm.ov) e as ranhuras próprias «p:…» (mm.slots); runs.js aplica-as na corrida
        window.FurnitureEditor.open({tpl: R.moduleTpl(mm.type, mm.w, {slots: S.spec.slots, mod: mm, opts: S.spec.opts}), params: {pux: S.spec.opts.pux}, ov: mm.ov || {}, slots: mm.slots || {}, name: modName(S.type, mm), doneLabel: 'Aplicar',
          onDone: r => {
            if (!r) return;
            const own = {}; for (const k in (r.slots || {})) if (k.startsWith('p:')) own[k] = r.slots[k];
            if (r.ov && Object.keys(r.ov).length) mm.ov = r.ov; else delete mm.ov;
            if (Object.keys(own).length) mm.slots = own; else delete mm.slots;
            thumbCache.clear(); changed();
          }});
      } catch (err) { A.toast('O editor de móveis ainda não está disponível'); }
    }
  }
  /* arrastar na faixa para reordenar (dedo ou caneta) */
  let drag = null;
  function stripDown(e) {
    const b = e.target.closest('.rb-mod'); if (!b || !S) return;
    const strip = $('rbStrip'); if (!strip) return;
    drag = {b, id: e.pointerId, x0: e.clientX, y0: e.clientY, i: +b.dataset.mod, on: false, strip};
    b.setPointerCapture && b.setPointerCapture(e.pointerId);
    b.addEventListener('pointermove', stripMove); b.addEventListener('pointerup', stripUp); b.addEventListener('pointercancel', stripUp);
  }
  function stripMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.on && Math.abs(dx) > 8) { drag.on = true; drag.b.classList.add('drag'); S.sel = drag.i; buzz(6); }
    if (!drag.on) return;
    e.preventDefault();
    drag.b.style.transform = `translateX(${dx}px) scale(1.04)`;
    const mods = [...drag.strip.querySelectorAll('.rb-mod')];
    let to = mods.length - 1;
    for (let k = 0; k < mods.length; k++) { const r = mods[k].getBoundingClientRect(); if (e.clientX < r.left + r.width / 2) { to = k; break; } }
    const i0 = mods.indexOf(drag.b); if (to > i0) to = Math.max(i0, to - (e.clientX < mods[to].getBoundingClientRect().left + mods[to].getBoundingClientRect().width / 2 ? 1 : 0));
    drag.to = to;
    mods.forEach((m, k) => m.classList.toggle('drop', k === to && k !== i0));
  }
  function stripUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.b.removeEventListener('pointermove', stripMove); d.b.removeEventListener('pointerup', stripUp); d.b.removeEventListener('pointercancel', stripUp);
    if (!d.on) return;
    d.b._drag = true; setTimeout(() => { d.b._drag = false; }, 50);
    const mods = curRun().modules, mods2 = [...d.strip.querySelectorAll('.rb-mod')].map(x => +x.dataset.mod);
    const from = d.i, to = d.to == null ? mods2.indexOf(from) : d.to;
    const posFrom = mods2.indexOf(from), item = mods[from];
    const order = mods2.slice(); order.splice(posFrom, 1); order.splice(to, 0, from);
    curRun().modules = order.map(k => mods[k]);
    S.sel = curRun().modules.indexOf(item);
    changed();
  }

  /* ------------------------------------------------------------------ toques no 3D: parede (passo 1) ou módulo */
  const rc = new THREE.Raycaster();
  A.EXT.downHooks.unshift((tool, x, y) => {
    if (!S) return false;
    if (S.step === 'parede') {
      const h = A.hitFace(x, y); if (!h) return true;
      const an = R.anchorOf(A.model, h.fi);
      if (an) { const ws = wallsInside(); const w = ws.find(q => q.fi === h.fi); setWall(w ? w.anchor : an, true); changed(true); buzz(8); }
      else A.toast('Toca numa parede (face vertical)');
      return true;
    }
    const r = A.cv.getBoundingClientRect();
    rc.setFromCamera({x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1}, A.camera);
    const hits = rc.intersectObjects(prevGroup.children, true).filter(h => h.object.isMesh && h.object.userData.part);
    if (!hits.length) return true;
    const p = hits[0].object.userData.part, g = hits[0].object.parent, ri = g.userData.run;
    const mk = /^[mw](\d+)\//.exec(p.key + '/'), b = S.built[ri];
    if (mk && b) { const it = b.layout.list[+mk[1]]; if (it && it.i != null && !it.auto) { S.ri = ri; S.sel = it.i; if (S.step !== 'modulos') S.step = 'modulos'; buzz(6); draw(); render(); } }
    return true;
  });
  A.EXT.onFrame.push(() => {
    camStep(); if (S) { applyOffset(); tags(); }
    wallMenu(); instEditLabel();
  });
  addEventListener('keydown', e => { if (S && e.key === 'Escape') { e.preventDefault(); back(); } }, true);

  /* ------------------------------------------------------------------ menu da parede selecionada */
  let wm = null, wmKey = '';
  function wallMenu() {
    const sel = A.sel, one = !S && sel && sel.f && sel.f.size === 1 && (!sel.e || !sel.e.size) && A.tool === 'select';
    let key = '';
    if (one) { const fi = [...sel.f][0]; key = fi + ':' + (A.model.f[fi] ? A.model.f[fi].o.length : 0); }
    if (key !== wmKey) {
      wmKey = key;
      if (!wm) { wm = document.createElement('div'); wm.id = 'rbWallMenu'; wm.className = 'rb-wm'; wm.setAttribute('role', 'menu'); document.body.append(wm);
        wm.addEventListener('click', e => { const b = e.target.closest('[data-wm]'); if (!b) return; const fi = +wm.dataset.fi; open(b.dataset.wm, {fi}); }); }
      const fi = key ? +key.split(':')[0] : -1, an = fi >= 0 ? R.anchorOf(A.model, fi) : null;
      if (!an) { wm.classList.remove('show'); return; }
      const fr = R.frameOf(A.model, fi);
      wm.dataset.fi = fi;
      wm.innerHTML = `<span class="rb-wmh">${svg('wall')}<b>${esc(R.wallName(an.n))}</b><i class="rb-mono">${m2(fr.L)} m</i></span><button data-wm="cozinha" role="menuitem">${svg('oven')}Cozinha nesta parede</button><button data-wm="roupeiro" role="menuitem">${svg('ward')}Roupeiro nesta parede</button><button data-wm="estante" role="menuitem">${svg('bookcase')}Estante</button>`;
      wm.classList.add('show');
    }
  }
  /* «Editar cozinha» no menu do objeto quando o objeto é uma corrida */
  let ieKey = '';
  function selectedRun() {
    const f = window.SkretchFeatures, ids = f && f.selected ? f.selected() : [];
    if (ids.length !== 1) return null;
    const it = (A.model.inst || []).find(i => i.id === ids[0]), d = it && A.model.defs[it.def];
    return d && d.run ? {it, d} : null;
  }
  function instEditLabel() {
    const s = selectedRun(), key = s ? s.it.id : '';
    if (key === ieKey) return; ieKey = key;
    const b = $('instEdit'); if (!b) return; const sp = b.querySelector('span');
    if (s && sp) sp.textContent = 'Editar ' + TYPE_NAME[s.d.run.type || 'cozinha'].toLowerCase();   // o resto do rótulo é de features.js (selBar)
    b.classList.toggle('rb-runedit', !!s);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('#instEdit, #instColor'); if (!b) return;
    const s = selectedRun(); if (!s) return;
    e.stopPropagation(); e.preventDefault();
    open(s.d.run.type || 'cozinha', {instId: s.it.id, sel: lastModAt(s), step: b.id === 'instColor' ? 'acab' : null});
  }, true);
  // módulo onde se tocou por último (para abrir o construtor já com ele escolhido)
  let lastTap = null;
  A.cv.addEventListener('pointerdown', e => { lastTap = {x: e.clientX, y: e.clientY}; }, {passive: true});
  function lastModAt(s) {
    if (!lastTap) return null;
    try {
      const r = A.cv.getBoundingClientRect(); rc.setFromCamera({x: (lastTap.x - r.left) / r.width * 2 - 1, y: -(lastTap.y - r.top) / r.height * 2 + 1}, A.camera);
      const hit = rc.intersectObjects(A.scene.children, true).find(h => h.object.isMesh && h.object.userData.inst === s.it.id); if (!hit) return null;
      const inv = new THREE.Matrix4().fromArray(s.it.T).invert(), p = hit.point.clone().applyMatrix4(inv);
      const run = s.d.run.runs[s.d.run.idx], L = run.L || 3, u = p.x + L / 2;
      const lay = R.layout(s.d.run, run, R.envFor(A.model, s.d.run, s.d.run.idx));
      const it = lay.list.find(m => u >= m.x0 - 1e-6 && u <= m.x1 + 1e-6 && m.i != null && !m.auto); return it ? it.i : null;
    } catch (e) { return null; }
  }

  /* ------------------------------------------------------------------ paredes mudaram → corridas presas a elas voltam a calcular-se */
  let refreshT = 0, inRefresh = false;
  A.EXT.onRebuild.push(opts => {
    if (inRefresh || (opts && opts.geom) || S) return;
    if (!(A.model.inst || []).some(it => { const d = A.model.defs[it.def]; return d && d.run; })) return;
    clearTimeout(refreshT);
    refreshT = setTimeout(() => {
      if (A.st || S) return;
      let ch = [];
      try { ch = R.refresh(A.model, K); } catch (e) { console.warn(e); return; }
      if (!ch.length) return;
      inRefresh = true; try { A.save(); A.rebuild(); } finally { inRefresh = false; }
      const w = [].concat(...ch.map(c => c.warnings));
      A.toast((ch.length === 1 ? 'A parede mudou: corrida recalculada' : 'As paredes mudaram: ' + ch.length + ' corridas recalculadas') + (w.length ? ' · ' + w[0].msg : ''));
    }, 0);
  });

  /* ------------------------------------------------------------------ entrada no catálogo («Construir») */
  function libRow() {
    const card = (t, ic, name, sub) => `<button class="rb-lcard" data-build="${t}" aria-label="Construir ${name.toLowerCase()} à medida: ${sub}"><span class="rb-lic">${svg(ic)}</span><span class="rb-ltx"><b>${name}</b><small>${sub}</small></span></button>`;
    return `<div class="rb-lrow" role="group" aria-label="Construir à medida">${card('cozinha', 'oven', 'Cozinha', 'à medida')}${card('roupeiro', 'ward', 'Roupeiro', 'por corpos')}${card('estante', 'bookcase', 'Estante', 'por colunas')}</div>`;
  }
  window.RunBuilder = {open, close: () => close(true), done, libRow, get state() { return S; }, refresh: () => R.refresh(A.model, K), _built: () => S && S.built};
})();
