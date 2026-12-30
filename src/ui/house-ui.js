/* Skretch Down v0.6 — «Casa»: pisos, telhado, escada e guardas (contrato em docs/PLANO-v0.6.md; motor em kernel/levels.js).
   Aqui só há interface: o seletor de pisos junto às vistas, o painel de cada peça com pré-visualização no próprio modelo, o cartão da peça
   selecionada e as pegas do telhado. Enquanto um painel está aberto o modelo é uma cópia rasa; «Cancelar» volta ao que estava. */
(function () {
'use strict';
const A = window.SkretchApp, K = A && A.K; if (!A || !K.levels) return;
const THREE = A.THREE, EXT = A.EXT, LV = K.levels, RF = K.roofs, SR = K.stairs, SO = K.solids, {add, sub, mul, dot, norm, dist} = K.v3;
const $ = id => document.getElementById(id), root = document.documentElement, S = window.SkretchSettings || {}, F = () => window.SkretchFeatures || {};
const h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.innerHTML = x; return e; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])), ico = n => '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const f2 = v => A.fmt(v), n0 = v => String(Math.round(v)), dec = (v, n) => v.toFixed(n).replace('.', ','), near = (a, b) => Math.abs(a - b) < 1e-3;
const snack = (t, act, ms) => { const Sh = window.SkretchShell; if (Sh && Sh.snack) Sh.snack(t, act, ms); else A.toast(t); };
const list = () => LV.list(A.model);
// escada escrita no singular/plural certo
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);

/* ================================================================ que pisos se veem
   meta.casa = {at: piso ativo, v: 'tudo' | 'corte' | 'so'}. «corte» esconde o telhado e os pisos acima; «so» deixa só um piso. */
let C = null, Cm = null;                                             // classificação do modelo atual (uma por rebuild)
const cls = () => { if (Cm !== A.model || !C) { C = LV.classify(A.model); Cm = A.model; } return C; };
const multi = () => LV.has(A.model) || !!(A.model.roofs && A.model.roofs.length);
const st0 = () => (A.model.meta && A.model.meta.casa) || {};
const atI = () => { const L = list(), s = st0(), i = L.findIndex(l => l.id === s.at); return i >= 0 ? i : Math.max(0, L.findIndex(l => l.id === LV.BASE)); };
const at = () => list()[atI()];
const mode = () => !multi() ? null : A.planMode && !(panel && panel.whole) ? (st0().v === 'so' ? 'so' : 'corte') : st0().v || 'tudo';
function setBase() { const m = mode(), b = LV.has(A.model) ? m === 'tudo' ? (LV.get(A.model, LV.BASE) || at()).y : at().y : 0; A.baseY = b; return b; }
EXT.vis = m => {
  C = null; setBase(); const md = mode(); if (!md || md === 'tudo') return null; const c = cls(), i = atI(), V = new Uint8Array(m.v.length), f = new Uint8Array(m.f.length), eM = new Map(), show = k => k === i ? 1 : k < i && md === 'corte' ? 2 : 0, ek = (a, b) => a < b ? a * 1048576 + b : b * 1048576 + a;
  m.f.forEach((g, k) => { const s = f[k] = show(c.f[k]); K.loopsOf(g).forEach(L => L.forEach((a, j) => { const b = L[(j + 1) % L.length], q = ek(a, b), o = eM.get(q); if (o === undefined || s === 1 || (s && !o)) eM.set(q, s); if (s === 1 || (s && !V[a])) V[a] = s; })); });
  const e = m.e.map(([a, b]) => { const q = eM.get(ek(a, b)); if (q !== undefined) return q; const s = show(c.byY(Math.min(m.v[a][1], m.v[b][1]))); [a, b].forEach(x => { if (s === 1 || (s && !V[x])) V[x] = s; }); return s; });
  return {f, e, v: V};
};
EXT.seg = y => { const m = mode(); return !m || m === 'tudo' || near(y, at().y); };
EXT.instVis = it => { const m = mode(); if (!m || m === 'tudo') return true; const c = cls().inst(it), i = atI(); if (c.kind === 'telhado') return m === 'corte' && c.i < i; if (m === 'so') return c.i === i || (c.kind === 'escada' && c.i === i - 1); return c.i <= i; };
EXT.instPick = id => { const it = inst(id); if (!it) return true; const c = cls().inst(it); if (c.kind === 'laje' || (panel && panel.inst === id && panel.kind !== 'stair')) return false; const m = mode(); return !m || m === 'tudo' || c.i === atI() || c.kind === 'escada' && c.i === atI() - 1; };
EXT.box = b => { (A.model.inst || []).forEach(it => { const d = A.model.defs[it.def]; if (!LV.isHouse(d) || !EXT.instVis(it)) return; const B = K.instBox(A.model, it.id); if (B) { b.expandByPoint(A.T3(B[0])); b.expandByPoint(A.T3(B[1])); } }); };
const inst = id => (A.model.inst || []).find(i => i.id === id) || null, defOf = id => { const it = inst(id); return it ? A.model.defs[it.def] : null; };

/* muda o piso ativo ou a vista. É estado do projeto, mas não é um passo de anular */
function view(p, o) {
  o = o || {}; const m = A.model, s = Object.assign({at: at().id, v: 'tudo'}, st0(), p); m.meta = Object.assign({}, m.meta, {casa: s}); if (panel) panel.base.meta = Object.assign({}, panel.base.meta, {casa: s});
  if (EXT.wallSel && EXT.wallSel()) A.clearSel(); if (!o.keep && F().clearSel) F().clearSel(); A.rebuild(); drawLv(); ghosts(); if (!panel && !A.st) A.save(); A.req();
}
// as ferramentas de dentro de casa abrem logo o corte do piso ativo
const INSIDE = new Set(['wall', 'library', 'place', 'floor', 'skirt', 'line', 'rect', 'offset', 'push']);
A.on('tool', ({tool}) => { if (!multi() || mode() !== 'tudo' || !INSIDE.has(tool) || A.planMode) return; const hid = (A.model.roofs || []).length ? 'Telhado escondido' : 'Só até ao ' + at().name; view({v: 'corte'}); snack(hid + ' para veres por dentro', {label: 'Mostrar tudo', fn: () => view({v: 'tudo'})}, 3200); });

/* ---- seletor de pisos (na coluna das vistas) ---- */
const lvBox = h('div', 'lvbox'); lvBox.setAttribute('role', 'group'); lvBox.setAttribute('aria-label', 'Pisos'); $('rail').append(lvBox);
const short = l => /^R\/C$/.test(l.name) ? 'R/C' : (l.name.match(/^(\d+\.º)/) || [])[1] || (l.name.length > 5 ? l.name.slice(0, 4) + '.' : l.name);
let lvKey = '';
function drawLv() {
  const on = multi(), md = mode(), i = atI(), L = list(), k = on ? md + i + L.map(l => l.id + l.name).join() + ((A.model.roofs || []).some(r => r.err) ? '!' : '') : ''; root.classList.toggle('hasLv', on); if (k === lvKey) return; lvKey = k; if (!on) { lvBox.innerHTML = ''; lvBox.style.display = 'none'; return; }
  lvBox.style.display = ''; lvBox.innerHTML = `<button type="button" data-lv="tudo" class="${md === 'tudo' ? 'on' : ''}" aria-pressed="${md === 'tudo'}" aria-label="Ver a casa toda, com telhado" title="Casa toda">${ico('house')}</button>` + L.map((l, j) => [l, j]).reverse().map(([l, j]) => `<button type="button" data-lv="${j}" class="${md !== 'tudo' && j === i ? 'on' + (md === 'so' ? ' so' : '') : j === i ? 'cur' : ''}" aria-pressed="${md !== 'tudo' && j === i}" aria-label="${esc(l.name)}" title="${esc(l.name)}">${esc(short(l))}</button>`).join('');
}
let lvT = 0, lvHeld = false;
lvBox.addEventListener('pointerdown', e => { const b = e.target.closest('[data-lv]'); if (!b) return; lvHeld = false; clearTimeout(lvT); if (b.dataset.lv !== 'tudo') lvT = setTimeout(() => { lvHeld = true; view({at: list()[+b.dataset.lv].id, v: 'corte'}); A.setTool('level'); }, 480); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => lvBox.addEventListener(t, () => clearTimeout(lvT)));
lvBox.addEventListener('click', e => {
  const b = e.target.closest('[data-lv]'); if (!b || lvHeld) return; const v = b.dataset.lv;
  if (v === 'tudo') { view({v: 'tudo'}); if (A.planMode) A.setView('iso'); return; }
  const l = list()[+v], same = l.id === at().id, md = mode(); if (same && md === 'corte') { view({v: 'so'}); A.toast('Só o ' + l.name + '. Toca outra vez para veres os de baixo'); } else { view({at: l.id, v: 'corte'}); if (!same || md === 'tudo') A.hint(l.name + ': o que está por cima fica escondido'); }
});

/* ---- o piso de baixo, esbatido, quando se desenha em cima ---- */
const gFill = new THREE.MeshBasicMaterial({color: 0x1a6fe0, transparent: true, opacity: 0.13, depthTest: false, depthWrite: false, side: THREE.DoubleSide}), gLine = new THREE.LineBasicMaterial({color: 0x1a6fe0, transparent: true, opacity: 0.5, depthTest: false}), gGrp = new THREE.Group(); gGrp.renderOrder = 5; A.scene.add(gGrp);
EXT.onTheme.push(v => { const c = v('--sd-3d-sel', '#1a6fe0'); gFill.color.set(c); gLine.color.set(c); });
let gKey = '';
function ghosts() {
  const i = atI(), md = mode(), on = md && md !== 'tudo' && i > 0 && !panel && (A.planMode || ['wall', 'line', 'rect'].includes(A.tool)), L = list(), k = on ? i + '|' + L[i].y : ''; const src = on ? A.model.w : null;
  if (k === gKey && ghosts.w === src) return; gKey = k; ghosts.w = src; while (gGrp.children.length) gGrp.children.pop().geometry.dispose(); if (!on) { A.req(); return; }
  const y = L[i].y + 0.015, W = LV.wallsAt(A.model, L[i - 1].y), P = [], E = []; W.forEach(s => { const Q = K.sw._, l = Math.hypot(s.bx - s.ax, s.by - s.ay) || 1, x = (s.bx - s.ax) / l, z = (s.by - s.ay) / l, [a, b] = Q.offs(s.al, s.t), q = [[s.ax, s.ay, b], [s.bx, s.by, b], [s.bx, s.by, a], [s.ax, s.ay, a]].map(([X, Y, f]) => [X - z * f, y, -(Y + x * f)]); P.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); E.push(...q[0], ...q[1], ...q[2], ...q[3]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(E, 3)); gGrp.add(new THREE.Mesh(g, gFill), new THREE.LineSegments(e, gLine)); gGrp.children.forEach(c => { c.renderOrder = 5; }); A.req();
}
let lastPlan = null;
EXT.onFrame.push(() => { if (A.planMode !== lastPlan) { lastPlan = A.planMode; if (multi()) A.preview(() => A.rebuild()); } A.grid.position.y = Math.min(A.planMode ? A.baseY : 0, A.baseY) - 0.002 + (A.planMode && A.baseY > 0 ? A.baseY : 0); placeSel(); placeHandles(); });
EXT.onRebuild.push(() => { drawLv(); ghosts(); if (!panel) drawSel(); });
A.on('tool', () => { ghosts(); drawSel(); });
// miniaturas dos projetos: sempre a casa toda
const shot0 = A.shot; A.shot = (w, hh, o) => { if (!(o && o.iso) || !mode() || mode() === 'tudo') return shot0(w, hh, o); const m = A.model, s = m.meta; try { m.meta = Object.assign({}, s, {casa: Object.assign({}, s.casa, {v: 'tudo'})}); const p = A.planMode; if (p) A.setPlan(false); A.rebuild(); const c = shot0(w, hh, o); if (p) A.setPlan(true, true); return c; } finally { m.meta = s; A.rebuild(); } };

/* ================================================================ imagens pequenas (a própria peça, em isometria) */
const pics = new Map();
function pic(key, make, o) {
  if (pics.has(key)) return pics.get(key); let url = ''; o = o || {};
  try {
    const B = make(), a = (o.ang == null ? 35 : o.ang) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), e = 0.5, ce = Math.cos(e), se = Math.sin(e), P = p => { const x = p[0] * ca - p[2] * sa, z = p[0] * sa + p[2] * ca; return [x, -(p[1] * ce - z * se), z * ce + p[1] * se]; };
    const vw = [sa * ce, se, ca * ce], lt = norm([0.35, 0.85, 0.55]), fs = []; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    B.f.forEach(f => { const n = K.newell(B, f.o); if (dot(n, vw) < 0.01) return; const q = f.o.map(i => P(B.v[i])); q.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); const c = new THREE.Color(f.c), k = 0.62 + 0.42 * Math.max(0, dot(n, lt)); fs.push({q, H: (f.h || []).map(L => L.map(i => P(B.v[i]))), z: q.reduce((s, p) => s + p[2], 0) / q.length, c: '#' + new THREE.Color(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)).getHexString(), g: f.mat === 'vidro'}); });
    fs.sort((p, q) => p.z - q.z); const pad = 0.04 * Math.max(x1 - x0, y1 - y0), w = o.w || 96, hh = o.h || 64, s = Math.min(w / (x1 - x0 + 2 * pad), hh / (y1 - y0 + 2 * pad)), ox = (w - (x1 - x0) * s) / 2 - x0 * s, oy = (hh - (y1 - y0) * s) / 2 - y0 * s, d = L => 'M' + L.map(p => (p[0] * s + ox).toFixed(1) + ' ' + (p[1] * s + oy).toFixed(1)).join('L') + 'Z';
    url = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${hh}"><g stroke-width=".45" stroke-linejoin="round">${fs.map(f => `<path d="${d(f.q)}${f.H.map(d).join('')}" fill="${f.c}" stroke="${f.c}"${f.g ? ' opacity=".55"' : ''} fill-rule="evenodd"/>`).join('')}</g></svg>`);
  } catch (e) { console.warn(e); }
  pics.set(key, url); return url;
}
const HOUSE = [[0, 0], [7, 0], [7, 4.6], [0, 4.6]];
function withWalls(B, L, y0, y1, c) { const W = SO.builder({p: {mat: 'reboco', tint: c || '#eceae4'}}); W.part('p', 'p').prism(L, y0, y1); W.end(); const n = B.v.length; return {v: [...B.v, ...W.v], f: [...B.f, ...W.f.map(f => Object.assign({}, f, {o: f.o.map(i => i + n)}))]}; }
const roofPic = (t, mat) => pic('t' + t + mat, () => withWalls(RF.build([{o: HOUSE, h: []}], {type: t, mat, gutter: false, pitch: t === 'uma' ? 28 : 55, overhang: 0.4, parapet: 0.8, ceiling: false}).def, HOUSE, -2.4, 0));
const stairPic = t => pic('e' + t, () => SR.build({type: t, rail: 'nenhum', body: t === 'caracol' ? 'central' : 'macica', H: 2.6, w: 1}).def, {ang: t === 'reta' ? -40 : 35, w: 84, h: 64});
const railPic = t => pic('g' + t, () => SR.buildGuard({pts: [[-0.9, 0], [0.9, 0]], rail: t, h: 1.1, mRail: 'zinco'}), {ang: 25, w: 84, h: 56});

