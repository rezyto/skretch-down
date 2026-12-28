/* Skretch Down 0.4.3 — «Os meus móveis»: ficha, validação e ficheiro .skretch-movel.
   Sem DOM: corre no browser (window.SkretchMovel) e em node (require) para os testes.
   .skretch-movel = ZIP (fflate): mimetype (1.º, sem compressão) · manifest.json {format:'skretch-movel'} · def.json · thumb.png|webp|jpg
   Também aceita o formato JSON do documento (§2.3: {kind:'skretch-movel', …}).
   Tudo o que vem de fora passa por cleanEntry: só campos conhecidos, números finitos, índices dentro dos limites,
   textos curtos, sem __proto__/constructor/prototype, e a miniatura refeita a partir dos bytes (nunca um URL vindo do ficheiro). */
(function (root) {
  'use strict';
  const FORMAT = 'skretch-movel', VERSION = 1;
  const MIME = 'application/vnd.skretchdown.movel+zip';
  const LIMITS = {file: 20 * 1024 * 1024, unzip: 40 * 1024 * 1024, entries: 16, def: 16 * 1024 * 1024, thumb: 2 * 1024 * 1024,
    verts: 300000, faces: 200000, edges: 600000, loop: 4096, str: 2000, arr: 20000, keys: 400, depth: 24};
  const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const safeParse = text => JSON.parse(text, (k, v) => (BAD_KEYS.has(k) ? undefined : v));
  const fin = x => typeof x === 'number' && isFinite(x);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);

  function cleanText(s, max, dflt) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 80);
    return s || (dflt == null ? '' : dflt);
  }
  function uid() {
    let r = '';
    try { if (root.crypto && root.crypto.randomUUID) r = root.crypto.randomUUID().replace(/-/g, '').slice(0, 12); } catch (e) {}
    if (!r) r = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(-12);
    return 'u:' + r;
  }
  const validId = id => typeof id === 'string' && /^u:[A-Za-z0-9_-]{1,40}$/.test(id);

  // cópia profunda de dados JSON simples (parâmetros, ranhuras, modelo v2): limites de tamanho e de profundidade
  function plain(x, depth) {
    depth = depth || 0;
    if (depth > LIMITS.depth) throw new Error('dados demasiado fundos');
    if (x === null || typeof x === 'boolean') return x;
    if (typeof x === 'number') { if (!isFinite(x)) throw new Error('número inválido'); return x; }
    if (typeof x === 'string') { if (x.length > LIMITS.str) throw new Error('texto demasiado comprido'); return x; }
    if (Array.isArray(x)) { if (x.length > LIMITS.arr) throw new Error('lista demasiado grande'); return x.map(v => plain(v, depth + 1)); }
    if (typeof x === 'object') {
      const ks = Object.keys(x); if (ks.length > LIMITS.keys) throw new Error('demasiados campos');
      const o = {};
      for (const k of ks) { if (BAD_KEYS.has(k) || x[k] === undefined) continue; o[k] = plain(x[k], depth + 1); }
      return o;
    }
    return undefined;
  }

  /* ---- geometria {v,e,f} ---- */
  function cleanGeo(g) {
    if (!isObj(g) || !Array.isArray(g.v) || !Array.isArray(g.f)) throw new Error('faltam a geometria');
    const nv = g.v.length;
    if (!nv || nv > LIMITS.verts) throw new Error('geometria vazia ou demasiado grande');
    if (!g.f.length || g.f.length > LIMITS.faces) throw new Error('faces em falta ou a mais');
    const v = g.v.map(p => {
      if (!Array.isArray(p) || p.length !== 3 || !p.every(fin) || p.some(c => Math.abs(c) > 1e4)) throw new Error('vértice inválido');
      return [p[0], p[1], p[2]];
    });
    const idx = i => Number.isInteger(i) && i >= 0 && i < nv;
    const loop = L => { if (!Array.isArray(L) || L.length < 3 || L.length > LIMITS.loop || !L.every(idx)) throw new Error('face inválida'); return L.slice(); };
    const f = g.f.map(F => {
      if (!isObj(F)) throw new Error('face inválida');
      const o = {o: loop(F.o), h: []};
      if (F.h != null) { if (!Array.isArray(F.h) || F.h.length > 256) throw new Error('buraco inválido'); o.h = F.h.map(loop); }
      if (F.c != null) { if (typeof F.c !== 'string' || !/^#[0-9a-fA-F]{3,8}$/.test(F.c)) throw new Error('cor inválida'); o.c = F.c; } else o.c = '#d9d4c8';
      if (F.mat != null) { if (typeof F.mat !== 'string' || !/^[a-z0-9_-]{1,40}$/i.test(F.mat)) throw new Error('material inválido'); o.mat = F.mat; }
      return o;
    });
    let e = [];
    if (g.e != null) {
      if (!Array.isArray(g.e) || g.e.length > LIMITS.edges) throw new Error('arestas inválidas');
      e = g.e.map(E => { if (!Array.isArray(E) || E.length !== 2 || !idx(E[0]) || !idx(E[1])) throw new Error('aresta inválida'); return [E[0], E[1]]; });
    }
    return {v, e, f};
  }
  function box(v) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    v.forEach(p => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); } });
    return [mn, mx];
  }
  // definição de componente (o que vai para model.defs): só campos conhecidos; a caixa recalcula-se sempre
  function cleanDef(d) {
    if (!isObj(d)) throw new Error('definição inválida');
    const geo = cleanGeo(d.geo);
    const out = {name: cleanText(d.name, 80, 'Móvel'), cat: cleanText(d.cat, 40, 'geral').replace(/[^a-z0-9_-]/gi, '') || 'geral', geo, box: box(geo.v)};
    if (d.gen != null) { const g = cleanText(d.gen, 64); if (g) out.gen = g; }
    if (d.v === 2) out.v = 2;
    if (d.tpl != null) out.tpl = typeof d.tpl === 'string' ? cleanText(d.tpl, 80) : plain(d.tpl);
    for (const k of ['params', 'slots', 'ov', 'mats', 'parts', 'anchor', 'alt']) if (d[k] != null) out[k] = plain(d[k]);
    if (d.parts != null) {
      if (!Array.isArray(out.parts)) throw new Error('mapa de peças inválido');
      const nf = geo.f.length;
      out.parts = out.parts.filter(p => {
        const a = Array.isArray(p) ? [p[1], p[2]] : isObj(p) ? [p.f0, p.f1] : [];
        return Number.isInteger(a[0]) && Number.isInteger(a[1]) && a[0] >= 0 && a[1] <= nf && a[0] < a[1];
      });
    }
    if (d.cut != null) { if (!isObj(d.cut) || !Object.keys(d.cut).every(k => fin(d.cut[k]))) throw new Error('vão inválido'); out.cut = plain(d.cut); }
    return out;
  }

  /* ---- miniatura ---- */
  const THUMB_RE = /^data:image\/(png|webp|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
  function b64ToU8(b64) {
    if (typeof Buffer !== 'undefined' && !root.atob) return new Uint8Array(Buffer.from(b64, 'base64'));
    const s = root.atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u;
  }
  function u8ToB64(u8) {
    if (typeof Buffer !== 'undefined' && !root.btoa) return Buffer.from(u8).toString('base64');
    let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return root.btoa(s);
  }
  function imgType(u8) {
    if (!u8 || u8.length < 12) return null;
    if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return 'png';
    if (u8[0] === 0xff && u8[1] === 0xd8 && u8[2] === 0xff) return 'jpeg';
    if (u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) return 'webp';
    return null;
  }
  // devolve uma data URL refeita a partir dos bytes (ou null): o tipo vem dos bytes, não do nome nem do texto
  function thumbFromBytes(u8) { const t = imgType(u8); return t && u8.length <= LIMITS.thumb ? 'data:image/' + t + ';base64,' + u8ToB64(u8) : null; }
  function cleanThumb(s) {
    if (typeof s !== 'string' || s.length > LIMITS.thumb * 1.4) return null;
    const m = THUMB_RE.exec(s); if (!m) return null;
    try { return thumbFromBytes(b64ToU8(m[2])); } catch (e) { return null; }
  }
  function thumbBytes(s) { const m = typeof s === 'string' && THUMB_RE.exec(s); if (!m) return null; try { const u = b64ToU8(m[2]); const t = imgType(u); return t ? {u8: u, ext: t === 'jpeg' ? 'jpg' : t} : null; } catch (e) { return null; } }

  /* ---- ficha ---- */
  const MOUNTS = ['floor', 'wall', 'ceiling'];
  function cleanEntry(e, opts) {
    opts = opts || {};
    if (!isObj(e)) throw new Error('não é um móvel');
    const def = cleanDef(e.def);
    const now = Date.now(), t = x => (fin(x) && x > 0 && x < 4e12 ? Math.round(x) : typeof x === 'string' && Date.parse(x) ? Date.parse(x) : now);
    const out = {
      id: !opts.newId && validId(e.id) ? e.id : uid(),
      name: cleanText(e.name != null ? e.name : def.name, 60, 'Móvel sem nome'),
      cat: cleanText(e.cat || def.cat, 40, 'geral').replace(/[^a-z0-9_-]/gi, '') || 'geral',
      def, thumb: cleanThumb(e.thumb),
      base: e.base != null ? cleanText(e.base, 60) : '',
      mount: MOUNTS.includes(e.mount) ? e.mount : 'floor',
      created: t(e.created), modified: t(e.modified || e.created), uses: Number.isInteger(e.uses) && e.uses >= 0 ? Math.min(e.uses, 1e6) : 0,
      deletedAt: fin(e.deletedAt) ? e.deletedAt : null
    };
    def.name = out.name;
    return out;
  }
  // medidas (largura × fundo × altura) a partir da caixa
  function dims(def) { const b = def && def.box; return b ? {w: b[1][0] - b[0][0], d: b[1][2] - b[0][2], h: b[1][1] - b[0][1]} : {w: 0, d: 0, h: 0}; }

  /* ---- ficheiro ---- */
  async function sha256(u8) {
    try { const c = root.crypto; if (!(c && c.subtle)) return null; const d = await c.subtle.digest('SHA-256', u8); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { return null; }
  }
  async function pack(entry, F, appVersion) {
    if (!F || !F.zipSync) throw new Error('fflate em falta');
    const e = cleanEntry(entry), enc = s => F.strToU8(s);
    const def = enc(JSON.stringify(e.def));
    const th = thumbBytes(e.thumb);
    const files = [{path: 'def.json', size: def.length, sha256: await sha256(def)}];
    if (th) files.push({path: 'thumb.' + th.ext, size: th.u8.length, sha256: await sha256(th.u8)});
    const d = dims(e.def);
    const manifest = {format: FORMAT, v: VERSION, app: {name: 'Skretch Down', version: appVersion || null, minReader: '0.4.3'},
      id: e.id, name: e.name, cat: e.cat, base: e.base, mount: e.mount, created: new Date(e.created).toISOString(), modified: new Date(e.modified).toISOString(),
      dims: {w: +d.w.toFixed(4), d: +d.d.toFixed(4), h: +d.h.toFixed(4)}, faces: e.def.geo.f.length, files};
    const entries = {mimetype: [enc(MIME), {level: 0}], 'manifest.json': [enc(JSON.stringify(manifest, null, 2)), {level: 6}], 'def.json': [def, {level: 6}]};
    if (th) entries['thumb.' + th.ext] = [th.u8, {level: 0}];
    return F.zipSync(entries);
  }
  // lê os bytes de um .skretch-movel (ZIP ou JSON) → ficha limpa. Lança Error com mensagem em pt-PT.
  async function unpack(u8, F) {
    if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    if (u8.length > LIMITS.file) throw new Error('O ficheiro é demasiado grande (máximo 20 MB).');
    const isZip = u8[0] === 0x50 && u8[1] === 0x4b && u8[2] === 0x03 && u8[3] === 0x04;
    if (!isZip) {
      let o; try { o = safeParse(new TextDecoder('utf-8').decode(u8).replace(/^\uFEFF/, '')); } catch (e) { throw new Error('Este ficheiro não é um móvel do Skretch Down.'); }
      if (!isObj(o) || (o.kind !== FORMAT && o.format !== FORMAT)) throw new Error('Este ficheiro não é um móvel do Skretch Down.');
      if (fin(o.v) && o.v > VERSION) throw new Error('Este móvel foi feito numa versão mais recente da app. Atualiza a app para o abrir.');
      try { return cleanEntry({id: o.id, name: o.name, cat: o.cat, base: o.base, mount: o.mount, created: o.created, modified: o.modified, thumb: o.thumb, def: o.def || (o.tpl && o.tpl.geo ? o.tpl : null)}); }
      catch (e) { throw new Error('O móvel está estragado (' + e.message + ').'); }
    }
    if (!F || !F.unzipSync) throw new Error('fflate em falta');
    let count = 0, total = 0, bad = null, files;
    const want = new Set(['mimetype', 'manifest.json', 'def.json', 'thumb.png', 'thumb.webp', 'thumb.jpg']);
    try {
      files = F.unzipSync(u8, {filter: f => {
        count++; total += f.originalSize || 0;
        if (/(^|[\\/])\.\.([\\/]|$)/.test(f.name) || /^[\\/]/.test(f.name) || /^[a-z]:/i.test(f.name)) bad = 'caminho inválido no ficheiro';
        if (count > LIMITS.entries || total > LIMITS.unzip) bad = 'o ficheiro tem demasiado conteúdo';
        if (f.name === 'def.json' && (f.originalSize || 0) > LIMITS.def) bad = 'o móvel é demasiado grande';
        return !bad && want.has(f.name) && (f.originalSize || 0) <= (f.name === 'def.json' ? LIMITS.def : f.name === 'manifest.json' ? 65536 : LIMITS.thumb);
      }});
    } catch (e) { throw new Error('O ficheiro está estragado ou não é um móvel.'); }
    if (bad) throw new Error('Ficheiro recusado: ' + bad + '.');
    if (!files['manifest.json'] || !files['def.json']) throw new Error('Este ficheiro não é um móvel do Skretch Down.');
    const txt = x => F.strFromU8(x);
    let man; try { man = safeParse(txt(files['manifest.json'])); } catch (e) { throw new Error('O ficheiro está estragado (manifesto ilegível).'); }
    if (!isObj(man) || man.format !== FORMAT) throw new Error('Este ficheiro não é um móvel do Skretch Down.');
    if (!(fin(man.v) && man.v <= VERSION)) throw new Error('Este móvel foi feito numa versão mais recente da app. Atualiza a app para o abrir.');
    if (Array.isArray(man.files)) for (const f of man.files) {
      if (!isObj(f) || typeof f.path !== 'string' || !files[f.path] || typeof f.sha256 !== 'string') continue;
      const h = await sha256(files[f.path]); if (h == null) continue;
      if (h !== f.sha256) throw new Error('O ficheiro está estragado (' + f.path.slice(0, 20) + ' não confere).');
    }
    let def; try { def = safeParse(txt(files['def.json'])); } catch (e) { throw new Error('O móvel dentro do ficheiro está estragado.'); }
    const tf = ['thumb.png', 'thumb.webp', 'thumb.jpg'].find(k => files[k]);
    try {
      const e = cleanEntry({id: man.id, name: man.name, cat: man.cat, base: man.base, mount: man.mount, created: man.created, modified: man.modified, def});
      e.thumb = tf ? thumbFromBytes(files[tf]) : null;
      return e;
    } catch (e) { throw new Error('O móvel está estragado (' + e.message + ').'); }
  }

  /* ---- projetos: meta.lib ---- */
  // junta ao modelo (texto JSON) as fichas dos meus móveis que ele usa (defs com «my»), para um .skretch partilhado
  // levar os móveis consigo. get(id) → ficha ou null. Devolve o texto (igual se nada mudou).
  function embedLib(json, get) {
    let m; try { m = JSON.parse(json); } catch (e) { return json; }
    if (!m || !isObj(m.defs)) return json;
    const used = new Set(); for (const k in m.defs) { const d = m.defs[k]; if (d && validId(d.my)) used.add(d.my); }
    if (!used.size) return json;
    const lib = {};
    for (const id of used) {
      const e = get(id); if (!e) continue;
      try { const c = cleanEntry(e); c.id = id; lib[id] = {kind: FORMAT, v: VERSION, id, name: c.name, cat: c.cat, base: c.base, mount: c.mount, created: c.created, modified: c.modified, thumb: c.thumb, def: c.def}; } catch (x) {}
    }
    if (!Object.keys(lib).length) return json;
    m.meta = isObj(m.meta) ? m.meta : {};
    m.meta.lib = Object.assign(isObj(m.meta.lib) ? m.meta.lib : {}, lib);
    return JSON.stringify(m);
  }
  // lê meta.lib de um modelo (vindo de fora): fichas limpas, as inválidas ficam de fora
  function readLib(model) {
    const lib = model && isObj(model.meta) && isObj(model.meta.lib) ? model.meta.lib : null; if (!lib) return [];
    const out = [];
    for (const k of Object.keys(lib).slice(0, 200)) { if (!validId(k)) continue; try { const e = cleanEntry(lib[k]); e.id = k; out.push(e); } catch (x) {} }
    return out;
  }

  const api = {FORMAT, VERSION, MIME, LIMITS, safeParse, plain, cleanGeo, cleanDef, cleanEntry, cleanThumb, thumbFromBytes, dims, uid, validId, pack, unpack, embedLib, readLib, box};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SkretchMovel = api;
})(typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this);
