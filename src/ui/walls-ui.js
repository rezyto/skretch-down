/* Skretch Down v0.5 — paredes fáceis: ferramenta Parede, seleção da parede inteira, pegas, medidas e menu junto da parede.
   O motor é K.sw (kernel/smartwalls.js): cada parede é um segmento com espessura e altura, e as faces são geradas por ele.
   Aqui só há interface. Contrato e regras de uso: docs/PLANO-v0.5-paredes.md. */
(function () {
'use strict';
const A = window.SkretchApp; if (!A) return;
const K = A.K, THREE = A.THREE, T3 = A.T3, EXT = A.EXT;
const {sub, add, mul, dot, cross, norm, len, dist} = K.v3;
const $ = id => document.getElementById(id);
const root = document.documentElement;
// o motor pede confirmação antes de refazer uma parede alterada à mão (needsConfirm): com «force» repete-se a mesma operação
let force = false; const OPT = {add: 3, addPath: 2, move: 3, moveNode: 3, setLength: 3, set: 3, remove: 2, split: 3, duplicate: 3}, swF = {};
for (const k in OPT) swF[k] = (...a) => { while (a.length < OPT[k]) a.push(undefined); a[OPT[k]] = Object.assign({}, a[OPT[k]], {force: true}); return K.sw[k](...a); };
const SW = () => !K.sw ? null : force ? Object.assign(Object.create(K.sw), swF) : K.sw;
const forced = fn => { const f = force; force = true; try { return fn(); } finally { force = f; } };
function ask(again) {
  const e = h('div', 'wrn show', `<form role="alertdialog" aria-label="Confirmar"><b>Esta parede foi mudada à mão</b><p>Se continuares, essa mudança perde-se.</p><div class="wrn-i"><button type="button" data-n="0">Deixar como está</button><button type="submit">Continuar</button></div></form>`); e.id = 'wallAsk'; document.body.append(e);
  e.querySelector('[data-n]').onclick = () => e.remove(); e.querySelector('form').onsubmit = z => { z.preventDefault(); e.remove(); forced(again); };
}
EXT.onBack.push(() => { const e = $('wallAsk'); if (e) e.remove(); return !!e; });
const S = window.SkretchSettings;
const F = () => window.SkretchFeatures || {};
const ACC = 0x1a6fe0;
const fm = v => A.fmt(v);                                    // «4,20»
const fs = v => fm(v).replace(/,00$|(,\d)0$/, '$1');         // «4», «4,2»: cabe na caixa pequena
const fa = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');   // áreas
const fcm = v => String(Math.round(v * 1000) / 10).replace('.', ',');
const now = () => performance.now();
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ico = n => '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const SVG = {
  split: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h7v6H3zM14 9h7v6h-7zM12 4v16" /></svg>',
  door: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20.5V4h10v16.5M3 20.5h18M12 12.5h.01"/></svg>',
  window: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="13" rx="1"/><path d="M12 5v13M4 11.5h16M3 20.5h18"/></svg>',
  height: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M8.5 7.5 12 4l3.5 3.5M8.5 16.5 12 20l3.5-3.5"/></svg>',
  push: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M8.5 7.5 12 4l3.5 3.5M8.5 16.5 12 20l3.5-3.5"/></svg>',
  end: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M7.5 8.5 4 12l3.5 3.5M16.5 8.5 20 12l-3.5 3.5"/></svg>',
  thick: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16M16 4v16M2.5 12H8M5.5 9.5 8 12l-2.5 2.5M21.5 12H16M18.5 9.5 16 12l2.5 2.5"/></svg>',
  oven: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M8 6.5h.01M12 6.5h.01M8 13h8v4H8z"/></svg>',
  ward: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M12 3.5v17M10 11v2M14 11v2"/></svg>',
  shelf: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="1"/><path d="M5 9h14M5 14.5h14"/></svg>'
};
function h(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function saveSet(k, v) { if (F().set) F().set(k, v); else S[k] = v; }

/* ================================================================ leitura do modelo (com cache até ao próximo rebuild) */
let cache = {}, rev = 0;
EXT.onRebuild.unshift(() => { cache = {}; rev++; });
const W = () => A.model.w && A.model.w.s ? A.model.w : null;
function segs() {
  if (cache.segs) return cache.segs;
  const w = W(), L = [];
  if (w) for (const id in w.s) {
    const s = w.s[id], a = w.n[s.a], b = w.n[s.b]; if (!a || !b || (EXT.seg && !EXT.seg(s.y))) continue;
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1e-9, u = [dx / l, dz / l], n = [u[1], -u[0]];   // n = esquerda de a→b, vista de cima
    const c = s.al === 'left' ? s.t / 2 : s.al === 'right' ? -s.t / 2 : 0;
    L.push({id, s, a, b, na: s.a, nb: s.b, len: l, u, n, c, y: s.y || 0, h: s.h, t: s.t});
  }
  return (cache.segs = L);
}
const seg = id => segs().find(q => q.id === id) || null;
function deg(nid) { if (!cache.deg) { cache.deg = {}; segs().forEach(q => { cache.deg[q.na] = (cache.deg[q.na] || 0) + 1; cache.deg[q.nb] = (cache.deg[q.nb] || 0) + 1; }); } return cache.deg[nid] || 0; }
/* «Parede» para a pessoa = o troço direito todo, mesmo partido por paredes que lhe encostam (T). Só um «Dividir» a separa. */
function wallOf(id) {
  const k = 'w' + id; if (k in cache) return cache[k]; const r = seg(id); if (!r) return (cache[k] = null);
  const L = segs(), at = nid => L.filter(q => q.na === nid || q.nb === nid), list = [r];
  const walk = (cur, nid, d) => { for (;;) { const q = at(nid); if (q.length < 3) return [cur, nid]; const nx = q.find(z => { if (list.includes(z)) return false; const s = z.na === nid ? 1 : -1; return (z.u[0] * r.u[0] + z.u[1] * r.u[1]) * s * d > 1 - 1e-7 && Math.abs(z.t - r.t) < 1e-6 && z.s.al === r.s.al; }); if (!nx) return [cur, nid]; list.push(nx); cur = nx; nid = nx.na === nid ? nx.nb : nx.na; } };
  const [sb, nb] = walk(r, r.nb, 1), [sa, na] = walk(r, r.na, -1), n = W().n, a = n[na], b = n[nb];
  const w = Object.assign({}, r, {ids: list.map(q => q.id), list, a, b, na, nb, sa, sb, len: Math.hypot(b[0] - a[0], b[1] - a[1]), h: Math.max(...list.map(q => q.h))});
  w.solo = list.length === 1 && SW().lineOf(A.model, id).length > 1; list.forEach(q => { if (q === r || q.u[0] * r.u[0] + q.u[1] * r.u[1] > 0) cache['w' + q.id] = w; }); return w;
}
// comprimento de cada lado (L = esquerda de a→b, R = direita), de canto a canto
function lens(w) {
  if (w.lens) return w.lens; const P = {}, end = (q, nid) => { const i = info(q.id); if (!i) return null; const c = i.corners3, same = q.u[0] * w.u[0] + q.u[1] * w.u[1] > 0; const L = q.na === nid ? c[0] : c[3], Rr = q.na === nid ? c[1] : c[2]; return same ? {L, R: Rr} : {L: Rr, R: L}; };
  const p = end(w.sa, w.na), q = end(w.sb, w.nb); ['L', 'R'].forEach(k => { P[k] = p && q ? Math.abs((q[k][0] - p[k][0]) * w.u[0] + (q[k][2] - p[k][2]) * w.u[1]) : w.len; }); return (w.lens = P);
}
// estica/encolhe a parede mexendo uma ponta ('a' ou 'b'); as paredes que lá chegam acompanham sem mudar de ângulo
function stretch(m, w, end, l) { const q = end === 'a' ? w.sa : w.sb, nid = end === 'a' ? w.na : w.nb; return SW().setLength(m, q.id, q.len + (l - w.len), {fixed: q.na === nid ? 'b' : 'a', measure: 'axis'}); }
const pushW = (m, w, d) => SW().move(m, w.id, d, w.solo ? {solo: true} : undefined);
function copyW(m, w, d) { if (w.ids.length === 1) return SW().duplicate(m, w.id, d); const mv = p => [p[0] + w.n[0] * d, p[1] + w.n[1] * d]; return SW().add(m, mv(w.a), mv(w.b), {t: w.t, h: w.h, al: w.s.al, y: w.y, c: w.s.c}); }
const light = m => Object.assign({}, m);          // o motor nunca altera nada no sítio: para pré-visualizar basta uma cópia por cima
const walls = set => { const seen = new Set(), out = []; set.forEach(i => { if (seen.has(i)) return; const w = wallOf(i); if (!w) return; w.ids.forEach(z => seen.add(z)); out.push(w); }); return out; };
function info(id) { const k = 'i' + id; if (!(k in cache)) { try { cache[k] = SW().info(A.model, id); } catch (e) { console.warn(e); cache[k] = null; } } return cache[k]; }
function rooms() { if (!cache.rooms) { try { cache.rooms = ((SW() && W() && SW().rooms(A.model)) || []).filter(r => !EXT.seg || EXT.seg(r.y)); } catch (e) { console.warn(e); cache.rooms = []; } } return cache.rooms; }
function facesOf(ids) { const out = []; A.model.f.forEach((f, i) => { if (f.w && ids.has(f.w)) out.push(i); }); return out; }
function segOfFace(fi) { const f = A.model.f[fi]; return f && f.w && W() && W().s[f.w] ? f.w : null; }
function wallVerts() { if (!cache.wv) { cache.wv = new Set(); A.model.f.forEach(f => { if (f.w) K.loopsOf(f).forEach(L => L.forEach(i => cache.wv.add(i))); }); } return cache.wv; }
const p3 = (q, y) => [q[0], y, q[1]];

/* ================================================================ encaixe para paredes
   Tudo na planta (x, z) ao nível y. Ordem: pontas → outras paredes → ângulo (90° e 45°, também em relação à parede anterior)
   → alinhado com outros cantos → comprimento igual → passo redondo. Os raios são generosos: a caneta de uma pessoa treme. */
const stepW = p => { const k = A.pxPerM(p); return [0.01, 0.05, 0.1, 0.25, 0.5, 1].find(s => s * k >= 16) || 1; };
const segPx = (x, y, P, Q) => { const a = A.scr(P), b = A.scr(Q); if (!a.ok || !b.ok) return {d: Infinity, t: 0}; const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; const t = l2 < 1e-6 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)); return {d: Math.hypot(a.x + t * dx - x, a.y + t * dy - y), t}; };
function levelAt(x, y) {
  const hf = A.hitFace(x, y); if (!hf) return {y: A.baseY, hf: null};
  const id = segOfFace(hf.fi); if (id) return {y: seg(id).y, hf, id};
  return {y: hf.n[1] > 0.8 && Math.abs(hf.p[1] - A.baseY) > 1e-4 ? hf.p[1] : A.baseY, hf};
}
function snap(x, y, o) {
  const yb = o.yb || 0, R = o.finger ? 1.45 : 1, a = o.anchor || null, ex = o.exclude || {}, exS = ex.segs || new Set(), exN = ex.nodes || new Set();
  const pts = S.snapPoints !== false, axes = S.snapAxes !== false, ray = A.setRay(x, y);
  let G = A.rayGround(ray, yb); if (G) G = [G[0], G[2]];
  const L = segs().filter(q => Math.abs(q.y - yb) < 1e-3), lk = A.lock && Math.abs(A.lock.u[1]) < 0.5 && a ? norm([A.lock.u[0], 0, A.lock.u[2]]) : null;
  const out = (p, type, extra) => Object.assign({p: [p[0], yb, p[1]], q: p, type}, extra);
  // 1) pontas de paredes (a base puxa mais; a aresta vertical também conta, porque é o que se vê em 3D)
  let best = null;
  if (pts) {
    const seen = new Set(), cand = [];
    L.forEach(q => [[q.na, q.a, q.h], [q.nb, q.b, q.h]].forEach(([id, p, hh]) => { if (seen.has(id) || exN.has(id)) return; seen.add(id); cand.push({id, p, h: hh}); }));
    (o.points || []).forEach(p => cand.push({p, h: 0, start: true}));
    // cantos do desenho livre (linhas, retângulos) ao mesmo nível
    if (!o.noFree) A.model.v.forEach((v, i) => { if (Math.abs(v[1] - yb) < 1e-4 && !wallVerts().has(i)) cand.push({p: [v[0], v[2]], h: 0, free: true}); });
    cand.forEach(c => {
      if (a && Math.hypot(c.p[0] - a[0], c.p[1] - a[1]) < 0.02) return;
      const s0 = A.scr(p3(c.p, yb)); if (!s0.ok) return;
      let d = Math.hypot(s0.x - x, s0.y - y) / ((c.free ? 15 : 24) * R);
      if (c.h) d = Math.min(d, segPx(x, y, p3(c.p, yb), p3(c.p, yb + c.h)).d / (13 * R));
      if (d < 1 && (!best || d < best.d)) best = {d, c};
    });
  }
  if (best && !lk) return out(best.c.p, best.c.start ? 'start' : best.c.free ? 'point' : 'end', {node: best.c.id, fix: [true, true]});
  // 2) corpo de uma parede → junta em T
  let wall = null;
  if (pts) {
    const hf = A.planMode || o.solid ? A.hitFace(x, y) : null, hid = hf && segOfFace(hf.fi);
    let bd = 14 * R; L.forEach(q => { if (exS.has(q.id)) return; const r = segPx(x, y, p3(q.a, yb), p3(q.b, yb)); if (r.d < bd) { bd = r.d; wall = {q, from: G}; } else if (!A.planMode) { const z = segPx(x, y, p3(q.a, yb + q.h), p3(q.b, yb + q.h)); if (z.d < 9 * R && z.d < bd) { bd = z.d; wall = {q, from: [q.a[0] + (q.b[0] - q.a[0]) * z.t, q.a[1] + (q.b[1] - q.a[1]) * z.t]}; } } });
    if (!wall && hid && !exS.has(hid) && Math.abs(seg(hid).y - yb) < 1e-3) wall = {q: seg(hid), from: [hf.p[0], hf.p[2]]};
  }
  if (!G && !wall) return null;
  if (!G) G = wall.from;
  // 3) direção
  let u = lk ? [lk[0], lk[2]] : null, kind = lk ? 'lock' : null;
  if (a && !u && axes) {
    const d = [G[0] - a[0], G[1] - a[1]], l = Math.hypot(d[0], d[1]), sG = A.scr(p3(G, yb));
    if (l > 1e-6) {
      let bs = 1;
      const tryDir = (v, k) => {
        const s = d[0] * v[0] + d[1] * v[1]; if (s <= 0) return;
        const pr = A.scr([a[0] + v[0] * s, yb, a[1] + v[1] * s]), px = Math.hypot(pr.x - sG.x, pr.y - sG.y), an = Math.acos(Math.min(1, s / l)) * 180 / Math.PI;
        const main = k !== 'diag', sc = px < 7 * R ? px / (7 * R) * 0.5 : Math.max(px / ((main ? 26 : 14) * R), an / (main ? 11 : 6));
        if (sc < bs - 1e-6) { bs = sc; u = v; kind = k; }
      };
      const bases = [[1, 0]].concat(o.dirs || []);
      bases.forEach((b, i) => { for (let k = 0; k < 8; k++) { const c = Math.cos(k * Math.PI / 4), s = Math.sin(k * Math.PI / 4), v = [b[0] * c - b[1] * s, b[0] * s + b[1] * c].map(z => Math.abs(z) < 1e-12 ? 0 : Math.abs(Math.abs(z) - 1) < 1e-12 ? Math.sign(z) : z); tryDir(v, k % 2 ? 'diag' : i ? 'perp' : 'axis'); } });
    }
  }
  const st = stepW(p3(G, yb)), ppm = A.pxPerM(p3(G, yb));
  // parede tocada: a ponta fica no eixo dela, no cruzamento com a direção presa
  if (wall) {
    const q = wall.q, w = [wall.from[0] - q.a[0], wall.from[1] - q.a[1]]; let t = w[0] * q.u[0] + w[1] * q.u[1], how = 'wall';
    if (a && u) { const den = u[0] * q.u[1] - u[1] * q.u[0]; if (Math.abs(den) > 0.05) { const e = [q.a[0] - a[0], q.a[1] - a[1]], s = (e[0] * q.u[1] - e[1] * q.u[0]) / den, tt = (e[0] * u[1] - e[1] * u[0]) / den; if (s > 0.01 && tt > -1e-6 && tt < q.len + 1e-6) { t = tt; how = 'cross'; } } }
    t = Math.max(0, Math.min(q.len, t));
    if (how === 'wall') {
      if (Math.abs(t - q.len / 2) * ppm < 11 * R) { t = q.len / 2; how = 'mid'; }
      else { const al = alignOn(q.a, q.u, t, ppm, 11 * R, L, yb, exN, null); if (al) { t = al.s; how = 'align'; } else t = Math.min(q.len, A.roundTo(t, st)); }
    }
    const P = [q.a[0] + q.u[0] * t, q.a[1] + q.u[1] * t];
    if (!(a && Math.hypot(P[0] - a[0], P[1] - a[1]) < 0.02)) return out(P, how === 'mid' ? 'mid' : 'wall', {seg: q.id, u: a && how === 'cross' ? u : null, kind, wdir: q.u, fix: [Math.abs(q.u[0]) < 1e-6, Math.abs(q.u[1]) < 1e-6]});
  }
  if (a && u) {
    let s = (G[0] - a[0]) * u[0] + (G[1] - a[1]) * u[1], type = 'dir', guide = null;
    if (best) { s = (best.c.p[0] - a[0]) * u[0] + (best.c.p[1] - a[1]) * u[1]; type = 'align'; guide = best.c.p; }
    else {
      const al = pts ? alignOn(a, u, s, ppm, 13 * R, L, yb, exN, o.points) : null; let eq = null;
      if (pts) L.forEach(q => { if (exS.has(q.id) || Math.abs(q.u[0] * u[1] - q.u[1] * u[0]) > 1e-3) return; const d = Math.abs(q.len - Math.abs(s)) * ppm; if (d < 13 * R && (!eq || d < eq.d)) eq = {d, s: q.len * Math.sign(s)}; });
      if (al && (!eq || al.d <= eq.d + 4)) { s = al.s; type = 'align'; guide = al.p; } else if (eq) { s = eq.s; type = 'equal'; } else s = A.roundTo(s, st);
    }
    return out([a[0] + u[0] * s, a[1] + u[1] * s], type, {u, kind, guide, fix: [false, false]});
  }
  if (a) { const d = [G[0] - a[0], G[1] - a[1]], l = Math.hypot(d[0], d[1]) || 1e-9, l2 = Math.max(st, A.roundTo(l, st)); return out([a[0] + d[0] / l * l2, a[1] + d[1] / l * l2], 'free', {fix: [false, false]}); }
  // sem âncora: grelha, com alinhamento a outros cantos em cada eixo
  const P = [A.roundTo(G[0], st), A.roundTo(G[1], st)], fix = [false, false], gd = [null, null];
  if (pts) [0, 1].forEach(k => { let b = 11 * R; L.forEach(q => [q.a, q.b].forEach(n => { const d = Math.abs(n[k] - G[k]) * ppm; if (d < b) { b = d; P[k] = n[k]; fix[k] = true; gd[k] = n; } })); });
  if (o.raw) { if (!fix[0]) P[0] = G[0]; if (!fix[1]) P[1] = G[1]; }
  return out(P, fix[0] || fix[1] ? 'align' : 'ground', {fix, guide: gd[0] || gd[1]});
}
// posição s ao longo de a+u·s em que se fica alinhado (na perpendicular) com um canto de outra parede
function alignOn(a, u, s, ppm, rad, L, yb, exN, extra) {
  let b = null;
  const t = p => { const w = [p[0] - a[0], p[1] - a[1]], k = w[0] * u[0] + w[1] * u[1], off = Math.abs(w[0] * u[1] - w[1] * u[0]), d = Math.abs(k - s) * ppm; if (off > 0.02 && k > 0.05 && d < rad && (!b || d < b.d - 1e-9)) b = {s: k, d, p}; };
  L.forEach(q => { if (!exN.has(q.na)) t(q.a); if (!exN.has(q.nb)) t(q.b); }); (extra || []).forEach(t);
  return b;
}
const SNAP_TXT = {start: 'fecha aqui', end: 'na ponta', point: 'no canto', wall: 'encosta à parede', mid: 'a meio da parede', align: 'alinhado', equal: 'igual à de frente'};
function angText(a, q) {   // só quando sai dos eixos
  let d = Math.abs(Math.atan2(q[1] - a[1], q[0] - a[0]) * 180 / Math.PI); if (d > 90) d = 180 - d;
  return d < 0.05 || d > 89.95 ? '' : (Math.round(d * 10) / 10).toString().replace('.', ',') + '°';
}
function showSnap(s, a) {
  if (!s) return;
  const col = s.type === 'end' || s.type === 'start' || s.type === 'point' ? 0x2f9e44 : s.type === 'wall' || s.type === 'mid' ? 0xd6336c : null;
  if (col != null) { A.setSnapPt(s.p, col); A.buzz({type: s.type, p: s.p}); } else A.buzz({type: 'x', p: [NaN, 0, 0]});
  if (s.guide) A.fxLine(p3(s.guide, s.p[1]), s.p, 0xd6336c, true);
}

