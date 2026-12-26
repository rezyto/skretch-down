// utilitários comuns aos testes do motor
const K = require('../../src/kernel/openings.js'); // carrega kernel + components + walls + openings
let ok = 0, bad = 0;
const t = (name, c, extra = '') => { if (c) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name, extra); } };
const isFloor = (m, f, y = 0) => f.o.every(i => Math.abs(m.v[i][1] - y) < 1e-9) && K.faceNormal(m, f)[1] > 0.5;
function edgeUse(m, faces) { const c = new Map(); faces.forEach(f => [f.o, ...(f.h || [])].forEach(L => L.forEach((a, i) => { const k = K.ek(a, L[(i + 1) % L.length]); c.set(k, (c.get(k) || 0) + 1); }))); return c; }
// arestas que não têm exatamente 2 faces (sem contar o chão virado para cima em y=0)
function nonManifold(m, keepFloor = false) { const fs = keepFloor ? m.f : m.f.filter(f => !isFloor(m, f)); return [...edgeUse(m, fs).values()].filter(v => v !== 2).length; }
function badOrient(m, keepFloor = false) { const fs = keepFloor ? m.f : m.f.filter(f => !isFloor(m, f)); const c = new Map(); fs.forEach(f => [f.o, ...(f.h || [])].forEach(L => L.forEach((a, i) => { const k = a + '>' + L[(i + 1) % L.length]; c.set(k, (c.get(k) || 0) + 1); }))); return [...c.values()].filter(v => v > 1).length; }
const planar = m => m.f.every(f => K.isPlanar(m, f));
const box = pts => { const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; pts.forEach(p => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } }); return [mn, mx]; };
const fbox = (m, f) => box(f.o.map(i => m.v[i]));
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
// algum face contém o ponto p (no seu plano e dentro da região)?
function faceContains(m, p) {
  return m.f.some(f => {
    const pl = K.planeOf(m, f); if (Math.abs(K.v3.dot(pl.n, p) - pl.d) > 1e-6) return false;
    const {u, v} = K.basis(pl.n), to2 = q => [K.v3.dot(q, u), K.v3.dot(q, v)];
    return K.inRegion(to2(p), f.o.map(i => to2(m.v[i])), (f.h || []).map(L => L.map(i => to2(m.v[i]))));
  });
}
function done() { console.log(`\n${ok} passaram, ${bad} falharam`); if (require.main && bad) process.exitCode = 1; return {ok, bad}; }
const square = (s = 12) => [[0, 0, 0], [s, 0, 0], [s, 0, -s], [0, 0, -s]];
module.exports = {K, t, isFloor, nonManifold, badOrient, planar, box, fbox, near, faceContains, done, square};
