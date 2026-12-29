// Paredes inteligentes (K.sw): grafo → sólido, edição, vãos, divisões, móveis, projetos antigos, grafos ao acaso
const {t, done, near, nonManifold, badOrient} = require('./lib.js');
const {K, S, rng, faceArea, volume, wallFaces, problems, inSolid, putOpening} = require('./sw-check.js');
const {OLD, oldPlan, oldOpening, v032} = require('./sw-old.js'), P = require('../../src/platform/plans.js'), R = require('../../src/library/runs.js');
const O = {t: 0.2, h: 2.5}, vol = m => volume(m, wallFaces(m)), ok = (n, m) => { const p = problems(m); t(n + ': sólido em ordem', !p.length, p.join(' | ')); };
const box = (w = 5, d = 4, o = O) => { const m = K.create(), r = S.addPath(m, [[0, 0], [w, 0], [w, d], [0, d]], o, true); return {m, s: r.segs}; };
// desloca uma parede no mundo (dx, dz)
const mv = (m, id, dx, dz, o) => { const n = S.info(m, id).nL; return S.move(m, id, n[0] * dx + n[2] * dz, o); };
const J = m => JSON.stringify(m), at = (m, x, z) => S.list(m).find(id => { const q = S.info(m, id); return Math.abs((q.a[0] + q.b[0]) / 2 - x) < 1e-6 && Math.abs((q.a[1] + q.b[1]) / 2 - z) < 1e-6; });