/* ================================================================ parede fantasma (volume a 3D, à altura toda) */
const gMat = new THREE.MeshLambertMaterial({color: ACC, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide});
const gEdge = new THREE.LineBasicMaterial({color: ACC, transparent: true, opacity: 0.95});
const ghost = new THREE.Group(); ghost.visible = false; ghost.renderOrder = 7; A.scene.add(ghost);
EXT.onTheme.push(v => { const c = v('--sd-3d-sel', '#1a6fe0'); gMat.color.set(c); gEdge.color.set(c); });
function boxFoot(a, b, t, al) { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, n = [dz / l, -dx / l], lo = al === 'left' ? 0 : al === 'right' ? -t : -t / 2, hi = lo + t; return [[a, lo], [b, lo], [b, hi], [a, hi]].map(([p, k]) => [p[0] + n[0] * k, p[1] + n[1] * k]); }
function showGhost(walls, y, hh) {   // walls: [[a, b, t, al], …]
  while (ghost.children.length) { const c = ghost.children.pop(); c.geometry.dispose(); }
  walls.forEach(([a, b, t, al]) => {
    const P = boxFoot(a, b, t, al), v = [...P.map(p => p3(p, y + 0.002)), ...P.map(p => p3(p, y + hh))].flat();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setIndex([0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 4, 5, 6, 4, 6, 7]); const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals();
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); e.setIndex([0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7]);
    ghost.add(new THREE.Mesh(f, gMat), new THREE.LineSegments(e, gEdge));
  });
  ghost.visible = walls.length > 0; A.req();
}
const hideGhost = () => { if (ghost.visible) showGhost([], 0, 1); };

