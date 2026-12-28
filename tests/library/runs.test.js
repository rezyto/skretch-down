// Mobília v2 F3: corridas de módulos (cozinha linear, L, U, ilha; roupeiro; estante) presas às paredes
const assert = require('assert');
const K = require('../../src/kernel/openings.js');
const F = require('../../src/library/furn2.js'), R = require('../../src/library/runs.js'), M = require('../../src/library/furn-materials.js');
let ok = 0, bad = 0;
const t = (name, fn) => { try { fn(); ok++; console.log('PASS', name); } catch (e) { bad++; console.log('FAIL', name, e && e.message); } };
const near = (a, b, e) => assert(Math.abs(a - b) < (e || 1e-6), a + ' ≠ ' + b);
const FIVE = () => [{type: 'coluna-frigo', w: 0.6}, {type: 'gav-3', w: 0.4}, {type: 'lava', w: 0.8}, {type: 'maquina-loica', w: 0.6}, {type: 'placa-forno', w: 0.6}];
// divisão de 3,00 × 2,50 (interior), paredes de 15 cm, pé-direito 2,60
function room(w = 3, d = 2.5) { const m = K.create(); K.walls(m, [[0, 0, 0], [w, 0, 0], [w, 0, -d], [0, 0, -d]], {thickness: 0.15, height: 2.6, align: 'outside', closed: true}); return m; }
const wall = (m, nx, nz) => R.walls(m).find(w => w.inside && Math.abs(w.n[0] - nx) < 1e-6 && Math.abs(w.n[2] - nz) < 1e-6);
const north = m => wall(m, 0, 1);   // a face olha para +Z: parede do lado −Z
const world = (T, p) => [T[0] * p[0] + T[4] * p[1] + T[8] * p[2] + T[12], T[1] * p[0] + T[5] * p[1] + T[9] * p[2] + T[13], T[2] * p[0] + T[6] * p[1] + T[10] * p[2] + T[14]];
function wbox(T, b) { const pts = []; for (const x of [b[0][0], b[1][0]]) for (const y of [b[0][1], b[1][1]]) for (const z of [b[0][2], b[1][2]]) pts.push(world(T, [x, y, z])); const mn = [0, 1, 2].map(k => Math.min(...pts.map(p => p[k]))), mx = [0, 1, 2].map(k => Math.max(...pts.map(p => p[k]))); return [mn, mx]; }
const overlapVol = (a, b) => [0, 1, 2].reduce((s, k) => s * Math.max(0, Math.min(a[1][k], b[1][k]) - Math.max(a[0][k], b[0][k])), 1);

