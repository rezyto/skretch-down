/* Casa 3D v2 — interface, câmara, inferência e ferramentas */
{
const K = window.Kernel, {sub, add, mul, dot, cross, len, norm, dist} = K.v3;
const $ = id => document.getElementById(id);
const T3 = a => new THREE.Vector3(a[0], a[1], a[2]);
const A3 = v => [v.x, v.y, v.z];
const KEY = 'skretch.model.v3', KEY1 = 'casa3d.model.v2', KEY0 = 'casa3d.model.v1';
const AX = [
  {name: 'vermelho', d: [1, 0, 0], c: 0xd63b2f},
  {name: 'verde', d: [0, 0, 1], c: 0x2f9e44},
  {name: 'azul', d: [0, 1, 0], c: 0x1c64d1}];
const COLORS = ['#f4f1ea', '#d9c7a7', '#b5653b', '#8a8f96', '#4f6d7a', '#7a9a5c', '#2f3237', '#e9d8a6'];
const STEPS = [0.01, 0.05, 0.1, 0.25, 0.5, 1];
// um só formatador (toLocaleString com opções cria um novo a cada chamada: lento a cada movimento da caneta)
const NF = (() => { try { return new Intl.NumberFormat('pt-PT', {minimumFractionDigits: 2, maximumFractionDigits: 3}); } catch (e) { return null; } })();
const fmt = m => { const x = Math.round(m * 1000) / 1000; return NF ? NF.format(x) : x.toLocaleString('pt-PT', {minimumFractionDigits: 2, maximumFractionDigits: 3}); };
const now = () => performance.now();

/* ================= extensões ================= */
const EXT = {tools: {}, onRebuild: [], onFrame: [], onTheme: [], downHooks: [], moveHooks: [], keys: {},
  onSave: [], onBack: [], store: null, draw: null, shot: null, vis: null, seg: null, box: null}; // v0.4 projetos (ui/projects.js): onSave recebe o JSON gravado; onBack trata o Voltar; store = {mirrorMax} quando o IndexedDB está ativo. v060-luz: draw/shot. v060-casa: vis(m) diz que faces/arestas/objetos se veem (pisos); seg(y) se um nível se edita; box(b) junta os telhados ao enquadramento
let visN = null, baseY = 0, meshP = null;   // v060-casa: visibilidade por piso do último rebuild, cota do piso ativo e faces dos outros pisos (só para ver)

// v0.5: emissor mínimo — A.on('tool'|'wall:add'|'wall:edit'|'select'|'commit', fn) devolve a função que desliga
const listeners = {};
function on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); return () => { listeners[name] = listeners[name].filter(f => f !== fn); }; }
function emit(name, data) { const L = listeners[name]; if (L) L.slice().forEach(fn => { try { fn(data || {}); } catch (e) { console.warn(e); } }); }
EXT.on = on; EXT.emit = emit;

/* ================= modelo e histórico ================= */
let model = K.create();
let undoStack = [], redoStack = [], lastOp = null;
const snapJ = () => JSON.stringify(model);
let saveWarned = 0;
function save() {
  // definições de componentes sem instâncias não precisam de ir para o disco (o histórico guarda as suas próprias cópias)
  try { if (K.purgeDefs) K.purgeDefs(model); } catch (e) {}
  // o «Guardado» do topo mostra o estado real (antes ficava sempre verde, mesmo sem espaço para guardar)
  const ss = document.querySelector('#top h1 small');
  // v0.4 projetos: o projects.js grava no IndexedDB (com debounce). O localStorage passa a espelho de compatibilidade
  // (um recuo do OTA para a 0.3.x continua a ver o desenho mais recente); com o IndexedDB ativo, falhar o espelho não é «Não guardado».
  const j = snapJ();
  if (EXT.sandbox) { EXT.sandbox(j); return; } // v0.5 Academia: nada do treino chega ao localStorage nem ao projeto aberto
  for (let i = 0; i < EXT.onSave.length; i++) { try { EXT.onSave[i](j); } catch (e) { console.warn(e); } }
  if (EXT.store) { hotSnap(); return; } // o projects.js escreve o espelho (com o número de revisão)
  try { localStorage.setItem(KEY, j); if (ss && ss.classList.contains('err')) { ss.classList.remove('err'); ss.textContent = 'Guardado'; } }
  catch (e) { if (ss && !ss.classList.contains('err')) { ss.classList.add('err'); ss.textContent = 'Não guardado'; }
    if (now() - saveWarned > 60000) { saveWarned = now(); setTimeout(() => toast('Atenção: não há espaço para guardar o projeto. Usa «Copiar projeto» no menu para não o perderes.'), 0); } }
  hotSnap();
}
// histórico limitado em passos e em memória (R-16): cada passo é uma cópia completa do JSON.
// O V8 guarda o JSON (texto latino) com 1 byte por carácter, por isso conta-se o comprimento do texto.
const HIST_MAX = 200, HIST_BYTES = 30 * 1024 * 1024;
const histBytes = S => { let n = 0; for (let i = 0; i < S.length; i++) n += S[i].length; return n; };
// tira os passos mais antigos (do fundo da pilha) até caber; fica sempre pelo menos 1
function trimHist(S) { let n = histBytes(S); while (S.length > 1 && (S.length > HIST_MAX || n > HIST_BYTES)) n -= S.shift().length; }
function commit(base) { pendingPreview = null; const hs = K.levels && K.levels.sync(model); if (hs && (hs.changed || hs.notes.length)) { const t = now(); preview(() => { if (rebuiltAt < t) rebuild(); }); emit('house', hs); }
  undoStack.push(base); trimHist(undoStack); redoStack = []; clearSel(); save(); updUndo(); emit('commit', {op: lastOp ? lastOp.type : null, base}); }
// tira o último passo do histórico (para refazer a mesma operação com outra medida) e devolve-o
function popUndo() { const b = undoStack.pop(); updUndo(); return b; }
function updUndo() { $('undo').disabled = !undoStack.length; $('redo').disabled = !redoStack.length; }
// v0.6: a luz (estilo, hora…) é da vista e não do desenho: desfazer uma parede não a muda
function keepScene(m) { const s = model.meta && model.meta.scene; if (s) (m.meta = m.meta || {}).scene = s; else if (m.meta) delete m.meta.scene; return m; }
function undo() { const ex = EXT.tools[tool], keep = ex && ex.beforeUndo ? ex.beforeUndo() : null; undo0(); if (keep) keep(); }
function undo0() { cancelTool(); if (!undoStack.length) return; redoStack.push(snapJ()); trimHist(redoStack); model = keepScene(JSON.parse(undoStack.pop())); lastOp = null; clearSel(); save(); rebuild(); updUndo(); toast('Desfeito'); }
function redo() { cancelTool(); if (!redoStack.length) return; undoStack.push(snapJ()); trimHist(undoStack); model = keepScene(JSON.parse(redoStack.pop())); lastOp = null; clearSel(); save(); rebuild(); updUndo(); toast('Refeito'); }

// cópia de trabalho para as pré-visualizações (R-14): só a geometria solta é copiada a fundo;
// definições, instâncias e meta são partilhadas (pushPull/moveVerts/tidy só mexem em v, e, f)
function cloneGeom(m) {
  const f = new Array(m.f.length);
  for (let i = 0; i < m.f.length; i++) { const a = m.f[i], b = Object.assign({}, a); b.o = a.o.slice(); if (a.h) b.h = a.h.map(L => L.slice()); f[i] = b; }
  return Object.assign({}, m, {v: m.v.map(p => p.slice()), e: m.e.map(e => e.slice()), f, g: (m.g || []).slice()});
}
// no máximo 1 atualização da pré-visualização por frame: os movimentos da caneta entre frames juntam-se
let pendingPreview = null;
function preview(fn) { pendingPreview = fn; req(); }
function flushPreview() { const f = pendingPreview; pendingPreview = null; if (f) f(); }

