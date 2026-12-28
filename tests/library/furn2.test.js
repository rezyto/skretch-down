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

/* ===== v0.4.3 F1/F2: modelos P0 (sofá, roupeiro, mesa, cómoda, cama, estante), catálogo e materiais ===== */
const CAT = require('../../src/library/furn2-catalog.js');
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
function randParams(tpl) {
  const p = {};
  for (const d of tpl.params) {
    if (d.type === 'len' || d.type === 'num') p[d.key] = d.min + (d.max - d.min) * rnd();
    else if (d.type === 'int') p[d.key] = d.min + Math.floor((d.max - d.min + 1) * rnd());
    else if (d.type === 'bool') p[d.key] = rnd() < 0.5;
    else if (d.type === 'choice') { const c = d.choices[Math.floor(rnd() * d.choices.length)]; p[d.key] = c.v != null ? c.v : c; }
    else if (d.type === 'list') p[d.key] = [0, 1, 2, 3].map(() => { const c = d.of[Math.floor(rnd() * d.of.length)]; return c.v != null ? c.v : c; });
  }
  return p;
}
function overlaps(r, tol) {
  const P = r.parts.filter(p => p.role !== 'decor'), bad = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    if (P[i].role === 'puxador' && P[j].role === 'puxador') continue;   // barra e apoios do mesmo puxador tocam-se
    const a = P[i].box, b = P[j].box; let pen = 1e9;
    for (let k = 0; k < 3; k++) pen = Math.min(pen, Math.min(a[1][k], b[1][k]) - Math.max(a[0][k], b[0][k]));
    if (pen > tol) bad.push(P[i].key + ' × ' + P[j].key + ' ' + pen.toFixed(4));
  }
  return bad;
}
// medida pedida pelo modelo (dims: chave do parâmetro ou fórmula «get») vs. caixa obtida
function nominal(tpl, r, k) { const d = tpl.dims[k], sc = F.scopeOf(tpl, r.params); return typeof d === 'string' ? r.params[d] : F.evalIn(d.get, sc); }
t('modelos P0: todos existem, têm revisão, cotas, variantes e ranhuras válidas', () => {
  assert.deepStrictEqual(CAT.IDS, ['sofa-modular', 'roupeiro', 'mesa', 'comoda', 'cama', 'estante']);
  for (const id of CAT.IDS) {
    const tp = CAT.tpl(id); assert(tp && tp.v === 2 && tp.rev >= 1 && tp.dims && tp.dims.w && tp.dims.h && tp.dims.d, id);
    assert((tp.variants || []).length >= 4, id + ': variantes');
    for (const k in tp.slots) assert(M.LIB[tp.slots[k].mat], id + ':' + k);
    for (const v of tp.variants) for (const k in (v.slots || {})) assert(M.LIB[v.slots[k].mat], id + ' variante ' + v.name);
    for (const p of tp.params) { if (p.type === 'len') assert(p.min < p.max && p.default >= p.min && p.default <= p.max && p.step > 0, id + ':' + p.key); if (p.part) assert(Array.isArray(p.part)); }
  }
});
t('modelos P0: 250 combinações aleatórias cada — sem NaN, mapa contínuo, materiais, medidas = pedidas, peças sem se atravessarem', () => {
  for (const id of CAT.IDS) {
    const tp = CAT.tpl(id);
    const sets = [{}].concat(tp.variants.map(v => v.params)); for (let i = 0; i < 250; i++) sets.push(randParams(tp));
    for (const ps of sets) {
      const r = CAT.build(tp, ps, {teto: 2.6});
      assert(r.geo.v.every(p => p.every(Number.isFinite)), id + ': NaN ' + JSON.stringify(ps));
      let last = 0; r.parts.forEach(p => { assert.strictEqual(p.f0, last); last = p.f1; }); assert.strictEqual(last, r.geo.f.length);
      assert(r.geo.f.every(f => f.mat && f.o.length >= 3 && new Set(f.o).size === f.o.length), id + ': faces');
      for (const p of tp.params) if (p.type === 'len' || p.type === 'int') assert(r.params[p.key] >= p.min - 1e-9 && r.params[p.key] <= p.max + 1e-9, id + ':' + p.key + ' fora dos limites');
      assert(Math.abs(r.dims.w - nominal(tp, r, 'w')) < 5e-4 && Math.abs(r.dims.h - nominal(tp, r, 'h')) < 5e-4, id + ': medidas ' + JSON.stringify([r.dims.w, r.dims.h, nominal(tp, r, 'w'), nominal(tp, r, 'h'), r.params]));
      const dn = nominal(tp, r, 'd'); assert(r.dims.d >= dn - 5e-4 && r.dims.d <= dn + 0.075, id + ': fundo ' + r.dims.d + ' vs ' + dn + JSON.stringify(r.params));   // só puxadores/calhas saem à frente
      const box = r.dims.box; r.parts.forEach(p => { for (let a = 0; a < 3; a++) assert(p.box[0][a] >= box[0][a] - 1e-3 && p.box[1][a] <= box[1][a] + 1e-3); });
      const ov = overlaps(r, 0.0025); assert(!ov.length, id + ': peças a atravessar-se: ' + ov.slice(0, 3).join(' | ') + ' em ' + JSON.stringify(ps));
    }
  }
});
t('contagens: portas, gavetas, pés, prateleiras e colchões', () => {
  const Rr = CAT.tpl('roupeiro');
  for (const nP of [2, 3, 4]) { const r = CAT.build(Rr, {W: nP * 0.7, nP}); assert.strictEqual(r.parts.filter(p => p.id === 'porta').length, nP); }
  const Co = CAT.tpl('comoda'), c = CAT.build(Co, {cols: 3, rows: 4, W: 1.5, base: 'pes'});
  assert.strictEqual(c.parts.filter(p => p.id === 'frente').length, 12); assert.strictEqual(c.parts.filter(p => p.id === 'pe').length, 4);
  assert.strictEqual(CAT.build(Co, {cols: 2, rows: 3, puxador: 'gola'}).parts.filter(p => p.role === 'puxador').length, 6);
  const Ca = CAT.tpl('cama');
  const want = {'90x190': [0.90, 1.90], '135x190': [1.35, 1.90], '150x200': [1.50, 2.00], '160x200': [1.60, 2.00], '180x200': [1.80, 2.00]};
  for (const k in want) { const r = CAT.build(Ca, {colchao: k}); const m = r.parts.find(p => p.id === 'colch'); near(m.box[1][0] - m.box[0][0], want[k][0] - 0.008, 1e-6); near(m.box[1][2] - m.box[0][2], want[k][1], 1e-6); near(m.box[1][1], 0.55, 1e-9); }
  assert.strictEqual(CAT.build(Ca, {colchao: '90x190', base: 'pes'}).parts.filter(p => p.id === 'pe').length, 4);
  assert.strictEqual(CAT.build(Ca, {colchao: '180x200', base: 'pes'}).parts.filter(p => p.id === 'pe').length, 6);
  assert.strictEqual(CAT.build(Ca, {mc: true}).parts.filter(p => p.key.startsWith('mesa#')).length > 8, true);
  assert.strictEqual(CAT.build(Ca, {mc: false}).parts.filter(p => p.key.startsWith('mesa#')).length, 0);
  const Es = CAT.tpl('estante'), e = CAT.build(Es, {nC: 3, nR: 5, W: 1.2, livros: false});
  assert.strictEqual(e.parts.filter(p => p.id === 'prat').length, 12); assert.strictEqual(e.parts.filter(p => p.id === 'div').length, 2);
  const S2 = CAT.tpl('sofa-modular'); assert.strictEqual(CAT.build(S2, {nL: 4}).parts.filter(p => p.id === 'assento').length, 4);
});
t('«teto»: predefinições e variantes usam a altura das paredes, dentro dos limites', () => {
  const Rr = CAT.tpl('roupeiro');
  near(CAT.build(Rr, {H: 'teto'}, {teto: 2.55}).dims.h, 2.55); near(CAT.build(Rr, {H: 'teto'}, {teto: 3.2}).dims.h, 2.7);
});
t('catálogo: payload v2 com cor plana por material, mapa de peças e ranhuras; itens v1 mapeados', () => {
  const tp = CAT.tpl('mesa'), r = CAT.build(tp, {}, {slots: {tampo: {mat: 'nogueira', fin: 'brilho'}}}), pl = CAT.payload(tp, r, {ov: {'peC#0': {hide: true}}});
  assert.strictEqual(pl.v, 2); assert.strictEqual(pl.tpl, 'mesa@1'); assert.strictEqual(pl.geo.f.length, r.geo.f.length);
  const top = pl.parts.find(p => p[0] === 'tampo'); assert.strictEqual(top[4], 'tampo'); assert.strictEqual(top[5], 'x');
  assert.strictEqual(pl.geo.f[top[1]].mat, 'nogueira'); assert.strictEqual(pl.geo.f[top[1]].c, M.LIB.nogueira.color); assert.strictEqual(pl.slots.tampo.fin, 'brilho');
  assert(pl.ov && pl.ov['peC#0'].hide);
  for (const id of ['sofa-2', 'sofa-3', 'poltrona', 'sofa-chaise', 'roupeiro', 'mesa-jantar', 'mesa-centro', 'mesa-cozinha-redonda', 'cama-solteiro', 'cama-casal', 'cama-king', 'comoda', 'estante', 'mesa-cabeceira'])
    assert(CAT.libSupported(id) && CAT.forLib(id, {width: 1, depth: 0.5, height: 0.8}), id);
  assert.strictEqual(CAT.forLib('quadro', {}), null);
  const cb = CAT.forLib('cama-casal', {width: 1.46, depth: 2.06, height: 1.0, color: '#b8895a'}); assert.strictEqual(cb.tpl, 'cama'); assert.strictEqual(cb.slots.estrutura.mat, 'carvalho');
  const est = CAT.forLib('estante', {width: 1.2, depth: 0.3, height: 1.8, shelves: 5, back: 'Não', color: '#ffffff'}); assert.strictEqual(est.params.costas, false); assert.strictEqual(est.slots.corpo.mat, 'lacado');
});
t('motor: ranhuras próprias (p:…) e alterações de peça por grupo e individuais', () => {
  const S2 = CAT.tpl('sofa-modular');
  const r = F.build(S2, {braco: 'fino'}, {slots: {'p:braco': {mat: 'pele', tint: '#7b4a2e', own: true}}, parts: {'braco#0': {slot: 'p:braco'}, 'braco#1': {slot: 'p:braco'}, 'deco#0': {hide: true}}});
  assert(r.parts.filter(p => p.id === 'braco').every(p => p.slot === 'p:braco')); assert.strictEqual(r.geo.f[r.parts.find(p => p.id === 'braco').f0].mat, 'pele');
  assert(!r.parts.some(p => p.key === 'deco#0'));
  const sc = F.scopeOf(S2, {nL: 2, lw: 0.7, braco: 'largo'}); near(sc('W'), 1.84);
});
t('fórmulas seguras: sem protótipo, sem funções fora da lista, texto sem fim e fórmulas fundas falham depressa; repetições limitadas', () => {
  const bad = ["'abc", 'x.constructor.constructor', 'constructor(1)', 'toString()', '__proto__', 'a.__proto__.b', 'hasOwnProperty(1)', '('.repeat(200) + '1' + ')'.repeat(200), '1+'.repeat(3000) + '1'];
  const t0 = Date.now();
  for (const b of bad) assert.throws(() => F.evalIn(b, n => ({x: {}, a: {}})[n]), b.slice(0, 20));
  assert(Date.now() - t0 < 200);
  assert.strictEqual(({}).polluted, undefined);
  const tpl = {params: [{key: 'n', type: 'int', default: 2, min: 0}], slots: {a: {mat: 'lacado'}}, parts: [{id: 'b', name: 'B', role: 'x', slot: 'a', repeat: 'n', shape: 'box', geo: ['i*0.01', 'i*0.01+0.005', 0, 0.01, 0, 0.01]}]};
  const t1 = Date.now(); const r = F.build(tpl, {n: 1e9}); assert(r.parts.length <= 400); assert(Date.now() - t1 < 2000);
});
console.log(n + ' testes ok');
