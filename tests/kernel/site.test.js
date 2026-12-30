/* K.site: terreno, pavimentos, muros com portões e piscinas (node tests/kernel/site.test.js) */
const assert = require('assert'), K = require('../../src/kernel/site.js'), S = K.site, P = S.poly;
let ok = 0, fail = 0; const t = (n, f) => { try { f(); ok++; console.log('ok', n); } catch (e) { fail++; console.log('FAIL', n, e.stack.split('\n').slice(0, 4).join(' | ')); } };
const near = (a, b, e, m) => assert(Math.abs(a - b) <= (e || 1e-6), (m || '') + ' ' + a + ' ≠ ' + b);
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), rr = (a, b) => a + (b - a) * rnd();
const star = (cx, cz, r, n) => P.tidy(Array.from({length: n}, (_, i) => { const a = i / n * 2 * Math.PI, q = r * rr(0.45, 1); return [cx + q * Math.cos(a), cz + q * Math.sin(a)]; }));
const house = (m, x, z, w, d) => { const r = K.sw.addPath(m, [[x, z], [x + w, z], [x + w, z - d], [x, z - d]], {t: 0.2, h: 2.7, al: 'center'}, true); assert(r.ok !== false, r.reason); };
function scan(m) { let n = 0; for (const p of S.pieces(m)) for (const g of p.make()) { for (const b of g.parts) { assert.strictEqual(b.pos.length % 9, 0); assert.strictEqual(b.nor.length, b.pos.length); assert.strictEqual(b.uv.length * 3, b.pos.length * 2); for (const L of [b.pos, b.nor, b.uv]) for (const x of L) if (!isFinite(x)) throw new Error('NaN em ' + g.id + ' ' + b.mat); n += b.pos.length / 9; } for (const x of g.lines) assert(isFinite(x)); } return n; }
// área das faces de cima desenhadas por superfície
const topArea = g => g.parts.reduce((s, b) => { for (let i = 0; i < b.pos.length; i += 9) if (b.nor[i + 1] > 0.99 && b.mat !== 'pedra') { const q = b.pos; s += Math.abs((q[i + 3] - q[i]) * (q[i + 8] - q[i + 2]) - (q[i + 6] - q[i]) * (q[i + 5] - q[i + 2])) / 2; } return s; }, 0);

