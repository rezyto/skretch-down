/* Skretch Down — rua e jardim: painel «Rua» (cartões com imagem), ferramenta de desenho (terreno, pavimentos, muros, portões, piscinas),
   seleção com pegas e medidas, e «Jardim pronto». O modelo é m.site (kernel/site.js); as peças e plantas são objetos normais.
   window.SkretchSite. */
{
const A = window.SkretchApp, {K, THREE, EXT} = A, S = K.site, X = window.ExtMats, G = window.ExtGarden, Lib = window.Library, P2 = S.poly;
const $ = id => document.getElementById(id), root = document.documentElement, hyp = Math.hypot;
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }, esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ico = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`, sv = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const SV = {gate: 'M4 21V7M20 21V7M4 10h16M4 18h16M8 10v8M12 10v8M16 10v8', mat: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', curb: 'M3 17h18M3 13h18v4H3zM8 13v4M14 13v4M5 9h14', height: 'M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4M4 3h16M4 21h16', depth: 'M3 7h3v10l12-4V7h3M9 5v8M7 11l2 2 2-2', steps: 'M4 20v-4h4v-4h4V8h4V4h4', up: 'M4 15l8 4 8-4M4 11l8 4 8-4-8-4z', edge: 'M6 6h12v12H6zM4 4h2v2H4zM18 4h2v2h-2zM18 18h2v2h-2zM4 18h2v2H4z', open: 'M4 21V4l9 3v14M13 21h7M16 12h4', garden: 'M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6zM12 10c0-4 3-6 7-6 0 4-3 6-7 6zM5 21h14', push: 'M12 4v16M7 9l5-5 5 5M7 15l5 5 5-5', kind: 'M3 20V9h5v11M8 20V9h5v11M13 20V9h5v11M3 13h15', flip: 'M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z'};
const fm = x => { const t = A.fmt(x); return t.replace(/(,\d\d\d*?)0+$/, '$1'); }, fa = a => a.toLocaleString('pt-PT', {minimumFractionDigits: 1, maximumFractionDigits: a < 100 ? 2 : 1});
const fs = x => fm(x).replace(/,00$/, '').replace(/(,\d)0$/, '$1');
const xyz = (p, y) => [p[0], y || 0, p[1]], site = () => A.model.site || null, F = () => window.SkretchFeatures || {};

/* ================================================================ desenho */
const grp = new THREE.Group(); grp.name = 'rua'; A.scene.add(grp);
const made = new Map(), lineMat = new THREE.LineBasicMaterial({color: 0x22252a, transparent: true, opacity: 0.5}); let grid = null;
EXT.onTheme.push(v => { lineMat.color.set(v('--sd-3d-edge', '#22252a')); selMat.color.set(v('--sd-3d-sel', '#1a6fe0')); });
const linesOf = a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return new THREE.LineSegments(g, lineMat); };
function group(list, g) { list.forEach(it => { it.parts.forEach(p => { const m = X.partMesh(p); m.userData.siteId = it.id; if (p.mat === 'agua') m.renderOrder = 2; g.add(m); }); if (it.lines.length) { const l = linesOf(it.lines); l.userData.siteId = it.id; g.add(l); } }); return g; }
const drop = g => { g.parent && g.parent.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };
function draw() {
  const L = site() ? S.pieces(A.model) : [], seen = new Set();
  L.forEach(p => { seen.add(p.id); const c = made.get(p.id); if (c && c.key === p.key) return; if (c) drop(c.g); let g = new THREE.Group(); try { group(p.make(), g); } catch (e) { console.warn(e); } grp.add(g); made.set(p.id, {key: p.key, g}); });
  made.forEach((c, id) => { if (!seen.has(id)) { drop(c.g); made.delete(id); } });
  // com terreno, o chão é o terreno: a quadrícula sai de cima da relva (e da água da piscina)
  grid = grid || A.scene.children.find(o => o.type === 'GridHelper'); if (grid && EXT.gridOff !== !!site()) { EXT.gridOff = !!site(); grid.visible = !EXT.gridOff; }
}
EXT.onRebuild.push(() => { draw(); if (sel && !S.find(A.model, sel)) sel = null; paintSel(); if (!drag) drawCard(); });

/* ================================================================ encaixe */
const px = (p, x, y) => { const s = A.scr(p); return s.ok ? hyp(s.x - x, s.y - y) : Infinity; };
function corners(ex) { const out = []; const s = site(); if (!s) return out; const add = (P, id) => { if (id !== ex) P.forEach(p => out.push(p)); }; if (s.plot) add(s.plot.poly, 'plot'); s.surfaces.forEach(q => add(q.poly, q.id)); s.runs.forEach(q => add(q.path, q.id)); s.pools.forEach(q => { if (q.shape !== 'livre') add(q.poly, q.id); }); return out; }
function edges(ex) { const out = [], s = site(); if (!s) return out; const add = (P, closed, id) => { if (id === ex) return; for (let i = 0; i < P.length - (closed ? 0 : 1); i++) out.push([P[i], P[(i + 1) % P.length]]); }; if (s.plot) add(s.plot.poly, true, 'plot'); s.surfaces.forEach(q => add(q.poly, true, q.id)); s.runs.forEach(q => add(q.path, q.closed, q.id)); return out; }
const TXT = {end: 'canto da parede', wall: 'parede', mid: 'meio', cross: 'parede', start: 'fecha', corner: 'canto', edge: 'na linha', align: 'alinhado', equal: 'comprimento igual'};
/* ordem: cantos do terreno e dos muros → paredes e ângulos (o encaixe das paredes) → linhas do terreno */
function snap(x, y, o) {
  o = o || {}; const R = o.finger ? 1.45 : 1, on = (F().settings || {}).snapPoints !== false, SW = window.SkretchWalls; let b = null;
  if (on && !(A.lock && o.anchor)) corners(o.ex).concat(o.points || []).forEach((p, i, all) => { if (o.anchor && hyp(p[0] - o.anchor[0], p[1] - o.anchor[1]) < 0.02) return; const d = px(xyz(p), x, y); if (d < 22 * R && (!b || d < b.d)) b = {d, p, start: i >= all.length - (o.points || []).length}; });
  if (b) return {q: b.p, type: b.start ? 'start' : 'corner'};
  const r = SW && SW.snap ? SW.snap(x, y, {yb: 0, finger: o.finger, anchor: o.anchor || null, dirs: o.dirs || [], points: o.points || []}) : null; let q = r && r.q, type = r && r.type;
  if (!q) { const g = A.rayGround(A.setRay(x, y), 0); if (!g) return null; const st = A.stepAt(g); q = [A.roundTo(g[0], st), A.roundTo(g[2], st)]; type = 'ground'; }
  if (on && ['ground', 'free', 'align'].includes(type) && !o.anchor) { const g = A.rayGround(A.setRay(x, y), 0), k = 12 * R / A.pxPerM(g); let e = null; edges(o.ex).forEach(([a, c]) => { const L = hyp(c[0] - a[0], c[1] - a[1]), u = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], t = Math.max(0, Math.min(L, (g[0] - a[0]) * u[0] + (g[2] - a[1]) * u[1])), d = hyp(a[0] + u[0] * t - g[0], a[1] + u[1] * t - g[2]); if (d < k && (!e || d < e.d)) { const t2 = Math.min(L, A.roundTo(t, A.stepAt(g))); e = {d, q: [a[0] + u[0] * t2, a[1] + u[1] * t2]}; } }); if (e) return {q: e.q, type: 'edge'}; }
  return {q, type, u: r && r.u};
}
const showDot = q => { if (q && TXT[q.type]) A.setSnapPt(xyz(q.q, 0.005), 0x2f9e44); };

/* ================================================================ fantasma ao vivo */
const ghost = new THREE.Group(); ghost.renderOrder = 5; ghost.userData.noExport = true; A.scene.add(ghost);
const areaMat = new THREE.MeshBasicMaterial({color: 0x1a6fe0, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false});
function clearGhost() { [...ghost.children].forEach(c => { ghost.remove(c); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }); }
function flat(P, y) { const pos = []; P2.tess(P.map(p => [p[0], -p[1]])).forEach(t => t.forEach(p => pos.push(p[0], y, -p[1]))); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return new THREE.Mesh(g, areaMat); }
function ghostArea(P, msg) { clearGhost(); if (P.length > 2 && !P2.check(P)) ghost.add(flat(P, 0.012)); A.fxLine(P.map(p => xyz(p, 0.015)), null, 0x1a6fe0, false, true); void msg; }
function ghostRun(path, kind, o) { clearGhost(); try { const r = Object.assign({id: 'g', kind, path, h: hOf(kind), t: S.RUNS[kind].t, gates: []}, o); if (S.segN(r) && S.segLen(r, 0) > 0.05) group([Object.assign({id: null}, S.runMesh(r))], ghost); } catch (e) {} }

/* ================================================================ ferramenta «Rua» */
let mode = null;                         // {k: 'area', mat} | {k: 'plot'} | {k: 'run', kind} | {k: 'gate', type} | {k: 'pool', shape}
let shape = 'ret', runH = {};            // retângulo ou forma livre; última altura usada em cada tipo
const hOf = k => runH[k] || S.RUNS[k].h, isArea = () => mode && (mode.k === 'area' || mode.k === 'plot' || mode.k === 'pool'), rectMode = () => isArea() && (mode.k === 'pool' || shape === 'ret');
const NAME = () => !mode ? 'Rua' : mode.k === 'plot' ? 'Terreno' : mode.k === 'area' ? S.MATS[mode.mat].name : mode.k === 'run' ? S.RUNS[mode.kind].name : mode.k === 'gate' ? S.GATES[mode.type].name : mode.shape === 'livre' ? 'Piscina livre' : mode.shape === 'L' ? 'Piscina em L' : 'Piscina';
const HINT = () => !mode ? 'Escolhe o que queres pôr lá fora' : mode.k === 'gate' ? 'Toca no muro ou na vedação, onde queres o portão' : mode.k === 'run' ? 'Arrasta para fazer um troço, ou toca de canto em canto' : rectMode() ? 'Arrasta de um canto ao outro, ou escreve largura × fundo' : 'Toca nos cantos; volta ao primeiro para fechar';
const TAP = f => f ? 18 : 14, done = v => { $('doneBtn').style.display = v ? 'flex' : 'none'; };
const st = () => A.st && A.st.kind === 'site' ? A.st : null;
const tool = {
  id: 'site', key: 'j', label: 'Medida', lock: true, get hint() { return HINT(); },
  activate() { clearSel(); drawStrip(); if (!mode) setTimeout(openSheet, 0); },
  cancel() { clearGhost(); done(false); setTimeout(drawStrip, 0); },
  anchor() { const s = st(); return s ? xyz(s.pts[s.pts.length - 1]) : null; },
  aimVec() { const s = st(); if (!s) return null; const a = s.pts[s.pts.length - 1]; return s.cur ? [s.cur[0] - a[0], 0, s.cur[1] - a[1]] : null; }, wantsAim() { const s = st(); return !!s && !s.rect; }, noAim() { clearGhost(); },
  resume() { done(!st().rect); A.hint('Continua: toca no ponto seguinte'); },
  beforeUndo() { const s = st(); if (!s || s.rect || s.pts.length < 2) return null; const q = Object.assign({}, s, {pts: s.pts.slice(0, -1), cur: null, press: null}); if (mode.k !== 'run') { return () => { A.redo(); A.st = q; this.resume(); }; } if (q.pts.length < 2) q.id = null; return () => { A.st = q; this.resume(); }; },
  snapAt(x, y, f) { const s = st(), n = s.pts.length, a = s.pts[n - 1], dirs = []; if (n > 1) { const b = s.pts[n - 2], l = hyp(a[0] - b[0], a[1] - b[1]) || 1; dirs.push([(a[0] - b[0]) / l, (a[1] - b[1]) / l]); } edges().forEach(([p, q]) => { const L = hyp(q[0] - p[0], q[1] - p[1]) || 1; if (hyp(p[0] - a[0], p[1] - a[1]) < 0.01 || hyp(q[0] - a[0], q[1] - a[1]) < 0.01) dirs.push([(q[0] - p[0]) / L, (q[1] - p[1]) / L]); }); return snap(x, y, {finger: f, anchor: s.rect ? null : a, dirs, ex: s.id, points: n > 2 && !s.rect ? [s.pts[0]] : []}); },
  down(x, y, f) {
    if (!mode) { openSheet(); return; } if ($('sitePop')) closePop();
    if (mode.k === 'gate') { gateTap(x, y, f); return; }
    const s = st(); if (!s) { const q = snap(x, y, {finger: f}); if (!q) { A.hint('Aponta para o chão'); return; } let id = null, pts = [q.q]; const ext = mode.k === 'run' && extendAt(q.q); if (ext) { id = ext.id; pts = ext.pts; } A.st = {kind: 'site', pts, rect: rectMode(), press: 'start', cur: null, finger: f, tapT: 0, id, atStart: ext && ext.atStart}; done(!rectMode()); A.clearFx(); showDot(q); A.vlabel(rectMode() ? 'ex. 12;8' : undefined); if (ext) A.hint('Continua este muro: arrasta ou toca no canto seguinte'); return; }
    s.finger = f; if (!s.rect && px(xyz(s.pts[s.pts.length - 1]), x, y) < (f ? 34 : 24)) { s.press = 'end'; s.cur = null; clearGhost(); A.clearFx(); return; } s.press = 'far'; this.aim(x, y, f);
  },
  move(x, y, pressed, f) {
    const s = st(); if (!mode) return;
    if (!s) { A.clearFx(); if (mode.k === 'gate') { const g = gateAt(x, y); clearGhost(); if (g) ghostGate(g); A.chip(x, y, g ? S.GATES[mode.type].name + ' · ' + fm(g.w) + ' m' : ''); A.req(); return; } const q = snap(x, y, {finger: f}); if (q) { showDot(q); A.chip(x, y, TXT[q.type] || ''); } A.req(); return; }
    if (pressed && s.press !== 'far' && (s.maxd || 0) <= TAP(f)) return; this.aim(x, y, f);
  },
  aim(x, y, f) {
    const s = st(), q = this.snapAt(x, y, f), a = s.pts[s.pts.length - 1]; A.clearFx(); if (!q || hyp(q.q[0] - a[0], q.q[1] - a[1]) < 0.05) { s.cur = null; clearGhost(); A.chip(0, 0, ''); A.req(); return; } s.cur = q.q;
    if (s.rect) { const P = shapeP(a, q.q); if (mode.k === 'pool') { clearGhost(); if (!P2.check(P)) ghost.add(flat(P, 0.012)); } ghostArea(P); const w = Math.abs(q.q[0] - a[0]), d = Math.abs(q.q[1] - a[1]), t = fm(w) + ' × ' + fm(d); A.vlabel(fs(w) + '×' + fs(d)); A.chip(x, f ? y - 96 : y, t + ' m · ' + fa(P2.area(P)) + ' m²'); }
    else { const l = hyp(q.q[0] - a[0], q.q[1] - a[1]), P = s.pts.concat([q.q]), cl = q.type === 'start' && s.pts.length > 2; if (mode.k === 'run') ghostRun(s.atStart ? [q.q].concat(s.pts.slice().reverse()) : cl ? s.pts : P, mode.kind, cl ? {closed: true} : null); else ghostArea(cl ? s.pts : P); A.vlabel(fm(l)); A.chip(x, f ? y - 96 : y, [fm(l) + ' m', cl ? 'fecha' : TXT[q.type], mode.k !== 'run' && P.length > 2 && !P2.check(P) ? fa(P2.area(P)) + ' m²' : ''].filter(Boolean).join(' · ')); }
    showDot(q); A.req();
  },
  release(x, y) {
    const s = st(); if (!s) return; const drag = (s.maxd || 0) > TAP(s.finger), how = s.press; s.press = null; void x; void y;
    if (s.rect) { if (drag || how === 'far') { if (s.cur) finishRect(s.pts[0], s.cur); else if (drag) { A.st = null; clearGhost(); A.clearFx(); A.hint(HINT()); } } else A.hint('Agora toca no canto oposto, ou escreve por exemplo 12;8'); return; }
    if (how === 'far') { if (s.cur) { addPt(s.cur); if (st()) st().tapT = A.evT; } return; } if (drag) { if (s.cur && addPt(s.cur) && st() && mode.k === 'run') finish(true); return; }
    if (how === 'end' && s.tapT && A.evT - s.tapT < 450) { finish(); return; } s.tapT = A.evT; A.hint(s.pts.length > 1 ? 'Continua daqui, ou toca 2× para acabar' : 'Agora toca no canto seguinte, ou arrasta a partir daqui');
  },
  value(n) {
    const s = st(); if (!s) return; const a = s.pts[s.pts.length - 1], sg = (v, d) => (v ? Math.sign(v) : d);
    if (s.rect) { const w = Math.abs(n[0]), d = Math.abs(n[1] || n[0]), cx = s.cur ? s.cur[0] - a[0] : 1, cz = s.cur ? s.cur[1] - a[1] : -1; finishRect(a, [a[0] + sg(cx, 1) * w, a[1] + sg(cz, -1) * d]); return; }
    let u = s.cur ? [s.cur[0] - a[0], s.cur[1] - a[1]] : A.lock ? [A.lock.u[0], A.lock.u[2]] : s.pts.length > 1 ? [a[0] - s.pts[s.pts.length - 2][0], a[1] - s.pts[s.pts.length - 2][1]] : [1, 0]; const l = hyp(u[0], u[1]) || 1; addPt([a[0] + u[0] / l * n[0], a[1] + u[1] / l * n[0]]);
  },
  revalue(n, L) { A.model = JSON.parse(L.base); finishRect(L.a, [L.a[0] + L.sx * Math.abs(n[0]), L.a[1] + L.sz * Math.abs(n[1] || n[0])], L.base); }
};
const shapeP = (a, b) => (mode.k === 'pool' ? S.poolPoly(mode.shape, Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) : P2.rectP(a[0], a[1], b[0], b[1]));
function make(m, P) { return mode.k === 'plot' ? S.setPlot(m, P) : mode.k === 'pool' ? S.addPool(m, P, mode.shape) : S.addSurface(m, P, mode.mat); }
function stop(msg) { A.st = null; clearGhost(); A.clearFx(); A.chip(0, 0, ''); done(false); A.setLock(null); A.hint(msg || HINT()); A.vlabel(); A.req(); }
const RESULT = id => { const f = S.find(A.model, id); if (!f) return ''; if (f.kind === 'plot') return 'Terreno de ' + fa(P2.area(f.o.poly)) + ' m²'; if (f.kind === 'pool') { const i = S.poolInfo(f.o); return 'Piscina de ' + fa(i.area) + ' m² · ' + fa(i.vol) + ' m³ de água'; } return S.MATS[f.o.mat].name + ': ' + fa(S.areas(A.model)[id] || 0) + ' m²'; };
function finishRect(a, b, base0) { const base = base0 || A.snapJ(), r = make(A.model, shapeP(a, b)); if (!r.ok) { A.model = JSON.parse(base); stop(); A.rebuild(); A.toast(r.reason); return; } stop(); A.lastOp = {type: 'site', base, a, sx: Math.sign(b[0] - a[0]) || 1, sz: Math.sign(b[1] - a[1]) || 1}; A.commit(base); A.rebuild(); A.vlabel(fs(Math.abs(b[0] - a[0])) + ';' + fs(Math.abs(b[1] - a[1]))); A.toast(RESULT(r.id)); A.hint('Feito. Escreve outra medida para corrigir, ou desenha mais'); if (mode.k === 'plot') { A.fit(); } last = r.id; drawStrip(); }
let last = null;
function extendAt(q) { const s = site(); if (!s) return null; for (const r of s.runs) { if (r.closed || r.kind !== mode.kind) continue; const n = r.path.length, a = r.path[0], b = r.path[n - 1]; if (hyp(b[0] - q[0], b[1] - q[1]) < 0.02) return {id: r.id, pts: r.path.map(p => p.slice()), atStart: false}; if (hyp(a[0] - q[0], a[1] - q[1]) < 0.02) return {id: r.id, pts: r.path.slice().reverse().map(p => p.slice()), atStart: true}; } return null; }
function addPt(p) {
  const s = st(), n = s.pts.length, a = s.pts[n - 1], close = n > 2 && hyp(p[0] - s.pts[0][0], p[1] - s.pts[0][1]) < 0.03; if (hyp(p[0] - a[0], p[1] - a[1]) < 0.05) return false; A.setLock(null);
  if (mode.k !== 'run') { if (close) { finish(); return true; } if (n > 1 && !P2.simple(s.pts.concat([p])) && n > 2 && [...Array(n - 2)].some((_, i) => !P2.simple([s.pts[i], s.pts[i + 1], a, p]))) { A.toast('As linhas não se podem cruzar'); return false; } s.pts.push(p); s.cur = null; ghostArea(s.pts); A.hint(s.pts.length > 2 ? 'Continua, ou toca no primeiro canto para fechar' : 'Toca no canto seguinte'); return true; }
  const base = A.snapJ(), r = s.id ? S.extendRun(A.model, s.id, close ? s.pts[0] : p, s.atStart) : S.addRun(A.model, [a, p], mode.kind, {h: hOf(mode.kind)}); if (!r.ok) { A.model = JSON.parse(base); A.toast(r.reason); return false; }
  s.id = r.id; s.cur = null; if (!close) s.pts.push(p); clearGhost(); A.clearFx(); A.chip(0, 0, ''); A.lastOp = null; const keep = A.st; A.commit(base); A.st = keep; A.rebuild(); last = r.id; A.vlabel(fm(hyp(p[0] - a[0], p[1] - a[1]))); if (close) { const id = r.id; finish(true); A.toast(S.RUNS[mode.kind].name + ' à volta: ' + fm(S.runInfo(S.find(A.model, id).o).len) + ' m'); } else A.hint('Continua, ou escreve a medida do troço seguinte. 2× acaba'); drawStrip(); return true;
}
function finish(quiet) {
  const s = st(); if (!s) return; if (mode.k !== 'run' && !s.rect) { if (s.pts.length < 3) { stop('Faltam cantos: são precisos pelo menos três'); return; } const base = A.snapJ(), r = make(A.model, s.pts); if (!r.ok) { A.model = JSON.parse(base); A.toast(r.reason); return; } stop(); A.lastOp = null; A.commit(base); A.rebuild(); A.toast(RESULT(r.id)); last = r.id; if (mode.k === 'plot') A.fit(); drawStrip(); return; }
  stop(quiet ? 'Feito. Arrasta outro, ou continua da ponta' : last ? 'Feito. Falta um portão? Está na faixa de baixo' : null); drawStrip();
}
$('doneBtn').addEventListener('click', () => { if (st()) finish(); });
A.registerTool(tool);

/* ---- portões ---- */
function runAt(x, y) { const p = pick(x, y), f = p && S.find(A.model, p.id); if (f && f.kind === 'run') return {r: f.o, p: [p.p[0], p.p[2]]}; const g = A.rayGround(A.setRay(x, y), 0); if (!g || !site()) return null; let b = null; site().runs.forEach(r => { const k = S.nearRun(r, [g[0], g[2]]); if (k && k.dist * A.pxPerM(g) < 30 && (!b || k.dist < b.d)) b = {r, p: [g[0], g[2]], d: k.dist}; }); return b; }
function gateAt(x, y) { const q = runAt(x, y); if (!q) return null; const k = S.nearRun(q.r, q.p), tmp = {v: [], f: [], site: {q: 1, surfaces: [], pools: [], runs: [JSON.parse(JSON.stringify(q.r))]}}, r = S.addGate(tmp, q.r.id, k.s, k.d, mode.type); return r.ok ? {id: q.r.id, s: k.s, d: k.d, run: tmp.site.runs[0], g: S.find(tmp, r.id).o, w: S.find(tmp, r.id).o.w} : {bad: r.reason, id: q.r.id, w: 0}; }
function ghostGate(g) { if (!g.run) return; const L = S.seg(g.run, g.s), n = 0.35, P = [[g.g.d, -n], [g.g.d + g.w, -n], [g.g.d + g.w, n], [g.g.d, n]].map(([a, b]) => [L.a[0] + L.u[0] * a + L.n[0] * b, L.a[1] + L.u[1] * a + L.n[1] * b]); ghost.add(flat(P, 0.02)); A.fxLine(P.map(p => xyz(p, Math.max(1, g.run.h) + 0.1)), null, 0x1a6fe0, false, true); }
function gateTap(x, y) { const g = gateAt(x, y); clearGhost(); if (!g) { A.toast(site() && site().runs.length ? 'Toca em cima do muro ou da vedação' : 'Ainda não há muro: desenha primeiro um muro ou uma vedação'); return; } if (g.bad) { A.toast(g.bad); return; } edit(m => S.addGate(m, g.id, g.s, g.d, mode.type), S.GATES[mode.type].name + ' de ' + fm(g.w) + ' m', r => { last = r.id; }); }

/* ================================================================ faixa da ferramenta */
const strip = h('div', 'siteStrip'); strip.id = 'siteStrip'; strip.setAttribute('role', 'toolbar'); strip.setAttribute('aria-label', 'Opções da rua'); $('opts').prepend(strip);
const tile = (id, val, cap, on, ic) => `<button type="button" class="ts-b${on ? ' on' : ''}" data-ss="${id}">${ic || `<b>${val}</b>`}<span>${cap}</span></button>`;
function drawStrip() {
  const on = A.tool === 'site' && mode; strip.classList.toggle('show', !!on); if (!on) { strip.innerHTML = ''; return; }
  let t = tile('sheet', '', 'Mais', false, ico('grid')); if (mode.k === 'plot' || mode.k === 'area') t += tile('ret', '', 'Retângulo', shape === 'ret', ico('rect')) + tile('livre', '', 'Livre', shape === 'livre', sv('M4 18 8 5l9 2 4 9-9 4z')); if (rectMode()) t += tile('dims', '', 'Medidas', false, ico('dims'));
  if (mode.k === 'run') t += tile('h', fm(hOf(mode.kind)), 'Altura') + ['pedonal', 'batente', 'correr'].map(k => tile('g:' + k, '', {pedonal: 'Porta', batente: 'Portão', correr: 'Correr'}[k], false, sv(k === 'pedonal' ? 'M8 21V5h8v16M5 21h14M13.500 13h.01' : k === 'batente' ? SV.gate : 'M3 7v14M3 9h13v9H3M8 9v9M12 9v9M16 13h5M19 11l2 2-2 2'))).join(''); if (mode.k === 'gate') t += Object.keys(S.GATES).map(k => tile('g:' + k, '', {pedonal: 'Porta', batente: 'Batente', correr: 'Correr'}[k], mode.type === k, sv(k === 'pedonal' ? 'M8 21V5h8v16M5 21h14' : SV.gate))).join('');
  strip.innerHTML = t;
}
strip.addEventListener('click', e => { const b = e.target.closest('[data-ss]'); if (!b) return; const k = b.dataset.ss; if (k === 'sheet') { openSheet(); return; } if (k === 'ret' || k === 'livre') { if (A.st) A.cancelTool(); shape = k; A.hint(HINT()); drawStrip(); } else if (k === 'dims') dimsPop(b); else if (k === 'h') hPop(b); else if (k.startsWith('g:')) start({k: 'gate', type: k.slice(2)}); });
let popEl = null; const closePop = () => { if (popEl) { popEl.remove(); popEl = null; } };
function popAt(btn, html) { closePop(); popEl = h('div', 'ts-pop', html); popEl.id = 'sitePop'; document.body.append(popEl); const r = btn.getBoundingClientRect(), w = popEl.offsetWidth; popEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; popEl.style.bottom = (innerHeight - r.top + 10) + 'px'; popEl.style.top = 'auto'; ['pointerdown', 'click'].forEach(t => popEl.addEventListener(t, e => e.stopPropagation())); return popEl; }
addEventListener('pointerdown', e => { if (popEl && !popEl.contains(e.target) && !strip.contains(e.target)) closePop(); }, true);
function hPop(b) { const R = S.RUNS[mode.kind], p = popAt(b, `<h4>Altura</h4><div class="ts-row">${R.hs.map(v => `<button type="button" data-v="${v}" class="${Math.abs(v - hOf(mode.kind)) < 1e-6 ? 'on' : ''}">${fm(v)}</button>`).join('')}</div>`); p.addEventListener('click', e => { const q = e.target.closest('[data-v]'); if (!q) return; runH[mode.kind] = +q.dataset.v; closePop(); drawStrip(); }); }
const PRE = {plot: [[12, 20], [15, 25], [20, 30]], pool: [[6, 3], [8, 4], [10, 4]], area: [[3, 3], [5, 4], [6, 1.2]]};
// centro bom para uma coisa feita só com medidas: à volta da casa (terreno) ou a meio do que se vê
function homeBox() { const f = S.footprint(A.model).flat(); return f.length ? P2.box(f.map(p => [p[0], -p[1]])) : null; }
function byDims(w, d) { const b = homeBox(); let c = [A.target.x, A.target.z]; if (mode.k === 'plot') c = b ? [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2] : [0, 0]; else if (b && c[0] > b[0] - w / 2 && c[0] < b[2] + w / 2 && c[1] > b[1] - d / 2 && c[1] < b[3] + d / 2) c = [(b[0] + b[2]) / 2, b[3] + d / 2 + (mode.k === 'pool' ? 2 : 0)]; c = c.map(v => Math.round(v * 20) / 20); finishRect([c[0] - w / 2, c[1] + d / 2], [c[0] + w / 2, c[1] - d / 2]); }
function dimsPop(b) {
  const L = PRE[mode.k], p = popAt(b, `<h4>${mode.k === 'plot' ? 'Terreno à volta da casa' : NAME()} · largura × fundo, em metros</h4><div class="site-wd"><input id="siteW" inputmode="decimal" autocomplete="off" aria-label="Largura em metros" value="${fm(L[1][0])}"><i>×</i><input id="siteD" inputmode="decimal" autocomplete="off" aria-label="Fundo em metros" value="${fm(L[1][1])}"><button type="button" class="on" id="siteMk">Criar</button></div><div class="ts-row">${L.map(q => `<button type="button" data-wd="${q}">${fm(q[0]).replace(/,00$/, '')} × ${fm(q[1]).replace(/,00$/, '')}</button>`).join('')}</div>`);
  const go = (w, d) => { if (!(w > 0.2 && d > 0.2 && w < 1000 && d < 1000)) { A.toast('Escreve a largura e o fundo em metros'); return; } closePop(); byDims(w, d); }, num = id => parseFloat($(id).value.replace(',', '.')); $('siteMk').onclick = () => go(num('siteW'), num('siteD')); p.querySelectorAll('input').forEach(i => { i.onfocus = () => i.select(); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') go(num('siteW'), num('siteD')); }; }); p.addEventListener('click', e => { const q = e.target.closest('[data-wd]'); if (q) go(...q.dataset.wd.split(',').map(Number)); });
}
function start(md) { mode = md; closePop(); closeSheet(); if (A.tool !== 'site') A.setTool('site'); else { A.cancelTool(); drawStrip(); } A.hint(HINT()); }
EXT.onFrame.push(() => { if (A.tool !== lastTool) { lastTool = A.tool; if (A.tool !== 'site') { mode = null; closePop(); clearGhost(); } drawStrip(); drawCard(); } }); let lastTool = null;

/* ================================================================ painel «Rua» */
const sheet = h('div', 'sheet siteSheet'); sheet.id = 'siteSheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Rua e jardim'); sheet.innerHTML = '<div><div class="ss-h"><div><h2>Rua e jardim</h2><p id="ssSub"></p></div><button type="button" class="ib" id="ssClose" aria-label="Fechar">' + ico('close') + '</button></div><div class="ss-c" role="tablist" id="ssChips"></div><div class="ss-b" id="ssBody"></div></div>'; document.body.append(sheet);
const closeSheet = () => sheet.classList.remove('show');
sheet.addEventListener('click', e => { if (e.target === sheet) { closeSheet(); if (!mode && A.tool === 'site') A.setTool('select'); } });
$('ssClose').onclick = () => { closeSheet(); if (!mode && A.tool === 'site') A.setTool('select'); };
const card3 = (act, img, name, sub, cls) => `<button type="button" class="ss-k${cls ? ' ' + cls : ''}" data-go="${esc(act)}"><span class="ss-i">${img ? `<img src="${esc(img)}" alt="" loading="lazy" decoding="async" draggable="false">` : ''}</span><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
/* imagens dos muros, portões e piscinas: desenhadas uma vez com o próprio motor */
const shots = new Map(); let shotQ = null;
const SCENES = {'run:muro': () => [{r: 'muro', h: 1}], 'run:grade': () => [{r: 'grade', h: 1.5}], 'run:madeira': () => [{r: 'madeira', h: 1.2}], 'run:rede': () => [{r: 'rede', h: 1.5}], 'run:sebe': () => [{r: 'sebe', h: 1.2}], 'gate:pedonal': () => [{r: 'grade', h: 1.5, g: 'pedonal'}], 'gate:batente': () => [{r: 'muro', h: 1.4, g: 'batente'}], 'gate:correr': () => [{r: 'muro', h: 1.4, g: 'correr'}], 'pool:ret': () => [{p: 'ret'}], 'pool:L': () => [{p: 'L'}], 'pool:livre': () => [{p: 'livre'}], plot: () => [{plot: 1}]};
function shot(R, key) {
  const m = K.create(), q = SCENES[key]()[0]; let list = []; if (q.r) { const g = !!q.g, r = S.addRun(m, g ? [[-2.6, 0], [2.6, 0]] : [[-1.5, 1], [1.2, 1], [1.2, -1.4]], q.r, {h: q.h}); if (g) S.addGate(m, r.id, 0, 2.6, q.g, {w: q.g === 'pedonal' ? 1 : 3}); } else if (q.p) { S.setPlot(m, P2.rectP(-4.6, -3, 4.6, 3)); S.addPool(m, S.poolPoly(q.p, -3.6, -2, 7.2, 4), q.p); } else { S.setPlot(m, P2.rectP(-5, -4, 5, 4)); S.addSurface(m, P2.rectP(-1, 0, 0.4, 4), 'calcada'); S.addRun(m, [[-1.1, 3.9], [-4.9, 3.9], [-4.9, -3.9], [4.9, -3.9], [4.9, 3.9], [0.5, 3.9]], 'muro', {h: 0.8}); }
  S.pieces(m).forEach(p => { list = list.concat(p.make()); }); const g = group(list, new THREE.Group()), bb = new THREE.Box3().setFromObject(g), sp = bb.getBoundingSphere(new THREE.Sphere()), d = new THREE.Vector3(q.p || q.plot ? 0.45 : 0.5, q.p || q.plot ? 0.95 : 0.42, 1).normalize(); R.cam.position.copy(sp.center).addScaledVector(d, sp.radius / Math.sin(14 * Math.PI / 180) * 0.8); R.cam.lookAt(sp.center); R.sc.add(g); R.r.render(R.sc, R.cam); const u = R.cv.toDataURL('image/webp', 0.85); R.sc.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); return u;
}
function wantShots() {
  if (shotQ || shots.size) return; shotQ = Object.keys(SCENES); let R = null;
  const step = () => { if (!shotQ.length) { shotQ = null; if (R) { R.r.dispose(); if (R.r.forceContextLoss) R.r.forceContextLoss(); } return; } try { if (!R) { const cv = document.createElement('canvas'), r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true}), k = +THREE.REVISION > 150 ? Math.PI : 1; if (THREE.LinearSRGBColorSpace && 'outputColorSpace' in r) r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setPixelRatio(1); r.setSize(264, 200, false); r.setClearColor(0, 0); const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8170, 0.76 * k)); const s = new THREE.DirectionalLight(0xffffff, 0.55 * k); s.position.set(-4, 9, 7); sc.add(s); R = {cv, r, sc, cam: new THREE.PerspectiveCamera(28, 264 / 200, 0.1, 200)}; } const key = shotQ.shift(), u = shot(R, key); shots.set(key, u); const b = sheet.querySelector(`[data-go="${key}"] .ss-i`); if (b && !b.firstChild) { const im = new Image(); im.alt = ''; im.src = u; b.append(im); } } catch (e) { console.warn(e); } setTimeout(step, 0); };
  setTimeout(step, 60);
}
const SECS = [['jardim', 'Jardim pronto'], ['chao', 'Terreno e pavimentos'], ['muros', 'Muros e portões'], ['agua', 'Piscina e água']].concat(Lib.extGroups.filter(g => g.id !== 'agua').map(g => [g.id, g.name]));
const CH = {jardim: 'Pronto', chao: 'Terreno', muros: 'Muros', agua: 'Piscina', arvores: 'Árvores', plantas: 'Plantas', estar: 'Estar', fogo: 'Cozinhar', brincar: 'Brincar', abrigos: 'Abrigos', carros: 'Carros', luz: 'Luz', util: 'Outros'};
const item = i => card3('item:' + i.id, 'library/thumbs/' + i.id + '.webp', i.name);
function openSheet(sec) {
  if (A.st) A.cancelTool(); const s = site(), pi = s && S.plotInfo(A.model); $('ssSub').textContent = pi ? 'Terreno de ' + fa(pi.area) + ' m²' + (pi.house ? ' · ' + fa(pi.free) + ' m² livres' : '') : 'Começa pelo terreno, ou deixa-nos fazer o jardim todo';
  $('ssChips').innerHTML = SECS.map(([id]) => `<button type="button" role="tab" data-sec="${id}">${CH[id]}</button>`).join(''); const inSec = id => Lib.items.filter(i => i.grp === id).map(item).join(''), g = c => `<div class="ss-g">${c}</div>`, im = k => shots.get(k) || '';
  const body = {jardim: `<div class="ss-g two">${Object.keys(G.STYLES).map(k => card3('garden:' + k, 'library/thumbs/jardim-' + k + '.webp', G.STYLES[k].name, G.STYLES[k].sub, 'big')).join('')}</div>`, chao: g(card3('plot', im('plot'), s && s.plot ? 'Novo terreno' : 'Terreno', 'desenha ou escreve') + Object.keys(S.MATS).map(k => card3('area:' + k, X.swatch(k, 180), S.MATS[k].name, '', 'mat')).join('')), muros: g(Object.keys(S.RUNS).map(k => card3('run:' + k, im('run:' + k), S.RUNS[k].name)).join('') + Object.keys(S.GATES).map(k => card3('gate:' + k, im('gate:' + k), S.GATES[k].name)).join('')), agua: g(Object.keys(S.POOLS).map(k => card3('pool:' + k, im('pool:' + k), k === 'ret' ? 'Piscina' : k === 'L' ? 'Piscina em L' : 'Piscina livre')).join('') + inSec('agua'))};
  $('ssBody').innerHTML = SECS.map(([id, n]) => `<section data-s="${id}"><h3>${esc(n)}</h3>${body[id] || g(inSec(id))}</section>`).join(''); sheet.classList.add('show'); mark(); wantShots(); $('ssBody').scrollTop = 0; if (sec) jump(sec);
}
const jump = id => { const q = $('ssBody').querySelector(`[data-s="${id}"]`); if (q) { $('ssBody').scrollTop = q.offsetTop - $('ssBody').offsetTop; mark(); } };
function mark() { const b = $('ssBody'), y = b.scrollTop + 60; let cur = 'jardim'; b.querySelectorAll('section').forEach(s => { if (s.offsetTop - b.offsetTop <= y) cur = s.dataset.s; }); $('ssChips').querySelectorAll('button').forEach(q => { const on = q.dataset.sec === cur; if (on !== q.classList.contains('on')) { q.classList.toggle('on', on); q.setAttribute('aria-selected', on); if (on) { const c = $('ssChips'); c.scrollLeft = q.offsetLeft - c.clientWidth / 2 + q.offsetWidth / 2; } } }); }
$('ssBody').addEventListener('scroll', mark, {passive: true}); $('ssChips').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) jump(b.dataset.sec); });
sheet.addEventListener('error', e => { const im = e.target; if (im.tagName === 'IMG') { const go = im.closest('[data-go]'), it = go && Lib.get(go.dataset.go.slice(5)); im.parentNode.innerHTML = it ? it.icon : ''; } }, true);
$('ssBody').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; const [k, v] = b.dataset.go.split(/:(.*)/); if (A.buzz) try { A.buzz(6); } catch (z) {}
  if (k === 'garden') garden(v); else if (k === 'plot') { shape = 'ret'; start({k: 'plot'}); } else if (k === 'area') { shape = 'ret'; start({k: 'area', mat: v}); } else if (k === 'run') start({k: 'run', kind: v}); else if (k === 'gate') start({k: 'gate', type: v}); else if (k === 'pool') start({k: 'pool', shape: v});
  else if (k === 'item') { closeSheet(); mode = null; EXT.lib.select(Lib.get(v)); if (window.SkretchLibraryUI) window.SkretchLibraryUI.used(v); A.setTool('place'); } });