/* ================= cena ================= */
const stage = $('stage');
const renderer = new THREE.WebGLRenderer({antialias: true});
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // r182: as cores do «Esboço» chegam ao ecrã tal como estão (como na r128); o src/render troca isto nos estilos com luz
renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5));
stage.prepend(renderer.domElement);
const cv = renderer.domElement;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 2000);
const target = new THREE.Vector3(0, 0, 0);
camera.position.set(9, 8, 11);
// intensidades × π: a r155+ usa luzes físicas; com π dá a mesma imagem da r128
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8170, 0.72 * Math.PI); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 0.55 * Math.PI); sun.position.set(6, 12, 8); scene.add(sun);
const sun2 = new THREE.DirectionalLight(0xffffff, 0.18 * Math.PI); sun2.position.set(-8, 4, -6); scene.add(sun2);
const grid = new THREE.GridHelper(60, 60, 0xc7c1b4, 0xd8d3c8); grid.material.transparent = true; grid.material.opacity = 0.6; grid.position.y = -0.002; scene.add(grid);
const axLines = []; // (v0.4: guardadas para as miniaturas as esconderem)
[[[-500, 0, 0], [500, 0, 0], AX[0].c], [[0, 0, -500], [0, 0, 500], AX[1].c], [[0, 0, 0], [0, 500, 0], AX[2].c]].forEach(([a, b, c]) => {
  scene.add(axLines[axLines.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints([T3(a), T3(b)]), new THREE.LineBasicMaterial({color: c}))) - 1]);
});
const frontMat = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
const backMat = new THREE.MeshLambertMaterial({color: 0x9aaabb, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
const edgeMat = new THREE.LineBasicMaterial({color: 0x1d1e20});
const freeEdgeMat = new THREE.LineBasicMaterial({color: 0x1d1e20}); // arestas soltas (sem face): no tema escuro ficam claras para se verem no fundo
const guideMat = new THREE.LineDashedMaterial({color: 0x6b6f76, dashSize: 0.15, gapSize: 0.1});
const selEdgeMat = new THREE.LineBasicMaterial({color: 0x1c64d1, depthTest: false});
let meshF = null, meshB = null, lines = null, freeLines = null, guides = null, triFace = [];
const ovMat = c => new THREE.MeshBasicMaterial({color: c, transparent: true, opacity: 0.28, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1});
const hl = new THREE.Mesh(new THREE.BufferGeometry(), ovMat(0x1a6fe0));
const selMesh = new THREE.Mesh(new THREE.BufferGeometry(), ovMat(0x1c64d1));
const selLines = new THREE.LineSegments(new THREE.BufferGeometry(), selEdgeMat);
selLines.renderOrder = 4;
scene.add(hl, selMesh, selLines);
const fx = new THREE.Group(); fx.renderOrder = 8; scene.add(fx); // linhas de inferência e pré-visualização
const snapPt = new THREE.Points(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), new THREE.PointsMaterial({color: 0x2f9e44, size: 13, sizeAttenuation: false, depthTest: false}));
snapPt.renderOrder = 9; snapPt.visible = false; scene.add(snapPt);

/* triangulação com cache por face (R-14): a chave são os índices e as coordenadas dos contornos,
   por isso só se retriangulam as faces que mudaram. Os triângulos já vêm virados para a normal. */
const triCache = new Map();
function faceKey(f) {
  let k = '';
  const loop = L => { for (let j = 0; j < L.length; j++) { const i = L[j], p = model.v[i]; k += i + ':' + p[0] + ',' + p[1] + ',' + p[2] + ';'; } k += '|'; };
  loop(f.o); if (f.h) for (let j = 0; j < f.h.length; j++) loop(f.h[j]);
  return k;
}
function triangulate(f) {
  const key = faceKey(f), hit = triCache.get(key);
  if (hit) return hit;
  const n = K.faceNormal(model, f), {u, v} = K.basis(n);
  const p2 = i => { const p = model.v[i]; return new THREE.Vector2(dot(p, u), dot(p, v)); };
  const tris = THREE.ShapeUtils.triangulateShape(f.o.map(p2), (f.h || []).map(L => L.map(p2)));
  const all = [...f.o, ...(f.h || []).flat()];
  const out = {n, tris: tris.map(t => {
    const tri = t.map(k => all[k]), a = model.v[tri[0]], b = model.v[tri[1]], cc = model.v[tri[2]];
    return dot(cross(sub(b, a), sub(cc, a)), n) < 0 ? [tri[0], tri[2], tri[1]] : tri;
  })};
  if (triCache.size > 20000) triCache.clear();
  triCache.set(key, out);
  return out;
}
function faceGeom(fis) {
  const pos = [];
  fis.forEach(fi => { const f = model.f[fi]; if (!f) return; try { triangulate(f).tris.forEach(t => t.forEach(i => { const p = model.v[i]; pos.push(p[0], p[1], p[2]); })); } catch (e) {} });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
const colorCache = new Map();
function rgbOf(hex) { let c = colorCache.get(hex); if (!c) { const t = new THREE.Color(hex); c = [t.r, t.g, t.b]; colorCache.set(hex, c); } return c; }
// v060-casa: faces dos outros pisos (veem-se, mas não se apontam nem se editam)
const passiveMat = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
function passiveGeom(fis) {
  const g = faceGeom(fis), n = g.attributes.position.count, col = new Float32Array(n * 3); let k = 0; g.computeVertexNormals();
  fis.forEach(fi => { let t; try { t = triangulate(model.f[fi]); } catch (e) { return; } const c = rgbOf(model.f[fi].c || COLORS[0]); for (let i = 0; i < t.tris.length * 3; i++) { col[k++] = c[0]; col[k++] = c[1]; col[k++] = c[2]; } });
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
// buffers novos a cada rebuild (de propósito: reescrever um buffer que a GPU ainda está a usar obriga a esperar por ela)
let seamE = null, rebuiltAt = 0;
function rebuild(opts) {
  rebuiltAt = now(); visN = EXT.vis ? EXT.vis(model) : null; const passive = [];
  [meshF, meshB, lines, freeLines, guides, meshP].forEach(o => { if (o) { scene.remove(o); o.geometry.dispose(); } });
  // 1.ª passagem: triângulos (da cache) e contagem; 2.ª: encher os Float32Array sem arrays intermédios
  const V = model.v, FT = new Array(model.f.length);
  let nt = 0;
  for (let fi = 0; fi < model.f.length; fi++) { if (visN && visN.f[fi] !== 1) { if (visN.f[fi]) passive.push(fi); continue; } let t = null; try { t = triangulate(model.f[fi]); } catch (e) {} FT[fi] = t; if (t) nt += t.tris.length; }
  const pos = new Float32Array(nt * 9), nor = new Float32Array(nt * 9), col = new Float32Array(nt * 9);
  triFace = new Array(nt);
  let k = 0, ti = 0;
  for (let fi = 0; fi < FT.length; fi++) {
    const t = FT[fi]; if (!t) continue;
    const c = rgbOf(model.f[fi].c || COLORS[0]), n = t.n;
    for (const tri of t.tris) {
      for (let j = 0; j < 3; j++) { const p = V[tri[j]]; pos[k] = p[0]; pos[k + 1] = p[1]; pos[k + 2] = p[2]; nor[k] = n[0]; nor[k + 1] = n[1]; nor[k + 2] = n[2]; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2]; k += 3; }
      triFace[ti++] = fi;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  meshF = new THREE.Mesh(g, frontMat); meshB = new THREE.Mesh(g, backMat);
  // arestas de faces e arestas soltas em camadas separadas (cores diferentes no tema escuro)
  const onFace = new Set();
  for (let fi = 0; fi < model.f.length; fi++) { const f = model.f[fi]; const lp = L => { for (let j = 0; j < L.length; j++) { const a = L[j], b = L[(j + 1) % L.length]; onFace.add(a < b ? a * 1048576 + b : b * 1048576 + a); } }; lp(f.o); if (f.h) for (let j = 0; j < f.h.length; j++) lp(f.h[j]); }
  const seg = new Float32Array(model.e.length * 6), segF = new Float32Array(model.e.length * 6);
  let ns = 0, nf = 0;
  seamE = K.sw && model.w ? K.sw.seams(model) : null;   // costura entre troços da mesma parede: não se desenha
  for (let i = 0; i < model.e.length; i++) {
    const ia = model.e[i][0], ib = model.e[i][1]; if (visN && !visN.e[i]) continue; if (seamE && seamE.has(ia < ib ? ia * 1048576 + ib : ib * 1048576 + ia)) continue;
    const a = V[ia], b = V[ib], free = !onFace.has(ia < ib ? ia * 1048576 + ib : ib * 1048576 + ia);
    const S = free ? segF : seg, o = (free ? nf++ : ns++) * 6;
    S[o] = a[0]; S[o + 1] = a[1]; S[o + 2] = a[2]; S[o + 3] = b[0]; S[o + 4] = b[1]; S[o + 5] = b[2];
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(seg.subarray(0, ns * 6), 3));
  lines = new THREE.LineSegments(lg, edgeMat);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(segF.subarray(0, nf * 6), 3));
  freeLines = new THREE.LineSegments(fg, freeEdgeMat);
  const gs = [];
  (model.g || []).forEach(gd => { if (gd.d) { const p = gd.p, d = gd.d; gs.push(...add(p, mul(d, -200)), ...add(p, mul(d, 200))); } else { const p = gd.p, s = 0.15; gs.push(p[0] - s, p[1], p[2], p[0] + s, p[1], p[2], p[0], p[1] - s, p[2], p[0], p[1] + s, p[2], p[0], p[1], p[2] - s, p[0], p[1], p[2] + s); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gs, 3));
  guides = new THREE.LineSegments(gg, guideMat); guides.computeLineDistances();
  scene.add(meshF, meshB, lines, freeLines, guides); meshP = passive.length ? new THREE.Mesh(passiveGeom(passive), passiveMat) : null; if (meshP) scene.add(meshP);
  EXT.onRebuild.forEach(fn => { try { fn(opts || {}); } catch (e) { console.warn(e); } });
  drawSel();
  req();
}

/* ================= câmara ================= */
let W = 1, H = 1;
function resize() {
  cvRect = stRect = null; W = stage.clientWidth; H = stage.clientHeight;
  renderer.setSize(W, H, false); camera.aspect = W / Math.max(1, H); camera.updateProjectionMatrix(); req();
}
const ro = new ResizeObserver(resize); ro.observe(stage);
function camDist() { return camera.position.distanceTo(target); }
function updCam() {
  camera.up.set(0, 1, 0); camera.lookAt(target);
  const d = camDist(); camera.near = Math.max(0.01, d / 1000); camera.far = d * 100 + 300; camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
let loupe = null, pendingFrame = false, anim = null, inertia = null;
function req() { if (pendingFrame) return; pendingFrame = true; requestAnimationFrame(frame); }
function frame(t) {
  cvRect = stRect = null;
  // a pré-visualização corre antes de pendingFrame = false: o req() do rebuild não pede outro frame (este já vai desenhar)
  if (pendingPreview) { try { flushPreview(); } catch (e) { console.warn(e); } }
  pendingFrame = false;
  if (anim) { const k = Math.min(1, (t - anim.t0) / anim.dur), e = 1 - Math.pow(1 - k, 3); camera.position.lerpVectors(anim.p0, anim.p1, e); target.lerpVectors(anim.t0v, anim.t1v, e); if (k >= 1) anim = null; else req(); }
  if (inertia) { const dt = Math.min(40, t - (inertia.t || t)); inertia.t = t; orbit(inertia.vx * dt, inertia.vy * dt, inertia.P); const f = Math.exp(-dt / 180); inertia.vx *= f; inertia.vy *= f; if (Math.hypot(inertia.vx, inertia.vy) < 0.02) inertia = null; else req(); }
  updCam();
  guideMat.dashSize = camDist() * 0.012; guideMat.gapSize = camDist() * 0.008;
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  // v0.6 src/render: nos estilos Realista e Noite desenha tudo (mundo + linhas + lupa); no Esboço devolve false e fica como sempre
  if (EXT.draw && EXT.draw(loupe)) { for (let i = 0; i < EXT.onFrame.length; i++) { try { EXT.onFrame[i](); } catch (e) { console.warn(e); } } return; }
  renderer.render(scene, camera);
  if (loupe) {
    const L = 130, lx = loupe.bx, ly = loupe.by;
    camera.setViewOffset(W, H, loupe.x - L / 6, loupe.y - L / 6, L / 3, L / 3);
    renderer.setScissorTest(true); renderer.setScissor(lx, H - ly - L, L, L); renderer.setViewport(lx, H - ly - L, L, L);
    renderer.render(scene, camera);
    camera.clearViewOffset(); renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  }
  for (let i = 0; i < EXT.onFrame.length; i++) { try { EXT.onFrame[i](); } catch (e) { console.warn(e); } }
}
const ray = new THREE.Raycaster();
// o retângulo do canvas lido no máximo 1 vez por frame (R-27): getBoundingClientRect força o layout
let cvRect = null;
function cvr() { return cvRect || (cvRect = cv.getBoundingClientRect()); }
function setRay(x, y) {
  const r = cvr();
  updCam();
  ray.setFromCamera({x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1}, camera);
  return ray.ray;
}
function hitFace(x, y) {
  if (!meshF || !triFace.length) return null;
  setRay(x, y);
  const h = ray.intersectObject(meshF, false)[0];
  if (!h) return null;
  const fi = triFace[h.faceIndex];
  return fi == null ? null : {fi, p: A3(h.point), n: K.faceNormal(model, model.f[fi]), dist: h.distance};
}
function rayGround(r, y0 = baseY) {
  if (Math.abs(r.direction.y) < 1e-9) return null;
  const t = (y0 - r.origin.y) / r.direction.y;
  return t > 0 ? [r.origin.x + r.direction.x * t, y0, r.origin.z + r.direction.z * t] : null;
}
function rayPlane(r, p0, n) {
  const den = dot(n, A3(r.direction)); if (Math.abs(den) < 1e-9) return null;
  const t = dot(n, sub(p0, A3(r.origin))) / den;
  return t > 0 ? add(A3(r.origin), mul(A3(r.direction), t)) : null;
}
function pivotAt(x, y, forOrbit) {
  const h = hitFace(x, y); if (h) return T3(h.p);
  if (forOrbit && model.v.length) return modelBox().getCenter(new THREE.Vector3());
  const r = setRay(x, y), g = rayGround(r);
  if (g && dist(g, A3(camera.position)) < camDist() * 50) return T3(g);
  return r.origin.clone().addScaledVector(r.direction, camDist());
}
// definições de toque e navegação (lidas ao vivo; ver «Toque e navegação» em features.js)
function gset(k, d) { const S = window.SkretchSettings; return S && S[k] != null ? S[k] : d; }
function rotK() { return 0.009 * (+gset('orbit', 1) || 1) * (gset('invertOrbit', false) ? -1 : 1); }
function panK(x0, y0, x1, y1, P) { const k = +gset('panSpeed', 1) || 1; panBetween(x0, y0, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, P); }
function zoomPivot(x, y) { return gset('zoomToPoint', true) ? pivotAt(x, y) : target.clone(); }
function orbit(dx, dy, P) {
  const ROT = rotK();
  const yaw = -dx * ROT; let pitch = -dy * ROT;
  const dir = target.clone().sub(camera.position).normalize();
  const elev = Math.asin(Math.max(-1, Math.min(1, dir.y))), lim = 89 * Math.PI / 180;
  pitch = Math.max(-lim, Math.min(lim, elev + pitch)) - elev;
  updCam();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromAxisAngle(right, pitch));
  for (const p of [camera.position, target]) p.sub(P).applyQuaternion(q).add(P);
  req();
}
function zoomAt(s, P) {
  const d = camera.position.distanceTo(P), dn = Math.max(0.15, Math.min(1500, d * s)), k = dn / d;
  camera.position.sub(P).multiplyScalar(k).add(P); target.sub(P).multiplyScalar(k).add(P);
  req();
}
function panBetween(x0, y0, x1, y1, P) {
  updCam();
  const n = A3(camera.getWorldDirection(new THREE.Vector3()));
  const h0 = rayPlane(setRay(x0, y0), A3(P), n), h1 = rayPlane(setRay(x1, y1), A3(P), n);
  if (!h0 || !h1) return;
  const d = T3(sub(h0, h1)); camera.position.add(d); target.add(d); req();
}
// carregar a meio da passagem para a planta (ou de volta a 3D): a vista para, o ponto fica onde a pessoa o viu, e a passagem acaba ao largar
let heldAnim = null;
function holdAnim() { if (anim && anim.dur > 200) heldAnim = {p: anim.p1, t: anim.t1v}; anim = null; }
function resumeAnim() { const h = heldAnim; heldAnim = null; if (h && ptrs.size === 0) animateTo(h.p, h.t, 220); }
function animateTo(pos, tgt, dur) { anim = {t0: performance.now(), dur: dur && !matchMedia('(prefers-reduced-motion: reduce)').matches ? dur : 160, p0: camera.position.clone(), p1: pos, t0v: target.clone(), t1v: tgt}; req(); }
function fitBox(box, dirOverride, dur) {
  const s = box.getBoundingSphere(new THREE.Sphere());
  const r = Math.max(1, s.radius);
  const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  const d = r / Math.sin(Math.min(vf, hf) / 2) * 1.1;
  const dir = dirOverride || camera.position.clone().sub(target).normalize();
  animateTo(s.center.clone().addScaledVector(dir, d), s.center.clone(), dur);
}
function modelBox() {
  const box = new THREE.Box3();
  model.v.forEach((p, i) => { if (!visN || visN.v[i]) box.expandByPoint(T3(p)); }); if (EXT.box) EXT.box(box);
  (model.g || []).forEach(g => { if (!g.d) box.expandByPoint(T3(g.p)); });
  { const b = K.site && K.site.bounds(model); if (b) { box.expandByPoint(new THREE.Vector3(b.x0, 0, b.z0)); box.expandByPoint(new THREE.Vector3(b.x1, b.h, b.z1)); } }   // v060: terreno, muros e piscinas
  if (box.isEmpty()) box.setFromCenterAndSize(new THREE.Vector3(0, 0, 0), new THREE.Vector3(10, 2, 10));
  return box;
}
function fit() { fitBox(modelBox()); }
let planMode = false;
function setView(kind) {
  const dirs = {top: [0, 1, 0.0008], plan: [0, 1, 0.0008], front: [0, 0.0008, 1], right: [1, 0.0008, 0], iso: [1, 0.85, 1.25]};
  setPlan(kind === 'plan');
  if (kind === 'fit') { fit(); return; }
  fitBox(modelBox(), T3(norm(dirs[kind])));
}
function setPlan(on, quiet) {
  planMode = on; $('planBadge').style.display = on ? 'flex' : 'none';
  if (on && !quiet) toast('Planta: arrastar desloca, dois dedos aproximam');
}

// planta «suave» para desenhar paredes: mantém o sítio e a escala (sem nada desenhado, enquadra um terreno de 8 m)
function planView(on) {
  if (on) {
    setPlan(true, true);
    if (!model.v.length) {   // quem já afastou a vista para uma casa maior fica com essa escala
      const g = [target.x, 0, target.z], d = Math.max(21, Math.min(400, camDist() * (camDist() > 22 ? 1.1 : 1)));
      if (Math.hypot(g[0], g[2]) < 3 && d < 22) g[0] = g[2] = 0; const c = T3(g); animateTo(c.clone().addScaledVector(T3(norm([0, 1, 0.0008])), d), c, 320); return;
    }
    // olha de cima para o mesmo sítio e à mesma distância: quem aproximou um canto da casa continua nesse canto
    const c = new THREE.Vector3(target.x, baseY, target.z), d = Math.max(8, camDist() * 1.05);
    animateTo(c.clone().addScaledVector(T3(norm([0, 1, 0.0008])), d), c, 320);
  } else { setPlan(false); const s = modelBox(); fitBox(s, T3(norm([1, 0.85, 1.25])), 420); }
}

/* ================= ecrã ================= */
const _sv = new THREE.Vector3();
function scr(p) {
  const q = _sv.set(p[0], p[1], p[2]).project(camera), r = cvr();
  return {x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height, z: q.z, ok: q.z < 1 && q.z > -1};
}
function pxPerM(p) {
  updCam();
  const right = A3(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0));
  const a = scr(p), b = scr(add(p, right));
  return Math.max(1e-6, Math.hypot(a.x - b.x, a.y - b.y));
}
function stepAt(p) { const k = pxPerM(p); return STEPS.find(s => s * k >= 14) || 1; }
const roundTo = (x, s) => Math.round(x / s) * s;
function visible(p) {
  if (!meshF || !triFace.length) return true;
  const o = camera.position, d = dist(A3(o), p);
  ray.set(o, T3(norm(sub(p, A3(o)))));
  const h = ray.intersectObject(meshF, false)[0];
  return !h || h.distance > d - 2e-3;
}
function distToScrLine(x, y, A, u) {
  const a = scr(A), b = scr(add(A, mul(u, Math.max(0.5, camDist() * 0.2))));
  if (!a.ok || !b.ok) return Infinity;
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); if (l < 1) return Infinity;
  return Math.abs((x - a.x) * dy - (y - a.y) * dx) / l;
}
function closestOnLine(r, A, u) {
  const O = A3(r.origin), d = A3(r.direction), w = sub(A, O), b = dot(u, d), den = 1 - b * b;
  if (den < 1e-4) return null;
  return (b * dot(d, w) - dot(u, w)) / den;
}
function closestOnSeg(r, P, Q) {
  const u = sub(Q, P), L = len(u); if (L < 1e-9) return null;
  const s = closestOnLine(r, P, mul(u, 1 / L)); if (s == null) return null;
  return add(P, mul(u, Math.max(0, Math.min(L, s)) / L));
}

/* ================= inferência ================= */
const TYPE_PT = {end: 'Ponto final', mid: 'Meio', int: 'Interseção', gpt: 'Ponto guia', edge: 'Na aresta', guide: 'Na guia', face: 'Na face', align: 'Alinhado', through: 'Atravessa'};
const TYPE_COL = {end: 0x2f9e44, mid: 0x0ca5b0, int: 0x1d1e20, gpt: 0x1d1e20, edge: 0xd63b2f, guide: 0x6b6f76, face: 0x1c64d1, align: 0xd6336c};
let lock = null;          // {u:[...], axis:i|null, hard:true}
let soft = null;          // {axis, since}
const remembered = [];    // pontos lembrados para alinhamento
let hoverMem = null;
function infer(x, y, o = {}) {
  const R = o.finger ? 1.5 : 1, r = setRay(x, y), A = o.anchor || null, SS = window.SkretchSettings || {};
  const pts = [];
  // pontos
  model.v.forEach((p, i) => { if (visN && visN.v[i] !== 1) return; const s = scr(p); if (!s.ok) return; const d = Math.hypot(s.x - x, s.y - y); if (d < 16 * R) pts.push({type: 'end', p, d, pr: 1, vi: i}); });
  model.e.forEach(([a, b], ei) => {
    if (visN && visN.e[ei] !== 1) return;
    const P = model.v[a], Q = model.v[b], M = mul(add(P, Q), 0.5), s = scr(M);
    if (s.ok) { const d = Math.hypot(s.x - x, s.y - y); if (d < 12 * R) pts.push({type: 'mid', p: M, d, pr: 2, ei, dir: norm(sub(Q, P))}); }
    let C = closestOnSeg(r, P, Q);
    if (C) { const Lq = dist(P, Q), st0 = stepAt(C), u0 = norm(sub(Q, P)); let sP = roundTo(dot(sub(C, P), u0), st0); sP = Math.max(0, Math.min(Lq, sP)); C = add(P, mul(u0, sP)); }
    if (C) { const sc = scr(C); if (sc.ok) { const d = Math.hypot(sc.x - x, sc.y - y); if (d < 10 * R) pts.push({type: 'edge', p: C, d, pr: 4, ei, dir: norm(sub(Q, P))}); } }
  });
  (model.g || []).forEach((g, gi) => {
    if (!g.d) { const s = scr(g.p); if (s.ok) { const d = Math.hypot(s.x - x, s.y - y); if (d < 16 * R) pts.push({type: 'gpt', p: g.p, d, pr: 3}); } return; }
    const s0 = closestOnLine(r, g.p, g.d); if (s0 == null) return;
    const C = add(g.p, mul(g.d, s0)), sc = scr(C);
    if (sc.ok) { const d = Math.hypot(sc.x - x, sc.y - y); if (d < 10 * R) pts.push({type: 'guide', p: C, d, pr: 4, gi, dir: g.d}); }
    // guia × guia
    (model.g || []).forEach((g2, gj) => {
      if (gj <= gi || !g2.d) return;
      const w0 = sub(g.p, g2.p), bb = dot(g.d, g2.d), den = 1 - bb * bb; if (den < 1e-6) return;
      const s1 = (bb * dot(g2.d, w0) - dot(g.d, w0)) / den, s2 = (dot(g2.d, w0) - bb * dot(g.d, w0)) / den;
      const X = add(g.p, mul(g.d, s1)), Y = add(g2.p, mul(g2.d, s2));
      if (dist(X, Y) > 1e-4) return;
      const sx = scr(X); if (!sx.ok) return; const d = Math.hypot(sx.x - x, sx.y - y); if (d < 16 * R) pts.push({type: 'int', p: X, d, pr: 3});
    });
    // guia × aresta
    model.e.forEach(([a, b]) => {
      const P = model.v[a], Q = model.v[b], u = norm(sub(Q, P));
      const w0 = sub(P, g.p), bb = dot(u, g.d), den = 1 - bb * bb; if (den < 1e-6) return;
      const sE = (bb * dot(g.d, w0) - dot(u, w0)) / den, sG = (dot(g.d, w0) - bb * dot(u, w0)) / den;
      const X = add(P, mul(u, sE)), Y = add(g.p, mul(g.d, sG));
      if (dist(X, Y) > 1e-4 || sE < -1e-6 || sE > len(sub(Q, P)) + 1e-6) return;
      const sx = scr(X); if (!sx.ok) return; const d = Math.hypot(sx.x - x, sx.y - y); if (d < 16 * R) pts.push({type: 'int', p: X, d, pr: 3});
    });
  });
  const vis = SS.snapPoints === false ? [] : pts.filter(c => visible(c.p));
  vis.sort((a, b) => a.pr - b.pr || a.d - b.d);
  const strong = vis.find(c => c.pr <= 3), onEdge = vis.find(c => c.pr === 4);
  const face = o.noFace ? null : hitFace(x, y);
  let res = null;
  // eixos a partir da âncora
  let axisC = null;
  if (A) {
    const sA = scr(A), far = Math.hypot(sA.x - x, sA.y - y) >= 14;
    const dirs = lock ? [{u: lock.u, axis: lock.axis}] : AX.map((a, i) => ({u: a.d, axis: i}));
    if ((far && SS.snapAxes !== false) || lock) dirs.forEach(dd => {
      const dd2 = distToScrLine(x, y, A, dd.u);
      const rad = lock ? Infinity : (soft && soft.axis === dd.axis ? 24 : 12) * R;
      if (dd2 < rad && (!axisC || dd2 < axisC.dpx)) {
        let s = closestOnLine(r, A, dd.u);
        if (s == null) { const sa = scr(A); s = (sa.y - y) / pxPerM(A) * Math.sign(dd.u[1] || 1); }
        axisC = {u: dd.u, axis: dd.axis, s, dpx: dd2};
      }
    });
  }
  if (lock && A && axisC) {
    // tudo projetado na direção bloqueada
    let s = axisC.s, type = 'lock', ref = null;
    const snapPtC = strong || onEdge;
    if (snapPtC) { s = dot(sub(snapPtC.p, A), lock.u); type = snapPtC.type; ref = snapPtC.p; }
    else s = roundTo(s, stepAt(A));
    res = {p: add(A, mul(lock.u, s)), type, axis: lock.axis, u: lock.u, ref, locked: true};
  } else if (strong) {
    res = {p: strong.p, type: strong.type, vi: strong.vi, ei: strong.ei, dir: strong.dir};
    if (A) { const u = norm(sub(strong.p, A)); const ai = AX.findIndex(a => Math.abs(Math.abs(dot(a.d, u)) - 1) < 1e-6); if (ai >= 0) res.axis = ai, res.u = AX[ai].d; }
  } else if (axisC) {
    let s = axisC.s, p, type = 'axis';
    // eixo × aresta
    if (onEdge && onEdge.dir) {
      const u = axisC.u, w0 = sub(A, model.v[model.e[onEdge.ei] ? model.e[onEdge.ei][0] : 0]);
      const E0 = onEdge.ei != null ? model.v[model.e[onEdge.ei][0]] : onEdge.p;
      const w = sub(A, E0), bb = dot(u, onEdge.dir), den = 1 - bb * bb;
      if (den > 1e-6) {
        const sA = (bb * dot(onEdge.dir, w) - dot(u, w)) / den, sE = (dot(onEdge.dir, w) - bb * dot(u, w)) / den;
        const X = add(A, mul(u, sA)), Y = add(E0, mul(onEdge.dir, sE));
        if (dist(X, Y) < 1e-4) { s = sA; type = 'int'; }
      }
    }
    if (type === 'axis') s = roundTo(s, stepAt(A));
    p = add(A, mul(axisC.u, s));
    res = {p, type, axis: axisC.axis, u: axisC.u};
    // alinhamento com pontos lembrados
    if (type === 'axis') for (const Q of remembered) {
      if (dist(Q, A) < 1e-6) continue;
      let done = false;
      for (let wi = 0; wi < 3 && !done; wi++) {
        if (wi === axisC.axis) continue;
        if (distToScrLine(scr(p).x, scr(p).y, Q, AX[wi].d) < 10 * R) {
          const u = axisC.u, w = AX[wi].d, w0 = sub(A, Q), bb = dot(u, w), den = 1 - bb * bb;
          if (den < 1e-6) continue;
          const sA = (bb * dot(w, w0) - dot(u, w0)) / den, sQ = (dot(w, w0) - bb * dot(u, w0)) / den;
          const X = add(A, mul(u, sA)), Y = add(Q, mul(w, sQ));
          if (dist(X, Y) < 1e-4) { res.p = X; res.align = {q: Q, axis: wi}; done = true; }
        }
      }
    }
  } else if (onEdge) {
    res = {p: onEdge.p, type: onEdge.type, ei: onEdge.ei, dir: onEdge.dir};
  } else if (face && !o.groundOnly) {
    res = {p: face.p, type: 'face', fi: face.fi, n: face.n};
  } else {
    const y0 = A ? A[1] : (o.planeY || baseY);
    let p = rayGround(r, y0);
    if (!p) return null;
    const st = stepAt(p);
    if (A) { p = [A[0] + roundTo(p[0] - A[0], st), y0, A[2] + roundTo(p[2] - A[2], st)]; }
    else p = [roundTo(p[0], st), y0, roundTo(p[2], st)];
    res = {p, type: 'ground'};
    // alinhamento no chão com pontos lembrados
    if (!A) for (const Q of remembered) {
      if (Math.abs(Q[1] - y0) > 1e-6) continue;
      const near = [0, 1].map(wi => ({wi, d: distToScrLine(x, y, Q, AX[wi].d)})).filter(k => k.d < 10 * R);
      if (near.length) { const wi = near[0].wi, w = AX[wi].d; res.p = add(Q, mul(w, dot(sub(p, Q), w))); res.p[1] = y0; res.align = {q: Q, axis: wi}; res.type = 'align'; break; }
    }
  }
  if (face && res && res.fi == null && res.type !== 'ground') res.underFace = face;
  // lembrar pontos onde a caneta parou
  if (res && (res.type === 'end' || res.type === 'mid')) {
    if (!hoverMem || dist(hoverMem.p, res.p) > 1e-6) hoverMem = {p: res.p, t: now()};
    else if (now() - hoverMem.t > 300 && !remembered.some(q => dist(q, res.p) < 1e-6)) { remembered.unshift(res.p); if (remembered.length > 3) remembered.pop(); }
  }
  // fixação suave do eixo
  if (res && res.axis != null && !lock) { if (!soft || soft.axis !== res.axis) soft = {axis: res.axis, since: now()}; }
  else if (!lock && res && res.type !== 'axis') soft = null;
  return res;
}

/* ================= efeitos visuais ================= */
function clearFx() { while (fx.children.length) { const c = fx.children.pop(); c.geometry.dispose(); } snapPt.visible = false; }
// materiais das linhas de pré-visualização: 1 por cor e tipo, reutilizados (antes: 1 novo por linha e por movimento, nunca libertado)
const fxMats = new Map();
function fxMat(color, dashed) {
  const key = color + (dashed ? 'd' : 's');
  let mat = fxMats.get(key);
  if (!mat) { mat = dashed ? new THREE.LineDashedMaterial({color, depthTest: false}) : new THREE.LineBasicMaterial({color, depthTest: false}); fxMats.set(key, mat); }
  if (dashed) { mat.dashSize = camDist() * 0.012; mat.gapSize = camDist() * 0.01; }
  return mat;
}
function setSnapPt(p, color) {
  const a = snapPt.geometry.attributes.position; a.setXYZ(0, p[0], p[1], p[2]); a.needsUpdate = true; snapPt.geometry.computeBoundingSphere();
  snapPt.material.color.set(color); snapPt.visible = true;
}
function fxLine(a, b, color, dashed, loop) {
  const P = loop ? a : [a, b], arr = new Float32Array(P.length * 3);
  for (let i = 0; i < P.length; i++) { arr[i * 3] = P[i][0]; arr[i * 3 + 1] = P[i][1]; arr[i * 3 + 2] = P[i][2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = fxMat(color, dashed);
  const l = loop ? new THREE.LineLoop(g, mat) : new THREE.Line(g, mat);
  if (dashed) l.computeLineDistances();
  l.renderOrder = 8; fx.add(l); return l;
}
function showInf(inf, A) {
  if (!inf) return;
  if (inf.type && TYPE_COL[inf.type] != null && inf.type !== 'ground' && inf.type !== 'axis' && inf.type !== 'lock') {
    setSnapPt(inf.p, TYPE_COL[inf.type]); buzz(inf);
  } else lastBuzz = null;
  if (A && inf.axis != null) fxLine(A, add(inf.p, mul(inf.u || AX[inf.axis].d, Math.sign(dot(sub(inf.p, A), inf.u || AX[inf.axis].d)) * camDist() * 0.15)), AX[inf.axis].c, true);
  if (inf.align) fxLine(inf.align.q, inf.p, AX[inf.align.axis].c, true);
}
/* vibrar ao encaixar (Definições → «Vibrar ao encaixar»): 1 toque curto (8 ms) quando o encaixe muda de ponto.
   No Android o WebView só vibra se a app tiver a permissão VIBRATE; sem ela navigator.vibrate não faz nada */
let lastBuzz = null;
function buzz(inf) {
  const SS = window.SkretchSettings || {};
  if (!SS.haptics || !navigator.vibrate) return;
  if (toolPtr == null && !st) return;   // só com um gesto ou uma operação a decorrer (não ao pairar a caneta à toa)
  const k = inf.type + ':' + inf.p.map(x => Math.round(x * 1000)).join(',');
  if (k === lastBuzz) return;
  lastBuzz = k;
  try { navigator.vibrate(8); } catch (e) {}
}
function chipText(inf, extra) {
  const parts = [];
  if (extra) parts.push(extra);
  if (inf) {
    if (inf.locked) parts.push('bloqueado');
    else if (inf.axis != null && (inf.type === 'axis' || inf.type === 'int' || inf.type === 'end')) parts.push('eixo ' + AX[inf.axis].name);
    if (TYPE_PT[inf.type] && inf.type !== 'face') parts.push(TYPE_PT[inf.type]);
    if (inf.align) parts.push('alinhado');
  }
  return parts.filter(Boolean).join(' · ');
}
// a etiqueta só é medida quando muda o n.º de letras ou aparece (ler offsetWidth depois de mudar o texto força um layout)
let chipW = 0, chipH = 0, chipLen = -1, stRect = null;
function chip(x, y, txt) {
  const el = $('chip');
  if (!txt) { if (el.style.display !== 'none') el.style.display = 'none'; chipLen = -1; return; }
  if (el.textContent !== txt) el.textContent = txt;
  if (el.style.display !== 'block') { el.style.display = 'block'; chipLen = -1; }
  if (txt.length !== chipLen) { chipW = el.offsetWidth; chipH = el.offsetHeight; chipLen = txt.length; }
  const r = stRect || (stRect = stage.getBoundingClientRect());
  let lx = x - r.left + 22, ly = y - r.top + 22;
  if (lx + chipW > r.width - 6) lx = x - r.left - chipW - 22;
  if (ly + chipH > r.height - 60) ly = y - r.top - chipH - 22;
  el.style.left = lx + 'px'; el.style.top = ly + 'px';
}
function setLoupe(x, y) {
  const el = $('loupe');
  if (x != null && window.SkretchSettings && window.SkretchSettings.loupe === false) x = null;
  if (x == null) { loupe = null; el.style.display = 'none'; req(); return; }
  const r = stage.getBoundingClientRect(), L = 130;
  const cx = x - r.left, cy = y - r.top;
  let bx = cx - 110 - L / 2, by = cy - 110 - L / 2;
  if (bx < 4) bx = cx + 40; if (by < 4) by = cy + 40;
  bx = Math.min(bx, W - L - 4); by = Math.min(by, H - L - 4);
  loupe = {x: cx, y: cy, bx, by};
  el.style.left = bx + 'px'; el.style.top = by + 'px'; el.style.display = 'block'; req();
}
function setHL(fis) { hl.geometry.dispose(); hl.geometry = faceGeom(fis); hl.visible = fis.length > 0; req(); }

/* ================= seleção ================= */
const sel = {f: new Set(), e: new Set()};
function clearSel() { sel.f.clear(); sel.e.clear(); drawSel(); }
function drawSel() {
  selMesh.geometry.dispose(); selMesh.geometry = faceGeom([...sel.f]);
  const seg = []; sel.e.forEach(ei => { const e = model.e[ei]; if (e) seg.push(...model.v[e[0]], ...model.v[e[1]]); });
  selLines.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); selLines.geometry = g;
  req();
}
function pickEdge(x, y, R = 10) {
  let best = null;
  model.e.forEach(([a, b], ei) => {
    if (visN && visN.e[ei] !== 1) return;
    if (seamE && seamE.has(a < b ? a * 1048576 + b : b * 1048576 + a)) return;
    const P = scr(model.v[a]), Q = scr(model.v[b]); if (!P.ok || !Q.ok) return;
    const dx = Q.x - P.x, dy = Q.y - P.y, l2 = dx * dx + dy * dy; if (l2 < 1) return;
    const t = Math.max(0, Math.min(1, ((x - P.x) * dx + (y - P.y) * dy) / l2));
    const d = Math.hypot(P.x + t * dx - x, P.y + t * dy - y);
    if (d < R && (!best || d < best.d)) best = {ei, d};
  });
  if (best) { const [a, b] = model.e[best.ei]; const mid = mul(add(model.v[a], model.v[b]), 0.5); if (!visible(mid) && !visible(model.v[a]) && !visible(model.v[b])) return null; }
  return best;
}
function selVerts() {
  const s = new Set();
  sel.f.forEach(fi => { const f = model.f[fi]; if (f) K.loopsOf(f).forEach(L => L.forEach(i => s.add(i))); });
  sel.e.forEach(ei => { const e = model.e[ei]; if (e) { s.add(e[0]); s.add(e[1]); } });
  return [...s];
}

/* ================= ferramentas ================= */
let tool = 'line', paintColor = COLORS[2];
let st = null;
const HINTS = {
  select: 'Toca numa face ou aresta para a selecionar',
  line: 'Toca onde começa a linha',
  rect: 'Toca no primeiro canto, no chão ou numa face',
  push: 'Toca numa face e arrasta para lhe dar volume',
  move: 'Toca no que queres mover (ou seleciona primeiro)',
  offset: 'Toca numa face para desenhar um contorno paralelo por dentro',
  tape: 'Toca numa aresta e afasta para criar uma guia, ou mede entre dois pontos',
  paint: 'Escolhe uma cor e toca nas faces',
  erase: 'Toca numa aresta, face ou guia para a apagar'
};
const LOCK_TOOLS = new Set(['line', 'move', 'tape']);
function hint(t) { $('hintTx').textContent = t; }
function setTool(t) {
  cancelTool(); tool = t; setLock(null);
  if (EXT.tools[t] && EXT.tools[t].activate) EXT.tools[t].activate();
  document.querySelectorAll('#tools button').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  $('palette').classList.toggle('show', t === 'paint');
  $('locks').classList.toggle('show', LOCK_TOOLS.has(t) || !!(EXT.tools[t] && EXT.tools[t].lock));
  hint(HINTS[t] || (EXT.tools[t] && EXT.tools[t].hint) || ''); vlabel(); setHL([]); clearFx(); req(); hotSnap(); emit('tool', {tool: t});
}
function cancelTool() {
  const ex = EXT.tools[tool]; if (ex && ex.cancel) try { ex.cancel(); } catch (e) {}
  pendingPreview = null;
  if (st && st.base) { model = st.baseObj || JSON.parse(st.base); rebuild(); }
  st = null; clearFx(); chip(0, 0, ''); setLoupe(null); $('doneBtn').style.display = 'none';
  if (HINTS[tool]) hint(HINTS[tool]); else if (EXT.tools[tool]) hint(EXT.tools[tool].hint || ''); vlabel(); req();
}
function vlabel(ph) {
  const k = st ? st.kind : lastOp ? lastOp.type : null;
  const lb = {line: 'Comprimento', rect: 'Largura;Fundo', push: 'Distância', move: 'Distância', offset: 'Distância', tape: 'Distância'}[k] || (EXT.tools[k] && EXT.tools[k].label) || 'Medida';
  $('vcbLb').textContent = lb; $('padLb').textContent = lb + ' — em metros, ou escreve cm / mm';
  $('vcbIn').placeholder = ph || '—';
}
// v0.5: com a ferramenta Parede em 3D as paredes ficam translúcidas (vê-se e aponta-se ao chão que está atrás delas)
function setXray(on) { [frontMat, backMat].forEach(m => { if (m.transparent !== on) { m.transparent = on; m.depthWrite = !on; m.needsUpdate = true; } m.opacity = on ? 0.38 : 1; }); req(); }
function setLock(l) {
  lock = l;
  if (st && l && $('pad').classList.contains('show')) setTimeout(() => { if (st && st.aim) replay(st.aim.x, st.aim.y); padAim(); }, 0);
  document.querySelectorAll('#locks button').forEach(b => b.classList.toggle('on', !!l && (b.dataset.lock === String(l.axis) || (b.dataset.lock === 'cur' && l.axis == null))));
}
function camHint(p) { return norm(sub(A3(camera.position), p)); }

/* ---------- linha ----------
   Tocar ponto a ponto e arrastar funcionam os dois e podem misturar-se (v0.5):
   • carregar na ponta anterior continua (antes acabava a linha); tocar 2× na ponta acaba;
   • depois de um arrasto, carregar noutro sítio começa outra linha; depois de toques, a linha segue até acabar ou fechar. */
const DBL_MS = 450, DRAG_PX = 14;
function lineHover(x, y, inf) {
  clearFx();
  if (!st) { showInf(inf); chip(x, y, chipText(inf)); return; }
  showInf(inf, st.last);
  if (inf) {
    fxLine(st.last, inf.p, 0x1a6fe0, false);
    const L = dist(st.last, inf.p); vlabel(fmt(L));
    chip(x, y, fmt(L) + ' m' + (chipText(inf) ? ' · ' + chipText(inf) : ''));
    st.cur = inf;
  }
  req();
}
function lineDown(inf) {
  if (!inf) return;
  if (!st) {
    st = {kind: 'line', start: inf.p, last: inf.p, n0: model.f.length, segs: 0, press: 'start', tapT: 0};
    $('doneBtn').style.display = 'flex'; hint('Toca ou arrasta até ao ponto seguinte'); vlabel();
    return;
  }
  st.press = dist(inf.p, st.last) < 1e-6 ? 'end' : 'far'; st.cur = inf;
  if (st.press === 'far') lineHover(st.x0 || 0, st.y0 || 0, inf);
}
function lineUp() {
  const s = st, drag = (s.maxd || 0) > DRAG_PX, far = s.cur && dist(s.cur.p, s.last) > 1e-6, how = s.press; s.press = null;
  if (how === 'far') { if (far) { lineTo(s.cur.p, s.cur); if (st) st.tapT = evT; } return; }
  if (drag) { if (!far) { if (how === 'start') finishLine(); return; } lineTo(s.cur.p, s.cur); if (st) finishLine(null, true); return; }
  if (how === 'end' && s.tapT && evT - s.tapT < DBL_MS) { finishLine(); return; }
  s.tapT = evT; if (how === 'end') hint('A linha continua daqui. Toca 2× para acabar');
}
function lineTo(p, inf) {
  if (dist(p, st.last) < 1e-6) { finishLine(); return; }
  const base = snapJ(), nf = model.f.length;
  K.addLines(model, [st.last, p], false, {hint: camHint(p), color: COLORS[0]});
  lastOp = {type: 'line', base, a: st.last, u: norm(sub(p, st.last))};
  commit(base); rebuild();
  st.segs++;
  const made = model.f.length > nf, closed = dist(p, st.start) < 1e-6 || made;
  if (closed) { if (made) faceFlash(nf); finishLine(made ? 'Face fechada' + (faceArea(model.f.length - 1) > 0.005 ? ': ' + fmtA(faceArea(model.f.length - 1)) + ' m²' : '') : null, !made); return; }
  st.last = p; st.cur = null; setLock(null); soft = null;
  hint('Continua, ou toca 2× para acabar'); vlabel(fmt(dist(lastOp.a, p)));
}
function finishLine(msg, check) {
  const segs = st ? st.segs : 0, last = lastOp && lastOp.type === 'line' ? lastOp : null;
  st = null; clearFx(); chip(0, 0, ''); $('doneBtn').style.display = 'none'; hint(msg ? msg + '. ' + HINTS.line : HINTS.line); setLock(null); req();
  if (msg) toast(msg); else if (last && (check || segs)) lineHealth(last);
}
const fmtA = a => a.toFixed(1).replace('.', ',');
function faceArea(fi) { const f = model.f[fi]; if (!f) return 0; let a = 0; triangulate(f).tris.forEach(t => { const [p, q, r] = t.map(i => model.v[i]); a += len(cross(sub(q, p), sub(r, p))) / 2; }); return a; }
function faceFlash(from) { const L = []; for (let i = from; i < model.f.length; i++) L.push(i); setHL(L); setTimeout(() => { if (!st) setHL([]); }, 900); }
/* a linha acabou sem fazer uma face: dizer porquê (faltam x cm, ou os pontos não estão no mesmo plano) e oferecer «Fechar» */
function freePath(vi) {
  const onF = new Set(); model.f.forEach(f => K.loopsOf(f).forEach(L => L.forEach((a, i) => onF.add(K.ek(a, L[(i + 1) % L.length])))));
  const adj = new Map(); model.e.forEach(([a, b]) => { if (onF.has(K.ek(a, b))) return; (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); });
  if (!adj.has(vi)) return null;
  const walk = (from, prev) => { const out = []; let c = from, p = prev; for (let k = 0; k < 400; k++) { out.push(c); const n = adj.get(c); if (n.length !== 2) return {out}; const q = n[0] === p ? n[1] : n[0]; if (q === vi) return {out, loop: true}; p = c; c = q; } return {out}; };
  const nb = adj.get(vi); if (nb.length > 2) return null;
  const A = walk(nb[0], vi); if (A.loop) return {P: [vi, ...A.out], loop: true};
  const B = nb[1] != null ? walk(nb[1], vi) : {out: []};
  return {P: [...A.out.reverse(), vi, ...B.out], loop: false};
}
function lineHealth(L) {
  let vi = -1; model.v.forEach((p, i) => { if (vi < 0 && dist(p, L.a) < 1e-5) vi = i; }); if (vi < 0) return;
  const r = freePath(vi); if (!r || r.P.length < 3) return;
  const P = r.P.map(i => model.v[i]), snack = (t, fn) => { const Sh = window.SkretchShell; if (Sh) Sh.snack(t, {label: 'Fechar', fn}, 7000); else toast(t); };
  if (r.loop) {
    // fechada mas torta: a face só existe se todos os pontos estiverem no mesmo plano
    let n = [0, 0, 0]; P.forEach((p, i) => { n = add(n, cross(sub(p, P[0]), sub(P[(i + 1) % P.length], P[0]))); }); if (len(n) < 1e-9) return; n = norm(n);
    const c = mul(P.reduce(add, [0, 0, 0]), 1 / P.length), off = P.map(p => dot(sub(p, c), n)), w = Math.max(...off) - Math.min(...off);
    if (w < 1e-5) return;
    snack('Sem face: um ponto está ' + fmtCm(w) + ' fora do plano dos outros.', () => { const base = snapJ(); r.P.forEach((i, k) => K.moveVerts(model, [i], mul(n, -off[k]))); closeEdges(base, P.map((p, k) => sub(p, mul(n, off[k]))), true); });
    return;
  }
  const a = P[0], b = P[P.length - 1], gap = dist(a, b), per = P.reduce((s, p, i) => s + (i ? dist(p, P[i - 1]) : 0), 0);
  if (gap > Math.max(0.35, 28 / pxPerM(a)) || gap > per * 0.25) return;
  snack('Faltam ' + fmtCm(gap) + ' para fechar a face.', () => {
    const base = snapJ(), a2 = P[1], b2 = P[P.length - 2], u = norm(sub(a, a2)), v = norm(sub(b, b2)), w = sub(a2, b2), bb = dot(u, v), den = 1 - bb * bb;
    // as duas pontas esticam ou encolhem até se cruzarem (as linhas ficam direitas); se não der, uma linha pequena tapa a falha
    let X = null; if (den > 0.05) { const s = (bb * dot(v, w) - dot(u, w)) / den, t = (dot(v, w) - bb * dot(u, w)) / den, p = add(a2, mul(u, s)), q = add(b2, mul(v, t)); if (dist(p, q) < 1e-3 && dist(p, a) < 2 * gap + 0.05 && dist(p, b) < 2 * gap + 0.05) X = p; }
    if (X) { K.moveVerts(model, [r.P[0]], sub(X, a)); let j = -1; model.v.forEach((p, i) => { if (dist(p, b) < 1e-6) j = i; }); if (j >= 0) K.moveVerts(model, [j], sub(X, b)); const Q = P.slice(0, -1); Q[0] = X; closeEdges(base, Q, true); }
    else closeEdges(base, P, true);
  });
}
const fmtCm = w => w >= 1 ? fmt(w) + ' m' : (Math.max(0.1, Math.round(w * 1000) / 10)).toLocaleString('pt-PT', {maximumFractionDigits: w < 0.1 ? 1 : 0}) + ' cm';
function closeEdges(base, P) {
  const nf = JSON.parse(base).f.length;
  try { K.addLines(model, P, true, {hint: camHint(P[0]), color: COLORS[0]}); } catch (e) { console.warn(e); }
  if (model.f.length <= nf) { model = JSON.parse(base); rebuild(); toast('Não consegui fechar esta face: apaga a última linha e volta a desenhá-la'); return; }
  lastOp = null; commit(base); rebuild(); faceFlash(nf); toast('Face fechada: ' + fmtA(faceArea(model.f.length - 1)) + ' m²');
}

/* ---------- retângulo ---------- */
function rectPlaneFor(inf) {
  const p = inf.p;
  const fh = inf.fi != null ? {fi: inf.fi, n: inf.n} : inf.underFace;
  if (fh) { const f = model.f[fh.fi]; if (f) { const pl = K.planeOf(model, f); if (Math.abs(dot(pl.n, p) - pl.d) < 1e-4) return {n: pl.n, fi: fh.fi}; } }
  return {n: [0, 1, 0], fi: null};
}
/* v0.5: a começar no canto ou na aresta de uma parede/caixa há dois planos possíveis: a face em pé e o chão (ou o topo) que passa
   por esse ponto. Decide o arrasto: por cima da face desenha-se nela; para fora, no chão ou no topo. */
function rectAlt(inf, pl) {
  const p = inf.p; if (Math.abs(pl.n[1]) > 0.2 || !['end', 'mid', 'edge', 'int'].includes(inf.type)) return null;
  const i = model.f.findIndex(f => { const q = K.planeOf(model, f); return q.n[1] > 0.99 && Math.abs(q.d - p[1]) < 1e-5 && K.loopsOf(f).some(L => L.some((a, k) => K.segParam(p, model.v[a], model.v[L[(k + 1) % L.length]]).d < 1e-5)); });
  return i >= 0 ? {n: [0, 1, 0], fi: i} : Math.abs(p[1]) < 1e-6 ? {n: [0, 1, 0], fi: null} : null;
}
function rectPick(x, y) {
  if (!st.alt) return; const h = hitFace(x, y), f = model.f[st.face.fi], q = f && K.planeOf(model, f), on = h && q && Math.abs(dot(h.n, q.n)) > 0.999 && Math.abs(dot(h.p, q.n) - q.d) < 1e-3, pl = on ? st.face : st.alt;
  if (pl.n === st.n) return; const {u, v} = K.basis(pl.n); st.n = pl.n; st.u = u; st.v = v; st.fi = pl.fi;
}
function rectDown(x, y, inf) {
  if (!st) {
    if (!inf) return;
    const pl = rectPlaneFor(inf);
    let {u, v} = K.basis(pl.n);
    st = {kind: 'rect', c1: inf.p, n: pl.n, u, v, du: 0, dv: 0, x0: x, y0: y, fi: pl.fi, face: pl, alt: pl.fi != null ? rectAlt(inf, pl) : null};
    hint('Arrasta ou toca no canto oposto. Ou escreve, ex. 4;3'); vlabel('ex. 4;3');
    return;
  }
  rectCommit(st.du, st.dv);
}
function rectHover(x, y, infNoAnchor) {
  clearFx();
  if (!st) { showInf(infNoAnchor); chip(x, y, chipText(infNoAnchor)); req(); return; }
  rectPick(x, y);
  const r = setRay(x, y);
  let p = rayPlane(r, st.c1, st.n);
  const inf = infer(x, y, {anchor: st.c1, noFace: true});
  let snapped = false;
  if (inf && (inf.type === 'end' || inf.type === 'mid' || inf.type === 'int' || inf.type === 'gpt' || inf.type === 'edge' || inf.type === 'guide')) { p = sub(inf.p, mul(st.n, dot(sub(inf.p, st.c1), st.n))); snapped = true; showInf(inf); }
  if (!p) return;
  const d = sub(p, st.c1), step = stepAt(st.c1);
  st.du = dot(d, st.u); st.dv = dot(d, st.v);
  if (!snapped) { st.du = roundTo(st.du, step); st.dv = roundTo(st.dv, step); }
  // quadrado
  let sq = '';
  if (!snapped && Math.abs(Math.abs(st.du) - Math.abs(st.dv)) * pxPerM(st.c1) < 8 && Math.abs(st.du) > 0) { st.dv = Math.sign(st.dv || 1) * Math.abs(st.du); sq = 'quadrado'; }
  const c = st.c1, pts = [c, add(c, mul(st.u, st.du)), add(add(c, mul(st.u, st.du)), mul(st.v, st.dv)), add(c, mul(st.v, st.dv))];
  fxLine(pts, null, 0x1a6fe0, false, true);
  if (sq) fxLine(pts[0], pts[2], 0x1a6fe0, true);
  const t = fmt(Math.abs(st.du)) + ' × ' + fmt(Math.abs(st.dv));
  vlabel(t); chip(x, y, t + (sq ? ' · ' + sq : '') + (snapped && inf ? ' · ' + TYPE_PT[inf.type] : ''));
  req();
}
function rectInward(s, du, dv) {
  // sem direção desenhada: escolhe a que fica dentro da face
  if (s.fi == null || !model.f[s.fi]) return [du, dv];
  const f = model.f[s.fi], {u, v} = K.basis(K.faceNormal(model, f)), to2 = p => [dot(p, u), dot(p, v)];
  const O = f.o.map(i => to2(model.v[i])), Hh = (f.h || []).map(L => L.map(i => to2(model.v[i])));
  for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const c = s.c1, pts = [add(c, mul(s.u, a * du * 0.999)), add(add(c, mul(s.u, a * du * 0.999)), mul(s.v, b * dv * 0.999)), add(c, mul(s.v, b * dv * 0.999)), add(add(c, mul(s.u, a * du * 0.5)), mul(s.v, b * dv * 0.5))];
    if (pts.every(p => K.inRegion(to2(p), O, Hh))) return [a * du, b * dv];
  }
  return [du, dv];
}
function rectCommit(du, dv, typed) {
  const s = st; st = null; clearFx(); chip(0, 0, '');
  if (typed && Math.abs(s.du || 0) < 1e-9 && Math.abs(s.dv || 0) < 1e-9) [du, dv] = rectInward(s, du, dv);
  if (Math.abs(du) < 1e-4 || Math.abs(dv) < 1e-4) { hint(HINTS.rect); vlabel(); req(); return; }
  const base = snapJ(), c = s.c1;
  const pts = [c, add(c, mul(s.u, du)), add(add(c, mul(s.u, du)), mul(s.v, dv)), add(c, mul(s.v, dv))];
  let hn = s.n; if (dot(hn, camHint(c)) < 0) hn = mul(hn, -1);
  K.addLines(model, pts, true, {hint: hn, color: COLORS[0]});
  lastOp = {type: 'rect', base, c1: c, n: s.n, u: s.u, v: s.v, su: Math.sign(du) || 1, sv: Math.sign(dv) || 1};
  commit(base); rebuild();
  hint('Feito. Usa o Push/Pull para lhe dar altura'); vlabel(fmt(Math.abs(du)) + ';' + fmt(Math.abs(dv)));
}

/* ---------- push/pull ---------- */
function lineParamFromRay(r, p0, n) { return closestOnLine(r, p0, n); }
function pushDown(x, y, inf) {
  if (st) { pushCommit(st.d); return; }
  const h = hitFace(x, y); if (!h) { hint('Toca numa face (uma superfície) para a puxar'); return; }
  const thr = K.throughTargets(model, h.fi);
  st = {kind: 'push', base: snapJ(), baseObj: cloneGeom(model), baseV: model.v.map(p => p.slice()), fi: h.fi, p0: h.p, n: h.n, s0: lineParamFromRay(setRay(x, y), h.p, h.n), y0: y, x0: x, d: 0, thr};
  setHL([]); hint('Arrasta, toca para terminar, ou escreve a distância'); vlabel('ex. 2,7');
}
// a pré-visualização parte de uma cópia de trabalho da geometria (sem JSON.parse do modelo todo) e reconstrói
// só a geometria solta: os objetos não mudam durante o push/pull
function pushApply(d) {
  if (!st.baseObj) st.baseObj = JSON.parse(st.base);
  model = cloneGeom(st.baseObj); st.d = d; st.ad = d;
  const r = K.pushPull(model, st.fi, d); st.res = r; rebuild({geom: true});
}
function pushHover(x, y) {
  if (!st) { const h = hitFace(x, y); setHL(h ? [h.fi] : []); chip(x, y, ''); return; }
  clearFx();
  let s = lineParamFromRay(setRay(x, y), st.p0, st.n), d;
  if (s == null || st.s0 == null) d = (st.y0 - y) / pxPerM(st.p0); else d = s - st.s0;
  let tag = '';
  const ppm = pxPerM(st.p0);
  // encaixar na altura de pontos existentes
  let best = null;
  (st.baseV || JSON.parse(st.base).v).forEach(p => { const sp = scr(p); if (!sp.ok) return; const dd = Math.hypot(sp.x - x, sp.y - y); if (dd < 18 && (!best || dd < best.dd)) best = {p, dd}; });
  st.raw = d;
  if (best) { const bd = dot(sub(best.p, st.p0), st.n); if (Math.abs(d) * ppm > 12 && bd * d < 0) best = null; }
  if (best) { d = dot(sub(best.p, st.p0), st.n); tag = 'até ao ponto'; setSnapPt(best.p, 0x2f9e44); buzz({type: 'end', p: best.p}); }
  else {
    const t = (st.thr || []).find(t => Math.abs(t.d - d) * ppm < 14);
    if (t) { d = t.d; tag = 'atravessa a parede'; }
    else d = roundTo(d, stepAt(st.p0));
  }
  if (Math.abs(d - st.d) > 1e-9) { st.d = d; const s0 = st; preview(() => { if (st === s0) pushApply(s0.d); }); }
  vlabel(fmt(d)); chip(x, y, fmt(d) + ' m' + (tag ? ' · ' + tag : ''));
  req();
}
function pushCommit(d) {
  pendingPreview = null;
  const s = st; if (s.ad == null || Math.abs(d - s.ad) > 1e-9 || !s.res) pushApply(d);
  st = null; chip(0, 0, ''); clearFx();
  if (Math.abs(d) < 1e-6) { model = s.baseObj || JSON.parse(s.base); rebuild(); hint(HINTS.push); vlabel(); return; }
  lastOp = {type: 'push', base: s.base, fi: s.fi, sign: Math.sign(d) || 1};
  commit(s.base); rebuild();
  hint(s.res && s.res.through ? 'Abertura feita. Escreve outro valor para corrigir' : 'Feito. Escreve outro valor para corrigir, ou continua'); vlabel(fmt(d));
}

/* ---------- mover ---------- */
function moveDown(x, y, inf) {
  if (st && st.phase === 'dest') { moveCommit(st.delta); return; }
  if (!inf) return;
  if (!sel.f.size && !sel.e.size) {
    const pe = pickEdge(x, y, 12), h = hitFace(x, y);
    if (pe && (!h || pe.d < 8)) sel.e.add(pe.ei); else if (h) sel.f.add(h.fi); else { hint('Toca numa parede, linha, face ou objeto para o mover'); return; }
    drawSel();
  }
  st = {kind: 'move', phase: 'dest', base: snapJ(), baseObj: cloneGeom(model), from: inf.p, verts: selVerts(), delta: [0, 0, 0], x0: x, y0: y};
  hint('Leva até ao destino e toca. Ou escreve a distância'); vlabel();
}
function moveHover(x, y, inf) {
  clearFx();
  if (!st) { showInf(inf); chip(x, y, chipText(inf)); if (!sel.f.size && !sel.e.size) { const h = hitFace(x, y); setHL(h ? [h.fi] : []); } req(); return; }
  if (!inf) return;
  showInf(inf, st.from);
  st.delta = sub(inf.p, st.from); st.cur = inf;
  const s0 = st; preview(() => { if (st !== s0) return; model = cloneGeom(s0.baseObj); K.moveVerts(model, s0.verts, s0.delta); rebuild({geom: true}); });
  fxLine(st.from, inf.p, 0x1a6fe0, true);
  vlabel(fmt(len(st.delta))); chip(x, y, fmt(len(st.delta)) + ' m' + (chipText(inf) ? ' · ' + chipText(inf) : ''));
  req();
}
function moveCommit(delta) {
  pendingPreview = null;
  const s = st; st = null; clearFx(); chip(0, 0, '');
  model = s.baseObj ? cloneGeom(s.baseObj) : JSON.parse(s.base);
  if (len(delta) < 1e-6) { rebuild(); hint(HINTS.move); return; }
  K.moveVerts(model, s.verts, delta);
  lastOp = {type: 'move', base: s.base, verts: s.verts, u: norm(delta)};
  clearSel(); commit(s.base); rebuild(); hint('Movido. Escreve outro valor para corrigir'); vlabel(fmt(len(delta)));
}

/* ---------- offset ---------- */
function insetLoop(fi, d, m = model) {
  const f = m.f[fi], n = K.faceNormal(m, f), {u, v} = K.basis(n), pl = K.planeOf(m, f);
  const P = f.o.map(i => [dot(m.v[i], u), dot(m.v[i], v)]);
  const N = P.length, out = [];
  for (let i = 0; i < N; i++) {
    const a0 = P[(i - 1 + N) % N], a1 = P[i], b1 = P[(i + 1) % N];
    const d1 = norm([a1[0] - a0[0], a1[1] - a0[1], 0]), d2 = norm([b1[0] - a1[0], b1[1] - a1[1], 0]);
    const n1 = [-d1[1], d1[0]], n2 = [-d2[1], d2[0]];
    const p1 = [a0[0] + n1[0] * d, a0[1] + n1[1] * d], p2 = [a1[0] + n2[0] * d, a1[1] + n2[1] * d];
    const den = d1[0] * d2[1] - d1[1] * d2[0];
    let q;
    if (Math.abs(den) < 1e-9) q = [a1[0] + n1[0] * d, a1[1] + n1[1] * d];
    else { const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den; q = [p1[0] + d1[0] * t, p1[1] + d1[1] * t]; }
    out.push(add(add(mul(u, q[0]), mul(v, q[1])), mul(pl.n, pl.d)));
  }
  return out;
}
function distToBoundary(fi, p) {
  const f = model.f[fi], n = K.faceNormal(model, f), {u, v} = K.basis(n);
  const q = [dot(p, u), dot(p, v)], P = f.o.map(i => [dot(model.v[i], u), dot(model.v[i], v)]);
  let best = Infinity;
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)); best = Math.min(best, Math.hypot(a[0] + t * dx - q[0], a[1] + t * dy - q[1])); }
  const inside = K.inRegion(q, P, []);
  return inside ? best : -best;
}
function offsetDown(x, y) {
  if (st) { offsetCommit(st.d); return; }
  const h = hitFace(x, y); if (!h) { hint('Toca numa face (uma superfície) para fazer o contorno'); return; }
  st = {kind: 'offset', fi: h.fi, d: 0, p0: h.p};
  setHL([]); hint('Afasta da borda e toca. Ou escreve a distância, ex. 0,2'); vlabel('ex. 0,2');
}
function offsetHover(x, y) {
  if (!st) { const h = hitFace(x, y); setHL(h ? [h.fi] : []); return; }
  clearFx();
  const f = model.f[st.fi], pl = K.planeOf(model, f), p = rayPlane(setRay(x, y), model.v[f.o[0]], pl.n);
  if (!p) return;
  let d = roundTo(distToBoundary(st.fi, p), stepAt(p));
  st.d = d;
  if (Math.abs(d) > 1e-6) fxLine(insetLoop(st.fi, d), null, 0x1a6fe0, false, true);
  vlabel(fmt(d)); chip(x, y, fmt(d) + ' m para dentro'); req();
}
function offsetCommit(d) {
  const s = st; st = null; clearFx(); chip(0, 0, '');
  if (Math.abs(d) < 1e-6) { hint(HINTS.offset); return; }
  const base = snapJ(), pts = insetLoop(s.fi, d);
  const n = K.faceNormal(model, model.f[s.fi]);
  K.addLines(model, pts, true, {hint: n, color: model.f[s.fi].c});
  lastOp = {type: 'offset', base, fi: s.fi};
  commit(base); rebuild(); hint('Contorno feito. Usa o Push/Pull na faixa para fazer paredes'); vlabel(fmt(d));
}