t('triangulação: 300 polígonos ao acaso com buracos, área exata', () => {
  for (let k = 0; k < 300; k++) { const o = star(0, 0, 6, 5 + (k % 30)), H = k % 3 ? [] : [P.rectP(-0.9, -0.9, -0.1, 0.4), P.rectP(0.1, -0.6, 0.8, 0.7)]; if (H.some(h => h.some(p => !P.inPoly(p, o)))) continue; const T = P.tess(o, H), a = T.reduce((s, q) => s + P.areaS(q), 0); near(a, P.area(o) - H.reduce((s, h) => s + P.area(h), 0), 1e-6, 'k' + k); T.forEach(q => assert(P.areaS(q) > 0)); }
});
t('terreno: medidas, canto, lado e retângulo que continua retângulo', () => {
  const m = K.create(); assert(S.setPlot(m, P.rectP(0, 0, 20, 15)).ok); near(S.areas(m).plot, 300);
  S.moveVertex(m, 'plot', 1, [22, 16]); near(S.plotInfo(m).area, 352); assert(P.rectOf(m.site.plot.poly));
  assert(S.setSide(m, 'plot', 0, 25).ok); near(S.plotInfo(m).area, 25 * 16); S.moveSide(m, 'plot', 0, 1); near(S.plotInfo(m).area, 25 * 17);
  assert(!S.setPlot(m, [[0, 0], [1, 1], [1, 0], [0, 1]]).ok); assert(!S.setPlot(m, [[0, 0], [1, 0]]).ok); near(S.plotInfo(m).area, 425);
});
t('a casa recorta-se e o recorte segue as paredes', () => {
  const m = K.create(); S.setPlot(m, P.rectP(-10, -10, 10, 10)); near(S.areas(m).plot, 400); house(m, -3, 2, 6, 5); near(S.areas(m).plot, 400 - 6.2 * 5.2, 1e-6);
  const id = Object.keys(m.w.s)[1], v = JSON.stringify([m.v, m.f]); void v; const r = K.sw.move(m, id, 1); assert(r.ok, r.reason); const a = S.areas(m).plot; assert(Math.abs(Math.abs(a - (400 - 6.2 * 5.2)) - 5.2) < 1e-6, 'área ' + a);
  // o terreno nunca mexe na casa
  const g = JSON.stringify([m.v, m.e, m.f, m.w]); S.addSurface(m, P.rectP(-5, -5, 5, 5), 'deck'); S.regions(m); scan(m); assert.strictEqual(JSON.stringify([m.v, m.e, m.f, m.w]), g);
});
t('desenho solto no chão também recorta; em altura não', () => {
  const m = K.create(); S.setPlot(m, P.rectP(-5, -5, 5, 5)); K.addLines(m, [[0, 0, 0], [2, 0, 0], [2, 0, 1], [0, 0, 1]], true, {hint: [0, 1, 0]}); near(S.areas(m).plot, 98); K.addLines(m, [[-3, 2, 0], [-2, 2, 0], [-2, 2, 1], [-3, 2, 1]], true, {hint: [0, 1, 0]}); near(S.areas(m).plot, 98);
});
t('60 terrenos ao acaso: áreas somam a união, sem sobreposições nem NaN, desenho = áreas', () => {
  for (let k = 0; k < 60; k++) {
    const m = K.create(); S.setPlot(m, P.rectP(-12, -12, 12, 12)); if (k % 2) house(m, rr(-4, 0), rr(1, 4), rr(3, 6), rr(3, 5));
    const mats = Object.keys(S.MATS); for (let j = 0; j < 1 + k % 6; j++) S.addSurface(m, j % 2 ? star(rr(-6, 6), rr(-6, 6), rr(1.5, 5), 4 + (k + j) % 9) : P.rectP(rr(-11, 0), rr(-11, 0), rr(1, 11), rr(1, 11)), mats[(k + j) % mats.length], {curb: j % 3 === 0, y: j % 4 === 1 ? 0.15 : 0, rot: 30 * j});
    if (k % 3 === 0) S.addPool(m, S.poolPoly(['ret', 'L', 'livre'][k % 9 / 3], rr(-10, -6), rr(5, 7), 7, 3.5), ['ret', 'L', 'livre'][k % 9 / 3]);
    const A = S.areas(m), R = S.regions(m);
    // amostra de Monte Carlo do dono de cada ponto contra as regiões
    for (let q = 0; q < 60; q++) { const p = [rr(-12, 12), rr(-12, 12)], hits = R.items.filter(it => it.loops.some(L => P.inPoly([p[0], -p[1]], L.o) && !L.h.some(h => P.inPoly([p[0], -p[1]], h)))); assert(hits.length <= 1, 'duas superfícies no mesmo ponto'); const own = S.groundAt(m, p), exp = own && !/^(p\d|house)/.test(own) ? own : null; if ((hits[0] ? hits[0].id : null) !== exp) { const near2 = R.edges.some(e => K.segParam([p[0], -p[1], 0], [...e.a, 0], [...e.b, 0]).d < 1e-3); assert(near2, 'dono ' + own + ' ≠ ' + (hits[0] && hits[0].id)); } }
    scan(m); S.groundMesh(m).forEach(g => near(topArea(g), A[g.id], 1e-5, g.id));
    const j = JSON.stringify(m); assert.strictEqual(JSON.stringify(K.migrate(JSON.parse(j)).site), JSON.stringify(m.site)); assert.strictEqual(JSON.stringify(m), j);
  }
});
t('linhas: cada tipo, cantos, fechar, medidas e portões que cabem', () => {
  for (const kind of Object.keys(S.RUNS)) {
    const m = K.create(), r = S.addRun(m, [[0, 0], [10, 0], [10, -6]], kind); assert(r.ok); const o = m.site.runs[0]; near(S.runInfo(o).len, 16); assert(scan(m) > 10, kind);
    const g = S.addGate(m, r.id, 0, 5, 'batente'), h = S.addGate(m, r.id, 1, 0.1, 'pedonal'); assert(g.ok && h.ok); near(S.runInfo(o).net, 16 - 3 - 1);
    assert(S.addGate(m, r.id, 0, 5, 'correr').ok, 'cabe mais um ao lado'); const G = o.gates.filter(x => x.s === 0).sort((a, b) => a.d - b.d); assert(G[0].d + G[0].w <= G[1].d - 0.09); scan(m);
    S.set(m, g.id, {open: true}); S.set(m, h.id, {flip: true, open: true}); scan(m); assert(S.setSide(m, r.id, 0, 12).ok); near(S.runInfo(o).len, 18); near(o.path[2][0], 12);
    assert(S.extendRun(m, r.id, [0, -6]).ok && S.extendRun(m, r.id, [0, 0]).closed && o.closed); near(S.runInfo(o).len, 36); scan(m); S.set(m, r.id, {h: 99}); near(o.h, S.RUNS[kind].max);
    S.removeVertex(m, r.id, 1); assert(o.gates.every(x => x.s < S.segN(o) && x.d + x.w <= S.segLen(o, x.s))); scan(m);
  }
});
t('200 linhas ao acaso com portões: sem NaN, portões dentro do troço e sem se tocarem', () => {
  const ks = Object.keys(S.RUNS), ts = Object.keys(S.GATES);
  for (let k = 0; k < 200; k++) { const m = K.create(), n = 2 + k % 5, pts = [[0, 0]]; for (let i = 1; i < n + 1; i++) pts.push([pts[i - 1][0] + rr(-6, 6) + 0.2, pts[i - 1][1] + rr(-6, 6) + 0.2]); const r = S.addRun(m, pts, ks[k % ks.length], {closed: k % 4 === 0}); if (!r.ok) continue; const o = m.site.runs[0]; for (let g = 0; g < 4; g++) S.addGate(m, r.id, Math.floor(rnd() * S.segN(o)), rr(0, 8), ts[g % 3], {open: rnd() < 0.5}); const i = Math.floor(rnd() * o.path.length); S.moveVertex(m, r.id, i, [rr(-6, 6), rr(-6, 6)]);
    o.gates.forEach(g => { assert(g.d >= 0 && g.d + g.w <= S.segLen(o, g.s) + 1e-3); o.gates.forEach(h => { if (h !== g && h.s === g.s) assert(h.d + h.w <= g.d + 1e-6 || g.d + g.w <= h.d + 1e-6); }); }); scan(m); }
});
t('piscinas: área, volume, perfis, degraus e buraco no terreno', () => {
  const m = K.create(); S.setPlot(m, P.rectP(-10, -10, 10, 10)); const r = S.addPool(m, S.poolPoly('ret', -4, -2, 8, 4), 'ret', {prof: 'plana', d0: 1.5, steps: 'sem'}); let i = S.poolInfo(m.site.pools[0]); near(i.area, 32); near(i.vol, 32 * 1.4); near(i.per, 24); near(S.areas(m).plot, 400 - 8.6 * 4.6);
  S.set(m, r.id, {prof: 'rampa', d0: 1, d1: 2}); near(S.poolInfo(m.site.pools[0]).vol, 32 * 1.4, 1e-6); S.set(m, r.id, {prof: 'fundao'}); i = S.poolInfo(m.site.pools[0]); near(i.vol, 32 * (0.5 * 1 + 0.22 * 1.5 + 0.28 * 2 - 0.1), 1e-6);
  for (const sh of ['ret', 'L', 'livre']) for (const pr of Object.keys(S.PROFS)) for (const st of Object.keys(S.STEPS)) for (let d = 0; d < 4; d++) { const q = K.create(); S.addPool(q, S.poolPoly(sh, 0, 0, 9, 4.5), sh, {prof: pr, steps: st, dir: d, cop: d * 0.2}); assert(S.poolInfo(q.site.pools[0]).area > 15); scan(q); }
  near(P.area(S.poolPoly('L', 0, 0, 8, 6)), 48 - 0.55 * 8 * 3);
});
t('ficheiros de fora: só entra o que tem a forma certa', () => {
  const m = K.migrate({v: [], f: [], site: {q: 'x', plot: {poly: [[0, 0], [1, NaN], [2, 2]]}, surfaces: [{id: 's1', poly: P.rectP(0, 0, 2, 2), mat: '<b>'}, {id: 's1', poly: P.rectP(0, 0, 2, 2)}, {id: '__proto__', poly: P.rectP(0, 0, 1, 1)}, null], runs: [{id: 'r1', kind: 'nada', path: [[0, 0], [1, 0]], h: 1}, {id: 'r2', kind: 'muro', path: [[0, 0], [5, 0]], h: 1, c: 'red;x', gates: [{id: 'g1', type: 'pedonal', s: 0, d: 9, w: 1}]}], pools: 'x'}});
  assert(!m.site.plot); assert.strictEqual(m.site.surfaces.length, 1); assert.strictEqual(m.site.surfaces[0].mat, 'relva'); assert.strictEqual(m.site.runs.length, 1); assert(!m.site.runs[0].c && !m.site.runs[0].gates.length); assert(!('site' in K.migrate({v: [], f: [], site: 5}))); assert(!('site' in K.migrate({v: [], f: []})));
});
t('apagar tudo tira m.site; duplicar e mover mantêm medidas', () => {
  const m = K.create(), a = JSON.stringify(m); const s = S.addSurface(m, star(0, 0, 3, 7), 'terra'); const d = S.duplicate(m, s.id, [4, 0]); near(P.area(m.site.surfaces[0].poly), P.area(m.site.surfaces[1].poly), 2e-3); S.remove(m, s.id); S.remove(m, d.id); assert.strictEqual(JSON.stringify(m), a);
});
console.log(ok + ' passaram, ' + fail + ' falharam'); process.exit(fail ? 1 : 0);
