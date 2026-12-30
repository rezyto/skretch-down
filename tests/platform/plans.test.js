// Modelos de projeto novo (src/platform/plans.js): paredes fechadas, sem arestas soltas, medidas interiores certas.
// Corre: node tests/platform/plans.test.js
const {K, t, nonManifold, badOrient, planar, done} = require('../kernel/lib.js');
const P = require('../../src/platform/plans.js');

const r = P.room(4, 3.2, 2.6, 0.15);
t('divisão 4 × 3,2 criada', r.ok, r.reason);
const m = r.model;
const ys = m.v.map(p => p[1]), xs = m.v.map(p => p[0]), zs = m.v.map(p => p[2]);
t('altura 2,6', Math.abs(Math.max(...ys) - 2.6) < 1e-9 && Math.min(...ys) === 0);
t('exterior = interior + 2 paredes', Math.abs(Math.max(...xs) - Math.min(...xs) - 4.3) < 1e-9 && Math.abs(Math.max(...zs) - Math.min(...zs) - 3.5) < 1e-9);
t('interior 4,00 (x) livre', m.v.some(p => Math.abs(p[0] - 2) < 1e-9) && m.v.some(p => Math.abs(p[0] + 2) < 1e-9));
t('divisão sem buracos', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m));
t('chão pintado', m.f.some(f => f.c === '#d9c7a7'));
t('medidas inválidas recusadas', !P.room(0, 3, 2.6).ok && !P.room(4, 3, 0).ok && !P.room(4, 3, 2.6, 0).ok && !P.room('x', 3, 2.6).ok);