EXT.onBack.push(() => { if (popEl) { closePop(); return true; } if (sheet.classList.contains('show')) { $('ssClose').click(); return true; } if (sel && A.tool === 'select' && !A.st) { if (panel !== 'main') { panel = 'main'; drawCard(); } else clearSel(); return true; } return false; });

/* ---- Jardim pronto: um só passo de anular ---- */
function garden(style, seed) {
  closeSheet(); const base = A.snapJ(); let r; try { r = G.plan(A.model, style, {seed: seed || 1 + Math.floor(Math.random() * 50)}); } catch (e) { console.warn(e); r = {ok: false, reason: 'Não consegui fazer o jardim aqui.'}; }
  if (!r.ok) { A.model = JSON.parse(base); A.rebuild(); A.toast(r.reason); return r; } sel = null; A.lastOp = null; A.commit(base); mode = null; A.setTool('select'); A.rebuild(); A.setView('iso'); const Sh = window.SkretchShell, t = 'Jardim ' + G.STYLES[style].name.toLowerCase() + ': tudo se pode mudar'; if (Sh && Sh.snack) Sh.snack(t, {label: 'Outra versão', fn: () => { A.undo(); garden(style, (seed || 1) + 7); }}, 7000); else A.toast(t); return r;
}

/* ================================================================ seleção */
let sel = null, panel = 'main', drag = null, tapP = null;
const ray = new THREE.Raycaster(), selMat = new THREE.LineBasicMaterial({color: 0x1a6fe0, depthTest: false, transparent: true}); let selL = null;
function pick(x, y) { if (!site()) return null; A.setRay(x, y); const r = A.cv.getBoundingClientRect(); ray.setFromCamera({x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1}, A.camera); const L = []; grp.traverse(o => { if (o.isMesh) L.push(o); }); const z = ray.intersectObjects(L, false)[0]; return z ? {id: z.object.userData.siteId, p: [z.point.x, z.point.y, z.point.z], dist: z.distance} : null; }
// o que está à frente ganha: paredes e móveis primeiro
function front(x, y) { const p = pick(x, y); if (!p) return null; const f = A.hitFace(x, y), i = F().pickInst ? F().pickInst(x, y) : null; if ((f && f.dist < p.dist + 0.02) || (i && i.dist < p.dist + 0.02)) return null; const q = S.find(A.model, p.id); if (q && q.kind === 'run') { const k = S.nearRun(q.o, [p.p[0], p.p[2]]), g = k && q.o.gates.find(z => z.s === k.s && k.d > z.d - 0.05 && k.d < z.d + z.w + 0.05); if (g) p.gate = g.id; } return p; }
const outline = f => { const o = f.o, v = []; const ring = (P, y, closed) => { for (let i = 0; i < P.length - (closed ? 0 : 1); i++) { const a = P[i], b = P[(i + 1) % P.length]; v.push(a[0], y, a[1], b[0], y, b[1]); } };
  if (f.kind === 'gate') { const L = S.seg(f.run, o.s), t = Math.max(f.run.t, 0.3) / 2 + 0.03, P = [[o.d, -t], [o.d + o.w, -t], [o.d + o.w, t], [o.d, t]].map(([a, b]) => [L.a[0] + L.u[0] * a + L.n[0] * b, L.a[1] + L.u[1] * a + L.n[1] * b]), H = Math.max(0.9, f.run.h) + 0.05; ring(P, 0.01, true); ring(P, H, true); P.forEach(p => v.push(p[0], 0, p[1], p[0], H, p[1])); }
  else if (f.kind === 'run') { const t = o.t / 2 + 0.02; for (const s of [1, -1]) { const P = P2.offset(o.path, o.closed, t * s); ring(P, 0.01, o.closed); ring(P, o.h + 0.01, o.closed); if (!o.closed) for (const p of [P[0], P[P.length - 1]]) v.push(p[0], 0.01, p[1], p[0], o.h + 0.01, p[1]); } }
  else ring(f.kind === 'pool' ? S.poolOuter(o) : o.poly, (o.y || 0) + 0.02, true); return v; };