/* ================================================================ ferramenta Parede */
let roomMode = false;                 // «Divisão»: arrastar de canto a canto
let deadT = 0, deadP = [0, 0];
let autoPlan = false;                 // fomos nós que pusemos a vista de cima (para voltar a 3D no fim)
const TAP_PX = f => f ? 18 : 14, DBL = 450;
const opts = y => ({t: S.wallThickness, h: S.wallHeight, al: S.wallAlign, y: y || 0});
const xz = p => [p[0], p[2]];
const T_WALL = 'Arrasta para fazer uma parede, ou toca de canto em canto', T_ROOM = 'Arrasta de um canto ao outro da divisão';
const tool = {
  id: 'wall', key: 'w', lock: true, label: 'Comprimento',
  get hint() { return roomMode ? T_ROOM : T_WALL; },
  anchor() { const s = A.st; return s && s.pts && !s.room ? s.pts[s.pts.length - 1] : null; },
  activate() { if (S.wallTop !== false && !root.classList.contains('touring') && !A.planMode && SW() && !roofed()) { autoPlan = true; A.planView(true); } },
  cancel() { hideGhost(); $('doneBtn').style.display = 'none'; dims.hide(); },
  resume() { const s = A.st; $('doneBtn').style.display = s.room ? 'none' : 'flex'; A.hint(s.pts.length > 1 ? 'A parede continua do último ponto' : 'Continua: toca no ponto seguinte'); },
  beforeUndo() {   // anular a meio da corrente tira só a última parede; continua-se do canto anterior
    const s = A.st; if (!s || s.kind !== 'wall' || s.room || s.pts.length < 2) return null;
    const pts = s.pts.slice(0, -1), ids = s.segs.slice(0, -1), yb = s.yb;
    return () => { A.st = {kind: 'wall', pts, yb, segs: ids, tapT: 0, cur: null}; this.resume(); A.vlabel(); };
  },
  snapAt(x, y, finger) {
    const s = A.st, n = s ? s.pts.length : 0, a = n ? xz(s.pts[n - 1]) : null, dirs = [];
    if (n > 1) { const b = xz(s.pts[n - 2]), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; dirs.push([(a[0] - b[0]) / l, (a[1] - b[1]) / l]); }
    if (n) segs().forEach(q => { if (Math.abs(q.y - s.yb) < 1e-3 && segDist(a, q) < 0.01) dirs.push(q.u); });
    return snap(x, y, {yb: s ? s.yb : levelAt(x, y).y, finger, anchor: a, dirs, points: n >= 3 ? [xz(s.pts[0])] : []});
  },
  nearLast(x, y, finger, hover) { const s = A.st, p = s.pts[s.pts.length - 1], c = A.scr(p), r = hover ? 11 : finger ? 34 : 24; return Math.hypot(c.x - x, c.y - y) < r || (s.pts.length > 1 && segPx(x, y, p, [p[0], p[1] + S.wallHeight, p[2]]).d < r * 0.5); },
  down(x, y, finger) {
    if (!SW()) { A.toast('O motor de paredes não está carregado'); return; }
    clearTimeout(backT); const s = A.st; if (!s && A.evT - deadT < DBL && Math.hypot(x - deadP[0], y - deadP[1]) < 30) return;   // 3.º toque de quem carrega depressa
    dims.hide();
    if (roomMode) { roomDown(x, y, finger); return; }
    if (!s) {
      const q = snap(x, y, {yb: levelAt(x, y).y, finger}); if (!q) { A.hint('Aponta para o chão para começar a parede'); return; }
      A.st = {kind: 'wall', pts: [q.p], yb: q.p[1], segs: [], press: 'start', cur: null, tapT: 0, finger};
      $('doneBtn').style.display = 'flex'; A.clearFx(); showSnap(q); A.vlabel(); return;
    }
    s.finger = finger;
    if (this.nearLast(x, y, finger)) { s.press = 'end'; s.cur = null; hideGhost(); A.clearFx(); return; }
    s.press = 'far'; this.ghostTo(x, y, finger);
  },
  move(x, y, pressed, finger) {
    const s = A.st;
    if (roomMode) { roomMove(x, y, pressed, finger); return; }
    if (!s) { A.clearFx(); const q = SW() && snap(x, y, {yb: levelAt(x, y).y, finger}); if (q) { showSnap(q); A.chip(x, y, SNAP_TXT[q.type] || ''); } A.req(); return; }
    if (pressed && s.press !== 'far' && (s.maxd || 0) <= TAP_PX(finger)) return;   // tremor de um toque: ainda não é arrasto
    if (!pressed && this.nearLast(x, y, finger, true)) { s.cur = null; hideGhost(); A.clearFx(); A.chip(0, 0, ''); A.req(); return; }
    this.ghostTo(x, y, finger);
  },
  ghostTo(x, y, finger) {
    const s = A.st, a = s.pts[s.pts.length - 1], q = this.snapAt(x, y, finger); A.clearFx();
    if (!q || dist(q.p, a) < 0.03) { s.cur = null; hideGhost(); A.chip(0, 0, ''); A.req(); return; }
    s.cur = q.p; s.snap = q; const l = tapeLen(a, q.p);
    showGhost([[xz(a), q.q, S.wallThickness, S.wallAlign]], s.yb, S.wallHeight); showSnap(q);
    A.vlabel(fm(l)); A.chip(x, finger ? y - 96 : y, [fm(l) + ' m', angText(xz(a), q.q), SNAP_TXT[q.type]].filter(Boolean).join(' · ')); A.req();
  },
  release(x, y) {
    const s = A.st; if (!s) return;
    if (s.room) { roomUp(); return; }
    const drag = (s.maxd || 0) > TAP_PX(s.finger), how = s.press; s.press = null;
    if (!how) return;
    if (how === 'far') { if (s.cur) { this.addPt(s.cur); if (A.st) A.st.tapT = A.evT; } return; }
    if (drag) {
      if (!s.cur) { if (how === 'start' && s.pts.length === 1) { this.finish(); A.hint('Sem parede: arrasta mais longe'); } return; }   // foi e voltou: arrependeu-se
      if (this.addPt(s.cur) && A.st) this.finish(true);     // depois de um arrasto, carregar no chão começa outra parede
      return;
    }
    if (how === 'end' && s.tapT && A.evT - s.tapT < DBL) { deadT = A.evT; deadP = [x, y]; this.finish(); return; }
    s.tapT = A.evT; A.hint(s.pts.length > 1 ? 'A parede continua daqui. Toca 2× para acabar' : 'Agora toca no outro canto, ou arrasta a partir daqui');
  },
  addPt(p, typed) {
    const s = A.st, a = s.pts[s.pts.length - 1];
    if (dist(p, a) < 1e-6) return false;
    const r = addWall(a, p); if (!r) return false;
    const closed = s.pts.length >= 3 && dist(p, s.pts[0]) < 1e-6;
    s.pts.push(p); s.segs.push(r.seg); s.cur = null; s.dir = norm(sub(p, a)); A.setLock(null); hideGhost(); A.clearFx(); A.chip(0, 0, '');
    A.vlabel(fm(tapeLen(a, p, r.seg)));
    if (closed || r.room) { this.finish(true, r.room); return true; }
    A.hint(typed ? 'Continua para o canto seguinte. Toca 2× para acabar' : 'Continua, ou escreve a medida desta parede. 2× acaba'); lastLabel();
    return true;
  },
  value(nums) {
    const s = A.st;
    if (s.room) { roomValue(nums); return; }
    const a = s.pts[s.pts.length - 1], L = A.lock;
    if (s.pts.length > 1 && !L && !s.cur) { const n = s.pts.length, r = retype(s.pts[n - 2], s.pts[n - 1], Math.abs(nums[0]), A.popUndo()); if (r) { s.pts[n - 1] = r.b; s.segs[n - 2] = r.seg; } return; }
    let u = s.cur && dist(s.cur, a) > 1e-9 ? norm(sub(s.cur, a)) : L ? L.u : s.dir || [1, 0, 0]; u = norm([u[0], 0, u[2]]);
    const g = nums[0] < 0 ? mul(u, -1) : u; this.addPt(add(a, mul(g, Math.abs(nums[0]) + offAt(xz(a), [g[0], g[2]], a[1]))), true);
  },
  noAim() { hideGhost(); }, wantsAim() { const s = A.st; return !s.room && (s.pts.length < 2 || !!A.lock); }, defaultDir() { return A.st.dir || null; },
  revalue(nums, L) {   // já sem corrente: corrige a última parede (o app.js já tirou o passo do histórico)
    if (L.room) { roomValue(nums, L); return; }
    retype(L.a, L.b, Math.abs(nums[0]), L.base);
  },
  finish(quiet, room) {
    const s = A.st; if (!s) return; A.st = null; hideGhost(); A.clearFx(); A.chip(0, 0, ''); $('doneBtn').style.display = 'none'; A.setLock(null);
    if (room) { roomDone(room); back3D(); } else if (s.segs.length) { if (!quiet) back3D(); A.hint(quiet ? 'Parede feita. Arrasta outra, ou continua da ponta' : 'Paredes feitas. Com «Selecionar» podes mudá-las'); lastLabel(); }
    else A.hint(this.hint);
    A.req();
  }
};
function segDist(p, q) { const w = [p[0] - q.a[0], p[1] - q.a[1]], t = Math.max(0, Math.min(q.len, w[0] * q.u[0] + w[1] * q.u[1])); return Math.hypot(q.a[0] + q.u[0] * t - p[0], q.a[1] + q.u[1] * t - p[1]); }
/* medida «de fita»: numa ponta que encosta a meio de outra parede (T) conta-se a partir da face dela, não do eixo escondido lá dentro */
function offAt(p, u, y, not) {
  let o = 0; const N = []; for (const q of segs()) { if (q.id === not || Math.abs(q.y - y) > 1e-3 || segDist(p, q) > 2e-3) continue; const sn = Math.abs(q.u[0] * u[1] - q.u[1] * u[0]); if (sn < 0.2) continue;
    const ea = Math.hypot(q.a[0] - p[0], q.a[1] - p[1]) < 2e-3, eb = Math.hypot(q.b[0] - p[0], q.b[1] - p[1]) < 2e-3; if (!ea && !eb || N.some(z => Math.abs(z.u[0] * q.u[1] - z.u[1] * q.u[0]) < 1e-3)) o = Math.max(o, (q.t / 2 + q.c * Math.sign(q.n[0] * u[0] + q.n[1] * u[1])) / sn); N.push(q); }
  return o;
}
function offs(a, b, not) { const l = dist(a, b) || 1, u = [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; return [offAt(xz(a), u, a[1], not), offAt(xz(b), [-u[0], -u[1]], a[1], not)]; }
const tapeLen = (a, b, not) => { const [p, q] = offs(a, b, not); return Math.max(0, dist(a, b) - p - q); };
const REASON = 'Aqui não consegui fazer a parede';
/* faz já a parede no modelo: um passo de anular por parede */
function addWall(a, b, base, extra) {
  const n0 = rooms().length; base = base || A.snapJ(); let r;
  try { r = SW().add(A.model, xz(a), xz(b), opts(a[1])); } catch (e) { console.warn(e); r = {ok: false}; }
  if (!r || !r.ok) { A.model = JSON.parse(base); A.rebuild(); if (r && r.needsConfirm) ask(() => { addWall(a, b, base, extra); lastLabel(); }); else A.toast((r && r.reason) || REASON); return null; }
  A.lastOp = Object.assign({type: 'wall', base, a: a.slice(), b: b.slice(), seg: r.seg}, extra); A.commit(base); A.rebuild();
  const id = r.seg || (r.segs && r.segs[r.segs.length - 1]); A.lastOp && (A.lastOp.seg = id);
  A.emit('wall:add', {seg: id, segs: r.segs || [id], a: xz(a), b: xz(b), len: dist(a, b)});
  const R = rooms(); let room = null; if (R.length > n0) room = R.filter(q => (q.segs || []).includes(id)).sort((p, q) => p.area - q.area)[0] || R[R.length - 1];
  return {seg: id, room};
}
/* «escreve a medida» logo a seguir: a última parede fica com esse comprimento (a 1.ª ponta não mexe) */
function retype(a, b, l, base) {
  if (!(l > 0.01)) { A.toast('Escreve um comprimento maior'); A.commit(base); return null; }
  const id = A.lastOp && A.lastOp.seg, q = id && seg(id), l0 = l, of = offs(a, b, id); l += of[0] + of[1]; const ends = q && deg(q.na) > 1 && deg(q.nb) > 1;
  if (ends) {   // as duas pontas já estão ligadas: estica como na seleção, para não descolar as outras paredes
    const cur = A.snapJ(), atA = Math.hypot(q.a[0] - a[0], q.a[1] - a[2]) < 1e-4; let r;
    try { r = SW().setLength(A.model, id, l, {fixed: atA ? 'a' : 'b', measure: 'axis'}); } catch (e) { console.warn(e); r = {ok: false}; }
    if (!r || !r.ok) { A.model = JSON.parse(cur); A.commit(base); A.rebuild(); A.toast((r && r.reason) || 'Não consegui mudar este comprimento'); return null; }
    const q2 = W().s[id], nb = q2 && W().n[atA ? q2.b : q2.a], b2 = nb ? p3(nb, b[1]) : add(a, mul(norm(sub(b, a)), l));
    A.lastOp = {type: 'wall', base, a, b: b2, seg: id, typed: true}; A.commit(base); A.rebuild(); done(b2); return {b: b2, seg: id};
  }
  l = l0 + of[0]; const b2 = add(a, mul(norm(sub(b, a)), l)); A.model = JSON.parse(base); cache = {}; const r = addWall(a, b2, base, {typed: true});
  if (r) done(b2); return r ? {b: b2, seg: r.seg} : null;
  function done(p) { A.emit('wall:edit', {seg: A.lastOp.seg, what: 'length', len: l0}); A.vlabel(fm(l0)); A.hint('Parede com ' + fm(l0) + ' m'); lastLabel(); }
}
/* ---- Divisão: retângulo de canto a canto, medido por dentro (é o que cabe na sala). Encosta às paredes que já existem ---- */
function roomDown(x, y, finger) {
  if (A.st) { A.st.press = 'far'; roomMove(x, y, true, finger); return; }
  const yb = levelAt(x, y).y, q = snap(x, y, {yb, finger}); if (!q) return;
  A.st = {kind: 'wall', room: true, pts: [q.p], yb: q.p[1], c: q.q, fix: q.fix, press: 'start', cur: null, tapT: 0, finger, segs: []}; A.clearFx(); showSnap(q); A.vlabel('ex. 4;3');
  A.hint('Leva até ao canto oposto. Ou escreve, ex. 4;3');
}
function roomAxes(s, W0, D0, sx, sz, fx, fz) {   // eixos das 4 paredes a partir das medidas por dentro
  const t = S.wallThickness, x0 = s.fix[0] ? s.c[0] : s.c[0] - sx * t / 2, z0 = s.fix[1] ? s.c[1] : s.c[1] - sz * t / 2;
  const x1 = fx != null ? fx : x0 + sx * (W0 + t), z1 = fz != null ? fz : z0 + sz * (D0 + t); return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
}
function roomMove(x, y, pressed, finger) {
  const s = A.st; A.clearFx();
  if (!s) { const q = SW() && snap(x, y, {yb: levelAt(x, y).y, finger}); if (q) { showSnap(q); A.chip(x, y, SNAP_TXT[q.type] || ''); } A.req(); return; }
  if (pressed && s.press === 'start' && (s.maxd || 0) <= TAP_PX(finger)) return;
  const q = snap(x, y, {yb: s.yb, finger, raw: true}); if (!q) return;
  const t = S.wallThickness, st = stepW(q.p), sx = Math.sign(q.q[0] - s.c[0]) || 1, sz = Math.sign(q.q[1] - s.c[1]) || 1;
  const ix = s.fix[0] ? s.c[0] + sx * t / 2 : s.c[0], iz = s.fix[1] ? s.c[1] + sz * t / 2 : s.c[1];
  let w = Math.abs(q.q[0] - ix) - (q.fix[0] ? t / 2 : 0), d = Math.abs(q.q[1] - iz) - (q.fix[1] ? t / 2 : 0);
  if (!q.fix[0]) w = A.roundTo(w, st); if (!q.fix[1]) d = A.roundTo(d, st);
  if (w < 0.2 || d < 0.2) { s.cur = null; hideGhost(); A.chip(0, 0, ''); A.req(); return; }
  const P = roomAxes(s, w, d, sx, sz, q.fix[0] ? q.q[0] : null, q.fix[1] ? q.q[1] : null);
  s.cur = P; s.w = w; s.d = d; s.sx = sx; s.sz = sz;
  showGhost(P.map((p, i) => [p, P[(i + 1) % 4], t, 'center']), s.yb, S.wallHeight); showSnap(q);
  A.vlabel(fs(w) + ';' + fs(d)); A.chip(x, finger ? y - 96 : y, fm(w) + ' × ' + fm(d) + ' m · ' + fa(w * d) + ' m²'); A.req();
}
function roomUp() {
  const s = A.st, drag = (s.maxd || 0) > TAP_PX(s.finger), how = s.press; s.press = null;
  if (how === 'start' && !drag) { A.hint('Agora toca no canto oposto. Ou escreve, ex. 4;3'); return; }
  if (!s.cur) { if (how === 'start') tool.finish(true); return; }
  A.st = null; roomCommit(s, s.cur, s.w, s.d);
}
function roomCommit(s, P, w, d, base) {
  hideGhost(); A.clearFx(); A.chip(0, 0, ''); base = base || A.snapJ(); let r;
  try { r = SW().addPath(A.model, P, Object.assign(opts(s.yb), {al: 'center'}), true); } catch (e) { console.warn(e); r = {ok: false}; }
  if (!r || !r.ok) { A.model = JSON.parse(base); A.rebuild(); if (r && r.needsConfirm) ask(() => roomCommit(s, P, w, d, base)); else A.toast((r && r.reason) || 'Não consegui fazer esta divisão aqui'); return; }
  A.lastOp = {type: 'wall', base, room: {c: s.c, fix: s.fix, yb: s.yb, sx: s.sx || 1, sz: s.sz || 1, w, d, P}}; A.commit(base); A.rebuild();
  A.emit('wall:add', {segs: r.segs || [], room: true, w, d}); A.vlabel(fs(w) + ';' + fs(d));
  const c = [(P[0][0] + P[2][0]) / 2, (P[0][1] + P[2][1]) / 2], R = rooms().find(q => q.center && Math.hypot(q.center[0] - c[0], q.center[1] - c[1]) < 0.3);
  roomDone(R || {area: w * d}, true); back3D(); lastLabel();
}
function roomValue(nums, L) {
  const w = Math.abs(nums[0]), d = Math.abs(nums[1] ?? (L ? L.room.d : nums[0])); if (!(w > 0.2 && d > 0.2)) { A.toast('Escreve as duas medidas, ex. 4;3'); if (L) A.commit(L.base); return; }
  const s = L ? L.room : A.st; if (!L) A.st = null; const sx = s.sx || 1, sz = s.sz || -1; Object.assign(s, {sx, sz});
  if (L) { A.model = JSON.parse(L.base); cache = {}; }
  roomCommit(s, roomAxes(s, w, d, sx, sz), w, d, L ? L.base : null);
}
function roomDone(room, made) { const a = room && room.area; A.toast((made ? 'Divisão feita' : 'Divisão fechada') + (a ? ' · ' + fa(a) + ' m² por dentro' : '')); A.hint('Divisão pronta. Com «Selecionar» pões portas e janelas'); }
A.registerTool(tool);
$('doneBtn').addEventListener('click', () => { if (A.st && A.st.kind === 'wall') tool.finish(); });
addEventListener('keydown', e => { if (e.key === 'Enter' && A.st && A.st.kind === 'wall' && !/INPUT|TEXTAREA/.test(e.target.tagName)) tool.finish(); });

/* vista de cima enquanto se desenha (definição «Desenhar paredes de cima», lembrada) */
function roofed() {   // há telhado/laje por cima das divisões? então de cima não se veria nada
  const m = A.model, top = Math.max(0, ...segs().map(q => q.y + q.h)); let R = rooms().map(r => r.center).filter(Boolean);
  if (!R.length) { const L = m.v.filter(p => p[1] > 1.8); if (!L.length) return false; const b = A.modelBox(); R = [[(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2]]; }
  return m.f.some(f => { if (f.w) return false; const n = K.faceNormal(m, f); if (Math.abs(n[1]) < 0.25) return false; const V = f.o.map(i => m.v[i]); if (Math.min(...V.map(p => p[1])) < Math.max(1.8, top - 0.6)) return false; const P = V.map(p => [p[0], p[2]]); return R.some(c => K.inRegion(c, P, [])); });
}
let backT = 0;
function back3D() { if (!autoPlan) return; clearTimeout(backT); backT = setTimeout(() => { if (autoPlan && A.planMode && !A.st) { autoPlan = false; A.planView(false); } }, 900); }   // quem carregar logo a seguir continua de cima

/* ================================================================ faixa da ferramenta (Parede e Mover) */
const strip = $('toolStrip'); let pop = null, copyOn = false;
const alTxt = {left: 'À esquerda', center: 'Ao centro', right: 'À direita'};
const tile = (id, val, cap, on, ic) => `<button type="button" class="ts-b${on ? ' on' : ''}" data-ts="${id}"${on != null ? ` aria-pressed="${!!on}"` : ' aria-haspopup="true"'}>${ic ? ico(ic) : `<b>${val}</b>`}<span>${cap}</span></button>`;
function drawStrip() {
  const t = A.tool; closePop();
  if (t === 'wall') strip.innerHTML = tile('room', '', 'Divisão', roomMode, 'rect') + tile('t', fcm(S.wallThickness) + ' cm', 'Espessura') + tile('h', fm(S.wallHeight) + ' m', 'Altura') + tile('top', '', 'De cima', A.planMode, 'plan') + tile('al', ({left: 'Esq.', center: 'Centro', right: 'Dir.'})[S.wallAlign], 'Da linha');
  else if (t === 'move') strip.innerHTML = tile('mv', '', 'Mover', !copyOn, 'move') + tile('cp', '', 'Copiar', copyOn, 'copy');
  else strip.innerHTML = '';
  strip.classList.toggle('show', t === 'wall' || t === 'move'); strip.dataset.tool = t; root.dataset.tool = t; const sc = $('opts'); if (sc) sc.scrollLeft = 0;
  if (window.SkretchShell) window.SkretchShell.measure();
}
function closePop() { if (pop) { pop.remove(); pop = null; } }
function openPop(btn, title, items, cur, pick, foot) {
  const same = pop && pop.dataset.for === btn.dataset.ts; closePop(); if (same) return;
  pop = h('div', 'ts-pop'); pop.dataset.for = btn.dataset.ts; pop.setAttribute('role', 'menu');
  pop.innerHTML = `<h4>${title}</h4><div class="ts-row">${items.map(([v, tx]) => `<button type="button" role="menuitemradio" aria-checked="${v === cur}" class="${v === cur ? 'on' : ''}" data-v="${v}">${tx}</button>`).join('')}</div>${foot ? `<button type="button" class="ts-foot" data-v="all">${foot}</button>` : ''}`;
  pop.onclick = e => { const b = e.target.closest('[data-v]'); if (b) pick(b.dataset.v); };
  document.body.append(pop); const r = btn.getBoundingClientRect(), w = pop.offsetWidth;
  pop.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; pop.style.bottom = Math.round(innerHeight - r.top + 10) + 'px';
}
function wallProp(k, v) { saveSet(k === 't' ? 'wallThickness' : k === 'h' ? 'wallHeight' : 'wallAlign', v); drawStrip(); if (A.st && A.st.kind === 'wall' && A.st.cur) hideGhost(); }
function popFor(k, btn) {
  const n = segs().length, foot = n ? 'Mudar também ' + (n === 1 ? 'a parede já feita' : 'as ' + n + ' paredes já feitas') : '';
  const all = () => { const v = k === 't' ? S.wallThickness : S.wallHeight; closePop(); setProp('all', {[k]: v}, (k === 't' ? 'Espessura' : 'Altura') + ' mudada em todas as paredes'); };
  const other = () => { closePop(); keypad({title: k === 't' ? 'Espessura das paredes' : 'Altura das paredes', value: k === 't' ? S.wallThickness : S.wallHeight, min: k === 't' ? 0.05 : 0.3, max: k === 't' ? 1 : 10, unit: k === 't' ? 'cm' : null, onDone: v => wallProp(k, v)}); };
  if (k === 't') openPop(btn, 'Espessura', [[0.11, '11 cm'], [0.15, '15 cm'], [0.25, '25 cm'], ['x', 'Outra']], S.wallThickness, v => v === 'all' ? all() : v === 'x' ? other() : wallProp('t', +v), foot);
  if (k === 'h') openPop(btn, 'Altura', [[2.4, '2,40'], [2.5, '2,50'], [2.7, '2,70'], [3, '3,00'], ['x', 'Outra']], S.wallHeight, v => v === 'all' ? all() : v === 'x' ? other() : wallProp('h', +v), foot);
  if (k === 'al') openPop(btn, 'A parede cresce', [['left', alTxt.left], ['center', alTxt.center], ['right', alTxt.right]], S.wallAlign, v => wallProp('al', v));
}
strip.addEventListener('click', e => {
  const b = e.target.closest('[data-ts]'); if (!b) return; const k = b.dataset.ts;
  if (k === 'room') { roomMode = !roomMode; const s = A.st; if (s && s.kind === 'wall') tool.finish(true); dims.hide(); drawStrip(); A.hint(tool.hint); }
  else if (k === 'top') { const on = !A.planMode; saveSet('wallTop', on); autoPlan = false; A.planView(on); setTimeout(drawStrip, 0); }
  else if (k === 'mv' || k === 'cp') { copyOn = k === 'cp'; drawStrip(); A.hint(copyOn ? 'Arrasta o que queres copiar até ao sítio novo' : 'Arrasta o que queres mover'); }
  else popFor(k, b);
});
document.addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target) && !strip.contains(e.target)) closePop(); }, true);
A.on('wall:add', () => { if (A.tool === 'wall') setTimeout(() => root.classList.add('quiet'), 1800); });
A.on('tool', () => { root.classList.remove('quiet'); if (['wall', 'line', 'rect', 'tape', 'push', 'offset', 'erase', 'paint', 'floor', 'skirt'].includes(A.tool) && F().selected && F().selected().length) F().clearSel(); if (A.tool !== 'wall') { hideGhost(); back3D(); } if (A.tool !== 'move') copyOn = false; if (A.tool !== 'select' && A.tool !== 'move') clearW(); dims.hide(); drawStrip(); sync(); });
let lastPlan = null, xr = false; EXT.onFrame.push(() => { const x = A.tool === 'wall' && !A.planMode && segs().length > 0; if (x !== xr) A.setXray(xr = x); if (A.planMode !== lastPlan) { lastPlan = A.planMode; if (!lastPlan) autoPlan = false; if (A.tool === 'wall') { const b = strip.querySelector('[data-ts=top]'); if (b) { b.classList.toggle('on', lastPlan); b.setAttribute('aria-pressed', lastPlan); } } } });