/* ================================================================ painel */
const P = h('section', 'hpanel'); P.id = 'housePanel'; P.setAttribute('role', 'dialog'); P.style.display = 'none'; document.body.append(P);
['pointerdown', 'pointermove', 'pointerup', 'wheel'].forEach(t => P.addEventListener(t, e => e.stopPropagation()));
let panel = null;                                                    // {kind, base (modelo), json, spec, tab, ok, why, inst}
const light = m => Object.assign({}, m);
function openPanel(kind, o) {
  if (!(o && o.quiet) && A.tool !== kind) A.setTool(kind);          // a ferramenta fica ativa: Desfazer, Voltar e trocar de ferramenta fecham o painel
  A.st = null; const base = light(A.model); panel = Object.assign({kind, base, json: A.snapJ(), tab: 'a', ok: false, why: ''}, o); if (panel.whole === undefined) panel.whole = kind === 'roof';
  if (!panel.quiet) { root.classList.add('houseOn'); if (F().clearSel) F().clearSel(); A.clearSel(); P.style.display = 'block'; P.setAttribute('aria-label', panel.title); } drawLv(); return panel;
}
function closePanel(restore) {
  if (!panel) return; const p = panel; panel = null; root.classList.remove('houseOn'); P.style.display = 'none'; P.innerHTML = ''; hs = []; ovDraw(); if (restore) { A.model = p.base; const c = p.casa0; if (c !== undefined) { A.model.meta = Object.assign({}, A.model.meta); if (c) A.model.meta.casa = c; else delete A.model.meta.casa; } } A.st = null; A.clearFx(); A.chip(0, 0, ''); A.rebuild(); lvKey = ''; drawLv(); ghosts();
}
// pré-visualiza no próprio modelo; se não der, fica o que estava e diz porquê
function live() {
  const p = panel; if (!p) return; const m = light(p.base); let r; try { r = p.apply(m); } catch (e) { console.warn(e); r = {ok: false}; } p.ok = !!(r && r.ok !== false); p.why = p.ok ? '' : (r && r.reason) || 'Não consegui fazer isto.'; p.res = r;
  A.model = p.ok ? m : light(p.base); if (p.after) p.after(r); A.st = {kind: 'house', base: p.json, baseObj: p.base}; A.rebuild(); A.req();
}
function refresh() { if (!panel) return; live(); draw(); }
function done() {
  const p = panel; if (!p) return; if (!p.ok) { A.toast(p.why); return; } const m = A.model, msg = p.msg, json = p.json, r = p.res, then = p.then, quiet = p.quiet; panel = null; root.classList.remove('houseOn'); P.style.display = 'none'; P.innerHTML = ''; hs = []; ovDraw(); A.st = null; A.model = m; A.lastOp = null; A.commit(json); A.rebuild(); A.clearFx(); A.chip(0, 0, ''); lvKey = ''; drawLv();
  A.setTool('select'); if (then) then(r); if (r && r.id && inst(r.id) && !quiet) bring(r.id); if (msg) A.toast(typeof msg === 'function' ? msg(r) : msg); A.emit('house:done', {kind: p.kind, id: r && (r.inst || r.id)});
}
// a peça acabada de pôr fica à vista
function bring(id) { const b = boxOf([id]), c = b.getCenter(new THREE.Vector3()), q = A.scr([c.x, c.y, c.z]); if (q.ok && q.x > 50 && q.x < innerWidth - 90 && q.y > 130 && q.y < innerHeight - 330) return; b.expandByScalar(1.2); lookAt(b); }
A.registerTool({id: 'house', label: 'Medida', cancel() {}, move() {}, up() {}, release() {}, value() {}, noAim() {}});
EXT.onBack.push(() => { if (kpOpen()) { window.MeasureKeypad.close(false); return true; } if (panel) { A.setTool('select'); return true; } if (selId) { selectInst(null); return true; } return false; });

