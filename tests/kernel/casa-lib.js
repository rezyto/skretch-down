// auxiliares dos testes de telhados, escadas e pisos (não é um teste: não acaba em .test.js)
const K = require('../../src/kernel/levels.js');
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ortho = r => { for (;;) { const k = 1 + Math.floor(r() * 4), R = []; for (let i = 0; i < k; i++) { const q = () => Math.round(r() * 32) / 4, x = q(), y = q(), w = 2 + q(), h = 2 + q(); R.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]); } const u = K.solids.region(R); if (u.length === 1 && !u[0].h.length) return K.solids.simplify(u[0].o); } };
const star = r => { const n = 3 + Math.floor(r() * 9), P = []; for (let i = 0; i < n; i++) { const g = (i + 0.2 + 0.6 * r()) / n * 2 * Math.PI, q = 2 + 6 * r(); P.push([q * Math.cos(g), q * Math.sin(g)]); } return P; };
// cada aresta tem tantas faces num sentido como no outro (a peça fecha), tudo finito e plano. Devolve o volume
function tight(B, parts) {
  const V = B.v, m = new Map(); let vol = 0; const use = parts ? new Set(parts.flatMap(p => Array.from({length: p[2] - p[1]}, (_, i) => p[1] + i))) : null;
  B.f.forEach((f, fi) => { if (use && !use.has(fi)) return; const n = K.newell(B, f.o), o = V[f.o[0]]; for (const L of [f.o, ...(f.h || [])]) {
    for (let i = 0; i < L.length; i++) { const a = V[L[i]], b = V[L[(i + 1) % L.length]]; if (!a.every(isFinite)) throw Error('NaN'); const k = a.join() + '|' + b.join(), q = b.join() + '|' + a.join(), c = m.get(q); if (c) { if (c > 1) m.set(q, c - 1); else m.delete(q); } else m.set(k, (m.get(k) || 0) + 1); if (Math.abs((a[0] - o[0]) * n[0] + (a[1] - o[1]) * n[1] + (a[2] - o[2]) * n[2]) > 4e-5) throw Error('face empenada'); }
    for (let i = 1; i + 1 < L.length; i++) { const a = V[L[0]], b = V[L[i]], c = V[L[i + 1]]; vol += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } } });
  if (m.size) throw Error(m.size + ' arestas abertas'); return vol;
}
module.exports = {K, rnd, ortho, star, tight};