/* ================================================================ teclado de medidas por cima da doca */
const padBox = h('div', 'wpad'); padBox.id = 'wallPad'; document.body.append(padBox);
function keypad(o) {
  const KP = window.MeasureKeypad; if (!KP) return; if (KP.isOpen()) KP.close(false);
  padBox.innerHTML = `<div class="wpad-h"><b>${esc(o.title)}</b><button type="button" class="wpad-x">Cancelar</button></div>${o.ends ? `<div class="wpad-e"><span>Qual a ponta que mexe?</span><div class="seg">${o.ends.map((t, i) => `<button type="button" data-e="${i}" class="${i === (o.end || 0) ? 'on' : ''}">${t}</button>`).join('')}</div></div>` : ''}`;
  let cancelled = false; padBox.classList.add('show'); root.classList.add('wpadOn'); hideCard(true);
  KP.open({host: padBox, value: o.value, min: o.min, max: o.max, unit: o.unit || undefined, label: o.title,
    onInput: v => { if (o.onInput) o.onInput(v); }, onDone: v => { if (!cancelled) o.onDone(v); },
    onClose: ok => { padBox.classList.remove('show'); root.classList.remove('wpadOn'); hideCard(false); if ((!ok || cancelled) && o.onCancel) o.onCancel(); if (o.onClose) o.onClose(); A.req(); }});
  padBox.querySelector('.wpad-x').onclick = () => { cancelled = true; KP.close(false); };
  padBox.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { padBox.querySelectorAll('[data-e]').forEach(z => z.classList.toggle('on', z === b)); o.onEnd(+b.dataset.e); });
  if (o.at) reveal(o.at);
}
padBox.addEventListener('pointerdown', e => e.stopPropagation());
EXT.onBack.push(() => { if (padBox.classList.contains('show')) { padBox.querySelector('.wpad-x').click(); return true; } if (card.classList.contains('show') && (panel !== 'main')) { panel = 'main'; drawCard(); return true; } if (ids.size && A.tool === 'select' && !A.st) { clearW(); return true; } return false; });
// a parede que se está a medir não fica escondida atrás do teclado
function reveal(P) {
  requestAnimationFrame(() => { const lim = padBox.getBoundingClientRect().top - 60, c = A.scr(P), top = 150; if (c.y < lim && c.y > top) return;
    const n = A.camera.getWorldDirection(new THREE.Vector3()).toArray(), p0 = A.rayPlane(A.setRay(c.x, c.y), P, n), p1 = A.rayPlane(A.setRay(c.x, (lim + top) / 2), P, n); if (!p0 || !p1) return;
    const d = T3(sub(p0, p1)); A.camera.position.add(d); A.target.add(d); A.req(); });
}

/* ================================================================ camada sobre o modelo: pegas, cotas, nomes das divisões, menu */
const ov = h('div', 'wov'); ov.id = 'wallOv'; A.stage.append(ov);
const card = h('div', 'wcard'); card.id = 'wallCard'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Parede selecionada'); A.stage.append(card);
[ov, card].forEach(e => ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'contextmenu'].forEach(t => e.addEventListener(t, z => { if (z.target !== ov) z.stopPropagation(); })));
const stageR = () => A.stage.getBoundingClientRect();
const at = (P, sr) => { const s = A.scr(P); return {x: s.x - sr.left, y: s.y - sr.top, ok: s.ok}; };
const put = (e, x, y) => { e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; };

/* ---- cota tocável da última parede (e as duas medidas da divisão acabada de fazer) ---- */
const dims = {
  els: [], list: [],
  hide() { this.els.forEach(e => e.remove()); this.els = []; this.list = []; },
  show(list) { this.hide(); this.list = list; list.forEach(d => { const e = h('button', 'wlab', `<span>${d.text}</span>`); e.type = 'button'; e.setAttribute('aria-label', 'Mudar medida: ' + d.text); e.onclick = d.tap; ov.append(e); this.els.push(e); }); this.place(stageR()); },
  place(sr) { const busy = A.st && A.st.press; this.list.forEach((d, i) => { const p = at(d.p, sr), q = at(d.q, sr), l = Math.hypot(q.x - p.x, q.y - p.y) || 1, e = this.els[i]; e.classList.toggle('off', !p.ok || !!busy); put(e, p.x + (q.x - p.x) / l * 30, p.y + (q.y - p.y) / l * 30); }); }
};
function lastLabel() {
  const L = A.lastOp; if (A.tool !== 'wall' || !L || L.type !== 'wall') { dims.hide(); return; }
  if (L.room) {
    const {P, w, d, yb} = L.room, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = m(P[0], P[2]), mk = (a, b, v, i) => { const k = m(a, b); return {p: p3(k, yb), q: p3([2 * k[0] - c[0], 2 * k[1] - c[1]], yb), text: fm(v) + ' m',
      tap: () => keypad({title: i ? 'Fundo da divisão (por dentro)' : 'Largura da divisão (por dentro)', value: v, min: 0.3, max: 60, at: p3(k, yb), onDone: z => { const l0 = A.lastOp; if (l0 !== L) return; A.popUndo(); roomValue(i ? [L.room.w, z] : [z, L.room.d], L); }})}; };
    dims.show([mk(P[3], P[2], w, 0), mk(P[1], P[2], d, 1)]); return;
  }
  const a = xz(L.a), b = xz(L.b), k = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d0 = dist(L.a, L.b) || 1, l = tapeLen(L.a, L.b, L.seg), n = [(b[1] - a[1]) / d0, -(b[0] - a[0]) / d0];
  dims.show([{p: p3(k, L.a[1]), q: p3([k[0] - n[0], k[1] - n[1]], L.a[1]), text: fm(l) + ' m', tap: () => keypad({title: 'Comprimento desta parede', value: l, min: 0.05, max: 60, at: p3(k, L.a[1]), onDone: z => { if (A.lastOp !== L) return; const s = A.st, r = retype(L.a, L.b, z, A.popUndo()); if (r && s && A.st === s && s.pts.length > 1) { s.pts[s.pts.length - 1] = r.b; s.segs[s.segs.length - 1] = r.seg; s.cur = null; } }})}]);
}

/* ================================================================ seleção da parede inteira */
const ids = new Set(); let multi = false, hitT = null, hitP = null, panel = 'main', face = null, hidden = false, selKey = '';
EXT.wallSel = () => ids.size > 0 || !!face;
function sync() {   // o realce usa a seleção normal (A.sel), com todas as faces da parede
  if (W()) { ids.forEach(id => { if (!W().s[id]) ids.delete(id); }); walls([...ids]).forEach(w => w.ids.forEach(i => ids.add(i))); } else ids.clear();
  if (ids.size) { A.sel.f.clear(); A.sel.e.clear(); facesOf(ids).forEach(i => A.sel.f.add(i)); }
  if (face && (!A.sel.f.has(face.fi) || A.sel.f.size !== 1 || !A.model.f[face.fi] || A.model.f[face.fi].w !== face.id)) face = null;
  const k = [...ids].join() + '|' + (face ? face.fi : '') + '|' + multi; if (k !== selKey) { selKey = k; A.emit('select', {walls: [...ids], face: face ? face.fi : null}); }
}
EXT.onRebuild.push(() => { sync(); if (!drag) drawCard(); freeKey = null; });
function selectWalls(list, o) {
  o = o || {}; if (F().clearSel && F().selected().length) F().clearSel(); ids.clear(); list.forEach(i => ids.add(i)); face = null; multi = !!o.multi; panel = 'main'; if (!o.keep) hitT = hitP = null;
  A.setHL([]); A.sel.f.clear(); A.sel.e.clear(); sync(); A.drawSel(); drawCard(); A.req();
  const n = walls(ids).length; if (n === 1) A.hint('Arrasta as pegas, ou toca numa medida para a escrever'); else if (n) A.hint(n + ' paredes selecionadas');
}
function clearW() { if (!ids.size && !face) return; ids.clear(); face = null; multi = false; panel = 'main'; A.clearSel(); sync(); drawCard(); A.req(); }
function enterFace(id, fi) { ids.clear(); multi = false; face = {id, fi}; A.sel.f.clear(); A.sel.e.clear(); A.sel.f.add(fi); sync(); A.drawSel(); drawCard(); A.hint('Só esta face, para desenhar à vontade. Toca nela outra vez para voltar à parede'); A.req(); }
/* parede debaixo do ponto: face da parede, ou uma aresta que é dela */
function wallAt(x, y, finger) {
  if (!W()) return null; const hf = A.hitFace(x, y), pe = A.pickEdge(x, y, finger ? 14 : 10); let id = hf ? segOfFace(hf.fi) : null; if (hf && !id) return null;   // a face tocada é desenho livre, mesmo encostada à parede
  if (pe && (!hf || pe.d < 8)) { const [a, b] = A.model.e[pe.ei], wv = wallVerts(); if (!(wv.has(a) && wv.has(b))) return null; if (!id) { const f = A.model.f.find(f => f.w && K.loopsOf(f).some(L => L.includes(a) && L.includes(b))); id = f ? f.w : null; } }
  return id ? {id, hf, fi: hf && segOfFace(hf.fi) === id ? hf.fi : null} : null;
}
function tapWall(q) {
  const s = wallOf(q.id); if (q.hf) { hitP = q.hf.p; hitT = (hitP[0] - s.a[0]) * s.u[0] + (hitP[2] - s.a[1]) * s.u[1]; } else hitT = hitP = null;
  if (multi) { const on = ids.has(q.id); s.ids.forEach(i => on ? ids.delete(i) : ids.add(i)); if (!ids.size) { clearW(); return; } A.sel.f.clear(); sync(); A.drawSel(); drawCard(); const n = walls(ids).length; A.hint(n + (n > 1 ? ' paredes selecionadas' : ' parede selecionada')); A.req(); return; }
  if (ids.has(q.id) && walls(ids).length === 1 && q.fi != null) { enterFace(q.id, q.fi); return; }
  selectWalls([q.id], {keep: true});
}
EXT.downHooks.push((t, x, y, finger) => {
  if (A.st && A.st.kind !== 'wallMove') return false;
  if (t === 'select') { const q = wallAt(x, y, finger); if (q) { tapWall(q); return true; } if (multi && ids.size) return true; if (ids.size || face) clearW(); setTimeout(() => A.emit('select', {walls: [], faces: [...A.sel.f], edges: [...A.sel.e]}), 0); return false; }
  if (t === 'erase') { const q = wallAt(x, y, finger); if (!q) return false; removeWalls(wallOf(q.id).ids); return true; }
  if (t === 'move') return moveDown(x, y, finger);
  return false;
});
EXT.moveHooks.push((t, x, y, pressed, finger) => {
  if (A.st && A.st.kind === 'wallMove') { moveMove(x, y, pressed, finger); return true; }
  if (A.st || !['select', 'erase', 'move'].includes(t)) return false;
  const q = wallAt(x, y, finger); if (!q) return false; if (pressed) return true; A.clearFx(); A.setHL(ids.has(q.id) ? [] : facesOf(new Set(wallOf(q.id).ids))); A.chip(0, 0, ''); return true;
});
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !ids.size) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); e.stopImmediatePropagation(); removeWalls([...ids]); } else if (e.key === 'Escape') clearW();
}, true);

