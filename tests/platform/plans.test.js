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

for (const k of Object.keys(P.PLANS)) {
  const t0 = Date.now(), p = P.plan(k);
  t(k + ' criado (' + (Date.now() - t0) + ' ms)', p.ok, p.reason);
  if (!p.ok) continue;
  t(k + ' sem buracos', nonManifold(p.model) === 0 && badOrient(p.model) === 0 && planar(p.model), nonManifold(p.model) + '/' + badOrient(p.model));
  t(k + ' JSON ida e volta', JSON.stringify(K.migrate(JSON.parse(JSON.stringify(p.model)))).length > 100);
}
done();