/* ---------- fita métrica e guias ---------- */
function tapeDown(inf) {
  if (!inf) return;
  if (!st) { const onE = (inf.type === 'edge' || inf.type === 'mid') && inf.dir; st = {kind: 'tape', a: inf.p, aType: onE ? 'edge' : inf.type, aDir: onE ? inf.dir : null, planes: onE ? tapePlanes(inf) : []}; hint(onE ? 'Afasta para criar uma guia paralela, ou escreve a distância' : 'Toca no segundo ponto para medir'); vlabel(); return; }
  tapeCommit(inf.p);
}
function tapePlanes(inf) {
  const out = [];
  if (inf.ei == null || !model.e[inf.ei]) { if (inf.underFace) out.push(inf.underFace.n); return out; }
  const [a, b] = model.e[inf.ei], k = K.ek(a, b);
  model.f.forEach(f => { if (K.loopsOf(f).some(L => L.some((x, i) => K.ek(x, L[(i + 1) % L.length]) === k))) out.push(K.faceNormal(model, f)); });
  if (!out.length && inf.underFace) out.push(inf.underFace.n);
  return out;
}
function tapePerp(x, y, inf) {
  // ponto no plano da face junto à aresta que está mais virada para nós
  const vd = A3(camera.getWorldDirection(new THREE.Vector3()));
  const pls = (st.planes || []).slice().sort((a, b) => Math.abs(dot(b, vd)) - Math.abs(dot(a, vd)));
  let p = inf ? inf.p : null;
  if (pls.length) { const q = rayPlane(setRay(x, y), st.a, pls[0]); if (q) p = q; }
  if (!p) return null;
  const w = sub(p, st.a); let perp = sub(w, mul(st.aDir, dot(w, st.aDir)));
  const dd = roundTo(len(perp), stepAt(st.a));
  if (len(perp) > 1e-9) perp = mul(norm(perp), dd);
  st.lastPerp = len(perp) > 1e-9 ? norm(perp) : st.lastPerp;
  return perp;
}
function tapeHover(x, y, inf) {
  clearFx();
  if (!st) { showInf(inf); chip(x, y, chipText(inf)); req(); return; }
  if (!inf) return;
  st.cur = inf;
  let p = inf.p, txt;
  if (st.aType === 'edge' && st.aDir) {
    const perp = tapePerp(x, y, inf) || [0, 0, 0], dd = len(perp);
    txt = fmt(dd) + ' m (guia)'; fxLine(st.a, add(st.a, perp), 0x1a6fe0, true);
    fxLine(add(add(st.a, perp), mul(st.aDir, -50)), add(add(st.a, perp), mul(st.aDir, 50)), 0x6b6f76, true);
    vlabel(fmt(dd));
  } else { showInf(inf, st.a); txt = fmt(dist(st.a, p)) + ' m'; fxLine(st.a, p, 0x1a6fe0, true); vlabel(fmt(dist(st.a, p))); }
  chip(x, y, txt + (chipText(inf) ? ' · ' + chipText(inf) : '')); req();
}
function tapeCommit(p, typedLen) {
  const s = st; st = null; clearFx(); chip(0, 0, '');
  const base = snapJ();
  model.g = model.g || [];
  if (s.aType === 'edge' && s.aDir) {
    let w = sub(p, s.a), perp = s.lastPerp ? mul(s.lastPerp, dot(w, s.lastPerp)) : sub(w, mul(s.aDir, dot(w, s.aDir)));
    if (typedLen == null) perp = mul(norm(perp), roundTo(len(perp), stepAt(s.a)));
    if (typedLen != null) { const pu = s.lastPerp || (len(perp) > 1e-9 ? norm(perp) : [0, 1, 0]); perp = mul(pu, typedLen); }
    if (len(perp) < 1e-6) { hint(HINTS.tape); return; }
    model.g.push({p: add(s.a, perp), d: s.aDir});
    toast('Guia criada a ' + fmt(len(perp)) + ' m');
  } else {
    if (typedLen != null) { const u = len(sub(p, s.a)) > 1e-9 ? norm(sub(p, s.a)) : [1, 0, 0]; p = add(s.a, mul(u, typedLen)); model.g.push({p}); toast('Ponto guia a ' + fmt(typedLen) + ' m'); }
    else { toast('Distância: ' + fmt(dist(s.a, p)) + ' m'); hint(HINTS.tape); return; }
  }
  lastOp = null; commit(base); rebuild(); hint(HINTS.tape);
}

