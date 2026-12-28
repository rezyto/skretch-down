// Testes do armazenamento de projetos (src/platform/store.js) com fake-indexeddb.
// Corre: node tests/platform/store.test.js
require('fake-indexeddb/auto');
const fs = require('fs');
const path = require('path');
const S = require('../../src/platform/store.js');
const K = require('../../src/kernel/kernel.js');

let ok = 0, bad = 0;
const t = (name, c, extra = '') => { if (c) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name, extra); } };
let dbn = 0;
const fresh = () => S.open({name: 'teste-' + (++dbn)});
function fakeLS(init = {}) {
  const m = new Map(Object.entries(init));
  return {getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), _m: m};
}
// um modelo v0.3 «real»: caixa com componentes, texto com a formatação que o JSON.stringify da app produz
function sampleModel() {
  const m = K.create();
  K.addLines(m, [[0, 0, 0], [4, 0, 0], [4, 0, 3], [0, 0, 3]], true);
  K.pushPull(m, 0, 2.7);
  m.meta.settings = {wallHeight: 2.7};
  m.inst = [{id: 'i1', def: 'd1', T: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1.5, 0, 2, 1]}];
  m.defs = {d1: {id: 'd1', name: 'Cadeira «olá» ção', v: [], e: [], f: []}};
  return m;
}

