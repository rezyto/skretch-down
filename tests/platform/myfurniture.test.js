// «Os meus móveis» (0.4.3): subida da base IndexedDB 1 → 2 sem perder projetos, CRUD, .skretch-movel (exportar/importar),
// ficheiros maliciosos recusados, meta.lib nos projetos. Corre: node tests/platform/myfurniture.test.js
require('fake-indexeddb/auto');
const OLD = require('../fixtures/store-v0.4.1.js');
const S = require('../../src/platform/store.js');
const MV = require('../../src/platform/movel-file.js');
const F = require('../../src/vendor/fflate.min.js');
const K = require('../../src/kernel/components.js');
const Lib = require('../../src/library/library.js');

let ok = 0, bad = 0;
const t = (name, c, extra = '') => { if (c) { ok++; console.log('PASS', name); } else { bad++; console.log('FAIL', name, extra); } };
const rejects = async (p, re) => { try { await p; return false; } catch (e) { return re ? re.test(e.message) : true; } };
// PNG 1×1 transparente
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
function sofaEntry() {
  const it = Lib.get('sofa-3'), b = it.build({});
  return {name: 'Sofá da sala', cat: it.cat, base: it.name, mount: 'floor', thumb: PNG,
    def: {name: it.name, cat: it.cat, geo: b.geo, gen: it.id, params: {width: 2.1}, v: 2, tpl: 'sofa-modular@1', slots: {tecido: {mat: 'linho', tint: '#b9b2a6'}}, parts: [['assento', 0, 6, 'almofada']]}};
}