/* ---- operações (cada uma é um passo de anular) ---- */
function op(fn, msg, what, keep) {
  const base = A.snapJ(); let r; try { r = fn(A.model); } catch (e) { console.warn(e); r = {ok: false}; }
  if (!r || r.ok === false) { A.model = JSON.parse(base); A.rebuild(); if (r && r.needsConfirm) ask(() => op(fn, msg, what, keep)); else A.toast((r && r.reason) || 'Não consegui mudar esta parede'); return null; }
  A.lastOp = null; const L = [...ids]; if (keep) { ids.clear(); [].concat(keep(r) || []).forEach(i => ids.add(i)); }
  A.commit(base); A.rebuild(); A.emit('wall:edit', Object.assign({segs: L}, what)); if (msg) A.toast(typeof msg === 'function' ? msg(r) : msg); return Object.assign({base}, r);
}
const setProp = (list, p, msg) => op(m => SW().set(m, list, p), msg, {what: Object.keys(p)[0], value: Object.values(p)[0]});
function removeWalls(L) {
  const n = walls(L).length, c = {}; L.forEach(i => ((info(i) || {}).openings || []).forEach(o => { const k = o.kind || 'abertura'; c[k] = (c[k] || 0) + 1; }));
  const extra = Object.keys(c).map(k => c[k] + ' ' + k + (c[k] > 1 ? 's' : '')).join(' e ');
  if (op(m => SW().remove(m, L), (n > 1 ? n + ' paredes apagadas' : 'Parede apagada') + (extra ? ', com ' + extra : ''), {what: 'remove', segs: L}, () => [])) { multi = false; clearW(); A.setHL([]); }
}
function sides(q) {   // que lado dá para uma divisão? (vários pontos: outra parede pode encostar mesmo a meio)
  const t = k => { for (const f of [0.5, 0.25, 0.75, 0.1, 0.9]) { const o = q.c + k * (q.t / 2 + 0.08), p = [q.a[0] + q.u[0] * q.len * f + q.n[0] * o, q.a[1] + q.u[1] * q.len * f + q.n[1] * o], r = rooms().find(r => K.inRegion(p, r.poly, r.holes || [])); if (r) return r; } return null; };
  return {L: t(1), R: t(-1)};
}
const sideName = (sd, k) => sd[k] ? 'por dentro' : sd[k === 'L' ? 'R' : 'L'] ? 'por fora' : '';
function lenPad(id, k) {
  const q = wallOf(id), sd = sides(q), v0 = lens(q)[k], name = sideName(sd, k), sc = [A.scr(p3(q.a, q.y)), A.scr(p3(q.b, q.y))];
  const horiz = Math.abs(sc[1].x - sc[0].x) > Math.abs(sc[1].y - sc[0].y), first = horiz ? sc[0].x < sc[1].x : sc[0].y < sc[1].y, names = horiz ? ['Esquerda', 'Direita'] : ['De cima', 'De baixo'];
  // ordem dos botões: [esquerda/cima, direita/baixo]; por omissão mexe a ponta livre, ou a da direita
  const endAt = b => (b === 0) === first ? 'a' : 'b', free = deg(q.na) === 1 && deg(q.nb) > 1 ? 'a' : deg(q.nb) === 1 ? 'b' : first ? 'b' : 'a'; let mv = free;
  live({title: 'Comprimento' + (name ? ' ' + name : ''), value: v0, min: 0.05, max: 60, at: p3([(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2], q.y), ends: names, end: endAt(0) === mv ? 0 : 1, setEnd: b => { mv = endAt(b); markEnd(mv); }},
    (m, z) => Math.abs(z - v0) < 1e-9 ? {ok: true} : stretch(m, q, mv, q.len + z - v0), z => 'Parede com ' + fm(z) + ' m' + (name ? ' ' + name : ''), 'length');
  markEnd(mv);
}
function markEnd(e) { ov.querySelectorAll('.wh').forEach(x => x.classList.toggle('mv', x.dataset.h === e)); }
/* teclado com o resultado ao vivo no modelo; Cancelar volta ao que estava */
function live(o, fn, msg, what) {
  const base = A.snapJ(), src = A.model, keep = [...ids]; let last = null, cur = o.value;
  const apply = v => { const m = light(src); let r; try { r = forced(() => fn(m, v)); } catch (e) { console.warn(e); r = {ok: false}; } last = r; if (r && r.ok !== false) { A.model = m; cache = {}; A.rebuild(); } };
  A.st = {kind: 'wallPad', base};
  keypad(Object.assign(o, {onInput: v => { cur = v; if (v >= (o.min || 0)) A.preview(() => { if (A.st && A.st.kind === 'wallPad') apply(v); }); }, onEnd: b => { o.setEnd(b); apply(cur); markEndLater(); },
    onDone: v => { A.st = null; if (Math.abs(v - o.value) < 1e-6 && !(last && last.ok)) { restore(); return; } A.model = JSON.parse(base); cache = {}; keep.forEach(i => ids.add(i)); op(m => fn(m, v), msg(v), {what, value: v}); }, onCancel: () => { A.st = null; restore(); }}));
  function restore() { A.model = JSON.parse(base); keep.forEach(i => ids.add(i)); A.rebuild(); }
  function markEndLater() { requestAnimationFrame(() => { const b = padBox.querySelector('[data-e].on'); if (b) o.setEnd(+b.dataset.e); }); }
}
function heightPad(list) { const q = wallOf(list[0]), many = walls(list).length > 1; live({title: many ? 'Altura das paredes' : 'Altura da parede', value: q.h, min: 0.3, max: 10, at: p3(q.a, q.y)}, (m, v) => SW().set(m, list, {h: v}), v => 'Altura: ' + fm(v) + ' m', 'h'); }
function thickPad(list) { const q = wallOf(list[0]), many = walls(list).length > 1; live({title: many ? 'Espessura das paredes' : 'Espessura da parede', value: q.t, min: 0.05, max: 1, unit: 'cm', at: p3(q.a, q.y)}, (m, v) => SW().set(m, list, {t: v}), v => 'Espessura: ' + fcm(v) + ' cm', 't'); }

/* ---- porta ou janela no sítio tocado (ou a meio), sem ir ao catálogo ---- */
function addOpening(kind) {
  const id = [...ids][0], q = wallOf(id), lib = window.Library, want = kind === 'door' ? 'porta-simples' : 'janela-batente-2'; if (!lib || !EXT.lib) return;
  const item = lib.items.find(i => i.id === want) || lib.items.find(i => i.cat === (kind === 'door' ? 'portas' : 'janelas')); if (!item) return;
  const cut = EXT.lib.cut(item) || {w: 0.9}, m0 = cut.w / 2 + q.t / 2 + 0.05, busy = [];
  (A.model.inst || []).forEach(it => { const d = A.model.defs[it.def]; if (!d || !d.cut) return; const w = [it.T[12] - q.a[0], it.T[14] - q.a[1]], t = w[0] * q.u[0] + w[1] * q.u[1], off = Math.abs(w[0] * q.n[0] + w[1] * q.n[1]); if (off < 0.6 && t > -0.2 && t < q.len + 0.2) busy.push([t - d.cut.w / 2 - 0.08, t + d.cut.w / 2 + 0.08]); });
  const want0 = hitT == null ? q.len / 2 : hitT, ok = t => t >= m0 - 1e-6 && t <= q.len - m0 + 1e-6 && !busy.some(([a, b]) => t + cut.w / 2 > a && t - cut.w / 2 < b); let t = null;
  for (let k = 0; k <= q.len * 20 && t == null; k++) for (const s of [1, -1]) { const z = Math.max(m0, Math.min(q.len - m0, A.roundTo(want0, 0.05))) + s * k * 0.05; if (ok(z)) { t = z; break; } }
  if (t == null) { A.toast('Não cabe aqui ' + (kind === 'door' ? 'uma porta' : 'uma janela') + ' de ' + fm(cut.w) + ' m: estica a parede primeiro'); return; }
  const cam = A.camera.position, side = (cam.x - q.a[0]) * q.n[0] + (cam.z - q.a[1]) * q.n[1] >= 0 ? 1 : -1, k = q.c + side * q.t / 2, p = [q.a[0] + q.u[0] * t + q.n[0] * k, q.y, q.a[1] + q.u[1] * t + q.n[1] * k];
  let nid = null; const r = op(() => { const z = EXT.lib.placeOnWall(item, p, [q.n[0] * side, 0, q.n[1] * side], q.y); nid = z.id; return z; }, (kind === 'door' ? 'Porta posta' : 'Janela posta'), {what: 'opening', kind, seg: id});
  if (r) { clearW(); if (F().select) F().select(nid); A.hint('Usa «Mover» para a levar ao longo da parede, ou «Medidas»'); }
}
function build(type) {   // cozinha/roupeiro/estante na face virada para a divisão (ou para quem olha)
  const id = [...ids][0], q = wallOf(id), sd = sides(q), cam = A.camera.position; let k = sd.L && !sd.R ? 'L' : sd.R && !sd.L ? 'R' : (cam.x - q.a[0]) * q.n[0] + (cam.z - q.a[1]) * q.n[1] >= 0 ? 'L' : 'R', fi = -1, ar = 0;
  A.model.f.forEach((f, i) => { if (!q.ids.includes(f.w)) return; const n = K.faceNormal(A.model, f), s = (n[0] * q.n[0] + n[2] * q.n[1]) * (k === 'L' ? 1 : -1); if (s < 0.9) return; const V = f.o.map(j => A.model.v[j]), g = Math.max(...V.map(v => v[0] * q.u[0] + v[2] * q.u[1])) - Math.min(...V.map(v => v[0] * q.u[0] + v[2] * q.u[1])); if (g > ar) { ar = g; fi = i; } });
  clearW(); if (fi >= 0 && window.RunBuilder) window.RunBuilder.open(type, {fi});
}

/* ---- menu junto da parede ---- */
const B = (act, ic, tx, cls) => `<button type="button" class="wt${cls ? ' ' + cls : ''}" data-act="${act}">${SVG[ic] || ico(ic)}<span>${tx}</span></button>`;
function drawCard() {
  const on = A.tool === 'select' && !hidden && !root.classList.contains('rb-on'); let html = '', cls = 'wcard';
  if (on && ids.size) {
    const WL = walls(ids), q = WL[0]; if (!q) return; const one = WL.length === 1, i = one ? {lenL: lens(q).L, lenR: lens(q).R} : null, sd = one ? sides(q) : null;
    const head = (t, sub, back) => `<div class="wc-h">${back ? `<button type="button" class="ib" data-act="back" aria-label="Voltar">${ico('back')}</button>` : ''}<div><b>${t}</b><span>${sub}</span></div><button type="button" class="ib" data-act="close" aria-label="Fechar">${ico('close')}</button></div>`;
    if (panel === 'dims' && one) {
      const row = (a, k, v, x) => `<button type="button" class="wc-r" data-act="${a}"><span>${k}${x ? ` <i>${x}</i>` : ''}</span><b>${v}</b>${ico('chevr')}</button>`, dbl = i && Math.abs(i.lenL - i.lenR) > 1e-4;
      html = head('Medidas', 'Toca para escrever', 1) + (dbl ? row('lenL', 'Comprimento', fm(i.lenL) + ' m', sideName(sd, 'L') || 'um lado') + row('lenR', 'Comprimento', fm(i.lenR) + ' m', sd.L && sd.R ? 'do outro lado' : sideName(sd, 'R') || 'outro lado') : row('lenL', 'Comprimento', fm(i ? i.lenL : q.len) + ' m')) + row('h', 'Altura', fm(q.h) + ' m') + row('t', 'Espessura', fcm(q.t) + ' cm');
    } else if (panel === 'color') html = head('Cor', one ? 'desta parede' : WL.length + ' paredes', 1) + `<div class="wc-c">${A.COLORS.map(c => `<button type="button" data-col="${c}" style="--c:${c}" aria-label="Cor ${c}" class="${q.s.c === c ? 'on' : ''}"></button>`).join('')}</div>`;
    else if (panel === 'more' && one) html = head('Mais', fm(q.len) + ' m', 1) + `<div class="wc-m">${B('b:cozinha', 'oven', 'Cozinha aqui') + B('b:roupeiro', 'ward', 'Roupeiro aqui') + B('b:estante', 'shelf', 'Estante aqui') + B('allh', 'height', 'Altura ' + fm(q.h) + ' em todas') + B('allt', 'thick', 'Espessura ' + fcm(q.t) + ' cm em todas') + B('face', 'cube', 'Editar só uma face')}</div>`;
    else if (one) html = head(sd.L && sd.R ? 'Parede interior' : sd.L || sd.R ? 'Parede exterior' : 'Parede', fm(q.len) + ' × ' + fm(q.h) + ' m · ' + fcm(q.t) + ' cm') + `<div class="wc-g">${B('dims', 'dims', 'Medidas') + B('door', 'door', 'Porta') + B('window', 'window', 'Janela') + B('move', 'move', 'Mover') + B('copy', 'copy', 'Copiar') + B('split', 'split', 'Dividir') + B('color', 'palette', 'Cor') + B('multi', 'plus', 'Várias') + B('more', 'more', 'Mais') + B('del', 'trash', 'Apagar', 'dgr')}</div>`;
    else html = head(WL.length + ' paredes', 'Toca noutras para juntar ou tirar') + `<div class="wc-g">${B('t', 'thick', 'Espessura') + B('h', 'height', 'Altura') + B('color', 'palette', 'Cor') + B('all', 'grid', 'Todas') + B('del', 'trash', 'Apagar', 'dgr')}</div>`;
    if (multi && one) html = head('1 parede', 'Toca nas outras que queres juntar') + `<div class="wc-g">${B('t', 'thick', 'Espessura') + B('h', 'height', 'Altura') + B('color', 'palette', 'Cor') + B('all', 'grid', 'Todas') + B('del', 'trash', 'Apagar', 'dgr')}</div>`;
  }
  card.innerHTML = html; card.className = cls + (html ? ' show' : ''); drawHandles(); faceMenu(); lastPos = ''; A.req();
}
function hideCard(v) { hidden = v; drawCard(); }
card.addEventListener('click', e => {
  const c = e.target.closest('[data-col]'); if (c) { setProp([...ids], {c: c.dataset.col}, 'Cor mudada'); return; }
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, L = [...ids], q = walls(ids)[0]; if (!q) return; const id = q.id;
  if (a === 'close') clearW(); else if (a === 'back') { panel = 'main'; drawCard(); }
  else if (a === 'dims' || a === 'color' || a === 'more') { panel = a; drawCard(); }
  else if (a === 'lenL' || a === 'lenR') lenPad(id, a.slice(3)); else if (a === 'h') heightPad(L); else if (a === 't') thickPad(L);
  else if (a === 'door' || a === 'window') addOpening(a); else if (a === 'del') removeWalls(L);
  else if (a === 'multi') { multi = true; sync(); drawCard(); A.hint('Toca nas outras paredes que queres juntar'); }
  else if (a === 'all') { segs().forEach(z => ids.add(z.id)); sync(); A.drawSel(); drawCard(); A.req(); }
  else if (a === 'move') { A.setTool('move'); A.hint('Arrasta a parede até ao sítio novo'); }
  else if (a === 'copy') copyWall(id); else if (a === 'split') { const at0 = hitT != null && hitT > 0.3 && hitT < q.len - 0.3 && Math.abs(hitT - q.len / 2) > 0.3 ? A.roundTo(hitT, 0.05) : q.len / 2; op(m => splitW(m, q, at0), 'Dividida em ' + fm(at0) + ' m e ' + fm(q.len - at0) + ' m', {what: 'split', seg: id}, r => (r.segs || [id]).slice(-1)); }
  else if (a === 'allh') setProp('all', {h: q.h}, 'Todas as paredes com ' + fm(q.h) + ' m de altura'); else if (a === 'allt') setProp('all', {t: q.t}, 'Todas as paredes com ' + fcm(q.t) + ' cm');
  else if (a === 'face') { const cam = A.camera.position; let bf = -1, bs = -Infinity; facesOf(ids).forEach(i => { const f = A.model.f[i], n = K.faceNormal(A.model, f), p = A.model.v[f.o[0]], s = n[0] * (cam.x - p[0]) + n[1] * (cam.y - p[1]) + n[2] * (cam.z - p[2]), sz = f.o.reduce((z, j) => Math.max(z, dist(p, A.model.v[j])), 0); if (s > 0 && Math.abs(n[1]) < 0.5 && sz > bs) { bs = sz; bf = i; } }); if (bf >= 0) enterFace(id, bf); }
  else if (a.startsWith('b:')) build(a.slice(2));
});
// corta à distância t da ponta «a» da parede toda
function splitW(m, w, t) { for (const q of w.list) { const f = q.u[0] * w.u[0] + q.u[1] * w.u[1] > 0, o = (q.a[0] - w.a[0]) * w.u[0] + (q.a[1] - w.a[1]) * w.u[1], d = f ? t - o : o - t; if (d > 0.02 && d < q.len - 0.02) return SW().split(m, q.id, d); } return {ok: false, reason: 'Aqui já há uma junção: a parede já está dividida.'}; }
function copyWall(id) {
  const q = wallOf(id), sd = sides(q), s = sd.L && !sd.R ? 1 : sd.R && !sd.L ? -1 : 1, d = 1;   // para dentro da divisão, a 1 m
  const r = op(m => copyW(m, q, d * s), 'Cópia a 1,00 m', {what: 'copy', seg: id}, z => z.seg); if (r) A.hint('Arrasta a seta para pôr a cópia no sítio');
}
/* face solta de parede (a 2.ª vez que se toca) ou de desenho livre: construir ali, ou voltar à parede */
const fm2 = h('div', 'wcard wface'); fm2.id = 'rbWallMenu'; fm2.setAttribute('role', 'menu'); A.stage.append(fm2);
['pointerdown', 'pointermove', 'pointerup'].forEach(t => fm2.addEventListener(t, e => e.stopPropagation()));
let fmKey = '', fmFi = -1;
function faceMenu() {
  const R = window.Runs, one = A.tool === 'select' && !hidden && !ids.size && !A.st && A.sel.f.size === 1 && !A.sel.e.size && !root.classList.contains('rb-on'), fi = one ? [...A.sel.f][0] : -1, k = fi + ':' + rev + (face ? 'w' : ''); if (k === fmKey) return; fmKey = k;
  let an = null; try { an = fi >= 0 && R ? R.anchorOf(A.model, fi) : null; } catch (e) {} fmFi = an ? fi : -1; lastPos = '';
  if (!an) { fm2.classList.remove('show'); return; }
  const fr = R.frameOf(A.model, fi);
  fm2.innerHTML = `<div class="wc-h"><div><b>${esc(R.wallName(an.n))}</b><span>${fm(fr.L)} m · só esta face</span></div><button type="button" class="ib" data-wm="close" aria-label="Fechar">${ico('close')}</button></div><div class="wc-m">${[['cozinha', 'oven', 'Cozinha nesta parede'], ['roupeiro', 'ward', 'Roupeiro nesta parede'], ['estante', 'shelf', 'Estante'], ['push', 'push', 'Puxar']].concat(face ? [['wall', 'wall', 'Parede inteira']] : []).map(([a, i, t]) => `<button type="button" class="wt" role="menuitem" data-wm="${a}">${SVG[i] || ico(i)}<span>${t}</span></button>`).join('')}</div>`;
  fm2.classList.add('show');
}
fm2.addEventListener('click', e => { const b = e.target.closest('[data-wm]'); if (!b) return; const a = b.dataset.wm, fi = fmFi, id = face && face.id; if (a === 'close') { face = null; A.clearSel(); clearW(); A.req(); } else if (a === 'wall') selectWalls([id]); else if (a === 'push') { A.setTool('push'); } else window.RunBuilder.open(a, {fi}); });

/* ================================================================ pegas */
let drag = null, hs = [], freeKey = '', rl = [];
function handle(k, ic, label) { const e = h('div', 'wh wh-' + k, `<i>${SVG[ic] || ''}</i>`); e.dataset.h = k; e.setAttribute('role', 'button'); e.setAttribute('aria-label', label); ov.append(e); return e; }
function drawHandles() {
  hs.forEach(x => x.e.remove()); hs = []; if (hidden && !padBox.classList.contains('show') || A.tool !== 'select' || multi || !ids.size) return;
  const WL = walls(ids), q = WL[0]; if (WL.length !== 1) return; const id = q.id; const add1 = (k, ic, l) => { const e = handle(k, ic, l); hs.push({k, e}); e.addEventListener('pointerdown', ev => startDrag(ev, k, id)); };
  add1('a', 'end', 'Esticar esta ponta'); add1('b', 'end', 'Esticar esta ponta'); add1('push', 'push', 'Empurrar a parede'); add1('h', 'height', 'Altura da parede');
  const i = {lenL: lens(q).L, lenR: lens(q).R}, sd = sides(q);
  ['L', 'R'].forEach(k => { const e = h('button', 'wlab wl-' + k, `<span>${fm(i['len' + k])} m${sideName(sd, k) ? `<small>${sideName(sd, k).replace('por ', '')}</small>` : ''}</span>`); e.type = 'button'; e.dataset.h = 'len' + k; e.setAttribute('aria-label', 'Comprimento ' + fm(i['len' + k]) + ' metros. Tocar para mudar'); e.onclick = () => { if (A.st) return; lenPad(id, k); }; ov.append(e); hs.push({k: 'len' + k, e}); });
}
/* Posições no ecrã. As pegas mandam (seta a meio da parte visível, pontas para fora, altura por cima); as cotas procuram depois um
   sítio livre: afastam-se da parede ou deslizam ao longo dela. Nada se sobrepõe, seja qual for o ângulo, o tamanho ou o zoom, e nada
   fica por baixo do topo, da coluna da direita ou da doca. */
const hit = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3], boxAt = (x, y, w, hh) => [x - w, y - hh, x + w, y + hh];
function safeArea(sr) {
  const cs = getComputedStyle(root), dock = root.dataset.lay === 'dock', t = $('tools').getBoundingClientRect(), side = !dock && t.width && t.right < sr.left + sr.width / 2 ? t.right - sr.left + 4 : 3;
  return [side, (parseFloat(cs.getPropertyValue('--over-px')) || 74) - sr.top + 4, sr.width - 3, sr.height - (dock ? parseFloat(cs.getPropertyValue('--under')) || 76 : 8)];
}
function clip(a, b, R) {   // parte do segmento a→b dentro do retângulo R
  let t0 = 0, t1 = 1; const d = [b.x - a.x, b.y - a.y]; for (const [p, q] of [[-d[0], a.x - R[0]], [d[0], R[2] - a.x], [-d[1], a.y - R[1]], [d[1], R[3] - a.y]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  return t1 - t0 < 1e-6 ? null : [t0, t1].map(t => ({x: a.x + d[0] * t, y: a.y + d[1] * t}));
}
function nearestFree(x, y, w, hh, R, taken) {
  const ok = (X, Y) => X - w >= R[0] && X + w <= R[2] && Y - hh >= R[1] && Y + hh <= R[3] && !taken.some(t => hit(boxAt(X, Y, w, hh), t)); if (ok(x, y)) return [x, y];
  x = Math.max(R[0] + w, Math.min(R[2] - w, x)); y = Math.max(R[1] + hh, Math.min(R[3] - hh, y)); if (ok(x, y)) return [x, y];
  for (let r = 10; r < 420; r += 10) for (let k = 0; k < 16; k++) { const g = k * Math.PI / 8, X = x + Math.cos(g) * r, Y = y + Math.sin(g) * r; if (ok(X, Y)) return [X, Y]; }
  return [x, y];
}
function geomOf(q, sr, S, taken, sizes) {
  const top = A.planMode ? q.y + q.h : q.y, a = at(p3(q.a, top), sr), b = at(p3(q.b, top), sr); if (!a.ok || !b.ok) return null;
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, e = [(b.x - a.x) / l, (b.y - a.y) / l], m = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2], bs = at(p3(m, top), sr), nn = at(p3([m[0] + q.n[0], m[1] + q.n[1]], top), sr);
  let v = [nn.x - bs.x, nn.y - bs.y], vl = Math.hypot(...v); v = vl < 1 ? [-e[1], e[0]] : [v[0] / vl, v[1] / vl];
  const xs = [], ys = []; [q.a, q.b].forEach(p => [-1, 1].forEach(s => [q.y, q.y + q.h].forEach(y => { const k = q.c + s * q.t / 2, z = at([p[0] + q.n[0] * k, y, p[1] + q.n[1] * k], sr); xs.push(z.x); ys.push(z.y); })));
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], ang = Math.atan2(v[1], v[0]) * 180 / Math.PI + 90, axis = Math.atan2(e[1], e[0]) * 180 / Math.PI;
  if (!sizes) return {box, ang, axis};
  const P = {}, use = taken.slice(), In = [S[0] + 24, S[1] + 24, S[2] - 24, S[3] - 24], c = clip(a, b, In) || [a, b].map(p => ({x: Math.max(In[0], Math.min(In[2], p.x)), y: Math.max(In[1], Math.min(In[3], p.y))}));
  const put1 = (k, x, y, w, hh) => { const z = nearestFree(x, y, w, hh, S, use); P[k] = z; use.push(boxAt(z[0], z[1], w, hh)); return z; };
  const w1 = at(p3([m[0] + q.n[0] * q.c, m[1] + q.n[1] * q.c], A.planMode ? top : q.y + q.h * 0.5), sr), seen = clip(a, b, In), mx = seen ? (c[0].x + c[1].x) / 2 : w1.x, lift = w1.y - bs.y, my = seen ? (c[0].y + c[1].y) / 2 + lift : w1.y;
  put1('push', mx, my, 24, 24); const vis = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y), out = Math.max(26, 54 - vis / 2);
  put1('a', c[0].x - e[0] * out, c[0].y - e[1] * out, 24, 24); put1('b', c[1].x + e[0] * out, c[1].y + e[1] * out, 24, 24);
  if (!A.planMode) { const tp = at(p3(m, q.y + q.h), sr); put1('h', tp.x + (mx - bs.x), Math.min(tp.y - 34, my - 50), 24, 24); }
  const lab = (k, s) => {   // cota: primeiro ao meio, depois ao longo da parede, depois mais longe
    const [w, hh] = sizes[k] || [46, 22], o = 22 + Math.abs(v[0]) * w + Math.abs(v[1]) * 16, cx = mx, cy = seen ? (c[0].y + c[1].y) / 2 : bs.y, fits = (X, Y) => { const B = boxAt(X, Y, w, hh); return B[0] >= S[0] && B[1] >= S[1] && B[2] <= S[2] && B[3] <= S[3] && !use.some(t => hit(B, t)); };
    for (const far of [0, 18, 40, 66]) for (const sl of [0, 40, -40, 62, -62, 90, -90, 125, -125]) { if (Math.abs(sl) > vis / 2 + 40) continue; const X = cx + v[0] * s * (o + far) + e[0] * sl, Y = cy + v[1] * s * (o + far) + e[1] * sl; if (fits(X, Y)) { P[k] = [X, Y]; use.push(boxAt(X, Y, w, hh)); return; } }
    put1(k, cx + v[0] * s * o, cy + v[1] * s * o, w, hh);
  };
  if (A.planMode) { lab('lenL', 1); lab('lenR', -1); } else { const cam = A.camera.position, near = (cam.x - m[0]) * q.n[0] + (cam.z - m[1]) * q.n[1] >= 0; lab(near ? 'lenL' : 'lenR', near ? 1 : -1); }
  return {P, ang, axis, box};
}
let lastPos = '';
function placeAll() {
  root.classList.toggle('wall-sel', ids.size > 0);   // o «?» da ajuda sai da frente das pegas
  const sr = stageR(); if (dims.list.length) dims.place(sr); placeRooms(sr); placeFree(sr); faceMenu();
  if (F().selected && ids.size && F().selected().length) { ids.clear(); face = null; multi = false; sync(); drawCard(); }
  let box = null; const c = ids.size ? card : fm2, WL = ids.size ? walls(ids) : [], one = WL.length === 1 && hs.length > 0, un = z => { box = box ? [Math.min(box[0], z[0]), Math.min(box[1], z[1]), Math.max(box[2], z[2]), Math.max(box[3], z[3])] : z.slice(); };
  const q1 = one ? WL[0] : null, S = one ? safeArea(sr) : null, rail = one ? relR($('rail'), sr) : null; let H = [], g1 = null;
  const lay = extra => {   // pegas e cotas; extra = menu, quando a parede enche o ecrã e o menu tem de ficar por cima dela
    const sizes = {}; hs.forEach(x => { if (x.k.startsWith('len')) sizes[x.k] = [Math.max(24, x.w || (x.w = x.e.offsetWidth / 2)) + 1, 20]; });
    g1 = geomOf(q1, sr, S, [rail, ...extra].filter(Boolean), sizes); H = []; if (!g1) return;
    hs.forEach(x => { const p = g1.P[x.k]; x.e.classList.toggle('off', !p || !!(drag && drag.k !== x.k)); if (!p) return; put(x.e, p[0], p[1]); const r = x.k.startsWith('len') ? sizes[x.k] : [24, 24]; H.push(boxAt(p[0], p[1], r[0], r[1])); const i = x.e.firstChild; if (x.k === 'push') i.style.transform = `rotate(${g1.ang}deg)`; else if (x.k === 'a' || x.k === 'b') i.style.transform = `rotate(${g1.axis}deg)`; });
  };
  if (one) { const k = A.camera.matrixWorldInverse.elements.map(z => z.toFixed(4)).join() + rev + S.join() + (drag ? drag.k : '') + lastPos.length; if (k === layKey && lastPos) return; layKey = k; lay([]); if (!g1) return; un(g1.box); H.forEach(un); }
  else if (WL.length) WL.forEach(q => { const g = geomOf(q, sr); if (g) un(g.box); });
  else if (fmFi >= 0 && fm2.classList.contains('show')) { const f = A.model.f[fmFi]; if (f) { const P = f.o.map(i => at(A.model.v[i], sr)); un([Math.min(...P.map(p => p.x)), Math.min(...P.map(p => p.y)), Math.max(...P.map(p => p.x)), Math.max(...P.map(p => p.y))]); } }
  HB = H; if (!c.classList.contains('show') || !box) { lastPos = '-'; return; } c.classList.toggle('dim', !!drag);
  const k = box.map(Math.round).join() + sr.width + root.dataset.lay; if (k !== lastPos || one) { lastPos = k; placeCard(c, box, sr); }
  if (one && !drag) { const cr = relR(c, sr); if (cr && H.some(z => hit(z, cr))) lay([cr]); }
}
let layKey = '', HB = [];
const relR = (e, sr) => { const r = e.getBoundingClientRect(); return r.width ? [r.left - sr.left - 2, r.top - sr.top - 2, r.right - sr.left + 2, r.bottom - sr.top + 2] : null; };
EXT.onFrame.push(placeAll);
/* o menu nunca tapa a doca, as pegas nem a parede: vai para o lado com espaço; sem espaço, encolhe para uma linha */
function placeCard(c, box, sr) {
  const cs = getComputedStyle(root), top = (parseFloat(cs.getPropertyValue('--over-px')) || 74) + 8, pill = document.querySelector('.mf-pill.show'), dock = root.dataset.lay === 'dock';
  let bot = sr.height - (dock ? (parseFloat(cs.getPropertyValue('--under')) || 76) : 14) - 2; if (pill) bot = Math.min(bot, pill.getBoundingClientRect().top - sr.top - 8);
  let left = 12, right = sr.width - 12; const tl = $('tools').getBoundingClientRect(); if (!dock && tl.width && tl.right < sr.left + sr.width / 2) left = tl.right - sr.left + 10;
  const rail = $('rail').getBoundingClientRect(), rb = {l: rail.left - sr.left - 8, t: rail.top - sr.top - 6, b: rail.bottom - sr.top + 6}, bx = [box[0], Math.max(top, box[1]), box[2], Math.min(bot, box[3])], g = 10;
  const fit = (w, hh) => {   // devolve [x, y] sem sobrepor, ou null
    const cx = (box[0] + box[2]) / 2, tryY = y => { const lim = y < rb.b && y + hh > rb.t ? Math.min(right, rb.l) : right; if (lim - left < w) return null; return [Math.max(left, Math.min(lim - w, cx - w / 2)), y]; }, opt = [];
    if (box[1] - g - hh >= top) opt.push([0, tryY(box[1] - g - hh)]); if (box[3] + g + hh <= bot) opt.push([1, tryY(box[3] + g)]);
    [[box[2] + g, 2], [box[0] - g - w, 3]].forEach(([x, o]) => { const y = Math.max(top, Math.min(bot - hh, (box[1] + box[3]) / 2 - hh / 2)), lim = y < rb.b && y + hh > rb.t ? Math.min(right, rb.l) : right; if (x >= left && x + w <= lim) opt.push([o, [x, y]]); });
    const v = opt.filter(o => o[1]); if (!v.length) return null; v.sort((p, q) => p[0] - q[0]); return v[0][1];
  };
  c.classList.remove('mini'); let p = fit(c.offsetWidth, c.offsetHeight);
  if (!p) { c.classList.add('mini'); const w = c.offsetWidth, hh = c.offsetHeight; p = fit(w, hh); if (!p) { const up = bx[1] - top, dn = bot - bx[3]; const y = up > dn ? top : bot - hh, lim = y < rb.b && y + hh > rb.t ? rb.l : right; p = [Math.max(left, Math.min(lim - w, (left + lim - w) / 2)), y]; } }
  c.style.left = Math.round(p[0]) + 'px'; c.style.top = Math.round(p[1]) + 'px';
}