/* ---------- despacho ---------- */
let lastHover = null;
function inferAt(x, y, finger, anchor) {
  if (lastHover && now() - lastHover.t < 120 && Math.hypot(lastHover.x - x, lastHover.y - y) < 10 && lastHover.inf && lastHover.anchorKey === String(anchor)) return lastHover.inf;
  return infer(x, y, {anchor, finger});
}
function toolDown(x, y, finger) {
  resetAim(); if ($('pad').classList.contains('show')) closePad();
  for (const h of EXT.downHooks) { try { if (h(tool, x, y, finger)) { if (st) { st.x0 = x; st.y0 = y; st.moved = false; st.maxd = 0; } return; } } catch (e) { console.warn(e); } }
  const ex = EXT.tools[tool];
  if (ex) { ex.down(x, y, finger); if (st) { st.x0 = x; st.y0 = y; st.moved = false; st.maxd = 0; } return; }
  let inf = null;
  const needInf = ['line', 'rect', 'move', 'tape'].includes(tool);
  if (needInf) {
    inf = inferAt(x, y, finger, anchorOf());
  }
  if (tool === 'line') lineDown(inf);
  else if (tool === 'rect') rectDown(x, y, inf);
  else if (tool === 'push') pushDown(x, y, inf);
  else if (tool === 'move') moveDown(x, y, inf);
  else if (tool === 'offset') offsetDown(x, y);
  else if (tool === 'tape') tapeDown(inf);
  else if (tool === 'select') {
    const pe = pickEdge(x, y, finger ? 14 : 10), h = hitFace(x, y);
    if (pe && (!h || pe.d < 8)) { sel.e.has(pe.ei) ? sel.e.delete(pe.ei) : sel.e.add(pe.ei); }
    else if (h) { sel.f.has(h.fi) ? sel.f.delete(h.fi) : sel.f.add(h.fi); }
    else clearSel();
    drawSel();
    const n = sel.f.size + sel.e.size;
    hint(n ? n + (n > 1 ? ' itens selecionados' : ' item selecionado') + ' · Mover ou Apagar' : HINTS.select);
  } else if (tool === 'erase') {
    const base = snapJ();
    const pe = pickEdge(x, y, finger ? 14 : 10), h = hitFace(x, y);
    const gi = guideAt(x, y);
    if (pe && (!h || pe.d < 8)) K.eraseEdge(model, pe.ei);
    else if (gi != null && !h) model.g.splice(gi, 1);
    else if (h) K.eraseFace(model, h.fi);
    else { hint('Aqui não há nada para apagar. Toca numa parede, linha, face ou objeto'); return; }
    clearSel(); lastOp = null; commit(base); rebuild(); setHL([]);
  } else if (tool === 'paint') {
    const h = hitFace(x, y); if (!h) return;
    const base = snapJ(); (K.sw ? K.sw.faceRun(model, h.fi) : [h.fi]).forEach(fi => { model.f[fi].c = paintColor; delete model.f[fi].mat; }); lastOp = null; commit(base); rebuild();
  }
  if (st) { st.x0 = x; st.y0 = y; st.moved = false; st.maxd = 0; }
}
function guideAt(x, y) {
  const r = setRay(x, y); let best = null;
  (model.g || []).forEach((g, gi) => {
    const p = g.d ? (() => { const s = closestOnLine(r, g.p, g.d); return s == null ? null : add(g.p, mul(g.d, s)); })() : g.p;
    if (!p) return; const sp = scr(p); if (!sp.ok) return; const d = Math.hypot(sp.x - x, sp.y - y);
    if (d < 12 && (!best || d < best.d)) best = {gi, d};
  });
  return best ? best.gi : null;
}
function anchorOf() {
  if (!st) return null;
  if (EXT.tools[st.kind] && EXT.tools[st.kind].anchor) return EXT.tools[st.kind].anchor();
  if (st.kind === 'line') return st.last;
  if (st.kind === 'move') return st.from;
  if (st.kind === 'tape') return st.a;
  return null;
}
function toolMove(x, y, pressed, finger) {
  if (pressed && st && st.x0 != null) { const d = Math.hypot(x - st.x0, y - st.y0); st.maxd = Math.max(st.maxd || 0, d); if (d > 10) st.moved = true; }
  for (const h of EXT.moveHooks) { try { if (h(tool, x, y, pressed, finger)) return; } catch (e) { console.warn(e); } }
  const ex = EXT.tools[tool];
  if (ex) { const inf = ex.wantsInfer ? infer(x, y, {anchor: anchorOf(), finger}) : null; if (!pressed) lastHover = {x, y, t: now(), inf, anchorKey: String(anchorOf())}; if (ex.move) ex.move(x, y, pressed, finger, inf); return; }
  const needInf = ['line', 'rect', 'move', 'tape'].includes(tool);
  let inf = null;
  if (needInf && !(tool === 'rect' && st)) inf = infer(x, y, {anchor: anchorOf(), finger});
  if (!pressed) lastHover = {x, y, t: now(), inf, anchorKey: String(anchorOf())};
  if (tool === 'line') lineHover(x, y, inf);
  else if (tool === 'rect') rectHover(x, y, inf);
  else if (tool === 'push') pushHover(x, y);
  else if (tool === 'move') moveHover(x, y, inf);
  else if (tool === 'offset') offsetHover(x, y);
  else if (tool === 'tape') tapeHover(x, y, inf);
  else if (tool === 'erase' || tool === 'paint' || tool === 'select') {
    const pe = (tool !== 'paint') ? pickEdge(x, y, 10) : null, h = hitFace(x, y);
    clearFx();
    if (pe && (!h || pe.d < 8)) { const [a, b] = model.e[pe.ei]; fxLine(model.v[a], model.v[b], 0x1a6fe0, false); setHL([]); }
    else setHL(h ? [h.fi] : []);
    req();
  }
}
function toolUp(x, y) {
  resetAim();
  if (!st) return;
  // v0.5: a Linha e a Parede decidem ao largar (toque ou arrasto)
  if (EXT.tools[st.kind] && EXT.tools[st.kind].release) { EXT.tools[st.kind].release(x, y); return; }
  if (st.kind === 'line') { lineUp(); return; }
  if (!st.moved && !(st.kind === 'push' && Math.abs(st.d) > 1e-6 && Math.hypot(x - st.x0, y - st.y0) > 5)) return;
  if (EXT.tools[st.kind] && EXT.tools[st.kind].up) { EXT.tools[st.kind].up(x, y); return; }
  if (st.kind === 'rect') { if (Math.abs(st.du) > 1e-4 && Math.abs(st.dv) > 1e-4) rectCommit(st.du, st.dv); }
  else if (st.kind === 'push') { if (Math.abs(st.d) > 1e-6) pushCommit(st.d); else st.moved = false; }
  else if (st.kind === 'move') moveCommit(st.delta);
  else if (st.kind === 'offset') offsetCommit(st.d);
  else if (st.kind === 'tape' && st.cur) tapeCommit(st.cur.p);
}

