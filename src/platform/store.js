/* Skretch Down — armazenamento de projetos (IndexedDB).
   Um projeto = ficha (projects) + modelo atual em texto JSON (heads) + miniatura (thumbs) + versões (versions/vdata).
   Cada gravação é uma transação: ou fica tudo, ou fica a cabeça anterior inteira.
   A migração da v0.3 (localStorage) copia o desenho para um projeto, verifica-o lido de volta e NUNCA apaga as chaves antigas.
   Funciona no browser (window.SkretchStore) e em node (require) para os testes, com um indexedDB injetado. */
(function (root) {
  'use strict';
  const DB_NAME = 'skretch', DB_VER = 2;   // v2 (0.4.3): + «moveis» (Os meus móveis). A subida só cria o que falta: os projetos ficam
  const LEGACY = [
    {key: 'skretch.model.v3', label: null},
    {key: 'casa3d.model.v2', label: 'Projeto antigo (casa3d v2)'},
    {key: 'casa3d.model.v1', label: 'Projeto antigo (casa3d v1)'},
  ];
  const DAY = 864e5, TRASH_DAYS = 30, VERSION_CAP = 30;
  const DEFAULT_NAME = 'Projeto sem nome';

  /* ---------- utilitários ---------- */
  // cyrb53 (domínio público): rápido, síncrono, chega para detetar mudanças e verificar cópias
  function hash(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0') + ':' + str.length;
  }
  function uid() {
    try { if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID(); } catch (e) {}
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function cleanName(n) {
    n = String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    return n || DEFAULT_NAME;
  }
  const P = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  // um modelo é aceitável se for um objeto com a lista de vértices (o resto o kernel migra)
  function parseModel(text) {
    if (typeof text !== 'string' || !text) return null;
    try { const m = JSON.parse(text); return m && typeof m === 'object' && Array.isArray(m.v) ? m : null; } catch (e) { return null; }
  }

  /* ---------- a base ---------- */
  function openDB(idb, name) {
    return new Promise((res, rej) => {
      let r;
      try { r = idb.open(name || DB_NAME, DB_VER); } catch (e) { rej(e); return; }
      let retried = false;
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('heads')) db.createObjectStore('heads', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('thumbs')) db.createObjectStore('thumbs', {keyPath: 'id'});
        if (!db.objectStoreNames.contains('versions')) db.createObjectStore('versions', {keyPath: 'vid'}).createIndex('pid', 'pid');
        if (!db.objectStoreNames.contains('vdata')) db.createObjectStore('vdata', {keyPath: 'vid'});
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', {keyPath: 'k'});
        if (!db.objectStoreNames.contains('moveis')) db.createObjectStore('moveis', {keyPath: 'id'});   // v2: Os meus móveis
      };
      // outra ligação (outro separador, ou uma app mais nova) quer subir a versão: fechar para não a bloquear
      r.onsuccess = () => { const db = r.result; try { db.onversionchange = () => { try { db.close(); } catch (e) {} }; } catch (e) {} res(db); };
      r.onerror = e => {
        // base criada por uma app mais nova (versão > DB_VER): abrir na versão que lá está em vez de ficar sem projetos
        if (!retried && r.error && r.error.name === 'VersionError') {
          retried = true; if (e && e.preventDefault) e.preventDefault();
          let r2; try { r2 = idb.open(name || DB_NAME); } catch (x) { rej(x); return; }
          r2.onsuccess = () => res(r2.result); r2.onerror = () => rej(r2.error); return;
        }
        rej(r.error);
      };
      // subida bloqueada por uma ligação antiga aberta noutro sítio: espera (ela fecha-se no versionchange); o open() tem prazo
      r.onblocked = () => {};
    });
  }

  class Store {
    constructor(db) { this.db = db; }

    // corre fn dentro de uma transação e só resolve quando a transação fica gravada (oncomplete)
    tx(names, mode, fn) {
      return new Promise((res, rej) => {
        let t, out;
        try { t = this.db.transaction(names, mode); } catch (e) { rej(e); return; }
        const S = {}; names.forEach(n => { S[n] = t.objectStore(n); });
        t.oncomplete = () => res(out);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('transação anulada'));
        Promise.resolve().then(() => fn(S, t)).then(v => { out = v; }, e => { try { t.abort(); } catch (x) {} rej(e); });
      });
    }

    kvGet(k) { return this.tx(['kv'], 'readonly', S => P(S.kv.get(k)).then(r => (r ? r.v : undefined))); }
    kvSet(k, v) { return this.tx(['kv'], 'readwrite', S => { S.kv.put({k, v}); }); }

    list() { return this.tx(['projects'], 'readonly', S => P(S.projects.getAll())).then(a => a.sort((x, y) => y.modified - x.modified)); }
    get(id) { return this.tx(['projects'], 'readonly', S => P(S.projects.get(id))); }
    head(id) { return this.tx(['heads'], 'readonly', S => P(S.heads.get(id))).then(r => (r ? r.json : null)); }

    create(o = {}) {
      const t = o.created || Date.now();
      const json = typeof o.json === 'string' ? o.json : JSON.stringify(o.model || {v: [], e: [], f: [], g: [], defs: {}, inst: [], meta: {version: 3, units: 'm', settings: {}, seq: 1}});
      const meta = {id: o.id || uid(), name: cleanName(o.name), created: t, modified: o.modified || t, opened: t, fav: !!o.fav, deletedAt: null,
        size: json.length, stats: o.stats || null, notes: typeof o.notes === 'string' ? o.notes.slice(0, 2000) : '', folder: o.folder || null,
        origin: o.origin || null, app: o.app || null};
      return this.tx(['projects', 'heads', 'thumbs'], 'readwrite', S => {
        S.projects.put(meta); S.heads.put({id: meta.id, json});
        if (o.thumb) S.thumbs.put({id: meta.id, blob: o.thumb, t});
        return meta;
      });
    }

    // grava a cabeça e a ficha na mesma transação (atómico); extra.kv grava pares chave/valor também na mesma transação
    saveHead(id, json, extra = {}) {
      return this.tx(['projects', 'heads', 'kv'], 'readwrite', S => P(S.projects.get(id)).then(p => {
        if (!p) throw new Error('projeto inexistente');
        p.modified = extra.modified || Date.now(); p.size = json.length;
        if (extra.stats) p.stats = extra.stats;
        S.projects.put(p); S.heads.put({id, json});
        if (extra.kv) Object.keys(extra.kv).forEach(k => S.kv.put({k, v: extra.kv[k]}));
        return p;
      }));
    }

    update(id, patch) {
      return this.tx(['projects'], 'readwrite', S => P(S.projects.get(id)).then(p => {
        if (!p) return null;
        const allowed = ['name', 'fav', 'notes', 'opened', 'stats', 'folder', 'deletedAt'];
        for (const k of allowed) if (k in patch) p[k] = patch[k];
        if ('name' in patch) p.name = cleanName(patch.name);
        S.projects.put(p); return p;
      }));
    }
    rename(id, name) { return this.update(id, {name}); }
    trash(id) { return this.update(id, {deletedAt: Date.now()}); }
    restore(id) { return this.update(id, {deletedAt: null}); }

    duplicate(id, name) {
      return this.tx(['projects', 'heads', 'thumbs'], 'readwrite', S => Promise.all([P(S.projects.get(id)), P(S.heads.get(id)), P(S.thumbs.get(id))]).then(([p, h, th]) => {
        if (!p || !h) throw new Error('projeto inexistente');
        const t = Date.now(), n = Object.assign({}, p, {id: uid(), name: cleanName(name || p.name + ' (cópia)'), created: t, modified: t, opened: t, deletedAt: null, fav: false});
        S.projects.put(n); S.heads.put({id: n.id, json: h.json});
        if (th) S.thumbs.put({id: n.id, blob: th.blob, t});
        return n;
      }));
    }

    purge(id) {
      return this.tx(['projects', 'heads', 'thumbs', 'versions', 'vdata'], 'readwrite', S => {
        S.projects.delete(id); S.heads.delete(id); S.thumbs.delete(id);
        return P(S.versions.index('pid').getAllKeys(id)).then(keys => { keys.forEach(k => { S.versions.delete(k); S.vdata.delete(k); }); });
      });
    }
    // apaga de vez o que está na reciclagem há mais de 30 dias
    async purgeExpired(now = Date.now()) {
      const all = await this.list(), old = all.filter(p => p.deletedAt && now - p.deletedAt > TRASH_DAYS * DAY);
      for (const p of old) await this.purge(p.id);
      return old.length;
    }

    setThumb(id, blob) { return this.tx(['thumbs'], 'readwrite', S => { S.thumbs.put({id, blob, t: Date.now()}); }); }
    getThumb(id) { return this.tx(['thumbs'], 'readonly', S => P(S.thumbs.get(id))).then(r => (r ? r.blob : null)); }

    /* ----- versões ----- */
    // kind: 'auto' | 'named' | 'safety'. Ficam no máximo ~30 por projeto: saem primeiro as automáticas mais antigas, depois as de segurança; as nomeadas ficam.
    addVersion(pid, o) {
      const v = {vid: uid(), pid, t: o.t || Date.now(), kind: o.kind || 'auto', name: o.name ? String(o.name).slice(0, 60) : '', note: o.note ? String(o.note).slice(0, 140) : '',
        stats: o.stats || null, size: o.json.length, thumb: o.thumb || null};
      return this.tx(['versions', 'vdata'], 'readwrite', S => {
        S.versions.put(v); S.vdata.put({vid: v.vid, json: o.json});
        return P(S.versions.index('pid').getAll(pid)).then(all => {
          let n = all.length; if (n <= VERSION_CAP) return;
          all.sort((a, b) => a.t - b.t);
          for (const kind of ['auto', 'safety']) for (const x of all) { if (n <= VERSION_CAP) break; if (x.kind === kind && x.vid !== v.vid) { S.versions.delete(x.vid); S.vdata.delete(x.vid); x.kind = '_gone'; n--; } }
        });
      }).then(() => v);
    }
    versions(pid) { return this.tx(['versions'], 'readonly', S => P(S.versions.index('pid').getAll(pid))).then(a => a.sort((x, y) => y.t - x.t)); }
    versionJson(vid) { return this.tx(['vdata'], 'readonly', S => P(S.vdata.get(vid))).then(r => (r ? r.json : null)); }
    renameVersion(vid, name) {
      return this.tx(['versions'], 'readwrite', S => P(S.versions.get(vid)).then(v => { if (!v) return null; v.name = String(name || '').trim().slice(0, 60); if (v.kind === 'auto' && v.name) v.kind = 'named'; S.versions.put(v); return v; }));
    }
    deleteVersion(vid) { return this.tx(['versions', 'vdata'], 'readwrite', S => { S.versions.delete(vid); S.vdata.delete(vid); }); }
    // restaurar nunca destrói: primeiro guarda o estado atual como «Antes de restaurar»
    async restoreVersion(pid, vid, currentJson, extra = {}) {
      const json = await this.versionJson(vid);
      if (json == null) throw new Error('versão inexistente');
      if (currentJson != null) await this.addVersion(pid, {kind: 'safety', name: 'Antes de restaurar', json: currentJson, thumb: extra.thumb || null, stats: extra.stats || null});
      await this.saveHead(pid, json, {stats: extra.versionStats || null, kv: extra.kv});
      return json;
    }

    /* ----- Os meus móveis (store «moveis»; a validação está em platform/movel-file.js) ----- */
    // ficha: {id:'u:…', name, cat, def, thumb (data URL), base, mount, created, modified, uses, deletedAt}
    moveisList() { return this.tx(['moveis'], 'readonly', S => P(S.moveis.getAll())).then(a => a.sort((x, y) => (y.modified || 0) - (x.modified || 0))); }
    moveisGet(id) { return this.tx(['moveis'], 'readonly', S => P(S.moveis.get(id))); }
    moveisPut(e) { if (!e || typeof e.id !== 'string') return Promise.reject(new Error('móvel sem id')); return this.tx(['moveis'], 'readwrite', S => { S.moveis.put(e); return e; }); }
    moveisDelete(id) { return this.tx(['moveis'], 'readwrite', S => { S.moveis.delete(id); }); }

    async estimate() {
      try { const n = root.navigator; if (n && n.storage && n.storage.estimate) return await n.storage.estimate(); } catch (e) {}
      return null;
    }
  }

  /* ---------- migração segura da v0.3 ---------- */
  // Corre uma vez (kv 'migration.v4'). Copia o texto em bruto, sem o alterar, verifica lendo de volta e nunca apaga as chaves antigas.
  async function migrate(store, ls, opts = {}) {
    const done = await store.kvGet('migration.v4');
    if (done && done.done) return {status: 'already', projectId: done.projectId || null};
    const read = k => { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } };
    const raws = LEGACY.map(L => ({key: L.key, label: L.label, text: read(L.key)})).filter(r => parseModel(r.text));
    if (!raws.length) {
      await store.kvSet('migration.v4', {done: true, projectId: null, at: Date.now(), empty: true});
      return {status: 'empty', projectId: null};
    }
    const created = [];
    try {
      const prim = raws[0], seen = new Set([prim.text]);
      const statsOf = opts.statsOf || (() => null);
      const safe = fn => { try { return fn(); } catch (e) { return null; } };
      const mk = async (r, name) => {
        const p = await store.create({name, json: r.text, stats: safe(() => statsOf(r.text)), origin: 'migracao:' + r.key, app: opts.appVersion || null});
        created.push(p.id);
        await store.addVersion(p.id, {kind: 'safety', name: 'Original da versão 0.3', json: r.text, stats: p.stats});
        // verificação: o texto lido de volta tem de ser igual ao original (byte a byte) e ter o mesmo hash
        const back = await store.head(p.id), backV = (await store.versions(p.id))[0];
        const vj = backV ? await store.versionJson(backV.vid) : null;
        if (back !== r.text || hash(back) !== hash(r.text) || vj !== r.text) throw new Error('verificação falhou: ' + r.key);
        return p;
      };
      const main = await mk(prim, opts.name || 'A minha casa');
      for (const r of raws.slice(1)) { if (seen.has(r.text)) continue; seen.add(r.text); await mk(r, r.label); }
      const h = hash(prim.text);
      await store.tx(['kv'], 'readwrite', S => {
        S.kv.put({k: 'migration.v4', v: {done: true, projectId: main.id, at: Date.now(), hash: h, from: prim.key, extra: created.length - 1}});
        S.kv.put({k: 'lastOpen', v: main.id});
        S.kv.put({k: 'mirrorHash', v: h});
        S.kv.put({k: 'mirrorSeen', v: [h]});
      });
      return {status: 'done', projectId: main.id, created: created.slice()};
    } catch (e) {
      // falhou a meio: desfaz só o que criou (as chaves antigas nunca foram tocadas) e a app continua no modo antigo
      for (const id of created) { try { await store.purge(id); } catch (x) {} }
      return {status: 'failed', error: String(e && e.message || e)};
    }
  }

  async function open(opts = {}) {
    const idb = opts.indexedDB || root.indexedDB;
    if (!idb) return null;
    const timeout = new Promise(res => setTimeout(() => res(null), opts.timeout || 5000));
    try {
      const db = await Promise.race([openDB(idb, opts.name), timeout]);
      return db ? new Store(db) : null;
    } catch (e) { return null; }
  }

  // pedir armazenamento persistente (o Chromium decide sozinho; pede-se depois de uma ação do utilizador)
  async function persist() {
    try { const s = root.navigator && root.navigator.storage; if (!s || !s.persist) return null; if (await s.persisted()) return true; return await s.persist(); } catch (e) { return null; }
  }

  const api = {open, migrate, DB_VER, persist, hash, parseModel, cleanName, Store, LEGACY, TRASH_DAYS, VERSION_CAP, DEFAULT_NAME};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkretchStore = api;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