t('ajuste: 5 módulos numa parede de 3,00 m ficam exatos, sem remate', () => {
  const r = R.template({type: 'cozinha'}, {modules: FIVE()}, {L: 3});
  assert.strictEqual(r.layout.fit.state, 'exato'); near(r.layout.fit.total, 3); assert(!r.layout.list.some(m => m.auto));
  near(r.layout.list[r.layout.list.length - 1].x1, 3);
});
t('ajuste: folga ≤ 15 cm → remate automático junto à parede; maior → aviso com módulo que cabe; a mais → aviso', () => {
  const a = R.template({type: 'cozinha'}, {modules: FIVE()}, {L: 3.1});
  assert.strictEqual(a.layout.fit.state, 'remate'); const f = a.layout.list[a.layout.list.length - 1]; assert.strictEqual(f.type, 'filler'); near(f.w, 0.1);
  const b = R.template({type: 'cozinha'}, {modules: FIVE().slice(1)}, {L: 3});
  assert.strictEqual(b.layout.fit.state, 'folga'); near(b.layout.fit.suggest, 0.6); assert(b.warnings[0].msg.startsWith('Faltam 0,60 m'));
  const c = R.template({type: 'cozinha'}, {modules: FIVE().concat([{type: 'base-1p', w: 0.3}])}, {L: 3});
  assert.strictEqual(c.layout.fit.state, 'excesso'); assert(c.warnings.some(w => w.k === 'excesso')); assert(c.layout.list[5].over);
  // topo livre à direita: o remate vai para o lado da parede (esquerda); remate alto ao lado de uma coluna
  const d = R.template({type: 'cozinha'}, {modules: FIVE()}, {L: 3.08, ends: {left: 'parede', right: 'livre'}});
  assert.strictEqual(d.layout.list[0].type, 'filler-tall'); near(d.layout.list[0].w, 0.08);
});
t('bancada: contínua, partida na coluna, com recortes da cuba e da placa, 90 cm e saliência de 2 cm', () => {
  const r = R.template({type: 'cozinha'}, {modules: FIVE()}, {L: 3}); const res = F.build(r.tpl, {});
  const tops = res.parts.filter(p => p.role === 'tampo'); assert.strictEqual(tops.length, 1);
  near(tops[0].box[0][0], -1.5 + 0.6); near(tops[0].box[1][0], 1.5); near(tops[0].box[1][1], 0.90); near(tops[0].box[1][2], 0.32);
  const top = res.geo.f.slice(tops[0].f0, tops[0].f1).find(f => f.o.every(i => Math.abs(res.geo.v[i][1] - 0.9) < 1e-9));
  assert.strictEqual(top.h.length, 2, 'dois recortes (cuba + placa)');
  // centro da cuba (módulo 3: x de 1,00 a 1,80 → −0,10) e centro da placa ficam abertos
  const holes = top.h.map(L => { const P = L.map(i => res.geo.v[i]); return [Math.min(...P.map(p => p[0])), Math.max(...P.map(p => p[0]))]; });
  const sink = R.sinkDims(0.8, 1); assert(holes.some(h => h[0] <= -0.1 + sink.b0 + 1e-6 && h[1] >= -0.1 + sink.b1 - 1e-6), 'recorte da cuba');
  assert(holes.some(h => h[0] < 1.2 && h[1] > 1.2), 'recorte da placa');
  // cuba e placa dentro dos recortes
  assert(res.parts.some(p => p.key.includes('lavatorio/cuba/fundo') && p.box[1][1] < 0.9 - 0.1));
});
t('exaustor a ≥ 65 cm da placa, sem superior à frente; fita LED por baixo dos superiores', () => {
  const res = F.build(R.template({type: 'cozinha'}, {modules: FIVE()}, {L: 3}).tpl, {});
  const hood = res.parts.find(p => p.id === 'campanula'), hob = res.parts.find(p => p.id === 'vidroP');
  assert(hood.box[0][1] - hob.box[1][1] >= 0.65 - 0.006, 'distância ' + (hood.box[0][1] - hob.box[1][1]));
  assert(!res.parts.some(p => p.key.startsWith('w4/corpoS')), 'sem armário por cima da placa');
  assert(!res.parts.some(p => p.key.startsWith('w0/')), 'sem superior por cima da coluna');
  assert(res.parts.filter(p => p.role === 'luz' && p.id.startsWith('led')).length === 3);
  const wu = res.parts.find(p => p.key === 'w1/corpoS'); near(wu.box[0][1], 1.45); near(wu.box[1][1], 2.17);
  near(res.parts.find(p => p.key === 'm0/corpo').box[1][1], 2.17);
});
t('sem sobreposições: corpos, bancada e rodapé não se atravessam', () => {
  const res = F.build(R.template({type: 'cozinha', auto: {salpico: 'total'}}, {modules: FIVE()}, {L: 3.1}).tpl, {});
  const bodies = res.parts.filter(p => /^m\d+\/(corpo|maquina)$/.test(p.key) || p.key.endsWith('remate'));
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) assert(overlapVol(bodies[i].box, bodies[j].box) < 1e-6, bodies[i].key + ' × ' + bodies[j].key);
  const top = res.parts.find(p => p.role === 'tampo');
  bodies.forEach(b => assert(overlapVol(b.box, top.box) < 1e-6, b.key + ' × bancada'));
  res.parts.filter(p => p.role === 'rodape').forEach(r => bodies.forEach(b => assert(overlapVol(b.box, r.box) < 1e-6)));
});
t('todos os módulos, larguras e puxadores geram sem NaN e com a largura pedida', () => {
  for (const ty of Object.keys(R.MOD)) for (const w of R.MOD[ty].widths) for (const pux of ['barra', 'botao', 'gola']) {
    const res = F.build(R.moduleTpl(ty, w, {wall: true}), {pux});
    assert(res.geo.v.every(p => p.every(Number.isFinite)), ty);
    if (!R.MOD[ty].appliance) near(res.dims.w, w, 0.002);
  }
  for (const wt of Object.keys(R.WALL)) { const res = F.build(R.moduleTpl('base-2p', 0.8, {wall: true, mod: {wall: wt}}), {}); assert(res.geo.v.every(p => p.every(Number.isFinite)), wt); }
  assert(Object.keys(R.MOD).length + Object.keys(R.WALL).length - 2 >= 24, '24 módulos de cozinha');
});
t('materiais: todas as ranhuras das corridas existem na biblioteca', () => {
  for (const k in R.DEF_SLOTS) for (const s in R.DEF_SLOTS[k]) assert(M.LIB[R.DEF_SLOTS[k][s].mat], k + ':' + s);
});
t('parede: âncora, nome, comprimento, vizinhas em canto e faces exteriores excluídas', () => {
  const m = room(), w = north(m);
  assert(w && w.inside); near(w.L, 3); assert.strictEqual(w.name, 'Parede norte');
  assert(R.walls(m).filter(x => !x.inside).length === 4);
  const nb = R.neighbors(m, w.anchor); assert(nb.left && nb.right);
  near(nb.right.n[0], -1); near(nb.left.n[0], 1);
});
t('cozinha na casa: costas encostadas à parede, frente para dentro, um passo e reedição no mesmo sítio', () => {
  const m = room(), w = north(m);
  const r = R.apply(m, K, {type: 'cozinha', runs: [{role: 'main', anchor: w.anchor, modules: FIVE()}]});
  assert.strictEqual(r.ids.length, 1); const it = m.inst.find(i => i.id === r.ids[0]), d = m.defs[it.def];
  assert(d.run && d.run.kid === 'k1' && d.v === 2 && d.parts.length > 40 && d.gen === 'run');
  const b = wbox(it.T, d.box); near(b[0][2], -2.5, 1e-6); near(b[0][0], 0); near(b[1][0], 3);
  const j = JSON.stringify(m); assert.deepStrictEqual(R.refresh(m, K), []); assert.strictEqual(JSON.stringify(m), j, 'refresh sem mudanças não mexe no modelo');
  // reeditar: troca módulos, mantém instância e definição
  const spec = R.kitchens(m).k1.spec; spec.runs[0].modules[1] = {type: 'gav-4', w: 0.4};
  const r2 = R.apply(m, K, spec, 'k1'); assert.deepStrictEqual(r2.ids, r.ids); assert.strictEqual(m.inst.length, 1);
  assert(m.defs[it.def].parts.some(p => p[0].startsWith('m1/gaveta#3')));
});
t('janelas: sem superiores à frente da janela; coluna que tapa a janela avisa; porta à frente avisa', () => {
  const m = room(), w = north(m);
  // janela de 1,00 × 1,00 a 1,10 m do chão, entre 1,00 e 2,00 m da ponta esquerda
  const fr = R.frameOf(m, w.fi); const cut = K.cutOpening(m, w.fi, {u0: 1.0, v0: 1.1, w: 1.0, h: 1.0}, 'through'); assert(cut.ok, cut.reason);
  const env = R.wallEnv(m, w.anchor); assert.strictEqual(env.openings.length, 1); assert.strictEqual(env.openings[0].kind, 'janela'); near(env.openings[0].u0, 1.0); assert(fr);
  const r = R.realize(m, {type: 'cozinha', runs: [{role: 'main', anchor: w.anchor, modules: FIVE()}]})[0];
  const ups = r.res.parts.filter(p => /^w\d+\/corpoS$/.test(p.key));
  ups.forEach(p => assert(p.box[1][0] + 1.5 <= 1.0 + 0.011 || p.box[0][0] + 1.5 >= 2.0 - 0.011, 'superior à frente da janela: ' + p.key));
  assert(r.notes.some(n => n.k === 'janela-sup'));
  const r2 = R.realize(m, {type: 'cozinha', runs: [{role: 'main', anchor: w.anchor, modules: [{type: 'gav-3', w: 1.2}, {type: 'coluna-frigo', w: 0.6}, {type: 'base-2p', w: 1.2}]}]})[0];
  assert(r2.warnings.some(x => x.k === 'janela' && /tapa a janela/.test(x.msg)));
  // porta (entalhe a partir do chão) na parede este
  const e = wall(m, -1, 0); const c2 = K.cutOpening(m, e.fi, {u0: 1.2, v0: 0, w: 0.8, h: 2.0}, 'through'); assert(c2.ok, c2.reason);
  const ee = R.wallEnv(m, e.anchor); assert(ee.openings.some(o => o.kind === 'porta' && Math.abs(o.u0 - 1.2) < 0.011));
  const r3 = R.realize(m, {type: 'cozinha', runs: [{role: 'main', anchor: ee.anchor, modules: [{type: 'gav-3', w: 0.6}, {type: 'base-2p', w: 0.8}, {type: 'base-2p', w: 0.8}]}]})[0];
  assert(r3.warnings.some(x => x.k === 'porta'));
});
t('cozinha em L: canto cego no corredor principal, lateral reserva 60 cm + remate, sem sobreposições', () => {
  const m = room(3, 2.5), w = north(m), nb = R.neighbors(m, w.anchor);
  const spec = {type: 'cozinha', runs: [
    {role: 'main', anchor: w.anchor, modules: [{type: 'coluna-frigo', w: 0.6}, {type: 'lava', w: 0.8}, {type: 'gav-3', w: 0.5}, {type: 'canto', w: 1.1}]},
    {role: 'right', anchor: nb.right, modules: [{type: 'placa-forno', w: 0.6}, {type: 'base-2p', w: 0.8}]}]};
  const b = R.realize(m, spec);
  assert(!b[0].warnings.some(x => x.k === 'canto'), 'com canto não avisa');
  const lr = b[1].layout; near(lr.start, 0.6); assert.strictEqual(lr.list[0].type, 'filler'); near(lr.list[0].w, 0.05); near(lr.list[1].x0, 0.65);
  // corpos das duas corridas, no mundo, não se cruzam
  const bodies = [].concat(...b.map(r => r.res.parts.filter(p => /^m\d+\/corpo$/.test(p.key)).map(p => ({k: r.i + ':' + p.key, b: wbox(r.T, p.box)}))));
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) assert(overlapVol(bodies[i].b, bodies[j].b) < 1e-6, bodies[i].k + ' × ' + bodies[j].k);
  // bancadas: topo a topo (a lateral começa na frente da principal)
  const tops = b.map(r => wbox(r.T, r.res.parts.find(p => p.role === 'tampo').box));
  assert(overlapVol(tops[0], tops[1]) < 1e-6); near(Math.max(tops[1][0][2], tops[1][0][2]), -2.5 + 0.62, 1e-6);
  // sem canto: aviso
  const s2 = JSON.parse(JSON.stringify(spec)); s2.runs[0].modules.pop(); s2.runs[0].modules.push({type: 'base-2p', w: 0.8});
  assert(R.realize(m, s2)[0].warnings.some(x => x.k === 'canto'));
});
t('cozinha em U e ilha: três corridas + ilha à frente, com corredor de 1,10 m', () => {
  const m = room(3.4, 3.6), w = north(m), nb = R.neighbors(m, w.anchor);
  const spec = {type: 'cozinha', runs: [
    {role: 'main', anchor: w.anchor, modules: [{type: 'canto', w: 1.1}, {type: 'lava', w: 1.2}, {type: 'canto', w: 1.1}]},
    {role: 'left', anchor: nb.left, modules: [{type: 'coluna-frigo', w: 0.6}, {type: 'gav-3', w: 0.6}]},
    {role: 'right', anchor: nb.right, modules: [{type: 'placa-forno', w: 0.6}, {type: 'gav-3', w: 0.6}]},
    {role: 'ilha', L: 1.8, modules: [{type: 'base-2p', w: 0.9}, {type: 'gav-3', w: 0.9}]}]};
  const b = R.realize(m, spec);
  assert.strictEqual(b.length, 4); near(b[1].layout.end, 3.6 - 0.6);
  const isl = b[3]; assert(isl.res.parts.some(p => p.id === 'costasI')); assert(!isl.res.parts.some(p => /^w\d/.test(p.key)));
  const ib = wbox(isl.T, isl.res.parts.find(p => p.role === 'tampo').box), mb = wbox(b[0].T, b[0].res.parts.find(p => p.role === 'tampo').box);
  near(ib[0][2] - mb[1][2], 1.10, 1e-6);   // corredor entre bancadas
  near((ib[0][0] + ib[1][0]) / 2, 1.7, 1e-6);   // centrada na parede
  near(ib[1][2] - ib[0][2], 0.6 + 0.02 + 0.3, 1e-6);   // balanço de 30 cm para bancos
});
t('parede esticada: a corrida volta a calcular-se, mantém a ordem, avisa da folga; a ilha acompanha', () => {
  const m = room(), w = north(m);
  R.apply(m, K, {type: 'cozinha', runs: [{role: 'main', anchor: w.anchor, modules: FIVE()}, {role: 'ilha', L: 1.2, modules: [{type: 'gav-3', w: 0.6}, {type: 'gav-3', w: 0.6}]}]});
  const vis = m.v.map((p, i) => (p[0] > 2.99 ? i : -1)).filter(i => i >= 0); K.moveVerts(m, vis, [0.5, 0, 0]);
  const ch = R.refresh(m, K); assert.strictEqual(ch.length, 1); assert(ch[0].warnings.some(x => x.k === 'folga'));
  const s = R.kitchens(m).k1; near(s.spec.runs[0].L, 3.5);
  assert.deepStrictEqual(s.spec.runs[0].modules.map(x => x.type), FIVE().map(x => x.type));
  near(s.insts[0].T[12], 1.75); near(s.insts[1].T[12], 1.75);
  // de novo sem mudanças: nada
  assert.deepStrictEqual(R.refresh(m, K), []);
  // encolher para 3,08: remate de 8 cm
  K.moveVerts(m, m.v.map((p, i) => (p[0] > 3.49 ? i : -1)).filter(i => i >= 0), [-0.42, 0, 0]); R.refresh(m, K);
  const l = R.realize(m, R.kitchens(m).k1.spec)[0].layout; assert.strictEqual(l.fit.state, 'remate'); near(l.fit.fill, 0.08);
});
t('canto ocupado: um roupeiro na parede ao lado da cozinha reserva o fundo da cozinha', () => {
  const m = room(), w = north(m);
  R.apply(m, K, {type: 'cozinha', runs: [{role: 'main', anchor: w.anchor, modules: FIVE()}]});
  const west = wall(m, 1, 0), occ = R.occupied(m, west.anchor, [], 0.62);
  assert.strictEqual(occ.reserve[0] + occ.reserve[1] > 0.6 && occ.reserve[0] + occ.reserve[1] < 0.66, true, JSON.stringify(occ));
  const b = R.realize(m, {type: 'roupeiro', runs: [{role: 'main', anchor: west.anchor, reserve: occ.reserve, modules: R.preset('roupeiro', west.L - 0.65)}]})[0];
  const wb = wbox(b.T, b.res.dims.box), kb = wbox(m.inst[0].T, m.defs[m.inst[0].def].box);
  assert(overlapVol(wb, kb) < 1e-6, 'roupeiro não entra na cozinha');
});
t('roupeiro: laterais partilhadas, interior por coluna, avisos de cabide, gavetas e fundo', () => {
  const run = {modules: [{type: 'corpo', w: 1.0, int: 'cabide'}, {type: 'corpo', w: 0.5, int: 'gavetas', nG: 3}, {type: 'corpo', w: 1.0, int: 'cabide2'}]};
  const r = R.template({type: 'roupeiro'}, run, {L: 2.5, ceil: 2.6}); const res = F.build(r.tpl, {});
  assert.strictEqual(res.parts.filter(p => /^lat\d+$/.test(p.key)).length, 4, '4 laterais para 3 corpos');
  assert(r.notes.some(n => /Coluna A: 1,\d\d m livres/.test(n.msg)));
  assert.strictEqual(res.parts.filter(p => p.role === 'porta').length, 5);
  const low = R.template({type: 'roupeiro', opts: {H: 2.01, D: 0.5}}, {modules: [{type: 'corpo', w: 1.0, int: 'cabide2'}, {type: 'corpo', w: 1, int: 'gavetas', nG: 7}]}, {L: 2, ceil: 2.6});
  assert(low.warnings.some(x => x.k === 'cabide2')); assert(low.warnings.some(x => x.k === 'gavetas')); assert(low.warnings.some(x => x.k === 'fundo'));
  const sl = F.build(R.template({type: 'roupeiro', auto: {portas: 'correr'}, opts: {H: 'teto'}}, run, {L: 2.5, ceil: 2.7}).tpl, {});
  assert.strictEqual(sl.parts.filter(p => p.id.startsWith('correr')).length, 3); near(sl.dims.h, 2.695, 1e-6);
  const hidden = F.build(r.tpl, {}, {hideRoles: ['porta', 'puxador']}); assert(!hidden.parts.some(p => p.role === 'porta'));
});
t('estante: montantes partilhados, prateleiras e base com portas/gavetas', () => {
  const r = R.template({type: 'estante'}, {modules: [{type: 'coluna', w: 0.8, nPr: 4, base: 'portas'}, {type: 'coluna', w: 0.8, nPr: 5, base: 'aberto'}, {type: 'coluna', w: 0.6, nPr: 3, base: 'gavetas'}]}, {L: 2.2});
  const res = F.build(r.tpl, {}); near(res.dims.w, 2.2); near(res.dims.h, 2.0);
  assert.strictEqual(res.parts.filter(p => /^mont\d+$/.test(p.key)).length, 4);
  assert.strictEqual(res.parts.filter(p => p.id.startsWith('prat')).length, 12);
});
t('desempenho: cozinha de 5 módulos gera em < 12 ms (média de 20)', () => {
  const spec = {type: 'cozinha'}, run = {modules: FIVE()};
  F.build(R.template(spec, run, {L: 3}).tpl, {});
  const t0 = process.hrtime.bigint(); for (let i = 0; i < 20; i++) F.build(R.template(spec, run, {L: 3}).tpl, {}); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 20;
  assert(ms < 12, ms.toFixed(2) + ' ms');
});
t('compatível com o protótipo: Kitchen.run com nomes antigos', () => {
  const k = R.run({L: 3.1, modules: [{type: 'coluna-frigo', w: 0.6}, {type: 'base-gavetas', w: 0.4}, {type: 'lava', w: 0.8}, {type: 'base-portas', w: 0.6}, {type: 'placa-forno', w: 0.6}]});
  assert(k.list.some(m => m.type === 'filler' && Math.abs(m.w - 0.1) < 1e-9)); assert.strictEqual(k.list[1].type, 'gav-3'); assert.strictEqual(k.list[3].type, 'base-2p');
});

