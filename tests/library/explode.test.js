/* «Separar em desenho» (0.4.3, mobília v2 §8): um grupo por peça, faces e materiais conservados, Puxar numa peça.
   Corre: node tests/library/explode.test.js */
const assert = require('assert');
const K = require('../../src/kernel/components.js');
const F = require('../../src/library/furn2.js'), Lib = require('../../src/library/library.js');
const SOFA = require('../../src/library/furn2-defs/sofa.js'), MESA = require('../../src/library/furn2-defs/mesa.js'), ROUP = require('../../src/library/furn2-defs/roupeiro.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const near = (a, b, e) => assert(Math.abs(a - b) < (e || 1e-6), a + ' ≠ ' + b);

// definição v2 como o editor a guarda: geo + mapa de peças [chave, f0, f1, papel]
function placeV2(m, tpl, params, T) {
  const r = F.build(tpl, params || {});
  const id = K.defFromGeo(m, {name: tpl.name, cat: tpl.cat, geo: r.geo, v: 2, tpl: tpl.id + '@1', params: r.params, parts: r.parts.map(p => [p.key, p.f0, p.f1, p.role])});
  return {r, def: id, inst: K.place(m, id, T || K.M4.identity())};
}
const world = (m, ids) => ids.map(id => K.instGeo(m, id));
const matCount = gs => { const c = {}; gs.forEach(g => g.f.forEach(f => { const k = (f.mat || '-') + '|' + f.c; c[k] = (c[k] || 0) + 1; })); return c; };
const areaOf = g => g.f.reduce((s, f) => s + K.v3.len(K.newell(g, f.o)) / 2, 0);

t('mesa v2: um grupo por peça, n.º de faces e materiais por face conservados', () => {
  const m = K.create(), T = K.M4.multiply(K.M4.translation(2, 0, 1), K.M4.rotationY(Math.PI / 2));
  const {r, inst} = placeV2(m, MESA, {}, T);
  const before = K.instGeo(m, inst), json0 = JSON.stringify(m);
  const ids = K.explodeToGroups(m, inst);
  assert.strictEqual(ids.length, r.parts.length);
  assert(!K.getInst(m, inst), 'a instância original sai');
  const after = world(m, ids);
  assert.strictEqual(after.reduce((s, g) => s + g.f.length, 0), before.f.length);
  assert.deepStrictEqual(matCount(after), matCount([before]));
  near(after.reduce((s, g) => s + areaOf(g), 0), areaOf(before), 1e-6);
  // a caixa do conjunto fica no mesmo sítio (matriz da instância aplicada a cada peça)
  const bb = gs => K.geoBox(gs.flatMap(g => g.v));
  const a = bb([before]), b = bb(after); for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) near(a[i][k], b[i][k], 1e-7);
  // nomes das peças e papel; sem parâmetros
  ids.forEach(id => { const d = m.defs[K.getInst(m, id).def]; assert(d.name && d.piece && d.piece.of === 'Mesa'); assert(!d.params && !d.tpl && !d.gen); });
  assert(ids.every(id => K.getInst(m, id).sep === K.getInst(m, ids[0]).sep), 'todas as peças com a mesma etiqueta');
  assert(JSON.stringify(m) !== json0);
});
t('roupeiro e sofá v2: contagens de peças e faces', () => {
  for (const [tpl, p] of [[ROUP, {W: 2.4, nP: 3}], [SOFA, {nL: 3}]]) {
    const m = K.create(), {r, inst} = placeV2(m, tpl, p);
    const nf = r.geo.f.length, ids = K.explodeToGroups(m, inst);
    assert.strictEqual(ids.length, r.parts.length, tpl.id);
    assert.strictEqual(ids.reduce((s, id) => s + m.defs[K.getInst(m, id).def].geo.f.length, 0), nf, tpl.id);
    const names = ids.map(id => m.defs[K.getInst(m, id).def].name);
    assert(names.some(x => /^Porta|^Almofada|^Braço|^Lateral|^Assento/i.test(x)), names.slice(0, 6).join(','));
  }
});
t('mobília v1 (sem mapa de peças): peças = conjuntos de faces ligadas', () => {
  const it = Lib.get('mesa-jantar'), b = it.build({});
  const m = K.create(), d = K.defFromGeo(m, {name: it.name, cat: it.cat, geo: b.geo, gen: it.id, params: {}}), inst = K.place(m, d, K.M4.translation(1, 0, 0));
  const nf = m.defs[d].geo.f.length, ids = K.explodeToGroups(m, inst);
  assert(ids.length >= 5, 'tampo + 4 pés pelo menos: ' + ids.length);
  assert.strictEqual(ids.reduce((s, id) => s + m.defs[K.getInst(m, id).def].geo.f.length, 0), nf);
});
t('cor da instância (it.c) passa para as faces', () => {
  const m = K.create(), {inst} = placeV2(m, MESA, {});
  K.getInst(m, inst).c = '#123456';
  const ids = K.explodeToGroups(m, inst);
  assert(ids.every(id => m.defs[K.getInst(m, id).def].geo.f.every(f => f.c === '#123456')));
});
t('Puxar uma face de uma peça: estica, mantém o material e só muda essa peça', () => {
  const m = K.create(), {inst} = placeV2(m, MESA, {}, K.M4.rotationY(Math.PI / 2));
  const ids = K.explodeToGroups(m, inst);
  const top = ids.map(id => K.getInst(m, id)).find(i => /Tampo/.test(m.defs[i.def].name));
  assert(top, 'há um tampo');
  const d = m.defs[top.def], h0 = d.box[1][1] - d.box[0][1];
  const fi = d.geo.f.findIndex(f => K.newell(d.geo, f.o)[1] > 0.5 * K.v3.len(K.newell(d.geo, f.o)) && Math.abs(d.geo.v[f.o[0]][1] - d.box[1][1]) < 1e-6);
  assert(fi >= 0, 'face de cima');
  const mat = d.geo.f[fi].mat, nf0 = d.geo.f.length;
  // procurar a face pelo ponto (como o toque no 3D)
  const P = d.geo.f[fi].o.map(i => d.geo.v[i]), c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length, a[2] + p[2] / P.length], [0, 0, 0]);
  assert.strictEqual(K.defFaceAt(d, c, [0, 1, 0]), fi);
  const other = JSON.stringify(ids.filter(id => id !== top.id).map(id => m.defs[K.getInst(m, id).def]));
  const res = K.pushPullInst(m, top.id, fi, 0.05);
  assert(res.ok);
  const d2 = m.defs[top.def]; near(d2.box[1][1] - d2.box[0][1], h0 + 0.05, 1e-9);
  assert.strictEqual(d2.geo.f.length, nf0, 'estica (sólido soldado), não cria faces');
  assert(d2.geo.f.every(f => f.mat === mat || !mat));
  assert.strictEqual(JSON.stringify(ids.filter(id => id !== top.id).map(id => m.defs[K.getInst(m, id).def])), other);
});
t('Puxar numa definição partilhada copia-a (a outra instância fica igual)', () => {
  const m = K.create(), {inst} = placeV2(m, MESA, {});
  const ids = K.explodeToGroups(m, inst), a = K.getInst(m, ids[0]);
  const b = K.place(m, a.def, K.M4.translation(3, 0, 0)), d0 = JSON.stringify(m.defs[a.def].geo);
  const fi = m.defs[a.def].geo.f.findIndex(f => K.newell(m.defs[a.def].geo, f.o)[1] > 0);
  assert(K.pushPullInst(m, a.id, fi, 0.1).ok);
  assert.notStrictEqual(a.def, K.getInst(m, b).def);
  assert.strictEqual(JSON.stringify(m.defs[K.getInst(m, b).def].geo), d0);
});
t('nomes das chaves de peças', () => {
  assert.strictEqual(K.partLabel('coluna#1/porta#2'), 'Porta 3');
  assert.strictEqual(K.partLabel('tampo'), 'Tampo');
});
console.log(n + ' testes ok');
