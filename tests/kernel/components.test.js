const {K, t, nonManifold, badOrient, planar, near, done, box} = require('./lib.js');
const M = K.M4;
// modelo v3
let m = K.create();
t('create: v3 com defs, inst e meta', m.meta.version === 3 && m.meta.units === 'm' && Array.isArray(m.inst) && typeof m.defs === 'object');
let old = {v: [[0, 0, 0], [1, 0, 0], [1, 0, -1]], f: [{o: [0, 1, 2], mat: 'madeira'}]};
K.migrate(old);
t('migrate: modelo antigo passa a v3', old.meta.version === 3 && Array.isArray(old.inst) && old.defs && old.e.length === 3);
t('migrate: mantém o material da face', old.f[0].mat === 'madeira');
// matrizes
const p = M.applyToPoint(M.rotationY(Math.PI / 2), [0, 0, 1]);
t('rotationY(90°) leva +Z a +X (como THREE)', near(p[0], 1) && near(p[2], 0));
const T0 = M.multiply(M.translation(3, 1, -2), M.rotationY(0.7));
const I = M.multiply(M.invert(T0), T0);
t('invert * T = identidade', I.every((x, i) => near(x, M.identity()[i], 1e-12)));
// definição de caixa 2 x 1 x 0,5 (origem no centro da base)
function boxGeo(w, h, d) {
  const x = w / 2, z = d / 2;
  const v = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z], [-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]];
  const f = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map(o => ({o, h: [], c: '#aa8866'}));
  return {v, f};
}
const did = K.defFromGeo(m, {name: 'Mesa', cat: 'mesas', geo: boxGeo(2, 0.5, 1), params: {w: 2}});
t('defFromGeo: caixa e arestas', near(m.defs[did].box[1][0], 1) && near(m.defs[did].box[1][1], 0.5) && m.defs[did].geo.e.length === 12);
const id = K.place(m, did, M.translation(5, 0, -3));
let b = K.instBox(m, id);
t('place + instBox', near(b[0][0], 4) && near(b[1][0], 6) && near(b[0][2], -3.5) && near(b[1][2], -2.5));
t('instâncias não entram na geometria solta', m.f.length === 0 && m.v.length === 0);
const json = JSON.parse(JSON.stringify(m));
K.migrate(json);
t('JSON ida e volta', JSON.stringify(json.defs) === JSON.stringify(m.defs) && JSON.stringify(json.inst) === JSON.stringify(m.inst) && JSON.stringify(K.instBox(json, id)) === JSON.stringify(b));
K.moveInst(m, id, M.translation(1, 0, 1));
b = K.instBox(m, id);
t('moveInst', near(b[0][0], 0) && near(b[1][0], 2) && near(b[0][2], 0.5));
K.rotateInst(m, id, 1);
b = K.instBox(m, id);
t('rodar 90°: 2 x 1 passa a 1 x 2, mesmo centro', near(b[1][0] - b[0][0], 1) && near(b[1][2] - b[0][2], 2) && near((b[0][0] + b[1][0]) / 2, 1) && near((b[0][2] + b[1][2]) / 2, 1));
K.rotateInst(m, id, 3);
t('4 x 90° volta à matriz inicial (sem erro numérico)', m.inst[0].T.every((x, i) => x === M.translation(1, 0, 1)[i]), JSON.stringify(m.inst[0].T));
// explodir
K.moveInst(m, id, M.translation(5, 0, 0));
K.explode(m, id);
t('explode: 6 faces soltas e instância apagada', m.f.length === 6 && m.inst.length === 0, m.f.length);
t('explode: fechado e orientado', nonManifold(m, true) === 0 && badOrient(m, true) === 0 && planar(m));
const eb = box(m.v);
t('explode: posição no mundo', near(eb[0][0], 4) && near(eb[1][0], 6) && near(eb[1][1], 0.5));
t('explode: cor mantida', m.f.every(f => f.c === '#aa8866'));
// explodir uma instância rodada mantém as normais para fora
m = K.create();
const d2 = K.defFromGeo(m, {name: 'Caixa', geo: boxGeo(2, 1, 1)});
const i2 = K.place(m, d2, M.multiply(M.translation(0, 0, 0), M.rotationY(Math.PI / 2)));
K.explode(m, i2);
const c = [0, 0.5, 0];
t('explode rodado: normais para fora', m.f.every(f => K.v3.dot(K.faceNormal(m, f), K.v3.sub(m.v[f.o[0]], c)) > 0) && near(box(m.v)[1][2], 1));
// grupo a partir de faces soltas
m = K.create();
K.addLines(m, [[2, 0, -2], [4, 0, -2], [4, 0, -3], [2, 0, -3]], true, {hint: [0, 1, 0]});
K.pushPull(m, 0, 1);
const before = m.v.map(v => v.join(',')).sort().join(' ');
const gid = K.groupFromFaces(m, m.f.map((f, i) => i), 'Bloco');
t('groupFromFaces: geometria solta fica vazia', m.f.length === 0 && m.e.length === 0 && m.v.length === 0);
const g = K.getInst(m, gid), gd = m.defs[g.def];
t('groupFromFaces: origem no centro da base', near(g.T[12], 3) && near(g.T[13], 0) && near(g.T[14], -2.5) && near(gd.box[0][1], 0));
t('groupFromFaces: mesma geometria no mundo', K.instGeo(m, gid).v.map(v => v.map(x => Math.round(x * 1e6) / 1e6).join(',')).sort().join(' ') === before);
K.explode(m, gid);
t('grupo explodido volta a ser sólido', m.f.length === 6 && nonManifold(m, true) === 0 && badOrient(m, true) === 0);
// grupo parcial: só o topo
const top = m.f.findIndex(f => f.o.every(i => near(m.v[i][1], 1)));
K.groupFromFaces(m, [top], 'Tampa');
t('grupo parcial: 5 faces ficam e as arestas partilhadas também', m.f.length === 5 && m.e.length === 12, m.f.length + ' ' + m.e.length);
t('remover instância', K.removeInst(m, m.inst[0].id) && m.inst.length === 0);
K.purgeDefs(m);
t('purgeDefs apaga definições sem uso', Object.keys(m.defs).length === 0);
done();
