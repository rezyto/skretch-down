// vãos que seguem a janela/porta: K.closeOpening, K.reopenForInst e o registo inst.opening
const {K, t, nonManifold, badOrient, planar, near, faceContains, done, square} = require('./lib.js');
const M = K.M4;
const house = () => { const m = K.create(); K.walls(m, square(12), {thickness: 0.15, height: 2.7, closed: true}); return m; };
const box = (w, h, d, y0 = 0) => ({v: [[-w / 2, y0, -d / 2], [w / 2, y0, -d / 2], [w / 2, y0 + h, -d / 2], [-w / 2, y0 + h, -d / 2], [-w / 2, y0, d / 2], [w / 2, y0, d / 2], [w / 2, y0 + h, d / 2], [-w / 2, y0 + h, d / 2]],
  f: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map(o => ({o, h: []}))});
const winDef = (m, w = 1.2, h = 1.1, sill = 0.9) => K.defFromGeo(m, {name: 'Janela', cat: 'janelas', geo: box(w, h, 0.1, sill), cut: {w, h, sill}});
const doorDef = (m, w = 0.8, h = 2.0) => K.defFromGeo(m, {name: 'Porta', cat: 'portas', geo: box(w, h, 0.1), cut: {w, h}});
// janela/porta encostada por fora à parede da frente (face z = 0,075), centrada em x
const onFront = x => M.translation(x, 0, 0.075 + 0.05 + 0.0005);
// área por plano (com orientação), para comparar paredes
function faceArea(m, f) {
  const n = K.faceNormal(m, f), {u, v} = K.basis(n), to2 = i => [K.v3.dot(m.v[i], u), K.v3.dot(m.v[i], v)];
  const a = L => { let s = 0; const P = L.map(to2); for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return Math.abs(s / 2); };
  return a(f.o) - (f.h || []).reduce((s, L) => s + a(L), 0);
}
function sig(m) {
  const map = new Map();
  m.f.forEach(f => {
    const pl = K.planeOf(m, f), k = pl.n.map(x => Math.round(x * 1e4) / 1e4).join(',') + '|' + Math.round(pl.d * 1e4) / 1e4;
    map.set(k, (map.get(k) || 0) + faceArea(m, f));
  });
  return map;
}
function sameSig(a, b) { if (a.size !== b.size) return false; for (const [k, v] of a) if (!b.has(k) || Math.abs(b.get(k) - v) > 1e-6) return false; return true; }
const solid = m => nonManifold(m) === 0 && badOrient(m) === 0 && planar(m);
const topo = m => [m.v.length, m.e.length, m.f.length].join('/');
const colours = m => m.f.map(f => f.c + (f.mat || '')).sort().join();

// 1 janela: abrir e fechar → parede igual à de antes
let m = house();
const T0 = topo(m), S0 = sig(m), C0 = colours(m);
let wd = winDef(m), wi = K.place(m, wd, onFront(4));
let r = K.openingForInst(m, wi);
let it = K.getInst(m, wi);
t('janela: abre e regista o vão na instância', r.ok && it.opening && it.opening.front.length === 4 && it.opening.back.length === 4 && near(it.opening.depth, 0.15), JSON.stringify(r));
t('janela: registo sobrevive ao JSON', JSON.stringify(JSON.parse(JSON.stringify(it.opening))) === JSON.stringify(it.opening));
t('janela: caixilharia centrada na espessura da parede (z = 0)', near(M.applyToPoint(it.T, [0, 1, 0])[2], 0, 1e-6), it.T.slice(12, 15).join(','));
t('janela: vão aberto', !faceContains(m, [4, 1.45, 0.075]) && !faceContains(m, [4, 1.45, -0.075]));
// mudar a parede: depois de JSON (como guardar/desfazer)
m = JSON.parse(JSON.stringify(m));
r = K.closeOpening(m, wi);
t('fechar: ok e apaga o registo', r.ok && r.closed && !K.getInst(m, wi).opening, JSON.stringify(r));
t('fechar: mesma topologia que antes (v/e/f)', topo(m) === T0, topo(m) + ' vs ' + T0);
t('fechar: mesma área por plano', sameSig(sig(m), S0));
t('fechar: sólido, orientado e plano', solid(m), nonManifold(m) + ' ' + badOrient(m));
t('fechar: cores mantidas', colours(m) === C0);
t('fechar: parede cheia onde estava o vão', faceContains(m, [4, 1.45, 0.075]) && faceContains(m, [4, 1.45, -0.075]));
t('fechar outra vez: não faz nada', (r = K.closeOpening(m, wi)).ok && !r.closed && topo(m) === T0);