for (const k of Object.keys(P.PLANS).filter(k => !P.PLANS[k].up)) {
  const t0 = Date.now(), p = P.plan(k);
  t(k + ' criado (' + (Date.now() - t0) + ' ms)', p.ok, p.reason);
  if (!p.ok) continue;
  t(k + ' sem buracos', nonManifold(p.model) === 0 && badOrient(p.model) === 0 && planar(p.model), nonManifold(p.model) + '/' + badOrient(p.model));
  // divisões, portas e janelas
  const m = p.model, S = K.sw, R = S.rooms(m), EXP = {estudio: ['Sala, quarto e cozinha', 'WC'], t1: ['Quarto', 'Sala e cozinha', 'WC'], t2: ['Quarto 1', 'Quarto 2', 'Sala e cozinha', 'WC'],
    moradia: ['Cozinha', 'Quarto 1', 'Quarto 2', 'Quarto 3', 'Sala', 'WC 1', 'WC 2']}[k];
  t(k + ': ' + EXP.length + ' divisões com nome, fechadas por paredes', JSON.stringify(R.map(r => r.name).sort()) === JSON.stringify(EXP) && R.every(r => !r.virtual), R.map(r => r.name).join());
  const W = S.list(m).map(id => S.info(m, id)), O = W.flatMap(w => w.openings.map(o => ({w, o, d: m.defs[K.getInst(m, o.inst).def]})));
  const cnt = g => O.filter(x => x.d.gen === g).length, X = {estudio: [1, 4], t1: [2, 5], t2: [3, 6], moradia: [6, 8]}[k];
  t(k + ': portas interiores, entrada e janelas', cnt('porta-simples') === X[0] && cnt('porta-entrada') === 1 && O.length === X[0] + 1 + X[1] && m.inst.length === O.length, O.length);
  t(k + ': portas de 0,80 (0,70 no WC) com 2,00 m', O.filter(x => x.d.gen === 'porta-simples').every(x => x.o.h === 2 && x.o.w === (R.some(r => /WC/.test(r.name) && r.segs.includes(x.w.id)) && !R.some(r => /Quarto/.test(r.name) && r.segs.includes(x.w.id)) ? 0.7 : 0.8)));
  t(k + ': nenhum vão a menos de 5 cm de um canto', O.every(x => x.o.d - x.w.lo >= 0.05 - 1e-9 && x.w.hi - x.o.d - x.o.w >= 0.05 - 1e-9), O.map(x => (x.o.d - x.w.lo).toFixed(3) + '/' + (x.w.hi - x.o.d - x.o.w).toFixed(3)).join());
  const from = new Set([R.find(r => /Sala/.test(r.name)).id]); for (let i = 0; i < 9; i++) O.filter(x => x.d.gen === 'porta-simples').forEach(x => { const l = R.filter(r => r.segs.includes(x.w.id) && [1, -1].some(q => { const c = x.o.d + x.o.w / 2; return K.inRegion([x.w.a[0] + x.w.dir[0] * c + x.w.nL[0] * 0.3 * q, x.w.a[1] + x.w.dir[2] * c + x.w.nL[2] * 0.3 * q], r.poly, r.holes); })); if (l.some(r => from.has(r.id))) l.forEach(r => from.add(r.id)); });
  t(k + ': chega-se a todas as divisões a partir da sala', from.size === R.length, from.size);
  t(k + ': todos os quartos, salas e cozinhas têm janela', R.every(r => O.some(x => x.d.cat === 'janelas' && r.segs.includes(x.w.id))));
  const low = P.plan(k, 2.0); t(k + ' com paredes de 2 m: passagens em vez de portas, as mesmas divisões', low.ok && !low.model.inst.length && JSON.stringify(S.rooms(low.model).map(r => r.name).sort()) === JSON.stringify(EXP));
  { const c = JSON.parse(JSON.stringify(m)), x = O.find(q => q.d.gen === 'porta-simples'), a = K.instBox(c, x.o.inst), r = S.move(c, x.w.id, 0.3), b = K.instBox(c, x.o.inst); t(k + ': a porta anda com a parede', r.ok && Math.abs(K.v3.dist(a[0], b[0]) - 0.3) < 1e-6, r.reason); }
  t(k + ' JSON ida e volta', JSON.stringify(K.migrate(JSON.parse(JSON.stringify(p.model)))).length > 100);
}
// casas de dois pisos (v0.6)
for (const [k, N, X] of [['duplex', 10, [8, 14]], ['garagem', 11, [9, 15]]]) {
  const p = P.plan(k); t(k + ' criado', p.ok, p.reason); if (!p.ok) continue; const m = p.model, V = K.levels, R = K.sw.rooms(m), g = x => m.inst.filter(i => m.defs[i.def].gen === x);
  t(k + ': ' + N + ' divisões, todas com nome', R.length === N && R.every(r => r.name), R.map(r => r.name).join()); t(k + ': dois pisos, laje, escada, telhado e varanda', m.levels.length === 2 && g('casa-laje').length === 1 && g('casa-escada').length === 1 && g('casa-telhado').length === (k === 'garagem' ? 2 : 1) && g('casa-varanda').length === 1);
  const st = g('casa-escada')[0], c = V.check(m, st.id); t(k + ': a escada cumpre as regras e não tem paredes por cima', c.ok && !c.notes.length, JSON.stringify(c.rules.filter(r => !r.ok)) + c.notes);
  const O = m.inst.filter(i => i.opening), cat = q => O.filter(i => m.defs[i.def].gen === q).length; t(k + ': portas e janelas', cat('porta-simples') === X[0] && O.length === X[0] + 1 + X[1], cat('porta-simples') + '/' + O.length); t(k + ': todos os quartos, salas e cozinhas têm janela', R.filter(r => /Quarto|Sala|Cozinha/.test(r.name)).every(r => r.segs.some(s => K.sw.info(m, s).openings.some(o => m.defs[K.getInst(m, o.inst).def].cat === 'janelas'))));
  t(k + ': planas e sem desalinhos', planar(m) && K.sw.list(m).every(i => !K.sw.altered(m, i))); const j = JSON.stringify(m); V.sync(m); t(k + ': já está tudo de acordo', JSON.stringify(m) === j); t(k + ': também com paredes de 3 m', P.plan(k, 3).ok);
}
done();