/* ---- arrastar uma pega (ou a própria parede já selecionada) ---- */
const stepUI = p => { const k = A.pxPerM(p); return [0.01, 0.05, 0.1].find(s => s * k >= 7) || 0.25; };   // passo que uma mão a tremer consegue acertar
function startDrag(e, k, id, body) {
  if (drag || (e.button != null && e.button > 0) || A.st) return; e.preventDefault(); e.stopPropagation(); if (!body) try { e.currentTarget.setPointerCapture(e.pointerId); } catch (z) {}
  const q = wallOf(id), m = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2], P = k === 'a' ? p3(q.a, q.y) : k === 'b' ? p3(q.b, q.y) : k === 'h' ? p3(m, q.y + q.h) : body ? body.p : p3(m, q.y), s = A.scr(P), finger = e.pointerType === 'touch';
  drag = {k, id, pid: e.pointerId, x0: e.clientX, y0: e.clientY, ox: body ? 0 : s.x - e.clientX, oy: body ? 0 : s.y - e.clientY, P, q, finger, moved: false, base: A.snapJ(), obj: A.model, body, val: null, el: e.currentTarget, onEl: !body};
  if (!body) { const el = e.currentTarget; el.addEventListener('pointermove', dragMove); el.addEventListener('pointerup', dragUp); el.addEventListener('pointercancel', dragCancel); el.classList.add('act'); }
}
EXT.block = () => !!(drag && drag.moved);   // com uma pega na mão, os outros toques (palma) não rodam a vista
function dragMove(e) {
  const d = drag; if (!d || e.pointerId !== d.pid) return; if (!d.moved) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < (d.finger ? 9 : 7)) return; d.moved = true; A.st = {kind: 'wallDrag', base: d.base, baseObj: d.obj}; }
  const x = e.clientX, y = e.clientY; A.preview(() => { if (drag === d) dragTo(d, x, y); });
}
function dragTo(d, x, y) {
  const q = d.q, sx = x + d.ox, sy = y + d.oy; let v = null, fn = null, txt = '', keepLab = null; A.model = d.obj; cache = {}; A.clearFx();
  if (d.k === 'push') {
    const n = [q.n[0], 0, q.n[1]], ray = A.setRay(sx, sy); let s = A.closestOnLine(ray, d.P, n); if (s == null) return; v = snapPush(q, s, d.finger);
    fn = m => pushW(m, q, v); txt = v => fm(Math.abs(v)) + ' m';
  } else if (d.k === 'h') {
    const s = A.closestOnLine(A.setRay(sx, sy), p3([(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2], q.y), [0, 1, 0]); if (s == null) return; const ppm = A.pxPerM(d.P); v = Math.max(0.3, Math.min(10, A.roundTo(s, 0.05)));
    segs().forEach(z => { if (!q.ids.includes(z.id) && Math.abs(z.h - s) * ppm < 10) v = z.h; }); fn = m => SW().set(m, q.ids, {h: v}); txt = v => fm(v) + ' m de altura';
  } else {
    const nid = d.k === 'a' ? q.na : q.nb, o = d.k === 'a' ? q.b : q.a, free = deg(nid) === 1 && q.ids.length === 1, u = d.k === 'a' ? [-q.u[0], -q.u[1]] : q.u;
    const s = snap(sx, sy, {yb: q.y, finger: d.finger, anchor: o, dirs: [u], exclude: {segs: new Set(q.ids), nodes: new Set([nid])}, noFree: true}); if (!s) return;
    if (free) { v = s.q; if (Math.hypot(v[0] - o[0], v[1] - o[1]) < 0.1) return; showSnap(s, o); const l = Math.hypot(v[0] - o[0], v[1] - o[1]); d.len = l; fn = m => SW().moveNode(m, nid, v); txt = () => [fm(l) + ' m', angText(o, v), SNAP_TXT[s.type]].filter(Boolean).join(' · '); }
    else { const l = Math.max(0.1, (s.q[0] - o[0]) * u[0] + (s.q[1] - o[1]) * u[1]); v = s.type === 'dir' || s.type === 'free' ? A.roundTo(l, stepUI(d.P)) : l; d.len = v; fn = m => stretch(m, q, d.k, v); txt = v => fm(v) + ' m'; }
  }
  const run = f => { const m = light(d.obj); let r; try { r = forced(() => f(m)); } catch (e) { console.warn(e); r = {ok: false}; } return r && r.ok !== false ? m : (d.why = r && r.reason, null); };
  let m = Math.abs(typeof v === 'number' && d.k === 'push' ? v : 1) < 1e-9 ? light(d.obj) : run(fn), bad = false;
  if (m) { d.fn = fn; d.val = v; } else { bad = true; m = d.fn ? run(d.fn) || light(d.obj) : light(d.obj); }
  A.model = m; cache = {}; A.rebuild({drag: true}); if (d.k === 'push') pushDims(d.id); updLabels(d.id);
  A.chip(x, d.finger || d.k === 'push' ? y - 96 : y, bad ? (d.why || 'não dá mais') : txt(v)); A.vlabel(typeof v === 'number' ? fm(Math.abs(v)) : fm(d.len || 0));
}
function updLabels(id) { const w = wallOf(id), i = w && {lenL: lens(w).L, lenR: lens(w).R}; if (i) hs.forEach(x => { if (x.k.startsWith('len')) { const s = x.e.querySelector('span'), sm = s.querySelector('small'); s.textContent = fm(i[x.k]) + ' m'; if (sm) s.append(sm); } }); }
function snapPush(q, s, finger) {   // passo redondo na medida da sala, ou alinhado com paredes paralelas
  const ppm = A.pxPerM(p3(q.a, q.y)), st = stepUI(p3(q.a, q.y)); let b = null;
  segs().forEach(z => { if (q.ids.includes(z.id) || Math.abs(z.u[0] * q.u[1] - z.u[1] * q.u[0]) > 1e-3 || Math.abs(z.y - q.y) > 1e-3) return; const k = (z.a[0] - q.a[0]) * q.n[0] + (z.a[1] - q.a[1]) * q.n[1], d = Math.abs(k - s) * ppm; const w = [(z.a[0] - q.a[0]) * q.u[0] + (z.a[1] - q.a[1]) * q.u[1], (z.b[0] - q.a[0]) * q.u[0] + (z.b[1] - q.a[1]) * q.u[1]], over = Math.min(q.len, Math.max(...w)) - Math.max(0, Math.min(...w)); if (over > 0.05) return; if (Math.abs(k) > 0.02 && d < (finger ? 13 : 9) && (!b || d < b.d)) b = {d, k}; });
  return b ? b.k : A.roundTo(s, st);
}
/* as medidas das duas divisões vizinhas enquanto se empurra */
let dimEls = [];
function clearDims() { dimEls.forEach(e => e.remove()); dimEls = []; }
function gaps(id) {
  const q = wallOf(id); if (!q) return []; const out = [], m = [(q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2];
  [1, -1].forEach(s => { let b = null; segs().forEach(z => { if (q.ids.includes(z.id) || Math.abs(z.u[0] * q.u[1] - z.u[1] * q.u[0]) > 0.02 || Math.abs(z.y - q.y) > 1e-3) return;
    const w = [(z.a[0] - q.a[0]) * q.u[0] + (z.a[1] - q.a[1]) * q.u[1], (z.b[0] - q.a[0]) * q.u[0] + (z.b[1] - q.a[1]) * q.u[1]], lo = Math.max(0, Math.min(...w)), hi = Math.min(q.len, Math.max(...w)); if (hi - lo < 0.2) return;
    const nz = z.n[0] * q.n[0] + z.n[1] * q.n[1] > 0 ? 1 : -1, k = (z.a[0] - q.a[0]) * q.n[0] + (z.a[1] - q.a[1]) * q.n[1] + nz * z.c, f0 = q.c + s * q.t / 2, f1 = k - s * z.t / 2, g = (f1 - f0) * s; if (g > 0.02 && (!b || g < b.g)) b = {g, f0, f1, t: (lo + hi) / 2}; });
    if (b) { const p = f => [q.a[0] + q.u[0] * b.t + q.n[0] * f, q.a[1] + q.u[1] * b.t + q.n[1] * f]; out.push({g: b.g, a: p(b.f0), b: p(b.f1), y: q.y}); } });
  return out;
}
function pushDims(id) {
  clearDims(); const sr = stageR(); gaps(id).forEach(g => { const y = A.planMode ? g.y + 0.02 : g.y + 0.02, P = p3(g.a, y), Q = p3(g.b, y), t = 0.12, u = norm(cross(sub(Q, P), [0, 1, 0])); A.fxLine(P, Q, 0xd6336c, false); [P, Q].forEach(z => A.fxLine(add(z, mul(u, t)), sub(z, mul(u, t)), 0xd6336c, false));
    const e = h('div', 'wdim', fm(g.g) + ' m'); ov.append(e); dimEls.push(e); const c = at(mul(add(P, Q), 0.5), sr); put(e, c.x, c.y); });
}
function endDrag() { const d = drag; drag = null; if (!d) return; A.st = null; clearDims(); A.clearFx(); A.chip(0, 0, ''); if (d.onEl) { d.el.removeEventListener('pointermove', dragMove); d.el.removeEventListener('pointerup', dragUp); d.el.removeEventListener('pointercancel', dragCancel); d.el.classList.remove('act'); } }
function dragUp(e) {
  const d = drag; if (!d || e.pointerId !== d.pid) return; e.stopPropagation(); if (d.moved) A.flushPreview(); endDrag();
  if (!d.moved) { if (d.k === 'h') heightPad([d.id]); else if (d.onEl) A.hint(d.k === 'push' ? 'Arrasta a seta para empurrar a parede inteira' : 'Arrasta a ponta para esticar a parede'); return; }
  A.model = JSON.parse(d.base); cache = {}; if (!d.fn || (d.k === 'push' && Math.abs(d.val) < 1e-9)) { A.rebuild(); if (d.why) A.toast(d.why); return; }
  finishOp(d);
}
function finishOp(d) {
  const v = d.val, r = op(d.fn, null, {what: d.k === 'push' ? 'move' : d.k === 'h' ? 'h' : 'length', value: d.k === 'push' ? v : d.k === 'h' ? v : d.len, seg: d.id}); if (!r) return;
  A.lastOp = {type: 'wallEdit', base: d.base, id: d.id, k: d.k, val: v}; A.vlabel(typeof v === 'number' ? fm(Math.abs(v)) : fm(d.len));
  A.hint(d.k === 'push' ? 'Parede empurrada ' + fm(Math.abs(v)) + ' m' : d.k === 'h' ? 'Altura: ' + fm(v) + ' m' : 'Parede com ' + fm(wallOf(d.id) ? wallOf(d.id).len : d.len) + ' m. Toca na medida para acertar');
}
function dragCancel(e) { const d = drag; if (!d || (e && e.pointerId !== d.pid)) return; const mv = d.moved; endDrag(); if (mv) { A.model = JSON.parse(d.base); A.rebuild(); } }
A.registerTool({id: 'wallDrag', label: 'Distância', cancel() {}}); A.registerTool({id: 'wallPad', label: 'Medida', cancel() {}}); A.registerTool({id: 'wallEdit', label: 'Distância',
  revalue(nums, L) { A.model = JSON.parse(L.base); cache = {}; const v = Math.abs(nums[0]), q = wallOf(L.id), fn = L.k === 'push' ? m => pushW(m, q, v * (Math.sign(L.val) || 1)) : L.k === 'h' ? m => SW().set(m, q.ids, {h: v}) : m => stretch(m, q, L.k, v); const r = op(fn, L.k === 'push' ? 'Empurrada ' + fm(v) + ' m' : fm(v) + ' m', {what: L.k, value: v}); if (r) A.lastOp = L; else A.commit(L.base); }});
/* a própria parede já selecionada também se arrasta (caneta, rato, ou dedo quando não há caneta) */
A.stage.addEventListener('pointerdown', e => {
  if (e.target !== A.cv) return;
  if (drag) { if (!drag.moved && drag.body && e.pointerType === 'touch') { const d = drag; drag = null; handOver(d); } return; }
  if (A.tool !== 'select' || !ids.size || walls(ids).length !== 1 || multi || A.st || e.button > 0 || (e.pointerType === 'touch' && !A.fingersDraw())) return;
  const hf = A.hitFace(e.clientX, e.clientY), id = hf && segOfFace(hf.fi); if (!id || !ids.has(id)) return;
  if (F().pickInst) { const pi = F().pickInst(e.clientX, e.clientY); if (pi && pi.dist < hf.dist) return; }
  const p = hf.p.slice(); startDrag(e, 'push', walls(ids)[0].id, {p, ev: e}); try { A.cv.setPointerCapture(e.pointerId); } catch (z) {}
}, true);
function handOver(d) { const c = d.lastEv || d.body.ev; A.cv.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, clientX: c.clientX, clientY: c.clientY, pointerId: d.pid, pointerType: c.pointerType, isPrimary: true, button: 0, buttons: 1, width: 1, height: 1})); }
A.stage.addEventListener('pointermove', e => { if (drag && drag.body && e.pointerId === drag.pid) { e.stopPropagation(); drag.lastEv = e; dragMove(e); } }, true);
A.stage.addEventListener('pointerup', e => { if (!drag || !drag.body || e.pointerId !== drag.pid) return; const d = drag; e.stopPropagation(); dragUp(e); if (!d.moved) { const q = wallAt(d.x0, d.y0, d.finger); if (q) tapWall(q); else clearW(); } }, true);
A.stage.addEventListener('pointercancel', e => { if (drag && drag.body && e.pointerId === drag.pid) { e.stopPropagation(); dragCancel(e); } }, true);

