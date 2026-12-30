// v0.6 «Luz»: sol, volume de luz e catálogo de materiais (sem browser)
const S = require('../../src/render/sky.js'), V = require('../../src/render/lightvol.js'), M = require('../../src/render/materials.js');
let ok = 0, bad = 0; const t = (n, c, x) => { if (c) ok++; else { bad++; console.log('FAIL', n, x === undefined ? '' : JSON.stringify(x)); } };
const LIS = {lat: 38.72, lon: -9.14}, near = (a, b, e) => Math.abs(a - b) <= e;
// nascer e pôr do sol em Lisboa (IPMA/USNO, ±4 min)
[[172, 6 + 12 / 60, 21 + 5 / 60], [355, 7 + 51 / 60, 17 + 19 / 60]].forEach(([d, r, s]) => { const x = S.times(d, LIS.lat, LIS.lon); t('nascer ' + d, near(x.rise, r, .09), x); t('pôr ' + d, near(x.set, s, .09), x); });
let p = S.sun(Object.assign({day: 172, hour: 13.62, north: 0}, LIS)); t('meio-dia de junho a 74,7°', near(p.el, 74.7, .4), p); t('a sul: +Z', p.dir[2] > 0 && Math.abs(p.dir[0]) < .05, p.dir);
p = S.sun(Object.assign({day: 80, hour: 8, north: 0}, LIS)); t('de manhã vem de leste (+X)', p.dir[0] > .8, p.dir); const q = S.sun(Object.assign({day: 80, hour: 8, north: 90}, LIS)); t('norte a 90° roda o sol', near(q.dir[0], -p.dir[2], 1e-6) && near(q.dir[2], p.dir[0], 1e-6), [p.dir, q.dir]);
t('noite sem sol', S.look(-14).sunI === 0 && S.look(-14).night === 1 && S.look(40).night === 0);
// sala 5 × 4 × 2,7 m com teto e uma janela a norte
const T = [], quad = (a, b, c, d, al) => T.push({p: [...a, ...b, ...c], a: al}, {p: [...a, ...c, ...d], a: al});
const box = (x0, y0, z0, x1, y1, z1, al = [.8, .78, .74]) => { quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], al); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], al); quad([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], al); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], al); quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], al); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], al); };
box(-2.75, 0, -2.25, -1, 2.7, -2); box(1, 0, -2.25, 2.75, 2.7, -2); box(-1, 0, -2.25, 1, .8, -2); box(-1, 2.2, -2.25, 1, 2.7, -2); box(-2.75, 0, 2, 2.75, 2.7, 2.25); box(-2.75, 0, -2, -2.5, 2.7, 2); box(2.5, 0, -2, 2.75, 2.7, 2); box(-2.75, 2.7, -2.25, 2.75, 2.95, 2.25); quad([-2.5, 0, -2], [-2.5, 0, 2], [2.5, 0, 2], [2.5, 0, -2], [.5, .35, .2]);
const solve = (tr, lamps, L) => { const g = V.voxelize(tr, {min: [-2.75, 0, -2.25], max: [2.75, 2.95, 2.25]}), sd = [.3, .64, .7], N = 36, sky = []; V.dirsOf(N).forEach(d => sky.push(...(d[1] > 0 ? S.radiance(L, sd, ...d) : [.12, .14, .07]))); const r = V.solveSync(g, {sky, below: [.12, .14, .07], sun: sd, sunE: L.sunCol.map(c => c * L.sunI), dirs: N, bounces: 2, lamps}); return {g, r, at: (x, y, z) => { const i = Math.floor((x - g.min[0]) / g.cell), j = Math.floor((y - g.min[1]) / g.cell), k = Math.floor((z - g.min[2]) / g.cell), o = (i + g.n[0] * (j + g.n[1] * k)) * 4; return r.lum[o + 3] < .5 ? null : r.lum[o] * .2126 + r.lum[o + 1] * .7152 + r.lum[o + 2] * .0722; }}; };
const day = solve(T, [], S.look(40)), out = day.at(0, 1.5, -2.7), w1 = day.at(0, 1.2, -1.5), w2 = day.at(0, 1.2, 1.5), c = day.at(-2.1, .5, -1.7);
t('fora é muito mais claro', out > w1 * 3, [out, w1]); t('junto à janela é mais claro do que ao fundo', w1 > w2 * 1.8, [w1, w2]); t('o fundo recebe ressalto (não fica preto)', w2 > out * .01, w2); t('o canto ao lado da janela é mais escuro', c < w1, [c, w1]);
const closed = solve(T.concat((() => { const k = T.length; box(-1, .8, -2.25, 1, 2.2, -2); return T.splice(k); })()), [], S.look(40)); t('sala fechada não deixa entrar luz', closed.at(0, 1.2, 0) < 1e-4, closed.at(0, 1.2, 0));
const nig = solve(T, [{p: [0, 2, 0], c: [3, 2.4, 1.6], range: 7, vol: 1}], S.look(-14)); t('o candeeiro ilumina a sala', nig.at(0, 1.2, 1) > .05, nig.at(0, 1.2, 1));
const nn = solve(T, [], S.look(-14)), leak = nig.at(0, 1.2, 2.55) - nn.at(0, 1.2, 2.55), inr = nig.at(0, 1.2, 1.5) - nn.at(0, 1.2, 1.5); t('e não atravessa a parede', leak < inr * .05, [leak, inr]);
t('sem NaN', !day.r.lum.some(x => !isFinite(x)) && !nig.r.lum.some(x => !isFinite(x)));
// catálogo
t('ids únicos', new Set(M.ids).size === M.ids.length); t('campos', M.LIST.every(m => m.name && /^#[0-9a-f]{6}$/.test(m.color) && m.pattern && m.tile.length === 2 && M.CATS.some(k => k.id === m.cat)));
const L0 = require('../../src/library/library.js').materials.map(m => m.id); t('todos os materiais antigos têm versão realista', L0.every(M.has), L0.filter(i => !M.has(i)));
console.log(`${ok} passaram, ${bad} falharam`); process.exit(bad ? 1 : 0);