/* ---- peças do painel ---- */
const step = (k, label, val, note) => `<div class="hs"><span class="hs-l">${label}${note ? `<small data-note="${k}">${note}</small>` : ''}</span><span class="hs-c"><button type="button" data-dn="${k}" aria-label="${label}: menos">−</button><button type="button" class="hs-v" data-kp="${k}" aria-label="${label}: ${val}. Escrever">${val}</button><button type="button" data-up="${k}" aria-label="${label}: mais">+</button></span></div>`;
const two = (...x) => `<div class="h2">${x.join('')}</div>`;
const cards = (k, L, cur) => `<div class="hc" role="radiogroup">${L.map(([v, t, u]) => `<button type="button" role="radio" aria-checked="${v === cur}" class="${v === cur ? 'on' : ''}" data-set="${k}" data-v="${v}"><img src="${u}" alt="" draggable="false"><span>${t}</span></button>`).join('')}</div>`;
const sw = (k, L, cur, label) => `<div class="hw" role="radiogroup" aria-label="${label}">${label ? `<em>${label}</em>` : ''}${L.map(v => `<button type="button" role="radio" aria-checked="${v === cur}" class="${v === cur ? 'on' : ''}" data-set="${k}" data-v="${v}" aria-label="${SO.MATS[v].name}" title="${SO.MATS[v].name}" style="--c:${SO.MATS[v].c}"><i class="m-${v}"></i><span>${SO.MATS[v].name}</span></button>`).join('')}</div>`;
const seg = (k, L, cur) => `<div class="hg" role="radiogroup">${L.map(([v, t]) => `<button type="button" role="radio" aria-checked="${String(v) === String(cur)}" class="${String(v) === String(cur) ? 'on' : ''}" data-set="${k}" data-v="${v}">${t}</button>`).join('')}</div>`;
const tog = (k, t, on, ic) => `<button type="button" class="ht${on ? ' on' : ''}" role="switch" aria-checked="${!!on}" data-tog="${k}">${ic ? ico(ic) : ''}<span>${t}</span><i></i></button>`;
const act = (k, ic, t) => `<button type="button" class="ha" data-act="${k}">${ico(ic)}<span>${t}</span></button>`;
const tabs = (L, cur) => `<div class="hts" role="tablist">${L.map(([k, t]) => `<button type="button" role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>`;
const frame = (title, sub, body, ok, badge) => `<header><div><b>${title}</b><span>${sub}</span></div>${badge || ''}</header><div class="hb">${body}</div>${panel.why ? `<p class="hwy">${ico('info')}<span>${esc(panel.why)}</span></p>` : ''}<footer><button type="button" data-act="cancel">Cancelar</button><button type="button" class="pri" data-act="ok"${panel.ok ? '' : ' disabled'}>${ok}</button></footer>`;
let pH = 0;
function draw() { if (!panel || panel.quiet) return; const sc = P.querySelector('.hb'), y = sc ? sc.scrollLeft : 0; P.innerHTML = panel.html(); if (P.offsetHeight !== pH) { pH = P.offsetHeight; root.style.setProperty('--hp', pH + 'px'); } void y; P.querySelectorAll('[role=radiogroup] .on').forEach(b => { const q = b.parentNode; if (q.scrollWidth > q.clientWidth) q.scrollLeft = b.offsetLeft - q.clientWidth / 2 + b.offsetWidth / 2; }); ovDraw(); }
const kpOpen = () => window.MeasureKeypad && window.MeasureKeypad.isOpen();
P.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !panel) return; const p = panel, D = b.dataset;
  if (D.act === 'cancel') { A.setTool('select'); return; } if (D.act === 'ok') { done(); return; } if (D.act) { p.act && p.act(D.act); return; }
  if (D.tab) { p.tab = D.tab; draw(); return; }
  if (D.set) { p.set(D.set, D.v); return; } if (D.tog) { p.set(D.tog, !p.get(D.tog)); return; }
  if (D.up || D.dn) { const k = D.up || D.dn, n = p.num[k], v = n.get(), s = n.step * (D.up ? 1 : -1); n.set(Math.min(n.max, Math.max(n.min, Math.round((v + s) / n.step) * n.step))); return; }
  if (D.kp) pad(D.kp);
});
function pad(k) {
  const n = panel.num[k], KP = window.MeasureKeypad; if (!KP) return; const box = h('div', 'hkp'), t = h('div', 'hkp-h', `<b>${n.label}</b><button type="button">Cancelar</button>`); let no = false; box.append(t); P.append(box); const v0 = n.get();
  t.querySelector('button').onclick = () => { no = true; KP.close(false); };
  KP.open({host: box, value: n.unit === 'n' ? v0 : v0, min: n.min, max: n.max, label: n.label, unit: n.unit === 'm' ? undefined : n.unit === 'cm' ? 'cm' : 'm', onDone: v => { if (!no && isFinite(v)) { n.set(Math.min(n.max, Math.max(n.min, v))); } }, onClose: () => { box.remove(); draw(); }});
}

/* a câmara enquadra a caixa na parte livre por cima do painel */
function lookAt(box, dir, dur) {
  if (box.isEmpty()) return; const side = root.dataset.lay !== 'dock' && panel, r = A.stage.getBoundingClientRect(), H = r.height, free = side ? 0.84 : Math.max(0.35, (H - Math.max(0, (panel ? pH : 90) - (innerHeight - r.bottom)) - 60) / H), s = box.getBoundingSphere(new THREE.Sphere()), cam = A.camera, vf = cam.fov * Math.PI / 180, fw = side ? Math.max(0.4, (r.width - 430) / r.width) : 1, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect * fw), d = Math.max(1.2, s.radius) / Math.sin(Math.min(2 * Math.atan(Math.tan(vf / 2) * free), hf) / 2) * 0.98;
  const v = dir || cam.position.clone().sub(A.target).normalize(); if (v.y > 0.93 && !A.planMode || v.y < 0.12) v.set(1, 0.7, 1.25).normalize(); const rt = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), v).normalize(), up = new THREE.Vector3().crossVectors(v, rt).normalize(), off = (1 - free) / 2 * 2 * d * Math.tan(vf / 2) - 30 / H * d * Math.tan(vf / 2) * 2, t = s.center.clone().addScaledVector(up, side ? 0 : -off).addScaledVector(rt, (1 - fw) * d * Math.tan(vf / 2) * cam.aspect);
  A.animateTo(t.clone().addScaledVector(v, d), t, dur || 380);
}
const boxOf = ids => { const b = new THREE.Box3(); ids.forEach(id => { const B = id && K.instBox(A.model, id); if (B) { b.expandByPoint(A.T3(B[0])); b.expandByPoint(A.T3(B[1])); } }); return b; };
const wholeBox = () => A.modelBox();

/* ================================================================ Piso */
const NEWP = [['fora', 'Paredes de fora'], ['tudo', 'Igual a este'], ['nada', 'Vazio']];
const floorPic = k => pic('p' + k, () => { const o = SO.builder({b: {mat: 'reboco', tint: '#d9dce1'}, l: {mat: 'reboco', tint: '#c9cdd4'}, n: {mat: 'reboco', tint: '#8fb6ef'}}), W = [[0, 6, 0, 0.3], [0, 6, 3.7, 4], [0, 0.3, 0, 4], [5.7, 6, 0, 4]], up = k === 'baixo' ? -1 : 1, y = up > 0 ? 2.5 : -2.5; W.forEach((w, i) => o.part('b' + i, 'b').box(...w, 0, 2.2)); o.part('l', 'l').box(0, 6, 0, 4, up > 0 ? 2.2 : -0.3, up > 0 ? 2.5 : 0); if (k !== 'nada') W.forEach((w, i) => o.part('n' + i, 'n').box(...w, y, y + 2.2)); if (k === 'tudo') { o.part('m', 'n').box(2.6, 2.8, 0, 4, y, y + 2.2); o.part('q', 'n').box(2.8, 6, 2, 2.2, y, y + 2.2); } o.end(); return o; });
function levelPanel(add0) {
  const p = openPanel('level', {title: 'Pisos', casa0: st0().at ? st0() : null, mode: add0 || null, spec: {copy: 'fora', where: 'cima', windows: true}, whole: false});
  const L0 = LV.list(p.base);
  p.apply = m => {
    if (!p.mode) return {ok: true}; const o = p.spec, r = LV.add(m, {where: o.where, copy: o.copy, windows: o.windows && o.copy !== 'nada'}); if (r.ok) { m.meta = Object.assign({}, m.meta, {casa: {at: r.id, v: 'corte'}}); }
    return r;
  };
  p.msg = r => p.mode && r.id ? LV.get(A.model, r.id).name + ' acrescentado' : '';
  p.get = k => p.spec[k];
  p.set = (k, v) => { p.spec[k] = v; if (k === 'where' && v === 'baixo' && p.spec.copy === 'tudo') p.spec.copy = 'fora'; refresh(); };
  p.num = {};
  L0.forEach(l => { p.num['h' + l.id] = {label: 'Altura das paredes · ' + l.name, unit: 'm', min: 1.8, max: 6, step: 0.05, get: () => (LV.get(p.base, l.id) || l).h, set: v => edit(m => LV.set(m, l.id, {h: v}), l.name + ': ' + f2(v) + ' m de altura')}; });
  p.num.t = {label: 'Espessura da laje', unit: 'cm', min: 0.1, max: 0.8, step: 0.01, get: () => (LV.get(p.base, p.sel) || {}).t || LV.T, set: v => edit(m => LV.set(m, p.sel, {t: v}), 'Laje com ' + dec(v * 100, 0) + ' cm')};
  // mudar um piso que já existe é logo um passo de anular; o painel continua aberto
  function edit(fn, msg) { const s = p.sel, m = light(p.base), j = p.json; const r = fn(m); if (!r.ok) { if (r.needsConfirm) A.toast('Há paredes mudadas à mão neste piso: muda a altura nelas'); else A.toast(r.reason); return; } A.st = null; panel = null; A.model = m; A.lastOp = null; A.commit(j); A.rebuild(); levelPanel(null); panel.sel = s; draw(); A.toast(msg); }
  p.edit = edit;
  p.act = a => {
    const [k, id] = a.split(':');
    if (k === 'new') { p.mode = 'new'; p.spec.where = id || 'cima'; live(); draw(); lookAt(wholeBox()); return; }
    if (k === 'back') { p.mode = null; refresh(); return; }
    if (k === 'sel') { p.sel = p.sel === id ? null : id; if (id !== at().id || mode() === 'tudo') view({at: id, v: 'corte'}); live(); draw(); return; }
    if (k === 'del') { const l = LV.get(p.base, id); p.sel = null; edit(m => LV.remove(m, id), l.name + ' apagado'); return; }
    if (k === 'slab') { const l = LV.get(p.base, id); edit(m => LV.set(m, id, {slab: l.slab === false}), l.slab === false ? 'Laje de volta' : 'Sem laje'); return; }
    if (k === 'void') { const l = LV.get(p.base, id); if ((l.voids || []).length) edit(m => LV.set(m, id, {voids: []}), 'Vão fechado'); else { closePanel(true); view({at: id, v: 'corte'}); A.setTool('void'); } return; }
    if (k === 'eye') { const l = LV.get(p.base, id), so = mode() === 'so' && at().id === id; view({at: id, v: so ? 'tudo' : 'so'}); live(); draw(); A.toast(so ? 'Casa toda' : 'Só o ' + l.name); return; }
    if (k === 'name') rename(id);
  };
  function rename(id) { const l = LV.get(p.base, id), q = h('form', 'hren', `<input value="${esc(l.name)}" maxlength="24" aria-label="Nome do piso" enterkeyhint="done"><button type="submit">Guardar</button>`); P.querySelector('footer').replaceWith(q); const i = q.querySelector('input'); i.focus(); i.select(); q.onsubmit = e => { e.preventDefault(); const n = i.value.trim(); if (n && n !== l.name) edit(m => LV.set(m, id, {name: n}), 'Piso «' + n + '»'); else draw(); }; }
  p.html = () => {
    if (p.mode) { const o = p.spec, b = o.where === 'baixo'; return frame(b ? 'Piso por baixo' : 'Piso novo', b ? 'A cave cresce para baixo do R/C' : 'Assenta numa laje de ' + dec(LV.T * 100, 0) + ' cm', cards('copy', (b ? NEWP.filter(x => x[0] !== 'tudo') : NEWP).map(([k, t]) => [k, t, floorPic(b && k === 'fora' ? 'baixo' : k)]), o.copy) + `<div class="hrow">${seg('where', [['cima', 'Por cima'], ['baixo', 'Por baixo (cave)']], o.where)}</div>` + (o.copy !== 'nada' ? tog('windows', o.copy === 'tudo' ? 'Trazer portas e janelas' : 'Trazer as janelas', o.windows, 'copy') : ''), 'Acrescentar'); }
    const L = LV.list(p.base), R = K.sw.rooms(p.base), rf = new Set((p.base.roofs || []).map(r => r.level)), rows = L.slice().reverse().map(l => { const a = R.filter(r => near(r.y, l.y)).reduce((s, r) => s + r.area, 0), on = p.sel === l.id; return `<div class="hl${on ? ' on' : ''}${l.id === at().id && mode() !== 'tudo' ? ' cur' : ''}"><button type="button" class="hl-m" data-act="sel:${l.id}" aria-expanded="${on}"><b>${esc(l.name)}</b><span>${l.y > 0 ? '+' : l.y < 0 ? '−' : '±'}${f2(Math.abs(l.y))} · ${a > 0.1 ? dec(a, 0) + ' m²' : 'sem divisões'}${rf.has(l.id) ? ' · telhado' : ''}</span>${ico('chev')}</button>${on ? `<div class="hl-x">${L.indexOf(l) ? two(step('h' + l.id, 'Paredes', f2(l.h) + ' m'), step('t', 'Laje', dec(l.t * 100, 0) + ' cm')) : step('h' + l.id, 'Paredes', f2(l.h) + ' m')}<div class="hacts">${act('eye:' + l.id, 'eye', 'Isolar')}${act('name:' + l.id, 'text', 'Nome')}${L.indexOf(l) ? act('slab:' + l.id, 'layers', l.slab === false ? 'Pôr laje' : 'Tirar laje') + act('void:' + l.id, 'rect', (l.voids || []).length ? 'Tapar vão' : 'Abrir vão') : ''}${l.id !== LV.BASE ? act('del:' + l.id, 'trash', 'Apagar') : ''}</div></div>` : ''}</div>`; }).join('');
    return `<header><div><b>Pisos</b><span>${plural(L.length, 'piso', 'pisos')} · toca num para o editar</span></div><button type="button" class="ib" data-act="cancel" aria-label="Fechar">${ico('close')}</button></header><div class="hb hls">${rows}</div><footer><button type="button" data-act="new:baixo">${ico('plus')}Cave</button><button type="button" class="pri" data-act="new:cima">${ico('plus')}Acrescentar piso</button></footer>`;
  };
  live(); draw(); lookAt(wholeBox()); return p;
}
/* vão na laje (pé-direito duplo, claraboia): um retângulo arrastado no chão do piso */
let vo = null; const voRect = (a, b) => [[a[0], a[2]], [b[0], a[2]], [b[0], b[2]], [a[0], b[2]]];
A.registerTool({id: 'void', hint: 'Arrasta um retângulo no chão, de canto a canto', noAim() {},
  cancel() { vo = null; A.clearFx(); }, move(x, y, pressed) { if (!vo || !pressed) return; const g = A.rayGround(A.setRay(x, y), vo.y); if (!g) return; vo.b = g.map((v, i) => i === 1 ? v : A.roundTo(v, 0.05)); A.clearFx(); const R = voRect(vo.a, vo.b); A.fxLine(R.map(p => [p[0], vo.y + 0.01, p[1]]), null, 0x1a6fe0, false, true); A.chip(x, y - 70, f2(Math.abs(vo.b[0] - vo.a[0])) + ' × ' + f2(Math.abs(vo.b[2] - vo.a[2])) + ' m'); A.req(); },
  down(x, y) { const l = at(), g = A.rayGround(A.setRay(x, y), l.y); if (!g) return; const a = g.map((v, i) => i === 1 ? v : A.roundTo(v, 0.05)); vo = {a, b: a, y: l.y, id: l.id}; A.st = {kind: 'void'}; },
  release() { const v = vo; vo = null; A.st = null; A.clearFx(); A.chip(0, 0, ''); if (!v || Math.abs(v.b[0] - v.a[0]) < 0.3 || Math.abs(v.b[2] - v.a[2]) < 0.3) { A.hint('Arrasta mais longe: o vão tem de ter pelo menos 30 cm'); return; } const j = A.snapJ(), m = light(A.model), l = LV.get(m, v.id), r = LV.set(m, v.id, {voids: [...(l.voids || []), voRect(v.a, v.b).map(p => p.map(r3))]}); if (!r.ok) { A.toast(r.reason); return; } A.model = m; A.lastOp = null; A.commit(j); A.rebuild(); A.setTool('select'); A.toast('Vão aberto, com guarda à volta'); }});
const hasWalls = () => { const l = at(); return A.model.w && LV.outlines(A.model, l.y).length > 0; };
A.registerTool({id: 'level', hint: 'Acrescenta pisos e muda-lhes a altura', activate() { setTimeout(() => { if (A.tool !== 'level' || panel) return; if (LV.has(A.model)) levelPanel(); else if (hasWalls()) levelPanel('new'); else { needWalls(); } }, 0); }, cancel() { closePanel(true); }, down() {}, move() {}});
function needWalls() { A.toast('Desenha primeiro as paredes da casa: fecha-as à volta'); A.setTool('wall'); }

/* ================================================================ Telhado */
const ROOF_MATS = ['telha', 'telha-preta', 'ardosia', 'zinco'];
const topRoofLevel = () => { const L = list(), i = atI(); if (mode() !== 'tudo' && mode()) for (const j of [i, L.length - 1]) if (LV.roofAreas(A.model, j).length) return L[j].id; for (let j = L.length - 1; j >= 0; j--) if (LV.roofAreas(A.model, j).length) return L[j].id; return null; };
function roofPanel(level, o) {
  const r0 = LV.roofOf(A.model, level), s0 = r0 ? LV.specOf(r0) : {type: 'quatro', pitch: 45, overhang: 0.5, mat: 'telha'};
  const p = openPanel('roof', {title: 'Telhado', level, spec: s0, inst: r0 && r0.inst, edit: !!r0, casa0: st0().at ? st0() : null, quiet: !!(o && o.quiet), whole: true}); if (o && o.tab) p.tab = o.tab;
  p.apply = m => { m.meta = Object.assign({}, m.meta, {casa: {at: st0().at || at().id, v: 'tudo'}}); const s = Object.assign({}, p.spec); ['sides', 'axis', 'skylights', 'chimneys'].forEach(k => { if (!(k in s)) s[k] = undefined; }); return LV.setRoof(m, p.level, s); };
  p.after = r => { p.inst = p.ok ? r.inst : null; };
  const full = () => RF.fill(p.spec), N = (k, label, unit, st, note) => ({label, unit, min: RF.LIMITS[k][0] * (unit === 'n' ? 1 : 1), max: RF.LIMITS[k][1], step: st, get: () => full()[k], set: v => { p.spec[k] = Math.round(v * 1000) / 1000; refresh(); }});
  p.num = {pitch: N('pitch', 'Inclinação (%)', 'n', 5), overhang: N('overhang', 'Beiral', 'm', 0.05), t: N('t', 'Espessura do telhado', 'cm', 0.01), parapet: N('parapet', 'Platibanda', 'm', 0.05), brk: N('brk', 'Largura da água de baixo', 'm', 0.1)};
  p.num.pitch.min = 5; p.num.pitch.max = 150;
  p.get = k => k === 'chimney' ? (p.spec.chimneys || []).length > 0 : full()[k];
  p.set = (k, v) => { if (k === 'type') { p.spec.type = v; delete p.spec.sides; if (v === 'uma' && !(p.spec.pitch <= 40)) p.spec.pitch = 20; else if (v !== 'uma' && v !== 'plano' && p.spec.pitch < 30) p.spec.pitch = 45; } else if (k === 'deg') { p.deg = v === 'deg'; draw(); return; } else p.spec[k] = v; refresh(); };
  p.act = a => {
    if (a === 'turn') { const g = full().axis; if (p.spec.type === 'uma') p.spec.axis = (((g == null ? curDown() : g) + 90) % 360); else p.spec.axis = g == null ? (axisNow() + 90) % 180 : (g + 90) % 180; delete p.spec.sides; refresh(); return; }
    if (a.startsWith('side:')) { const k = a.slice(5), m = kinds(); p.spec.sides = Object.assign({}, p.spec.sides, {[k]: m[k] === 'empena' ? 'agua' : 'empena'}); p.spec.sides = Object.assign(m, p.spec.sides); p.spec.type = p.spec.type === 'mansarda' ? 'mansarda' : 'quatro'; refresh(); return; }
    if (a === 'win' || a === 'chi') { const l = a === 'win' ? 'skylights' : 'chimneys', q = spot(a); if (!q) { A.toast('Não há espaço para mais'); return; } p.spec[l] = [...(p.spec[l] || []), q]; refresh(); return; }
    if (a === 'win-' || a === 'chi-') { const l = a[0] === 'w' ? 'skylights' : 'chimneys'; p.spec[l] = (p.spec[l] || []).slice(0, -1); refresh(); }
  };
  const areaNow = () => { const m = p.base, L = LV.list(m), i = L.findIndex(l => l.id === p.level); return LV.roofAreas(m, i); };
  const surf = () => { const a = areaNow()[0]; try { return a && RF.surface(a, full()); } catch (e) { return null; } };
  const axisNow = () => { const s = surf(); if (!s || !s.sk) return 0; let b = null; s.faces.forEach(f => { const l = Math.abs(SO.area(f.p)); if (!b || l > b.l) b = {l, u: f.up}; }); return ((Math.atan2(-b.u[0], b.u[1]) * 180 / Math.PI) + 180) % 180; };
  const curDown = () => { const s = surf(); return s && s.down ? Math.atan2(s.down[1], s.down[0]) * 180 / Math.PI : 0; };
  const kinds = () => { const s = surf(), o = {}; if (s) s.all.forEach((Q, k) => Q.forEach((_, i) => { if (s.kinds[k][i] === 'livre') o[k + ':' + i] = s.gab[k].has(i) ? 'empena' : 'agua'; })); return o; };
  // sítio livre para uma janela de telhado (a meio da maior água) ou chaminé (perto da cumeeira)
  function spot(a) {
    const s = surf(); if (!s) { const q = areaNow()[0]; if (!q || a === 'win') return null; const x = q.o.map(v => v[0]), y = q.o.map(v => v[1]); return {x: Math.min(...x) + 1 + (p.spec.chimneys || []).length * 1.5, y: Math.min(...y) + 1, w: 0.6, d: 0.45}; }
    const busy = [...(p.spec.skylights || []), ...(p.spec.chimneys || [])], cv = norm([A.camera.position.x - A.target.x, 0, A.camera.position.z - A.target.z]), rk = f => Math.abs(SO.area(f.p)) * (1.15 + (-f.up[0] * cv[0] + f.up[1] * cv[2])), F0 = s.faces.filter(f => a !== 'win' || f.tan < 1.5).slice().sort((q, w) => rk(w) - rk(q)), W0 = s.L;
    for (const f of F0) { const T = [-f.up[1], f.up[0]], c = K.interiorPoint(f.p.map(q => [q[0], q[1]]), f.h.map(z => z.map(q => [q[0], q[1]]))), xs = f.p.map(q => (q[0]) * T[0] + q[1] * T[1]), ys = f.p.map(q => q[0] * f.up[0] + q[1] * f.up[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); void c;
      for (const v of a === 'win' ? [0.45, 0.35, 0.55] : [0.7, 0.6, 0.8]) for (const u of a === 'win' ? [0.5, 0.35, 0.65, 0.22, 0.78, 0.12, 0.88] : [0.25, 0.75, 0.4, 0.6]) { const X = x0 + (x1 - x0) * u, Y = y0 + (y1 - y0) * v, q = {x: T[0] * X + f.up[0] * Y, y: T[1] * X + f.up[1] * Y}, k = a === 'win' ? 0.95 : 0.55; if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([m, n]) => SO.inPoly([q.x + T[0] * m * k * 0.7 + f.up[0] * n * k, q.y + T[1] * m * k * 0.7 + f.up[1] * n * k], f.p)) || !SO.inPoly([q.x, q.y], W0) || busy.some(b => Math.hypot(b.x - q.x, b.y - q.y) < 1.3)) continue; return a === 'win' ? {x: r3(q.x), y: r3(q.y), w: 0.78, l: 1.18} : {x: r3(q.x), y: r3(q.y), w: 0.6, d: 0.45}; } }
    return null;
  }
  // esquema dos lados: azul = água, laranja = empena
  const sidesSvg = () => { const s = surf(); if (!s) return ''; const all = s.all, X = all[0].map(q => q[0]), Y = all[0].map(q => q[1]), x0 = Math.min(...X), y1 = Math.max(...Y), k = Math.min(150 / (Math.max(...X) - x0), 76 / (y1 - Math.min(...Y))), q = v => [((v[0] - x0) * k + 14).toFixed(1), ((y1 - v[1]) * k + 12).toFixed(1)], w = (Math.max(...X) - x0) * k + 28, hh = (y1 - Math.min(...Y)) * k + 24; let o = `<svg class="hsd" viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}">`; s.faces.forEach(f => { o += `<path d="M${f.p.map(v => q(v).join(' ')).join('L')}Z" class="f"/>`; }); all.forEach((Q, i) => Q.forEach((a, j) => { const b = Q[(j + 1) % Q.length], A1 = q(a), B1 = q(b), wall = s.kinds[i][j] !== 'livre', g = s.gab[i].has(j); o += `<path d="M${A1.join(' ')}L${B1.join(' ')}" class="${wall ? 'w' : g ? 'g' : 'a'}"/>`; if (!wall) o += `<path d="M${A1.join(' ')}L${B1.join(' ')}" class="hit" data-side="${i}:${j}"/>`; })); return o + '</svg>'; };
  p.html = () => {
    const s = full(), I = p.ok && p.res.info || {}, type = s.type, flat = type === 'plano', deg = Math.atan(s.pitch / 100) * 180 / Math.PI, sub = p.ok ? `${dec(I.area || 0, 0)} m²${flat ? '' : ' · ' + plural(I.planes, 'água', 'águas') + ' · cumeeira a ' + dec((I.ridge || 0) + topY(), 2) + ' m'}` : 'Assenta nas paredes';
    let b = cards('type', RF.TYPES.map(([k, t]) => [k, t.replace('Uma', '1').replace('Duas', '2').replace('Quatro', '4'), roofPic(k, s.mat)]), type) + tabs([['a', 'Medidas'], ['b', flat ? 'Lados' : 'Lados'], ['c', 'Janelas e chaminé']].filter(t => !(flat && t[0] === 'b')), p.tab);
    if (p.tab === 'a' || flat && p.tab === 'b') b += flat ? two(step('parapet', 'Platibanda', f2(s.parapet) + ' m'), step('t', 'Laje', dec(s.t * 100, 0) + ' cm')) : two(step('pitch', 'Inclinação', dec(s.pitch, 0) + ' %', dec(deg, 1) + '°'), step('overhang', 'Beiral', f2(s.overhang) + ' m', I.reduced ? 'encolhido' : '')) + sw('mat', ROOF_MATS, s.mat, '');
    else if (p.tab === 'b') b += type === 'uma' ? `<div class="hrow">${act('turn', 'rotate', 'Virar a água para outro lado')}</div>` : `<div class="hsides">${sidesSvg()}<div><p><i class="a"></i>água <i class="g"></i>empena</p><small>Toca num lado para trocar</small>${act('turn', 'rotate', 'Rodar cumeeira')}</div></div>`;
    else { const w = (s.skylights || []).length, c = (s.chimneys || []).length; b += (flat ? '' : `<div class="hs"><span class="hs-l">Janela de telhado<small>78 × 118 cm</small></span><span class="hs-c"><button type="button" data-act="win-" aria-label="Tirar janela"${w ? '' : ' disabled'}>−</button><b>${w}</b><button type="button" data-act="win" aria-label="Pôr janela">+</button></span></div>`) + `<div class="hs"><span class="hs-l">Chaminé<small>passa acima da cumeeira</small></span><span class="hs-c"><button type="button" data-act="chi-" aria-label="Tirar chaminé"${c ? '' : ' disabled'}>−</button><b>${c}</b><button type="button" data-act="chi" aria-label="Pôr chaminé">+</button></span></div>` + tog('gutter', 'Caleiras e tubos de queda', s.gutter); }
    return frame('Telhado', sub, b, p.edit ? 'Guardar' : 'Criar telhado', `<button type="button" class="hbx" data-act="cancel" aria-label="Fechar">${ico('close')}</button>`);
  };
  P.onpointerdown = e => { const t = e.target.closest && e.target.closest('[data-side]'); if (t && panel) panel.act && panel.act('side:' + t.dataset.side); };
  p.msg = p.edit ? 'Telhado mudado' : 'Telhado feito'; p.then = r => { selectInst(r.inst); };
  if (p.quiet) return p; live(); draw(); lookAt(wholeBox()); return p;
}
const r3 = v => Math.round(v * 1000) / 1000, topY = () => { const it = panel && inst(panel.inst); return it ? it.T[13] : 0; };
A.registerTool({id: 'roof', hint: 'Escolhe a forma: o telhado assenta nas paredes', activate() { setTimeout(() => { if (A.tool !== 'roof' || panel) return; const l = topRoofLevel(); if (l) roofPanel(l); else needWalls(); }, 0); }, cancel() { closePanel(true); }, down(x, y) { roofTap(x, y); }, move() {}});
// tocar numa água com o painel aberto muda o acabamento de ponto de vista: nada. Tocar numa parede troca água ↔ empena
function roofTap() {}