/* ================================================================ Mover e Copiar paredes inteiras (ferramenta Mover) */
EXT.copyMode = () => copyOn && A.tool === 'move';
function moveDown(x, y, finger) {
  if (A.st) { A.st.press = 'far'; return true; }
  const q = wallAt(x, y, finger); if (!q && !ids.size) return false; if (q && !ids.has(q.id)) { ids.clear(); wallOf(q.id).ids.forEach(i => ids.add(i)); A.sel.f.clear(); sync(); A.drawSel(); }
  const g = seg([...ids][0]), lv = q && q.hf ? q.hf.p : A.rayGround(A.setRay(x, y), g.y); if (!lv) return true;
  A.st = {kind: 'wallMove', base: A.snapJ(), baseObj: A.model, obj: A.model, ids: [...ids], from: lv, press: 'start', d: null, finger}; A.setHL([]);
  A.hint(copyOn ? 'Leva a cópia até ao sítio e larga' : 'Leva a parede até ao sítio e larga'); A.vlabel(); return true;
}
const attached = (q, set) => [q.na, q.nb].some(n => segs().some(z => !set.has(z.id) && (z.na === n || z.nb === n)));
function moveMove(x, y, pressed, finger) {
  const s = A.st; if (pressed && s.press === 'start' && (s.maxd || 0) <= TAP_PX(finger)) return;
  const set = new Set(s.ids); A.model = s.obj; cache = {}; const WL = walls(new Set(s.ids)), q = WL[0], one = WL.length === 1, par = one && (copyOn || attached(q, set)), n = [q.n[0], 0, q.n[1]]; let fn, txt, L; A.clearFx();
  if (par) {   // ligada a outras: empurra-se na perpendicular, as vizinhas acompanham; a cópia fica paralela
    const k = A.closestOnLine(A.setRay(x, y), s.from, n); if (k == null) return; const v = copyOn ? A.roundTo(k, stepUI(s.from)) : snapPush(q, k, finger); s.val = v; L = Math.abs(v); fn = m => copyOn ? copyW(m, q, v) : pushW(m, q, v); s.w = q; A.fxLine(s.from, add(s.from, mul(n, v)), ACC, true);
  } else {
    const st = stepUI(s.from), g = A.rayPlane(A.setRay(x, y), s.from, [0, 1, 0]); if (!g) return; let d = [A.roundTo(g[0] - s.from[0], st), A.roundTo(g[2] - s.from[2], st)]; if (Math.abs(d[0]) < Math.abs(d[1]) * 0.14) d[0] = 0; if (Math.abs(d[1]) < Math.abs(d[0]) * 0.14) d[1] = 0; L = Math.hypot(...d); s.val = d; A.fxLine(s.from, add(s.from, [d[0], 0, d[1]]), ACC, true);
    fn = m => shift(m, s.ids, d, copyOn);
  }
  const m = light(s.obj); let r = {ok: true}; if (L > 1e-6) try { r = forced(() => fn(m)); } catch (e) { console.warn(e); r = {ok: false}; }
  if (r && r.ok !== false) { s.fn = L > 1e-6 ? fn : null; s.L = L; A.model = m; } else { s.why = r && r.reason; A.model = s.fn ? (() => { const z = light(s.obj); s.fn(z); return z; })() : light(s.obj); }
  cache = {}; A.rebuild({drag: true}); if (one) pushDims(q.id); A.vlabel(fm(L)); A.chip(x, finger ? y - 96 : y, r && r.ok !== false ? fm(L) + ' m' : s.why || 'aqui não dá'); A.req();
}
function shift(m, L, d, copy) {
  const w = m.w, P = L.map(i => { const s = w.s[i]; return {s: Object.assign({}, s), a: w.n[s.a].slice(), b: w.n[s.b].slice()}; }), mv = p => [p[0] + d[0], p[1] + d[1]];
  if (copy) { for (const q of P) { const r = SW().add(m, mv(q.a), mv(q.b), {t: q.s.t, h: q.s.h, al: q.s.al, y: q.s.y}); if (!r || r.ok === false) return r; if (q.s.c && r.seg) SW().set(m, r.seg, {c: q.s.c}); } return {ok: true}; }
  const N = new Map(); L.forEach(i => { const s = w.s[i]; [s.a, s.b].forEach(n => N.set(n, mv(w.n[n]))); });
  // a ponta que vai à frente mexe primeiro, para a parede nunca passar por cima de si própria
  const o = [...N].sort((p, q) => (q[1][0] * d[0] + q[1][1] * d[1]) - (p[1][0] * d[0] + p[1][1] * d[1])); for (const [n, p] of o) { if (!m.w.n[n]) continue; const r = SW().moveNode(m, n, p); if (!r || r.ok === false) return r; } return {ok: true};
}
A.registerTool({id: 'wallMove', label: 'Distância', anchor: () => null, wantsAim: () => true, aimVec: () => { const s = A.st, v = s.val; return v == null ? null : typeof v === 'number' ? [s.w.n[0] * v, 0, s.w.n[1] * v] : [v[0], 0, v[1]]; }, defaultDir: () => { const w = A.st.w || wallOf(A.st.ids[0]); return w ? [w.n[0], 0, w.n[1]] : null; }, noAim() { const s = A.st; s.fn = null; s.val = null; A.model = s.obj; cache = {}; A.rebuild(); clearDims(); }, cancel() { clearDims(); },
  release() { const s = A.st, drag1 = (s.maxd || 0) > TAP_PX(s.finger); if (s.press === 'start' && !drag1) { s.press = null; A.hint('Agora toca no sítio novo, ou escreve a distância'); return; } s.press = null; this.commit(s); },
  commit(s) { A.st = null; clearDims(); A.clearFx(); A.chip(0, 0, ''); A.model = JSON.parse(s.base); cache = {}; if (!s.fn) { A.rebuild(); A.hint(s.why || 'A parede ficou onde estava'); return; }
    const cp = copyOn; if (op(s.fn, (cp ? 'Copiada a ' : 'Parede movida ') + fm(s.L) + ' m', {what: cp ? 'copy' : 'move', value: s.val, segs: s.ids}, cp ? r => r.seg || s.ids : null)) A.hint(cp ? 'Cópia feita' : 'Movida. Escreve outro valor para corrigir'); },
  value(nums) { const s = A.st, v = Math.abs(nums[0]), q = s.w || wallOf(s.ids[0]); if (typeof s.val === 'number' || s.val == null) { const g = (Math.sign(s.val) || 1) * v; s.fn = m => copyOn ? copyW(m, q, g) : pushW(m, q, g); s.val = g; } else { const l = Math.hypot(...s.val) || 1, d = [s.val[0] / l * v, s.val[1] / l * v]; s.fn = m => shift(m, s.ids, d, copyOn); s.val = d; } s.L = v; this.commit(s); }});