// ---- 1. formas
{
  const m = K.create(); let r = S.add(m, [0, 0], [4, 0], O); ok('parede solta', m);
  t('parede solta: 6 faces, volume', r.ok && m.f.length === 6 && near(vol(m), 4 * 0.2 * 2.5));
  r = S.add(m, [4, 0], [4, -3], O); ok('canto', m); t('canto em meia-esquadria', near(vol(m), (4 + 3) * 0.2 * 2.5) && r.segs.length === 1, vol(m));
  r = S.add(m, [2, 0], [2, 3], {t: 0.1, h: 2.5}); ok('T de outra espessura', m); t('T: parte a parede', S.list(m).length === 4 && near(vol(m), (7 * 0.2 + 2.9 * 0.1) * 2.5), vol(m));
  r = S.add(m, [0, 2], [4, 2], {t: 0.1, h: 1.2}); ok('X com outra altura', m); t('X: volume', near(vol(m), (7 * 0.2 + 2.9 * 0.1) * 2.5 + 3.9 * 0.1 * 1.2), vol(m));
  for (const a of [12, 25, 40, 73, 110, 155, 178, 179.9]) { const z = K.create(), A = a * Math.PI / 180; S.addPath(z, [[4, 0], [0, 0], [4 * Math.cos(A), 4 * Math.sin(A)]], O); ok('ângulo ' + a + '°', z); if (a > 29) t('ângulo ' + a + '°: volume', near(vol(z), 8 * 0.2 * 2.5, 1e-4), vol(z)); }
  const y = K.create(); S.add(y, [0, 0], [3, 0], O); S.add(y, [0, 0], [-1.5, 2.6], {t: 0.1, h: 2.5}); S.add(y, [0, 0], [-1.5, -2.6], {t: 0.3, h: 2}); ok('Y com 3 espessuras', y);
  const al = K.create(); S.addPath(al, [[0, 0], [4, 0], [4, 3], [0, 3]], {t: 0.25, h: 2.7, al: 'outside'}, true); ok('por fora', al); t('por fora: medidas interiores exatas', near(S.rooms(al)[0].area, 12) && near(S.rooms(al)[0].perimeter, 14));
  const st = K.create(); S.add(st, [0, 0], [3, 0], {t: 0.3, h: 2.5}); S.add(st, [3, 0], [6, 0], {t: 0.1, h: 2.5}); ok('degrau em linha', st); t('degrau: dois troços', S.list(st).length === 2 && near(vol(st), (0.9 + 0.3) * 2.5));
}
// ---- 2. juntar, cortar, repetir
{
  const m = K.create(); let r = S.add(m, [0, 0], [3, 0], O); const id = r.seg; r = S.add(m, [3, 0], [5, 0], O);
  t('colineares fundem-se', r.ok && r.seg === id && S.list(m).length === 1 && near(S.info(m, id).len, 5)); ok('fundida', m);
  r = S.add(m, [4, 0], [7, 0], O); t('sobreposta: só acrescenta o que falta', r.ok && near(S.info(m, id).len, 7) && S.list(m).length === 1);
  const j = J(m); r = S.add(m, [1, 0], [2, 0], O); t('repetida: erro claro e modelo igual', !r.ok && /Já existe/.test(r.reason) && J(m) === j);
  t('curta de mais, NaN, vazio: nunca rebenta', [S.add(m, [0, 0], [0, 0.001]), S.add(m, [NaN, 0], [1, 1]), S.add(m), S.addPath(m, []), S.move(m, 'nada', 1), S.move(m, id, NaN), S.moveNode(m, null, [1, 1]), S.setLength(m, id, -1), S.set(m, id, {t: 0}), S.remove(m, 'x'), S.split(m, id, 99), S.duplicate(m, id), S.add(null, [0, 0], [1, 0])].every(x => x.ok === false && x.reason) && J(m) === j && S.info(m, 'x') === null && S.rooms(K.create()).length === 0);
  const v = K.create(), jv = J(v); S.add(v, [0, 0], [0, 0]); t('falhar num modelo vazio não lhe junta nada', J(v) === jv);
  r = S.split(m, id, 2); t('partir', r.ok && r.segs.length === 2 && near(S.info(m, r.segs[0]).len, 2) && near(S.info(m, r.segs[1]).len, 5)); ok('partida', m); t('partir não muda o volume', near(vol(m), 3.5));
  t('costura entre troços não se desenha', S.seams(m).size === 4, S.seams(m).size);
  t('lado inteiro pela face', S.faceRun(m, m.f.findIndex(f => f.w === id && f.ws === 'L')).length === 2);
  r = S.add(m, [3, 0.09], [3, 4], {t: 0.1, h: 2.5}); t('ponta na espessura de outra parede vai até ao eixo', r.ok && S.info(m, r.seg).joinA + S.info(m, r.seg).joinB === 2); ok('T pela face', m);
  r = S.duplicate(m, r.seg, 1); t('duplicar', r.ok && S.list(m).length === 6); ok('duplicada', m);
}
// ---- 3. mover, comprimento, espessura
{
  const {m, s} = box(); const a0 = S.rooms(m)[0].area; t('sala: área interior', near(a0, 4.8 * 3.8) && near(S.rooms(m)[0].perimeter, 17.2));
  const nL = S.info(m, s[1]).nL[0]; let r = S.move(m, s[1], nL * 1); ok('mover', m); t('mover: a sala cresce e a espessura fica', r.ok && near(S.rooms(m)[0].area, 5.8 * 3.8) && near(S.info(m, s[1]).t, 0.2) && near(vol(m), (12 + 8) * 0.2 * 2.5), S.rooms(m)[0].area);
  r = S.move(m, s[1], nL * -7); t('mover de mais: diz até onde', !r.ok && /5,98 m/.test(r.reason) && near(r.max, 5.98), r.reason);
  r = S.setLength(m, s[0], 4, {fixed: 'a', measure: 'R'}); if (!near(S.info(m, s[0]).lenR, 4)) r.ok = false; t('comprimento por dentro', r.ok && near(S.rooms(m)[0].area, Math.min(S.info(m, s[0]).lenL, S.info(m, s[0]).lenR) * 3.8), JSON.stringify(r)); ok('comprimento', m);
  r = S.setLength(m, s[0], 5, {fixed: 'b'}); t('comprimento com a outra ponta fixa', r.ok && near(S.info(m, s[0]).len, 5)); ok('fixo b', m);
  r = S.set(m, 'all', {t: 0.3, h: 3}); t('todas: espessura e altura', r.ok && near(vol(m), 18 * 0.3 * 3)); ok('set', m);
  r = S.set(m, s[2], {h: 1}); ok('uma parede mais baixa', m); t('mais baixa', near(Math.max(...m.f.filter(f => f.w === s[2]).flatMap(f => f.o.map(i => m.v[i][1]))), 1));
  const q = S.info(m, s[0]); r = S.moveNode(m, q.nb, [6, -1]); t('mover um canto', r.ok && !m.f.some(f => f.o.length === 0)); ok('canto oblíquo', m);
  r = S.remove(m, s[2]); t('apagar abre a sala', r.ok && S.rooms(m).length === 0 && !m.f.some(f => f.fr)); ok('apagada', m);
  // divisória: desliza sem dobrar a parede onde encosta
  const b = box(8, 4), d = S.add(b.m, [3, 0], [3, 4], {t: 0.1, h: 2.5}).seg; t('divisória: duas divisões', S.rooms(b.m).length === 2);
  r = S.moveNode(b.m, S.info(b.m, d).na, [4, 0.7]); t('ponta de divisória desliza na parede', r.ok && near(r.pos[1], 0) && near(r.pos[0], 4) && S.rooms(b.m).length === 2); ok('divisória oblíqua', b.m);
  r = S.remove(b.m, d); t('tirar a divisória volta a fundir', r.ok && S.list(b.m).length === 4 && b.m.f.length === 17); ok('sem divisória', b.m);
  // parede de fora partida por divisórias move-se toda
  const c = box(8, 4); S.add(c.m, [3, 0], [3, 4], O); const top = at(c.m, 1.5, 0); r = S.move(c.m, top, S.info(c.m, top).nL[2] * -1); t('parede partida em troços move-se inteira', r.ok && r.segs.length === 2 && near(S.rooms(c.m).reduce((x, y) => x + y.area, 0), (8 - 0.4) * 4.8), S.rooms(c.m).map(x => x.area)); ok('troços', c.m);
  // atravessar outra parede ao mover: corta em X
  const e = box(8, 4), f1 = S.add(e.m, [2, 1], [2, 3], O).seg; S.add(e.m, [4, 2], [8, 2], O); r = S.move(e.m, f1, -3 * S.info(e.m, f1).nL[0] * -1); t('mover por cima de outra parede corta em X', r.ok && S.list(e.m).length === 10 - 1, S.list(e.m).length); ok('X ao mover', e.m);
}
// ---- 4. divisões
{
  const m = K.create(); S.addPath(m, [[0, 0], [8, 0], [8, 3], [4, 3], [4, 6], [0, 6]], O, true); let q = S.rooms(m);
  t('sala em L', q.length === 1 && near(q[0].area, 7.8 * 2.8 + 3.8 * 3) && K.inRegion(q[0].center, q[0].poly, []), q[0].area);
  S.nameRoom(m, q[0].id, 'Sala'); S.add(m, [0, 3], [4, 3], {t: 0.1, h: 2.5}); q = S.rooms(m); ok('L dividida', m); t('dividir: o nome fica numa das divisões', q.length === 2 && q.filter(x => x.name === 'Sala').length === 1 && q[0].id !== q[1].id);
  S.addPath(m, [[1, 4], [2, 4], [2, 5], [1, 5]], {t: 0.1, h: 2.5}, true); q = S.rooms(m); t('ilha dentro de uma divisão', q.length === 3 && q.some(x => x.holes.length === 1)); ok('ilha', m);
}
// ---- 4b. passagens abertas: contam como fecho das divisões, sem geometria
{
  const mk = gap => { const m = K.create(); S.addPath(m, [[0, 0], [8, 0], [8, 4], [0, 4]], {t: 0.2, h: 2.5}, true); S.add(m, [3, 0], [3, 3.9 - gap], {t: 0.1, h: 2.5}); return m; };
  const m = mk(1.3), j = J(m), q = S.rooms(m), V = q.flatMap(r => r.edges.filter(e => e.virtual));
  t('passagem de 1,30 m: duas divisões', q.length === 2 && q.every(r => r.virtual) && J(m) === j && m.f.filter(f => f.fr).length === 1); ok('passagem', m);
  t('passagem: o traço virtual tem 1,30 m e aparece dos dois lados', V.length === 2 && V.every(e => near(Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1]), 1.3)));
  t('passagem: áreas certas', near(q[1].area, 2.85 * 3.8 + 0.05 * 1.3) && near(q[0].area, 4.85 * 3.8 + 0.05 * 1.3), q.map(r => r.area).join()); t('passagem: sempre igual', J(S.rooms(JSON.parse(j))) === J(q));
  t('vão largo (1,31 m) fica aberto', S.rooms(mk(1.31)).length === 1 && !S.rooms(mk(1.31))[0].virtual);
  const a = q[1].id; t('dar nome às duas partes', S.nameRoom(m, a, 'Quarto').ok && S.nameRoom(m, q[0].id, 'Sala').ok && S.rooms(m).map(r => r.name).join() === 'Sala,Quarto');
  const w = S.list(m).find(i => S.info(m, i).t === 0.1); let r = S.move(m, w, S.info(m, w).nL[0] * 0.5); const q2 = S.rooms(m); t('nomes e ids seguem as partes ao mover', r.ok && q2.map(x => x.name).join() === 'Sala,Quarto' && q2[1].id === a && near(q2[1].area, 3.35 * 3.8 + 0.05 * 1.3, 1e-5));
  r = S.setLength(m, w, 4, {fixed: S.info(m, w).joinA ? 'a' : 'b'}); const q3 = S.rooms(m); t('fechar a passagem com parede mantém os nomes', r.ok && q3.length === 2 && !q3[0].virtual && q3.map(x => x.name).join() === 'Sala,Quarto', JSON.stringify(q3.map(x => x.name))); ok('fechada', m);
  const n = mk(1), id = S.rooms(n)[0].id; K.migrate(n); S.nameRoom(n, id, 'X'); t('nome de parte passa pelo JSON', S.rooms(K.migrate(JSON.parse(J(n))))[0].name === 'X');
  for (const [k, c] of Object.entries({estudio: 2, t1: 3, t2: 4, moradia: 5})) { const o = oldPlan(k); S.adopt(o); t(k + ' da 0.4.2: ' + c + ' divisões pelas passagens', S.rooms(o).length === c, S.rooms(o).length); }   // a moradia antiga não tinha paredes de WC
}
// ---- 5. chão: cor, material e zonas
{
  const {m, s} = box(); const F = () => m.f.filter(f => f.fr); F()[0].c = '#123456'; F()[0].mat = 'carvalho';
  S.move(m, s[1], S.info(m, s[1]).nL[0]); t('chão mantém a cor e o material', F().length === 1 && F()[0].c === '#123456' && F()[0].mat === 'carvalho');
  const x = S.rooms(m)[0].poly.map(p => p[0]), z = S.rooms(m)[0].poly.map(p => p[1]);
  K.addLines(m, [[2, 0, Math.min(...z)], [2, 0, Math.max(...z)]], false, {hint: [0, 1, 0]}); t('zona desenhada no chão', F().length === 2);
  const f2 = F().find(f => f.o.some(i => near(m.v[i][0], Math.max(...x)))); f2.c = '#00ff00'; delete f2.mat;
  let r = S.move(m, s[1], S.info(m, s[1]).nL[0] * 0.5); ok('zonas depois de mover', m); t('as zonas do chão ficam', r.ok && F().length === 2 && F().some(f => f.c === '#00ff00' && near(faceArea(m, f), (6.4 - 2) * 3.8, 1e-4)) && F().some(f => f.mat === 'carvalho'), F().map(f => f.c + faceArea(m, f)).join());
  r = S.move(m, s[2], S.info(m, s[2]).nL[2] * 1); ok('zonas: traço estica até à parede', m); t('zonas: continuam duas', F().length === 2);
  m.f = m.f.filter(f => !f.fr); S.move(m, s[1], 0.2); t('chão apagado não volta sozinho', F().length === 0);
  // chão desenhado pela pessoa: não se apaga nem se duplica
  const u = K.create(); K.addLines(u, [[-1, 0, -1], [6, 0, -1], [6, 0, 5], [-1, 0, 5]], true, {hint: [0, 1, 0]}); S.addPath(u, [[0, 0], [5, 0], [5, 4], [0, 4]], O, true); t('chão desenhado fica e não se duplica', u.f.filter(f => !f.w).length === 1 && !u.f.some(f => f.fr)); 
}
// ---- 6. portas e janelas
{
  const {m, s} = box(6, 4), j0 = J(m); let r = putOpening(m, s[0], 1.5); t('porta abre vão', r.ok && r.through && near(r.depth, 0.2)); const door = r.inst; ok('porta', m);
  t('porta: fica no grafo', S.info(m, s[0]).openings.length === 1 && S.info(m, s[0]).openings[0].inst === door && near(S.info(m, s[0]).openings[0].d, 1.1) && K.getInst(m, door).opening.w === s[0]);
  r = putOpening(m, s[0], 4.5, 'R', 1.2, 1.1, 0.9); const win = r.inst; t('janela pelo outro lado', r.ok); ok('janela', m); const X = id => K.instBox(m, id), cx = id => (X(id)[0][0] + X(id)[1][0]) / 2, cz = id => (X(id)[0][2] + X(id)[1][2]) / 2;
  t('centradas na espessura', near(cz(door), 0) && near(cz(win), 0));
  r = S.setLength(m, s[0], 7); t('esticar: cada vão mantém a distância à ponta mais próxima', r.ok && near(cx(door), 1.5) && near(cx(win), 5.5), cx(door) + ' ' + cx(win)); ok('esticada', m);
  const j = J(m); r = S.setLength(m, s[0], 3); t('encolher de mais: diz o mínimo', !r.ok && /porta/.test(r.reason) && /janela/.test(r.reason) && near(r.min, 1.9 + 2.1) && /4,00 m/.test(r.reason) && J(m) === j, r.reason);
  r = S.setLength(m, s[0], r.min); t('com o mínimo já cabe', r.ok, r.reason); ok('mínimo', m); S.setLength(m, s[0], 7);
  r = mv(m, s[0], 0, 0.5); t('mover: as peças vão com a parede', r.ok && near(cz(door), 0.5) && near(cx(door), 1.5)); ok('movida', m);
  r = S.set(m, s[0], {h: 1.5}); t('altura: a porta não deixa', !r.ok && /2,00 m/.test(r.reason) && near(r.minH, 2), r.reason);
  r = S.set(m, s[0], {t: 0.4}); t('espessura nova: vão e peça ao centro', r.ok && near(cz(door), 0.5)); ok('grossa', m);
  r = S.add(m, [1.5, 0.5], [1.5, 3], O); t('parede nova a meio de uma porta: recusa', !r.ok && /porta/.test(r.reason));
  // divisória que desliza: a janela não sai do sítio e passa para o outro troço
  const d = S.add(m, [3, 0.5], [3, 4], O).seg, w0 = cx(win); r = S.move(m, d, 0.6 * -S.info(m, d).nL[0] * -1); t('divisória desliza: a janela não mexe', r.ok && near(cx(win), w0) && near(cx(door), 1.5)); ok('desliza', m);
  // mover e apagar pela interface (openings.js)
  const T = K.getInst(m, door).T; K.moveInst(m, door, K.M4.multiply(K.M4.translation(0.3, 0, 0), T)); r = K.reopenForInst(m, door); t('mover a porta pela interface', r.ok && r.opened && near(cx(door), 1.8) && S.list(m).some(id => S.info(m, id).openings.some(o => o.inst === door))); ok('porta movida', m);
  K.closeOpening(m, door); K.removeInst(m, door); K.closeOpening(m, win); K.removeInst(m, win); K.purgeDefs(m); t('fechar as duas: sem vãos', S.list(m).every(id => !S.info(m, id).openings.length)); ok('fechada', m);
  const b = box(6, 4); r = putOpening(b.m, b.s[0], 3); t('ao centro continua ao centro', S.setLength(b.m, b.s[0], 4).ok && near(S.info(b.m, b.s[0]).openings[0].d, 1.6));
  r = S.remove(b.m, b.s[0]); t('apagar a parede leva a porta', r.ok && r.removed.length === 1 && !b.m.inst.length);
  const c = K.create(); S.add(c, [0, 0], [6, 2], O); r = putOpening(c, S.list(c)[0], 3); t('porta em parede oblíqua', r.ok); ok('oblíqua', c); r = S.moveNode(c, S.info(c, S.list(c)[0]).nb, [2, 6]); t('rodar a parede leva a porta', r.ok && near(K.v3.len(K.M4.applyToDir(c.inst[0].T, [1, 0, 0])), 1)); ok('rodada', c);
  t('juntar paredes ao contrário leva os vãos', (() => { const z = K.create(); S.add(z, [3, 0], [0, 0], O); const p = putOpening(z, S.list(z)[0], 1); const a = K.instBox(z, p.inst); S.add(z, [3, 0], [6, 0], O); const q = K.instBox(z, p.inst); return S.list(z).length === 1 && K.v3.dist(a[0], q[0]) < 1e-6 && !problems(z).length; })());
}
// ---- 7. mexida à mão
{
  const {m, s} = box(); const fi = m.f.findIndex(f => f.w === s[0] && f.ws === 'L'), fr = K.faceFrame(m, fi);
  K.addLines(m, [fr.to3(1, 1), fr.to3(2, 1), fr.to3(2, 2), fr.to3(1, 2)], true, {hint: fr.n}); t('desenhar numa parede: as faces novas herdam o troço', m.f.filter(f => f.w === s[0] && f.ws === 'L').length === 2 && S.info(m, s[0]).altered);
  const k = m.f.findIndex(f => f.w === s[0] && f.ws === 'L' && !(f.h || []).length && f.o.length === 4 && faceArea(m, f) < 1.5); K.pushPull(m, k, 0.1); const n0 = m.f.filter(f => f.w === s[0]).length, j = J(m);
  let r = S.move(m, s[0], 0.5); t('mover pede confirmação', !r.ok && r.needsConfirm && r.segs[0] === s[0] && J(m) === j, r.reason);
  r = S.set(m, s[2], {h: 2.2}); t('mexer noutra parede mantém o desenho', r.ok && m.f.filter(f => f.w === s[0]).length === n0 && S.info(m, s[0]).altered, r.reason); const p = problems(m, {touched: true}); t('… e o sólido continua fechado', !p.length, p.join(' | '));
  r = putOpening(m, s[0], 1.5, 'L', 0.6, 1, 0.5); t('janela numa parede mexida: recorta-se nas faces', r.ok && !K.getInst(m, r.inst).opening.w);
  r = S.move(m, s[0], 0.5, {force: true}); t('com force segue, e a janela passa para o grafo', r.ok && !S.info(m, s[0]).altered && S.info(m, s[0]).openings.length === 1, r.reason); ok('forçada', m);
  // geometria solta encostada não se perde
  const u = box(); K.addLines(u.m, [[7, 0, 0], [8, 0, 0], [8, 0, 1], [7, 0, 1]], true, {hint: [0, 1, 0]}); K.pushPull(u.m, u.m.f.length - 1, 1); const free = u.m.f.filter(f => !f.w && !f.fr).length; S.move(u.m, u.s[1], 0.4); S.set(u.m, 'all', {t: 0.3}); t('desenho solto fica', u.m.f.filter(f => !f.w && !f.fr).length === free && free === 6); ok('com cubo solto', u.m);
}
// ---- 8. móveis e corridas
{
  const {m, s} = box(6, 4), g = {v: [[-0.5, 0, 0], [0.5, 0, 0], [0.5, 0, 0.6], [-0.5, 0, 0.6], [-0.5, 0.8, 0], [0.5, 0.8, 0], [0.5, 0.8, 0.6], [-0.5, 0.8, 0.6]], f: [{o: [0, 1, 2, 3]}, {o: [7, 6, 5, 4]}]}, d = K.defFromGeo(m, {name: 'Cómoda', geo: g}), M = K.M4;
  const back = K.place(m, d, M.translation(3, 0, 0.1)), corner = K.place(m, d, M.translation(5.4, 0, 0.1)), mid = K.place(m, d, M.translation(3, 0, 2)), lamp = K.place(m, d, M.translation(3, 0.8, 0.15)), pos = id => M.getPosition(K.getInst(m, id).T);
  let r = mv(m, s[0], 0, 0.5); t('o móvel encostado vai com a parede (e o que está em cima)', r.ok && near(pos(back)[2], 0.6) && near(pos(corner)[2], 0.6) && near(pos(lamp)[2], 0.65) && near(pos(mid)[2], 2) && r.moved.length === 3, JSON.stringify(r));
  r = S.move(m, s[1], S.info(m, s[1]).nL[0] * 1); t('o móvel do canto acompanha a parede do lado', near(pos(corner)[0], 6.4) && near(pos(back)[0], 3));
  mv(m, s[0], 0, -0.5, {carry: false}); t('carry:false', near(pos(back)[2], 0.6));
  const c = box(5, 4); S.add(c.m, [2, 0], [2, -3], O); const w = R.walls(c.m).filter(x => x.inside && Math.abs(x.n[2]) > 0.9 && x.n[2] > 0)[0]; t('cozinha: a parede conta inteira apesar do T do outro lado', w && near(w.L, 4.8), w && w.L);
  const spec = {type: 'cozinha', runs: [{role: 'main', anchor: w.anchor, modules: [{type: 'lava', w: 0.8}, {type: 'gav-3', w: 0.6}]}], auto: R.DEF_AUTO.cozinha, opts: R.DEF_OPTS.cozinha, slots: {}}; const a = R.apply(c.m, K, spec), id = a.ids[0], x0 = K.instBox(c.m, id);
  const top = S.segOfFace(c.m, w.fi); r = mv(c.m, top, 0, -2); const ch = R.refresh(c.m, K), x1 = K.instBox(c.m, id); t('a corrida segue a parede (2 m) ', r.ok && near(Math.abs(x1[0][2] - x0[0][2]), 2, 1e-3), x0[0][2] + ' ' + x1[0][2]); ok('com cozinha', c.m);
  const e = at(c.m, 5, S.info(c.m, c.s[1]) ? (S.info(c.m, c.s[1]).a[1] + S.info(c.m, c.s[1]).b[1]) / 2 : 0) || c.s[1]; r = S.move(c.m, e, S.info(c.m, e).nL[0] * 0.6); const c2 = R.refresh(c.m, K), x2 = K.instBox(c.m, id); t('esticar a parede recalcula a corrida', r.ok && c2.length === 1 && near(c.m.defs[c.m.inst[0].def].run.runs[0].L, 5.4) && x2[0][0] < x1[1][0], JSON.stringify(c2));
  // rodapé
  S.skirting = require('../../src/library/library.js').skirting; const z = box(), room = S.rooms(z.m)[0], sk = K.place(z.m, K.defFromGeo(z.m, {name: 'Rodapé', geo: S.skirting(z.m.f.find(f => f.fr).o.map(i => z.m.v[i]), {height: 0.08, thickness: 0.015}), gen: 'skirting', params: {height: 0.08, thickness: 0.015}}), M.identity());
  S.move(z.m, z.s[1], S.info(z.m, z.s[1]).nL[0]); t('o rodapé segue a divisão', near(K.instBox(z.m, sk)[1][0], 5.9) && near(K.instBox(z.m, sk)[0][0], 0.1), JSON.stringify(K.instBox(z.m, sk))); delete S.skirting;
}
// ---- 9. guardar, abrir, anular
{
  const m = P.plan('moradia').model; putOpening(m, S.list(m)[0], 2); const j = J(m), back = K.migrate(JSON.parse(j)); t('JSON + migrate: byte a byte', J(back) === j);
  const id = S.list(m)[3], a = S.move(m, id, 0.2); t('anular = voltar ao texto anterior; repetir dá o mesmo', a.ok && (() => { const u = JSON.parse(j); return S.move(u, id, 0.2).ok && J(u) === J(m); })());
  const sh = K.migrate(JSON.parse(j)), sj = J(sh), c = Object.assign({}, sh, {v: sh.v.slice(), e: sh.e.slice(), f: sh.f.slice()}); S.move(c, id, 0.3); S.set(c, 'all', {t: 0.3}); S.remove(c, id); t('editar uma cópia rasa não toca no original', J(sh) === sj);
  const bad = JSON.parse(j); bad.w.s[id].a = 'n999'; const n = K.migrate(bad); t('grafo estragado: as paredes ficam como faces', !n.w && n.f.length === m.f.length && !n.f.some(f => f.w));
  for (const h of [{t: NaN}, {al: 'x'}, {h: '3'}, {o: [{d: null}]}]) { const q = JSON.parse(j); Object.assign(q.w.s[id], h); t('grafo inválido recusado ' + Object.keys(h), !K.migrate(q).w); }
  // o projeto passou pela 0.4.2, que tira f.w
  const old = JSON.parse(j); S.nameRoom(old, S.rooms(old)[0].id, 'Sala'); old.f = old.f.map(f => { const g = {o: f.o, h: f.h, c: f.c}; if (f.mat) g.mat = f.mat; return g; }); K.migrate(old); t('recuo para uma versão antiga: grafo limpo', !S.list(old).length);
  const old2 = JSON.parse(J(old)); K.migrate(old2); delete old2.w; const r3 = S.adopt(old2); t('recuo sem o grafo: não estraga', r3.ok && !problems(old2, {noFloor: true}).length);
  const r = S.adopt(old); ok('recuo: volta a reconhecer', old); t('recuo: paredes, porta e nome da divisão', r.adopted > 15 && S.list(old).some(x => S.info(old, x).openings.some(o => o.inst)) && S.rooms(old)[0].name === 'Sala', JSON.stringify(r));
}
// ---- 10. projetos antigos
const wallVol = m => volume(m, m.f.filter(f => !(f.o.every(i => near(m.v[i][1], 0, 1e-9)) && K.faceNormal(m, f)[1] > 0.5)));
const bbox = m => K.geoBox(m.v), look = m => { const c = {}; m.f.forEach(f => { const n = K.faceNormal(m, f), k = f.c + n.map(x => Math.round(x * 100) / 100 + 0); c[k] = (c[k] || 0) + faceArea(m, f); }); return c; }, same = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => near(a[k] || 0, b[k] || 0, 1e-3));
const adoptOk = (name, m, opt = {}) => { const v = wallVol(m), b = J(bbox(m)), l = look(m), r = S.adopt(m); t(name + ': reconhecida', r.ok && r.adopted > 0 && !(r.skipped || []).length, JSON.stringify(r)); t(name + ': sem mudança visível', near(v, wallVol(m), 1e-4) && b === J(bbox(m)) && same(l, look(m)), v + ' ' + wallVol(m)); ok(name, m); return r; };
for (const k of Object.keys(OLD)) {
  const m = oldPlan(k); if (k === 'moradia') { m.f.find(f => Math.abs(K.faceNormal(m, f)[1]) < 0.1).c = '#aa0000'; }
  const p = OLD[k], hw = p.w / 2, hd = p.d / 2, op = [oldOpening(m, [hw - 0.8, 0, -hd - 0.25], [0, 0, -1]), oldOpening(m, [-hw - 0.25, 0, -hd + 1.2], [-1, 0, 0], 1.2, 1.1, 0.9), oldOpening(m, [-hw + 1, 0, hd], [0, 0, -1], 0.6, 0.6, 1.4)];
  t(k + ' antiga: vãos abertos', op.every(x => x.ok), JSON.stringify(op)); adoptOk(k + ' antiga', m);
  t(k + ': os vãos têm peça', S.list(m).flatMap(id => S.info(m, id).openings).filter(o => o.inst).length === 3);
  const j = J(m); t(k + ': adotar outra vez não faz nada', S.adopt(m).adopted === 0 && J(m) === j);
  const w = S.list(m).find(id => S.info(m, id).openings.length && S.info(m, id).openings[0].kind === 'porta'), r = S.move(m, w, S.info(m, w).nL[2] < 0 ? 0.5 : -0.5); t(k + ': depois de adotar edita-se', r.ok, r.reason); ok(k + ' editada', m);
}
{
  const m = K.migrate(v032()); adoptOk('projeto da 0.3.2', m);
  const f = K.create(); K.walls(f, [[0, 0, 0], [4, 0, 0]], {thickness: 0.2, height: 2.5}); adoptOk('parede solta antiga', f);
  const g = K.create(); K.walls(g, [[0, 0, 0], [5, 0, 0], [5, 0, -3], [8, 0, -6]], {thickness: 0.2, height: 2.5, align: 'left'}); adoptOk('linha aberta antiga', g);
  const h = K.create(), c = 6 * Math.SQRT1_2; K.walls(h, [[0, 0, 0], [c, 0, -c], [0, 0, -2 * c], [-c, 0, -c]], {thickness: 0.2, height: 2.5, closed: true}); adoptOk('rodada 45°', h);
  const b = K.create(); K.walls(b, [[0, 0, 0], [6, 0, 0], [6, 0, -5], [0, 0, -5]], {closed: true}); K.walls(b, [[3, 0, 0], [3, 0, -5]], {thickness: 0.1, height: 1.2}); adoptOk('muro baixo antigo', b);
  // o que não é parede fica igual
  const u = K.create(); K.addLines(u, [[0, 0, 0], [2, 0, 0], [2, 0, 2], [0, 0, 2]], true, {hint: [0, 1, 0]}); K.pushPull(u, 0, 1); const j = J(u); t('um bloco não é parede: byte a byte igual', S.adopt(u).adopted === 0 && J(u) === j);
  const z = oldPlan('t1'), k = z.f.findIndex(q => Math.abs(K.faceNormal(z, q)[0]) > 0.9 && faceArea(z, q) > 5); const fr = K.faceFrame(z, k); K.addLines(z, [fr.to3(1, 1), fr.to3(2, 1), fr.to3(2, 2), fr.to3(1, 2)], true, {hint: fr.n}); const jz = J(z); t('parede com desenho por cima não se adota', S.adopt(z).adopted === 0 && J(z) === jz);
}
// ---- 11. grafos ao acaso
{
  let edits = 0, fails = 0, bad = []; const SEEDS = +process.env.SW_SEEDS || 160;
  for (let seed = 1; seed <= SEEDS && bad.length < 5; seed++) {
    const r = rng(seed * 7919), m = K.create(), free = seed % 2, n = k => Math.floor(r() * k), pt = () => free ? [+(r() * 8).toFixed(3), +(r() * 8).toFixed(3)] : [n(17) / 2, n(17) / 2];
    for (let k = 0; k < 25; k++) {
      const ids = S.list(m), id = ids[n(ids.length)], c = r(), j = J(m); let q, what;
      if (c < 0.4 || !ids.length) { const a = pt(), b = pt(); if (!free) b[n(2)] = a[0]; what = 'add'; q = S.add(m, a, b, {t: [0.1, 0.15, 0.25][n(3)], h: [2.7, 2.7, 1.2][n(3)], al: ['center', 'center', 'left', 'right'][n(4)]}); }
      else if (c < 0.55) { what = 'move'; q = S.move(m, id, r() * 2 - 1, {solo: r() < 0.3}); }
      else if (c < 0.62) { what = 'moveNode'; const N = Object.keys(m.w.n), z = N[n(N.length)]; q = S.moveNode(m, z, [m.w.n[z][0] + r() - 0.5, m.w.n[z][1] + r() - 0.5]); }
      else if (c < 0.7) { what = 'setLength'; const len = 0.5 + r() * 5, ms = ['axis', 'L', 'R'][n(3)]; q = S.setLength(m, id, len, {fixed: r() < 0.5 ? 'a' : 'b', measure: ms}); }
      else if (c < 0.75) { what = 'set'; q = S.set(m, r() < 0.5 ? id : 'all', {t: [0.1, 0.15, 0.2][n(3)]}); }
      else if (c < 0.82) { what = 'remove'; q = S.remove(m, id); }
      else if (c < 0.87) { what = 'split'; q = S.split(m, id, r() * 3); }
      else if (c < 0.9) { what = 'duplicate'; q = S.duplicate(m, id, r() * 2 - 1); }
      else { what = 'vão'; const w = r() < 0.5; q = putOpening(m, id, r() * 4, r() < 0.5 ? 'L' : 'R', 0.8, w ? 1 : 2, w ? 0.9 : 0); }
      edits++; const p = [];
      if (!q.ok) { fails++; if (!q.reason || q.error) p.push('erro interno ' + q.error); if (what !== 'vão' && J(m) !== j) p.push('não atómico'); }
      p.push(...problems(m)); if (p.length) { bad.push(`semente ${seed} passo ${k} ${what}: ${p.join(' | ')}`); break; }
    }
    // o meio de cada troço está dentro do sólido (prova independente do gerador)
    S.list(m).forEach(id => { const q = S.info(m, id), d = q.len * (0.35 + 0.3 * r()); if (q.len < 1 || q.openings.some(o => d > o.d - 0.01 && d < o.d + o.w + 0.01)) return; const f = (q.al === 'center' ? -0.5 : q.al === 'left' ? 0 : -1) + 0.05 + 0.9 * r(), x = [q.a[0] + q.dir[0] * d + q.nL[0] * f * q.t, q.h / 2, q.a[1] + q.dir[2] * d + q.nL[2] * f * q.t]; if (inSolid(m, x) !== 1) bad.push(`semente ${seed}: ponto fora do sólido em ${id}`); });
  }
  t(`${SEEDS} grafos ao acaso, ${edits} edições (${fails} recusadas): fechados, planos, etiquetados, atómicos`, !bad.length, bad.join('\n  '));
  // em quadrícula o volume é exato: conta-se por células
  let vb = 0; for (let seed = 1; seed <= 60; seed++) {
    const r = rng(seed), m = K.create(), G = new Set(), W = []; for (let k = 0; k < 8; k++) { const a = [Math.floor(r() * 9), Math.floor(r() * 9)], b = a.slice(); b[k % 2] = Math.floor(r() * 9); if (a[0] === b[0] && a[1] === b[1]) continue; if (S.add(m, a, b, {t: 0.2, h: 2}).ok) W.push([a, b]); }
    // cada parede tapa o eixo ± 0,1; os cantos em L ficam cheios, as pontas soltas acabam no nó
    const deg = {}; S.list(m).forEach(id => { const q = S.info(m, id); [[q.na, q.dir, 1], [q.nb, q.dir, -1]].forEach(([k, d, s]) => (deg[k] = deg[k] || []).push(Math.round(d[0] * s) + ',' + Math.round(d[2] * s))); let e = q.len; e -= 0; G.add(id); });
    let v = 0; S.list(m).forEach(id => { v += S.info(m, id).len * 0.2; }); Object.values(deg).forEach(l => { const s = new Set(l), hz = s.has('1,0') || s.has('-1,0'), vt = s.has('0,1') || s.has('0,-1'); if (!hz || !vt) return; v -= l.length * 0.1 * 0.2; v += 0.04; });
    if (!near(volume(m, wallFaces(m)), v * 2, 1e-6) || problems(m).length) vb++;
  }
  t('60 plantas em quadrícula: volume exato', vb === 0, vb);
}
// ---- 12. velocidade (moradia com 10 vãos; a interface pré-visualiza a arrastar)
{
  const m = P.plan('moradia').model; let n = 0; for (const id of S.list(m)) { const q = S.info(m, id); if (q.len > 1.6 && n < 10 && putOpening(m, id, q.len / 2, 'L', 0.8, n % 2 ? 1.1 : 2, n % 2 ? 0.9 : 0).ok) n++; }
  t('moradia com 10 vãos', n === 10); ok('moradia', m); const id = S.list(m).find(i => S.info(m, i).openings.length && S.info(m, i).t < 0.2), T = [], src = J(m);
  // tempo de processador (não de relógio): a máquina de testes pode estar ocupada com outras coisas
  let cpu = 0; for (let k = 1; k <= 160; k++) { const c = JSON.parse(src), t0 = process.cpuUsage(), h0 = process.hrtime.bigint(), r = S.move(c, id, k * 0.002), u = process.cpuUsage(t0); T.push(Number(process.hrtime.bigint() - h0) / 1e6); if (k > 40) cpu += (u.user + u.system) / 1000; if (!r.ok) t('mover na moradia', false, r.reason); }
  const l = T.slice(40).sort((a, b) => a - b), md = Math.min(cpu / 120, l[l.length >> 1]); t(`mover uma divisória com porta: ${md.toFixed(1)} ms < 8 ms (melhor ${l[0].toFixed(1)} ms, a 1.ª vez ${T[0].toFixed(0)} ms)`, md < 8);
}
done();