/* ================= direção de uma medida escrita =================
   A caneta passa por cima do desenho a caminho da caixa de medidas: esse caminho não conta. A direção é a do último sítio onde a
   caneta parou de propósito; fica congelada (e à vista, no fantasma) enquanto a caixa está aberta. É o fantasma que manda: também com
   um eixo bloqueado; um «−» escrito vira ao contrário. */
let hov = [], frozen = false, aimed = false;
function resetAim() { hov = []; frozen = false; aimed = false; }
function logHover(x, y) { if (!st) { hov = []; return; } hov.push({x, y, t: now()}); if (hov.length > 600) hov.shift(); }
function aimAnchor() { return anchorOf() || (st && (st.from || st.c1 || st.p0)) || null; }
function deliberate(leaving) {
  if (!hov.length) return null;
  const T = now(), A = aimAnchor(), a = A && scr(A), n = hov.length, end = hov[n - 1], d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), near = p => a && a.ok && d(p, a) < 22;
  if (!leaving) return a && a.ok && d(end, a) < 11 ? null : end;                 // a caneta não saiu do desenho (o dedo é que tocou na caixa)
  const bt = $('bottom').getBoundingClientRect().top, row = $('vcbRow').getBoundingClientRect(), box = row.height ? Math.min(row.top, bt || row.top) : bt, towards = end.y > box - 70;
  for (let i = n - 1; i >= 0; i--) {                            // última paragem (≥ 130 ms sem sair de 12 px)
    let j = i; while (j > 0 && d(hov[j - 1], hov[i]) < 12) j--;
    const nx = hov[i + 1], dur = (d(nx || {x: thawX, y: thawY}, hov[i]) < 30 ? (nx ? nx.t : T) : hov[i].t) - hov[j].t;   // um salto grande entre dois pontos é um aparelho lento, não uma paragem
    if (dur >= 130 && !near(hov[i]) && !(towards && d(hov[i], end) < 60)) return hov[i];
    if (j < i) i = j + 1 > i ? i : j + 1;
  }
  // não parou, mas foi a um lado e virou para a caixa: conta o sítio onde virou
  if (!a || !a.ok) return null; const vx = end.x - a.x, vy = end.y - a.y, l = Math.hypot(vx, vy); if (l < 40) return near(end) || towards ? null : end;
  let b = null; for (const h of hov) { if (T - h.t < 120) break; const k = Math.abs((h.x - a.x) * vy - (h.y - a.y) * vx) / l; if (k > 40 && (!b || k > b.k)) b = {k, h}; }
  return b ? b.h : null;
}
function aimVec() { if (!st) return null; const ex = EXT.tools[st.kind]; if (ex && ex.aimVec) return ex.aimVec(); const A = aimAnchor(); if (st.kind === 'move' || st.kind === 'moveInst') return st.delta; if (st.kind === 'tape' && st.aType === 'edge') return st.lastPerp || null; const c = st.cur && (st.cur.p || st.cur); return c && A && Array.isArray(c) && typeof c[0] === 'number' ? sub(c, A) : null; }
function replay(x, y) { const w = lastHover; toolMove(x, y, false, false); if (pendingPreview) flushPreview(); lastHover = w; }
function freezeAim(leaving) {
  if (!st || toolPtr != null) return;
  const p = deliberate(leaving); frozen = true; aimed = !!p;
  if (p) { st.aim = p; replay(p.x, p.y); return; }
  st.aim = null; st.cur = null; if (st.lastPerp) st.lastPerp = null;
  if (st.x0 != null && ['rect', 'push', 'move', 'moveInst'].includes(st.kind)) replay(st.x0, st.y0);
  if (EXT.tools[st.kind] && EXT.tools[st.kind].noAim) EXT.tools[st.kind].noAim();
  clearFx(); chip(0, 0, '');
}
// sem paragem nenhuma: direção por omissão, à vista (eixo bloqueado, ou o eixo que no ecrã vai mais para a direita)
function defaultAim() {
  const A = aimAnchor(); if (!A || !st || !['line', 'tape', 'move', 'moveInst'].includes(st.kind) && !(EXT.tools[st.kind] && EXT.tools[st.kind].wantsAim && EXT.tools[st.kind].wantsAim())) return;
  let u = lock ? lock.u : null; const s0 = scr(A), ex = EXT.tools[st.kind];
  if (!u && ex && ex.defaultDir) u = ex.defaultDir();
  if (!u && st.kind === 'tape' && st.aType === 'edge' && st.aDir) { const n = (st.planes || [])[0] || [0, 1, 0]; u = norm(cross(n, st.aDir)); const q = scr(add(A, u)); if (q.x - s0.x + (s0.y - q.y) * 0.3 < 0) u = mul(u, -1); }
  if (!u) { let b = -Infinity; [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].forEach(d => { const q = scr(add(A, d)), k = (q.x - s0.x) / (Math.hypot(q.x - s0.x, q.y - s0.y) || 1); if (k > b + 1e-3) { b = k; u = d; } }); }
  for (const px of [90, 130, 60]) { const q = scr(add(A, mul(u, px / Math.max(8, pxPerM(A))))); if (!q.ok) continue; replay(q.x, q.y); const v = aimVec(); if (v && len(v) > 1e-6 && dot(norm(v), u) > 0.99) return; }
}
function padAim() {
  if (!st || toolPtr != null) return;
  if (!frozen) freezeAim(false);
  const v = aimVec(); if (!v || len(v) < 1e-6) defaultAim();
  const A = aimAnchor(), pt = $('pad').getBoundingClientRect().top || H; if (!A) return;   // o fantasma não fica atrás do teclado
  const s0 = scr(A), v2 = aimVec(), q = v2 ? scr(add(A, v2)) : s0, y = Math.max(s0.y, q.y); if (y < pt - 30) return;
  const nn = A3(camera.getWorldDirection(new THREE.Vector3())), p0 = rayPlane(setRay(s0.x, s0.y), A, nn), p1 = rayPlane(setRay(s0.x, s0.y - (y - pt + 70)), A, nn); if (p0 && p1) { const d = T3(sub(p0, p1)); camera.position.add(d); target.add(d); req(); }
}