/* ================================================================ Escada */
const RAILS = SR.RAILS;
function stairPanel(id) {
  const it = id && inst(id), p = openPanel('stair', {title: 'Escada', inst: id || null, edit: !!id, casa0: st0().at ? st0() : null, spec: it ? Object.assign({}, strip(A.model.defs[it.def].params)) : {type: 'u', w: 0.9, rail: 'barras'}, T: it ? it.T.slice() : null, whole: false}); let L = LV.list(p.base), i = it ? LV.levelOfY(L, it.T[13]) : atI(); const free = j => !(p.base.inst || []).some(q => (p.base.defs[q.def] || {}).gen === 'casa-escada' && LV.levelOfY(L, q.T[13]) === j); if (!it && i === L.length - 1 && i > 0 && (free(i - 1) || mode() === 'tudo')) i--; p.lv = L[i].id; p.addUp = !it && !L[i + 1];
  p.apply = m => {
    if (p.addUp && !LV.list(m)[LV.list(m).findIndex(l => l.id === p.lv) + 1]) { const r = LV.add(m, {copy: 'fora', windows: true}); if (!r.ok) return r; }
    const LL = LV.list(m), k = LL.findIndex(l => l.id === p.lv); m.meta = Object.assign({}, m.meta, {casa: {at: p.see === 'cima' && LL[k + 1] ? LL[k + 1].id : LL[k].id, v: 'corte'}});
    if (!p.T || p.auto) { const f = LV.fitStair(m, k, Object.assign({}, p.spec), p.room); if (f) { p.T = f.T; p.spec.flip = f.flip; p.auto = false; p.sc = f.sc; } else if (!p.T) { const R = K.sw.rooms(m).find(r => near(r.y, LL[k].y)); if (!R) return {ok: false, reason: 'Fecha primeiro as paredes da casa.'}; p.T = K.M4.translation(R.center[0], LL[k].y, R.center[1]); p.auto = false; } }
    p.T[13] = LL[k].y; const r = LV.put(m, 'escada', p.spec, p.T, p.edit ? id : null); return r;
  };
  p.after = r => { p.inst = p.ok ? r.id : null; p.chk = p.ok ? LV.check(A.model, r.id) : null; };
  const c = () => p.chk ? p.chk.plan : null;
  p.num = {
    w: {label: 'Largura', unit: 'm', min: 0.6, max: 2.5, step: 0.05, get: () => SR.fill(p.spec).w, set: v => { p.spec.w = r3(v); again(); }},
    n: {label: 'Degraus', unit: 'n', min: 3, max: 40, step: 1, get: () => c() ? c().n : 17, set: v => { p.spec.n = Math.round(v); delete p.spec.tread; again(); }},
    tread: {label: 'Cobertor (fundo do degrau)', unit: 'cm', min: 0.2, max: 0.4, step: 0.005, get: () => c() ? c().C : 0.28, set: v => { p.spec.tread = r3(v); again(); }},
    railH: {label: 'Altura da guarda', unit: 'm', min: 0.8, max: 1.3, step: 0.05, get: () => SR.fill(p.spec).railH, set: v => { p.spec.railH = r3(v); refresh(); }}
  };
  function again() { if (!p.moved && !p.edit) p.auto = true; refresh(); }
  p.get = k => SR.fill(p.spec)[k]; p.set = (k, v) => { p.spec[k] = v; if (k === 'type') { delete p.spec.n; delete p.spec.tread; if (v === 'caracol' && p.spec.body === 'macica') p.spec.body = 'central'; else if (v !== 'caracol' && p.spec.body === 'central' && !p.spec.keepBody) p.spec.body = 'macica'; again(); follow(); return; } refresh(); };
  // a escada mudou de sítio para fora da parte à vista: a câmara vai ter com ela
  function follow() { if (!p.inst) return; const b = boxOf([p.inst]).getCenter(new THREE.Vector3()), q = A.scr([b.x, b.y, b.z]); if (!q.ok || q.x < 60 || q.x > innerWidth - 60 || q.y < 110 || q.y > innerHeight - pH - 50) lookStair(); }
  p.act = a => {
    if (a === 'rot') { p.moved = true; const q = p.T.slice(); q[12] = q[14] = q[13] = 0; const R = K.M4.multiply(K.M4.rotationY(Math.PI / 2), q); R[12] = p.T[12]; R[13] = p.T[13]; R[14] = p.T[14]; p.T = K.M4.clean(R); refresh(); }
    if (a === 'flip') { p.moved = true; p.spec.flip = !p.spec.flip; refresh(); } if (a === 'fix') { p.spec.w = Math.max(0.9, SR.fill(p.spec).w); delete p.spec.n; delete p.spec.tread; p.spec.railH = Math.max(1, SR.fill(p.spec).railH); if (p.spec.rail === 'nenhum') p.spec.rail = 'barras'; delete p.spec.head; again(); }
    if (a === 'see') { p.see = p.see === 'cima' ? null : 'cima'; refresh(); }
  };
  p.html = () => {
    const s = SR.fill(p.spec), q = p.chk, l = q && q.plan, bad = q ? q.rules.filter(r => r.ok === false) : [], tip = q ? q.rules.filter(r => r.ok === null) : [], B = l ? l.B * 100 : 63, pos = Math.max(0, Math.min(100, (B - 57) / 11 * 100));
    let b = cards('type', SR.TYPES.map(([k, t]) => [k, t.replace(', em leque', ' leque'), stairPic(k)]), s.type) + tabs([['a', 'Medidas'], ['b', 'Conforto'], ['c', 'Aspeto'], ['d', 'Guarda']], p.tab);
    if (p.tab === 'a') b += step('w', 'Largura', f2(s.w) + ' m') + `<div class="hacts">${act('rot', 'rotate', 'Rodar 90°')}${act('flip', 'flip', 'Espelhar')}${act('see', 'eye', p.see === 'cima' ? 'Ver em baixo' : 'Ver em cima')}</div><p class="hnt">Arrasta a escada na casa para outra parede.</p>`;
    else if (p.tab === 'b') b += `<div class="hcf"><div><b>${dec(B, 1)}</b><span>cm · 2E + C</span><em class="${B >= 60 && B <= 65 ? 'ok' : 'no'}">${q ? q.comfort : ''}</em></div><div class="hbar"><i style="left:${pos}%"></i></div></div>` + two(step('n', 'Degraus', l ? n0(l.n) : '—'), step('tread', 'Cobertor', l ? dec(l.C * 100, 1) + ' cm' : '—')) + `<ul class="hru">${(q ? q.rules : []).filter(r => !/^2E/.test(r.text)).map(r => `<li class="${r.ok === false ? 'no' : r.ok ? 'ok' : 'tip'}">${ico(r.ok ? 'check' : 'info')}<span>${esc(r.text)}</span><small>${esc(r.ref)}</small></li>`).join('')}</ul><p class="hnt">${SR.NOTE}</p>`;
    else if (p.tab === 'c') b += seg('body', s.type === 'caracol' ? SR.BODIES.filter(z => z[0] !== 'laterais').map(z => z[0] === 'central' ? ['central', 'Leve'] : z) : SR.BODIES, s.body) + sw('mStep', ['carvalho', 'nogueira', 'marmore', 'betao'], s.mStep, 'Degraus') + sw('mBody', ['reboco', 'betao', 'carvalho', 'metal-preto'], s.mBody, 'Estrutura') + (s.body !== 'macica' && s.type !== 'caracol' ? tog('risers', 'Espelhos fechados', s.risers) : '');
    else b += cards('rail', RAILS.map(([k, t]) => [k, t, k === 'nenhum' ? '' : railPic(k)]), s.rail) + sw('mRail', ['metal-preto', 'inox', 'carvalho', 'tinta-branca'], s.mRail, 'Material') + seg('side', [['auto', 'Onde falta parede'], ['esq', 'Esq.'], ['dir', 'Dir.'], ['ambos', 'Ambos']], s.side);
    const sub = l ? `${l.n} × ${dec(l.E * 100, 1)} cm · ${dec(l.w, 2)} × ${dec(l.d, 2)} m` : 'Do ' + L[i].name + ' para cima', note = q && q.notes[0];
    return frame('Escada', sub, b + (bad.length && p.tab !== 'b' ? `<button type="button" class="hfix" data-act="fix">${ico('info')}<span>${esc(bad[0].text)}</span><b>Corrigir</b></button>` : '') + (p.addUp && p.tab === 'a' ? `<p class="hnt">Cria também o piso de cima, com as paredes de fora.</p>` : note && p.tab === 'a' ? `<p class="hnt">${esc(note)}</p>` : ''), p.edit ? 'Guardar' : 'Colocar escada', q ? `<span class="hbd ${bad.length ? 'no' : 'ok'}">${ico(bad.length ? 'info' : 'check')}${bad.length ? plural(bad.length, 'aviso', 'avisos') : 'Regras ok'}</span>` : '');
  };
  p.msg = p.edit ? 'Escada mudada' : r => p.addUp ? 'Escada e piso novo feitos' : 'Escada feita'; p.then = r => { selectInst(r.id); };
  live(); if (p.chk && p.chk.plan) { /* pronta */ } draw(); lookStair(); return p;
  function lookStair() { if (panel !== p || !p.inst) return; const b = boxOf([p.inst]); b.expandByScalar(0.8); const f = K.M4.applyToDir(p.T, [0, 0, 1]), q = p.edit ? null : new THREE.Vector3(f[0] + f[2] * 0.55, 1.15, f[2] - f[0] * 0.55).normalize(); lookAt(b, q); }
}
const strip = p => { const o = Object.assign({}, p); ['sig', 'wallL', 'wallR', 'H', 'slab'].forEach(k => delete o[k]); return o; };
/* arrastar a escada (ou a varanda, o alpendre) na vista: encosta às paredes, senão anda à vontade na grelha */
function dragTo(x, y, w, d, ext) {
  const y0 = panel.T[13], g = A.rayGround(A.setRay(x, y), y0); if (!g) return null; const m = A.model, L = list(), i = LV.levelOfY(L, y0), W = []; let b = null;
  if (ext) LV.facades(m, y0).forEach(f => W.push(f)); else K.sw.rooms(m).filter(r => near(r.y, y0)).forEach(r => { if (!K.inRegion([g[0], g[2]], r.poly, r.holes)) return; r.poly.forEach((a, k) => { const q = r.poly[(k + 1) % r.poly.length], len = Math.hypot(q[0] - a[0], q[1] - a[1]), X = (q[0] - a[0]) / len, Z = (q[1] - a[1]) / len; let n = [-Z, X]; if (!SO.inPoly([(a[0] + q[0]) / 2 + n[0] * 0.03, (a[1] + q[1]) / 2 + n[1] * 0.03], r.poly)) n = [Z, -X]; W.push({a, b: q, n, len}); }); }); void i;
  W.forEach(f => { const X = (f.b[0] - f.a[0]) / f.len, Z = (f.b[1] - f.a[1]) / f.len, u = (g[0] - f.a[0]) * X + (g[2] - f.a[1]) * Z, off = Math.abs((g[0] - f.a[0]) * f.n[0] + (g[2] - f.a[1]) * f.n[1]); if (u < -0.4 || u > f.len + 0.4) return; if (!b || off < b.off) b = {off, f, u, X, Z}; });
  if (b && (ext || b.off < d / 2 + 0.7)) { const f = b.f, lo = w / 2, u = f.len <= w ? f.len / 2 : Math.min(f.len - lo, Math.max(lo, b.u)), s = f.len - w; let q = A.roundTo(u - lo, 0.05) + lo; if (Math.abs(u - lo) < 0.2) q = lo + (ext ? 0 : 0.003); else if (Math.abs(s - (u - lo)) < 0.2) q = f.len - lo - (ext ? 0 : 0.003); if (ext && Math.abs(u - f.len / 2) < 0.15) q = f.len / 2; return LV.backTo([f.a[0] + b.X * q, f.a[1] + b.Z * q], f.n, d, y0, ext ? 0 : 0.002); }
  if (ext) return null; const T = panel.T.slice(); T[12] = A.roundTo(g[0], 0.05); T[14] = A.roundTo(g[2], 0.05); return T;
}
A.registerTool({id: 'stair', hint: 'Escolhe a forma: a escada ajusta-se à altura entre pisos', activate() { setTimeout(() => { if (A.tool !== 'stair' || panel) return; if (A.planMode) A.setPlan(false); if (hasWalls() || LV.has(A.model)) stairPanel(); else needWalls(); }, 0); }, cancel() { closePanel(true); }, down() {}, move() {}});

