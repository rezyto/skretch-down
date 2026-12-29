// verificações comuns às paredes inteligentes (não é um teste: usado por smartwalls.test.js e pela folha de imagens)
const K = require('../../src/kernel/smartwalls.js');
const S = K.sw, {dot, sub, cross, len} = K.v3;
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
function faceArea(m, f) { let s = [0, 0, 0]; K.loopsOf(f).forEach(L => { const o = m.v[L[0]]; for (let i = 1; i + 1 < L.length; i++) s = K.v3.add(s, cross(sub(m.v[L[i]], o), sub(m.v[L[i + 1]], o))); }); return dot(s, K.faceNormal(m, f)) / 2; }
function volume(m, faces) { let v = 0; faces.forEach(f => { const n = K.faceNormal(m, f); v += dot(n, m.v[f.o[0]]) * faceArea(m, f); }); return v / 3; }
// a cola do arranjo junta pontos a menos de 0,02 mm
const flat = (m, f) => { const p = K.planeOf(m, f); return f.o.every(i => Math.abs(dot(p.n, m.v[i]) - p.d) < 4e-5); };
// troço inteiramente dentro de outras paredes (fica sem faces próprias)
function swallowed(m, id) { const q = S.info(m, id); return [0.05, 0.3, 0.5, 0.7, 0.95].every(u => { const p = [q.a[0] + q.dir[0] * q.len * u, q.a[1] + q.dir[2] * q.len * u]; return S.list(m).some(o => { if (o === id) return false; const z = S.info(m, o), x = p[0] - z.a[0], y = p[1] - z.a[1], d = x * z.dir[0] + y * z.dir[2], f = x * z.nL[0] + y * z.nL[2], k = z.al === 'center' ? [-z.t / 2, z.t / 2] : z.al === 'left' ? [0, z.t] : [-z.t, 0]; return d > -z.t && d < z.len + z.t && f > k[0] - 0.02 && f < k[1] + 0.02 && z.h >= q.h - 1e-6; }); }); }
const wallFaces = m => m.f.filter(f => f.w);
// lista de problemas (vazia = tudo bem)
function problems(m, opt) {
  opt = opt || {}; const out = [], bad = s => { if (out.length < 6) out.push(s); }, w = m.w || {n: {}, s: {}, rooms: {}};
  m.v.forEach((p, i) => { if (p.length !== 3 || !p.every(Number.isFinite)) bad('vértice ' + i); });
  const nv = m.v.length, seen = new Set();
  m.e.forEach(([a, b]) => { if (!(a >= 0 && a < nv && b >= 0 && b < nv && a !== b)) bad('aresta ' + a + ',' + b); const k = K.ek(a, b); if (seen.has(k)) bad('aresta repetida'); seen.add(k); });
  const bal = new Map(), used = new Set(); m.e.forEach(e => { used.add(e[0]); used.add(e[1]); });
  m.f.forEach((f, i) => {
    if (!K.loopsOf(f).every(L => L.length >= 3 && L.every(v => v >= 0 && v < nv) && new Set(L).size >= 3 && L.every((a, j) => a !== L[(j + 1) % L.length]))) { bad('contorno da face ' + i + ' ' + JSON.stringify(f)); return; }
    if (!K.isPlanar(m, f) && !(f.w && flat(m, f))) bad('face torta ' + i); if (!(faceArea(m, f) > 1e-9)) bad('face degenerada ' + i + ' ' + faceArea(m, f));
    if (f.w && !w.s[f.w]) bad('f.w ' + f.w); if (f.w && !['L', 'R', 'top', 'bot', 'end'].includes(f.ws)) bad('f.ws'); if (f.fr && !w.rooms[f.fr]) bad('f.fr');
    K.loopsOf(f).forEach(L => L.forEach((a, j) => { const b = L[(j + 1) % L.length], k = K.ek(a, b); if (!seen.has(k)) bad('falta aresta ' + k); if (f.w) bal.set(k, (bal.get(k) || 0) + (a < b ? 1 : -1)); }));
  });
  bal.forEach((v, k) => { if (v) bad('aberto em ' + k); });
  for (let i = 0; i < nv; i++) if (!used.has(i)) { bad('vértice solto ' + i); break; }
  for (const id in w.s) { const s = w.s[id]; if (!w.n[s.a] || !w.n[s.b]) bad('nó em falta'); if (!opt.touched && S.altered(m, id)) bad('assinatura de ' + id); if (!m.f.some(f => f.w === id) && !swallowed(m, id)) bad('troço sem faces ' + id); }
  for (const n in w.n) if (!Object.values(w.s).some(s => s.a === n || s.b === n)) bad('nó solto ' + n);
  if (!opt.noFloor) {
    const R = S.rooms(m), fl = m.f.filter(f => f.fr);
    const sum = R.reduce((s, r) => s + r.area, 0), fs = fl.reduce((s, f) => s + faceArea(m, f), 0); if (Math.abs(sum - fs) > 1e-4 * (1 + sum)) bad('chão ' + fs + ' ≠ divisões ' + sum);
    R.forEach(r => { if (!K.inRegion(r.center, r.poly, r.holes)) bad('centro fora da divisão'); if (!r.id) bad('divisão sem id'); });
  }
  return out;
}
// pontos dentro do retângulo de um troço têm de estar dentro do sólido (teste independente do gerador, por paridade ao longo de +Y)
function inSolid(m, p) { let n = 0; wallFaces(m).forEach(f => { const N = K.faceNormal(m, f); if (Math.abs(N[1]) < 0.5) return; const y = m.v[f.o[0]][1]; if (y <= p[1]) return; if (K.inRegion([p[0], p[2]], f.o.map(i => [m.v[i][0], m.v[i][2]]), (f.h || []).map(L => L.map(i => [m.v[i][0], m.v[i][2]])))) n += N[1] > 0 ? 1 : -1; }); return n; }
function doorDef(m, w = 0.8, h = 2, sill = 0) { const g = K.create(); K.addLines(g, [[-w / 2, sill, 0], [w / 2, sill, 0], [w / 2, sill, 0.1], [-w / 2, sill, 0.1]], true, {hint: [0, 1, 0]}); K.pushPull(g, 0, h); return K.defFromGeo(m, {name: sill ? 'Janela' : 'Porta', cat: 'aberturas', geo: {v: g.v, e: g.e, f: g.f}, cut: {w, h, sill}}); }
// põe uma porta/janela no lado L ou R de um troço, a d metros do nó a (centro)
function putOpening(m, id, d, side = 'L', w = 0.8, h = 2, sill = 0) {
  const q = S.info(m, id), n = side === 'L' ? q.nL : q.nL.map(x => -x), off = q.al === 'center' ? q.t / 2 : (q.al === 'left') === (side === 'L') ? q.t : 0;
  const p = [q.a[0] + q.dir[0] * d + n[0] * off, q.y, q.a[1] + q.dir[2] * d + n[2] * off], a = Math.atan2(n[0], n[2]);
  const i = K.place(m, doorDef(m, w, h, sill), K.M4.multiply(K.M4.translation(...p), K.M4.rotationY(a))), r = K.openingForInst(m, i);
  if (!r.ok) K.removeInst(m, i); return Object.assign({}, r, {inst: i});
}
module.exports = {K, S, rng, faceArea, volume, wallFaces, problems, inSolid, putOpening, doorDef};
