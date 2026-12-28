/* testes do protótipo (node proto/test.js): fórmulas, gerador, restrições, cozinha, separar, compatibilidade v1 */
const assert = require('assert');
const F = require('../../src/library/furn2.js'), K = require('../../src/library/runs.js'), M = require('../../src/library/furn-materials.js'), MIG = require('../../src/library/furn2-migrate.js');
const R = require('../../src/library/furn2-defs/roupeiro.js'), S = require('../../src/library/furn2-defs/sofa.js'), T = require('../../src/library/furn2-defs/mesa.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const near = (a, b, e) => assert(Math.abs(a - b) < (e || 1e-6), a + ' ≠ ' + b);

t('fórmulas: aritmética, precedência, ternário, funções, listas', () => {
  const s = x => ({W: 2, n: 3, a: [0.3, 0.28, 0.18], t: 'cabide'})[x];
  near(F.evalIn('(W - 2*0.018)/n', s), (2 - 0.036) / 3);
  near(F.evalIn('2^3^2', s), 512);
  assert.strictEqual(F.evalIn("t == 'cabide' ? 1 : 2", s), 1);
  near(F.evalIn('acc(a, 2)', s), 0.58);
  near(F.evalIn('max(1, floor(W / 0.3))', s), 6);
  near(F.evalIn('-a[1] + clamp(5, 0, 1)', s), 0.72);
  assert.throws(() => F.evalIn('W +', s)); assert.throws(() => F.evalIn('foo(1)', s)); assert.throws(() => F.evalIn('zz', s));
});
t('roupeiro: medidas exatas, portas repartidas, restrição corrige nº de portas', () => {
  const r = F.build(R, {W: 2.4, nP: 3, H: 2.36, D: 0.6, puxador: 'gola'});
  near(r.dims.w, 2.4); near(r.dims.h, 2.36);
  const portas = r.parts.filter(p => p.id === 'porta'); assert.strictEqual(portas.length, 3);
  portas.forEach(p => near(p.box[1][0] - p.box[0][0], 0.8 - 0.006, 1e-9));
  const r2 = F.build(R, {W: 3.6, nP: 2}); assert.strictEqual(r2.params.nP, 4); assert(r2.warnings.length);
  const r3 = F.build(R, {abertura: 'correr'}); assert(!r3.parts.some(p => p.id === 'porta')); assert(r3.parts.some(p => p.id === 'correr'));
});
t('roupeiro: interior por coluna e esconder portas por id', () => {
  const r = F.build(R, {nP: 3, col: ['cabide', 'gavetas', 'prateleiras'], nG: 4}, {parts: {porta: {hide: 1}}});
  assert.strictEqual(r.parts.filter(p => p.key.startsWith('coluna#1/gav#') && p.id === 'frente').length, 4);
  assert(!r.parts.some(p => p.id === 'porta'));
  assert.strictEqual(r.parts.filter(p => p.key.startsWith('coluna#2/prat#')).length, 5);
});
t('sofá: largura = lugares × largura + braços; chaise acrescenta pés', () => {
  const r = F.build(S, {nL: 3, lw: 0.7, braco: 'largo', chaise: 'sem'}); near(r.dims.w, 3 * 0.7 + 0.44);
  const a = F.build(S, {chaise: 'sem'}).parts.filter(p => p.role === 'pe').length, b = F.build(S, {chaise: 'direita'}).parts.filter(p => p.role === 'pe').length;
  assert.strictEqual(a, 4); assert.strictEqual(b, 5);
  near(F.build(S, {hs: 0.45}).parts.find(p => p.id === 'assento').box[1][1], 0.45);
});
t('mesa: redonda força D = W; cavalete troca para pé central', () => {
  const r = F.build(T, {forma: 'redonda', W: 1.2, D: 0.8, pes: 'cavalete'});
  near(r.dims.d, r.dims.w, 0.01); assert.strictEqual(r.params.pes, 'central'); near(r.dims.h, 0.75);
});
t('cozinha: bancada contínua partida pela coluna; remate automático ≤ 15 cm', () => {
  const k = K.run({L: 3.1, modules: [{type: 'coluna-frigo', w: 0.6}, {type: 'base-gavetas', w: 0.4}, {type: 'lava', w: 0.8}, {type: 'maquina-loica', w: 0.6}, {type: 'placa-forno', w: 0.6}]});
  assert(k.list.some(m => m.type === 'filler' && Math.abs(m.w - 0.1) < 1e-9));
  const r = F.build(k.tpl, {}); const tops = r.parts.filter(p => p.role === 'tampo');
  assert.strictEqual(tops.length, 1); near(tops[0].box[0][0], -1.55 + 0.6); near(tops[0].box[1][1], 0.90);
  assert(r.parts.some(p => p.id === 'chamine'));
  const big = K.run({L: 3, modules: [{type: 'lava', w: 0.8}]}); assert(big.warnings[0].includes('Faltam'));
});
t('materiais: todas as ranhuras dos modelos existem na biblioteca', () => {
  for (const tpl of [R, S, T, K.run({L: 1, modules: [{type: 'lava', w: 1}]}).tpl]) for (const k in tpl.slots) assert(M.LIB[tpl.slots[k].mat], tpl.id + ':' + k);
});
t('faces com material e mapa de peças contínuo', () => {
  const r = F.build(S, {}); let last = 0;
  r.parts.forEach(p => { assert.strictEqual(p.f0, last); last = p.f1; });
  assert.strictEqual(last, r.geo.f.length); assert(r.geo.f.every(f => f.c && f.mat));
});
t('separar em desenho: um grupo por peça, mesma geometria', () => {
  const r = F.build(T, {}); const g = F.toGroups(r);
  assert.strictEqual(g.length, r.parts.length); assert.strictEqual(g.reduce((s, x) => s + x.geo.f.length, 0), r.geo.f.length);
});
t('migração v1 → v2: parâmetros e cores passam para o modelo novo', () => {
  const m = MIG.fromV1({gen: 'roupeiro', params: {width: 1.8, depth: 0.6, height: 2.2, doors: 4, kind: 'Correr', color: '#ffffff', color2: '#222222'}});
  assert.strictEqual(m.tpl, 'roupeiro'); assert.strictEqual(m.params.nP, 4); assert.strictEqual(m.params.abertura, 'correr'); near(m.params.W, 1.8);
  assert.strictEqual(m.slots.frentes.tint, '#ffffff');
  const s = MIG.fromV1({gen: 'sofa-chaise', params: {width: 2.6, side: 'Esquerda', legs: 'Metal', color: '#8e939a'}});
  assert.strictEqual(s.params.chaise, 'esquerda'); assert.strictEqual(s.params.pes, 'metal');
  assert.strictEqual(MIG.fromV1({gen: 'quadro', params: {}}), null);  // sem modelo v2: fica v1, intocado
});
console.log(n + ' testes ok');
