const {K, t, nonManifold, badOrient, planar, near, done, square, isFloor} = require('./lib.js');
const t0 = process.hrtime.bigint();
const m = K.create();
const res = [];
res.push(K.walls(m, square(12), {thickness: 0.15, height: 2.7, closed: true}));
res.push(K.walls(m, [[6, 0, 0], [6, 0, -12]], {thickness: 0.1, height: 2.7}));
res.push(K.walls(m, [[0, 0, -4], [6, 0, -4]], {thickness: 0.1, height: 2.7}));
res.push(K.walls(m, [[3, 0, -4], [3, 0, -12]], {thickness: 0.1, height: 2.7}));
res.push(K.walls(m, [[6, 0, -8], [12, 0, -8]], {thickness: 0.1, height: 2.7}));
// 8 aberturas: localizar a face que contém um ponto e cortar com coordenadas do mundo
function cutAt(p, n, w, h, sill) {
  const fi = m.f.findIndex(f => { const pl = K.planeOf(m, f); if (K.v3.dot(pl.n, n) < 0.999 || Math.abs(K.v3.dot(pl.n, p) - pl.d) > 1e-6) return false; const fr = K.faceFrame(m, m.f.indexOf(f)); return K.inRegion(fr.toUV(p), fr.outer, fr.holes); });
  if (fi < 0) return {ok: false, reason: 'face não encontrada'};
  const fr = K.faceFrame(m, fi), q = fr.toUV(p);
  return K.cutOpening(m, fi, {u0: q[0] - w / 2, v0: sill - fr.vmin, w, h});
}
// v0 conta a partir do ponto mais baixo da face (aqui fr.vmin = 0, o chão)
const ops = [
  [[2, 0, 0.075], [0, 0, 1], 0.9, 2.1, 0],      // porta de entrada
  [[9, 0, 0.075], [0, 0, 1], 1.5, 1.2, 0.9],    // janela sala
  [[12.075, 0, -2], [1, 0, 0], 1.2, 1.1, 0.9],  // janela direita
  [[12.075, 0, -10], [1, 0, 0], 1.2, 1.1, 0.9],
  [[1.5, 0, -12.075], [0, 0, -1], 1.0, 1.1, 0.9],
  [[-0.075, 0, -6], [-1, 0, 0], 1.2, 1.1, 0.9],
  [[4.5, 0, -3.95], [0, 0, 1], 0.8, 2.0, 0],    // porta interior (parede z = -4)
  [[6.05, 0, -6], [1, 0, 0], 0.8, 2.0, 0],      // porta interior (parede x = 6)
];
const or = ops.map(([p, n, w, h, sill]) => cutAt([p[0], sill + h / 2, p[2]], n, w, h, sill));
const ms = Number(process.hrtime.bigint() - t0) / 1e6;
t('casa: 5 paredes ok', res.every(r => r.ok), JSON.stringify(res.map(r => r.reason)));
t('casa: 8 aberturas atravessam', or.every(r => r.ok && r.through), JSON.stringify(or));
t('casa: fechada sem contar o chão, orientada, plana', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m), nonManifold(m) + ' ' + badOrient(m));
t('casa: 5 divisões com chão', m.f.filter(f => isFloor(m, f)).length === 5);
t(`desempenho: ${ms.toFixed(0)} ms < 1500 ms (${m.v.length} vértices, ${m.f.length} faces)`, ms < 1500);
done();