function paintSel() { if (selL) { A.scene.remove(selL); selL.geometry.dispose(); selL = null; } const f = sel && S.find(A.model, sel); if (!f) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(outline(f), 3)); selL = new THREE.LineSegments(g, selMat); selL.renderOrder = 7; selL.userData.noExport = true; A.scene.add(selL); }
function select(id, p) { sel = id; panel = 'main'; tapP = p || null; if (F().clearSel) F().clearSel(); if (window.SkretchWalls) window.SkretchWalls.clear(); A.clearSel(); const sn = $('snack'); if (sn) sn.classList.remove('show'); paintSel(); drawCard(); A.req(); if (id) A.hint('Selecionado · arrasta as pegas, ou usa o menu'); A.emit('select', {site: id}); }
function clearSel() { if (!sel) return; sel = null; panel = 'main'; paintSel(); drawCard(); A.req(); }
/* uma operação = um passo de anular; o que se mexe à mão deixa de ser do «Jardim pronto» */
function edit(fn, msg, after) {
  const base = A.snapJ(), r = fn(A.model); if (!r || !r.ok) { A.model = JSON.parse(base); A.rebuild(); A.toast((r && r.reason) || 'Não consegui.'); return r; }
  if (r.id) G.own(A.model, r.id); if (sel) G.own(A.model, sel); A.lastOp = null; const s = sel, pn = panel; A.commit(base); sel = s; panel = pn; if (after) after(r); A.rebuild(); if (msg) A.toast(msg); return r;
}
EXT.downHooks.unshift((t, x, y) => {
  if (A.st || !['select', 'erase', 'move'].includes(t) || !site()) { if (t === 'select' && sel && !A.st) clearSel(); return false; }
  const p = front(x, y);
  if (t === 'select') { if (!p) { clearSel(); return false; } const id = p.gate || p.id; if (id === 'plot' && (sel || (F().selected && F().selected().length) || (window.SkretchWalls && window.SkretchWalls.selected.length))) { clearSel(); if (F().clearSel) F().clearSel(); if (window.SkretchWalls) window.SkretchWalls.clear(); return true; } select(sel === p.gate && p.gate ? p.id : id, p.p); return true; }
  if (!p) return false;
  if (t === 'erase') { if (p.id === 'plot') { A.hint('Para apagar o terreno: Selecionar → tocar nele → Apagar'); return true; } sel = null; edit(m => S.remove(m, p.gate || p.id), 'Apagado'); return true; }
  if (p.id === 'plot') return false; sel = p.gate || p.id; paintSel(); const base = A.snapJ(); A.st = {kind: 'siteMove', base, id: sel, from: p.p, delta: [0, 0], cur: null}; A.hint('Leva até ao sítio e toca'); return true;
});
A.registerTool({id: 'siteMove', label: 'Distância', anchor: () => (A.st ? A.st.from : null), up() { moveEnd(); }, value(n) { const s = A.st, l = hyp(...s.delta) || 1; s.delta = hyp(...s.delta) > 1e-6 ? s.delta.map(v => v / l * n[0]) : [n[0], 0]; moveEnd(); }});
EXT.downHooks.unshift(t => { if (t === 'move' && A.st && A.st.kind === 'siteMove') { moveEnd(); return true; } return false; });
EXT.moveHooks.unshift((t, x, y) => {
  const s = A.st; if (s && s.kind === 'siteMove') { const r = A.rayGround(A.setRay(x, y), s.from[1]); if (!r) return true; const k = A.stepAt(r); s.delta = [A.roundTo(r[0] - s.from[0], k), A.roundTo(r[2] - s.from[2], k)]; A.vlabel(fm(hyp(...s.delta))); A.chip(x, y, fm(hyp(...s.delta)) + ' m'); A.preview(() => { if (A.st !== s) return; A.model = JSON.parse(s.base); S.move(A.model, s.id, s.delta); A.rebuild({geom: true}); }); return true; }
  return false;
});
function moveEnd() { const s = A.st; A.st = null; A.chip(0, 0, ''); A.clearFx(); A.model = JSON.parse(s.base); if (hyp(...s.delta) < 1e-6) { A.rebuild(); return; } const r = S.move(A.model, s.id, s.delta); if (!r.ok) { A.model = JSON.parse(s.base); A.rebuild(); A.toast(r.reason); return; } G.own(A.model, s.id); A.lastOp = null; A.commit(s.base); A.rebuild(); A.hint('Movido'); }
addEventListener('keydown', e => { if (!sel || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); act('del'); } else if (e.key === 'Escape') clearSel(); }, true);