/* ================= medidas (teclado) ================= */
function parseNums(s) {
  return s.replace(/\s*(mm|cm|m)\b/gi, '$1').replace(/,(?=\d)/g, '.').split(/[;x×*\s]+/i).filter(Boolean).map(t => {
    const m = t.match(/^(-?\d*\.?\d+)(mm|cm|m)?$/i); if (!m) return NaN;
    const k = (m[2] || 'm').toLowerCase(); return parseFloat(m[1]) * (k === 'mm' ? 0.001 : k === 'cm' ? 0.01 : 1);
  });
}
function applyValue(txt) {
  const nums = parseNums(txt.trim());
  if (!nums.length || nums.some(isNaN)) { toast('Escreve números, ex. 4;3 ou 2,7 ou 270cm'); return; }
  const a = nums[0], b = nums[1] ?? nums[0];
  if (st) padAim();
  setTimeout(resetAim, 0);
  if (st && EXT.tools[st.kind] && EXT.tools[st.kind].value) { EXT.tools[st.kind].value(nums); return; }
  if (!st && lastOp && EXT.tools[lastOp.type] && EXT.tools[lastOp.type].revalue) { undoStack.pop(); EXT.tools[lastOp.type].revalue(nums, lastOp); return; }
  if (st) {
    if (st.kind === 'rect') { rectCommit(a * (Math.sign(st.du) || 1), b * (Math.sign(st.dv) || 1), true); return; }
    if (st.kind === 'push') { pushCommit(a * (Math.sign(st.raw || st.d || 1))); return; }
    if (st.kind === 'line') {
      const u = st.cur && dist(st.cur.p, st.last) > 1e-9 ? norm(sub(st.cur.p, st.last)) : (lock ? lock.u : [1, 0, 0]);
      lineTo(add(st.last, mul(u, a)), null); return;
    }
    if (st.kind === 'move') { const u = len(st.delta) > 1e-9 ? norm(st.delta) : (lock ? lock.u : [1, 0, 0]); moveCommit(mul(u, a)); return; }
    if (st.kind === 'offset') { offsetCommit(a); return; }
    if (st.kind === 'tape') { const p = st.cur ? st.cur.p : add(st.a, [0, 1, 0]); tapeCommit(p, a); return; }
  }
  if (lastOp) {
    const L = lastOp;
    model = JSON.parse(L.base); undoStack.pop();
    if (L.type === 'rect') { st = {kind: 'rect', c1: L.c1, n: L.n, u: L.u, v: L.v}; rectCommit(a * L.su, b * L.sv); return; }
    if (L.type === 'push') { st = {kind: 'push', base: L.base, fi: L.fi, d: NaN}; pushCommit(a * (L.sign || 1)); return; }
    if (L.type === 'line') { st = {kind: 'line', start: L.a, last: L.a, segs: 0}; lineTo(add(L.a, mul(L.u, a)), null); finishLine(); return; }
    if (L.type === 'move') { st = {kind: 'move', base: L.base, verts: L.verts, from: [0, 0, 0], delta: [0, 0, 0]}; moveCommit(mul(L.u, a)); return; }
    if (L.type === 'offset') { st = {kind: 'offset', fi: L.fi}; offsetCommit(a); return; }
    rebuild();
  }
  toast('Começa a desenhar primeiro, depois escreve a medida');
}
$('value').addEventListener('submit', e => { e.preventDefault(); const t = $('vcbIn').value; $('vcbIn').value = ''; closePad(); if (t.trim()) applyValue(t); });
const PADK = ['7', '8', '9', ';', '⌫', '4', '5', '6', 'm', 'cm', '1', '2', '3', 'mm', '−', '0', ',', '✓'];
PADK.forEach(k => {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = k; b.dataset.key = k === '−' ? '-' : k === '⌫' ? 'Backspace' : k === '✓' ? 'Enter' : k; if (k === '✓') { b.className = 'ok'; b.setAttribute('aria-label', 'Aplicar'); }
  b.addEventListener('pointerdown', e => e.preventDefault());
  b.onclick = () => {
    const el = $('vcbIn');
    if (k === '⌫') el.value = el.value.slice(0, -1);
    else if (k === '✓') { $('value').requestSubmit(); return; }
    else if (k === '−') el.value = el.value.startsWith('-') ? el.value.slice(1) : '-' + el.value;
    else if (k === 'cm' || k === 'mm' || k === 'm') el.value = el.value.replace(/(cm|mm|m)$/, '') + k;
    else el.value += k;
    padShow(); el.focus({preventScroll: true});
  };
  $('padGrid').append(b);
});
function openPad() { const was = $('pad').classList.contains('show'); $('pad').classList.add('show'); padShow(); if (!was) padAim(); }
function padShow() { $('padDisp').textContent = $('vcbIn').value || ' '; }
function closePad() { $('pad').classList.remove('show'); $('vcbIn').blur(); }
$('vcbIn').addEventListener('click', () => setTimeout(openPad, 0));
$('vcbIn').addEventListener('input', padShow);
$('padClose').onclick = closePad;

