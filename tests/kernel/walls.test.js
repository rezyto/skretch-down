const {K, t, isFloor, nonManifold, badOrient, planar, box, fbox, near, faceContains, done, square} = require('./lib.js');
const W = {thickness: 0.15, height: 2.7, closed: true};
// 1 casa 12 x 12 fechada, centrada
let m = K.create();
let r = K.walls(m, square(12), W);
t('12x12: ok', r.ok, r.reason);
const floors = m.f.filter(f => isFloor(m, f));
t('12x12: um chão interior separado', floors.length === 1 && r.floor === m.f.indexOf(floors[0]));
const fb = fbox(m, floors[0]);
t('12x12: chão interior 11,85 x 11,85', near(fb[1][0] - fb[0][0], 11.85) && near(fb[1][2] - fb[0][2], 11.85), JSON.stringify(fb));
const all = box(m.v);
t('12x12: exterior 12,15 x 12,15', near(all[1][0] - all[0][0], 12.15) && near(all[1][2] - all[0][2], 12.15));
t('12x12: altura 2,7', near(all[1][1], 2.7) && near(all[0][1], 0));
t('12x12: 11 faces (topo, base, 4 fora, 4 dentro, chão)', m.f.length === 11, m.f.length);
// espessura: cada face vertical exterior tem uma interior paralela a 0,15
const vert = m.f.filter(f => Math.abs(K.faceNormal(m, f)[1]) < 1e-9);
const thick = vert.every(f => { const p = K.planeOf(m, f); return vert.some(g => { const q = K.planeOf(m, g); return K.v3.dot(p.n, q.n) < -1 + 1e-9 && (near(Math.abs(p.d + q.d), 0.15)); }); });
t('12x12: espessura exata 0,15 em todas as paredes', thick && vert.length === 8);
t('12x12: fechada sem contar o chão', nonManifold(m) === 0, nonManifold(m));
t('12x12: orientação coerente', badOrient(m) === 0);
t('12x12: faces planas', planar(m));
const cen = [6, 1.35, -6];
const outerFaces = vert.filter(f => { const P = f.o.map(i => m.v[i]); return P.some(p => near(Math.abs(p[0] - 6), 6.075) || near(Math.abs(p[2] + 6), 6.075)) && P.every(p => near(Math.abs(p[0] - 6), 6.075) || near(Math.abs(p[2] + 6), 6.075)); });
t('12x12: faces exteriores viradas para fora', outerFaces.length === 4 && outerFaces.every(f => K.v3.dot(K.faceNormal(m, f), K.v3.sub(m.v[f.o[0]], cen)) > 0));
t('12x12: chão virado para cima, topo para cima, base para baixo', K.faceNormal(m, floors[0])[1] > 0.99 && m.f.some(f => f.o.every(i => near(m.v[i][1], 2.7)) && K.faceNormal(m, f)[1] > 0.99) && m.f.some(f => f.o.every(i => near(m.v[i][1], 0)) && K.faceNormal(m, f)[1] < -0.99));
t('12x12: devolve as faces das paredes', r.faces.length === 10, r.faces.length);
// 2 pontos repetidos e colineares
m = K.create();
r = K.walls(m, [[0, 0, 0], [6, 0, 0], [12, 0, 0], [12, 0, 0], [12, 0, -12], [0, 0, -12], [0, 0, 0]], W);
t('colineares e repetidos: mesma casa (11 faces)', r.ok && m.f.length === 11, m.f.length);
// 3 alinhamento interior/exterior em ambos os sentidos
for (const [pts, nome] of [[square(12), 'num sentido'], [square(12).reverse(), 'no outro sentido']]) {
  m = K.create(); K.walls(m, pts, Object.assign({}, W, {align: 'inside'}));
  let b = box(m.v), f = fbox(m, m.f.find(x => isFloor(m, x)));
  t('align inside (' + nome + '): fora 12, dentro 11,7', near(b[1][0] - b[0][0], 12) && near(f[1][0] - f[0][0], 11.7));
  m = K.create(); K.walls(m, pts, Object.assign({}, W, {align: 'outside'}));
  b = box(m.v); f = fbox(m, m.f.find(x => isFloor(m, x)));
  t('align outside (' + nome + '): fora 12,3, dentro 12', near(b[1][0] - b[0][0], 12.3) && near(f[1][0] - f[0][0], 12));
}
// 4 esquerda/direita numa linha aberta (desenho ao longo de +X: esquerda = -Z)
m = K.create(); K.walls(m, [[0, 0, 0], [4, 0, 0]], {thickness: 0.2, height: 2.5, align: 'left'});
let b = box(m.v);
t('align left: parede em z ∈ [-0,2; 0]', near(b[0][2], -0.2) && near(b[1][2], 0) && m.f.length === 6 && nonManifold(m, true) === 0);
m = K.create(); K.walls(m, [[0, 0, 0], [4, 0, 0]], {thickness: 0.2, height: 2.5, align: 'right'});
b = box(m.v);
t('align right: parede em z ∈ [0; 0,2]', near(b[0][2], 0) && near(b[1][2], 0.2));
// 5 L aberta com meia-esquadria
m = K.create(); r = K.walls(m, [[0, 0, 0], [5, 0, 0], [5, 0, -3]], {thickness: 0.2, height: 2.5});
const ground = m.v.filter(v => v[1] === 0).map(v => v.join(','));
t('L aberta: sólido fechado de 8 faces', r.ok && m.f.length === 8 && nonManifold(m, true) === 0 && badOrient(m, true) === 0 && planar(m));
t('L aberta: cantos em meia-esquadria (4,9;-0,1) e (5,1;0,1)', ground.includes('4.9,0,-0.1') && ground.includes('5.1,0,0.1'), ground.join(' '));
// 6 ângulo muito agudo: chanfro
m = K.create(); r = K.walls(m, [[0, 0, 0], [5, 0, 0], [0.5, 0, -1]], {thickness: 0.2, height: 2.5});
t('ângulo agudo (≈13°): chanfro, sólido fechado e plano', r.ok && nonManifold(m, true) === 0 && planar(m) && box(m.v)[1][0] < 5.2, r.reason);
// 7 erros
t('erro: espessura 0', K.walls(K.create(), square(), {thickness: 0}).ok === false);
t('erro: linha que volta para trás', /trás/.test(K.walls(K.create(), [[0, 0, 0], [5, 0, 0], [2, 0, 0]], {}).reason || ''));
t('erro: paredes grossas demais', K.walls(K.create(), square(0.2), {thickness: 0.3, closed: true}).ok === false);
// 8 parede interior em T (de face interior a face interior)
m = K.create(); K.walls(m, square(12), W);
r = K.walls(m, [[6, 0, -0.075], [6, 0, -11.925]], {thickness: 0.1, height: 2.7});
t('T: ok e 2 chãos', r.ok && m.f.filter(f => isFloor(m, f)).length === 2, r.reason);
t('T: fechado sem contar o chão, orientado, plano', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m), nonManifold(m) + ' ' + badOrient(m));
let tops = m.f.filter(f => f.o.every(i => near(m.v[i][1], 2.7)));
t('T: topo numa só face com 2 buracos', tops.length === 1 && tops[0].h.length === 2, tops.map(f => f.h.length));
t('T: parede interior com 0,1 de espessura', m.v.some(v => near(v[0], 5.95)) && m.v.some(v => near(v[0], 6.05)));
// 9 parede interior desenhada pelo eixo (sobrepõe-se às paredes exteriores) + mais paredes
m = K.create(); K.walls(m, square(12), W);
K.walls(m, [[6, 0, 0], [6, 0, -12]], {thickness: 0.1, height: 2.7});
K.walls(m, [[0, 0, -4], [6, 0, -4]], {thickness: 0.1, height: 2.7});
K.walls(m, [[3, 0, -4], [3, 0, -12]], {thickness: 0.1, height: 2.7});
r = K.walls(m, [[6, 0, -8], [12, 0, -8]], {thickness: 0.1, height: 2.7});
t('várias paredes interiores pelo eixo: 5 divisões', r.ok && m.f.filter(f => isFloor(m, f)).length === 5);
t('várias paredes: fechado, orientado, plano', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m), nonManifold(m));
tops = m.f.filter(f => f.o.every(i => near(m.v[i][1], 2.7)));
t('várias paredes: topo numa só face', tops.length === 1 && tops[0].h.length === 5);
t('repetir a mesma parede dá erro claro', K.walls(m, [[0, 0, -4], [6, 0, -4]], {thickness: 0.1, height: 2.7}).ok === false);
// 10 robustez
m = K.create(); const c = Math.SQRT1_2 * 6;
r = K.walls(m, [[0, 0, 0], [c, 0, -c], [0, 0, -2 * c], [-c, 0, -c]], {thickness: 0.2, height: 2.5, closed: true});
t('casa rodada 45°: fechada, orientada, plana', r.ok && m.f.length === 11 && nonManifold(m) === 0 && badOrient(m) === 0 && planar(m));
m = K.create(); K.addLines(m, [[-1, 0, 1], [13, 0, 1], [13, 0, -13], [-1, 0, -13]], true, {hint: [0, 1, 0]});
r = K.walls(m, square(12), W);
t('paredes por cima de um chão já desenhado', r.ok && m.f.filter(f => isFloor(m, f)).length === 2 && nonManifold(m) === 0 && badOrient(m) === 0);
m = K.create(); K.walls(m, square(12), W);
K.cutOpening(m, m.f.findIndex(f => f.o.every(i => near(m.v[i][2], 0.075))), {u0: 2, v0: 0, w: 0.8, h: 2});
r = K.walls(m, [[6, 0, 0], [6, 0, -12]], {thickness: 0.1, height: 2.7});
t('parede nova depois de uma porta não fecha o vão', r.ok && nonManifold(m) === 0 && !faceContains(m, [2.325, 0, 0]) && !faceContains(m, [2.325, 1, 0.075]));
m = K.create(); K.walls(m, [[0, 0, 0], [5, 0, 0]], {thickness: 0.2, height: 2.5}); r = K.walls(m, [[5, 0, 0], [5, 0, -4]], {thickness: 0.2, height: 2.5});
t('duas linhas separadas a formar um L', r.ok && nonManifold(m, true) === 0 && badOrient(m, true) === 0 && planar(m));
m = K.create(); K.walls(m, square(12), W);
r = K.walls(m, [[6, 0, -0.075], [6, 0, -11.925]], {thickness: 0.1, height: 1.2});
t('muro baixo (1,2 m) em T', r.ok && nonManifold(m) === 0 && badOrient(m) === 0 && planar(m));
done();
