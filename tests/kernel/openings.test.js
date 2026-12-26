const {K, t, isFloor, nonManifold, badOrient, planar, near, faceContains, done, square} = require('./lib.js');
const M = K.M4;
const house = () => { const m = K.create(); K.walls(m, square(12), {thickness: 0.15, height: 2.7, closed: true}); return m; };
// face exterior da parede da frente (z = 0,075, virada para +Z)
const frontOuter = m => m.f.findIndex(f => f.o.every(i => near(m.v[i][2], 0.075)));
// 1 porta 0,8 x 2,0 encostada ao chão
let m = house();
let fr = K.faceFrame(m, frontOuter(m));
t('faceFrame: u para a direita (+X), v para cima, origem na ponta esquerda', near(fr.u[0], 1) && near(fr.v[1], 1) && near(fr.width, 12.15) && near(fr.height, 2.7));
let r = K.cutOpening(m, frontOuter(m), {u0: 2, v0: 0, w: 0.8, h: 2.0});
t('porta: atravessa a parede de 0,15', r.ok && r.through && near(r.depth, 0.15), JSON.stringify(r));
t('porta: fechado sem contar o chão, orientado, plano', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m), nonManifold(m) + ' ' + badOrient(m));
// porta de x = 2 - 0,075 + ... : u0 conta da ponta esquerda da face (x = -0,075)
const dx = -0.075 + 2.4;
t('porta: sem face no vão (frente, trás, meio)', !faceContains(m, [dx, 1, 0.075]) && !faceContains(m, [dx, 1, -0.075]) && !faceContains(m, [dx, 1, 0]));
t('porta: sem soleira no chão', !faceContains(m, [dx, 0, 0]));
t('porta: 3 faces de ombreira/padieira no vão', m.f.filter(f => { const P = f.o.map(i => m.v[i]); return P.every(p => p[2] <= 0.075 + 1e-9 && p[2] >= -0.075 - 1e-9) && P.some(p => near(p[2], 0.075)) && P.some(p => near(p[2], -0.075)) && P.every(p => p[0] > 1.92 && p[0] < 2.73 && p[1] <= 2.0 + 1e-9); }).length === 3);
t('porta: o chão interior continua inteiro', m.f.filter(f => isFloor(m, f)).length === 1);
// 2 janela 1,2 x 1,1 com peitoril 0,9
r = K.cutOpening(m, frontOuter(m), {u0: 6, v0: 0.9, w: 1.2, h: 1.1});
const wx = -0.075 + 6.6;
t('janela: atravessa', r.ok && r.through, JSON.stringify(r));
t('janela: fechado sem contar o chão, orientado, plano', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m));
t('janela: sem face no vão', !faceContains(m, [wx, 1.45, 0.075]) && !faceContains(m, [wx, 1.45, -0.075]) && !faceContains(m, [wx, 1.45, 0]));
t('janela: parede continua por baixo e por cima', faceContains(m, [wx, 0.5, 0.075]) && faceContains(m, [wx, 2.3, -0.075]));
// 3 erros
const fo = frontOuter(m);
t('erro: vão fora da face', /não cabe/.test(K.cutOpening(m, fo, {u0: 11.8, v0: 0.5, w: 1, h: 1}).reason || ''));
t('erro: vão sobreposto a outro', /sobrepõe/.test(K.cutOpening(m, fo, {u0: 6.5, v0: 0.5, w: 1, h: 1}).reason || ''));
t('erro: medidas inválidas', K.cutOpening(m, fo, {u0: 1, v0: 0.5, w: 0, h: 1}).ok === false);
const nf = m.f.length;
t('erro não estraga o modelo', m.f.length === nf && nonManifold(m) === 0);
// 4 nicho (profundidade numérica)
r = K.cutOpening(m, frontOuter(m), {u0: 9, v0: 1, w: 0.5, h: 0.5}, 0.05);
t('nicho de 5 cm: não atravessa e fica fechado', r.ok && !r.through && nonManifold(m) === 0 && planar(m));
// 5 openingForInst: janela colocada encostada à face exterior da parede direita (x = 12,075)
m = house();
const winGeo = {v: [[-0.6, 0.9, -0.05], [0.6, 0.9, -0.05], [0.6, 2, -0.05], [-0.6, 2, -0.05], [-0.6, 0.9, 0.05], [0.6, 0.9, 0.05], [0.6, 2, 0.05], [-0.6, 2, 0.05]],
  f: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map(o => ({o, h: []}))};
const wd = K.defFromGeo(m, {name: 'Janela', cat: 'janelas', geo: winGeo, cut: {w: 1.2, h: 1.1, sill: 0.9}});
const wi = K.place(m, wd, M.multiply(M.translation(12.075 + 0.05, 0, -6), M.rotationY(Math.PI / 2)));
r = K.openingForInst(m, wi);
t('openingForInst: janela na parede direita', r.ok && r.through, JSON.stringify(r));
t('openingForInst: vão no sítio certo', !faceContains(m, [12, 1.45, -6]) && !faceContains(m, [12.075, 1.45, -6.55]) && faceContains(m, [12.075, 1.45, -6.65]) && faceContains(m, [12.075, 0.85, -6]));
t('openingForInst: sólido', nonManifold(m) === 0 && badOrient(m) === 0 && planar(m));
// porta pelo lado de dentro, com as costas na face interior da parede de trás (z = -11,925), virada para dentro (+Z)
const dd = K.defFromGeo(m, {name: 'Porta', cat: 'portas', geo: winGeo, cut: {w: 0.8, h: 2.0}});
const di = K.place(m, dd, M.translation(3, 0, -11.925 + 0.05));
r = K.openingForInst(m, di);
t('openingForInst: porta por dentro (sill 0)', r.ok && !faceContains(m, [3, 1, -12]) && !faceContains(m, [3, 0, -12]) && nonManifold(m) === 0, JSON.stringify(r));
// janela dentro da espessura da parede (costas a meio da parede)
const wi2 = K.place(m, wd, M.translation(8, 0, 0.0));
r = K.openingForInst(m, wi2);
t('openingForInst: janela metida na espessura da parede', r.ok && !faceContains(m, [8, 1.45, 0.075]), JSON.stringify(r));
t('openingForInst: erro se não tem cut', /não abre/.test(K.openingForInst(m, K.place(m, K.defFromGeo(m, {name: 'Sofá', geo: winGeo}), M.translation(6, 0, -6))).reason || ''));
t('openingForInst: erro se não encosta a parede', /não está encostado/.test(K.openingForInst(m, K.place(m, wd, M.translation(6, 0, -6))).reason || ''));
done();