// 2 mover a janela 1 m ao longo da parede → reabrir
m = house(); wd = winDef(m); wi = K.place(m, wd, onFront(4)); K.openingForInst(m, wi);
it = K.getInst(m, wi);
K.moveInst(m, wi, M.multiply(M.translation(1, 0, 0), it.T));
r = K.reopenForInst(m, wi);
t('mover 1 m: reabre', r.ok && r.closed && r.opened, JSON.stringify(r));
t('mover 1 m: vão novo aberto', !faceContains(m, [5, 1.45, 0.075]) && !faceContains(m, [5, 1.45, -0.075]));
t('mover 1 m: vão antigo fechado', faceContains(m, [3.5, 1.45, 0.075]) && faceContains(m, [3.5, 1.45, -0.075]) && faceContains(m, [3.45, 1.45, 0]) === false);
t('mover 1 m: sólido', solid(m), nonManifold(m) + ' ' + badOrient(m));
t('mover 1 m: mesma topologia que uma janela aberta de raiz', (() => { const m2 = house(); const w2 = K.place(m2, winDef(m2), onFront(5)); K.openingForInst(m2, w2); return topo(m2) === topo(m) && sameSig(sig(m2), sig(m)); })());
// mover e reabrir várias vezes (o centrar é idempotente)
for (let k = 0; k < 3; k++) { it = K.getInst(m, wi); K.moveInst(m, wi, M.multiply(M.translation(0.7, 0, 0), it.T)); r = K.reopenForInst(m, wi); }
t('mover 3× mais: ok e sólido', r.ok && solid(m) && !faceContains(m, [7.1, 1.45, 0.075]) && faceContains(m, [5, 1.45, 0.075]), JSON.stringify(r));
r = K.closeOpening(m, wi);
t('depois de mover: fechar dá a parede inicial', r.ok && topo(m) === T0 && sameSig(sig(m), S0) && solid(m), topo(m));

// 3 porta: rodar 90° no sítio → fecha e não reabre
m = house(); const dd = doorDef(m); let di = K.place(m, dd, onFront(3));
r = K.openingForInst(m, di);
t('porta: abre (sem soleira)', r.ok && !faceContains(m, [3, 0, 0]) && !faceContains(m, [3, 1, 0.075]) && solid(m), JSON.stringify(r));
m = JSON.parse(JSON.stringify(m));
K.rotateInst(m, di, 1);
r = K.reopenForInst(m, di);
t('porta rodada 90°: não reabre e diz porquê', r.ok === false && r.closed === true && /parede/.test(r.reason || ''), JSON.stringify(r));
t('porta rodada 90°: parede fechada igual à inicial', topo(m) === T0 && sameSig(sig(m), S0) && solid(m) && faceContains(m, [3, 0, 0]) && !K.getInst(m, di).opening, topo(m));
K.rotateInst(m, di, 1); // 180°: agora com a frente para dentro, costas na face interior... a caixilharia está centrada na parede
r = K.openingForInst(m, di);
t('porta rodada 180°: volta a abrir', r.ok && !faceContains(m, [3, 1, 0.075]) && solid(m), JSON.stringify(r));

// 4 apagar janela: fechar deixa a parede sólida
m = house(); wd = winDef(m); wi = K.place(m, wd, onFront(6)); K.openingForInst(m, wi);
r = K.closeOpening(m, wi); K.removeInst(m, wi);
t('apagar janela: parede sólida igual à inicial', r.ok && topo(m) === T0 && sameSig(sig(m), S0) && solid(m) && m.inst.length === 0);

// 5 mudar as medidas (definição nova com vão maior) → reabrir
m = house(); wd = winDef(m); wi = K.place(m, wd, onFront(6)); K.openingForInst(m, wi);
const big = winDef(m, 1.6, 1.3, 0.8);
K.getInst(m, wi).def = big;
r = K.reopenForInst(m, wi);
t('medidas maiores: reabre', r.ok && r.opened, JSON.stringify(r));
t('medidas maiores: vão de 1,6 × 1,3', !faceContains(m, [6.75, 0.85, 0.075]) && faceContains(m, [6.85, 1.45, 0.075]) && faceContains(m, [6, 0.75, 0.075]) && faceContains(m, [6, 2.15, 0.075]) && solid(m));
t('medidas maiores: igual a abrir de raiz', (() => { const m2 = house(); const w2 = K.place(m2, winDef(m2, 1.6, 1.3, 0.8), onFront(6)); K.openingForInst(m2, w2); return topo(m2) === topo(m) && sameSig(sig(m2), sig(m)); })());
K.getInst(m, wi).def = winDef(m, 0.6, 0.6, 1.2);
r = K.reopenForInst(m, wi);
t('medidas menores: reabre e fecha o resto', r.ok && faceContains(m, [6.5, 1.0, 0.075]) && !faceContains(m, [6, 1.5, 0.075]) && solid(m), JSON.stringify(r));