t('editar módulo: as alterações por peça do editor (m0/…, p:m0/…) aplicam-se ao módulo certo da corrida; chaves perigosas ignoradas', () => {
  const one = R.moduleTpl('base-2p', 0.6, {});
  const r1 = F.build(one, {}); const door = r1.parts.find(p => p.key.startsWith('m0/') && p.role === 'porta'); assert(door, 'há porta no módulo');
  const pull = r1.parts.find(p => p.key.startsWith('m0/') && p.role === 'puxador'); assert(pull, 'há puxador');
  const ov = JSON.parse('{"' + door.key + '": {"slot": "p:' + door.key + '"}, "' + pull.key + '": {"hide": true}, "__proto__": {"hide": true}}');
  const mods = FIVE(); mods[3] = {type: 'base-2p', w: 0.6, ov, slots: JSON.parse('{"p:' + door.key + '": {"mat": "carvalho", "own": true, "label": "Porta"}, "__proto__": {"mat": "x"}}')};
  const r = R.template({type: 'cozinha'}, {modules: mods}, {L: 3});
  const k = r.layout.list.findIndex(m => m.type === 'base-2p'); assert.strictEqual(k, 3);
  const dk = door.key.replace(/^m0/, 'm' + k), pk = pull.key.replace(/^m0/, 'm' + k);
  assert.deepStrictEqual(r.ov[dk], {slot: 'p:' + dk}); assert(r.ov[pk].hide); assert.strictEqual(Object.getPrototypeOf(r.ov), Object.prototype); assert(!({}).hide);
  assert.strictEqual(r.tpl.slots['p:' + dk].mat, 'carvalho');
  const res = F.build(r.tpl, {}, {parts: r.ov});
  assert(!res.parts.some(p => p.key === pk), 'puxador escondido');
  const dp = res.parts.find(p => p.key === dk); assert(dp && res.slots[dp.slot].mat === 'carvalho', 'porta com material próprio');
  // os outros módulos não mudam
  const base = F.build(R.template({type: 'cozinha'}, {modules: FIVE()}, {L: 3}).tpl, {});
  assert.strictEqual(res.parts.filter(p => p.key.startsWith('m0/')).length, base.parts.filter(p => p.key.startsWith('m0/')).length);
});
t('corrida no modelo: mapa de peças com ranhura e veio, faces com material e cor plana (casa texturada)', () => {
  const m = room(); const spec = {type: 'cozinha', runs: [{role: 'main', anchor: north(m).anchor, modules: FIVE()}]};
  const KK = require('../../src/kernel/components.js');
  const r = R.apply(m, KK, spec); const d = m.defs[m.inst.find(i => i.id === r.ids[0]).def];
  assert(d.parts.every(p => p.length === 6 && typeof p[4] === 'string' && /^[xyz]$/.test(p[5])));
  assert(d.parts.some(p => p[4] === 'bancada')); assert(d.slots.bancada && d.slots.bancada.mat);
  assert(d.geo.f.every(f => typeof f.c === 'string' && typeof f.mat === 'string'));
  assert(!Object.values(d.slots).some(s => 'suggest' in s || 'sug' in s));
});
console.log(`\n${ok} passaram, ${bad} falharam`); if (bad) process.exitCode = 1;