(async () => {
  /* ---- subida da base: uma base feita pela 0.4.1 (versão 1) abre na 0.4.3 com os projetos intactos ---- */
  {
    t('a base nova é a versão 2', S.DB_VER === 2);
    const old = await OLD.open({name: 'sub-1'});
    const text = JSON.stringify({v: [[0, 0, 0]], e: [], f: [], g: [], defs: {}, inst: [], meta: {version: 3}});
    const p = await old.create({name: 'Casa da praia', json: text});
    await old.addVersion(p.id, {kind: 'named', name: 'Antes', json: text});
    await old.setThumb(p.id, 'miniatura');
    await old.kvSet('lastOpen', p.id);
    t('base antiga sem «moveis»', !old.db.objectStoreNames.contains('moveis') && old.db.version === 1);
    old.db.close();
    const st = await S.open({name: 'sub-1'});
    t('abre depois da subida', !!st && st.db.version === 2);
    t('cria o store «moveis»', st.db.objectStoreNames.contains('moveis'));
    const list = await st.list();
    t('projeto mantém-se', list.length === 1 && list[0].name === 'Casa da praia' && list[0].id === p.id);
    t('modelo igual byte a byte', (await st.head(p.id)) === text);
    t('versões e miniatura mantêm-se', (await st.versions(p.id)).length === 1 && (await st.getThumb(p.id)) === 'miniatura');
    t('kv mantém-se', (await st.kvGet('lastOpen')) === p.id);
    st.db.close();
    // e a 0.4.1 (rollback) a abrir uma base 2: falha com VersionError, o código novo não (abre a versão que lá está)
    const back = await OLD.open({name: 'sub-1', timeout: 800});
    t('0.4.1 numa base 2 cai no modo antigo (sem rebentar)', back === null);
    const again = await S.open({name: 'sub-1'});
    t('reabre na 2', !!again && again.db.version === 2 && (await again.list()).length === 1);
    again.db.close();
  }
  {
    // base vazia nova: todos os stores
    const st = await S.open({name: 'nova-1'});
    t('base nova tem os 7 stores', ['projects', 'heads', 'thumbs', 'versions', 'vdata', 'kv', 'moveis'].every(n => st.db.objectStoreNames.contains(n)));
    /* ---- CRUD ---- */
    const e = MV.cleanEntry(sofaEntry());
    t('ficha limpa: id u:…, nome, categoria, miniatura', MV.validId(e.id) && e.name === 'Sofá da sala' && e.cat === 'sofas' && e.thumb === PNG);
    t('caixa recalculada', e.def.box[1][0] - e.def.box[0][0] > 1.5);
    await st.moveisPut(e);
    const e2 = MV.cleanEntry(Object.assign(sofaEntry(), {name: 'Outro', modified: Date.now() + 1000}));
    await st.moveisPut(e2);
    let all = await st.moveisList();
    t('lista: 2, mais recente primeiro', all.length === 2 && all[0].id === e2.id);
    const g = await st.moveisGet(e.id);
    t('ler: igual ao guardado', JSON.stringify(g) === JSON.stringify(e));
    g.name = 'Renomeado'; g.uses = 3; await st.moveisPut(g);
    t('atualizar', (await st.moveisGet(e.id)).name === 'Renomeado' && (await st.moveisGet(e.id)).uses === 3);
    await st.moveisDelete(e2.id);
    all = await st.moveisList();
    t('apagar', all.length === 1 && all[0].id === e.id);
    t('sem id é recusado', await rejects(st.moveisPut({name: 'x'})));
    t('os projetos não são tocados', (await st.list()).length === 0);
    st.db.close();
  }
  /* ---- .skretch-movel ---- */
  {
    const e = MV.cleanEntry(sofaEntry());
    const zip = await MV.pack(e, F, '0.4.3');
    t('é um ZIP com mimetype primeiro', zip[0] === 0x50 && zip[1] === 0x4b && F.strFromU8(zip.subarray(30, 38)) === 'mimetype');
    const files = F.unzipSync(zip);
    const man = JSON.parse(F.strFromU8(files['manifest.json']));
    t('manifesto', man.format === 'skretch-movel' && man.v === 1 && man.name === 'Sofá da sala' && man.files.length === 2 && man.dims.w > 1.5);
    t('miniatura vai em PNG', !!files['thumb.png']);
    const back = await MV.unpack(zip, F);
    t('ida e volta: mesma definição', JSON.stringify(back.def) === JSON.stringify(e.def));
    t('ida e volta: nome, id, base, miniatura', back.name === e.name && back.id === e.id && back.base === e.base && back.thumb === PNG);
    t('ida e volta: campos v2 (tpl, slots, parts)', back.def.tpl === 'sofa-modular@1' && back.def.slots.tecido.mat === 'linho' && back.def.parts.length === 1);
    // formato JSON do documento (§2.3)
    const js = new TextEncoder().encode(JSON.stringify({kind: 'skretch-movel', v: 1, id: 'u:7f3a', name: 'Sofá de canto', def: e.def, thumb: PNG}));
    const bj = await MV.unpack(js, F);
    t('aceita o .skretch-movel em JSON', bj.id === 'u:7f3a' && bj.name === 'Sofá de canto' && bj.def.geo.f.length === e.def.geo.f.length);

    /* ---- ficheiros maliciosos ---- */
    const enc = s => F.strToU8(s);
    const mk = (o) => F.zipSync(Object.assign({mimetype: [enc(MV.MIME), {level: 0}]}, o));
    const manOk = JSON.stringify({format: 'skretch-movel', v: 1, name: 'x'});
    t('não é um móvel (texto qualquer)', await rejects(MV.unpack(enc('olá'), F), /não é um móvel/));
    t('projeto .skretch não é móvel', await rejects(MV.unpack(mk({'manifest.json': enc(JSON.stringify({format: 'skretch'})), 'def.json': enc('{}')}), F), /não é um móvel/));
    t('versão mais nova recusada', await rejects(MV.unpack(mk({'manifest.json': enc(JSON.stringify({format: 'skretch-movel', v: 9})), 'def.json': enc(JSON.stringify(e.def))}), F), /mais recente/));
    t('caminho com ..', await rejects(MV.unpack(F.zipSync({'manifest.json': enc(manOk), '../evil.json': enc('x'), 'def.json': enc(JSON.stringify(e.def))}), F), /caminho/));
    const many = {'manifest.json': enc(manOk), 'def.json': enc(JSON.stringify(e.def))}; for (let i = 0; i < 20; i++) many['x' + i] = enc('x');
    t('demasiadas entradas', await rejects(MV.unpack(F.zipSync(many), F), /demasiado/));
    t('def.json estragado', await rejects(MV.unpack(mk({'manifest.json': enc(manOk), 'def.json': enc('{nope')}), F), /estragado/));
    const bad = (mut, why) => { const d = JSON.parse(JSON.stringify(e.def)); mut(d); return MV.unpack(mk({'manifest.json': enc(manOk), 'def.json': enc(JSON.stringify(d))}), F).then(() => false, er => /estragado/.test(er.message)); };
    t('índice de face fora dos limites', await bad(d => { d.geo.f[0].o[0] = 99999; }));
    t('vértice NaN/enorme', await bad(d => { d.geo.v[0] = [1e9, 0, 0]; }));
    t('cor com CSS injetado', await bad(d => { d.geo.f[0].c = 'red;background:url(x)'; }));
    t('material com caracteres estranhos', await bad(d => { d.geo.f[0].mat = '<img>'; }));
    t('vão (cut) com texto', await bad(d => { d.cut = {w: 'x'}; }));
    t('sem geometria', await bad(d => { delete d.geo; }));
    // prototype pollution: __proto__ no def.json e no manifesto
    const polluted = '{"__proto__":{"polluted":1},"name":"P","geo":' + JSON.stringify(e.def.geo) + ',"params":{"__proto__":{"polluted":2},"constructor":{"prototype":{"polluted":3}}}}';
    const pe = await MV.unpack(mk({'manifest.json': enc('{"format":"skretch-movel","v":1,"__proto__":{"polluted":4}}'), 'def.json': enc(polluted)}), F);
    t('__proto__ ignorado', ({}).polluted === undefined && Object.getPrototypeOf(pe.def.params) === Object.prototype && !Object.keys(pe.def.params).length && Object.getPrototypeOf(pe.def) === Object.prototype, JSON.stringify(pe.def.params));
    // hash errado
    const files2 = F.unzipSync(zip); const m2 = JSON.parse(F.strFromU8(files2['manifest.json']));
    const d2 = JSON.parse(F.strFromU8(files2['def.json'])); d2.name = 'Mexido';
    const z2 = F.zipSync({mimetype: [files2.mimetype, {level: 0}], 'manifest.json': enc(JSON.stringify(m2)), 'def.json': enc(JSON.stringify(d2))});
    t('hash do def.json não confere', await rejects(MV.unpack(z2, F), /não confere/));
    // miniatura: só a partir dos bytes (um «PNG» que é HTML fica de fora)
    const z3 = F.zipSync({mimetype: [enc(MV.MIME), {level: 0}], 'manifest.json': enc(manOk), 'def.json': enc(JSON.stringify(e.def)), 'thumb.png': enc('<svg onload=alert(1)>')});
    t('miniatura falsa descartada', (await MV.unpack(z3, F)).thumb === null);
    t('miniatura em texto: só data:image com base64 válido', MV.cleanThumb('javascript:alert(1)') === null && MV.cleanThumb('data:image/png;base64,") url(x') === null && MV.cleanThumb(PNG) === PNG);
    const big = new Uint8Array(MV.LIMITS.file + 1); big[0] = 0x50; big[1] = 0x4b; big[2] = 3; big[3] = 4;
    t('ficheiro grande demais', await rejects(MV.unpack(big, F), /grande/));
    t('nome com controlo e comprido é limpo', MV.cleanEntry(Object.assign(sofaEntry(), {name: 'a\u0000b' + 'x'.repeat(200)})).name.length === 60);
  }
  /* ---- meta.lib nos projetos ---- */
  {
    const e = MV.cleanEntry(sofaEntry());
    const m = K.create(); const d = K.defFromGeo(m, e.def); m.defs[d].my = e.id; K.place(m, d, K.M4.identity());
    const json = JSON.stringify(m);
    const out = MV.embedLib(json, id => (id === e.id ? e : null));
    const mm = JSON.parse(out);
    t('meta.lib leva o móvel usado', mm.meta.lib && mm.meta.lib[e.id] && mm.meta.lib[e.id].name === 'Sofá da sala' && mm.meta.lib[e.id].def.geo.f.length === e.def.geo.f.length);
    t('o resto do modelo igual', JSON.stringify(Object.assign({}, mm, {meta: Object.assign({}, mm.meta, {lib: undefined})})) === JSON.stringify(Object.assign({}, m, {meta: Object.assign({}, m.meta, {lib: undefined})})));
    const sem = JSON.stringify(K.create());
    t('sem móveis meus: texto igual ao byte', MV.embedLib(sem, () => e) === sem);
    const lib = MV.readLib(mm);
    t('readLib devolve fichas limpas', lib.length === 1 && lib[0].id === e.id && lib[0].thumb === PNG);
    mm.meta.lib['u:mau'] = {name: 'mau', def: {geo: {v: [[0, 0, 0]], f: [{o: [0, 5, 9]}]}}};
    mm.meta.lib.__nope = {};
    t('readLib ignora fichas estragadas', MV.readLib(mm).length === 1);
  }
  console.log(`\n${ok} passaram, ${bad} falharam`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); console.log(`\n${ok} passaram, ${bad + 1} falharam`); process.exit(1); });