/* ================================================================ menu do selecionado, pegas e cotas */
const ov = h('div', 'wov siteOv'); ov.id = 'siteOv'; const card = h('div', 'wcard'); card.id = 'siteCard'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Selecionado na rua'); A.stage.append(ov, card);
[ov, card].forEach(e => ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'contextmenu'].forEach(t => e.addEventListener(t, z => { if (z.target !== ov) z.stopPropagation(); })));
const B = (a, ic, tx, cls) => `<button type="button" class="wt${cls ? ' ' + cls : ''}" data-act="${a}">${SV[ic] ? sv(SV[ic]) : ico(ic)}<span>${tx}</span></button>`, row = (a, k, v) => `<button type="button" class="wc-r" data-act="${a}"><span>${k}</span><b>${v}</b>${ico('chevr')}</button>`;
let hs = [], hidden = false;
function info(f) {
  const o = f.o; if (f.kind === 'plot') { const i = S.plotInfo(A.model); return ['Terreno', fa(i.area) + ' m²' + (i.house ? ' · casa ' + fa(i.house) + ' · livre ' + fa(i.free) : '')]; }
  if (f.kind === 'surface') { const R = P2.rectOf(o.poly), a = S.areas(A.model)[f.id] || 0; return [S.MATS[o.mat].name, (R ? fm(R.w) + ' × ' + fm(R.d) + ' m · ' : '') + fa(a) + ' m²']; }
  if (f.kind === 'run') { const i = S.runInfo(o); return [S.RUNS[o.kind].name, fm(i.len) + ' m · altura ' + fm(o.h) + (o.gates.length ? ' · ' + o.gates.length + (o.gates.length > 1 ? ' portões' : ' portão') : '')]; }
  if (f.kind === 'gate') return [S.GATES[o.type].name, fm(o.w) + ' m · em ' + S.RUNS[f.run.kind].name.toLowerCase()]; const i = S.poolInfo(o); return [o.shape === 'livre' ? 'Piscina livre' : o.shape === 'L' ? 'Piscina em L' : 'Piscina', fa(i.area) + ' m² · ' + fa(i.vol) + ' m³ de água'];
}
const opt = (act2, list, cur) => `<div class="site-o">${list.map(([v, t]) => `<button type="button" data-act="${act2}:${v}" class="${String(v) === String(cur) ? 'on' : ''}">${t}</button>`).join('')}</div>`, swM = (list, cur) => `<div class="site-m">${list.map(k => `<button type="button" data-act="mat:${k}" class="${k === cur ? 'on' : ''}"><i style="background-image:url(${X.swatch(k, 120)})"></i><span>${S.MATS[k].name}</span></button>`).join('')}</div>`, sw = (act2, L, cur) => `<div class="wc-c">${L.map(([k, c, n]) => `<button type="button" data-act="${act2}:${k}" style="--c:${c}" aria-label="${n || 'Cor ' + c}" class="${k === cur ? 'on' : ''}"></button>`).join('')}</div>`;
const WALLC = ['#ece7dc', '#ffffff', '#d9c7a7', '#c98a63', '#b9b2a6', '#8a8f96', '#7f8b74', '#4f6d7a'], WOODC = ['#ffffff', '#c9a27a', '#8b5e3c', '#5b4636', '#8a8f96', '#3a3d42', '#7f8b74', '#e9e4d8'];
function drawCard() {
  const f = sel && A.tool === 'select' && !hidden ? S.find(A.model, sel) : null; let t = '';
  if (f) {
    const o = f.o, [name, sub] = info(f), head = (a, b, back) => `<div class="wc-h">${back ? `<button type="button" class="ib" data-act="back" aria-label="Voltar">${ico('back')}</button>` : ''}<div><b>${a}</b><span>${b}</span></div><button type="button" class="ib" data-act="close" aria-label="Fechar">${ico('close')}</button></div>`, g = c => `<div class="wc-g">${c}</div>`, R = f.kind !== 'run' && f.kind !== 'gate' && P2.rectOf(o.poly), size = R ? row('W', 'Largura', fm(R.w) + ' m') + row('D', 'Fundo', fm(R.d) + ' m') : '';
    if (panel === 'mat') t = head('Pavimento', name, 1) + swM(Object.keys(S.MATS), o.mat);
    else if (panel === 'dims' && f.kind === 'surface') t = head('Medidas', sub, 1) + size + row('y', 'Altura do chão', fm(o.y * 100).replace(/,00$/, '') + ' cm') + row('rot', 'Rodar o desenho', (o.rot || 0) + '°'); else if (panel === 'dims' && f.kind === 'plot') t = head('Medidas', sub, 1) + size;
    else if (panel === 'dims' && f.kind === 'pool') t = head('Medidas', sub, 1) + size + row('cop', 'Borda', fm(o.cop * 100).replace(/,00$/, '') + ' cm') + opt('copMat', Object.entries(S.COPS), o.copMat);
    else if (panel === 'depth') t = head('Fundo da piscina', name, 1) + opt('prof', [['plana', 'Igual'], ['rampa', 'Rampa'], ['fundao', 'Fundão']], o.prof) + row('d0', o.prof === 'plana' ? 'Profundidade' : 'Parte baixa', fm(o.d0) + ' m') + (o.prof === 'plana' ? '' : row('d1', 'Parte funda', fm(o.d1) + ' m') + row('dir', 'Lado da parte baixa', ['frente', 'direita', 'trás', 'esquerda'][o.dir]));
    else if (panel === 'steps') t = head('Entrada na água', name, 1) + opt('steps', Object.entries(S.STEPS), o.steps) + row('dir', 'De que lado', ['frente', 'direita', 'trás', 'esquerda'][o.dir]); else if (panel === 'lin') t = head('Cor da piscina', name, 1) + sw('lin', Object.entries(S.LINS).map(([k, v]) => [k, v.c, v.name]), o.lin);
    else if (panel === 'kind') t = head('Tipo', name, 1) + opt('kind', Object.entries(S.RUNS).map(([k, v]) => [k, v.name]), o.kind).replace('site-o', 'site-o wide'); else if (panel === 'gkind') t = head('Tipo de portão', name, 1) + opt('type', Object.entries(S.GATES).map(([k, v]) => [k, v.name]), o.type).replace('site-o', 'site-o wide');
    else if (panel === 'h') t = head('Altura', name, 1) + opt('h', S.RUNS[o.kind].hs.map(v => [v, fm(v)]), o.h) + row('hx', 'Outra altura', fm(o.h) + ' m'); else if (panel === 'color') t = head('Cor', name, 1) + sw('c', (o.kind === 'madeira' ? WOODC : WALLC).map(c => [c, c]), o.c || (o.kind === 'madeira' ? WOODC : WALLC)[0]);
    else if (panel === 'gate') t = head('Pôr um portão', tapP ? 'no sítio onde tocaste' : 'a meio', 1) + g(B('addg:pedonal', 'open', 'Porta') + B('addg:batente', 'gate', 'Batente') + B('addg:correr', 'gate', 'Correr'));
    else if (f.kind === 'plot') t = head(name, sub) + g(B('p:mat', 'mat', 'Material') + (R ? B('p:dims', 'dims', 'Medidas') : B('corner', 'edge', 'Novo canto')) + B('garden', 'garden', 'Jardim') + B('curb', 'curb', o.curb ? 'Sem lancil' : 'Lancil') + B('del', 'trash', 'Apagar', 'dgr'));
    else if (f.kind === 'surface') t = head(name, sub) + g(B('p:mat', 'mat', 'Material') + B('p:dims', 'dims', 'Medidas') + B('curb', 'curb', o.curb ? 'Sem lancil' : 'Lancil') + B('corner', 'edge', 'Novo canto') + B('copy', 'copy', 'Copiar') + (site().surfaces.length > 1 ? B('order', 'up', site().surfaces[site().surfaces.length - 1] === o ? 'Pôr por baixo' : 'Pôr por cima') : '') + B('del', 'trash', 'Apagar', 'dgr'));
    else if (f.kind === 'run') t = head(name, sub) + g(B('p:gate', 'gate', 'Portão') + B('p:h', 'height', 'Altura') + B('p:kind', 'kind', 'Tipo') + (o.kind === 'rede' || o.kind === 'sebe' ? '' : B('p:color', 'palette', 'Cor')) + (o.closed ? '' : B('ext', 'plus', 'Continuar')) + B('corner', 'edge', 'Novo canto') + B('copy', 'copy', 'Copiar') + B('del', 'trash', 'Apagar', 'dgr'));
    else if (f.kind === 'gate') t = head(name, sub) + g(B('open', 'open', o.open ? 'Fechar' : 'Abrir') + B('gw', 'dims', 'Largura') + B('p:gkind', 'gate', 'Tipo') + B('flip', 'flip', 'Outro lado') + B('whole', 'kind', 'Muro todo') + B('del', 'trash', 'Apagar', 'dgr'));
    else t = head(name, sub) + g(B('p:dims', 'dims', 'Medidas') + B('p:depth', 'depth', 'Fundo') + B('p:steps', 'steps', 'Entrada') + B('p:lin', 'palette', 'Cor') + B('copy', 'copy', 'Copiar') + B('del', 'trash', 'Apagar', 'dgr'));
  }
  card.innerHTML = t; card.classList.toggle('show', !!t); drawHandles(f); lastPos = ''; A.req();
}
function act(a) {
  const f = S.find(A.model, sel); if (!f) return; const o = f.o, [k, v] = a.split(/:(.*)/), id = sel, setv = (x, msg) => edit(m => S.set(m, id, x), msg);
  if (k === 'close') clearSel(); else if (k === 'back') { panel = 'main'; drawCard(); } else if (k === 'p') { panel = v; drawCard(); } else if (k === 'del') { sel = null; edit(m => S.remove(m, id), 'Apagado'); } else if (k === 'mat') setv({mat: v}, S.MATS[v].name); else if (k === 'curb') setv({curb: !o.curb}, o.curb ? 'Sem lancil' : 'Com lancil'); else if (k === 'garden') openSheet('jardim');
  else if (k === 'copy') { const b = P2.box(S.ptsOf(f)); edit(m => S.duplicate(m, id, [b[2] - b[0] + 1, 0]), 'Copiado', r => { sel = r.id; }); } else if (k === 'order') edit(m => S.order(m, id, site().surfaces[site().surfaces.length - 1] !== o), 'Feito'); else if (k === 'rot') setv({rot: ((o.rot || 0) + 45) % 180});
  else if (k === 'corner') { const P = S.ptsOf(f), n = f.kind === 'run' && !o.closed ? P.length - 1 : P.length; let i = 0, L = 0; if (tapP && f.kind === 'run') i = S.nearRun(o, [tapP[0], tapP[2]]).s; else for (let j = 0; j < n; j++) { const l = hyp(P[(j + 1) % P.length][0] - P[j][0], P[(j + 1) % P.length][1] - P[j][1]); if (l > L) { L = l; i = j; } } const p = P[i], q = P[(i + 1) % P.length]; edit(m => S.addVertex(m, id, i, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]), 'Canto novo: arrasta-o'); }
  else if (k === 'W' || k === 'D') { const R = P2.rectOf(o.poly); pad(k === 'W' ? 'Largura' : 'Fundo', k === 'W' ? R.w : R.d, 0.3, 500, 'm', (m, x) => S.setSide(m, id, k === 'W' ? 0 : 1, x)); } else if (k === 'y') pad('Altura do chão', o.y * 100, 0, 60, 'cm', (m, x) => S.set(m, id, {y: x / 100}), true); else if (k === 'cop') pad('Borda', o.cop * 100, 0, 120, 'cm', (m, x) => S.set(m, id, {cop: x / 100}), true); else if (k === 'd0' || k === 'd1') pad(k === 'd0' ? 'Parte baixa' : 'Parte funda', o[k], 0.4, 3, 'm', (m, x) => S.set(m, id, {[k]: x})); else if (k === 'hx') pad('Altura', o.h, S.RUNS[o.kind].min, S.RUNS[o.kind].max, 'm', (m, x) => S.set(m, id, {h: x})); else if (k === 'gw') pad('Largura do portão', o.w, S.GATES[o.type].min, S.GATES[o.type].max, 'm', (m, x) => S.set(m, id, {w: x}));
  else if (k === 'h') { runH[o.kind] = +v; setv({h: +v}, 'Altura ' + fm(+v) + ' m'); } else if (k === 'dir') setv({dir: (o.dir + 1) % 4}); else if (['prof', 'steps', 'lin', 'copMat', 'kind', 'type', 'c'].includes(k)) setv({[k]: v}); else if (k === 'open') setv({open: !o.open}); else if (k === 'flip') setv({flip: !o.flip}); else if (k === 'whole') select(f.run.id);
  else if (k === 'addg') { const p = tapP ? S.nearRun(o, [tapP[0], tapP[2]]) : {s: 0, d: S.segLen(o, 0) / 2}; edit(m => S.addGate(m, id, p.s, p.d, v), S.GATES[v].name, r => { sel = r.id; panel = 'main'; }); } else if (k === 'ext') { const p = o.path, a = p[p.length - 1], kd = o.kind; runH[kd] = o.h; start({k: 'run', kind: kd}); A.st = {kind: 'site', pts: p.map(q => q.slice()), rect: false, press: null, cur: null, tapT: 0, id}; done(true); void a; A.hint('Toca no canto seguinte, ou arrasta a partir da ponta'); }
}
card.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
/* teclado de medidas com o resultado ao vivo */
const pb = h('div', 'wpad'); pb.id = 'sitePad'; document.body.append(pb); pb.addEventListener('pointerdown', e => e.stopPropagation());
function pad(title, val, min, max, unit, fn, plain) {
  const KP = window.MeasureKeypad; if (!KP) return; if (KP.isOpen()) KP.close(false); pb.innerHTML = `<div class="wpad-h"><b>${esc(title)}</b><button type="button" class="wpad-x">Cancelar</button></div>`; const base = A.snapJ(), id = sel, pn = panel; let ok = false, cancelled = false; pb.classList.add('show'); root.classList.add('wpadOn'); hidden = true; drawCard(); const k = plain ? 100 : 1;   // o teclado trabalha em metros
  const apply = v => { A.model = JSON.parse(base); const r = fn(A.model, v * k); if (!r.ok) A.model = JSON.parse(base); A.rebuild(); return r; };
  KP.open({host: pb, value: val / k, min: min / k, max: max / k, unit: unit === 'cm' ? 'cm' : undefined, label: title, onInput: v => { if (isFinite(v) && v * k >= min - 1e-9 && v * k <= max + 1e-9) apply(v); }, onDone: v => { if (cancelled) return; const r = apply(v); if (!r.ok) { A.toast(r.reason); return; } ok = true; G.own(A.model, id); A.lastOp = null; const s = sel; A.commit(base); sel = s; A.rebuild(); }, onClose: () => { pb.classList.remove('show'); root.classList.remove('wpadOn'); hidden = false; if (!ok) { A.model = JSON.parse(base); A.rebuild(); } sel = S.find(A.model, id) ? id : null; panel = pn; paintSel(); drawCard(); A.req(); }});
  pb.querySelector('.wpad-x').onclick = () => { cancelled = true; KP.close(false); };
}
/* ---- pegas: cantos, meio dos lados (empurrar) e medida de cada lado ---- */
function drawHandles(f) {
  hs.forEach(q => q.e.remove()); hs = []; if (!f || panel === 'mat') return; const add = (k, i, cls, lab, ic) => { const e = h('div', 'wh ' + cls, `<i>${ic || ''}</i>`); e.setAttribute('role', 'button'); e.setAttribute('aria-label', lab); e.dataset.h = k + i; ov.append(e); e.addEventListener('pointerdown', ev => startDrag(ev, k, i, e)); hs.push({k, i, e}); };
  if (f.kind === 'gate') { add('g', 0, 'wh-push', 'Arrastar o portão', sv('M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4')); return; } if (f.kind === 'pool' && f.o.shape === 'livre') { add('c', 0, 'wh-push', 'Mover a piscina', ico('move')); return; }
  const P = S.ptsOf(f), n = P.length, m = f.kind === 'run' && !f.o.closed ? n - 1 : n; if (n > 14) { add('c', 0, 'wh-push', 'Mover', ico('move')); return; } P.forEach((p, i) => add('v', i, 'wh-v', 'Canto ' + (i + 1))); if (m <= 8) for (let i = 0; i < m; i++) { if (f.kind !== 'run' || m > 1) add('s', i, 'wh-edge site-s', 'Empurrar este lado', sv(SV.push)); const e = h('button', 'wlab', `<span>${fm(hyp(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]))} m</span>`); e.type = 'button'; e.setAttribute('aria-label', 'Medida deste lado. Tocar para mudar'); e.onclick = () => { if (!A.st) pad(f.kind === 'run' ? 'Comprimento do troço' : 'Medida do lado', hyp(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]), 0.2, 500, 'm', (mm, x) => S.setSide(mm, f.id, i, x)); }; ov.append(e); hs.push({k: 'l', i, e}); }
}
let lastPos = '';
function place() {
  if (!sel || (!hs.length && !card.classList.contains('show'))) return; const f = S.find(A.model, sel); if (!f) return; const sr = A.stage.getBoundingClientRect(), at = p => { const s = A.scr(p); return {x: s.x - sr.left, y: s.y - sr.top, ok: s.ok}; }, put = (e, x, y) => { e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; }, B2 = [1e9, 1e9, -1e9, -1e9], y0 = f.kind === 'run' ? 0 : f.o.y || 0, P = f.kind === 'gate' ? null : S.ptsOf(f), n = P && P.length, cs = getComputedStyle(root), top = (parseFloat(cs.getPropertyValue('--over-px')) || 74) + 14, bot = sr.height - (root.dataset.lay === 'dock' ? parseFloat(cs.getPropertyValue('--under')) || 76 : 14) - 14, vis = q => q.ok && q.x > 8 && q.x < sr.width - 8 && q.y > top && q.y < bot; const v = outline(f); for (let i = 0; i < v.length; i += 3) { const q = at([v[i], v[i + 1], v[i + 2]]); if (!q.ok) continue; B2[0] = Math.min(B2[0], q.x); B2[1] = Math.min(B2[1], q.y); B2[2] = Math.max(B2[2], q.x); B2[3] = Math.max(B2[3], q.y); }
  hs.forEach(q => { let p, o = [0, 0]; if (q.k === 'g') { const L = S.seg(f.run, f.o.s), d = f.o.d + f.o.w / 2; p = at([L.a[0] + L.u[0] * d, Math.max(0.9, f.run.h) + 0.35, L.a[1] + L.u[1] * d]); } else if (q.k === 'c') { const b = P2.box(P); p = at([(b[0] + b[2]) / 2, y0, (b[1] + b[3]) / 2]); } else if (q.k === 'v') p = at(xyz(P[q.i], y0)); else { const a = P[q.i], c = P[(q.i + 1) % n], A1 = at(xyz(a, y0)), C1 = at(xyz(c, y0)), px1 = hyp(C1.x - A1.x, C1.y - A1.y), t = q.k === 'l' ? 0.5 : px1 > 190 ? 0.26 : 0.5; p = at([a[0] + (c[0] - a[0]) * t, y0, a[1] + (c[1] - a[1]) * t]); if (px1 < (q.k === 'l' ? 74 : 104)) p.ok = false; if (q.k === 'l' && q.i > 1 && n === 4 && f.kind !== 'run' && P2.rectOf(P)) p.ok = false; if (q.k === 'l') { const b = P2.box(P), m = at([(b[0] + b[2]) / 2, y0, (b[1] + b[3]) / 2]), l = hyp(p.x - m.x, p.y - m.y) || 1; o = n > 2 ? [(p.x - m.x) / l * 20, (p.y - m.y) / l * 20] : [0, 26]; } }
    const on = vis({ok: p.ok, x: p.x + o[0], y: p.y + o[1]}); q.e.classList.toggle('off', !on); if (on) put(q.e, p.x + o[0], p.y + o[1]); });
  if (card.classList.contains('show') && !drag) { const key = B2.map(Math.round).join() + card.innerHTML.length + sr.width; if (key !== lastPos) { lastPos = key; placeCard(B2, sr, top - 6, bot + 10); } }
}
function placeCard(b, sr, top, bot) { const w = card.offsetWidth, H = card.offsetHeight, rl = $('rail').getBoundingClientRect(), tl = $('tools').getBoundingClientRect(), left = root.dataset.lay !== 'dock' && tl.width && tl.right < sr.left + sr.width / 2 ? tl.right - sr.left + 10 : 12, cx = (b[0] + b[2]) / 2; let y; if (b[3] + 26 + H <= bot) y = b[3] + 26; else if (b[1] - 26 - H >= top) y = b[1] - 26 - H; else y = bot - H; let lim = sr.width - 12; if (y < rl.bottom - sr.top + 6 && y + H > rl.top - sr.top - 6) lim = Math.min(lim, rl.left - sr.left - 8); card.style.left = Math.round(Math.max(left, Math.min(lim - w, cx - w / 2))) + 'px'; card.style.top = Math.round(Math.max(top, y)) + 'px'; }
EXT.onFrame.push(place);
function startDrag(e, k, i, el) {
  if (drag || A.st || (e.button != null && e.button > 0)) return; e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (z) {} const f = S.find(A.model, sel); if (!f) return; const P = f.kind === 'gate' ? null : S.ptsOf(f).map(p => p.slice()), g = A.rayGround(A.setRay(e.clientX, e.clientY), 0); if (!g) return; let o = [0, 0]; if (k === 'v') { const s = A.scr(xyz(P[i], f.o.y || 0)); o = [s.x - e.clientX, s.y - e.clientY]; }
  drag = {k, i, el, pid: e.pointerId, x0: e.clientX, y0: e.clientY, o, g, P, base: A.snapJ(), id: sel, finger: e.pointerType === 'touch', moved: false, kind: f.kind, d0: f.kind === 'gate' ? f.o.d : 0}; el.classList.add('act'); el.addEventListener('pointermove', dragMove); el.addEventListener('pointerup', dragUp); el.addEventListener('pointercancel', dragCancel);
}
const block0 = EXT.block; EXT.block = () => !!(drag && drag.moved) || !!(block0 && block0());
function dragMove(e) { const d = drag; if (!d || e.pointerId !== d.pid) return; if (!d.moved) { if (hyp(e.clientX - d.x0, e.clientY - d.y0) < (d.finger ? 9 : 6)) return; d.moved = true; A.st = {kind: 'siteDrag', base: d.base}; card.classList.add('dim'); } const x = e.clientX, y = e.clientY; A.preview(() => { if (drag === d) dragTo(d, x, y); }); }
function dragTo(d, x, y) {
  A.model = JSON.parse(d.base); let r, tx = ''; A.clearFx(); const st2 = p => { const k = A.pxPerM(p); return [0.01, 0.05, 0.1].find(s => s * k >= 6) || 0.25; };
  if (d.k === 'v') { const n = d.P.length, a = d.P[(d.i - 1 + n) % n], q = snap(x + d.o[0], y + d.o[1], {finger: d.finger, ex: d.id, anchor: d.kind === 'run' && n === 2 ? d.P[1 - d.i] : null}); void a; if (!q) return; r = S.moveVertex(A.model, d.id, d.i, q.q); showDot(q); }
  else { const g = A.rayGround(A.setRay(x, y), 0); if (!g) return; const v = [g[0] - d.g[0], g[2] - d.g[2]], k = st2(g); if (d.k === 'c') r = S.move(A.model, d.id, v.map(z => A.roundTo(z, k))); else if (d.k === 'g') { const f = S.find(A.model, d.id), L = S.seg(f.run, f.o.s); r = S.setGate(A.model, d.id, {d: A.roundTo(d.d0 + v[0] * L.u[0] + v[1] * L.u[1], k)}); if (r.ok) { const z = S.find(A.model, d.id).o; tx = fm(z.d) + ' | ' + fm(L.len - z.d - z.w) + ' m'; } } else { const n = d.P.length, a = d.P[d.i], b = d.P[(d.i + 1) % n], l = hyp(b[0] - a[0], b[1] - a[1]), sg = d.kind === 'run' && !(S.find(A.model, d.id).o.closed) ? 1 : P2.areaS(d.P) < 0 ? -1 : 1, nn = [(b[1] - a[1]) / l * sg, -(b[0] - a[0]) / l * sg]; r = S.moveSide(A.model, d.id, d.i, A.roundTo(v[0] * nn[0] + v[1] * nn[1], k)); } }
  d.ok = r.ok; if (!r.ok) { A.model = d.good ? JSON.parse(d.good) : JSON.parse(d.base); } else d.good = JSON.stringify(A.model); A.rebuild({geom: true}); const f = S.find(A.model, d.id); if (!tx && f) tx = f.kind === 'run' ? fm(S.runInfo(f.o).len) + ' m' : (() => { const R = P2.rectOf(f.o.poly); return (R ? fm(R.w) + ' × ' + fm(R.d) + ' m · ' : '') + fa(P2.area(f.o.poly)) + ' m²'; })(); A.chip(x, d.finger ? y - 90 : y - 20, r.ok ? tx : r.reason);
}
function dragEnd() { const d = drag; drag = null; d.el.classList.remove('act'); d.el.removeEventListener('pointermove', dragMove); d.el.removeEventListener('pointerup', dragUp); d.el.removeEventListener('pointercancel', dragCancel); card.classList.remove('dim'); A.st = null; A.clearFx(); A.chip(0, 0, ''); return d; }
function dragUp(e) { if (!drag || e.pointerId !== drag.pid) return; if (drag.moved) A.flushPreview(); const d = dragEnd(); if (!d.moved) return; if (!d.good || d.good === d.base) { A.model = JSON.parse(d.base); A.rebuild(); return; } A.model = JSON.parse(d.good); G.own(A.model, d.id); A.lastOp = null; const s = sel; A.commit(d.base); sel = s; A.rebuild(); }
function dragCancel(e) { if (!drag || (e && e.pointerId !== drag.pid)) return; const d = dragEnd(); if (d.moved) { A.model = JSON.parse(d.base); A.rebuild(); } }
A.registerTool({id: 'siteDrag', label: 'Medida', cancel() {}});

window.SkretchSite = {open: openSheet, close: closeSheet, start, garden, select, clear: clearSel, pick, get selected() { return sel; }, get mode() { return mode; }, set shape(v) { shape = v; }, byDims, act, group: grp};
A.rebuild();
}