/* ================================================================ Guarda, varanda e alpendre */
const KINDS = [['varanda', 'Varanda'], ['alpendre', 'Alpendre'], ['guarda', 'Guarda']];
const kindPic = k => pic('k' + k, () => k === 'varanda' ? SR.buildBalcony({w: 2.6, d: 1.2}) : k === 'alpendre' ? SR.buildPorch({w: 3.2, d: 2.2}) : SR.buildGuard({pts: [[-1.2, 0.6], [1.2, 0.6], [1.2, -0.6]], rail: 'barras', mRail: 'zinco'}), {ang: k === 'guarda' ? 30 : 205 - 180 + 5});
function railPanel(kind, id) {
  const it = id && inst(id), L = list(), first = L.length > 1 ? 'varanda' : 'alpendre', p = openPanel('rail', {title: 'Guarda', sub: kind || first, inst: id || null, edit: !!id, casa0: st0().at ? st0() : null, spec: it ? strip(A.model.defs[it.def].params) : {}, T: it ? it.T.slice() : null, whole: true, pts: null});
  const def = () => Object.assign({}, SR.EXTRA[p.sub], p.spec), lvl = () => { const M = LV.list(p.base), i = M.findIndex(l => l.id === (st0().at || '')); if (p.sub === 'alpendre') return M.find(l => l.id === LV.BASE) || M[0]; if (p.sub === 'varanda') return M[i] && M[i].y > 0.5 ? M[i] : M[M.length - 1]; return i >= 0 ? M[i] : M[M.length - 1]; };
  p.lvl = lvl;
  function place(m) {   // sozinha: a meio da fachada mais comprida virada para quem olha
    const l = lvl(), c = A.camera.position, t = A.target, v = norm([c.x - t.x, 0, c.z - t.z]), o = def(); if (p.sub === 'guarda') { const M = LV.list(m), i = M.findIndex(z => z.id === l.id), q = LV.terraces(m, i); if (q.length) { p.spec = Object.assign({}, p.spec, {pts: q[0].pts, closed: true}); return K.M4.translation(0, l.y, 0); } return null; }
    const Fs = LV.facades(m, l.y); let b = null; Fs.forEach(f => { const s = Math.min(f.len, 7) * (0.35 + Math.max(0, f.n[0] * v[0] + f.n[1] * v[2])); if (f.len > 0.8 && (!b || s > b.s)) b = {s, f}; }); if (!b) return null; const f = b.f; if (!p.spec.w) p.spec.w = r3(Math.min(o.w, Math.max(0.8, f.len))); return LV.backTo([(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2], f.n, o.d, l.y, 0);
  }
  p.apply = m => {
    m.meta = Object.assign({}, m.meta, {casa: {at: lvl().id, v: p.sub === 'guarda' ? 'corte' : 'tudo'}}); if (!p.T) { p.T = place(m); if (!p.T) return {ok: false, reason: p.sub === 'guarda' ? 'Arrasta na casa de uma ponta à outra da guarda.' : p.sub === 'varanda' && lvl().y < 0.5 ? 'A varanda sai de um piso de cima: acrescenta primeiro um piso.' : 'Fecha primeiro as paredes deste piso.'}; }
    if (p.sub === 'varanda' && lvl().y < 0.5) return {ok: false, reason: 'A varanda sai de um piso de cima: acrescenta primeiro um piso.'};
    const r = LV.put(m, p.sub, def(), p.T, p.edit ? id : null); if (r.ok && p.sub === 'varanda' && p.door && !p.edit) door(m, r.id); return r;
  };
  p.door = true;
  function door(m, bid) {   // porta-janela para a varanda, se a parede estiver livre
    const o = def(), T = p.T, back = K.M4.applyToPoint(T, [0, 0, -o.d / 2]), n = K.M4.applyToDir(T, [0, 0, 1]), lib = window.Library, w = Math.min(1.8, o.w - 0.3), item = lib && lib.get && lib.get('porta-janela'); if (!item || w < 0.7) return; const full = {}; (item.params || []).forEach(q => { full[q.key] = q.key === 'width' ? w : q.default; });
    try { const B = item.build(full), id2 = K.defFromGeo(m, {name: item.name, cat: item.cat, geo: B.geo, params: full, gen: 'porta-janela', cut: B.cut}), bb = m.defs[id2].box, k = K.place(m, id2, K.M4.multiply(K.M4.translation(back[0] + n[0] * (0.0005 - bb[0][2]), T[13], back[2] + n[2] * (0.0005 - bb[0][2])), K.M4.rotationY(Math.atan2(n[0], n[2])))), r = K.openingForInst(m, k); if (!r.ok) K.removeInst(m, k); } catch (e) { console.warn(e); }
  }
  // K.place e K.defFromGeo escrevem no sítio: a cópia rasa precisa das suas próprias listas
  const ap = p.apply; p.apply = m => { m.inst = m.inst.slice(); m.defs = Object.assign({}, m.defs); m.meta = Object.assign({}, m.meta); return ap(m); };
  p.after = r => { p.inst = p.ok ? r.id : null; };
  const N = (k, label, unit, mn, mx, st) => ({label, unit, min: mn, max: mx, step: st, get: () => def()[k], set: v => { p.spec[k] = r3(v); if (k === 'd' && p.T && p.sub !== 'guarda') { const o0 = p.lastD || def().d, f = K.M4.applyToDir(p.T, [0, 0, 1]), dz = (r3(v) - o0) / 2; p.T = p.T.slice(); p.T[12] += f[0] * dz; p.T[14] += f[2] * dz; } p.lastD = def().d; refresh(); }});
  p.num = {w: N('w', 'Largura', 'm', 0.8, 14, 0.1), d: N('d', 'Fundo', 'm', 0.5, 6, 0.1), h: N('h', p.sub === 'alpendre' ? 'Altura junto à parede' : 'Altura da guarda', 'm', p.sub === 'alpendre' ? 2 : 0.8, p.sub === 'alpendre' ? 3.4 : 1.4, 0.05), pitch: N('pitch', 'Inclinação (%)', 'n', 5, 60, 5)}; p.lastD = def().d;
  p.get = k => k === 'door' ? p.door : def()[k];
  p.set = (k, v) => { if (k === 'sub') { p.sub = v; p.T = null; p.spec = {}; p.lastD = null; const q = p; closeKeep(q, v); return; } if (k === 'door') p.door = v; else p.spec[k] = v; refresh(); };
  function closeKeep(q, v) { closePanel(true); railPanel(v); }
  p.act = a => { if (a === 'flip') { p.T = null; refresh(); } };
  p.html = () => {
    const o = def(), g = p.sub; let b = p.edit ? '' : cards('sub', KINDS.map(([k, t]) => [k, t, kindPic(k)]), g);
    if (g !== 'alpendre') b += `<div class="hrc">${cards('rail', RAILS.filter(r => r[0] !== 'nenhum').map(([k, t]) => [k, t, railPic(k)]), o.rail)}</div>`;
    if (g === 'varanda') b += two(step('w', 'Largura', f2(o.w) + ' m'), step('d', 'Fundo', f2(o.d) + ' m')) + (p.edit ? step('h', 'Guarda', f2(o.h) + ' m', o.h >= 1.1 ? 'NP 4491' : 'mín. 1,10') : tog('door', 'Abrir porta-janela', p.door, null));
    else if (g === 'alpendre') b += two(step('w', 'Largura', f2(o.w) + ' m'), step('d', 'Fundo', f2(o.d) + ' m')) + step('pitch', 'Inclinação', dec(o.pitch, 0) + ' %') + seg('posts', [['madeira', 'Madeira'], ['branco', 'Branco'], ['aco', 'Aço']], o.posts);
    else b += step('h', 'Altura', f2(o.h) + ' m', o.h >= 1.1 ? 'NP 4491: boa' : 'mín. 1,10 em varandas') + sw('mRail', ['metal-preto', 'inox', 'carvalho', 'tinta-branca'], o.mRail, 'Material');
    return frame({varanda: 'Varanda', alpendre: 'Alpendre', guarda: 'Guarda'}[g], g === 'guarda' ? 'Arrasta de uma ponta à outra' : 'Arrasta-a para outra parede', b, p.edit ? 'Guardar' : 'Colocar');
  };
  p.msg = r => ({varanda: 'Varanda', alpendre: 'Alpendre', guarda: 'Guarda'}[p.sub] + (p.edit ? ' mudada' : ' no sítio')).replace('Alpendre mudada', 'Alpendre mudado'); p.then = r => { selectInst(r.id); };
  live(); draw(); const q = () => { if (panel !== p) return; if (p.sub === 'guarda' && !p.ok) { lookAt(wholeBox(), new THREE.Vector3(0.5, 1.6, 0.8).normalize()); return; } const b = wholeBox(), f = p.T && K.M4.applyToDir(p.T, [0, 0, 1]); lookAt(b, f && p.sub !== 'guarda' ? new THREE.Vector3(f[0] + f[2] * 0.5, 0.55, f[2] - f[0] * 0.5).normalize() : null); }; q(); return p;
}
A.registerTool({id: 'rail', hint: 'Varanda, alpendre ou guarda', activate() { setTimeout(() => { if (A.tool !== 'rail' || panel) return; if (hasWalls() || LV.has(A.model)) railPanel(); else needWalls(); }, 0); }, cancel() { closePanel(true); }, down() {}, move() {}});

/* ---- a caneta (ou o dedo que desenha) na vista com um painel aberto ---- */
let pdrag = null;
EXT.downHooks.unshift((t, x, y, finger) => {
  if (!panel) return false; const p = panel;
  if (p.kind === 'roof') { const hf = A.hitFace(x, y), id = hf && A.model.f[hf.fi] && A.model.f[hf.fi].w; if (id) sideByWall(id, hf); A.st.maxd = 0; return true; }
  if (p.kind === 'stair' || p.kind === 'rail' && p.sub !== 'guarda') { if (p.ok) pdrag = {x, y, on: false}; return true; }
  if (p.kind === 'rail') { const q = guardPt(x, y); if (q) { pdrag = {a: q}; } return true; }
  return true;
});
EXT.moveHooks.unshift((t, x, y, pressed) => {
  if (!panel) return false; const p = panel; if (!pressed || !pdrag) return true;
  if (p.sub === 'guarda' && p.kind === 'rail') { const q = guardPt(x, y, pdrag.a); if (q && Math.hypot(q[0] - pdrag.a[0], q[1] - pdrag.a[1]) > 0.15) { p.spec = Object.assign({}, p.spec, {pts: [[pdrag.a[0], pdrag.a[1]], [q[0], q[1]]], closed: false}); p.T = K.M4.translation(0, p.lvl().y, 0); A.preview(live); A.chip(x, y, f2(Math.hypot(q[0] - pdrag.a[0], q[1] - pdrag.a[1])) + ' m'); pdrag.on = true; } return true; }
  if (!pdrag.on && Math.hypot(x - pdrag.x, y - pdrag.y) < 9) return true; pdrag.on = true; const o = p.kind === 'stair' ? p.chk && p.chk.plan : null, d = p.kind === 'rail' ? {w: p.get('w'), d: p.get('d')} : o; if (!d) return true;
  A.preview(() => { if (panel !== p || !pdrag) return; const T = dragTo(x, y, d.w, d.d, p.kind === 'rail'); if (!T) return; p.T = T; p.moved = true; live(); }); return true;
});
A.EXT.tools.house.release = () => { if (pdrag && pdrag.on && panel) { A.flushPreview(); draw(); } pdrag = null; A.chip(0, 0, ''); };
function guardPt(x, y, a) { const l = panel.lvl(), g = A.rayGround(A.setRay(x, y), l.y); if (!g) return null; let q = [g[0], -g[2]]; const M = LV.list(A.model), i = M.findIndex(z => z.id === l.id), R = LV.slabArea(A.model, i); let b = null; R.forEach(r => [r.o, ...r.h].forEach(Pp => { const I = SO.offsetFit(Pp, -0.08).poly; I.forEach((c, k) => { const e = I[(k + 1) % I.length], s = K.segParam([q[0], q[1], 0], [c[0], c[1], 0], [e[0], e[1], 0]), t = Math.max(0, Math.min(1, s.t)), len = Math.hypot(e[0] - c[0], e[1] - c[1]), t2 = t * len < 0.25 ? 0 : (1 - t) * len < 0.25 ? 1 : t; if (s.d < 0.45 && (!b || s.d < b.d)) b = {d: s.d, p: [c[0] + (e[0] - c[0]) * t2, c[1] + (e[1] - c[1]) * t2]}; }); })); if (b) q = b.p; else { q = q.map(v => A.roundTo(v, 0.05)); if (a) { if (Math.abs(q[0] - a[0]) < 0.2) q[0] = a[0]; if (Math.abs(q[1] - a[1]) < 0.2) q[1] = a[1]; } } return q.map(r3); }
function sideByWall(id, hf) { const m = panel.base, s = m.w.s[id], a = m.w.n[s.a], b = m.w.n[s.b], mid = [(a[0] + b[0]) / 2, -(a[1] + b[1]) / 2], L = LV.list(m), i = L.findIndex(l => l.id === panel.level), Ar = LV.roofAreas(m, i)[0]; if (!Ar || !near(s.y, L[i].y)) return; const Q = SO.simplify(Ar.o); let k = null; Q.forEach((c, j) => { const e = Q[(j + 1) % Q.length], z = K.segParam([mid[0], mid[1], 0], [c[0], c[1], 0], [e[0], e[1], 0]); if (z.d < s.t + 0.05 && (!k || z.d < k.d)) k = {d: z.d, j}; }); void hf; if (k && panel.spec.type !== 'plano' && panel.spec.type !== 'uma') panel.act('side:0:' + k.j); }

/* ================================================================ peça selecionada: cartão junto da doca */
const card = h('div', 'hcard'); card.id = 'houseCard'; card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Peça da casa selecionada'); A.stage.append(card); ['pointerdown', 'pointermove', 'pointerup', 'wheel'].forEach(t => card.addEventListener(t, e => e.stopPropagation()));
let selId = null, cKey = '';
EXT.houseSel = ids => { const hs2 = ids.filter(id => LV.isHouse(defOf(id))); if (ids.length === 1 && hs2.length === 1) { if (selId !== ids[0]) { selId = ids[0]; cKey = ''; setTimeout(drawSel, 0); } return true; } if (selId) { selId = null; setTimeout(drawSel, 0); } return false; };
function selectInst(id) { if (!id || !inst(id)) { selId = null; if (F().clearSel) F().clearSel(); drawSel(); return; } if (F().select) F().select(id); selId = id; drawSel(); }
EXT.houseTap = (tool, it) => {
  const d = A.model.defs[it.def]; if (!LV.isHouse(d)) return false; const k = d.gen.slice(5);
  if (tool === 'move' && (k === 'telhado' || d.params.auto)) { A.toast(k === 'telhado' ? 'O telhado acompanha as paredes: move a parede' : 'Esta guarda acompanha o vão da escada'); return true; }
  if (tool === 'move') { const t = k; setTimeout(() => { A.setTool('select'); edit(it.id); void t; }, 0); return true; }
  if (tool === 'rotate') { if (k === 'telhado') { roofTurn(it.id); return true; } return false; }
  if (tool === 'paint') { setTimeout(() => { A.setTool('select'); edit(it.id); }, 0); return true; }
  return false;
};
function roofTurn(id) { A.setTool('select'); const r = LV.roofOf(A.model, id); if (r) { roofPanel(r.level, {tab: 'b'}); } }
function edit(id) { const d = defOf(id); if (!d) return; const k = d.gen.slice(5); if (k === 'telhado') { const r = LV.roofOf(A.model, id); if (r) roofPanel(r.level); } else if (k === 'escada') { stairPanel(id); } else if (d.params.auto) { const s = d.params.auto.split('|')[1]; if (inst(s)) { const p = stairPanel(s); p.tab = 'd'; draw(); } } else railPanel(k, id); }
function drawSel() {
  if (selId && !inst(selId)) selId = null; const on = !!selId && !panel && A.tool === 'select' && !root.classList.contains('rb-on') && F().selected && F().selected().includes(selId), d = on ? defOf(selId) : null, k = d ? d.gen.slice(5) : '', key = on ? selId + JSON.stringify(d.params || {}).length + (d.params.sig || '') + mode() : ''; if (key === cKey) return; cKey = key; ovDraw(); root.classList.toggle('houseSel', on); setTimeout(() => root.style.setProperty('--hs', on ? card.offsetHeight + 'px' : '0px'), 0);
  if (!on) { card.classList.remove('show'); card.innerHTML = ''; return; }
  const B = (a, ic, t, c) => `<button type="button" class="wt${c ? ' ' + c : ''}" data-act="${a}">${ico(ic)}<span>${t}</span></button>`, q = d.params; let t = d.name, s = '', b = '', bad = '';
  if (k === 'telhado') { const r = LV.roofOf(A.model, selId), z = RF.fill(LV.specOf(r || {})); t = 'Telhado'; s = (RF.TYPES.find(y => y[0] === z.type) || ['', ''])[1] + (z.type === 'plano' ? '' : ' · ' + dec(z.pitch, 0) + ' %') + ' · ' + dec(+q.area || 0, 0) + ' m²'; b = B('edit', 'pen', 'Editar') + (z.type === 'plano' ? '' : B('win', 'window', 'Janela')) + B('chi', 'chimney', 'Chaminé') + B('hide', 'eye', 'Esconder') + B('del', 'trash', 'Apagar', 'dgr'); if (r && r.err) bad = r.err; }
  else if (k === 'escada') { const c = LV.check(A.model, selId), n = c ? c.rules.filter(r => r.ok === false) : []; s = c ? `${c.plan.n} degraus de ${dec(c.plan.E * 100, 1)} cm · ${c.comfort.toLowerCase()}` : ''; b = B('edit', 'pen', 'Editar') + B('move', 'move', 'Mover') + B('rot', 'rotate', 'Rodar') + B('flip', 'flip', 'Espelhar') + B('del', 'trash', 'Apagar', 'dgr'); if (n.length) bad = n[0].text + ' · ' + n[0].ref; else if (c && c.notes.length) bad = c.notes[0]; }
  else { s = q.auto ? 'À volta do vão da escada' : k === 'guarda' ? f2(+q.h || 0) + ' m de altura' : f2(+q.w || 0) + ' × ' + f2(+q.d || 0) + ' m'; b = B('edit', 'pen', 'Editar') + (q.auto ? '' : B('move', 'move', 'Mover')) + B('del', 'trash', 'Apagar', 'dgr'); }
  card.innerHTML = `<div class="wc-h"><div><b>${esc(t)}</b><span>${esc(s)}</span></div><button type="button" class="ib" data-act="close" aria-label="Fechar">${ico('close')}</button></div>${bad ? `<p class="hwy">${ico('info')}<span>${esc(bad)}</span></p>` : ''}<div class="wc-g">${b}</div>`; card.classList.add('show');
}
function placeSel() {}
function change(fn, msg, id) { const j = A.snapJ(), m = light(A.model), r = fn(m); if (!r || !r.ok) { A.toast((r && r.reason) || 'Não consegui'); return; } A.model = m; A.lastOp = null; A.commit(j); A.rebuild(); if (msg) A.toast(msg); cKey = ''; selectInst(id === undefined ? r.id || r.inst || selId : id); }
card.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, id = selId, d = defOf(id); if (!d) return; const k = d.gen.slice(5);
  if (a === 'close') selectInst(null); else if (a === 'edit' || a === 'move') { edit(id); if (a === 'move') A.hint('Arrasta para outra parede'); }
  else if (a === 'win' || a === 'chi') { const r = LV.roofOf(A.model, id), p = roofPanel(r.level, {tab: 'c'}); p.act(a); }
  else if (a === 'hide') { selectInst(null); view({v: 'corte', at: (LV.roofOf(A.model, id) || {level: at().id}).level}); snack('Telhado escondido', {label: 'Mostrar', fn: () => view({v: 'tudo'})}, 4200); }
  else if (a === 'del') { if (k === 'telhado') change(m => LV.removeRoof(m, id), 'Telhado apagado', null); else change(m => { m.inst = m.inst.filter(i => i.id !== id); if (d.params.auto) { const s = d.params.auto.split('|')[1]; const z = m.inst.find(i => i.id === s); if (z) return LV.put(m, 'escada', {holeRail: false}, null, s); } return {ok: true}; }, d.name + ' apagada'.replace('apagada', k === 'alpendre' ? 'apagado' : 'apagada'), null); }
  else if (a === 'rot') change(m => { const it = m.inst.find(i => i.id === id), q = it.T.slice(), [x, y, z] = [q[12], q[13], q[14]]; q[12] = q[13] = q[14] = 0; const R = K.M4.multiply(K.M4.rotationY(Math.PI / 2), q); R[12] = x; R[13] = y; R[14] = z; return LV.put(m, 'escada', {}, K.M4.clean(R), id); }, 'Rodada 90°');
  else if (a === 'flip') change(m => LV.put(m, 'escada', {flip: !d.params.flip}, null, id), 'Espelhada');
});