// 6 duas janelas lado a lado
m = house(); wd = winDef(m);
const a = K.place(m, wd, onFront(3)), b = K.place(m, wd, onFront(4.5));
t('duas janelas: abrem', K.openingForInst(m, a).ok && K.openingForInst(m, b).ok && solid(m));
const T2 = topo(m);
r = K.closeOpening(m, a);
t('duas janelas: fechar a 1.ª deixa a 2.ª aberta', r.ok && faceContains(m, [3, 1.45, 0.075]) && !faceContains(m, [4.5, 1.45, 0.075]) && !faceContains(m, [4.5, 1.45, -0.075]) && solid(m));
r = K.openingForInst(m, a);
t('duas janelas: reabrir a 1.ª repõe a topologia', r.ok && topo(m) === T2 && solid(m), topo(m) + ' vs ' + T2);
it = K.getInst(m, b); K.moveInst(m, b, M.multiply(M.translation(-0.29, 0, 0), it.T));
r = K.reopenForInst(m, b);
t('duas janelas: a 2.ª encostada a 1 cm da 1.ª', r.ok && solid(m) && !faceContains(m, [3.2, 1.45, 0.075]) && faceContains(m, [3.605, 1.45, 0.075]) && !faceContains(m, [3.8, 1.45, 0.075]), JSON.stringify(r));
t('duas janelas: fechar as duas → parede inicial', K.closeOpening(m, a).ok && K.closeOpening(m, b).ok && topo(m) === T0 && sameSig(sig(m), S0) && solid(m), topo(m));

// 7 porta no limite do canto (a ombreira a 1 cm da face da parede do lado)
m = house(); di = K.place(m, doorDef(m), onFront(0.075 + 0.01 + 0.4));
r = K.openingForInst(m, di);
t('porta no canto: abre', r.ok && solid(m) && !faceContains(m, [0.2, 1, -0.075]), JSON.stringify(r));
it = K.getInst(m, di); K.moveInst(m, di, M.multiply(M.translation(-0.05, 0, 0), it.T));
r = K.reopenForInst(m, di);
t('porta no canto: além do limite não reabre e a parede fica fechada', r.ok === false && r.closed && topo(m) === T0 && sameSig(sig(m), S0) && solid(m), JSON.stringify(r) + ' ' + topo(m));
K.moveInst(m, di, M.multiply(M.translation(0.05, 0, 0), K.getInst(m, di).T));
t('porta no canto: de volta ao limite abre outra vez', K.openingForInst(m, di).ok && solid(m));
t('porta no canto: fechar → parede inicial', K.closeOpening(m, di).ok && topo(m) === T0 && sameSig(sig(m), S0));

// 8 cópia: abre um vão próprio
m = house(); wd = winDef(m); wi = K.place(m, wd, onFront(4)); K.openingForInst(m, wi);
const ci = K.place(m, wd, M.multiply(M.translation(2, 0, 0), K.getInst(m, wi).T));
r = K.openingForInst(m, ci);
t('cópia: abre o seu vão e não herda o registo', r.ok && !faceContains(m, [6, 1.45, 0.075]) && !faceContains(m, [4, 1.45, 0.075]) && K.getInst(m, ci).opening !== K.getInst(m, wi).opening && solid(m));
t('openingForInst duas vezes: erro', K.openingForInst(m, ci).ok === false && solid(m));

// 9 modelo antigo (sem registo): fechar procura o vão pela posição
m = house(); wd = winDef(m); wi = K.place(m, wd, onFront(4)); K.openingForInst(m, wi);
delete K.getInst(m, wi).opening;
const Told = K.getInst(m, wi).T.slice();
K.moveInst(m, wi, M.multiply(M.translation(2, 0, 0), Told));
r = K.reopenForInst(m, wi, {T: Told});
t('sem registo: fecha o vão antigo (opts.T) e abre o novo', r.ok && r.closed && faceContains(m, [4, 1.45, 0.075]) && !faceContains(m, [6, 1.45, 0.075]) && solid(m), JSON.stringify(r));

// 10 cores: parede pintada mantém a cor ao fechar
m = house(); m.f.forEach(f => { if (f.o.every(i => near(m.v[i][2], 0.075))) f.c = '#aa3333'; });
wd = winDef(m); wi = K.place(m, wd, onFront(4)); K.openingForInst(m, wi);
const C1 = colours(m);
K.moveInst(m, wi, M.multiply(M.translation(2, 0, 0), K.getInst(m, wi).T)); K.reopenForInst(m, wi);
t('cores: a face pintada continua pintada depois de mover', colours(m) === C1 && solid(m));

// 11 parede solta (sem chão) com porta: abrir, mover, fechar
m = K.create(); K.walls(m, [[0, 0, 0], [6, 0, 0]], {thickness: 0.2, height: 2.5});
const TW = topo(m), SW = sig(m), nmW = nonManifold(m, true);
di = K.place(m, doorDef(m), M.translation(2, 0, 0.1 + 0.05));
r = K.openingForInst(m, di);
t('parede solta: porta abre', r.ok && !faceContains(m, [2, 1, 0.1]) && !faceContains(m, [2, 0, 0]), JSON.stringify(r));
K.moveInst(m, di, M.multiply(M.translation(1.5, 0, 0), K.getInst(m, di).T));
r = K.reopenForInst(m, di);
t('parede solta: mover reabre', r.ok && !faceContains(m, [3.5, 0, 0]) && faceContains(m, [2, 0, 0]) && faceContains(m, [2, 1, 0.1]) && nonManifold(m, true) === nmW && planar(m), JSON.stringify(r));
t('parede solta: fechar → parede inicial', K.closeOpening(m, di).ok && topo(m) === TW && sameSig(sig(m), SW) && nonManifold(m, true) === nmW, topo(m) + ' vs ' + TW);
done();