/* ================================================================ desenho livre: pegas nos cantos e no meio das arestas */
let fh = [];
function placeFree(sr) {
  const on = A.tool === 'select' && !ids.size && !face && !hidden && (!A.st || A.st.kind === 'vert') && (A.sel.f.size + A.sel.e.size) > 0 && !root.classList.contains('rb-on'), k = on ? rev + ':' + [...A.sel.f] + '|' + [...A.sel.e] : '';
  if (k !== freeKey && !(drag && drag.vert)) {
    freeKey = k; fh.forEach(x => x.e.remove()); fh = [];
    if (on) {
      const m = A.model, vs = new Set(), wv = wallVerts(), L = []; A.sel.f.forEach(fi => m.f[fi] && K.loopsOf(m.f[fi]).forEach(l => l.forEach(i => vs.add(i)))); A.sel.e.forEach(ei => m.e[ei] && m.e[ei].forEach(i => vs.add(i)));
      if (vs.size <= 12 && ![...vs].some(i => wv.has(i))) { vs.forEach(i => L.push({v: [i], p: m.v[i]})); A.sel.e.forEach(ei => { const [a, b] = m.e[ei]; L.push({v: [a, b], p: mul(add(m.v[a], m.v[b]), 0.5), edge: true}); }); }
      L.forEach(x => { const e = handle(x.edge ? 'edge' : 'v', x.edge ? 'push' : '', x.edge ? 'Mover esta linha' : 'Mover este canto'); x.e = e; e.addEventListener('pointerdown', ev => vertDown(ev, x)); fh.push(x); });
    }
  }
  fh.forEach(x => { const p = at(x.p, sr); x.e.classList.toggle('off', !p.ok); put(x.e, p.x, p.y); });
}
function vertDown(e, x) {
  if (drag || A.st) return; e.preventDefault(); e.stopPropagation(); const el = e.currentTarget, id = e.pointerId, s0 = A.scr(x.p), ox = s0.x - e.clientX, oy = s0.y - e.clientY, base = A.snapJ(), obj = A.cloneGeom(A.model), P0 = x.p.slice(), selF = [...A.sel.f], selE = [...A.sel.e], fin = e.pointerType === 'touch'; let delta = null, mv = false;
  try { el.setPointerCapture(id); } catch (z) {} drag = {vert: true, moved: false}; el.classList.add('act');
  const move = z => { if (z.pointerId !== id) return; if (!mv && Math.hypot(z.clientX - e.clientX, z.clientY - e.clientY) < 7) return; if (!mv) { mv = true; drag.moved = true; A.st = {kind: 'vert', base, baseObj: JSON.parse(base)}; }
    const cx = z.clientX, cy = z.clientY; A.preview(() => { if (!mv) return; A.model = obj; const inf = A.infer(cx + ox, cy + oy, {anchor: P0, finger: fin}); if (!inf) return; delta = sub(inf.p, P0); A.model = A.cloneGeom(obj); K.moveVerts(A.model, x.v, delta); x.p = add(P0, delta); A.rebuild({geom: true}); selF.forEach(i => A.sel.f.add(i)); selE.forEach(i => A.sel.e.add(i)); A.drawSel(); A.clearFx(); A.showInf(inf, P0); A.fxLine(P0, inf.p, ACC, true); A.chip(cx, fin ? cy - 96 : cy, [fm(len(delta)) + ' m', A.chipText(inf)].filter(Boolean).join(' · ')); }); };
  const end = z => { if (z.pointerId !== id) return; if (mv) A.flushPreview(); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); el.classList.remove('act'); drag = null; freeKey = null; if (!mv) { A.hint(x.edge ? 'Arrasta para mover esta linha' : 'Arrasta para mover este canto'); return; }
    mv = false; A.st = null; A.clearFx(); A.chip(0, 0, ''); A.model = JSON.parse(base); if (z.type === 'pointercancel' || !delta || len(delta) < 1e-6) { A.rebuild(); return; }
    const nf = A.model.f.length, ne = A.model.e.length; K.moveVerts(A.model, x.v, delta); A.lastOp = {type: 'move', base, verts: x.v, u: norm(delta)}; A.commit(base); A.rebuild(); if (A.model.f.length === nf && A.model.e.length === ne) { selF.forEach(i => A.sel.f.add(i)); selE.forEach(i => A.sel.e.add(i)); A.drawSel(); } A.hint((x.edge ? 'Linha movida ' : 'Canto movido ') + fm(len(delta)) + ' m'); };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
A.registerTool({id: 'vert', label: 'Distância', cancel() {}});

/* ================================================================ nomes e áreas das divisões, na planta */
let rmKey = '';
const roomName = r => r.name || 'Divisão';
function placeRooms(sr) {
  const on = A.planMode && W() && ['select', 'wall', 'move', 'library'].includes(A.tool) && !root.classList.contains('rb-on'), R = on ? rooms() : [], k = on ? rev + R.map(r => r.id + r.name + r.area).join() : '';
  if (k !== rmKey) { rmKey = k; rl.forEach(x => x.e.remove()); rl = R.map(r => { const e = h('button', 'wroom', `<b>${esc(roomName(r))}</b><span>${fa(r.area)} m²</span>`); e.type = 'button'; e.dataset.room = r.id; e.setAttribute('aria-label', roomName(r) + ', ' + fa(r.area) + ' metros quadrados. Tocar para mudar o nome'); e.onclick = () => renameRoom(r); ov.append(e); return {r, e}; }); }
  rl.forEach(({r, e}) => { const y = segs().length ? segs()[0].y : 0, c = r.center || [0, 0], p = at(p3(c.length > 2 ? [c[0], c[2]] : c, y), sr); let w = 0; (r.poly || []).forEach(v => { const z = at(p3(v.length > 2 ? [v[0], v[2]] : v, y), sr); w = Math.max(w, Math.abs(z.x - p.x)); }); e.classList.toggle('off', !p.ok || w < 26 || !!drag || !!A.st || (ids.size > 0 && HB.some(z => hit(z, boxAt(p.x, p.y, 34, 18))))); e.classList.toggle('ro', A.tool !== 'select'); put(e, p.x, p.y); });
}
const rbox = h('div', 'wrn'); rbox.id = 'roomName'; document.body.append(rbox);
function renameRoom(r) {
  rbox.innerHTML = `<form><b>Nome desta divisão</b><div class="wrn-s">${['Sala', 'Cozinha', 'Quarto', 'Casa de banho', 'Corredor', 'Escritório'].map(n => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div><div class="wrn-i"><input maxlength="24" enterkeyhint="done" aria-label="Nome" value="${esc(r.name || '')}" placeholder="Outro nome"><button type="submit">Guardar</button></div></form>`;
  rbox.classList.add('show'); const go = n => { rbox.classList.remove('show'); n = n.trim(); if (!n || n === r.name) return; const base = A.snapJ(); SW().nameRoom(A.model, r.id, n); A.lastOp = null; A.commit(base); A.rebuild(); A.emit('wall:edit', {what: 'room', name: n}); };
  rbox.querySelectorAll('[data-n]').forEach(b => b.onclick = () => go(b.dataset.n)); rbox.querySelector('form').onsubmit = e => { e.preventDefault(); go(rbox.querySelector('input').value); };
}
rbox.addEventListener('pointerdown', e => { if (e.target === rbox) rbox.classList.remove('show'); });
EXT.onBack.push(() => { if (!rbox.classList.contains('show')) return false; rbox.classList.remove('show'); return true; });

/* ================================================================ projetos antigos: reconhecer as paredes (com cópia de segurança antes) */
let adopting = false;
async function adopt() {
  const m = A.model; if (adopting || !SW() || !SW().adopt || (m.w && !m.w.old) || !m.f.length || A.st) return; adopting = true;
  try {
    const base = A.snapJ(), t = JSON.parse(base); let r; try { r = SW().adopt(t); } catch (e) { console.warn(e); return; }
    const n = r && r.ok ? (Array.isArray(r.adopted) ? r.adopted.length : +r.adopted || 0) : 0; if (!n) return;
    const pj = window.SkretchProjects, c = pj && pj.available && pj.current();
    if (c) { const st = pj._ && pj._.store && pj._.store(); if (!st) return; const NM = 'Antes das paredes novas'; if (!(await st.versions(c.id)).some(v => v.name === NM)) await st.addVersion(c.id, {kind: 'safety', name: NM, json: base, stats: pj._.statsOf ? pj._.statsOf(base) : undefined}); }
    if (A.snapJ() !== base || A.st) return;     // mexeram no desenho entretanto: fica para a próxima vez
    // não se grava já: abrir não mexe no ficheiro (a cópia que a versão antiga lê fica igual); a 1.ª edição grava tudo
    A.model = t; A.clearSel(); A.rebuild(); setTimeout(() => A.hint('Reconheci ' + n + (n === 1 ? ' parede' : ' paredes') + ': toca numa para a esticar ou empurrar'), 60); A.emit('wall:adopt', {n});
  } catch (e) { console.warn('paredes antigas:', e); } finally { adopting = false; }
}
function hookPj() { const pj = window.SkretchProjects; if (pj && pj.onChange && !hookPj.on) { hookPj.on = true; pj.onChange(i => { if (i && ['open', 'ready', 'restore'].includes(i.why)) setTimeout(adopt, 0); }); } if (!pj || !pj.available) setTimeout(adopt, 300); else if (pj.ready) adopt(); }
addEventListener('load', hookPj); addEventListener('skretch:projects', hookPj);

window.SkretchWalls = {select: L => selectWalls([].concat(L)), clear: clearW, get selected() { return [...ids]; }, get face() { return face; }, adopt, snap, segs, rooms, addOpening, get roomMode() { return roomMode; }, set roomMode(v) { roomMode = !!v; drawStrip(); }};
drawStrip();
})();