/* ================= entrada automática (sem botão «Dedo») =================
   Mapa de gestos (como Shapr3D / SketchUp iPad / Procreate):
   • Com caneta (já vista neste aparelho, guardado em localStorage): a caneta usa a ferramenta;
     qualquer dedo navega — 1 dedo roda (na planta desloca), 2 dedos deslocam + aproximam, girar 2 dedos roda à volta do ponto.
     Rejeição da palma: toques ignorados com a caneta pousada/perto e até 300 ms depois, e toques muito largos.
     Definição «Desenhar com o dedo quando há caneta» repõe o modo só-dedos.
   • Só dedos: 1 dedo usa a ferramenta. Com Selecionar/Apagar/Pintar um toque age e arrastar roda a vista.
     2 dedos navegam sempre; se o 1.º dedo estava a meio de uma operação, ela é cancelada e o modelo fica
     exatamente como antes do toque (texto JSON igual, histórico igual).
   • Toque (sem arrastar ≥ 8 px) nunca roda a vista. Toque duplo no vazio (Selecionar ou dedo a navegar) ou toque duplo com
     2 dedos = ver tudo. Toque com 2 dedos desfaz, com 3 refaz.
   • Rato: esquerdo = ferramenta, meio/direito = rodar, Shift+meio/direito = deslocar, roda = aproximar. */
const ptrs = new Map();
const PEN_KEY = 'skretch.penSeen', PALM_MS = 300, TAP_TOOLS = new Set(['select', 'erase', 'paint', 'rotate', 'library']);
const tapSlop = () => Math.max(2, +gset('tapSlop', 8) || 8), dblFit = () => !!gset('dblTapFit', true);
let penSeen = false; try { penSeen = localStorage.getItem(PEN_KEY) === '1'; } catch (e) {}
let nav = null, toolPtr = null, penNear = 0, penDown = null, lastTap = null, multi = null, fingerSnap = null, twoTapTimer = null, twoTapArmed = false;
let tapUndone = false, twoTapPre = false; // só dedos: o 1.º dedo do 2.º toque já fez o desfazer pendente (se virar toque duplo com 2 dedos, refaz-se e vê tudo)
cv.addEventListener('contextmenu', e => e.preventDefault());
function touches() { return [...ptrs.values()].filter(p => p.nav); }
function fingersDraw() { return !penSeen || !!(window.SkretchSettings && window.SkretchSettings.fingerDrawsWithPen); }
function notePen() { penNear = now(); if (!penSeen) { penSeen = true; try { localStorage.setItem(PEN_KEY, '1'); } catch (e) {} } }
function navReset() {
  const a = touches();
  if (a.length === 1) nav = {mode: planMode ? 'pan' : 'orbit', x: a[0].x, y: a[0].y, started: false, P: null, x0: a[0].x, y0: a[0].y, t0: now(), v: [0, 0], lt: now()};
  else if (a.length >= 2) { const mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2; nav = {mode: 'pinch', d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), ang: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x), tw: 0, twisting: false, mx, my, P: zoomPivot(mx, my), started: true}; }
  else nav = null;
}
// fotografia antes de um dedo começar uma operação: permite cancelar e deixar tudo igual
function takeFingerSnap() { fingerSnap = {json: snapJ(), chain: st && (st.kind === 'wall' || st.kind === 'line' || st.kind === 'site') ? Object.assign({}, st, {pts: st.pts && st.pts.slice()}) : null, undo: undoStack.slice(), redo: redoStack.slice(), lastOp, selF: [...sel.f], selE: [...sel.e]}; }
function cancelFingerOp() {
  const s = fingerSnap; fingerSnap = null; setLoupe(null);
  cancelTool();
  if (!s) return;
  if (snapJ() !== s.json) { model = JSON.parse(s.json); rebuild(); save(); }
  undoStack = s.undo; redoStack = s.redo; lastOp = s.lastOp; updUndo();
  sel.f.clear(); s.selF.forEach(i => sel.f.add(i)); sel.e.clear(); s.selE.forEach(i => sel.e.add(i)); drawSel(); vlabel();
  // v0.5: a parede/linha que ia a meio (ponto a ponto) continua depois de navegar com dois dedos
  if (s.chain) { st = s.chain; st.cur = null; st.press = null; $('doneBtn').style.display = 'flex'; if (EXT.tools[st.kind] && EXT.tools[st.kind].resume) EXT.tools[st.kind].resume(); }
  req();
}
// o dedo da ferramenta passa a navegar (2.º dedo pousou, ou arrastou com uma ferramenta de toque)
function fingerToNav(p, id) {
  if (!p.pend) cancelFingerOp(); else fingerSnap = null;
  p.pend = false; p.nav = true; if (toolPtr === id) toolPtr = null;
}
function dropTouches() {
  for (const [id, p] of [...ptrs]) if (p.type === 'touch') { if (id === toolPtr) { if (!p.pend) cancelFingerOp(); toolPtr = null; fingerSnap = null; } ptrs.delete(id); }
  if (![...ptrs.values()].some(p => p.type === 'mouse')) nav = null; multi = null;
}
// toque com 2 dedos à espera de um 2.º toque (ver tudo): se outra coisa começar entretanto, desfaz já, antes dela
function flushTwoTap() {
  const pend = !!twoTapTimer || twoTapArmed;
  if (twoTapTimer) { clearTimeout(twoTapTimer); twoTapTimer = null; }
  twoTapArmed = false; tapUndone = false; twoTapPre = false;
  if (pend) undo();
}
function startMulti(n, t, moved) {
  if (!multi || now() - multi.t > 300) multi = {t, n, moved: !!moved, max: n}; else { multi.n = n; multi.max = Math.max(multi.max, n); multi.moved = multi.moved || !!moved; }
}
let evT = 0;   // hora do toque (a do evento, não a do processamento: num aparelho lento o toque duplo continua a contar)
cv.addEventListener('pointerdown', e => {
  evT = e.timeStamp || now();
  inertia = null; holdAnim(); cvRect = stRect = null;
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  const type = e.pointerType;
  if (type === 'pen') {
    notePen();
    // botão da caneta: bloquear direção
    if (e.button === 2) { toggleLockCurrent(); return; }
    flushTwoTap(); penDown = e.pointerId; dropTouches(); setLoupe(null);
  }
  if (type === 'touch' && EXT.block && EXT.block()) return; // uma pega na mão: os outros toques não contam
  if (type === 'touch') {
    const palm = gset('palmReject', true) && ((e.width > 35 || e.height > 35) || penDown != null || now() - penNear < PALM_MS);
    if (palm) return;
    if (twoTapTimer) { clearTimeout(twoTapTimer); twoTapTimer = null; twoTapArmed = true; }
  }
  const x = e.clientX, y = e.clientY, t = now();
  if (type === 'mouse' && e.button !== 0) {
    ptrs.set(e.pointerId, {x, y, nav: true, btn: e.button, type, t});
    const pan = e.shiftKey;
    nav = {mode: pan ? 'pan' : 'orbit', x, y, started: true, P: pivotAt(x, y, !pan), v: [0, 0], lt: t};
    return;
  }
  if (type === 'touch') {
    const fingers = [...ptrs.entries()].filter(([, p]) => p.type === 'touch');
    if (!fingersDraw() || fingers.length > 0 || (multi && now() - multi.t < 300 && multi.n > 0)) {
      // dedo de navegação; um dedo que estivesse a usar a ferramenta passa também a navegar
      let t0 = t, moved = false;
      if (tapUndone) { tapUndone = false; twoTapArmed = true; twoTapPre = true; }
      for (const [id, p] of fingers) if (!p.nav) { moved = moved || Math.hypot(p.x - p.x0, p.y - p.y0) >= tapSlop() || !!(st && st.moved); fingerToNav(p, id); t0 = Math.min(t0, p.t); }
      ptrs.set(e.pointerId, {x, y, x0: x, y0: y, nav: true, btn: e.button, type, t});
      startMulti(touches().length, t0, moved);
      navReset();
      return;
    }
    // só dedos: o 1.º dedo usa a ferramenta (um desfazer pendente do toque com 2 dedos acontece antes da operação)
    if (twoTapArmed) { flushTwoTap(); tapUndone = true; }
    const pend = TAP_TOOLS.has(tool) && !st;
    ptrs.set(e.pointerId, {x, y, x0: x, y0: y, nav: false, pend, btn: e.button, type, t});
    toolPtr = e.pointerId;
    if (pend) return; // espera: toque = agir, arrasto = rodar a vista
    takeFingerSnap();
    toolDown(x, y, true);
    if (st && ['line', 'rect', 'move', 'tape', 'offset'].includes(tool)) setLoupe(x, y);
    return;
  }
  // caneta ou botão esquerdo do rato
  if (type === 'mouse') flushTwoTap();
  ptrs.set(e.pointerId, {x, y, x0: x, y0: y, nav: false, btn: e.button, type, t});
  toolPtr = e.pointerId; fingerSnap = null;
  toolDown(x, y, false);
  if (st && type === 'pen' && ['line', 'rect', 'move', 'tape', 'offset'].includes(tool)) setLoupe(x, y);
});
// a caneta em cima das pegas e menus (fora do canvas) também conta para ignorar a palma
addEventListener('pointermove', e => { if (e.pointerType === 'pen') penNear = now(); }, true);
cv.addEventListener('pointermove', e => {
  cvRect = stRect = null;
  if (e.pointerType === 'pen') notePen();
  const p = ptrs.get(e.pointerId);
  if (!p) {
    if (e.pointerType === 'touch' || e.buttons !== 0) return;
    if (frozen) { if ($('pad').classList.contains('show') || Math.hypot(e.clientX - thawX, e.clientY - thawY) < 24 || now() - thawT < 60) return; frozen = false; hov = []; }
    logHover(e.clientX, e.clientY); toolMove(e.clientX, e.clientY, false, false); return;
  }
  if (p.pend) {
    if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < tapSlop()) return;
    // arrasto com ferramenta de toque: vira navegação a 1 dedo
    fingerToNav(p, e.pointerId); p.x = p.x0; p.y = p.y0;
    startMulti(1, p.t, true); navReset();
  }
  if (p.nav && nav) {
    heldAnim = null;
    const x = e.clientX, y = e.clientY;
    if (nav.mode === 'orbit' || nav.mode === 'pan') {
      if (!nav.started) {
        if (nav.x0 != null && Math.hypot(x - nav.x0, y - nav.y0) < tapSlop()) { p.x = x; p.y = y; return; }
        nav.started = true; nav.P = nav.mode === 'orbit' ? pivotAt(nav.x0, nav.y0, true) : pivotAt(nav.x0, nav.y0); nav.x = x; nav.y = y; if (multi) multi.moved = true;
      }
      const dx = x - nav.x, dy = y - nav.y, t = now(), dt = Math.max(8, t - nav.lt); // eventos que chegam em rajada (frame lento) não dão um «fling» enorme
      if (nav.mode === 'orbit') {
        orbit(dx, dy, nav.P); nav.v = [nav.v[0] * 0.7 + 0.3 * dx / dt, nav.v[1] * 0.7 + 0.3 * dy / dt];
        const sp = Math.hypot(nav.v[0], nav.v[1]); if (sp > 3) nav.v = [nav.v[0] * 3 / sp, nav.v[1] * 3 / sp];
      }
      else panK(nav.x, nav.y, x, y, nav.P);
      nav.x = x; nav.y = y; nav.lt = t;
    }
    p.x = x; p.y = y;
    if (nav.mode === 'pinch') {
      const a = touches();
      if (a.length >= 2) {
        const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
        const ang = Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x);
        let da = ang - nav.ang; da = Math.atan2(Math.sin(da), Math.cos(da));
        if (multi && (Math.abs(d - nav.d) > 2 || Math.hypot(mx - nav.mx, my - nav.my) > 2)) multi.moved = true;
        zoomAt(Math.pow(nav.d / Math.max(10, d), +gset('zoomSpeed', 1) || 1), nav.P);
        panK(nav.mx, nav.my, mx, my, nav.P);
        // girar os dois dedos roda a vista à volta do ponto entre eles (só depois de ~10°, para não rodar ao aproximar)
        nav.tw += da;
        if (!nav.twisting && Math.abs(nav.tw) > 0.17) { nav.twisting = true; da = nav.tw; if (multi) multi.moved = true; }
        if (nav.twisting && da) orbit(-da / rotK(), 0, nav.P); // segue os dedos, seja qual for a velocidade/inversão
        nav.d = d; nav.mx = mx; nav.my = my; nav.ang = ang;
      }
    }
    return;
  }
  p.x = e.clientX; p.y = e.clientY;
  if (e.pointerId === toolPtr) {
    toolMove(e.clientX, e.clientY, true, e.pointerType === 'touch');
    if (loupe) setLoupe(e.clientX, e.clientY);
  }
});
function emptyAt(x, y) { return !hitFace(x, y) && !pickEdge(x, y, 14); }
function endPtr(e) {
  evT = e.timeStamp || now();
  const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
  if (e.pointerId === penDown) { penDown = null; penNear = now(); }
  if (!p) return;
  if (p.pend) {
    // toque com ferramenta de toque (só dedos): agir no ponto tocado
    toolPtr = null; fingerSnap = null; tapUndone = false;
    const x = p.x0, y = p.y0, dbl = lastTap && now() - lastTap.t < 320 && Math.hypot(lastTap.x - x, lastTap.y - y) < 30;
    if (tool === 'select' && dbl && dblFit() && emptyAt(x, y)) { lastTap = null; fit(); return; }
    toolDown(x, y, true); toolUp(x, y);
    lastTap = {t: now(), x, y};
    return;
  }
  if (p.nav) {
    const wasNav = nav;
    if (e.pointerType === 'touch' && multi && touches().length === 0) {
      const dt = now() - multi.t, tap = !multi.moved && dt < 300, armed = twoTapArmed, armedUndone = twoTapPre; twoTapArmed = false; twoTapPre = false;
      if (tap && multi.max === 2) {
        multi = null; nav = null;
        if (armed) { if (armedUndone) redo(); fit(); return; } // toque duplo com dois dedos: ver tudo (anula o desfazer já feito)
        if (!dblFit()) { undo(); return; } // sem toque duplo, desfaz já (sem esperar)
        // toque com dois dedos: desfaz, mas espera um instante por um segundo toque (= ver tudo)
        twoTapTimer = setTimeout(() => { twoTapTimer = null; twoTapArmed = false; undo(); }, 300);
        return;
      }
      if (armed && !armedUndone) undo();
      if (tap) {
        if (multi.max >= 3) { redo(); multi = null; nav = null; return; }
        if (multi.max === 1 && wasNav && !wasNav.started) {
          // toque simples: verificar toque duplo
          if (dblFit() && lastTap && now() - lastTap.t < 320 && Math.hypot(lastTap.x - e.clientX, lastTap.y - e.clientY) < 30) { doubleTap(e.clientX, e.clientY); lastTap = null; }
          else lastTap = {t: now(), x: e.clientX, y: e.clientY};
        }
      }
      multi = null;
    }
    if (wasNav && wasNav.mode === 'orbit' && wasNav.started && touches().length === 0 && Math.hypot(...wasNav.v) > 0.25 && now() - wasNav.lt < 60) { inertia = {vx: wasNav.v[0], vy: wasNav.v[1], P: wasNav.P, t: 0}; req(); }
    if (touches().length === 1 && wasNav && wasNav.mode === 'pinch') nav = null; // ignora o dedo que fica
    else if (e.pointerType === 'mouse') nav = null; else navReset();
    return;
  }
  if (e.pointerId === toolPtr) { toolPtr = null; fingerSnap = null; tapUndone = false; setLoupe(null); toolUp(e.clientX, e.clientY); }
}
cv.addEventListener('pointerup', e => { endPtr(e); resumeAnim(); });
cv.addEventListener('pointercancel', e => {
  // o sistema cancelou o toque (gesto do Android, chamada...): cancelar, nunca confirmar
  const p = ptrs.get(e.pointerId);
  if (e.pointerId === penDown) { penDown = null; penNear = now(); }
  if (p && p.pend) { ptrs.delete(e.pointerId); toolPtr = null; return; }
  // um gesto cancelado pelo sistema nunca conta como toque (não desfaz/refaz/ver tudo) nem deixa inércia
  if (p && p.nav) { if (multi) multi.moved = true; if (nav) nav.v = [0, 0]; }
  if (p && !p.nav && e.pointerId === toolPtr) {
    ptrs.delete(e.pointerId); toolPtr = null; setLoupe(null);
    if (p.type === 'touch') cancelFingerOp(); else if (st && st.moved) cancelTool();
    fingerSnap = null; return;
  }
  endPtr(e);
});
/* botão Voltar do Android: fecha painéis ou cancela a ferramenta em vez de sair da app */
try { history.pushState({skretch: 1}, ''); } catch (e) {}
addEventListener('popstate', () => {
  // v0.4 projetos: galeria e folhas dos projetos tratam o Voltar primeiro (devolvem true se o usaram)
  if (EXT.onBack.some(fn => { try { return fn(); } catch (e) { return false; } })) { try { history.pushState({skretch: 1}, ''); } catch (e) {} return; }
  const open = [...document.querySelectorAll('.sheet.show, #pad.show')];
  if (open.length) open.forEach(el => el.classList.remove('show'));
  else if (st) cancelTool();
  else if (tool !== 'select') setTool('select');
  else if (backArmed) { const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (App && App.exitApp) App.exitApp(); return; }
  else { backArmed = true; toast('Toca outra vez em Voltar para sair'); setTimeout(() => { backArmed = false; }, 2000); }
  try { history.pushState({skretch: 1}, ''); } catch (e) {}
});
let backArmed = false;
let thawX = 0, thawY = 0, thawT = 0;
cv.addEventListener('pointerleave', e => {
  if (e.pointerType === 'touch' || ptrs.has(e.pointerId)) return;
  setHL([]); thawX = e.clientX; thawY = e.clientY; thawT = now();
  if (st) { if (!frozen) freezeAim(true); } else if (e.pointerType === 'pen') { clearFx(); chip(0, 0, ''); }
});
cv.addEventListener('wheel', e => { e.preventDefault(); inertia = null; cvRect = stRect = null; zoomAt(Math.exp(e.deltaY * 0.0015 * (+gset('zoomSpeed', 1) || 1) * (gset('invertWheel', false) ? -1 : 1)), zoomPivot(e.clientX, e.clientY)); }, {passive: false});
function doubleTap(x, y) {
  const h = hitFace(x, y);
  if (!h) { fit(); return; }
  const f = model.f[h.fi], box = new THREE.Box3(); K.loopsOf(f).forEach(L => L.forEach(i => box.expandByPoint(T3(model.v[i]))));
  const size = box.getSize(new THREE.Vector3()).length(), dir = camera.position.clone().sub(target).normalize();
  const c = T3(h.p); animateTo(c.clone().addScaledVector(dir, Math.max(1.2, size * 1.6)), c);
}
function toggleLockCurrent() {
  if (lock) { setLock(null); toast('Direção livre'); return; }
  const inf = lastHover && lastHover.inf;
  if (inf && inf.axis != null) { setLock({u: AX[inf.axis].d, axis: inf.axis}); toast('Bloqueado no eixo ' + AX[inf.axis].name); return; }
  const A = anchorOf();
  if (A && inf && dist(inf.p, A) > 1e-6) { setLock({u: norm(sub(inf.p, A)), axis: null}); toast('Direção bloqueada'); return; }
  toast('Começa uma linha primeiro');
}

