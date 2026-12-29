// modelos como a app ≤ 0.4.2 os fazia (K.walls sobre a geometria solta), para provar K.sw.adopt
const {K, doorDef} = require('./sw-check.js'), P = require('../../src/platform/plans.js'), fs = require('fs'), path = require('path');
function oldPlan(key, h = 2.7) {
  const p = P.PLANS[key], m = K.create(), at = ([x, z]) => [x - p.w / 2, 0, z - p.d / 2];
  K.walls(m, (p.outline || [[0, 0], [p.w, 0], [p.w, p.d], [0, p.d]]).map(at), {thickness: P.EXT_T, height: h, align: 'outside', closed: true});
  p.parts.forEach(q => { const r = K.walls(m, q.map(at), {thickness: P.INT_T, height: h, align: 'center', closed: false}); if (!r.ok) throw new Error(r.reason); });
  m.f.forEach(f => { if (f.o.every(i => Math.abs(m.v[i][1]) < 1e-6) && K.faceNormal(m, f)[1] > 0.5) f.c = '#d9c7a7'; });
  return m;
}
// abre uma porta/janela na face vertical (normal n) que contém p, como a ferramenta Colocar
function oldOpening(m, p, n, w = 0.8, h = 2, sill = 0) {
  const id = K.place(m, doorDef(m, w, h, sill), K.M4.multiply(K.M4.translation(...p), K.M4.rotationY(Math.atan2(n[0], n[2])))); const r = K.openingForInst(m, id); if (!r.ok) K.removeInst(m, id); return Object.assign({inst: id}, r);
}
const v032 = () => JSON.parse(JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/v032-localstorage.json'), 'utf8'))['skretch.model.v3']);
module.exports = {oldPlan, oldOpening, v032};