/* ================================================================ pegas do telhado: cumeeira (inclinação) e beiral */
const ov = h('div', 'wov hov'); ov.id = 'houseOv'; A.stage.append(ov); let hs = [], hdrag = null;
['pointerdown', 'pointermove', 'pointerup'].forEach(t => ov.addEventListener(t, z => { if (z.target !== ov) z.stopPropagation(); }));
const roofNow = () => { const id = panel && panel.kind === 'roof' ? panel.inst : !panel && selId && A.tool === 'select' ? selId : null, d = id && defOf(id); return d && d.gen === 'casa-telhado' ? {id, d, it: inst(id), r: LV.roofOf(A.model, id)} : null; };
function ovDraw() {
  if (hdrag) return; const R = roofNow(); ov.innerHTML = ''; hs = []; if (!R || !R.r) return; const z = RF.fill(LV.specOf(R.r)); if (z.type === 'plano') return;
  const mk = (k, ic, l) => { const e = h('div', 'wh wh-' + k, `<i>${ic}</i>`); e.setAttribute('role', 'button'); e.setAttribute('aria-label', l); e.dataset.h = k; ov.append(e); e.addEventListener('pointerdown', ev => hStart(ev, k, e)); hs.push({k, e}); };
  mk('ridge', ico('updown'), 'Altura da cumeeira'); mk('eave', ico('side2'), 'Beiral');
  (Array.isArray(R.d.params.labels) ? R.d.params.labels : []).filter(q => q && Array.isArray(q.p) && q.p.every(Number.isFinite)).slice(0, 8).forEach(q => { const e = h('span', 'hpc', dec(+q.pct || 0, 0) + ' %'); ov.append(e); hs.push({k: 'l', e, q}); }); placeHandles();
}
function anchors(R) {
  const T = R.it.T, V = R.d.geo.v, z = RF.fill(LV.specOf(R.r)), c = A.camera.position, w = p => [p[0] + T[12], p[1] + T[13], p[2] + T[14]]; let top = null, eave = null; const pts = R.d.parts.filter(q => /agua#/.test(q[0]));
  pts.forEach(q => { for (let f = q[1]; f < q[2]; f++) { const L = R.d.geo.f[f].o, mx = Math.max(...L.map(i => V[i][1])), mn = Math.min(...L.map(i => V[i][1])); L.forEach((i, j) => { const p = V[i], n = V[L[(j + 1) % L.length]], m = mul(add(p, n), 0.5); if (p[1] > mx - 0.01 && (!top || p[1] > top[1] + 0.01 || (Math.abs(p[1] - top[1]) < 0.01 && dist(w(p), [c.x, c.y, c.z]) < dist(w(top), [c.x, c.y, c.z])))) top = p; if (p[1] < mn + 0.01 && n[1] < mn + 0.01) { const l = dist(p, n), nrm = norm([n[2] - p[2], 0, p[0] - n[0]].map(v => -v)), wv = w(m), s = l * 0.15 - dist(wv, [c.x, c.y, c.z]) * 0.1 + dot(norm(sub([c.x, 0, c.z], [wv[0], 0, wv[2]])), nrm) * 3; if (l > 0.6 && (!eave || s > eave.s)) eave = {p: m, n: nrm, s}; } }); } });
  return {top: top && w(top), eave: eave && {p: w(eave.p), n: eave.n}, z};
}
let pk = '';
function placeHandles() {
  if (!hs.length) return; const R = roofNow(); if (!R) { ovDraw(); return; } const sr = A.stage.getBoundingClientRect(), a = anchors(R), lim = panel ? innerHeight - pH - 30 : sr.bottom - 90, put = (e, p, dx, dy) => { const s = A.scr(p), y = s.y + (dy || 0), ok = s.ok && y > 70 && y < lim; e.style.display = ok ? '' : 'none'; const t = `translate(${Math.round(s.x - sr.left + (dx || 0))}px,${Math.round(y - sr.top)}px)`; if (e.style.transform !== t) e.style.transform = t; return {x: s.x, y, ok}; }; void pk;
  const taken = []; hs.forEach(x => { if (x.k === 'ridge' && a.top) taken.push(put(x.e, a.top, 0, -26)); if (x.k === 'eave' && a.eave) { const s0 = A.scr(a.eave.p), s1 = A.scr(add(a.eave.p, mul(a.eave.n, 0.5))), l = Math.hypot(s1.x - s0.x, s1.y - s0.y) || 1; taken.push(put(x.e, a.eave.p, (s1.x - s0.x) / l * 24, (s1.y - s0.y) / l * 24)); x.e.style.setProperty('--r', Math.round(Math.atan2(s1.y - s0.y, s1.x - s0.x) * 180 / Math.PI) + 'deg'); } });
  hs.forEach(x => { if (x.k !== 'l') return; const q = x.q, T = R.it.T, p = [q.p[0] + T[12], q.p[2] + T[13] + 0.05, -q.p[1] + T[14]], s = A.scr(p), hid = !facing(R, q) || taken.some(t => t.ok && Math.hypot(t.x - s.x, t.y - s.y) < 44); const o = hid ? {ok: false} : put(x.e, p); if (hid) x.e.style.display = 'none'; else if (o.ok) taken.push(o); });
}
function facing(R, q) { const f = R.d.parts.find(z => /agua#/.test(z[0]) && (() => { const L = R.d.geo.f[z[1]].o.map(i => R.d.geo.v[i]); return SO.inPoly([q.p[0], q.p[1]], L.map(v => [v[0], -v[2]])); })()); if (!f) return false; const n = K.newell(R.d.geo, R.d.geo.f[f[1]].o), p = [q.p[0] + R.it.T[12], q.p[2] + R.it.T[13], -q.p[1] + R.it.T[14]], c = A.camera.position; return dot(n, norm(sub([c.x, c.y, c.z], p))) > 0.12; }
function hStart(e, k, el) {
  e.preventDefault(); e.stopPropagation(); const R = roofNow(); if (!R) return; const own = !panel, a = anchors(R), I = R.d.params; hdrag = {k: 'wait'}; if (own) roofPanel(R.r.level, {quiet: true}); const s = RF.fill(panel.spec); try { el.setPointerCapture(e.pointerId); } catch (z) {}
  hdrag = {k, id: e.pointerId, y0: e.clientY, x0: e.clientX, a, s, ridge: Math.max(0.3, (I.ridge || 1) - s.t), own}; el.classList.add('act'); el.onpointermove = hMove; el.onpointerup = el.onpointercancel = hEnd;
}
function hMove(e) {
  const d = hdrag; if (!d || e.pointerId !== d.id || !panel) return; const x = e.clientX, y = e.clientY;
  A.preview(() => {
    if (hdrag !== d || !panel) return; let t = ''; if (!d.moved && Math.hypot(x - d.x0, y - d.y0) < 5) return; d.moved = true;
    if (d.k === 'ridge') { const m = (d.y0 - y) / A.pxPerM(d.a.top), v = Math.min(150, Math.max(5, A.roundTo(d.s.pitch * (d.ridge + m) / d.ridge, 1))); panel.spec.pitch = v; t = dec(v, 0) + ' % · ' + dec(Math.atan(v / 100) * 180 / Math.PI, 1) + '°'; }
    else { const s0 = A.scr(d.a.eave.p), s1 = A.scr(add(d.a.eave.p, d.a.eave.n)), X = s1.x - s0.x, Y = s1.y - s0.y, m = ((x - d.x0) * X + (y - d.y0) * Y) / (X * X + Y * Y || 1), v = Math.min(1.5, Math.max(0, A.roundTo(d.s.overhang + m, 0.05))); panel.spec.overhang = v; t = 'Beiral ' + f2(v) + ' m'; }
    live(); A.chip(x, y - 80, t);
  });
}
function hEnd(e) { const d = hdrag; if (!d || e.pointerId !== d.id) return; A.flushPreview(); hdrag = null; e.currentTarget.classList.remove('act'); if (d.own && !d.moved) { closePanel(true); return; } A.chip(0, 0, ''); e.currentTarget.onpointermove = null; if (d.own) { done(); } else { draw(); } }

/* ================================================================ paredes alinhadas noutros pisos */
let lastBase = null; A.on('commit', c => { lastBase = c.base || null; });
A.on('wall:edit', w => {
  if (!LV.has(A.model) || !lastBase || w.what === 'follow' || ['remove', 'opening', 'c', 'h', 't', 'name'].includes(w.what)) return; let f; try { f = LV.follow(JSON.parse(lastBase), A.model); } catch (e) { return; } if (!f.length) return; const n = f[0].level.name;
  setTimeout(() => snack('A parede do ' + n + ' estava alinhada com esta.', {label: 'Mover também', fn: () => { const j = A.snapJ(), m = light(A.model), bad = []; f.forEach(q => { const r = K.sw.move(m, q.seg, q.d); if (!r.ok) bad.push(r.reason); }); if (bad.length === f.length) { A.toast(bad[0]); return; } A.model = m; A.lastOp = null; A.commit(j); A.rebuild(); A.emit('wall:edit', {what: 'follow'}); A.toast('Paredes alinhadas'); }}, 7000), 60);
});
A.on('house', s => { if (s.notes && s.notes.length && !panel) A.toast(s.notes[0]); });

/* para a Academia e os testes */
window.SkretchHouse = {view, mode, at, get panel() { return panel; }, get selected() { return selId; }, select: selectInst, edit, pic, roofPanel, stairPanel, levelPanel, railPanel, done, refresh};
A.rebuild();
})();
