/* Skretch Down — Editor de móveis (Mobília v2, fases F1 + F2).
   Ecrã inteiro: palco 3D próprio (three r128, luz de estúdio, sombra de contacto, cotas em mono) e folha com
   Medidas · Peças · Materiais · Variantes. Um dedo roda, dois dedos aproximam/deslocam, toque escolhe a peça,
   toque duplo enquadra. Anular/Refazer dentro do editor; «Concluir» aplica tudo como UM passo de anular no modelo.

   API (para o catálogo, «Os meus móveis» e o construtor de corridas):
     FurnitureEditor.open({instId})                        editar um móvel já posto (v2, v1 com modelo v2, ou v1 «só medidas»)
     FurnitureEditor.open({tpl, params, slots, ov, name, onDone(payload), onCancel()})   modelo solto; onDone recebe a definição v2
     FurnitureEditor.canEdit(instId) · close() · isOpen() · hooks {saveMine(payload), split(instId, keys)}
   payload = {name, cat, geo, v:2, tpl:'id@rev', params, slots, ov, parts} (pronto para Kernel.defFromGeo). */
(function () {
  'use strict';
  const A = window.SkretchApp, THREE = window.THREE;
  if (!A || !THREE) return;
  const K = A.K || window.Kernel;
  const F2 = () => window.Furn2, CAT = () => window.Furn2Catalog, FM = () => window.FurnMat, FMF = () => window.FurnMatFactory;
  const LIB = () => window.Library;
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const buzz = ms => { try { if (A.buzz) A.buzz(ms || 4); else if (navigator.vibrate) navigator.vibrate(ms || 4); } catch (e) {} };
  const settings = () => (window.SkretchFeatures && window.SkretchFeatures.settings) || {};
  const teto = () => +settings().wallHeight || 2.6;
  const fm2 = v => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(2).replace('.', ',').replace('-', '−');
  const fmV = (v, step) => { const d = step && step < 0.01 && Math.abs(v * 100 - Math.round(v * 100)) > 1e-6 ? 3 : 2; return (Math.round(v * 1000) / 1000).toFixed(d).replace('.', ','); };
  const cm = v => String(Math.round(v * 100));
  const ACC = 0x1A6FE0;

  /* ================= ícones ================= */
  const P = {
    back: 'M15 5l-7 7 7 7', check: 'M5 12.5l4.5 4.5L19 7.5', undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    eyeoff: 'M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.7M6.4 6.5C3.9 8.2 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2',
    layers: 'M12 3 2.5 8 12 13l9.5-5zM2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5', dooropen: 'M4 21h16M6 21V4l8-1.5V21M14 4.5h4V21M11 12v1.5',
    ruler: 'M2.5 8.5h19v7h-19zM6 8.5v3M9.5 8.5v4.5M13 8.5v3M16.5 8.5v4.5M20 8.5v3', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    palette: 'M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.4-1.2-1.6-1.2-3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3zM7.5 12.5h.01M9 8h.01M14 7h.01M17.5 10h.01',
    variants: 'M3.5 6.5h11v11h-11zM14.5 9.5l6-3v11l-6-3', focus: 'M12 3v4M12 17v4M3 12h4M17 12h4M9 9h6v6H9z', scissors: 'M6 6m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M6 18m-2.5 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M8 7.5 20 18M8 16.5 20 6',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
    rotate: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4', close: 'M6 6l12 12M18 6 6 18', chev: 'M9 6l6 6-6 6', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', copy: 'M8 8h12v12H8zM4 16V4h12',
    star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.8z', light: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
    info: 'M12 8h.01M11 12h1v5h1M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', warn: 'M12 4 2.5 20h19zM12 10v4.5M12 17.5h.01', ok: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l3 3 5-6',
    // papéis das peças
    estrutura: 'M3.5 9.5h17v6h-17zM5.5 15.5v2M18.5 15.5v2', braco: 'M7 6.5h4v11H7zM11 13.5h7', almofada: 'M4.5 8h15a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z',
    pe: 'M9 4h6l-1.5 16h-3z', porta: 'M6 3.5h12v17H6zM14.5 11v2', gaveta: 'M4 6h16v12H4zM4 12h16M10.5 9h3M10.5 15h3', puxador: 'M5 12h14M7 9v6M17 9v6',
    prateleira: 'M3.5 7h17M3.5 12h17M3.5 17h17M5 4v16M19 4v16', tampo: 'M3 9h18v3H3zM6 12v8M18 12v8', varao: 'M3 7h18M7 7v3l-3 6h6l-3-6M17 7v3', decor: 'M12 21c-4 0-6-3-6-6 0-4 6-11 6-11s6 7 6 11c0 3-2 6-6 6z',
    rodape: 'M3 18.5h18M5 15.5h14v3H5z', estofo: 'M5 4.5h14v10H5zM8 8h.01M12 8h.01M16 8h.01M8 11h.01M12 11h.01M16 11h.01M5 14.5l-1.5 5M19 14.5l1.5 5',
    // pictogramas de opções
    'arm-wide': 'M3 9h6v9H3zM9 13h12v5H9z', 'arm-thin': 'M3 9h3v9H3zM6 13h15v5H6z', 'arm-none': 'M3 13h18v5H3z',
    'leg-taper': 'M4 7h16v3H4zM6.5 10l1 9M17.5 10l-1 9', 'leg-metal': 'M4 7h16v3H4zM6 10v9M18 10v9', 'leg-square': 'M4 7h16v3H4zM6 10h2v9H6zM16 10h2v9h-2z', plinth: 'M4 6h16v10H4zM6 16h12v3H6z',
    'hb-soft': 'M5 4h14a1.5 1.5 0 0 1 1.5 1.5V12h-17V5.5A1.5 1.5 0 0 1 5 4zM3.5 12h17v5h-17z', 'hb-flat': 'M4 4h16v8H4zM3.5 12h17v5h-17z', 'hb-slat': 'M5 4v8M8.5 4v8M12 4v8M15.5 4v8M19 4v8M3.5 12h17v5h-17z', 'hb-none': 'M3.5 12h17v5h-17z',
    'h-bar': 'M5 4h14v16H5zM15 8v8', 'h-knob': 'M5 4h14v16H5zM15 12h.01M15 12m-1.3 0a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0', 'h-gola': 'M5 6h14v14H5zM5 4h14',
    door: 'M6 3.5h12v17H6zM14.5 11v2', slide: 'M4 4h10v16H4zM10 4h10v16H10z', drawers: 'M4 4h16v16H4zM4 9.5h16M4 15h16M11 6.8h2M11 12.3h2M11 17.6h2', canape: 'M3.5 9h17v9h-17zM3.5 12h17M10 15h4', bed: 'M3 18V8M3 14h18v4M21 18v-4M6 11h4v3H6z',
    'top-rect': 'M3 8h18v8H3z', 'top-oval': 'M7 8h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8z', 'top-round': 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', trestle: 'M3 7h18M6 7v12M18 7v12M4 19h4M16 19h4M6 12h12', pedestal: 'M4 7h16M12 7v10M7 19h10',
    'shelf-open': 'M4 4h16v16H4zM4 12h16', hanger: 'M4 6h16M12 6v2a2 2 0 1 1 2 2l-8 6h12l-6-4.5', hanger2: 'M4 5h16M4 13h16M8 5v6M16 5v6M8 13v6M16 13v6', shelves: 'M4 4h16v16H4zM4 9h16M4 14h16'
  };
  const ic = (k, cls) => `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k] || P.grid}"/></svg>`;

  /* ================= estado ================= */
  let S = null;            // sessão de edição
  let D = null;            // nós do DOM
  let G = null;            // renderizador do palco

  function capture(t, e) { try { t.setPointerCapture(e.pointerId); } catch (x) {} }
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(cls, html, label) { const b = el('button', cls, html); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; }

  /* ================= DOM ================= */
  function ensureDom() {
    if (D) return D;
    const root = el('div', 'fe'); root.id = 'furnEditor'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Editor de móvel'); root.hidden = true;
    root.innerHTML = `
      <div class="fe-stage" id="feStage"><div class="fe-grid"></div><canvas id="feCv"></canvas><div class="fe-tags" id="feTags"></div>
        <div class="fe-left" id="feLeft"></div>
        <div class="fe-ur"><button type="button" id="feUndo" aria-label="Anular">${ic('undo')}</button><button type="button" id="feRedo" aria-label="Refazer">${ic('redo')}</button></div>
        <div class="fe-hint" id="feHint">${ic('rotate', 's')}<span>Arrasta para rodar · dois dedos para aproximar</span></div>
        <div class="fe-selbar" id="feSelbar" role="toolbar" aria-label="Peça selecionada"></div>
        <div class="fe-note" id="feNote" role="status" aria-live="polite"></div>
      </div>
      <div class="fe-top"><button type="button" class="fe-ic" id="feBack" aria-label="Voltar">${ic('back')}</button>
        <div class="fe-ttl"><b id="feName"></b><span class="mono" id="feDims"></span></div>
        <button type="button" class="fe-done" id="feDone">${ic('check')}<span>Concluir</span></button></div>
      <div class="fe-sheet" id="feSheet"><div class="fe-grab" id="feGrab" aria-hidden="true"><i></i></div>
        <div class="fe-tabs" role="tablist" id="feTabs">
          <button type="button" role="tab" data-tab="medidas">${ic('ruler')}<span>Medidas</span></button>
          <button type="button" role="tab" data-tab="pecas">${ic('grid')}<span>Peças</span></button>
          <button type="button" role="tab" data-tab="materiais">${ic('palette')}<span>Materiais</span></button>
          <button type="button" role="tab" data-tab="variantes">${ic('variants')}<span>Variantes</span></button></div>
        <div class="fe-body" id="feBody"></div></div>
      <div class="fe-modal" id="feModal" hidden></div>`;
    document.body.append(root);
    const $ = id => root.querySelector('#' + id);
    D = {root, stage: $('feStage'), cv: $('feCv'), tags: $('feTags'), left: $('feLeft'), undo: $('feUndo'), redo: $('feRedo'), hint: $('feHint'), selbar: $('feSelbar'), note: $('feNote'),
      back: $('feBack'), name: $('feName'), dims: $('feDims'), done: $('feDone'), sheet: $('feSheet'), grab: $('feGrab'), tabs: $('feTabs'), body: $('feBody'), modal: $('feModal')};
    D.undo.onclick = () => undo(); D.redo.onclick = () => redo();
    D.back.onclick = () => back(); D.done.onclick = () => finish();
    D.tabs.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && !b.disabled) setTab(b.dataset.tab); });
    gestures(); sheetDrag();
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !window.MeasureKeypad.isOpen()) { e.preventDefault(); if (!D.modal.hidden) closeModal(); else back(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    });
    addEventListener('resize', () => { if (S) { layout(); req(); } });
    return D;
  }

  /* ================= palco 3D ================= */
  function ensureGL() {
    if (G) return G;
    const R = new THREE.WebGLRenderer({canvas: D.cv, antialias: true, alpha: true, powerPreference: 'high-performance'});
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.VSMShadowMap;
    R.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    // ambiente: sala branca com 3 softboxes → reflexos credíveis nos metais e lacados
    const env = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 12), new THREE.MeshBasicMaterial({color: 0x9a9ea6, side: THREE.BackSide})); room.position.y = 2.5; env.add(room);
    const sb = (w, h, x, y, z, i, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(i, i, i), side: THREE.DoubleSide})); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); env.add(m); };
    sb(5, 2.5, 0, 5.4, 0, 6, 0, Math.PI / 2); sb(2.5, 3, -5.8, 2.5, 1, 3.2, Math.PI / 2); sb(3, 2, 3, 2.6, 5.8, 2.2, Math.PI);
    const floorE = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({color: 0x6a645c})); floorE.rotation.x = -Math.PI / 2; floorE.position.y = -0.49; env.add(floorE);
    const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(env, 0.03).texture; pm.dispose();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfc4, 0.6));
    const sun = new THREE.DirectionalLight(0xfff4e6, 2.2); sun.position.set(-1.6, 6, 3.2); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 12; sun.shadow.blurSamples = 12; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({opacity: 0.16})); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    const world = new THREE.Group(); scene.add(world);
    const over = new THREE.Group(); scene.add(over);     // contornos, cotas e caixa de seleção
    const cam = new THREE.PerspectiveCamera(30, 1, 0.02, 80);
    // sombra de contacto suave
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.5}));
    contact.rotation.x = -Math.PI / 2; contact.renderOrder = -1; scene.add(contact);
    G = {R, scene, sun, ground, world, over, cam, contact, meshes: [], ray: new THREE.Raycaster(), dirty: true, raf: 0, w: 0, h: 0, lineMat: new THREE.LineBasicMaterial({color: 0x1B1D21, transparent: true, opacity: 0.45}),
      selMat: new THREE.LineBasicMaterial({color: ACC, transparent: true, opacity: 0.95})};
    if (window.SkretchStudio && FMF()) { FMF().studio = window.SkretchStudio.matsFor(R, req, window.SkretchRender.soft ? .5 : 1); D.cv.addEventListener('webglcontextrestored', () => { FMF().studio.reset(); FMF().studio.tx.reset(); if (S && S.res) buildMeshes(); }, false); }
    D.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); }, false);
    return G;
  }
  function req() { if (!G || G.raf) return; G.raf = requestAnimationFrame(draw); }
  function layout() {
    if (!D || !G) return;
    const r = D.stage.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w !== G.w || h !== G.h) { G.w = w; G.h = h; G.R.setSize(w, h, false); G.cam.aspect = w / h; G.cam.updateProjectionMatrix(); }
  }
  /* câmara orbital: yaw/pitch em graus à volta do centro da caixa; enquadra a esfera envolvente com folga
     para a barra de cima e as etiquetas das cotas */
  function frame(reset) {
    if (!S || !S.res) return;
    const [mn, mx] = S.res.dims.box, size = new THREE.Vector3(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
    // zona útil do palco: sem a barra de cima + fichas (~110 px) e sem as cotas/dica de baixo (~56 px)
    const he = Math.max(120, G.h - (tabletLay() ? 140 : 196)), we = Math.max(120, G.w - 64);
    const rad = Math.max(0.25, size.length() / 2), vf = 2 * Math.atan(Math.tan(G.cam.fov * Math.PI / 360) * he / G.h), hf = 2 * Math.atan(Math.tan(G.cam.fov * Math.PI / 360) * we / G.h);
    const fit = rad / Math.sin(Math.min(vf, hf) / 2) * 0.92;
    if (reset || !S.view) S.view = {yaw: 28, pitch: 16, dist: fit, tx: (mn[0] + mx[0]) / 2, ty: (mn[1] + mx[1]) / 2, tz: (mn[2] + mx[2]) / 2, fit};
    else { if (S.view.fit && Math.abs(fit / S.view.fit - 1) > 0.04) S.view.dist *= fit / S.view.fit; S.view.fit = fit; S.view.tx = (mn[0] + mx[0]) / 2 + (S.view.px || 0); S.view.ty = (mn[1] + mx[1]) / 2 + (S.view.py || 0); S.view.tz = (mn[2] + mx[2]) / 2; }
  }
  function placeCam() {
    const v = S.view, y = v.yaw * Math.PI / 180, p = v.pitch * Math.PI / 180, c = new THREE.Vector3(v.tx, v.ty, v.tz);
    G.cam.position.set(c.x + v.dist * Math.sin(y) * Math.cos(p), c.y + v.dist * Math.sin(p), c.z + v.dist * Math.cos(y) * Math.cos(p));
    G.cam.lookAt(c);
    // a barra de cima tapa ~70 px: desloca a imagem um pouco para baixo
    const off = tabletLay() ? 26 : 20;   // centro da zona útil um pouco abaixo do centro do palco
    G.cam.setViewOffset(G.w, G.h, 0, -off, G.w, G.h); G.cam.updateProjectionMatrix();
  }
  function draw() {
    G.raf = 0; if (!S || D.root.hidden) return;
    layout(); placeCam();
    if (S.doorAnim != null) { stepDoors(); }
    if (FMF() && FMF().studio && FMF().studio.step()) req();   // uma textura por fotograma
    G.R.render(G.scene, G.cam);
    placeTags();
  }

  /* ---- malhas por peça ---- */
  function clearWorld() {
    for (const m of G.meshes) { m.geometry.dispose(); if (m.userData.own) m.material.dispose(); }
    G.meshes = [];
    while (G.world.children.length) G.world.remove(G.world.children[0]);
    while (G.over.children.length) { const o = G.over.children[0]; G.over.remove(o); if (o.geometry) o.geometry.dispose(); if (o.userData.own && o.material) o.material.dispose(); }
  }
  function slotOf(res, p) { return (res.slots && res.slots[p.slot]) || {mat: 'lacado'}; }
  function buildMeshes() {
    clearWorld();
    const res = S.view3d, fmf = FMF(), sel = S.sel ? S.sel.keys : null, iso = S.iso;
    const doorParts = S.mode === 'v2' ? doorSet(res) : new Set();
    if (S.mode === 'v1') {
      const vg = S.item && S.item.veg && window.ExtMats, r = vg ? {g: ExtMats.vegGeo(S.item.veg, S.params), mats: ExtMats.veg()} : fmf.forDef({geo: res.geo}, 'studio'), m = new THREE.Mesh(r.g, r.mats); m.castShadow = m.receiveShadow = true; G.world.add(m); G.meshes.push(m);
    } else for (const p of res.parts) {
      if (iso && !iso.has(p.key)) continue;
      if (S.doors === 'hide' && doorParts.has(p.key)) continue;
      const spec = slotOf(res, p), m = FM().LIB[spec.mat] || FM().LIB.lacado;
      const g = fmf.faceGeometry(res.geo, p.f0, p.f1, CAT().grainOf(p), m.tile || 1, spec.grain === 'cross' && fmf.hasGrain(m));
      let mat = fmf.material(spec, 'studio');
      const on = sel && sel.has(p.key);
      let own = false;
      if (on) { mat = fmf.clone(mat); own = true; mat.emissive = new THREE.Color(ACC); mat.emissiveIntensity = S.tab === 'materiais' ? 0.05 : 0.26; mat.polygonOffset = true; mat.polygonOffsetFactor = 1; mat.polygonOffsetUnits = 1; }
      else if (sel && S.ghost) { mat = fmf.clone(mat); own = true; mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false; }
      const mesh = new THREE.Mesh(g, mat); mesh.userData.part = p; mesh.userData.own = own;
      mesh.castShadow = m.kind !== 'vidro' && m.kind !== 'luz' && p.role !== 'decor'; mesh.receiveShadow = true;
      if (S.doors === 'open' && doorParts.has(p.key)) mesh.userData.door = doorOf(res, p);
      G.world.add(mesh); G.meshes.push(mesh);
      if (on) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 30), G.selMat); e.renderOrder = 10; e.userData.follow = mesh; G.over.add(e); }
    }
    if (S.doors === 'open') S.doorAnim = S.doorAnim == null ? 0 : S.doorAnim;
    // seleção de grupo (coluna, gavetas): caixa azul com véu
    if (S.sel && S.sel.box) {
      const bb = new THREE.Box3(); res.parts.filter(p => sel.has(p.key)).forEach(p => { bb.expandByPoint(new THREE.Vector3(...p.box[0])); bb.expandByPoint(new THREE.Vector3(...p.box[1])); });
      if (!bb.isEmpty()) {
        bb.expandByScalar(0.012);
        const h = new THREE.Box3Helper(bb, ACC); h.material.depthTest = false; h.userData.own = true; h.renderOrder = 11; G.over.add(h);
        const sz = bb.getSize(new THREE.Vector3()), f = new THREE.Mesh(new THREE.BoxGeometry(sz.x, sz.y, sz.z), new THREE.MeshBasicMaterial({color: ACC, transparent: true, opacity: 0.07, depthWrite: false}));
        f.userData.own = true; f.position.copy(bb.getCenter(new THREE.Vector3())); G.over.add(f);
      }
    }
    // sombra de contacto + sombra do sol à medida da pegada
    const [mn, mx] = res.dims.box;
    G.contact.scale.set((mx[0] - mn[0]) * 1.25 + 0.35, (mx[2] - mn[2]) * 1.35 + 0.35, 1); G.contact.position.set((mn[0] + mx[0]) / 2, 0.002, (mn[2] + mx[2]) / 2);
    const e = Math.max(mx[0] - mn[0], mx[2] - mn[2], mx[1] - mn[1]) * 0.9 + 0.6, sc = G.sun.shadow.camera;
    Object.assign(sc, {left: -e, right: e, top: e, bottom: -e, near: 0.5, far: 20}); sc.updateProjectionMatrix();
    G.sun.position.set((mn[0] + mx[0]) / 2 - 1.6, 6, (mn[2] + mx[2]) / 2 + 3.2); G.sun.target.position.set((mn[0] + mx[0]) / 2, 0, (mn[2] + mx[2]) / 2); G.sun.target.updateMatrixWorld();
    dimLines(res);
    req();
  }
  // portas e os puxadores que lhes pertencem
  function doorSet(res) {
    const doors = res.parts.filter(p => p.role === 'porta'), out = new Set(doors.map(p => p.key));
    for (const p of res.parts) if (p.role === 'puxador' && doorOf(res, p)) out.add(p.key);
    return out;
  }
  function doorOf(res, p) {
    if (p.role === 'porta') return p;
    const cx = (p.box[0][0] + p.box[1][0]) / 2, cy = (p.box[0][1] + p.box[1][1]) / 2;
    return res.parts.find(d => d.role === 'porta' && cx >= d.box[0][0] - 1e-3 && cx <= d.box[1][0] + 1e-3 && cy >= d.box[0][1] && cy <= d.box[1][1] && p.box[0][2] >= d.box[1][2] - 0.012) || null;
  }
  // abrir portas: rodam 0 → 75° à volta do eixo (pivot) em ~300 ms
  function stepDoors() {
    S.doorAnim = Math.min(1, S.doorAnim + 0.08);
    const k = 1 - Math.pow(1 - S.doorAnim, 3);
    for (const m of G.meshes) {
      const d = m.userData.door; if (!d) continue;
      const pv = d.pivot || [d.box[0][0], 0, d.box[1][2]], left = Math.abs(pv[0] - d.box[0][0]) < Math.abs(pv[0] - d.box[1][0]);
      const a = (left ? -1 : 1) * k * 75 * Math.PI / 180;
      m.matrixAutoUpdate = false;
      m.matrix.makeTranslation(pv[0], 0, pv[2]).multiply(new THREE.Matrix4().makeRotationY(a)).multiply(new THREE.Matrix4().makeTranslation(-pv[0], 0, -pv[2]));
      m.matrixWorldNeedsUpdate = true;
    }
    G.over.children.forEach(o => { if (o.userData.follow) { o.matrixAutoUpdate = false; o.matrix.copy(o.userData.follow.matrix); o.matrixWorldNeedsUpdate = true; } });
    if (S.doorAnim < 1) req(); else S.doorAnim = 1;
  }

  /* ---- cotas: linhas no 3D, etiquetas em HTML ---- */
  function dimLines(res) {
    const [mn, mx] = res.dims.box, off = 0.07, pts = [];
    const seg = (a, b) => pts.push(new THREE.Vector3(...a), new THREE.Vector3(...b));
    const z = mx[2] + off, x = mx[0] + off;
    seg([mn[0], 0.001, z], [mx[0], 0.001, z]); seg([mn[0], 0.001, z - 0.03], [mn[0], 0.001, z + 0.03]); seg([mx[0], 0.001, z - 0.03], [mx[0], 0.001, z + 0.03]);
    seg([x, mn[1], mx[2]], [x, mx[1], mx[2]]); seg([x - 0.03, mx[1], mx[2]], [x + 0.03, mx[1], mx[2]]);
    seg([x, 0.001, mn[2]], [x, 0.001, mx[2]]); seg([x - 0.03, 0.001, mn[2]], [x + 0.03, 0.001, mn[2]]);
    const g = new THREE.BufferGeometry().setFromPoints(pts), l = new THREE.LineSegments(g, G.lineMat); G.over.add(l);
  }
  function proj(p) { const v = new THREE.Vector3(...p).project(G.cam); return [(v.x + 1) / 2 * G.w, (1 - v.y) / 2 * G.h, v.z < 1]; }
  function placeTags() {
    if (!S.res) return;
    const [mn, mx] = S.view3d.dims.box, off = 0.07, d = dimVals();
    const want = [
      {k: 'w', ax: 'x', p: [(mn[0] + mx[0]) / 2, 0, mx[2] + off], v: d.w},
      {k: 'h', ax: 'y', p: [mx[0] + off, (mn[1] + mx[1]) / 2, mx[2]], v: d.h},
      {k: 'd', ax: 'z', p: [mx[0] + off, 0, (mn[2] + mx[2]) / 2], v: d.d}
    ];
    if (!S.tags) {
      S.tags = {};
      D.tags.innerHTML = '';
      for (const t of want) {
        const b = btn('fe-tag mono ' + t.ax, '', {w: 'Largura', h: 'Altura', d: 'Profundidade'}[t.k]);
        b.onclick = e => { e.stopPropagation(); editDim(t.k); };
        D.tags.append(b); S.tags[t.k] = b;
      }
      const lab = el('div', 'fe-tag mono acc fe-plabel'); lab.hidden = true; D.tags.append(lab); S.tags.part = lab;
    }
    const focus = S.focusDim, Q = {};
    for (const t of want) { const b = S.tags[t.k]; b.textContent = fm2(t.v); Q[t.k] = proj(t.p); }
    // móveis baixos e compridos: a cota da altura caía em cima da do fundo; sobe ao longo da aresta até não tocar nas outras
    const sz = k => [S.tags[k].offsetWidth || 56, S.tags[k].offsetHeight || 30];
    for (const o of ['d', 'w']) {
      const a = Q.h, c = Q[o]; if (!a[2] || !c[2]) continue;
      const [aw, ah] = sz('h'), [cw, ch] = sz(o);
      if (Math.abs(a[0] - c[0]) < (aw + cw) / 2 + 4 && Math.abs(a[1] - c[1]) < (ah + ch) / 2 + 4) a[1] = Math.max(ah / 2 + 2, c[1] - (ah + ch) / 2 - 6);
    }
    for (const t of want) {
      const b = S.tags[t.k], q = Q[t.k];
      b.style.transform = `translate(${Math.round(q[0])}px,${Math.round(q[1])}px) translate(-50%,-50%)`;
      b.hidden = !q[2] || !!S.iso; b.classList.toggle('on', focus === t.k);
      b.classList.toggle('ro', !dimSpec(t.k));
    }
    // etiqueta da peça selecionada: nome · largura
    const lab = S.tags.part;
    if (S.sel && S.sel.keys.size && S.mode === 'v2') {
      const ps = S.view3d.parts.filter(p => S.sel.keys.has(p.key));
      if (ps.length) {
        const bb = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; ps.forEach(p => { for (let a = 0; a < 3; a++) { bb[0][a] = Math.min(bb[0][a], p.box[0][a]); bb[1][a] = Math.max(bb[1][a], p.box[1][a]); } });
        const p0 = ps[0], wx = p0.box[1][0] - p0.box[0][0];
        lab.textContent = S.sel.label + ' · ' + cm(wx) + ' cm';
        const q = proj([(bb[0][0] + bb[1][0]) / 2, bb[1][1], (bb[0][2] + bb[1][2]) / 2]);
        lab.style.transform = `translate(${Math.round(q[0])}px,${Math.round(q[1] - 18)}px) translate(-50%,-100%)`; lab.hidden = !q[2];
      } else lab.hidden = true;
    } else if (S.hover && S.mode === 'v2') {
      const q = proj(S.hover.at); lab.textContent = S.hover.text; lab.style.transform = `translate(${Math.round(q[0])}px,${Math.round(q[1] - 14)}px) translate(-50%,-100%)`; lab.hidden = false;
    } else lab.hidden = true;
  }

  /* ---- gestos no palco ---- */
  function gestures() {
    const cv = D.cv, pts = new Map(); let g = null, lastTap = 0, lastXY = null;
    const xy = e => { const r = D.stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', e => {
      if (!S) return; capture(cv, e); pts.set(e.pointerId, xy(e));
      if (window.MeasureKeypad.isOpen()) window.MeasureKeypad.close(true);
      hideHint();
      const v = S.view;
      if (pts.size === 1) g = {mode: 'rot', x0: xy(e)[0], y0: xy(e)[1], yaw0: v.yaw, pitch0: v.pitch, t0: performance.now(), moved: 0};
      else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        g = {mode: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, dist0: v.dist, m0: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], px0: v.px || 0, py0: v.py || 0, moved: 99};
      }
    });
    cv.addEventListener('pointermove', e => {
      if (!S) return;
      if (!pts.has(e.pointerId)) { if (e.pointerType === 'pen' || e.pointerType === 'mouse') hover(xy(e)); return; }
      pts.set(e.pointerId, xy(e));
      const v = S.view, SS = window.SkretchSettings || {}, sens = (+SS.orbit || 1) * (SS.invertOrbit ? -1 : 1);  // sensibilidade das Definições (como na casa)
      if (g && g.mode === 'rot' && pts.size === 1) {
        const [x, y] = xy(e), dx = x - g.x0, dy = y - g.y0; g.moved = Math.max(g.moved, Math.hypot(dx, dy));
        if (g.moved < 6) return;
        v.yaw = g.yaw0 - dx * 0.42 * sens; v.pitch = Math.max(-4, Math.min(82, g.pitch0 + dy * 0.3 * sens)); req();
      } else if (g && g.mode === 'pinch' && pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        v.dist = Math.max(v.fit * 0.25, Math.min(v.fit * 3, g.dist0 * g.d0 / d));
        const k = v.dist * Math.tan(G.cam.fov * Math.PI / 360) * 2 / G.h, y = v.yaw * Math.PI / 180;
        const dx = (m[0] - g.m0[0]) * k, dy = (m[1] - g.m0[1]) * k;
        v.px = g.px0 - dx * Math.cos(y); v.py = g.py0 + dy; v.tx = (S.res.dims.box[0][0] + S.res.dims.box[1][0]) / 2 + v.px; v.ty = (S.res.dims.box[0][1] + S.res.dims.box[1][1]) / 2 + v.py;
        req();
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (g && g.mode === 'rot' && g.moved < 7 && performance.now() - g.t0 < 400 && !pts.size) {
        const p = xy(e), now = performance.now();
        if (now - lastTap < 320 && lastXY && Math.hypot(p[0] - lastXY[0], p[1] - lastXY[1]) < 30) { lastTap = 0; S.view.px = S.view.py = 0; frame(true); req(); }
        else { lastTap = now; lastXY = p; pick(p); }
      }
      if (!pts.size) g = null; else if (pts.size === 1) { const [q] = [...pts.values()]; g = {mode: 'rot', x0: q[0], y0: q[1], yaw0: S.view.yaw, pitch0: S.view.pitch, t0: 0, moved: 99}; }
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (S && S.hover) { S.hover = null; req(); } });
    cv.addEventListener('wheel', e => { if (!S) return; e.preventDefault(); const SS = window.SkretchSettings || {}, k = Math.exp(e.deltaY * 0.0015 * (+SS.zoomSpeed || 1) * (SS.invertWheel ? -1 : 1)); S.view.dist = Math.max(S.view.fit * 0.25, Math.min(S.view.fit * 3, S.view.dist * k)); req(); }, {passive: false});
  }
  function hitAt(p) {
    const ndc = {x: p[0] / G.w * 2 - 1, y: -(p[1] / G.h) * 2 + 1};
    G.ray.setFromCamera(ndc, G.cam);
    const h = G.ray.intersectObjects(G.meshes, false).find(x => x.object.userData.part);
    return h ? h.object.userData.part : null;
  }
  function pick(p) {
    if (S.mode !== 'v2') return;
    const part = hitAt(p);
    if (!part) { if (S.sel) { selectParts(null); } return; }
    const gid = gidOf(part.key);
    // segundo toque na mesma peça de um grupo já escolhido: fica só essa peça
    if (S.sel && S.sel.gid === gid && S.sel.keys.size > 1 && S.sel.keys.has(part.key)) selectParts({gid, keys: new Set([part.key]), label: part.name, single: true});
    else selectGroup(gid);
    buzz(6);
  }
  function hover(p) {
    if (S.mode !== 'v2' || !G) return;
    const part = hitAt(p);
    const nx = part ? {text: part.name + ' · ' + cm(part.box[1][0] - part.box[0][0]) + ' × ' + cm(part.box[1][1] - part.box[0][1]) + ' cm', at: [(part.box[0][0] + part.box[1][0]) / 2, part.box[1][1], (part.box[0][2] + part.box[1][2]) / 2]} : null;
    if ((nx && nx.text) !== (S.hover && S.hover.text)) { S.hover = nx; req(); }
  }
  function hideHint() { if (!D.hint.classList.contains('off')) { D.hint.classList.add('off'); try { localStorage.setItem('skretch.fe.hint', '1'); } catch (e) {} } }

  /* ---- folha arrastável ---- */
  function sheetDrag() {
    let d = null;
    const H = () => D.root.clientHeight;
    D.grab.addEventListener('pointerdown', e => { if (tabletLay()) return; capture(D.grab, e); d = {y: e.clientY, h: D.sheet.offsetHeight}; D.root.classList.add('dragging'); });
    D.grab.addEventListener('pointermove', e => { if (!d) return; setSheet(d.h - (e.clientY - d.y)); });
    const end = () => { if (!d) return; d = null; D.root.classList.remove('dragging'); const h = D.sheet.offsetHeight, hs = H(); setSheet(h < hs * 0.42 ? hs * 0.34 : h > hs * 0.66 ? hs * 0.8 : hs * 0.54); };
    D.grab.addEventListener('pointerup', end); D.grab.addEventListener('pointercancel', end);
  }
  function setSheet(px) {
    const hs = D.root.clientHeight; px = Math.max(hs * 0.28, Math.min(hs * 0.86, px));
    D.root.style.setProperty('--fe-sh', Math.round(px) + 'px'); S && (S.sheetH = px); layout(); if (S && S.view) frame(false); req();
  }
  const tabletLay = () => innerWidth >= 900 && innerWidth > innerHeight;

  /* ================= sessão ================= */
  function canEdit(instId) {
    const m = A.model, it = (m.inst || []).find(i => i.id === instId); if (!it) return false;
    const def = m.defs[it.def]; if (!def || def.cut) return false;
    if (CAT() && CAT().isV2(def)) return true;
    const item = def.gen && LIB() && LIB().items.find(i => i.id === def.gen);
    if (!item || ['janelas', 'portas', 'rodapes'].includes(item.cat)) return false;
    return true;
  }
  function open(opts) {
    opts = opts || {};
    ensureDom(); ensureGL();
    const m = A.model, cat = CAT();
    S = {mode: 'v2', tab: opts.tab || 'medidas', sel: null, iso: null, doors: 'show', interior: false, hist: [], fut: [], dirty: false, onDone: opts.onDone, onCancel: opts.onCancel, alt: [], applyTo: {}, matSlot: null, matFam: 'sug', colIdx: 0, showAll: false, moreDims: false};
    if (opts.instId) {
      const it = (m.inst || []).find(i => i.id === opts.instId); if (!it) return false;
      const def = m.defs[it.def]; if (!def) return false;
      S.instId = it.id; S.defId = it.def; S.name = def.name;
      if (cat.isV2(def)) {
        S.tpl = cat.tpl(def.tpl); S.params = clone(def.params) || {}; S.slots = cat.slotsFromDef(def); S.ov = clone(def.ov) || {}; S.alt = clone(def.alt) || [];
      } else {
        const item = def.gen && LIB() && LIB().items.find(i => i.id === def.gen);
        const mig = def.gen ? cat.forLib(def.gen, def.params || {}) : null;
        if (mig && !opts.keepV1) {
          S.tpl = cat.tpl(mig.tpl); S.params = mig.params; S.slots = mig.slots || {}; S.ov = {}; S.migrated = {from: def.gen, note: mig.note, box: def.box, item};
          S.dirty = true;
        } else if (item) {
          S.mode = 'v1'; S.item = item; S.params = Object.assign({}, def.params || {}); S.tab = 'medidas';
          (item.params || []).forEach(p => { if (S.params[p.key] == null) S.params[p.key] = p.default; });
          if (mig) S.canV2 = true;
        } else return false;
      }
    } else {
      S.tpl = typeof opts.tpl === 'string' ? cat.tpl(opts.tpl) : opts.tpl;
      if (!S.tpl) return false;
      S.params = clone(opts.params) || {}; S.slots = clone(opts.slots) || {}; S.ov = clone(opts.ov) || {}; S.name = opts.name || S.tpl.name; S.dirty = !opts.myId; S.standalone = true; S.myId = opts.myId || null; if (opts.alt) S.alt = clone(opts.alt) || [];
      S.doneLabel = opts.doneLabel;
    }
    if (S.mode === 'v2') { S.params = cat.resolveTeto(S.tpl, F2().normalize(S.tpl, cat.resolveTeto(S.tpl, S.params, teto())), teto()); S.orig = {slots: clone(slotsFull())}; }
    D.root.hidden = false; D.root.classList.toggle('v1', S.mode === 'v1');
    document.documentElement.classList.add('fe-open');
    D.name.textContent = S.name || '';
    D.done.querySelector('span').textContent = S.doneLabel || 'Concluir';
    D.hint.classList.toggle('off', (() => { try { return !!localStorage.getItem('skretch.fe.hint'); } catch (e) { return false; } })());
    D.tabs.querySelectorAll('[data-tab]').forEach(b => { b.disabled = S.mode === 'v1' && b.dataset.tab !== 'medidas'; });
    S.tags = null;
    if (!S.sheetH) D.root.style.removeProperty('--fe-sh');
    requestAnimationFrame(() => D.root.classList.add('show'));
    layout();
    rebuild(true);
    frame(true);
    setTab(S.tab);
    req();
    return true;
  }
  function close() {
    if (!S) return;
    window.MeasureKeypad.close(false);
    closeModal();
    D.root.classList.remove('show'); D.root.hidden = true;
    document.documentElement.classList.remove('fe-open');
    if (G) clearWorld();
    S = null;
    if (A.req) A.req();
  }
  function back() {
    if (!S) return;
    if (S.dirty && S.hist.length) {
      modal(`<b>Sair sem aplicar?</b><p>As alterações a este móvel perdem-se.</p>`, [{t: 'Continuar a editar', cls: 'ghost'}, {t: 'Sair', cls: 'danger', fn: () => { const cb = S.onCancel; close(); if (cb) cb(); }}]);
      return;
    }
    const cb = S.onCancel; close(); if (cb) cb();
  }

  /* ---- histórico interno ---- */
  const snap = () => JSON.stringify({p: S.params, s: S.slots, o: S.ov, a: S.alt});
  function push() { S.hist.push(snap()); if (S.hist.length > 80) S.hist.shift(); S.fut = []; S.dirty = true; updUR(); }
  function restore(j) { const o = JSON.parse(j); S.params = o.p; S.slots = o.s; S.ov = o.o; S.alt = o.a || []; rebuild(); renderTab(); }
  function undo() { if (!S || !S.hist.length) return; S.fut.push(snap()); restore(S.hist.pop()); updUR(); buzz(); }
  function redo() { if (!S || !S.fut.length) return; S.hist.push(snap()); restore(S.fut.pop()); updUR(); buzz(); }
  function updUR() { D.undo.disabled = !S.hist.length; D.redo.disabled = !S.fut.length; }

  /* ---- construir ---- */
  function scope() {
    const s = F2().scopeOf(S.tpl, S.params);
    return n => (n === 'teto' ? teto() : s(n));
  }
  function slotsFull() { return S.res ? S.res.slots : F2().build(S.tpl, S.params, {slots: S.slots, parts: S.ov}).slots; }
  let rebuildQ = 0;
  function rebuild(now) {
    if (!now) { if (!rebuildQ) rebuildQ = requestAnimationFrame(() => { rebuildQ = 0; rebuild(true); }); return; }
    if (S.mode === 'v1') {
      let b; try { b = S.item.build(S.params); } catch (e) { note('Medidas inválidas'); return; }
      const bb = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; b.geo.v.forEach(p => { for (let a = 0; a < 3; a++) { bb[0][a] = Math.min(bb[0][a], p[a]); bb[1][a] = Math.max(bb[1][a], p[a]); } });
      S.res = S.view3d = {geo: b.geo, parts: [], slots: {}, cut: b.cut, dims: {w: bb[1][0] - bb[0][0], h: bb[1][1] - bb[0][1], d: bb[1][2] - bb[0][2], box: bb}};
    } else {
      const t0 = performance.now();
      let res; try { res = CAT().build(S.tpl, S.params, {slots: S.slots, ov: S.ov, teto: teto()}); } catch (e) { console.warn(e); note('Não consegui gerar: ' + e.message); return; }
      // as restrições podem corrigir parâmetros (p.ex. nº de portas): o editor passa a mostrar o valor corrigido
      for (const k in res.params) if (JSON.stringify(res.params[k]) !== JSON.stringify(S.params[k])) S.params[k] = res.params[k];
      if (res.warnings.length && res.warnings.join() !== S.lastWarn) note(res.warnings[0]);
      S.lastWarn = res.warnings.join();
      S.res = res; S.view3d = res;
      // vista do interior: roupa à mostra (só na pré-visualização)
      if (S.interior && S.tpl.params.some(p => p.key === 'roupa') && !S.params.roupa) S.view3d = CAT().build(S.tpl, Object.assign({}, S.params, {roupa: true}), {slots: S.slots, ov: S.ov, teto: teto()});
      if (S.sel) { const ks = new Set(S.view3d.parts.filter(p => S.sel.single ? S.sel.keys.has(p.key) : gidOf(p.key) === S.sel.gid || (S.sel.prefix && p.key.startsWith(S.sel.prefix))).map(p => p.key)); if (ks.size) S.sel.keys = ks; else S.sel = null; }
      S.buildMs = performance.now() - t0;
    }
    const d = dimVals();
    D.dims.textContent = fm2(d.w) + ' × ' + fm2(d.d) + ' × ' + fm2(d.h) + ' m';
    if (S.view && G.w) frame(false);
    buildMeshes();
    selBar(); leftChips(); updUR();
  }
  // medidas «nominais» do móvel (as do modelo, sem puxadores salientes); sem modelo: a caixa
  function dimVals() {
    const b = S.res.dims; if (S.mode !== 'v2' || !S.tpl.dims) return {w: b.w, d: b.d, h: b.h};
    const sc = scope(), out = {};
    for (const k of ['w', 'd', 'h']) { const s = S.tpl.dims[k]; let v = b[k]; try { if (typeof s === 'string') v = +S.params[s]; else if (s && s.get) v = F2().evalIn(s.get, sc); } catch (e) {} out[k] = isFinite(v) ? v : b[k]; }
    return out;
  }
  function note(t) { if (!D) return; D.note.textContent = t; D.note.classList.add('show'); clearTimeout(note.t); note.t = setTimeout(() => D.note.classList.remove('show'), 2600); }

  /* ================= seleção de peças ================= */
  const gidOf = key => key.replace(/#\d+/g, '');
  const tplNames = new WeakMap();
  function partName(id) {
    let m = tplNames.get(S.tpl);
    if (!m) { m = {}; const walk = l => (l || []).forEach(p => { if (p.name && !m[p.id]) m[p.id] = p.name; walk(p.parts); }); walk(S.tpl.parts); tplNames.set(S.tpl, m); }
    return m[id] || id;
  }
  function groups() {
    const map = new Map();
    for (const p of S.res.parts) {
      const gid = gidOf(p.key); let g = map.get(gid);
      if (!g) map.set(gid, g = {gid, id: p.id, name: partName(p.id), role: p.role, slot: p.slot, keys: [], slots: new Set()});
      g.keys.push(p.key); g.slots.add(p.slot);
    }
    return [...map.values()];
  }
  function selectGroup(gid) {
    const ks = S.res.parts.filter(p => gidOf(p.key) === gid).map(p => p.key); if (!ks.length) { selectParts(null); return; }
    const p0 = S.res.parts.find(p => p.key === ks[0]);
    selectParts({gid, keys: new Set(ks), label: partName(p0.id)});
  }
  function selectParts(sel) {
    S.sel = sel; S.iso = null; S.ghost = false;
    buildMeshes(); selBar(); leftChips();
    if (sel && S.tab === 'materiais') { const p = S.res.parts.find(q => sel.keys.has(q.key)); if (p) S.matSlot = p.slot; }
    if (sel && S.tab === 'medidas' && !sel.prefix) S.tab = 'pecas';
    renderTab();
    if (sel) requestAnimationFrame(() => { const r = D.body.querySelector('.fe-part.on'); if (r) r.scrollIntoView({block: 'nearest', behavior: 'smooth'}); });
  }
  function selBar() {
    const b = D.selbar; b.innerHTML = '';
    D.hint.classList.toggle('hide', !!(S.sel && S.mode === 'v2'));
    if (!S.sel || S.mode !== 'v2') { b.classList.remove('show'); return; }
    const mk = (k, t, fn, on) => { const x = btn(on ? 'on' : '', ic(k) + '<span>' + t + '</span>'); x.onclick = e => { e.stopPropagation(); fn(); }; b.append(x); };
    mk('eyeoff', 'Esconder', () => hideSel());
    mk('focus', S.iso ? 'Ver tudo' : 'Isolar', () => { S.iso = S.iso ? null : new Set(S.sel.keys); buildMeshes(); selBar(); req(); }, !!S.iso);
    if (api.hooks.split && S.instId) mk('scissors', 'Separar', () => { const keys = [...S.sel.keys]; const id = S.instId; close(); api.hooks.split(id, keys); });
    else mk('palette', 'Material', () => { const p = S.res.parts.find(q => S.sel.keys.has(q.key)); if (p) S.matSlot = p.slot; setTab('materiais'); });
    const x = btn('x', ic('close'), 'Limpar seleção'); x.onclick = e => { e.stopPropagation(); selectParts(null); }; b.append(x);
    b.classList.add('show');
  }
  function hideSel() {
    if (!S.sel) return; push();
    S.sel.keys.forEach(k => { S.ov[k] = Object.assign({}, S.ov[k], {hide: true}); });
    note(S.sel.label + ' escondido · podes mostrar na lista de peças');
    S.sel = null; rebuild(true); renderTab();
  }
  function leftChips() {
    const L = D.left; L.innerHTML = '';
    if (S.mode !== 'v2') return;
    if (S.sel) {
      const n = S.sel.keys.size, c = btn('fe-chip acc', ic('grid', 's') + `<span>${n === 1 ? esc(S.sel.label) : n + ' peças selecionadas'}</span>`);
      c.onclick = () => selectParts(null); L.append(c); return;
    }
    const hasDoors = S.res.parts.some(p => p.role === 'porta') || S.doors !== 'show';
    if (hasDoors) {
      const lab = {show: 'Portas', open: 'Abertas', hide: 'Sem portas'}[S.doors], k = {show: 'eye', open: 'dooropen', hide: 'eyeoff'}[S.doors];
      const c = btn('fe-chip' + (S.doors !== 'show' ? ' on' : ''), ic(k, 's') + '<span>' + lab + '</span>', 'Portas: mostrar, abrir ou esconder');
      c.onclick = () => { S.doors = {show: 'open', open: 'hide', hide: 'show'}[S.doors]; S.doorAnim = S.doors === 'open' ? 0 : null; buildMeshes(); leftChips(); };
      L.append(c);
    }
    if (S.tpl.interior) {
      const c = btn('fe-chip' + (S.interior ? ' on' : ''), ic('layers', 's') + '<span>Interior</span>', 'Ver o interior');
      c.onclick = () => { S.interior = !S.interior; if (S.interior) S.doors = 'hide'; else if (S.doors === 'hide') S.doors = 'show'; rebuild(true); leftChips(); };
      L.append(c);
    }
    if (!hasDoors && !S.tpl.interior) { const c = el('div', 'fe-chip ro', ic('light', 's') + '<span>Luz de estúdio</span>'); L.append(c); }
  }

  /* ================= folha: separadores ================= */
  function setTab(t) {
    if (S.mode === 'v1') t = 'medidas';
    if (t === 'materiais' && !S.matSlot && S.sel) { const p = S.res.parts.find(q => S.sel.keys.has(q.key)); if (p) S.matSlot = p.slot; }
    S.tab = t;
    D.tabs.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    window.MeasureKeypad.close(true);
    if (S.sel && S.mode === 'v2') buildMeshes();
    renderTab(); D.body.scrollTop = 0;
  }
  function renderTab() {
    if (!S) return;
    const top = D.body.scrollTop;
    D.body.innerHTML = '';
    D.root.dataset.tab = S.tab;
    if (S.mode === 'v1') tabV1();
    else ({medidas: tabMedidas, pecas: tabPecas, materiais: tabMateriais, variantes: tabVariantes})[S.tab]();
    D.body.scrollTop = top;
  }
  /* textos de ajuda: «{nP} portas de {W/nP:cm} cm» */
  function help(str, sc) {
    if (!str) return '';
    sc = sc || scope();
    return str.replace(/\{([^{}]+?)(?::(cm|m))?\}/g, (_, ex, u) => {
      let v; try { v = F2().evalIn(ex, sc); } catch (e) { return '?'; }
      if (typeof v !== 'number') return v == null ? '' : String(v);
      if (u === 'cm') return cm(v);
      if (u === 'm') return fm2(v);
      return Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : fm2(v);
    });
  }
  const shown = (p, sc) => { if (!p.show) return true; try { return !!F2().evalIn(p.show, sc); } catch (e) { return true; } };
  const chVal = c => (c && c.v != null ? c.v : c);
  const chLab = c => (c && c.label) || String(chVal(c)).replace(/^./, x => x.toUpperCase());
  function sec(label, right) { const s = el('div', 'fe-lab'); s.innerHTML = '<span>' + esc(label) + '</span>'; if (right) s.append(right); return s; }

  /* ---- controlos ---- */
  function stepper(p, get, set, o) {
    o = o || {};
    const w = el('div', 'fe-step' + (o.int ? ' n' : ''));
    const minus = btn('', ic('minus'), 'Menos'), plus = btn('', ic('plus'), 'Mais');
    const v = btn('v mono', '', p.label + ': escrever valor');
    v.dataset.val = p.key;
    const paint = () => { const x = get(); v.innerHTML = o.int ? String(x) : esc(fmV(x, p.step)) + '<small>m</small>'; minus.disabled = x <= (p.min ?? -1e9) + 1e-9; plus.disabled = x >= (p.max ?? 1e9) - 1e-9; };
    paint(); w.paint = paint;
    const step = dir => { const st = o.int ? 1 : (p.step || 0.01), x = get(), nv = Math.max(p.min ?? -1e9, Math.min(p.max ?? 1e9, Math.round((x + dir * st) / st) * st)); if (Math.abs(nv - x) < 1e-12) return false; set(+nv.toFixed(4), true); paint(); buzz(3); return true; };
    const hold = (b, dir) => {
      let t = null, n = 0;
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); capture(b, e); push(); S.holding = true; step(dir); n = 0;
        const rep = () => { n++; const k = n > 14 ? 5 : 1; for (let i = 0; i < k; i++) if (!step(dir)) break; t = setTimeout(rep, n > 6 ? 45 : 90); };
        t = setTimeout(rep, 380);
      });
      const end = () => { if (t) { clearTimeout(t); t = null; } if (S && S.holding) { S.holding = false; renderTab(); } };
      b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end); b.addEventListener('lostpointercapture', end);
      b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); push(); step(dir); renderTab(); } });
    };
    hold(minus, -1); hold(plus, 1);
    v.onclick = () => keypad(p, get, set, w, o);
    w.append(minus, v, plus);
    return w;
  }
  function keypad(p, get, set, w, o) {
    o = o || {};
    const row = w.closest('.fe-row') || w;
    D.body.querySelectorAll('.fe-step.focus').forEach(x => x.classList.remove('focus'));
    w.classList.add('focus');
    S.focusDim = Object.keys(S.tpl && S.tpl.dims || {}).find(k => dimKey(k) === p.key) || null; req();
    let pushed = false;
    const kp = window.MeasureKeypad.open({
      host: D.root, value: get(), min: p.min, max: p.max, label: p.label, int: !!o.int,
      consequence: v => { if (!p.help || !S.tpl) return ''; const prev = S.params[p.key]; S.params[p.key] = v; const t = help(p.help); S.params[p.key] = prev; return t; },
      onInput: v => { if (!pushed) { push(); pushed = true; } set(v, true); },
      onShow: (txt, unit, fresh) => { const vv = w.querySelector('.v'); if (vv) vv.innerHTML = esc(txt || '0') + '<i class="caret"></i>' + (o.int ? '' : '<small>' + unit + '</small>'); },
      onDone: v => { if (!pushed) { push(); pushed = true; } set(v, true); },
      onNext: () => { setTimeout(() => { const all = [...D.body.querySelectorAll('.fe-step .v')], i = all.indexOf(w.querySelector('.v')); const nx = all[i + 1]; if (nx) nx.click(); else { D.body.style.paddingBottom = ''; renderTab(); } }, 0); },
      onClose: () => { S.focusDim = null; D.body.style.paddingBottom = ''; w.classList.remove('focus'); setTimeout(() => { if (S && !window.MeasureKeypad.isOpen()) { renderTab(); req(); } }, 0); }
    });
    // a linha a editar fica à vista por cima do teclado
    requestAnimationFrame(() => {
      const kh = kp.offsetHeight || 300; D.body.style.paddingBottom = kh + 'px';
      if (!tabletLay() && D.sheet.offsetHeight < kh + 170) setSheet(kh + 190);
      const br = D.body.getBoundingClientRect(), rr = row.getBoundingClientRect(), limit = (tabletLay() ? innerHeight : br.bottom) - kh - 12;
      if (rr.bottom > limit) D.body.scrollTop += rr.bottom - limit; if (rr.top < br.top) D.body.scrollTop -= br.top - rr.top + 8;
    });
  }
  function seg(items, cur, onPick, cls) {
    const s = el('div', 'fe-seg' + (cls ? ' ' + cls : ''));
    s.setAttribute('role', 'radiogroup');
    items.forEach(it => { const b = btn(it.v === cur ? 'on' : '', it.html || esc(it.label)); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', it.v === cur); b.onclick = () => onPick(it.v, b); s.append(b); });
    return s;
  }
  function toggle(on, onChange, label) {
    const t = btn('fe-tog' + (on ? ' on' : ''), '', label); t.setAttribute('role', 'switch'); t.setAttribute('aria-checked', !!on);
    t.onclick = () => onChange(!on); return t;
  }
  function setParam(k, v, live) { S.params[k] = v; rebuild(!!live); if (!live) renderTab(); else refreshValues(); }
  function refreshValues() {
    // durante um «carregar e manter» só se atualizam os números e as ajudas (o botão não pode desaparecer)
    const sc = scope();
    D.body.querySelectorAll('[data-help]').forEach(e => { const p = S.tpl.params.find(q => q.key === e.dataset.help); if (p) e.textContent = help(p.help, sc); });
    D.body.querySelectorAll('.fe-step').forEach(w => { if (w.paint && !w.classList.contains('focus')) w.paint(); });
  }
  // linha de medida: nome + ajuda + controlo (segmentado se houver ≤ 3 predefinições, stepper caso contrário)
  function lenRow(p, sc) {
    const r = el('div', 'fe-row'); r.dataset.key = p.key;
    const nm = el('div', 'nm'); nm.innerHTML = `<b>${esc(p.label)}</b>`;
    if (p.help) { const h = el('span', 'sub'); h.dataset.help = p.key; h.textContent = help(p.help, sc); nm.append(h); }
    r.append(nm);
    const get = () => +S.params[p.key], set = (v, live) => setParam(p.key, v, live);
    const pres = (p.presets || []).map(x => (x === 'teto' ? {v: 'teto', n: Math.max(p.min, Math.min(p.max, teto())), label: 'Teto'} : {v: x, n: x, label: fmV(x, p.step)}));
    if (pres.length && pres.length <= 3) {
      const cur = get(), hit = pres.find(x => Math.abs(x.n - cur) < 5e-4);
      const items = pres.map(x => ({v: x.v, label: x.label, html: x.v === 'teto' ? '<span>Teto</span>' : '<span class="mono">' + esc(x.label) + '</span>'}));
      if (!hit) items.push({v: '_c', html: '<span class="mono">' + esc(fmV(cur, p.step)) + '</span>'});
      const s = seg(items, hit ? hit.v : '_c', v => {
        if (v === '_c' || (hit && v === hit.v)) { keypad(p, get, set, s, {}); return; }
        push(); const x = pres.find(q => q.v === v); setParam(p.key, x.n); buzz(5);
      }, 'mono');
      s.classList.add('fe-step-like');
      r.append(s);
      // tocar de novo no valor ativo abre o teclado
      s.title = 'Toca no valor escolhido para escrever outra medida';
      return r;
    }
    r.append(stepper(p, get, set));
    if (pres.length) {
      const wrap = el('div', 'fe-row2'), chips = el('div', 'fe-pres');
      pres.forEach(x => { const b = btn('fe-pr mono' + (Math.abs(x.n - get()) < 5e-4 ? ' on' : ''), esc(x.label)); b.onclick = () => { push(); setParam(p.key, x.n); buzz(5); }; chips.append(b); });
      wrap.append(r, chips); return wrap;
    }
    return r;
  }
  function choiceCards(p, cur, small) {
    const g = el('div', 'fe-cards' + (small ? ' sm' : '') + ((p.choices || p.of).length >= 4 ? ' four' : ''));
    (p.choices || p.of).forEach(c => {
      const v = chVal(c), b = btn('fe-card' + (v === cur ? ' on' : ''), (c.ic ? ic(c.ic, 'pic') : '') + `<b>${esc(chLab(c))}</b>` + (c.sub ? `<span class="mono">${esc(c.sub)}</span>` : ''));
      b.setAttribute('aria-pressed', v === cur);
      b.onclick = () => { if (v === S.params[p.key]) return; push(); setParam(p.key, v); buzz(6); };
      g.append(b);
    });
    return g;
  }

  /* ---- Medidas ---- */
  function tabMedidas() {
    const B = D.body, sc = scope();
    if (S.migrated && !S.migratedSeen) {
      const ob = S.migrated.box, d = S.res.dims, card = el('div', 'fe-banner');
      const same = ob && Math.abs((ob[1][0] - ob[0][0]) - d.w) < 0.01 && Math.abs((ob[1][1] - ob[0][1]) - d.h) < 0.01 && Math.abs((ob[1][2] - ob[0][2]) - d.d) < 0.01;
      card.innerHTML = `${ic('star')}<div><b>Este móvel ganhou peças editáveis</b><span>${same ? 'As medidas mantêm-se' : 'Medidas novas'}: ${fm2(d.w)} × ${fm2(d.d)} × ${fm2(d.h)} m${S.migrated.note ? ' · ' + esc(S.migrated.note) : ''}</span></div>`;
      const keep = btn('fe-link', 'Manter como está'); keep.onclick = () => { const id = S.instId; close(); open({instId: id, keepV1: true}); };
      card.append(keep); B.append(card);
    }
    const lens = S.tpl.params.filter(p => (p.type === 'len' || p.type === 'num') && shown(p, sc));
    const main = lens.filter(p => !p.part && (p.group || 'medidas') === 'medidas'), more = lens.filter(p => p.part);
    const box = el('div', 'fe-sec');
    S.tpl.params.filter(p => p.type === 'choice' && p.group === 'medidas').forEach(p => {
      const r = el('div', 'fe-row col'); r.innerHTML = `<div class="nm"><b>${esc(p.label)}</b>${p.help ? `<span class="sub" data-help="${p.key}">${esc(help(p.help, sc))}</span>` : ''}</div>`;
      r.append(choiceCards(p, S.params[p.key], true)); box.append(r);
    });
    main.forEach(p => box.append(lenRow(p, sc)));
    B.append(box);
    if (more.length) {
      const t = btn('fe-more', `<span>Mais medidas</span><em class="mono">${more.length}</em>${ic('chev', 's')}`); t.classList.toggle('open', !!S.moreDims);
      t.onclick = () => { S.moreDims = !S.moreDims; renderTab(); };
      B.append(t);
      if (S.moreDims) { const b2 = el('div', 'fe-sec'); more.forEach(p => b2.append(lenRow(p, sc))); B.append(b2); }
    }
    const tip = el('p', 'fe-tip', `${ic('info', 's')}<span>Toca num valor para o escrever: aceita contas como <b class="mono">200+40</b> ou <b class="mono">3×80</b>.</span>`);
    B.append(tip);
  }
  // cotas do 3D → parâmetro
  function dimSpec(k) {
    if (S.mode === 'v1') { const key = {w: 'width', h: 'height', d: 'depth'}[k]; const p = (S.item.params || []).find(q => q.key === key); return p ? {key, p} : null; }
    const d = S.tpl.dims && S.tpl.dims[k]; if (!d) return null;
    const key = typeof d === 'string' ? d : d.key; if (!key) return null;
    const p = S.tpl.params.find(q => q.key === key); if (!p) return null;
    return {key, p, get: typeof d === 'object' ? d.get : null, inv: typeof d === 'object' ? d.inv : null};
  }
  const dimKey = k => { const s = dimSpec(k); return s && s.key; };
  function editDim(k) {
    const s = dimSpec(k);
    if (!s) { if (S.mode === 'v2') { setTab('medidas'); note('Esta medida vem do colchão escolhido'); } return; }
    if (S.tab !== 'medidas') setTab('medidas');
    const lab = {w: 'Largura', h: 'Altura', d: 'Profundidade'}[k];
    if (s.inv) {
      // a cota é calculada (sofá: largura = lugares × lugar + braços): escreve-se o total e o editor resolve o parâmetro
      const sc = scope(), at = v => { const prev = S.params[s.key]; S.params[s.key] = v; const r = F2().evalIn(s.get, scope()); S.params[s.key] = prev; return r; };
      const p = {key: '_' + k, label: lab, min: at(s.p.min), max: at(s.p.max), step: 0.01, help: null};
      const get = () => F2().evalIn(s.get, scope()), set = v => { const nv = F2().evalIn(s.inv, n => (n === 'v' ? v : sc(n))); setParam(s.key, Math.max(s.p.min, Math.min(s.p.max, +nv.toFixed(4))), true); };
      const host = el('div', 'fe-step'); host.innerHTML = '<span class="v mono"></span>';
      const r = el('div', 'fe-row'); r.innerHTML = `<div class="nm"><b>${esc(lab)} total</b><span class="sub">${esc(s.p.label)} ajusta-se sozinha</span></div>`; r.append(host);
      D.body.prepend(r); S.focusDim = k; req();
      keypad(p, get, set, host, {});
      return;
    }
    const row = D.body.querySelector(`.fe-row[data-key="${s.key}"]`);
    const v = row && row.querySelector('.fe-step .v, .fe-seg');
    if (v) { if (v.classList.contains('fe-seg')) keypad(s.p, () => +S.params[s.key], (x, live) => setParam(s.key, x, live), v, {}); else v.click(); }
    else { S.moreDims = true; renderTab(); const r2 = D.body.querySelector(`.fe-row[data-key="${s.key}"] .fe-step .v`); if (r2) r2.click(); }
  }

  /* ---- Peças ---- */
  function tabPecas() {
    const B = D.body, sc = scope();
    // contagens e opções gerais no topo
    const top = el('div', 'fe-counts');
    S.tpl.params.filter(p => p.type === 'int' && p.group === 'pecas' && shown(p, sc)).forEach(p => {
      const c = el('div', 'fe-cnt'); c.innerHTML = `<span>${esc(p.label)}${p.help ? `<small>${esc(help(p.help, sc))}</small>` : ''}</span>`;
      c.append(stepper(p, () => +S.params[p.key], (v, live) => setParam(p.key, v, live), {int: true})); top.append(c);
    });
    S.tpl.params.filter(p => p.type === 'choice' && p.group === 'pecas' && !(p.choices || []).some(c => c.ic) && shown(p, sc)).forEach(p => {
      const c = el('div', 'fe-cnt wide'); c.innerHTML = `<span>${esc(p.label)}</span>`;
      c.append(seg(p.choices.map(x => ({v: chVal(x), label: chLab(x)})), S.params[p.key], v => { push(); setParam(p.key, v); buzz(5); })); top.append(c);
    });
    S.tpl.params.filter(p => p.type === 'bool' && p.group === 'pecas' && shown(p, sc)).forEach(p => {
      const c = el('div', 'fe-cnt tg'); c.innerHTML = `<span>${esc(p.label)}</span>`;
      c.append(toggle(!!S.params[p.key], v => { push(); setParam(p.key, v); buzz(5); }, p.label)); top.append(c);
    });
    if (top.children.length) B.append(top);
    if (S.tpl.interior) interiorSec(B, sc);
    // lista de peças agrupadas por repetição
    const gs = groups().filter(g => g.role !== 'decor' || S.showAll);
    const linked = p => (p.part || []);
    const optParams = S.tpl.params.filter(p => p.type === 'choice' && (p.choices || []).some(c => c.ic) && p.group === 'pecas');
    const hidden = Object.keys(S.ov).filter(k => S.ov[k] && S.ov[k].hide);
    const all = groups().length;
    const lab = sec('Peças', (() => { const a = btn('fe-link', S.showAll ? 'Só as principais' : `Mostrar todas · ${all}`); a.onclick = () => { S.showAll = !S.showAll; renderTab(); }; return a; })());
    B.append(lab);
    const list = el('div', 'fe-parts');
    const segs = gid => gid.split('/');
    const rows = S.showAll ? gs : gs.slice(0, 8);
    rows.forEach(g => {
      const on = S.sel && S.sel.gid === g.gid;
      const slot = S.res.slots[g.slot] || {}, mname = g.slots.size > 1 ? 'Vários' : matName(slot);
      const r = btn('fe-part' + (on ? ' on' : ''), `<span class="ico">${ic(P[g.role] ? g.role : 'estrutura')}</span><span class="nm">${esc(g.name)}${g.keys.length > 1 ? `<em class="mono">×${g.keys.length}</em>` : ''}</span><span class="mt">${esc(mname)}</span><span class="sw" data-sw="${esc((slot.mat || '') + '|' + (slot.tint || ''))}"></span>`);
      r.onclick = () => { if (on) selectParts(null); else selectGroup(g.gid); };
      list.append(r);
      if (on) list.append(partPanel(g, optParams.filter(p => linked(p).some(id => segs(g.gid).includes(id))), sc));
    });
    // opções cujas peças não existem agora (p.ex. «Braços: sem») continuam acessíveis
    optParams.filter(p => !S.res.parts.some(q => linked(p).some(id => gidOf(q.key).split('/').includes(id)))).forEach(p => {
      const cur = (p.choices || []).find(c => chVal(c) === S.params[p.key]), open = S.openOpt === p.key;
      const r = btn('fe-part ghost' + (open ? ' on' : ''), `<span class="ico">${ic(cur && cur.ic || 'grid')}</span><span class="nm">${esc(p.label)}</span><span class="mt">${esc(cur ? chLab(cur) : '')}</span>`);
      r.onclick = () => { S.openOpt = open ? null : p.key; renderTab(); };
      list.append(r);
      if (open) { const pp = el('div', 'fe-pp'); pp.append(choiceCards(p, S.params[p.key])); list.append(pp); }
    });
    if (!S.showAll && gs.length > 8) { const m = btn('fe-more', `<span>Mais ${gs.length - 8} peças</span>${ic('chev', 's')}`); m.onclick = () => { S.showAll = true; renderTab(); }; list.append(m); }
    B.append(list);
    if (hidden.length) {
      B.append(sec('Escondidas'));
      const hl = el('div', 'fe-parts');
      const byG = new Map(); hidden.forEach(k => { const g = gidOf(k); byG.set(g, (byG.get(g) || []).concat(k)); });
      byG.forEach((ks, g) => {
        const r = el('div', 'fe-part ghost'); r.innerHTML = `<span class="ico">${ic('eyeoff')}</span><span class="nm">${esc(partName(g.split('/').pop()))}${ks.length > 1 ? `<em class="mono">×${ks.length}</em>` : ''}</span>`;
        const b = btn('fe-link', 'Mostrar'); b.onclick = e => { e.stopPropagation(); push(); ks.forEach(k => { const o = Object.assign({}, S.ov[k]); delete o.hide; if (Object.keys(o).length) S.ov[k] = o; else delete S.ov[k]; }); rebuild(true); renderTab(); };
        r.append(b); hl.append(r);
      });
      B.append(hl);
    }
    swatches(B);
  }
  // painel da peça selecionada: opções com pictograma, medidas ligadas e «material igual ao pai»
  function partPanel(g, opts, sc) {
    const pp = el('div', 'fe-pp');
    opts.forEach(p => { if (opts.length > 1) pp.append(el('div', 'fe-pl', esc(p.label))); pp.append(choiceCards(p, S.params[p.key])); });
    const segs = g.gid.split('/');
    S.tpl.params.filter(p => (p.type === 'len' || p.type === 'num') && (p.part || []).some(id => segs.includes(id)) && shown(p, sc)).forEach(p => pp.append(lenRow(p, sc)));
    S.tpl.params.filter(p => p.type === 'bool' && (p.part || []).some(id => segs.includes(id)) && p.group !== 'pecas').forEach(p => {
      const r = el('div', 'fe-row'); r.innerHTML = `<div class="nm"><b>${esc(p.label)}</b></div>`; r.append(toggle(!!S.params[p.key], v => { push(); setParam(p.key, v); }, p.label)); pp.append(r);
    });
    // material ligado ao pai
    const own = 'p:' + g.gid, isOwn = g.keys.every(k => S.ov[k] && S.ov[k].slot === own), base = g.slot && g.slot.startsWith('p:') ? null : g.slot;
    const parentSlot = isOwn ? (S.tpl.slots && Object.keys(S.tpl.slots).find(k => k === firstTplSlot(g))) : g.slot;
    const lbl = S.res.slots[parentSlot] ? S.res.slots[parentSlot].label : 'pai';
    const r = el('div', 'fe-row link'); r.innerHTML = `${ic('link', 's')}<div class="nm"><b>Material igual ${lbl ? 'a «' + esc(lbl) + '»' : 'ao pai'}</b><span class="sub">${isOwn ? 'Esta peça tem material próprio' : 'Desliga para escolher outro'}</span></div>`;
    r.append(toggle(!isOwn, on => {
      push();
      if (!on) { const cur = S.res.slots[base || g.slot] || {mat: 'lacado'}; S.slots[own] = Object.assign(CAT().slotSpec(cur), {label: g.name, own: true}); g.keys.forEach(k => { S.ov[k] = Object.assign({}, S.ov[k], {slot: own}); }); S.matSlot = own; }
      else { g.keys.forEach(k => { const o = Object.assign({}, S.ov[k]); delete o.slot; if (Object.keys(o).length) S.ov[k] = o; else delete S.ov[k]; }); delete S.slots[own]; }
      rebuild(true); renderTab();
      if (!on) note('Escolhe o material de «' + g.name + '» em Materiais');
    }, 'Material igual ao pai'));
    pp.append(r);
    return pp;
  }
  function firstTplSlot(g) { // ranhura original (do modelo) de uma peça com material próprio
    const id = g.gid.split('/').pop(); let s = null; const walk = l => (l || []).forEach(p => { if (p.id === id && p.slot && !s) s = p.slot; walk(p.parts); }); walk(S.tpl.parts); return s && s[0] !== '=' ? s : null;
  }
  // interior por coluna (roupeiro)
  function interiorSec(B, sc) {
    const lp = S.tpl.params.find(p => p.key === S.tpl.interior); if (!lp) return;
    const n = S.params.nP || (S.params[lp.key] || []).length, list = (S.params[lp.key] || []).slice();
    while (list.length < n) list.push(chVal(lp.of[0]));
    S.colIdx = Math.min(S.colIdx || 0, n - 1);
    B.append(sec('Interior', (() => { const a = btn('fe-link', 'Copiar para todas'); a.onclick = () => { push(); S.params[lp.key] = list.map(() => list[S.colIdx]); rebuild(true); renderTab(); note('Todas as colunas iguais à ' + 'ABCDEF'[S.colIdx]); }; return a; })()));
    const tabs = el('div', 'fe-cols');
    for (let i = 0; i < n; i++) {
      const c = lp.of.find(o => chVal(o) === list[i]);
      const b = btn('fe-col' + (i === S.colIdx ? ' on' : ''), `<b>${'ABCDEF'[i]}</b><span>${esc(c ? chLab(c) : list[i])}</span>`);
      b.onclick = () => { S.colIdx = i; selectParts({gid: 'coluna', prefix: 'coluna#' + i + '/', keys: new Set(S.res.parts.filter(p => p.key.startsWith('coluna#' + i + '/')).map(p => p.key)), label: 'Coluna ' + 'ABCDEF'[i], box: true}); };
      tabs.append(b);
    }
    B.append(tabs);
    const cards = el('div', 'fe-cards four sm');
    lp.of.forEach(o => {
      const v = chVal(o), b = btn('fe-card' + (v === list[S.colIdx] ? ' on' : ''), ic(o.ic, 'pic') + `<b>${esc(chLab(o))}</b><span>${esc(o.sub || '')}</span>`);
      b.onclick = () => { push(); list[S.colIdx] = v; S.params[lp.key] = list; rebuild(true); renderTab(); buzz(6); };
      cards.append(b);
    });
    B.append(cards);
    // aviso de altura livre (cabide)
    const c = list[S.colIdx], hIn = sc('hIn'), yIn0 = sc('yIn0'), yIn1 = sc('yIn1');
    let msg = null, ok = true;
    if (c === 'cabide') { const free = yIn1 - 0.36 - yIn0; ok = free >= 1.5; msg = ok ? `Vestidos e casacos compridos cabem: ${fm2(free)} m livres` : `Só ${fm2(free)} m livres: casacos compridos tocam no fundo`; }
    else if (c === 'cabide2') { const up = (yIn1 - 0.36) - (yIn0 + hIn * 0.42 + 0.07), dn = yIn0 + hIn * 0.42 - 0.03 - yIn0; ok = up >= 0.8 && dn >= 0.8; msg = `Camisas em cima (${fm2(up)} m) e em baixo (${fm2(dn)} m)` + (ok ? '' : ' · pouco para camisas (80 cm)'); }
    else if (c === 'gavetas') { const top = yIn0 + 0.02 + (S.params.nG || 3) * 0.18; ok = top <= 1.2; msg = ok ? `Gavetas até ${fm2(top)} m: alcance cómodo` : `Gavetas até ${fm2(top)} m: acima de 1,20 m custa a ver dentro`; }
    if (sc('D') < 0.58 - 1e-9 && (c === 'cabide' || c === 'cabide2')) { ok = false; msg = 'Fundo interior abaixo de 58 cm: cabides só de frente'; }
    if (msg) B.append(el('div', ok ? 'fe-ok' : 'fe-warn', ic(ok ? 'ok' : 'warn', 's') + '<span>' + esc(msg) + '</span>'));
    const cnt = el('div', 'fe-counts');
    S.tpl.params.filter(p => p.type === 'int' && p.group === 'interior').forEach(p => {
      if ((p.key === 'nPr' && !list.includes('prateleiras')) || (p.key === 'nG' && !list.includes('gavetas'))) return;
      const cc = el('div', 'fe-cnt'); cc.innerHTML = `<span>${esc(p.label)}</span>`;
      cc.append(stepper(p, () => +S.params[p.key], (v, live) => setParam(p.key, v, live), {int: true})); cnt.append(cc);
    });
    const rp = S.tpl.params.find(p => p.key === 'roupa');
    if (rp) { const cc = el('div', 'fe-cnt tg'); cc.innerHTML = '<span>Mostrar roupa</span>'; cc.append(toggle(!!S.params.roupa, v => { push(); setParam('roupa', v); }, 'Mostrar roupa')); cnt.append(cc); }
    if (cnt.children.length) B.append(cnt);
  }

  /* ---- Materiais ---- */
  const HIDE_MATS = ['led', 'vidro-zona', 'inox-escuro'];
  function matName(s) {
    const m = FM().LIB[s.mat]; if (!m) return s.mat || '';
    if (m.tint && s.tint) { const t = FM().TINTS.find(x => x.c.toLowerCase() === String(s.tint).toLowerCase()); return m.name.split(' ')[0] + ' ' + (t ? t.name.toLowerCase() : ''); }
    return m.name;
  }
  function usedSlots() {
    const seen = new Map();
    for (const p of S.res.parts) { const s = S.res.slots[p.slot]; if (!s || (s.decor && !S.showDecor)) continue; if (!seen.has(p.slot)) seen.set(p.slot, 0); seen.set(p.slot, seen.get(p.slot) + 1); }
    return [...seen.keys()];
  }
  function tabMateriais() {
    const B = D.body, slots = usedSlots();
    if (!S.matSlot || !slots.includes(S.matSlot)) S.matSlot = slots[0];
    const cur = S.res.slots[S.matSlot] || {mat: 'lacado'}, lib = FM().LIB, curM = lib[cur.mat] || lib.lacado;
    // ranhuras
    const row = el('div', 'fe-slots');
    slots.forEach(k => {
      const s = S.res.slots[k], b = btn('fe-slot' + (k === S.matSlot ? ' on' : ''), `<span class="sw lg" data-sw="${esc(s.mat + '|' + (s.tint || ''))}"></span><span><b>${esc(s.label || k)}</b><small>${esc(matName(s))}</small></span>`);
      b.onclick = () => { S.matSlot = k; const ks = new Set(S.res.parts.filter(p => p.slot === k).map(p => p.key)); S.sel = ks.size ? {gid: '@' + k, keys: ks, label: s.label || k} : null; buildMeshes(); selBar(); leftChips(); renderTab(); };
      row.append(b);
    });
    B.append(row);
    // famílias
    const fams = [{id: 'sug', name: 'Sugeridos'}].concat(FM().GROUPS);
    const fr = el('div', 'fe-fams');
    fams.forEach(f => { const b = btn('fe-fam' + (S.matFam === f.id ? ' on' : ''), esc(f.name)); b.onclick = () => { S.matFam = f.id; renderTab(); }; fr.append(b); });
    B.append(fr);
    const tslot = (S.tpl.slots || {})[S.matSlot] || {};
    let ids;
    if (S.matFam === 'sug') ids = tslot.sug || suggest(S.matSlot, curM);
    else ids = Object.keys(lib).filter(id => lib[id].kind === S.matFam && !HIDE_MATS.includes(id));
    if (!ids.includes(cur.mat) && S.matFam === 'sug') ids = [cur.mat].concat(ids);
    const grid = el('div', 'fe-mats');
    ids.slice(0, 15).forEach(id => {
      const m = lib[id]; if (!m) return;
      const on = id === cur.mat, b = btn('fe-mat' + (on ? ' on' : ''), `<span class="swatch" data-sw="${esc(id + '|' + (m.tint ? (on ? cur.tint || '' : (cur.tint && curM.tint ? cur.tint : '')) : ''))}"></span><span class="swl">${esc(shortName(m.name))}</span>`);
      b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', m.name);
      b.onclick = () => { if (on) return; push(); const ns = {mat: id}; if (m.tint && cur.tint && curM.tint) ns.tint = cur.tint; if (cur.grain) ns.grain = cur.grain; setSlot(S.matSlot, ns); buzz(6); };
      grid.append(b);
    });
    B.append(grid);
    const opts = el('div', 'fe-sec');
    if (curM.tint) {
      const r = el('div', 'fe-row col'); r.innerHTML = '<div class="nm"><b>Cor</b></div>';
      const tints = el('div', 'fe-tints');
      FM().TINTS.forEach(t => { const on = String(cur.tint || curM.color).toLowerCase() === t.c.toLowerCase(); const b = btn('fe-tint' + (on ? ' on' : ''), '', t.name); b.style.setProperty('--c', t.c); b.title = t.name; b.onclick = () => { push(); setSlot(S.matSlot, Object.assign({}, CAT().slotSpec(cur), {tint: t.c})); }; tints.append(b); });
      const pick = el('label', 'fe-tint any'); pick.title = 'Outra cor'; pick.innerHTML = `${ic('plus', 's')}<input type="color" value="${esc(cur.tint || curM.color)}" aria-label="Outra cor">`;
      pick.querySelector('input').addEventListener('change', e => { push(); setSlot(S.matSlot, Object.assign({}, CAT().slotSpec(cur), {tint: e.target.value})); });
      tints.append(pick); r.append(tints); opts.append(r);
    }
    if (curM.kind !== 'tecido' && curM.kind !== 'luz') {
      const r = el('div', 'fe-row'); r.innerHTML = '<div class="nm"><b>Acabamento</b></div>';
      r.append(seg([{v: 'mate', label: 'Mate'}, {v: 'acet', label: 'Acetinado'}, {v: 'brilho', label: 'Brilho'}], FMF().finishOf(cur), v => { push(); setSlot(S.matSlot, Object.assign({}, CAT().slotSpec(cur), {fin: v})); }));
      opts.append(r);
    }
    if (FMF().hasGrain(curM)) {
      const r = el('div', 'fe-row'); r.innerHTML = '<div class="nm"><b>Veio</b></div>';
      r.append(seg([{v: 'long', html: '<svg class="i s" viewBox="0 0 24 24"><path d="M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3"/></svg><span>Ao comprido</span>'}, {v: 'cross', label: 'Transversal'}], cur.grain === 'cross' ? 'cross' : 'long', v => { push(); const ns = Object.assign({}, CAT().slotSpec(cur)); if (v === 'cross') ns.grain = 'cross'; else delete ns.grain; setSlot(S.matSlot, ns); }));
      opts.append(r);
    }
    // aplicar também a: outras ranhuras deste móvel e outros móveis do projeto com o mesmo material de origem
    const orig = (S.orig.slots[S.matSlot] || {}).mat;
    const sib = slots.filter(k => k !== S.matSlot && (S.orig.slots[k] || {}).mat === orig && orig);
    sib.forEach(k => {
      const s = S.res.slots[k], same = s.mat === cur.mat && (s.tint || '') === (cur.tint || '') && (s.fin || '') === (cur.fin || '');
      const r = el('div', 'fe-row'); r.innerHTML = `<div class="nm"><b>Aplicar também a «${esc(s.label || k)}»</b><span class="sub">Neste móvel · ${esc(matName(s))}</span></div>`;
      r.append(toggle(same, on => { push(); if (on) setSlot(k, CAT().slotSpec(cur)); else setSlot(k, CAT().slotSpec(S.orig.slots[k])); }, 'Aplicar também a ' + (s.label || k)));
      opts.append(r);
    });
    projectSiblings(orig).forEach(o => {
      const key = o.defId + '|' + S.matSlot, on = !!S.applyTo[key];
      const r = el('div', 'fe-row'); r.innerHTML = `<div class="nm"><b>Aplicar também a</b><span class="sub">${esc(o.name)} · ${o.n} ${o.n === 1 ? 'peça' : 'peças'} na casa</span></div>`;
      r.append(toggle(on, v => { if (v) S.applyTo[key] = {defId: o.defId, from: orig, slot: S.matSlot}; else delete S.applyTo[key]; S.dirty = true; renderTab(); }, 'Aplicar também a ' + o.name));
      opts.append(r);
    });
    B.append(opts);
    swatches(B);
  }
  const shortName = n => n.replace('Carvalho claro', 'Carv. claro').replace('Carvalho fumado', 'Fumado').replace('Mármore branco', 'Mármore').replace('Mármore verde', 'Verde').replace('Quartzo branco', 'Quartzo').replace('Granito preto', 'Granito').replace('Microcimento', 'Microcim.').replace('Inox escovado', 'Inox').replace('Lacado mate', 'Lacado').replace('Lacado brilho', 'Brilho').replace('Vidro fumado', 'Fumado').replace('Vidro preto', 'V. preto').replace('Metal preto', 'Preto');
  function suggest(slot, m) {
    const by = {tecido: ['linho', 'boucle', 'veludo', 'pele'], madeira: ['carvalho', 'carvalho-claro', 'carvalho-fumado', 'nogueira', 'pinho', 'lacado', 'melamina'], metal: ['metal-preto', 'inox', 'latao', 'aluminio', 'carvalho', 'nogueira'],
      pedra: ['marmore-branco', 'marmore-verde', 'quartzo-branco', 'granito-preto', 'betao', 'carvalho', 'nogueira'], lacado: ['lacado', 'lacado-brilho', 'melamina', 'carvalho', 'carvalho-claro', 'nogueira'], vidro: ['vidro', 'vidro-fumado', 'vidro-preto', 'lacado']};
    return by[m.kind] || by.madeira;
  }
  function setSlot(k, spec) { const t = (S.tpl.slots || {})[k] || S.slots[k] || {}; S.slots[k] = Object.assign({}, spec, t.own || (S.slots[k] && S.slots[k].own) ? {label: (S.slots[k] || t).label, own: true} : {}); rebuild(true); renderTab(); }
  function projectSiblings(mat) {
    if (!mat || !S.instId) return [];
    const m = A.model, out = [];
    for (const id in m.defs) {
      if (id === S.defId) continue; const d = m.defs[id];
      if (!CAT().isV2(d) || !d.slots || !Object.values(d.slots).some(s => s.mat === mat)) continue;
      const n = (m.inst || []).filter(i => i.def === id).length; if (!n) continue;
      out.push({defId: id, name: d.name, n});
    }
    return out.slice(0, 4);
  }
  /* amostras: esferas com a textura real, geradas uma a uma fora do fotograma (a primeira vez demora) */
  const swCache = new Map(); let swQ = [], swT = 0;
  function swatches(rootEl) {
    rootEl.querySelectorAll('[data-sw]').forEach(e => {
      const k = e.dataset.sw; if (!k || k === '|') return;
      const [id, tint] = k.split('|'), m = FM().LIB[id];
      if (swCache.has(k)) { e.style.backgroundImage = 'url(' + swCache.get(k) + ')'; return; }
      const flat = m ? (m.tint ? tint || m.color : m.color) : '#ccc';
      e.style.background = `radial-gradient(circle at 34% 30%, rgba(255,255,255,.55), rgba(255,255,255,0) 46%), radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.25)), ${flat}`;
      swQ.push(k);
    });
    if (!swT && swQ.length) swT = setTimeout(swRun, 30);
  }
  function swRun() {
    swT = 0; const t0 = performance.now();
    while (swQ.length && performance.now() - t0 < 24) {
      const k = swQ.shift(); if (swCache.has(k)) continue;
      const [id, tint] = k.split('|'); swCache.set(k, FM().swatch(id, tint || null, 112));
    }
    if (D) D.body.querySelectorAll('[data-sw]').forEach(e => { const u = swCache.get(e.dataset.sw); if (u) { e.style.background = ''; e.style.backgroundImage = 'url(' + u + ')'; } });
    if (swQ.length) swT = setTimeout(swRun, 16);
    else if (S && S.tab === 'materiais') { /* as texturas geradas para as amostras também servem ao 3D */ buildMeshes(); }
  }

  /* ---- Variantes ---- */
  function tabVariantes() {
    const B = D.body;
    B.append(sec('Predefinições do modelo'));
    const g = el('div', 'fe-vars');
    (S.tpl.variants || []).forEach((v, i) => {
      const b = btn('fe-var', `<span class="th" data-var="${i}"></span><b>${esc(v.name)}</b><span class="mono">${esc(v.sub || '')}</span>`);
      b.onclick = () => { push(); S.params = CAT().resolveTeto(S.tpl, F2().normalize(S.tpl, CAT().resolveTeto(S.tpl, Object.assign({}, S.params, v.params), teto())), teto()); if (v.slots) for (const k in v.slots) S.slots[k] = Object.assign({}, v.slots[k]); rebuild(true); frame(true); renderTab(); note('«' + v.name + '» aplicado'); buzz(8); };
      g.append(b);
    });
    B.append(g);
    B.append(sec('As tuas versões', null));
    const ab = el('div', 'fe-vars ab');
    ['A', 'B'].forEach((L, i) => {
      const v = S.alt[i];
      const b = btn('fe-var' + (v ? '' : ' empty'), v ? `<span class="th" data-alt="${i}"></span><b>Versão ${L}</b><span class="mono">${esc(v.dims || '')}</span>` : `<span class="th add">${ic('plus')}</span><b>Guardar versão ${L}</b><span>o que estás a ver agora</span>`);
      b.onclick = () => {
        if (!v) { push(); S.alt[i] = {params: clone(S.params), slots: clone(S.slots), ov: clone(S.ov), dims: D.dims.textContent}; renderTab(); note('Versão ' + L + ' guardada no móvel'); return; }
        push(); S.params = clone(v.params); S.slots = clone(v.slots); S.ov = clone(v.ov); rebuild(true); frame(true); renderTab(); note('Versão ' + L + ' reposta');
      };
      ab.append(b);
      if (v) { const x = btn('fe-x', ic('close', 's'), 'Apagar versão ' + L); x.onclick = e => { e.stopPropagation(); push(); S.alt[i] = null; while (S.alt.length && !S.alt[S.alt.length - 1]) S.alt.pop(); renderTab(); }; b.append(x); }
    });
    B.append(ab);
    B.append(el('p', 'fe-tip', ic('info', 's') + '<span>As versões A e B ficam guardadas no próprio móvel: úteis para mostrar duas opções a alguém.</span>'));
    if (api.hooks.saveMine && !S.myId) {  // a editar um dos meus: «Concluir» já atualiza a ficha
      const s = btn('fe-wide', ic('save') + '<span>Guardar como meu móvel</span>');
      s.onclick = () => { try { api.hooks.saveMine(payload()); note('Guardado nos teus móveis'); } catch (e) { note('Não consegui guardar'); } };
      B.append(s);
    }
    thumbs();
  }
  // miniaturas reais das variantes (renderizadas no palco, uma por fotograma)
  const thCache = new Map();
  function thumbs() {
    const els = [...D.body.querySelectorAll('[data-var],[data-alt]')];
    let i = 0;
    const next = () => {
      if (!S || S.tab !== 'variantes' || i >= els.length) return;
      const e = els[i++], isAlt = e.dataset.alt != null, v = isAlt ? S.alt[+e.dataset.alt] : S.tpl.variants[+e.dataset.var];
      if (!v) { next(); return; }
      const key = S.tpl.id + JSON.stringify(isAlt ? [v.params, v.slots, v.ov] : [v.params, v.slots]);
      if (!thCache.has(key)) {
        try {
          const params = isAlt ? v.params : CAT().resolveTeto(S.tpl, Object.assign({}, S.params, v.params), teto());
          const slots = isAlt ? v.slots : Object.assign({}, S.slots, v.slots || {});
          if (thCache.size > 48) thCache.delete(thCache.keys().next().value);   // miniaturas em memória: no máximo ~48 (data URLs)
          thCache.set(key, shot(CAT().build(S.tpl, params, {slots, ov: isAlt ? v.ov : S.ov, teto: teto()}), 260, 180));
        } catch (err) { thCache.set(key, ''); }
      }
      const u = thCache.get(key); if (u) e.style.backgroundImage = 'url(' + u + ')';
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  }
  function shot(res, w, h) {
    const grp = new THREE.Group(), fmf = FMF(), geos = [];
    for (const p of res.parts) { const s = slotOf(res, p), m = FM().LIB[s.mat] || FM().LIB.lacado; const g = fmf.faceGeometry(res.geo, p.f0, p.f1, CAT().grainOf(p), m.tile || 1, s.grain === 'cross'); geos.push(g); grp.add(new THREE.Mesh(g, fmf.material(s, 'studio', {sync: true}))); }
    G.world.visible = false; G.over.visible = false; G.contact.visible = false; G.scene.add(grp);
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.02, 60), [mn, mx] = res.dims.box, c = new THREE.Vector3((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
    const rad = new THREE.Vector3(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]).length() / 2, vf = 30 * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * w / h), dist = rad / Math.sin(Math.min(vf, hf) / 2) * 1.02;
    const y = 28 * Math.PI / 180, p = 16 * Math.PI / 180; cam.position.set(c.x + dist * Math.sin(y) * Math.cos(p), c.y + dist * Math.sin(p), c.z + dist * Math.cos(y) * Math.cos(p)); cam.lookAt(c);
    const rt = new THREE.WebGLRenderTarget(w * 2, h * 2, {samples: 4, type: THREE.UnsignedByteType}); rt.texture.colorSpace = THREE.SRGBColorSpace; rt.texture.internalFormat = 'RGBA8'; rt.isXRRenderTarget = true; /* só assim o Three aplica o tone mapping e o sRGB num alvo fora do ecrã */ const buf = new Uint8Array(w * h * 16);
    let url = '';
    try { G.R.setRenderTarget(rt); G.R.setClearColor(0x000000, 0); G.R.clear(); G.R.render(G.scene, cam); G.R.readRenderTargetPixels(rt, 0, 0, w * 2, h * 2, buf); }
    finally { G.R.setRenderTarget(null); rt.dispose(); G.scene.remove(grp); geos.forEach(g => g.dispose()); G.world.visible = true; G.over.visible = true; G.contact.visible = true; }
    const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2; const cx = cv.getContext('2d'), img = cx.createImageData(w * 2, h * 2), row = w * 8;
    for (let yy = 0; yy < h * 2; yy++) img.data.set(buf.subarray((h * 2 - 1 - yy) * row, (h * 2 - yy) * row), yy * row);
    cx.putImageData(img, 0, 0); url = cv.toDataURL('image/png');
    req();
    return url;
  }

  /* ---- v1: só medidas, no mesmo ecrã ---- */
  function tabV1() {
    const B = D.body, box = el('div', 'fe-sec');
    if (S.canV2) {
      const card = el('div', 'fe-banner'); card.innerHTML = `${ic('star')}<div><b>Há uma versão com peças editáveis</b><span>Portas, gavetas, materiais por peça e variantes</span></div>`;
      const go = btn('fe-link', 'Experimentar'); go.onclick = () => { const id = S.instId; close(); open({instId: id}); };
      card.append(go); B.append(card);
    }
    (S.item.params || []).forEach(p => {
      const get = () => S.params[p.key], set = (v, live) => { S.params[p.key] = v; rebuild(!!live); if (!live) renderTab(); else refreshValues(); };
      if (p.type === 'number') {
        const r = el('div', 'fe-row'); r.dataset.key = p.key; r.innerHTML = `<div class="nm"><b>${esc(p.label)}</b><span class="sub mono">${fmV(p.min, p.step)} – ${fmV(p.max, p.step)} m</span></div>`;
        r.append(stepper(Object.assign({}, p, {type: 'len'}), () => +get(), set, {int: (p.step || 0.01) >= 1})); box.append(r);
      } else if (p.type === 'choice') {
        const ch = (p.choices || []).map(c => (Array.isArray(c) ? {v: c[0], label: String(c[1])} : {v: c && c.value != null ? c.value : c, label: String(c && c.label != null ? c.label : c)}));
        const r = el('div', 'fe-row' + (ch.length > 3 ? ' col' : '')); r.innerHTML = `<div class="nm"><b>${esc(p.label)}</b></div>`;
        r.append(seg(ch, get(), v => { push(); set(v); buzz(5); }, ch.length > 3 ? 'wrap' : '')); box.append(r);
      } else if (p.type === 'color') {
        const r = el('div', 'fe-row col'); r.innerHTML = `<div class="nm"><b>${esc(p.label)}</b></div>`;
        const tints = el('div', 'fe-tints');
        FM().TINTS.forEach(t => { const on = String(get()).toLowerCase() === t.c.toLowerCase(); const b = btn('fe-tint' + (on ? ' on' : ''), '', t.name); b.style.setProperty('--c', t.c); b.onclick = () => { push(); set(t.c); }; tints.append(b); });
        const pick = el('label', 'fe-tint any' + (FM().TINTS.some(t => t.c.toLowerCase() === String(get()).toLowerCase()) ? '' : ' on')); pick.style.setProperty('--c', get()); pick.innerHTML = `${ic('plus', 's')}<input type="color" value="${esc(get())}" aria-label="Outra cor">`;
        pick.querySelector('input').addEventListener('change', e => { push(); set(e.target.value); });
        tints.append(pick); r.append(tints); box.append(r);
      }
    });
    B.append(box);
  }

  /* ================= concluir ================= */
  function payload() {
    const res = CAT().build(S.tpl, S.params, {slots: S.slots, ov: S.ov, teto: teto()});
    const alt = (S.alt || []).filter(Boolean).length ? S.alt : null;
    return CAT().payload(S.tpl, res, {name: S.name || S.tpl.name, ov: S.ov, alt});
  }
  function finish() {
    if (!S) return;
    window.MeasureKeypad.close(true);
    if (S.standalone) { if (S.myId && !S.dirty && !S.hist.length) { close(); return; } const pl = payload(), cb = S.onDone; close(); if (cb) cb(pl); return; }
    const m = A.model, it = (m.inst || []).find(i => i.id === S.instId);
    if (!it) { close(); return; }
    if (!S.dirty && !S.hist.length && !Object.keys(S.applyTo).length) { close(); return; }
    const others = (m.inst || []).filter(i => i.def === it.def && i.id !== it.id);
    const go = all => { const r = commitEdit(all); close(); if (r) A.toast(r); };
    if (others.length) {
      modal(`<b>Há mais ${others.length === 1 ? 'um móvel igual' : others.length + ' móveis iguais'} na casa</b><p>Aplicar as alterações só a este, ou a todos os iguais?</p>`,
        [{t: 'Só este', cls: 'ghost', fn: () => go(false)}, {t: 'Todos os iguais', cls: 'acc', fn: () => go(true)}]);
      return;
    }
    go(false);
  }
  function commitEdit(all) {
    const m = A.model, it = (m.inst || []).find(i => i.id === S.instId), oldDef = it.def;
    const base = A.snapJ();
    let nid;
    if (S.mode === 'v1') {
      const b = S.item.build(S.params), d0 = m.defs[oldDef];
      nid = K.defFromGeo(m, {name: d0.name, cat: S.item.cat, geo: b.geo, params: Object.assign({}, S.params), gen: S.item.id, cut: b.cut});
    } else nid = K.defFromGeo(m, payload());
    (all ? m.inst.filter(i => i.def === oldDef) : [it]).forEach(i => { i.def = nid; });
    if (!m.inst.some(i => i.def === oldDef)) delete m.defs[oldDef];
    // «Aplicar também a»: outros móveis v2 do projeto com o mesmo material de origem
    let extra = 0;
    for (const k in S.applyTo) {
      const a = S.applyTo[k], d = m.defs[a.defId]; if (!d || !CAT().isV2(d)) continue;
      const spec = CAT().slotSpec(S.res.slots[a.slot] || {}), slots = clone(d.slots) || {};
      let hit = false; for (const s in slots) if (slots[s].mat === a.from) { slots[s] = Object.assign({}, spec, slots[s].own ? {label: slots[s].label, own: true} : {}); hit = true; }
      if (!hit) continue;
      const t = CAT().tpl(d.tpl), res = CAT().build(t, d.params, {slots, ov: d.ov, teto: teto()}), pl = CAT().payload(t, res, {name: d.name, ov: d.ov, alt: d.alt});
      const id2 = K.defFromGeo(m, pl); m.inst.forEach(i => { if (i.def === a.defId) i.def = id2; }); delete m.defs[a.defId]; extra++;
    }
    A.lastOp = null; A.commit(base); A.rebuild();
    if (window.SkretchFeatures && window.SkretchFeatures.select) window.SkretchFeatures.select(it.id);
    return 'Alterações aplicadas a «' + (S.name || 'Móvel') + '»' + (all ? ' e aos iguais' : '') + (extra ? ' · e mais ' + extra + (extra === 1 ? ' móvel' : ' móveis') : '');
  }

  /* ---- diálogo ---- */
  function modal(html, actions) {
    const M = D.modal; M.innerHTML = ''; M.hidden = false;
    const card = el('div', 'fe-dlg', html), row = el('div', 'fe-dlg-a');
    actions.forEach(a => { const b = btn('fe-dbtn ' + (a.cls || ''), esc(a.t)); b.onclick = () => { closeModal(); if (a.fn) a.fn(); }; row.append(b); });
    card.append(row); M.append(card);
    M.onclick = e => { if (e.target === M) closeModal(); };
    requestAnimationFrame(() => { M.classList.add('show'); const b = row.querySelector('.acc,.danger') || row.lastChild; if (b) b.focus(); });
  }
  function closeModal() { if (!D || D.modal.hidden) return; D.modal.classList.remove('show'); D.modal.hidden = true; D.modal.innerHTML = ''; }

  /* ================= catálogo: «Personalizar antes de colocar» ================= */
  let custSeq = 0;
  function placeCustom(pl, srcItem) {
    const lib = A.EXT && A.EXT.lib; if (!lib) return;
    const geo = pl.geo, item = {id: 'f2:' + pl.tpl + ':' + (++custSeq), name: pl.name, cat: pl.cat, mount: (CAT().tpl(pl.tpl) || {}).mount || 'floor', params: [], icon: srcItem && srcItem.icon,
      build: () => ({geo}), v2: pl, src: srcItem ? srcItem.id : null};
    lib.select(item);
    if (window.SkretchLibraryUI) window.SkretchLibraryUI.close();
    A.setTool('place');
    A.hint('Toca onde queres pôr «' + pl.name + '»');
  }
  function customize(item, v1params) {
    const r = CAT().forLib(item.id, v1params || {}); if (!r) return false;
    return open({tpl: r.tpl, params: r.params, slots: r.slots, name: item.name, doneLabel: 'Colocar', onDone: pl => placeCustom(pl, item)});
  }
  // botão nos detalhes do catálogo (sem mexer no library-ui.js: embrulha showDetails)
  function hookCatalog() {
    const U = window.SkretchLibraryUI; if (!U || U.__fe) return; U.__fe = true;
    const orig = U.showDetails;
    U.showDetails = function (it, editing) {
      const r = orig.apply(this, arguments);
      try {
        const det = document.getElementById('libItem'); let b = document.getElementById('feCustom');
        const ok = !editing && CAT() && CAT().libSupported(it.id);
        if (!ok) { if (b) b.remove(); return r; }
        if (!b) {
          b = btn('fe-cust', `<span class="ic">${ic('grid')}</span><span class="tx"><b>Personalizar antes de colocar</b><small>Peças, materiais por peça e variantes</small></span>${ic('chev', 's')}`);
          b.id = 'feCustom';
          const anchor = det.querySelector('.lb-ptitle'); if (anchor) det.insertBefore(b, anchor); else det.append(b);
        }
        b.onclick = () => { const L0 = A.EXT.lib; customize(it, L0 && L0.params); };
      } catch (e) { console.warn(e); }
      return r;
    };
  }
  hookCatalog();
  addEventListener('load', hookCatalog);

  const api = {
    open, close, canEdit, customize, placeCustom, isOpen: () => !!S,
    get state() { return S; },
    hooks: {saveMine: null, split: null},
    // para testes e para outros módulos
    _debug: {get G() { return G; }, payload: () => (S ? payload() : null), select: gid => selectGroup(gid), setParam: (k, v) => { push(); setParam(k, v); }, setSlot: (k, s) => { push(); setSlot(k, s); }, editDim}
  };
  window.FurnitureEditor = api;
  // botão Voltar do Android: fecha o teclado, o diálogo ou o editor (antes das folhas da app)
  if (A.EXT && A.EXT.onBack) A.EXT.onBack.unshift(() => {
    if (!S) return false;
    if (window.MeasureKeypad.isOpen()) { window.MeasureKeypad.close(true); return true; }
    if (D && !D.modal.hidden) { closeModal(); return true; }
    back(); return true;
  });
  // «Editar móvel» no menu «Mais» da barra do objeto (features.js mostra-o só nos móveis)
  (function menuItem() {
    const more = document.getElementById('instMore'); if (!more || document.getElementById('instFurn')) return;
    const b = document.createElement('button'); b.className = 'mi'; b.id = 'instFurn'; b.setAttribute('role', 'menuitem'); b.style.display = 'none';
    b.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-objects"/></svg><span>Editar móvel (peças e materiais)</span>';
    b.onclick = () => { const ids = window.SkretchFeatures && window.SkretchFeatures.selected(); if (ids && ids.length === 1) { document.getElementById('instBar').classList.remove('more'); api.open({instId: ids[0]}); } };
    more.prepend(b);
  })();
  // texturas geradas fora do fotograma → redesenhar a casa; móveis v2 já abertos passam a ter materiais
  if (FMF()) FMF().onReady = () => { if (A.req) A.req(); };
  try { if (A.model && Object.values(A.model.defs || {}).some(d => d && d.v === 2)) A.rebuild(); } catch (e) {}
})();