(async () => {
  /* ---- migração ---- */
  {
    const st = await fresh();
    t('abre a base', !!st);
    const text = JSON.stringify(sampleModel());
    const ls = fakeLS({'skretch.model.v3': text});
    const r = await S.migrate(st, ls, {statsOf: j => ({objects: JSON.parse(j).inst.length})});
    t('migração feita', r.status === 'done' && r.projectId, JSON.stringify(r));
    const list = await st.list();
    t('cria 1 projeto «A minha casa»', list.length === 1 && list[0].name === 'A minha casa');
    t('modelo igual byte a byte', (await st.head(r.projectId)) === text);
    t('estatísticas guardadas', list[0].stats && list[0].stats.objects === 1);
    const vs = await st.versions(r.projectId);
    t('versão de segurança com o original', vs.length === 1 && vs[0].kind === 'safety' && (await st.versionJson(vs[0].vid)) === text);
    t('chave antiga intacta', ls.getItem('skretch.model.v3') === text);
    t('lastOpen e mirrorHash', (await st.kvGet('lastOpen')) === r.projectId && (await st.kvGet('mirrorHash')) === S.hash(text));
    const r2 = await S.migrate(st, ls);
    t('corre só uma vez', r2.status === 'already' && (await st.list()).length === 1);
  }
  {
    // casa3d v2 diferente do v3 → projeto à parte; v1 igual ao v3 → ignorado
    const st = await fresh();
    const a = JSON.stringify(sampleModel()), b = JSON.stringify(K.create());
    const ls = fakeLS({'skretch.model.v3': a, 'casa3d.model.v2': b, 'casa3d.model.v1': a});
    const r = await S.migrate(st, ls);
    const list = await st.list();
    t('chaves antigas diferentes viram projetos', r.status === 'done' && list.length === 2 && list.some(p => p.name === 'Projeto antigo (casa3d v2)'), JSON.stringify(list.map(p => p.name)));
    t('nenhuma chave apagada', ls._m.size === 3);
  }
  {
    // só a chave mais antiga
    const st = await fresh();
    const a = JSON.stringify(sampleModel());
    const r = await S.migrate(st, fakeLS({'casa3d.model.v1': a}));
    t('migra a partir da casa3d v1', r.status === 'done' && (await st.head(r.projectId)) === a);
  }
  {
    // texto estragado: não cria nada, não marca nada além de «vazio»
    const st = await fresh();
    const ls = fakeLS({'skretch.model.v3': '{"v":[1,2'});
    const r = await S.migrate(st, ls);
    t('JSON estragado: sem projetos, chave intacta', r.status === 'empty' && (await st.list()).length === 0 && ls.getItem('skretch.model.v3') === '{"v":[1,2');
  }
  {
    // armazenamento vazio
    const st = await fresh();
    const r = await S.migrate(st, fakeLS());
    t('armazenamento vazio', r.status === 'empty' && (await st.list()).length === 0);
  }
  {
    // falha de escrita a meio: desfaz o que criou, não marca a migração e o modo antigo continua intacto
    const st = await fresh();
    const a = JSON.stringify(sampleModel());
    const ls = fakeLS({'skretch.model.v3': a});
    const orig = st.addVersion.bind(st);
    st.addVersion = () => Promise.reject(new Error('disco cheio'));
    const r = await S.migrate(st, ls);
    t('falha simulada → failed', r.status === 'failed', JSON.stringify(r));
    t('falha: nada criado', (await st.list()).length === 0);
    t('falha: migração não marcada', !(await st.kvGet('migration.v4')));
    t('falha: chave antiga intacta', ls.getItem('skretch.model.v3') === a);
    st.addVersion = orig;
    const r2 = await S.migrate(st, ls);
    t('depois da falha, volta a tentar e consegue', r2.status === 'done' && (await st.head(r2.projectId)) === a);
  }
  {
    // modelo grande (~4 MB)
    const st = await fresh();
    const m = K.create();
    for (let i = 0; i < 60000; i++) m.v.push([i * 0.0123456789, i % 7 * 0.5, i * 0.3333333]);
    const big = JSON.stringify(m);
    const r = await S.migrate(st, fakeLS({'skretch.model.v3': big}));
    t('modelo grande (' + (big.length / 1e6).toFixed(1) + ' MB) migra igual', r.status === 'done' && (await st.head(r.projectId)) === big);
  }
  {
    // fixture real da auditoria, se existir
    const fx = ['tests/holdout/t2_offset_L.json', 'tests/holdout/t3_door.json'].map(f => path.join(__dirname, '../..', f)).filter(f => fs.existsSync(f));
    for (const f of fx) {
      const st = await fresh(), text = fs.readFileSync(f, 'utf8');
      if (!S.parseModel(text)) continue;
      const r = await S.migrate(st, fakeLS({'skretch.model.v3': text}));
      t('fixture ' + path.basename(f), r.status === 'done' && (await st.head(r.projectId)) === text);
    }
  }

  /* ---- projetos ---- */
  {
    const st = await fresh();
    const p = await st.create({name: '  Casa   da praia '});
    t('cria com nome limpo', p.name === 'Casa da praia');
    const e = await st.create({name: '   '});
    t('nome vazio → «Projeto sem nome»', e.name === S.DEFAULT_NAME);
    await st.saveHead(p.id, '{"v":[[1,2,3]]}', {stats: {area: 12}, kv: {mirrorHash: 'x'}});
    t('saveHead grava cabeça + ficha + kv', (await st.head(p.id)) === '{"v":[[1,2,3]]}' && (await st.get(p.id)).stats.area === 12 && (await st.kvGet('mirrorHash')) === 'x');
    let threw = false; try { await st.saveHead('nao-existe', '{}'); } catch (x) { threw = true; }
    t('saveHead de projeto inexistente falha sem gravar', threw && (await st.head('nao-existe')) === null);
    await st.rename(p.id, 'Casa nova');
    t('renomear', (await st.get(p.id)).name === 'Casa nova');
    await st.update(p.id, {fav: true});
    t('favorito', (await st.get(p.id)).fav === true);
    const d = await st.duplicate(p.id);
    t('duplicar copia o modelo', d.name === 'Casa nova (cópia)' && (await st.head(d.id)) === '{"v":[[1,2,3]]}' && d.id !== p.id && !d.fav);
    await st.addVersion(p.id, {kind: 'named', name: 'Proposta', json: '{"v":[]}'});
    t('duplicar não leva versões', (await st.versions(d.id)).length === 0 && (await st.versions(p.id)).length === 1);
    await st.trash(d.id);
    t('reciclagem', (await st.get(d.id)).deletedAt > 0);
    await st.restore(d.id);
    t('restaurar da reciclagem', (await st.get(d.id)).deletedAt === null);
    await st.update(d.id, {deletedAt: Date.now() - 31 * 864e5});
    const n = await st.purgeExpired();
    t('limpa a reciclagem com mais de 30 dias', n === 1 && !(await st.get(d.id)) && (await st.head(d.id)) === null);
    await st.purge(p.id);
    t('apagar de vez leva versões', (await st.versions(p.id)).length === 0 && !(await st.get(p.id)));
  }

  /* ---- versões ---- */
  {
    const st = await fresh();
    const p = await st.create({name: 'V', json: '{"v":[],"a":0}'});
    const named = await st.addVersion(p.id, {kind: 'named', name: 'Antes da cozinha', json: '{"v":[],"a":1}'});
    for (let i = 0; i < 40; i++) await st.addVersion(p.id, {kind: 'auto', json: '{"v":[],"a":' + (i + 2) + '}', t: Date.now() + i});
    const vs = await st.versions(p.id);
    t('máximo de 30 versões', vs.length === S.VERSION_CAP, vs.length);
    t('a nomeada fica', vs.some(v => v.vid === named.vid));
    t('ordem: mais recente primeiro', vs[0].t >= vs[vs.length - 1].t);
    const json = await st.restoreVersion(p.id, named.vid, '{"v":[],"a":"atual"}');
    t('restaurar devolve a versão', json === '{"v":[],"a":1}' && (await st.head(p.id)) === json);
    const after = await st.versions(p.id);
    t('restaurar guarda «Antes de restaurar»', after.some(v => v.kind === 'safety' && v.name === 'Antes de restaurar') && (await st.versionJson(after.find(v => v.name === 'Antes de restaurar').vid)) === '{"v":[],"a":"atual"}');
    await st.renameVersion(after[0].vid, 'Novo nome');
    t('renomear versão', (await st.versions(p.id)).some(v => v.name === 'Novo nome'));
    await st.deleteVersion(named.vid);
    t('apagar versão', !(await st.versions(p.id)).some(v => v.vid === named.vid) && (await st.versionJson(named.vid)) === null);
  }

  t('hash estável e com comprimento', S.hash('abc') === S.hash('abc') && S.hash('abc') !== S.hash('abd') && S.hash('abc').endsWith(':3'));
  t('parseModel recusa lixo', !S.parseModel('null') && !S.parseModel('[]') && !S.parseModel('{"v":1}') && !!S.parseModel('{"v":[]}'));

  console.log(`\n${ok} passaram, ${bad} falharam`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FAIL exceção', e); console.log(`\n${ok} passaram, ${bad + 1} falharam`); process.exit(1); });