/* ================= interface ================= */
document.querySelectorAll('#tools button').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
document.querySelectorAll('#locks button').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.lock;
  if (k === 'cur') { toggleLockCurrent(); return; }
  const i = +k; if (lock && lock.axis === i) { setLock(null); return; }
  setLock({u: AX[i].d, axis: i}); toast('Bloqueado no eixo ' + AX[i].name);
}));
$('undo').onclick = undo; $('redo').onclick = redo;
$('fitBtn').onclick = () => { setPlan(false); fit(); };
$('doneBtn').onclick = () => { if (st && st.kind === 'line') finishLine(); };
$('planBadge').onclick = () => { setPlan(false); setView('iso'); };
COLORS.forEach(c => {
  const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', 'Cor ' + c);
  b.onclick = () => { paintColor = c; document.querySelectorAll('#palette button').forEach(x => x.classList.toggle('on', x === b)); };
  if (c === paintColor) b.classList.add('on');
  $('palette').append(b);
});
const sheet = (id, on) => $(id).classList.toggle('show', on);
$('views').onclick = () => sheet('viewSheet', true);
$('menu').onclick = () => sheet('menuSheet', true);
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s) s.classList.remove('show'); }));
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { setView(b.dataset.view); sheet('viewSheet', false); });
let tt;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 2200); }
function loadModel(m, msg) {
  m = K.migrate(m);
  if (!m || !Array.isArray(m.v)) { toast('Esse texto não é um projeto válido'); return; }
  const base = snapJ(); model = m; clearSel(); lastOp = null; commit(base); rebuild(); fit(); sheet('menuSheet', false); toast(msg);
}
$('mNew').onclick = () => loadModel(K.create(), 'Projeto novo. Podes desfazer se te enganaste.');
$('mGuides').onclick = () => { const base = snapJ(); model.g = []; commit(base); rebuild(); sheet('menuSheet', false); toast('Guias apagadas'); };
async function copyText(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { $('mPaste').value = t; toast('Não deu para copiar: o texto ficou na caixa em baixo'); } }
$('mCopy').onclick = () => copyText(snapJ(), 'Projeto copiado. Cola-o numa nota para guardar.');
$('mObj').onclick = () => {
  const out = ['# Casa 3D'];
  model.v.forEach(p => out.push('v ' + p.map(x => x.toFixed(4)).join(' ')));
  model.f.forEach(f => { try { triangulate(f).tris.forEach(t => out.push('f ' + t.map(i => i + 1).join(' '))); } catch (e) {} });
  copyText(out.join('\n'), 'Modelo OBJ copiado.');
};
$('mLoad').onclick = () => { try { loadModel(JSON.parse($('mPaste').value), 'Projeto carregado.'); } catch (e) { toast('Esse texto não é um projeto válido'); } };
$('mFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { loadModel(JSON.parse(await f.text()), 'Projeto aberto.'); } catch (er) { toast('Não consegui ler esse ficheiro'); } e.target.value = ''; };

/* teclado físico (DeX) */
addEventListener('keydown', e => {
  const tg = e.target.tagName;
  if (tg === 'TEXTAREA') return;
  if (tg === 'INPUT' && e.target.id !== 'vcbIn') return;
  if (tg === 'INPUT') { if (e.key === 'Escape') closePad(); return; }
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'escape') { cancelTool(); setLock(null); return; }
  if (k === 'enter' && st && st.kind === 'line') { finishLine(); return; }
  if (k === ' ') { e.preventDefault(); setTool('select'); return; }
  if (k === 'shift') { toggleLockCurrent(); return; }
  if (k === 'arrowright') { setLock({u: AX[0].d, axis: 0}); return; }
  if (k === 'arrowleft') { setLock({u: AX[1].d, axis: 1}); return; }
  if (k === 'arrowup' || k === 'arrowdown') { setLock({u: AX[2].d, axis: 2}); return; }
  const map = Object.assign({l: 'line', r: 'rect', p: 'push', m: 'move', f: 'offset', t: 'tape', b: 'paint', e: 'erase'}, EXT.keys);
  if (map[k]) { setTool(map[k]); return; }
  if (k === 'delete' || k === 'backspace') {
    if (!sel.f.size && !sel.e.size) return; const base = snapJ();
    const keys = [...sel.e].map(ei => model.e[ei] && K.ek(...model.e[ei]));
    [...sel.f].sort((a, b) => b - a).forEach(fi => model.f.splice(fi, 1));
    keys.forEach(kk => { const ei = model.e.findIndex(([a, b]) => K.ek(a, b) === kk); if (ei >= 0) K.eraseEdge(model, ei); });
    K.tidy(model); clearSel(); lastOp = null; commit(base); rebuild(); return;
  }
  if (/^[0-9.,;\-]$/.test(e.key)) { $('vcbIn').focus({preventScroll: true}); openPad(); }
});
addEventListener('keyup', e => { if (e.key === 'Shift' && lock && lock.axis == null) setLock(null); });

/* tema: as cores da vista 3D vêm das variáveis --sd-3d-* do CSS (mudam com o tema e com a interface, sem recarregar) */
function applyTheme() {
  const cs = getComputedStyle(document.documentElement), v = (k, d) => (cs.getPropertyValue(k) || '').trim() || d;
  scene.background = new THREE.Color(v('--sd-3d-bg', '#f2f3f5'));
  const g2 = new THREE.GridHelper(60, 60, new THREE.Color(v('--sd-3d-grid1', '#cfd4db')), new THREE.Color(v('--sd-3d-grid2', '#dfe2e7')));
  grid.geometry.dispose(); grid.geometry = g2.geometry; g2.material.dispose(); grid.material.color.set(0xffffff);
  edgeMat.color.set(v('--sd-3d-edge', '#1d1e20')); freeEdgeMat.color.set(v('--sd-3d-free', '#1d1e20'));
  const acc = new THREE.Color(v('--sd-3d-sel', '#1a6fe0')); selEdgeMat.color.copy(acc); selMesh.material.color.copy(acc);
  EXT.onTheme && EXT.onTheme.forEach(fn => { try { fn(v); } catch (e) {} });
  req();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(applyTheme, 0));
new MutationObserver(applyTheme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'data-ui']});

/* ================= arranque ================= */
function hotSnap() { if (EXT.sandbox) return; try { window.claude?.hot?.snapshot(() => ({model, cam: {p: A3(camera.position), t: A3(target)}, tool})); } catch (e) {} }
function start(d) {
  d = d || {};
  let m = d.model;
  if (!m) { try { const s = localStorage.getItem(KEY) || localStorage.getItem(KEY1) || localStorage.getItem(KEY0); if (s) m = JSON.parse(s); } catch (e) {} }
  try { model = K.migrate(m || K.create()); } catch (e) { console.warn(e); model = K.create(); }
  if (d.cam) { camera.position.set(...d.cam.p); target.set(...d.cam.t); }
  applyTheme(); resize();
  try { rebuild(); }
  catch (e) {
    // projeto guardado estragado: guardar uma cópia à parte e arrancar com um projeto vazio (em vez de a app ficar presa)
    console.warn(e);
    try { localStorage.setItem(KEY + '.estragado', localStorage.getItem(KEY) || ''); } catch (er) {}
    model = K.create(); rebuild(); setTimeout(() => toast('O projeto guardado estava danificado. Começou um projeto novo (cópia guardada à parte).'), 0);
  }
  setTool(d.tool || 'line'); updUndo();
  if (!d.cam) { const box = modelBox(); const s = box.getBoundingSphere(new THREE.Sphere()); target.copy(s.center); camera.position.copy(s.center).add(new THREE.Vector3(1, 0.85, 1.25).normalize().multiplyScalar(Math.max(12, s.radius * 3))); }
  req(); hotSnap();
}
/* v0.4 projetos: abrir outro modelo (limpa o desfazer, que era do projeto anterior) e fotografar a vista para miniaturas/PNG */
function openModel(m, o) {
  o = o || {}; cancelTool(); model = K.migrate(m || K.create()); undoStack = []; redoStack = []; lastOp = null; clearSel(); triCache.clear();
  rebuild(); updUndo(); setPlan(false);
  const s = modelBox().getBoundingSphere(new THREE.Sphere()); anim = inertia = null; target.copy(s.center);
  const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect), d = Math.max(1, s.radius) / Math.sin(Math.min(vf, hf) / 2) * 1.05;
  camera.position.copy(s.center).add(new THREE.Vector3(1, 0.85, 1.25).normalize().multiplyScalar(model.v.length ? d : Math.max(12, d))); req();
  if (o.save) save();
}
// desenha a cena num alvo fora do ecrã (w×h px) e devolve um canvas 2D. iso: câmara «ver tudo» em perspetiva; senão a vista atual
function shot(w, h, o) {
  o = o || {}; if (EXT.shot) { const c = EXT.shot(w, h, o); if (c) return c; }
  const helpers = [hl, selMesh, selLines, fx, snapPt].concat(o.iso ? axLines : []), vis = helpers.map(x => x.visible);
  const cam = camera.clone(); cam.aspect = w / h;
  const s = modelBox().getBoundingSphere(new THREE.Sphere()), r = Math.max(1, s.radius);
  if (o.iso) {
    const dir = new THREE.Vector3(1, 0.8, 1.2).normalize();
    const vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect), d = r / Math.sin(Math.min(vf, hf) / 2) * (o.pad || 0.8);
    cam.position.copy(s.center).addScaledVector(dir, d); cam.up.set(0, 1, 0); cam.lookAt(s.center);
  }
  // profundidade apertada à volta do modelo (o alvo fora do ecrã tem menos precisão do que o ecrã)
  const dc = cam.position.distanceTo(s.center); cam.near = Math.max(0.01, dc - r * 1.5, dc / 1000); cam.far = dc + r * 3 + 20;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const rt = new THREE.WebGLRenderTarget(w, h); rt.depthTexture = new THREE.DepthTexture(w, h); rt.depthTexture.type = THREE.UnsignedIntType;
  const buf = new Uint8Array(w * h * 4), bg = scene.background;
  helpers.forEach(x => { x.visible = false; }); const gy = grid.position.y; if (o.iso) grid.position.y = -0.03 - r * 0.004; // a grelha não atravessa o chão na miniatura
  if (o.background) scene.background = new THREE.Color(o.background);
  try { renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf); }
  finally { renderer.setRenderTarget(null); rt.depthTexture.dispose(); rt.dispose(); scene.background = bg; grid.position.y = gy; helpers.forEach((x, i) => { x.visible = vis[i]; }); req(); }
  const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d'), img = ctx.createImageData(w, h), row = w * 4;
  for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row); // o WebGL lê de baixo para cima
  ctx.putImageData(img, 0, 0); return c;
}
// v0.5 Academia: trocar de uma vez tudo o que é da sessão (modelo, histórico, câmara, ferramenta, seleção), sem gravar nem copiar
const session = {
  still() { anim = inertia = null; }, // a lição enquadra ela própria
  get: () => ({model, undoStack, redoStack, lastOp, tool, planMode, f: [...sel.f], e: [...sel.e], cam: [A3(camera.position), A3(target)]}),
  set(s) {
    cancelTool(); model = s.model; undoStack = s.undoStack; redoStack = s.redoStack; setTool(s.tool); lastOp = s.lastOp; vlabel();
    planMode = !!s.planMode; $('planBadge').style.display = planMode ? 'flex' : 'none'; anim = inertia = null;
    camera.position.set(...s.cam[0]); target.set(...s.cam[1]); clearSel(); rebuild();
    s.f.forEach(i => sel.f.add(i)); s.e.forEach(i => sel.e.add(i)); drawSel(); updUndo(); req();
  }
};
window.SkretchApp = {
  session,
  EXT, K, THREE, scene, camera, target, COLORS, AX, setView, applyTheme, get planMode() { return planMode; },
  get model() { return model; }, set model(m) { model = m; },
  get st() { return st; }, set st(v) { st = v; },
  get tool() { return tool; }, get lastOp() { return lastOp; }, set lastOp(v) { lastOp = v; },
  get sel() { return sel; }, get lock() { return lock; }, get aimed() { return aimed; }, get evT() { return evT; }, closePad, parseNums, applyValue,
  on, emit, popUndo, setXray, planView, setPlan, fingersDraw, faceFlash,
  setLock, snapJ, commit, rebuild, cloneGeom, preview, flushPreview, setSnapPt, buzz, save, undo, redo, setTool, cancelTool, hint, vlabel, toast, chip, setLoupe,
  infer, inferAt, anchorOf, hitFace, setRay, rayGround, rayPlane, scr, pxPerM, stepAt, roundTo, visible,
  fxLine, clearFx, showInf, chipText, setHL, req, fit, fitBox, modelBox, camHint, clearSel, drawSel, pickEdge, triangulate, fmt, closestOnLine,
  registerTool(t) { EXT.tools[t.id] = t; if (t.key) EXT.keys[t.key] = t.id; },
  stage, cv, T3, A3,
  get meshF() { return meshF; }, get triFace() { return triFace; },   // para raios do lado de trás (Colocar)
  renderer, openModel, shot, animateTo, // v0.4 projetos
  get lines() { return [lines, freeLines]; }, get meshB() { return meshB; }, helpers: {grid, axLines, hl, selMesh, selLines, fx, snapPt, get guides() { return guides; }}, get size() { return [W, H]; }, get ptrs() { return ptrs.size; }, // v0.6 src/render
  get baseY() { return baseY; }, set baseY(v) { baseY = v || 0; }, grid, camDist, animateTo, faceShown: fi => !visN || visN.f[fi] > 0, faceLive: fi => !visN || visN.f[fi] === 1,   // v060-casa
};
window.__casa = {
  get model() { return model; }, camera, target, get tool() { return tool; }, get state() { return st; },
  K, setTool, fit, setView, rebuild, infer, get lock() { return lock; }
};
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
