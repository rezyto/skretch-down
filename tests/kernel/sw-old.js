// modelos como a app ≤ 0.4.2 os fazia (K.walls sobre a geometria solta), para provar K.sw.adopt
const {K, doorDef} = require('./sw-check.js'), fs = require('fs'), path = require('path');
// as plantas da 0.4.2, com passagens abertas de alto a baixo em vez de portas (congeladas: não seguir plans.js)
const EXT_T = 0.25, INT_T = 0.11;
const OLD = {
  estudio: {name: 'Estúdio', w: 6, d: 5, rooms: 'Sala-quarto · cozinha · WC', parts: [
    [[4.2, 4.1], [4.2, 3.2], [6, 3.2]],
  ]},
  t1: {name: 'Casa T1', w: 8, d: 6, rooms: 'Quarto · sala · cozinha · WC', parts: [
    [[3.4, 0], [3.4, 2.6]],
    [[0, 3.6], [3.4, 3.6]],
    [[2.0, 4.5], [2.0, 6]],
  ]},
  t2: {name: 'Casa T2', w: 10, d: 7.2, rooms: '2 quartos · sala · cozinha · WC', parts: [
    [[0, 3.6], [2.1, 3.6]],
    [[3, 0], [3, 3.6], [5.1, 3.6]],
    [[6, 0], [6, 3.6]],
    [[0, 4.8], [1.4, 4.8]],
    [[2.2, 4.8], [4.0, 4.8]],
    [[2.4, 4.8], [2.4, 7.2]],
  ]},
  moradia: {name: 'Moradia T3', w: 13, d: 10, rooms: '3 quartos · sala · cozinha · 2 WC', outline: [[0, 0], [13, 0], [13, 7], [8, 7], [8, 10], [0, 10]], parts: [
    [[0, 3.6], [1.8, 3.6]],
    [[2.7, 3.6], [8, 3.6], [8, 0]],
    [[4, 0], [4, 3.6]],
    [[8, 4.4], [8, 7]],
    [[10.5, 0], [10.5, 2.6]],
    [[0, 6.2], [2.4, 6.2]],
    [[3.2, 6.2], [4, 6.2], [4, 10]],
  ]},
};
function oldPlan(key, h = 2.7) {
  const p = OLD[key], m = K.create(), at = ([x, z]) => [x - p.w / 2, 0, z - p.d / 2];
  K.walls(m, (p.outline || [[0, 0], [p.w, 0], [p.w, p.d], [0, p.d]]).map(at), {thickness: EXT_T, height: h, align: 'outside', closed: true});
  p.parts.forEach(q => { const r = K.walls(m, q.map(at), {thickness: INT_T, height: h, align: 'center', closed: false}); if (!r.ok) throw new Error(r.reason); });
  m.f.forEach(f => { if (f.o.every(i => Math.abs(m.v[i][1]) < 1e-6) && K.faceNormal(m, f)[1] > 0.5) f.c = '#d9c7a7'; });
  return m;
}
// abre uma porta/janela na face vertical (normal n) que contém p, como a ferramenta Colocar
function oldOpening(m, p, n, w = 0.8, h = 2, sill = 0) {
  const id = K.place(m, doorDef(m, w, h, sill), K.M4.multiply(K.M4.translation(...p), K.M4.rotationY(Math.atan2(n[0], n[2])))); const r = K.openingForInst(m, id); if (!r.ok) K.removeInst(m, id); return Object.assign({inst: id}, r);
}
const v032 = () => JSON.parse(JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/v032-localstorage.json'), 'utf8'))['skretch.model.v3']);
module.exports = {OLD, oldPlan, oldOpening, v032};
