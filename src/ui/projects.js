/* Skretch Down v0.4 — projetos: galeria «Os teus projetos», novo projeto a partir de modelos, menu do projeto,
   histórico de versões, gravação automática no IndexedDB, exportar (.skretch, PNG, GLB, OBJ) e importar.
   Depende de: SkretchApp (app.js), SkretchStore (platform/store.js), SkretchPlans (platform/plans.js).
   fflate e GLTFExporter carregam-se só quando são precisos.
   API pública: window.SkretchProjects = {open, list, current, showGallery, hideGallery, rename, onChange, status, ...} */
(function () {
  'use strict';
  const A = window.SkretchApp, SS = window.SkretchStore, PL = window.SkretchPlans;
  if (!A || !SS) { console.warn('projetos: SkretchApp ou SkretchStore em falta'); return; }
  const K = A.K, EXT = A.EXT;
  const KEY = 'skretch.model.v3';
  const MIRROR_MAX = 2e6;              // espelho em localStorage só até 2 MB (o localStorage tem ~5 MB por origem)
  const DEBOUNCE = 800, MAX_WAIT = 5000; // gravação automática: 800 ms sem alterações, no máximo 5 s
  const AUTO_VERSION_MS = 10 * 60e3, THUMB_MS = 2 * 60e3;
  const MIME = 'application/vnd.skretchdown.project+zip';
  const SCHEMA = 3, CONTAINER = 1;
  const MAX_FILE = 100 * 1024 * 1024, MAX_UNZIP = 300 * 1024 * 1024, MAX_ENTRIES = 500;
  // o fflate corta cada entrada ao tamanho declarado no diretório central, por isso estes limites também travam bombas zip
  const MAX_MODEL = 64 * 1024 * 1024, MAX_THUMB = 8 * 1024 * 1024;
  const appVersion = () => (window.SkretchPlatform && window.SkretchPlatform.version) || '0.4.0';

  /* ================= pequenos utilitários de DOM ================= */
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    more: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>',
    star: '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 4.5v3.8h3.8"/><path d="M12 8v4.2l2.8 1.8"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2h9.2l.9-12.2M10 10.5v5.5M14 10.5v5.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
    edit: '<path d="M4.5 19.5h4l10-10a2.8 2.8 0 0 0-4-4l-10 10z"/><path d="m13.5 6.5 4 4"/>',
    up: '<path d="M12 15V4.5M8 8.5l4-4 4 4"/><path d="M5 13.5v4.5A1.5 1.5 0 0 0 6.5 19.5h11a1.5 1.5 0 0 0 1.5-1.5v-4.5"/>',
    down: '<path d="M12 4.5V15M8 11l4 4 4-4"/><path d="M5 13.5v4.5A1.5 1.5 0 0 0 6.5 19.5h11a1.5 1.5 0 0 0 1.5-1.5v-4.5"/>',
    open: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13"/><path d="M17.5 13.5v4.5a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4.5"/>',
    restore: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 4.5v3.8h3.8"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    sort: '<path d="M8 4.5v15M4.5 8 8 4.5 11.5 8M16 19.5v-15M12.5 16l3.5 3.5 3.5-3.5"/>',
    gear: '<path d="M10.3 3.5h3.4l.5 2.4 1.6.9 2.3-.8 1.7 2.9-1.8 1.6v1.9l1.8 1.6-1.7 2.9-2.3-.8-1.6.9-.5 2.4h-3.4l-.5-2.4-1.6-.9-2.3.8-1.7-2.9 1.8-1.6v-1.9L4.2 8.9l1.7-2.9 2.3.8 1.6-.9z"/><circle cx="12" cy="12" r="2.8"/>',
    file: '<path d="M6.5 3.5h7l4 4v13h-11z"/><path d="M13.5 3.5v4h4"/>',
    ruler: '<path d="m3.5 15.5 12-12 5 5-12 12z"/><path d="m7 12 1.8 1.8M9.8 9.2l1.8 1.8M12.6 6.4l1.8 1.8"/>',
    pencil: '<path d="M4.5 19.5 6 14 15.5 4.5l4 4L10 18z"/><path d="M13.5 6.5l4 4"/>',
    back: '<path d="M19 12H5.5M11 6l-6 6 6 6"/>',
    bookmark: '<path d="M7 4.5h10v15l-5-3.5-5 3.5z"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 9a4.8 4.8 0 0 1-.5 9.5z"/>',
    chev: '<path d="m9.5 6 6 6-6 6"/>',
    image: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.7"/><path d="m4 17 5-5 4 4 2.5-2.5L20 18"/>',
    cube: '<path d="m12 3.5 8 4.5v8l-8 4.5-8-4.5V8z"/><path d="m4 8 8 4.5L20 8M12 12.5v8"/>',
    home: '<path d="M4.5 20V10.5L12 4.5l7.5 6V20h-5v-5.5h-5V20z"/>',
  };
  const icon = (n, cls) => '<svg class="pj-i' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  }
  const raf2 = fn => requestAnimationFrame(() => requestAnimationFrame(fn));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const idle = fn => (window.requestIdleCallback ? requestIdleCallback(fn, {timeout: 1500}) : setTimeout(fn, 60));

  /* ================= texto ================= */
  const NF1 = new Intl.NumberFormat('pt-PT', {maximumFractionDigits: 1});
  const NF2 = new Intl.NumberFormat('pt-PT', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const hhmm = d => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  function rel(t, now = Date.now()) {
    const s = (now - t) / 1000, d = new Date(t);
    if (s < 45) return 'agora';
    if (s < 3600) return 'há ' + Math.max(1, Math.round(s / 60)) + ' min';
    const days = Math.round((dayStart(now) - dayStart(t)) / 864e5);
    if (days === 0) return 'hoje, ' + hhmm(d);
    if (days === 1) return 'ontem, ' + hhmm(d);
    if (days < 7) return DIAS[d.getDay()];
    return d.getDate() + ' ' + MESES[d.getMonth()] + (d.getFullYear() !== new Date(now).getFullYear() ? ' ' + d.getFullYear() : '');
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function dayLabel(t, now = Date.now()) {
    const days = Math.round((dayStart(now) - dayStart(t)) / 864e5), d = new Date(t);
    return days === 0 ? 'Hoje' : days === 1 ? 'Ontem' : d.getDate() + ' ' + MESES[d.getMonth()] + (d.getFullYear() !== new Date(now).getFullYear() ? ' ' + d.getFullYear() : '');
  }
  const kb = n => n < 1024 ? n + ' B' : n < 1048576 ? NF1.format(n / 1024) + ' KB' : NF1.format(n / 1048576) + ' MB';
  function statsLine(p) {
    const s = p.stats || {}, out = [];
    if (s.area > 0.05) out.push(NF1.format(s.area) + ' m²');
    if (s.objects) out.push(s.objects + (s.objects === 1 ? ' objeto' : ' objetos'));
    if (!out.length) out.push(s.faces ? (s.faces + ' faces') : 'vazio');
    return out.join(' · ');
  }
  const defaultName = () => { const d = new Date(); return 'Casa ' + d.getDate() + ' ' + MESES[d.getMonth()]; };

  /* ================= estatísticas do modelo ================= */
  // área: faces viradas para cima ao nível mais baixo (o chão); sem chão, a planta das faces de baixo. Objetos: instâncias.
  function statsOf(m) {
    if (typeof m === 'string') m = SS.parseModel(m);
    if (!m || !Array.isArray(m.v)) return null;
    const V = m.v, F = Array.isArray(m.f) ? m.f : [];
    let minY = Infinity; for (const p of V) if (p && p[1] < minY) minY = p[1];
    const ar = L => { let s = 0; for (let i = 0; i < L.length; i++) { const a = V[L[i]], b = V[L[(i + 1) % L.length]]; if (!a || !b) return 0; s += a[0] * b[2] - b[0] * a[2]; } return Math.abs(s) / 2; };
    const Ys = Array.isArray(m.levels) && m.levels.length ? m.levels.map(l => l.y) : [minY];   // v0.6: o chão de todos os pisos
    let up = 0, dn = 0;
    for (const f of F) {
      if (!f || !Array.isArray(f.o) || f.o.length < 3) continue;
      if (!f.o.every(i => V[i]) || !Ys.some(y => f.o.every(i => Math.abs(V[i][1] - y) < 0.02))) continue;
      let n; try { n = K.faceNormal(m, f); } catch (e) { continue; }
      const a = ar(f.o) - (f.h || []).reduce((s, L) => s + ar(L), 0);
      if (n[1] > 0.9) up += a; else if (n[1] < -0.9) dn += a;
    }
    const xs = V.map(p => p[0]), zs = V.map(p => p[2]);
    return {area: Math.round((up || dn) * 10) / 10, objects: Array.isArray(m.inst) ? m.inst.length : 0, faces: F.length,
      w: V.length ? Math.round((Math.max(...xs) - Math.min(...xs)) * 100) / 100 : 0, d: V.length ? Math.round((Math.max(...zs) - Math.min(...zs)) * 100) / 100 : 0};
  }

  const isEmptyModel = m => !m || (!(m.f && m.f.length) && !(m.e && m.e.length) && !(m.inst && m.inst.length) && !m.site);

  /* ================= estado ================= */
  let store = null, ready = false, cur = null, projects = [];
  let status = 'saved', dirty = false, lastJson = null, tDeb = 0, tMax = 0, saving = null, suppress = 0;
  let lastVersionAt = Date.now(), editsSinceVersion = 0, lastThumbAt = 0, thumbDirty = false, errWarned = 0;
  const listeners = new Set();
  // recurso enquanto a barra de cima da v0.4 não mostra o nome: título = nome do projeto, subtítulo = estado real da gravação.
  // (a barra nova pode desligar isto com window.SkretchUI = {handlesProjectName: true} e usar onChange)
  function topFallback() {
    if (window.SkretchUI && window.SkretchUI.handlesProjectName) return;
    const t = document.querySelector('#top .ttl'), sm = document.querySelector('#top h1 small');
    if (t) t.textContent = cur ? cur.name : 'Skretch Down';
    if (sm && store) { sm.textContent = status === 'saving' ? 'A guardar…' : status === 'error' ? 'Não guardado' : 'Guardado'; sm.classList.toggle('err', status === 'error'); }
  }
  function emit(why) {
    try { topFallback(); } catch (e) {} const info = {why, current: cur ? Object.assign({}, cur) : null, status}; listeners.forEach(fn => { try { fn(info); } catch (e) { console.warn(e); } }); }
  function setStatus(s) { if (s === status) return; status = s; emit('status'); updPills(); }

  /* ================= gravação automática ================= */
  function onSave(json) {
    if (store) writeMirror(json); // com o IndexedDB ativo, o app.js deixa o espelho para aqui
    if (suppress) return;
    lastJson = json; dirty = true; thumbDirty = true; editsSinceVersion++;
    if (!store) return; // ainda a arrancar (ou modo antigo): grava quando ficar pronto
    setStatus('saving');
    clearTimeout(tDeb); tDeb = setTimeout(flush, DEBOUNCE);
    if (!tMax) tMax = setTimeout(flush, MAX_WAIT);
  }
  // espelho de compatibilidade (o app.js escreve-o; aqui só se lê o hash para saber quem é mais recente no arranque)
  // Espelho de compatibilidade (localStorage 'skretch.model.v3', lido pela 0.3.x num recuo do OTA) + 'skretch.mirror.v4' = {rev, h, id}.
  // rev sobe a cada gravação; o IndexedDB guarda o rev da cabeça (kv mirrorRev). No arranque: espelho com rev maior → ainda não
  // chegou ao IndexedDB (a app fechou antes); rev menor ou igual → o IndexedDB é mais recente; hash diferente do registado →
  // o espelho foi mudado por fora (a 0.3.x depois de um recuo) e ganha.
  const MKEY = 'skretch.mirror.v4';
  let mirRev = 0, mirJson = null;
  function writeMirror(json) {
    if (json.length > MIRROR_MAX) return;
    try { localStorage.setItem(KEY, json); } catch (e) { return; }
    mirRev++; mirJson = json;
    try { localStorage.setItem(MKEY, JSON.stringify({rev: mirRev, h: SS.hash(json), id: cur ? cur.id : null})); } catch (e) {}
  }
  const readMirror = () => { try { const o = JSON.parse(localStorage.getItem(MKEY) || 'null'); return o && typeof o.rev === 'number' ? o : null; } catch (e) { return null; } };
  const mirrorKv = json => (json === mirJson ? {mirrorRev: mirRev} : {});
  const putKv = (S, o) => Object.keys(o).forEach(k => S.kv.put({k, v: o[k]}));
  function flush() {
    clearTimeout(tDeb); clearTimeout(tMax); tDeb = tMax = 0;
    if (!ready || !store) return Promise.resolve();
    const run = async () => {
      if (!dirty) return;
      dirty = false;
      const json = lastJson != null ? lastJson : A.snapJ(), rev = json === mirJson ? mirRev : null;
      try {
        const stats = statsOf(A.model);
        if (!cur) {
          // projeto novo «preguiçoso»: só nasce quando se desenha alguma coisa
          cur = await store.create({name: defaultName(), json, stats, app: appVersion()});
          lastVersionAt = Date.now(); SS.persist();
          await store.kvSet('lastOpen', cur.id);
        }
        cur = await store.saveHead(cur.id, json, {stats, kv: Object.assign({lastOpen: cur.id}, rev != null ? {mirrorRev: rev} : {})});
        upsert(cur);
        if (!dirty) setStatus('saved');
        emit('saved');
        if (Date.now() - lastVersionAt >= AUTO_VERSION_MS && editsSinceVersion > 0) {
          lastVersionAt = Date.now(); editsSinceVersion = 0;
          const thumb = await thumbBlob().catch(() => null);
          await store.addVersion(cur.id, {kind: 'auto', json, stats, thumb});
        }
        if (thumbDirty && Date.now() - lastThumbAt > THUMB_MS) idle(() => saveThumb());
      } catch (e) {
        console.warn('gravar falhou', e); dirty = true; setStatus('error');
        if (Date.now() - errWarned > 60000) { errWarned = Date.now(); A.toast('Não foi possível guardar. Exporta o projeto para não o perderes.'); }
      }
    };
    saving = (saving || Promise.resolve()).then(run, run);
    return saving;
  }
  async function flushNow() { if (dirty) await flush(); else if (saving) await saving; }

  /* ================= miniaturas ================= */
  function canvasBlob(c, type, q) { return new Promise(res => { try { c.toBlob(b => res(b), type, q); } catch (e) { res(null); } }); }
  async function thumbBlob() {
    if (!A.shot) return null;
    const big = A.shot(1024, 768, {iso: true}), c = document.createElement('canvas'); c.width = 512; c.height = 384;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(big, 0, 0, 512, 384);
    let b = await canvasBlob(c, 'image/webp', 0.84);
    if (!b || b.type !== 'image/webp') b = await canvasBlob(c, 'image/jpeg', 0.86);
    return b;
  }
  async function saveThumb() {
    if (!store || !cur) return;
    try {
      const st = store, id = cur.id; // (podem mudar enquanto a imagem se faz: treino da Academia)
      thumbDirty = false; lastThumbAt = Date.now();
      const b = await thumbBlob(); if (!b || st !== store) return;
      await st.setThumb(id, b); dropThumb(id); emit('thumb');
      if (gal.classList.contains('in')) renderGallery();
    } catch (e) { console.warn('miniatura', e); }
  }
  const thumbURL = new Map(); // id → url (object URL)
  function dropThumb(id) { const u = thumbURL.get(id); if (u) { URL.revokeObjectURL(u); thumbURL.delete(id); } }
  async function getThumbURL(id) {
    if (thumbURL.has(id)) return thumbURL.get(id);
    const b = store ? await store.getThumb(id).catch(() => null) : null;
    const u = b ? URL.createObjectURL(b) : null; if (u) thumbURL.set(id, u);
    return u;
  }
  const PH_HOUSE = '<svg viewBox="0 0 64 48"><path d="M10 40V22L32 8l22 14v18z"/><path d="M10 22h44M24 40V29h16v11"/></svg>';
  // caixa da miniatura com esqueleto enquanto carrega
  function thumbBox(id, cls, urlPromise) {
    const box = h('div', {class: 'pj-th sk' + (cls ? ' ' + cls : '')});
    (urlPromise || getThumbURL(id)).then(u => {
      box.classList.remove('sk');
      if (!u) { box.append(h('div', {class: 'pj-ph', html: PH_HOUSE})); return; }
      const img = h('img', {alt: '', decoding: 'async', draggable: 'false'});
      img.onload = () => img.classList.add('ok'); img.onerror = () => { img.remove(); box.append(h('div', {class: 'pj-ph', html: PH_HOUSE})); };
      img.src = u; box.append(img);
    });
    return box;
  }

  /* ================= folhas, diálogos e avisos ================= */
  const stack = [];
  function sheet(o) {
    const scrim = h('div', {class: 'pj-scrim' + (o.full ? ' full' : '') + (o.dialog ? ' dlg' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title || ''});
    const panel = h('div', {class: 'pj-panel'});
    const grab = h('div', {class: 'pj-grab'});
    const hd = h('div', {class: 'pj-hd'});
    if (o.back) hd.append(h('button', {class: 'pj-ib', 'aria-label': 'Voltar', html: icon('back'), onclick: () => api.close()}));
    hd.append(h('div', null, h('h3', {text: o.title || ''}), o.sub ? h('p', {text: o.sub}) : null));
    if (o.headExtra) hd.append(o.headExtra);
    if (!o.dialog && !o.back) hd.append(h('button', {class: 'pj-ib', 'aria-label': 'Fechar', html: icon('x'), onclick: () => api.close()}));
    const bd = h('div', {class: 'pj-bd'}), ft = h('div', {class: 'pj-ft'});
    panel.append(grab, hd, bd); if (o.foot !== false) panel.append(ft);
    scrim.append(panel);
    const api = {
      el: scrim, panel, body: bd, foot: ft, head: hd, closed: false,
      close(v) {
        if (api.closed) return; api.closed = true;
        const i = stack.indexOf(api); if (i >= 0) stack.splice(i, 1);
        scrim.classList.remove('in'); panel.style.transform = '';
        setTimeout(() => scrim.remove(), 320);
        if (o.onClose) o.onClose(v);
      },
    };
    scrim.addEventListener('click', e => { if (e.target === scrim && !o.modal) api.close(); });
    // arrastar a pega para baixo fecha (como nas folhas do sistema)
    let dy0 = null, dyT = 0;
    grab.addEventListener('pointerdown', e => { dy0 = e.clientY; dyT = performance.now(); try { grab.setPointerCapture(e.pointerId); } catch (x) {} panel.style.transition = 'none'; });
    grab.addEventListener('pointermove', e => { if (dy0 == null) return; const d = Math.max(0, e.clientY - dy0); panel.style.transform = 'translateY(' + d + 'px)'; });
    const end = e => { if (dy0 == null) return; const d = e.clientY - dy0, v = d / Math.max(1, performance.now() - dyT); dy0 = null; panel.style.transition = ''; if (d > 110 || v > 0.6) api.close(); else panel.style.transform = ''; };
    grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
    document.body.append(scrim); stack.push(api);
    raf2(() => scrim.classList.add('in'));
    return api;
  }
  function confirmDlg(o) {
    return new Promise(res => {
      const s = sheet({title: o.title, sub: o.text, dialog: true, onClose: v => res(!!v)});
      s.foot.append(h('button', {class: 'pj-btn sec', text: o.cancel || 'Cancelar', onclick: () => s.close(false)}),
        h('button', {class: 'pj-btn ' + (o.danger ? 'danger' : 'pri'), text: o.ok || 'OK', onclick: () => s.close(true)}));
    });
  }
  function promptDlg(o) {
    return new Promise(res => {
      const s = sheet({title: o.title, sub: o.text, dialog: true, onClose: v => res(v == null ? null : v)});
      const inp = h('input', {class: 'pj-in', value: o.value || '', maxlength: String(o.max || 80), 'aria-label': o.title, enterkeyhint: 'done', autocomplete: 'off'});
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); s.close(inp.value); } e.stopPropagation(); });
      s.body.append(inp);
      s.foot.append(h('button', {class: 'pj-btn sec', text: 'Cancelar', onclick: () => s.close(null)}), h('button', {class: 'pj-btn pri', text: o.ok || 'Guardar', onclick: () => s.close(inp.value)}));
      setTimeout(() => { inp.focus(); inp.select(); }, 60);
    });
  }
  let snackEl = null, snackT = 0;
  function snack(text, action, fn, ms = 5000) {
    // no editor, a snackbar da casca (por cima da doca, com o mesmo aspeto das outras); na galeria, a própria
    const SH = window.SkretchShell;
    if (SH && SH.snack && !galleryOpen()) { if (snackEl) snackEl.remove(); SH.snack(text, action ? {label: action, fn} : null); return; }
    if (snackEl) snackEl.remove();
    const el = snackEl = h('div', {class: 'pj-snack', role: 'status'}, h('span', {text}));
    if (action) el.append(h('button', {text: action, onclick: () => { hide(); fn && fn(); }}));
    document.body.append(el); raf2(() => el.classList.add('in'));
    function hide() { el.classList.remove('in'); setTimeout(() => el.remove(), 400); if (snackEl === el) snackEl = null; }
    clearTimeout(snackT); snackT = setTimeout(hide, ms);
  }
  async function busy(text, fn) {
    const el = h('div', {class: 'pj-busy'}, h('div', null, h('i'), h('span', {text})));
    const t = setTimeout(() => document.body.append(el), 180);
    try { return await fn(); } finally { clearTimeout(t); el.remove(); }
  }

  /* ================= abrir, criar, mudar de projeto ================= */
  function upsert(p) { const i = projects.findIndex(x => x.id === p.id); if (i >= 0) projects[i] = p; else projects.unshift(p); }
  async function refresh() { if (store) projects = await store.list(); return projects; }
  // põe um modelo no editor sem o tratar como alteração; escreve o espelho e devolve o JSON exato que ficou
  function loadIntoEditor(m) {
    // se o modelo rebentar ao abrir, o editor volta ao que estava (nunca fica com um modelo partido na memória)
    const prev = A.snapJ();
    suppress++;
    try { A.openModel(m); A.save(); }
    catch (e) { try { A.openModel(JSON.parse(prev)); A.save(); } catch (x) {} throw e; }
    finally { suppress--; }
    dirty = false; lastJson = null; clearTimeout(tDeb); clearTimeout(tMax); tDeb = tMax = 0;
    return A.snapJ();
  }
  async function leaveCurrent() {
    await flushNow();
    if (cur && thumbDirty) await saveThumb();
  }
  async function open(id, o = {}) {
    if (!store) return false;
    if (cur && cur.id === id && !o.force) { hideGallery(); return true; }
    await leaveCurrent();
    const p = await store.get(id), json = await store.head(id), m = SS.parseModel(json);
    if (!p || !m) { A.toast('Não consegui abrir este projeto.'); return false; }
    let j;
    try { j = loadIntoEditor(m); } catch (e) { console.warn(e); A.toast('Este projeto tem um problema e não abriu.'); return false; }
    cur = await store.update(id, {opened: Date.now()});
    // o modelo pode mudar ao abrir (migração do kernel): a cabeça fica igual ao espelho, sem mexer na data
    if (j !== json) cur = await store.saveHead(id, j, {modified: p.modified, stats: statsOf(A.model), kv: Object.assign({lastOpen: id}, mirrorKv(j))});
    else await store.tx(['kv'], 'readwrite', S => putKv(S, Object.assign({lastOpen: id}, mirrorKv(j))));
    upsert(cur); lastVersionAt = Date.now(); editsSinceVersion = 0; thumbDirty = false; lastThumbAt = Date.now();
    setStatus('saved'); emit('open');
    if (!o.stay) hideGallery();
    // sem miniatura? (projetos importados ou criados noutra versão) — tirar uma agora
    if (!(await store.getThumb(id))) raf2(() => saveThumb());
    return true;
  }
  async function createProject({name, model, json, stats, thumb, origin}) {
    await leaveCurrent();
    const m = model || SS.parseModel(json) || K.create();
    let j;
    try { j = loadIntoEditor(m); } catch (e) { console.warn(e); A.toast('Este projeto tem um problema e não abriu.'); return null; }
    cur = await store.create({name: name || defaultName(), json: j, stats: stats || statsOf(A.model), thumb, origin, app: appVersion()});
    await store.tx(['kv'], 'readwrite', S => putKv(S, Object.assign({lastOpen: cur.id}, mirrorKv(j))));
    upsert(cur); lastVersionAt = Date.now(); editsSinceVersion = 0; setStatus('saved'); emit('open');
    SS.persist();
    hideGallery();
    if (!thumb) raf2(() => saveThumb());
    return cur;
  }
  // guardar o estado atual como versão com nome (do menu, da pesquisa ou da folha de versões)
  async function saveVersion(id) {
    if (!id) { await ensureCurrent(); id = cur && cur.id; }
    if (!id) { A.toast('Desenha alguma coisa primeiro: as versões são do projeto.'); return null; }
    const n = await promptDlg({title: 'Nova versão', text: 'Dá-lhe um nome para a encontrares depois.', value: 'Versão de ' + hhmm(new Date()), ok: 'Guardar', max: 60});
    if (n == null) return null;
    const here = cur && cur.id === id;
    if (here) await flushNow();
    const st = store, json = await st.head(id), th = here ? await thumbBlob().catch(() => null) : await st.getThumb(id);
    const v = await st.addVersion(id, {kind: 'named', name: n.trim() || 'Versão sem nome', json, stats: statsOf(json), thumb: th});
    snack('Versão «' + v.name + '» guardada'); emit('version');
    return v;
  }
  // projeto novo a partir de uma planta (ecrã vazio, pesquisa). Um projeto aberto e vazio é substituído, não fica perdido na galeria.
  async function newFromTemplate(key) {
    if (!store || !PL) return null;
    const r = PL.plan(key, +(window.SkretchSettings || {}).wallHeight || 2.7);
    if (!r.ok) { A.toast(r.reason || 'Não consegui fazer esta planta'); return null; }
    const old = cur && isEmptyModel(A.model) ? cur.id : null;
    const name = PL.PLANS[key].name;
    const p = await createProject({name: uniqueName(name), model: r.model, origin: 'modelo:' + key});
    if (!p) return null;
    if (old && old !== p.id) { try { await store.purge(old); dropThumb(old); projects = projects.filter(x => x.id !== old); } catch (e) {} }
    A.setTool && A.setTool('select');
    snack('Planta «' + name + '» pronta · altera à tua medida');
    return p;
  }
  async function rename(id, name) {
    if (!store) return null;
    id = id || (cur && cur.id); if (!id) return null;
    const p = await store.rename(id, name); if (!p) return null;
    upsert(p); if (cur && cur.id === id) { cur = p; emit('rename'); }
    renderGallery(); return p;
  }
  async function duplicate(id) {
    if (cur && cur.id === id) await leaveCurrent();
    const p = await store.duplicate(id); upsert(p); dropThumb(p.id); renderGallery();
    snack('Cópia criada: «' + p.name + '»'); return p;
  }
  async function toggleFav(id) { const p0 = projects.find(x => x.id === id); const p = await store.update(id, {fav: !(p0 && p0.fav)}); upsert(p); if (cur && cur.id === id) cur = p; renderGallery(); return p; }
  async function trash(id) {
    const p0 = projects.find(x => x.id === id);
    if (cur && cur.id === id) {
      await leaveCurrent();
      // o projeto aberto vai para a reciclagem: o editor fica vazio (o espelho também, para um recuo da app não o mostrar)
      const j = loadIntoEditor(K.create()); cur = null;
      await store.tx(['kv'], 'readwrite', S => putKv(S, Object.assign({lastOpen: null}, mirrorKv(j))));
      emit('close');
    }
    const p = await store.trash(id); upsert(p); renderGallery();
    snack('«' + (p0 ? p0.name : 'Projeto') + '» foi para a Reciclagem', 'Anular', async () => { const r = await store.restore(id); upsert(r); renderGallery(); });
  }
  async function restoreFromTrash(id) { const p = await store.restore(id); upsert(p); renderGallery(); snack('Projeto restaurado'); }
  async function purgeForever(id) {
    const p = projects.find(x => x.id === id);
    const ok = await confirmDlg({title: 'Apagar de vez?', text: '«' + (p ? p.name : '') + '» e as suas versões vão ser apagados. Não dá para desfazer.', ok: 'Apagar de vez', danger: true});
    if (!ok) return;
    await store.purge(id); dropThumb(id); projects = projects.filter(x => x.id !== id); renderGallery();
  }

  /* ================= galeria ================= */
  const gal = h('div', {class: 'pj-gal', 'aria-label': 'Os teus projetos', 'aria-hidden': 'true'});
  const wrap = h('div', {class: 'pj-wrap'});
  gal.append(wrap);
  let filter = 'recent', query = '', sortBy = 'modified';
  const SORTS = {modified: 'Modificado', name: 'Nome', created: 'Criado'};
  let backArmed = 0;

  let galHome = false; // aberta no arranque como ecrã inicial (Voltar sai) ou a partir do desenho (Voltar regressa)
  function showGallery(o) {
    if (!store) { A.toast('Os projetos não estão disponíveis neste aparelho.'); return; }
    galHome = !!(o && o.home);
    if (!gal.isConnected) document.body.append(gal);
    // ao sair do desenho: gravar e atualizar a miniatura
    leaveCurrent().then(() => renderGallery());
    renderGallery();
    gal.setAttribute('aria-hidden', 'false');
    raf2(() => gal.classList.add('in'));
    document.documentElement.classList.add('pj-gallery');
    emit('gallery');
  }
  function hideGallery() {
    gal.classList.remove('in'); gal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('pj-gallery');
    emit('editor');
  }
  const galleryOpen = () => gal.classList.contains('in');

  function visibleList() {
    const q = query.trim().toLocaleLowerCase('pt-PT').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let L = projects.filter(p => (filter === 'trash' ? !!p.deletedAt : !p.deletedAt));
    if (filter === 'fav') L = L.filter(p => p.fav);
    if (q) L = L.filter(p => (p.name + ' ' + (p.notes || '')).toLocaleLowerCase('pt-PT').normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q));
    const by = filter === 'trash' ? 'deleted' : sortBy;
    L.sort((a, b) => by === 'name' ? a.name.localeCompare(b.name, 'pt-PT', {numeric: true}) : by === 'created' ? b.created - a.created : by === 'deleted' ? b.deletedAt - a.deletedAt : b.modified - a.modified);
    return L;
  }
  function pill() {
    const p = h('span', {class: 'pj-pill' + (status === 'saving' ? ' saving' : status === 'error' ? ' err' : '')}, h('i'), h('span', {text: status === 'saving' ? 'A guardar…' : status === 'error' ? 'Não guardado' : 'Guardado'}));
    p.dataset.pill = '1'; return p;
  }
  function updPills() { document.querySelectorAll('.pj-pill[data-pill]').forEach(p => p.replaceWith(pill())); }

  function renderGallery() {
    if (!gal.isConnected) return;
    const st = wrap.scrollTop, active = projects.filter(p => !p.deletedAt), trashN = projects.length - active.length;
    wrap.textContent = '';
    // barra
    const logo = h('img', {src: 'ui/logo.webp', alt: ''});
    wrap.append(h('div', {class: 'pj-bar'},
      h('div', {class: 'pj-brand'}, logo, h('span', {text: 'Skretch Down'})),
      h('button', {class: 'pj-ib', 'aria-label': 'Importar ficheiro', title: 'Importar ficheiro', html: icon('down'), onclick: () => pickFile()}),
      h('button', {class: 'pj-ib', 'aria-label': 'Definições', title: 'Definições', html: icon('gear'), onclick: () => { const b = document.getElementById('settingsBtn'); if (b) b.click(); }}),
      cur ? h('button', {class: 'pj-ib', 'aria-label': 'Voltar ao desenho', title: 'Voltar ao desenho', html: icon('x'), onclick: hideGallery}) : null));
    if (!active.length && !trashN) { wrap.append(emptyState()); return; }
    wrap.append(h('h1', {class: 'pj-h1', text: 'Os teus projetos'}));
    const n = active.length;
    wrap.append(h('p', {class: 'pj-sub', text: (n === 1 ? '1 projeto' : n + ' projetos') + ' · guardados neste telemóvel'}));
    // pesquisa
    const inp = h('input', {type: 'search', placeholder: 'Procurar projetos', value: query, 'aria-label': 'Procurar projetos', enterkeyhint: 'search', autocomplete: 'off'});
    inp.addEventListener('input', () => { query = inp.value; renderList(); });
    inp.addEventListener('keydown', e => e.stopPropagation());
    const tools = h('div', {class: 'pj-tools'}); wrap.append(tools);
    tools.append(h('label', {class: 'pj-search'}, h('span', {html: icon('search')}), inp,
      query ? h('button', {class: 'pj-ib', 'aria-label': 'Limpar', html: icon('x'), onclick: () => { query = ''; renderGallery(); }}) : null));
    // filtros
    const chip = (k, label, ic, count) => h('button', {class: 'pj-chip' + (filter === k ? ' on' : ''), 'aria-pressed': String(filter === k), onclick: () => { filter = k; renderGallery(); }},
      ic ? h('span', {html: icon(ic)}) : null, label, count != null ? h('span', {class: 'n', text: String(count)}) : null);
    tools.append(h('div', {class: 'pj-chips', role: 'toolbar', 'aria-label': 'Filtros'},
      chip('recent', 'Recentes', 'clock'), chip('fav', 'Favoritos', 'star', projects.filter(p => p.fav && !p.deletedAt).length || null),
      chip('trash', 'Reciclagem', 'trash', trashN || null)));
    // continuar
    if (filter === 'recent' && !query && cur && !cur.deletedAt) {
      const c = projects.find(p => p.id === cur.id) || cur;
      const th = thumbBox(c.id); th.append(pill());
      wrap.append(h('div', {class: 'pj-sec'}, h('h2', {text: 'Continuar'})));
      const card = h('button', {class: 'pj-cont', onclick: () => hideGallery(), 'aria-label': 'Continuar ' + c.name}, th,
        h('div', {class: 'pj-cb'}, h('div', null, h('b', {text: c.name}), h('small', {text: cap(rel(c.modified)) + ' · ' + statsLine(c) + (c.stats && c.stats.w > 0.3 ? ' · ' + NF1.format(c.stats.w) + ' × ' + NF1.format(c.stats.d) + ' m' : '')}),
          facts(c)), h('span', {class: 'pj-btn pri', text: 'Abrir'})));
      longPress(card, () => projectMenu(c.id));
      wrap.append(card);
    }
    // lista
    const sortBtn = filter === 'trash' ? null : h('button', {class: 'pj-sort', onclick: () => {
      const ks = Object.keys(SORTS); sortBy = ks[(ks.indexOf(sortBy) + 1) % ks.length]; try { localStorage.setItem('skretch.gallery.sort', sortBy); } catch (e) {} renderGallery();
    }, 'aria-label': 'Ordenar por ' + SORTS[sortBy]}, h('span', {html: icon('sort')}), SORTS[sortBy]);
    wrap.append(h('div', {class: 'pj-sec'}, h('h2', {text: filter === 'trash' ? 'Reciclagem' : filter === 'fav' ? 'Favoritos' : 'Todos os projetos'}), sortBtn,
      filter === 'trash' && trashN ? h('button', {class: 'pj-sort', onclick: emptyTrash}, h('span', {html: icon('trash')}), 'Esvaziar') : null));
    const grid = h('div', {class: 'pj-grid'}); wrap.append(grid);
    renderList(grid);
    if (filter === 'trash') wrap.append(h('p', {class: 'pj-note', html: icon('info') + '<span>Os projetos na Reciclagem apagam-se sozinhos ao fim de 30 dias.</span>'}));
    else wrap.append(h('p', {class: 'pj-note', html: icon('cloud') + '<span>Os projetos ficam só neste telemóvel. Para não os perderes se desinstalares a app, exporta-os (⋯ › Exportar).</span>'}));
    wrap.scrollTop = st;
  }
  // ficha técnica do «Continuar» (só em ecrãs largos)
  function facts(c) {
    const s = c.stats || {}, f = (k, v) => h('div', null, h('span', {text: k}), h('em', {text: v}));
    return h('div', {class: 'pj-facts'}, f('Área', s.area ? NF1.format(s.area) + ' m²' : '—'), f('Medidas', s.w > 0.3 ? NF2.format(s.w) + ' × ' + NF2.format(s.d) + ' m' : '—'),
      f('Objetos', String(s.objects || 0)), f('Criado', dayLabel(c.created)));
  }
  function renderList(grid) {
    grid = grid || wrap.querySelector('.pj-grid'); if (!grid) return;
    grid.textContent = '';
    const L = visibleList();
    if (filter !== 'trash' && !query) grid.append(newCard());
    L.forEach((p, i) => { const c = card(p); c.style.animationDelay = Math.min(i, 12) * 28 + 'ms'; grid.append(c); });
    if (!L.length && (query || filter !== 'recent')) grid.append(h('p', {class: 'pj-note', style: 'grid-column:1/-1', text: query ? 'Nenhum projeto com «' + query + '».' : filter === 'fav' ? 'Toca na estrela de um projeto para o pôr aqui.' : 'A Reciclagem está vazia.'}));
  }
  function newCard() {
    return h('button', {class: 'pj-card pj-new', onclick: () => newProjectSheet()},
      h('span', {class: 'plus', html: icon('plus')}), h('b', {text: 'Novo projeto'}), h('small', {text: 'Vazio ou a partir de uma planta'}));
  }
  function card(p) {
    const trashV = !!p.deletedAt, th = thumbBox(p.id);
    if (p.fav && !trashV) th.append(h('span', {class: 'pj-fav', html: icon('star')}));
    if (cur && cur.id === p.id && !trashV) th.append(h('span', {class: 'pj-badge', html: icon('pencil') + 'Aberto'}));
    const left = trashV ? Math.max(0, SS.TRASH_DAYS - Math.floor((Date.now() - p.deletedAt) / 864e5)) : 0;
    const more = h('span', {class: 'pj-more', role: 'button', tabindex: '0', 'aria-label': 'Mais opções de ' + p.name, html: icon('more')});
    const c = h('div', {class: 'pj-card' + (trashV ? ' trash' : ''), role: 'button', tabindex: '0', 'aria-label': p.name, 'data-id': p.id}, th,
      h('div', {class: 'pj-cbody'}, h('div', null, h('b', {text: p.name}),
        h('small', {text: trashV ? 'Apaga-se ' + (left <= 1 ? 'amanhã' : 'em ' + left + ' dias') : cap(rel(p.modified)) + ' · ' + statsLine(p)})), more));
    const menu = () => (trashV ? trashMenu(p.id) : projectMenu(p.id));
    more.addEventListener('click', e => { e.stopPropagation(); menu(); });
    c.addEventListener('click', () => { if (c._lp) { c._lp = false; return; } trashV ? trashMenu(p.id) : open(p.id); });
    c.addEventListener('keydown', e => { if (e.key === 'Enter') c.click(); });
    longPress(c, menu);
    return c;
  }
  // toque longo (dedo ou caneta) abre o menu; o cartão encolhe e levanta-se
  function longPress(el, fn) {
    let t = 0, x0 = 0, y0 = 0;
    const clear = () => { clearTimeout(t); t = 0; el.classList.remove('press'); };
    el.addEventListener('pointerdown', e => {
      if (e.button) return; x0 = e.clientX; y0 = e.clientY; el.classList.add('press');
      t = setTimeout(() => { t = 0; el._lp = true; el.classList.remove('press'); el.classList.add('lift'); if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) {} fn(); setTimeout(() => el.classList.remove('lift'), 600); }, 480);
    });
    el.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) clear(); });
    el.addEventListener('pointerup', clear); el.addEventListener('pointercancel', clear); el.addEventListener('pointerleave', clear);
    el.addEventListener('contextmenu', e => { e.preventDefault(); if (!el._lp) { el._lp = true; fn(); } });
  }
  async function emptyTrash() {
    const L = projects.filter(p => p.deletedAt); if (!L.length) return;
    const ok = await confirmDlg({title: 'Esvaziar a Reciclagem?', text: (L.length === 1 ? '1 projeto vai' : L.length + ' projetos vão') + ' ser apagados de vez. Não dá para desfazer.', ok: 'Esvaziar', danger: true});
    if (!ok) return;
    for (const p of L) { await store.purge(p.id); dropThumb(p.id); }
    projects = projects.filter(p => !p.deletedAt); renderGallery();
  }
  function emptyState() {
    // casa num só traço, desenhada ao abrir (como o logótipo)
    const ill = '<svg class="ill" viewBox="0 0 320 200" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path style="--len:900" d="M40 170h240M70 170V96l90-58 90 58v74"/>' +
      '<path style="--len:400" d="M70 96h180M130 170v-46h60v46"/>' +
      '<path style="--len:300" d="M92 112h26v22H92zM202 112h26v22h-26z"/>' +
      '<path class="acc" style="--len:300" d="M40 186h240M40 181v10M280 181v10"/>' +
      '<circle class="acc" style="--len:60" cx="160" cy="70" r="6"/></svg>';
    return h('div', {class: 'pj-empty'}, h('div', {html: ill, style: 'display:contents'}),
      h('h2', {text: 'Começa a tua primeira casa'}),
      h('p', {text: 'Desenha à mão livre, parte de uma divisão com medidas ou abre um ficheiro que te enviaram.'}),
      h('div', {class: 'pj-acts'},
        h('button', {class: 'pj-act main', onclick: () => createProject({name: defaultName(), model: K.create()})}, h('span', {class: 'ic', html: icon('pencil')}),
          h('div', null, h('b', {text: 'Começar a desenhar'}), h('small', {text: 'Uma folha em branco com a grelha'})), h('span', {html: icon('chev')})),
        h('button', {class: 'pj-act', onclick: () => newProjectSheet('room')}, h('span', {class: 'ic', html: icon('ruler')}),
          h('div', null, h('b', {text: 'Divisão com medidas'}), h('small', {text: 'Largura, comprimento e pé-direito'})), h('span', {html: icon('chev')})),
        h('button', {class: 'pj-act', onclick: () => pickFile()}, h('span', {class: 'ic', html: icon('file')}),
          h('div', null, h('b', {text: 'Abrir ficheiro'}), h('small', {text: '.skretch ou cópia antiga (.json)'})), h('span', {html: icon('chev')}))));
  }

  /* ================= novo projeto ================= */
  function planArt(key) {
    if (key === 'empty') {
      let g = '';
      for (let i = 0; i <= 8; i++) g += '<path d="M' + (8 + i * 10) + ' 6v68M8 ' + (6 + i * 8.5) + 'h80" stroke-width=".6" opacity=".25"/>';
      return '<svg viewBox="0 0 96 80">' + g + '<path d="M38 44h34" stroke="#D8453B" stroke-width="2"/><path d="M38 44V12" stroke="#2F6FD6" stroke-width="2"/><path d="m38 44-18 14" stroke="#3A9A57" stroke-width="2"/></svg>';
    }
    if (key === 'room') return '<svg viewBox="0 0 96 80"><path d="M14 30 48 16l34 14v22L48 66 14 52z" fill="var(--e-card)" stroke-width="2"/><path d="M14 30l34 14 34-14M48 44v22" stroke-width="2"/><path d="M22 33l26 10.5L74 33" stroke-width="1" opacity=".5"/><path d="M14 60l34 14" class="acc" stroke="var(--e-acc)" stroke-width="2"/></svg>';
    if (key === 'file') return '<svg viewBox="0 0 96 80"><path d="M32 10h22l12 12v48H32z" stroke-width="2"/><path d="M54 10v12h12" stroke-width="2"/><path d="M40 42h18M40 50h18M40 58h11" stroke-width="2" opacity=".5"/></svg>';
    const P = PL.PLANS[key], s = Math.min(76 / P.w, 60 / P.d), ox = (96 - P.w * s) / 2, oz = (80 - P.d * s) / 2;
    const pt = ([x, z]) => (ox + x * s).toFixed(1) + ' ' + (oz + z * s).toFixed(1);
    let d = P.outline ? '<path d="M' + P.outline.map(pt).join('L') + 'Z" stroke-width="3.4"/>'
      : '<rect x="' + ox.toFixed(1) + '" y="' + oz.toFixed(1) + '" width="' + (P.w * s).toFixed(1) + '" height="' + (P.d * s).toFixed(1) + '" stroke-width="3.4"/>';
    P.parts.forEach(pl => { d += '<path d="M' + pl.map(pt).join('L') + '" stroke-width="1.8"/>'; });
    return '<svg viewBox="0 0 96 80">' + d + '</svg>';
  }
  const parseNum = s => { s = String(s).trim().replace(/\s/g, '').replace(',', '.'); if (!/^\d*\.?\d+$/.test(s)) return NaN; return +s; };
  function newProjectSheet(preset) {
    const s = sheet({title: 'Novo projeto', sub: 'Começa vazio ou a partir de uma planta.', full: false});
    const name = h('input', {class: 'pj-in', value: defaultName(), maxlength: '80', 'aria-label': 'Nome do projeto', autocomplete: 'off', enterkeyhint: 'done'});
    name.addEventListener('keydown', e => e.stopPropagation());
    s.body.append(h('label', {class: 'pj-lbl', text: 'Nome'}), name, h('div', {class: 'pj-lbl', text: 'Modelo'}));
    const T = [
      {k: 'empty', b: 'Vazio', s: 'Só a grelha'},
      {k: 'room', b: 'Divisão', s: 'Com medidas'},
      {k: 'estudio', b: 'Estúdio', s: '30 m²'},
      {k: 't1', b: 'Casa T1', s: '48 m²'},
      {k: 't2', b: 'Casa T2', s: '72 m²'},
      {k: 'moradia', b: 'Moradia T3', s: '115 m²'},
      {k: 'duplex', b: 'T3 dois pisos', s: '140 m²'},
      {k: 'garagem', b: 'T4 com garagem', s: '176 m²'},
    ];
    let sel = preset || 'empty';
    const tiles = h('div', {class: 'pj-tpls', role: 'radiogroup', 'aria-label': 'Modelo'});
    const dims = h('div', {class: 'pj-dims'});
    const num = (label, v, id) => { const i = h('input', {inputmode: 'decimal', value: NF2.format(v), 'aria-label': label, 'data-k': id, autocomplete: 'off'}); i.addEventListener('keydown', e => e.stopPropagation()); i.addEventListener('focus', () => i.select()); return h('label', {class: 'pj-num'}, h('span', {text: label}), i, h('em', {text: 'm'})); };
    const S0 = window.SkretchSettings || {};
    dims.append(h('h4', {html: icon('ruler') + 'Medidas interiores da divisão'}),
      h('div', {class: 'pj-dg'}, num('Largura', 4, 'w'), num('Compr.', 3.2, 'd'), num('Pé-direito', +S0.wallHeight || 2.6, 'h'), num('Parede', +S0.wallThickness || 0.15, 't')));
    const err = h('p', {class: 'pj-err', role: 'alert'});
    const upd = () => { tiles.querySelectorAll('.pj-tpl').forEach(t => { const on = t.dataset.k === sel; t.classList.toggle('on', on); t.setAttribute('aria-checked', String(on)); }); dims.classList.toggle('show', sel === 'room'); err.textContent = ''; };
    T.forEach(t => tiles.append(h('button', {class: 'pj-tpl', role: 'radio', 'data-k': t.k, onclick: () => { if (t.k === 'file') { s.close(); pickFile(); return; } sel = t.k; upd(); }},
      h('div', {class: 'art', html: planArt(t.k)}), h('div', {class: 'tx'}, h('b', {text: t.b}), h('small', {text: t.s})), h('span', {class: 'ck', html: icon('check')}))));
    s.body.append(tiles, dims, err);
    upd();
    const go = async () => {
      let model;
      if (sel === 'room') {
        const v = {}; dims.querySelectorAll('input').forEach(i => { v[i.dataset.k] = parseNum(i.value); });
        if (Object.values(v).some(x => !isFinite(x))) { err.textContent = 'Escreve as medidas em metros, por exemplo 4,50.'; return; }
        const r = PL.room(v.w, v.d, v.h, v.t); if (!r.ok) { err.textContent = r.reason; return; }
        model = r.model;
      } else if (sel !== 'empty') {
        const r = PL.plan(sel, +S0.wallHeight || 2.7); if (!r.ok) { err.textContent = r.reason; return; }
        model = r.model;
      } else model = K.create();
      s.close();
      if (!(await createProject({name: name.value, model, origin: 'modelo:' + sel}))) return;
      snack(sel === 'empty' ? 'Projeto criado. Começa a desenhar!' : 'Projeto criado a partir de «' + T.find(t => t.k === sel).b + '»');
    };
    s.foot.append(h('button', {class: 'pj-btn sec', html: icon('file') + 'Abrir ficheiro', onclick: () => { s.close(); pickFile(); }}),
      h('button', {class: 'pj-btn pri', text: 'Criar projeto', onclick: go}));
    return s;
  }

  /* ================= menu do projeto ================= */
  async function projectMenu(id) {
    const p = projects.find(x => x.id === id) || (await store.get(id)); if (!p) return;
    const vs = await store.versions(id).catch(() => []);
    const s = sheet({title: '', foot: false});
    s.head.remove();
    const star = h('button', {class: 'pj-star' + (p.fav ? ' on' : ''), 'aria-label': p.fav ? 'Tirar dos favoritos' : 'Pôr nos favoritos', 'aria-pressed': String(!!p.fav), html: icon('star'),
      onclick: async () => { const q = await toggleFav(id); star.classList.toggle('on', q.fav); star.setAttribute('aria-pressed', String(q.fav)); }});
    s.body.append(h('div', {class: 'pj-mh'}, thumbBox(id),
      h('div', null, h('b', {text: p.name}), h('small', {text: 'Modificado ' + rel(p.modified) + ' · ' + kb(p.size || 0)}),
        h('small', {text: statsLine(p) + ' · ' + (vs.length === 0 ? 'sem versões' : vs.length === 1 ? '1 versão' : vs.length + ' versões')})), star));
    const q = (ic, label, fn) => h('button', {class: 'pj-q', onclick: () => { s.close(); fn(); }}, h('span', {html: icon(ic)}), label);
    s.body.append(h('div', {class: 'pj-quick'},
      q('open', 'Abrir', () => open(id)), q('up', 'Exportar', () => exportSheet(id)), q('copy', 'Duplicar', () => duplicate(id)), q('history', 'Versões', () => versionsSheet(id))));
    const li = (ic, label, sub, fn, cls) => h('button', {class: 'pj-li' + (cls ? ' ' + cls : ''), onclick: () => { s.close(); fn(); }}, h('span', {html: icon(ic)}), h('div', null, label, sub ? h('small', {text: sub}) : null));
    s.body.append(li('edit', 'Renomear', null, async () => { const n = await promptDlg({title: 'Renomear projeto', value: p.name, ok: 'Guardar'}); if (n != null) rename(id, n); }),
      li('star', p.fav ? 'Tirar dos favoritos' : 'Pôr nos favoritos', null, () => toggleFav(id)),
      h('div', {class: 'pj-hr'}),
      li('trash', 'Mover para a Reciclagem', 'Fica lá 30 dias', () => trash(id), 'red'));
  }
  function trashMenu(id) {
    const p = projects.find(x => x.id === id); if (!p) return;
    const s = sheet({title: p.name, sub: 'Na Reciclagem. Apaga-se sozinho ao fim de 30 dias.', foot: false});
    const li = (ic, label, fn, cls) => h('button', {class: 'pj-li' + (cls ? ' ' + cls : ''), onclick: () => { s.close(); fn(); }}, h('span', {html: icon(ic)}), h('div', null, label));
    s.body.append(li('restore', 'Restaurar', () => restoreFromTrash(id)), li('trash', 'Apagar de vez', () => purgeForever(id), 'red'));
  }

  /* ================= versões ================= */
  async function versionsSheet(id) {
    id = id || (cur && cur.id); if (!id) { A.toast('Desenha alguma coisa primeiro: as versões são do projeto.'); return; }
    const isCur = () => cur && cur.id === id;
    if (isCur()) { await flushNow(); if (thumbDirty) await saveThumb(); }
    const p = projects.find(x => x.id === id) || (await store.get(id));
    const urls = [];
    const s = sheet({title: 'Versões', sub: p.name, full: true, back: true, onClose: () => setTimeout(() => urls.splice(0).forEach(u => URL.revokeObjectURL(u)), 400)});
    let selV = null, vs = [];
    const prevImg = h('img', {alt: ''}), tag = h('span', {class: 'tag'}), diffs = h('div', {class: 'diffs'});
    const prev = h('div', {class: 'pj-prev'}, prevImg, tag, diffs);
    const list = h('div');
    const btnCopy = h('button', {class: 'pj-btn sec', html: icon('copy') + 'Abrir cópia'}), btnRest = h('button', {class: 'pj-btn pri', text: 'Restaurar esta versão'});
    s.foot.append(btnCopy, btnRest);
    const saveBtn = h('button', {class: 'pj-savev', html: icon('plus') + 'Guardar o estado atual como versão…', onclick: async () => { if (await saveVersion(id)) load(); }});
    s.body.append(prev, saveBtn, list, h('p', {class: 'pj-rule', text: 'Automáticas: de 10 em 10 minutos enquanto desenhas. Ficam as 30 mais recentes; as que têm nome só se apagam quando quiseres. Restaurar guarda primeiro o estado atual.'}));
    const vURL = v => { if (!v.thumb) return null; const u = URL.createObjectURL(v.thumb); urls.push(u); return u; };
    const curURL = await getThumbURL(id);
    const curStats = (projects.find(x => x.id === id) || p).stats || {};
    function select(v) {
      selV = v;
      list.querySelectorAll('.pj-vr').forEach(r => r.classList.toggle('on', r._v === v));
      const u = v ? v._u : curURL; prevImg.style.opacity = u ? '1' : '0'; if (u) prevImg.src = u;
      tag.innerHTML = icon(v ? 'bookmark' : 'pencil'); tag.append(v ? (v.name || 'Automática') + ' · ' + rel(v.t) : 'Agora · estado atual');
      diffs.textContent = '';
      if (v && v.stats) {
        const dO = (v.stats.objects || 0) - (curStats.objects || 0), dA = Math.round(((v.stats.area || 0) - (curStats.area || 0)) * 10) / 10;
        const chip = (txt, c) => diffs.append(h('span', null, h('i', {style: 'background:' + c}), txt));
        if (dO) chip((dO > 0 ? '+' : '−') + Math.abs(dO) + (Math.abs(dO) === 1 ? ' objeto' : ' objetos'), dO > 0 ? 'var(--e-ok)' : 'var(--e-danger)');
        if (dA) chip((dA > 0 ? '+' : '−') + NF1.format(Math.abs(dA)) + ' m²', dA > 0 ? 'var(--e-ok)' : 'var(--e-danger)');
        if (!dO && !dA) chip('Mesmas medidas', 'var(--e-ink-4)');
      }
      btnRest.disabled = !v; btnCopy.disabled = !v;
    }
    const KIND = {auto: 'Automática', named: 'Nomeada', safety: 'Segurança'};
    async function load() {
      vs = await store.versions(id);
      urls.splice(0).forEach(u => URL.revokeObjectURL(u));
      list.textContent = '';
      s.head.querySelector('p').textContent = p.name + ' · ' + (vs.length === 1 ? '1 versão' : vs.length + ' versões');
      let lastDay = null, tl = null;
      const row = (v) => {
        const isNow = !v, kind = isNow ? 'cur' : v.kind;
        const t = isNow ? (projects.find(x => x.id === id) || p).modified : v.t;
        const day = dayLabel(t);
        if (day !== lastDay) { lastDay = day; list.append(h('div', {class: 'pj-day', text: day})); tl = h('div', {class: 'pj-tl'}); list.append(tl); }
        if (v) v._u = vURL(v);
        const u = isNow ? curURL : v._u;
        const title = isNow ? 'Agora' : (v.name || hhmm(new Date(v.t)));
        const sub = isNow ? hhmm(new Date(t)) + ' · guardado automaticamente' : [v.name ? hhmm(new Date(v.t)) : null, v.note || null, v.stats ? statsLine(v) : null].filter(Boolean).join(' · ') || (v.kind === 'auto' ? 'guardada automaticamente' : '');
        const more = isNow ? null : h('span', {class: 'pj-more', role: 'button', 'aria-label': 'Opções da versão', html: icon('more'), onclick: e => { e.stopPropagation(); versionMenu(v); }});
        const r = h('button', {class: 'pj-vr k-' + kind}, h('span', {class: 'dot'}, h('i')), h('span', {class: 'vth', style: u ? 'background-image:url(' + u + ')' : ''}),
          h('div', null, h('b', {text: title}), h('span', {class: 'pj-k ' + kind, text: isNow ? 'Atual' : KIND[v.kind] || ''}), h('small', {text: sub})), more);
        r._v = v; r.onclick = () => select(v);
        tl.append(r);
      };
      row(null); vs.forEach(row);
      if (!vs.length) list.append(h('p', {class: 'pj-none', html: icon('history') + '<span>Ainda não há versões. Enquanto desenhas, fica uma automática de 10 em 10 minutos; ou guarda tu uma com nome.</span>'}));
      select(selV && vs.find(v => v.vid === selV.vid) || null);
    }
    async function versionMenu(v) {
      const m = sheet({title: v.name || 'Versão automática', sub: dayLabel(v.t) + ', ' + hhmm(new Date(v.t)), foot: false});
      const li = (ic, label, fn, cls) => h('button', {class: 'pj-li' + (cls ? ' ' + cls : ''), onclick: () => { m.close(); fn(); }}, h('span', {html: icon(ic)}), h('div', null, label));
      m.body.append(li('edit', v.name ? 'Mudar o nome' : 'Dar um nome (fica guardada)', async () => { const n = await promptDlg({title: 'Nome da versão', value: v.name || '', max: 60}); if (n != null) { await store.renameVersion(v.vid, n); load(); } }),
        li('copy', 'Abrir como projeto novo', () => openCopy(v)),
        li('trash', 'Apagar esta versão', async () => { if (await confirmDlg({title: 'Apagar esta versão?', text: 'O projeto não muda; só deixas de poder voltar a este ponto.', ok: 'Apagar', danger: true})) { await store.deleteVersion(v.vid); if (selV && selV.vid === v.vid) selV = null; load(); } }, 'red'));
    }
    async function openCopy(v) {
      const json = await store.versionJson(v.vid); if (!json) return;
      s.close();
      if (!(await createProject({name: p.name + ' (' + (v.name || 'versão de ' + hhmm(new Date(v.t))) + ')', json, thumb: v.thumb || null, origin: 'versao'}))) return;
      snack('Cópia da versão aberta como projeto novo');
    }
    btnCopy.onclick = () => selV && openCopy(selV);
    btnRest.onclick = async () => {
      if (!selV) return;
      const ok = await confirmDlg({title: 'Restaurar esta versão?', text: 'O estado atual fica guardado como «Antes de restaurar», por isso podes voltar atrás.', ok: 'Restaurar'});
      if (!ok) return;
      await busy('A restaurar…', async () => {
        if (isCur()) await flushNow();
        const curJson = await store.head(id), th = isCur() ? await thumbBlob().catch(() => null) : await store.getThumb(id);
        const json = await store.restoreVersion(id, selV.vid, curJson, {thumb: th, stats: statsOf(curJson), versionStats: selV.stats || statsOf(selV.json || null)});
        if (selV.thumb) { await store.setThumb(id, selV.thumb); dropThumb(id); }
        upsert(await store.get(id));
        if (isCur()) {
          const j = loadIntoEditor(SS.parseModel(json));
          if (j !== json) await store.saveHead(id, j, {kv: mirrorKv(j)}); else await store.tx(['kv'], 'readwrite', S => putKv(S, mirrorKv(j)));
          cur = await store.get(id); upsert(cur); emit('restore');
        }
      });
      s.close(); renderGallery();
      snack('Versão restaurada', 'Anular', async () => {
        const v2 = (await store.versions(id)).find(v => v.kind === 'safety' && v.name === 'Antes de restaurar');
        if (!v2) return;
        const back = await store.versionJson(v2.vid); await store.saveHead(id, back, {stats: v2.stats || null});
        if (isCur()) { const j = loadIntoEditor(SS.parseModel(back)); await store.saveHead(id, j, {kv: mirrorKv(j)}); }
        snack('Restauro anulado');
      });
    };
    await load();
    return s;
  }

  /* ================= ficheiros: carregar bibliotecas a pedido ================= */
  const libs = {};
  function loadScript(src, test) {
    if (test()) return Promise.resolve(true);
    if (!libs[src]) libs[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = () => (test() ? res(true) : rej(new Error('falhou ' + src))); s.onerror = () => { libs[src] = null; rej(new Error('falhou ' + src)); }; document.head.append(s); });
    return libs[src];
  }
  const needZip = () => loadScript('vendor/fflate.min.js', () => !!window.fflate);
  const needGLTF = () => loadScript('vendor/GLTFExporter.js', () => !!(window.THREE && THREE.GLTFExporter));

  async function sha256(u8) {
    try { if (!(crypto && crypto.subtle)) return null; const d = await crypto.subtle.digest('SHA-256', u8); return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { return null; }
  }
  async function toJpeg(blob) {
    if (!blob) return null;
    try {
      const bmp = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0);
      return await canvasBlob(c, 'image/jpeg', 0.86);
    } catch (e) { return null; }
  }
  // .skretch = ZIP: mimetype (1.º, sem compressão) · manifest.json · model.json · thumb.jpg
  async function buildSkretch(id) {
    await needZip();
    if (cur && cur.id === id) await flushNow();
    const p = await store.get(id);
    let json = await store.head(id);
    if (!p || json == null) throw new Error('projeto inexistente');
    // 0.4.3: leva dentro (meta.lib) os «meus móveis» que o projeto usa, para abrir igual noutro telemóvel (ui/my-furniture.js)
    try { if (window.MyFurniture && window.MyFurniture._embed) json = await window.MyFurniture._embed(json); } catch (e) { console.warn('meta.lib', e); }
    const F = window.fflate, enc = s => F.strToU8(s);
    const model = enc(json), thumb = await toJpeg(await store.getThumb(id));
    const thumbU8 = thumb ? new Uint8Array(await thumb.arrayBuffer()) : null;
    const files = [{path: 'model.json', size: model.length, sha256: await sha256(model)}];
    if (thumbU8) files.push({path: 'thumb.jpg', size: thumbU8.length, sha256: await sha256(thumbU8)});
    const m = SS.parseModel(json) || {};
    const manifest = {format: 'skretch', container: CONTAINER, schema: (m.meta && m.meta.version) || SCHEMA,
      app: {name: 'Skretch Down', version: appVersion(), minReader: '0.4.0'},
      id: p.id, name: p.name, created: new Date(p.created).toISOString(), modified: new Date(p.modified).toISOString(),
      units: (m.meta && m.meta.units) || 'm', stats: p.stats || statsOf(m), notes: p.notes || '', files};
    const entries = {mimetype: [enc(MIME), {level: 0}], 'manifest.json': [enc(JSON.stringify(manifest, null, 2)), {level: 6}], 'model.json': [model, {level: 6}]};
    if (thumbU8) entries['thumb.jpg'] = [thumbU8, {level: 0}];
    return {blob: new Blob([F.zipSync(entries)], {type: MIME}), name: p.name, manifest};
  }

  /* ----- ler ficheiros de fora em segurança ----- */
  const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const safeParse = text => JSON.parse(text, (k, v) => (BAD_KEYS.has(k) ? undefined : v));
  const fin = x => typeof x === 'number' && isFinite(x);
  // valida a forma do modelo antes de entrar na cena (índices dentro dos limites, números finitos)
  function validateModel(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return 'não é um projeto';
    if (!Array.isArray(m.v)) return 'faltam os vértices';
    const nv = m.v.length;
    if (nv > 2e6) return 'modelo demasiado grande';
    for (const p of m.v) if (!Array.isArray(p) || p.length !== 3 || !fin(p[0]) || !fin(p[1]) || !fin(p[2]) || Math.abs(p[0]) > 1e6 || Math.abs(p[1]) > 1e6 || Math.abs(p[2]) > 1e6) return 'vértice inválido';
    const idx = i => Number.isInteger(i) && i >= 0 && i < nv;
    if (m.e != null) { if (!Array.isArray(m.e)) return 'arestas inválidas'; for (const e of m.e) if (!Array.isArray(e) || !idx(e[0]) || !idx(e[1])) return 'aresta inválida'; }
    if (m.f != null) {
      if (!Array.isArray(m.f)) return 'faces inválidas';
      for (const f of m.f) {
        if (!f || typeof f !== 'object' || !Array.isArray(f.o) || f.o.length < 3 || !f.o.every(idx)) return 'face inválida';
        if (f.h != null && (!Array.isArray(f.h) || !f.h.every(L => Array.isArray(L) && L.every(idx)))) return 'buraco inválido';
        if (f.c != null && (typeof f.c !== 'string' || f.c.length > 32)) return 'cor inválida';
      }
    }
    const vec = p => Array.isArray(p) && p.length === 3 && p.every(fin);
    if (m.g != null) { if (!Array.isArray(m.g)) return 'guias inválidas'; for (const g of m.g) if (!g || typeof g !== 'object' || !vec(g.p) || (g.d != null && !vec(g.d))) return 'guia inválida'; }
    if (m.defs != null && (typeof m.defs !== 'object' || Array.isArray(m.defs))) return 'componentes inválidos';
    if (m.defs) for (const k in m.defs) { const d = m.defs[k]; if (!d || typeof d !== 'object' || Array.isArray(d)) return 'componente inválido'; }
    if (m.inst != null) {
      if (!Array.isArray(m.inst)) return 'objetos inválidos';
      for (const it of m.inst) {
        if (!it || typeof it !== 'object' || (it.T && (!Array.isArray(it.T) || it.T.length !== 16 || !it.T.every(fin)))) return 'objeto inválido';
        if (typeof it.def !== 'string' || !m.defs || !Object.prototype.hasOwnProperty.call(m.defs, it.def)) return 'objeto sem componente';
      }
    }
    if (m.meta != null && (typeof m.meta !== 'object' || Array.isArray(m.meta))) return 'metadados inválidos';
    return null;
  }
  // lê um ficheiro (.skretch, .zip, .json) → {name, json, model, thumb, manifest, kind, size}
  async function readProjectFile(file) {
    if (!file) throw new Error('Nenhum ficheiro');
    if (file.size > MAX_FILE) throw new Error('O ficheiro é demasiado grande (máximo 100 MB).');
    const buf = new Uint8Array(await file.arrayBuffer());
    const base = String(file.name || 'Projeto').replace(/\.(skretch|zip|json|txt)$/i, '');
    const isZip = buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
    if (isZip) {
      await needZip();
      const F = window.fflate;
      let count = 0, total = 0, bad = null;
      const want = new Set(['mimetype', 'manifest.json', 'model.json', 'thumb.jpg', 'thumb.webp', 'thumb.png']);
      let files;
      try {
        files = F.unzipSync(buf, {filter: f => {
          count++; total += f.originalSize || 0;
          if (/(^|[\\/])\.\.([\\/]|$)/.test(f.name) || /^[\\/]/.test(f.name) || /^[a-z]:/i.test(f.name)) bad = 'caminho inválido no ficheiro';
          if (count > MAX_ENTRIES || total > MAX_UNZIP) bad = 'o ficheiro tem demasiado conteúdo';
          if (f.name === 'model.json' && (f.originalSize || 0) > MAX_MODEL) bad = 'o modelo é demasiado grande';
          return !bad && want.has(f.name) && (f.originalSize || 0) <= (f.name === 'model.json' ? MAX_MODEL : MAX_THUMB);
        }});
      } catch (e) { throw new Error('O ficheiro está estragado ou não é um projeto.'); }
      if (bad) throw new Error('Ficheiro recusado: ' + bad + '.');
      const txt = u8 => F.strFromU8(u8);
      if (!files['model.json'] || !files['manifest.json']) throw new Error('Este ficheiro não é um projeto do Skretch Down.');
      let man;
      try { man = safeParse(txt(files['manifest.json'])); } catch (e) { throw new Error('O ficheiro está estragado (manifesto ilegível).'); }
      if (!man || man.format !== 'skretch') throw new Error('Este ficheiro não é um projeto do Skretch Down.');
      if (!(man.container <= CONTAINER) || !(+man.schema <= SCHEMA)) {
        const e = new Error('Este projeto foi feito numa versão mais recente da app' + (man.app && man.app.version ? ' (' + String(man.app.version).slice(0, 12) + ')' : '') + '. Atualiza a app para o abrir.'); e.newer = true; throw e;
      }
      let verified = null;
      if (Array.isArray(man.files)) for (const f of man.files) {
        if (!f || !files[f.path] || !f.sha256) continue;
        const h2 = await sha256(files[f.path]); if (h2 == null) continue;
        if (h2 !== f.sha256) throw new Error('O ficheiro está estragado (' + f.path + ' não confere).');
        verified = true;
      }
      const json = txt(files['model.json']);
      let model; try { model = safeParse(json); } catch (e) { throw new Error('O modelo dentro do ficheiro está estragado.'); }
      const why = validateModel(model); if (why) throw new Error('O modelo dentro do ficheiro está estragado (' + why + ').');
      const tf = ['thumb.jpg', 'thumb.webp', 'thumb.png'].find(k => files[k]);
      const thumb = tf ? new Blob([files[tf]], {type: tf.endsWith('jpg') ? 'image/jpeg' : tf.endsWith('png') ? 'image/png' : 'image/webp'}) : null;
      return {kind: 'skretch', name: SS.cleanName(typeof man.name === 'string' ? man.name : base), id: typeof man.id === 'string' ? man.id : null, model, json: JSON.stringify(model), thumb, manifest: man, verified, size: file.size,
        appVersion: man.app && typeof man.app.version === 'string' ? man.app.version.slice(0, 16) : null, created: Date.parse(man.created) || null};
    }
    // cópia antiga em texto (JSON do «Copiar projeto»)
    let text; try { text = new TextDecoder('utf-8', {fatal: false}).decode(buf).replace(/^\uFEFF/, ''); } catch (e) { text = ''; }
    let model; try { model = safeParse(text); } catch (e) { throw new Error('Este ficheiro não é um projeto do Skretch Down.'); }
    const why = validateModel(model); if (why) throw new Error('Este ficheiro não é um projeto do Skretch Down (' + why + ').');
    return {kind: 'json', name: SS.cleanName(base), id: null, model, json: JSON.stringify(model), thumb: null, manifest: null, verified: null, size: file.size, appVersion: null};
  }

  /* ----- importar ----- */
  let fileInput = null;
  const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  function pickFile() {
    if (!store) { A.toast('Os projetos não estão disponíveis neste aparelho.'); return; }
    if (!fileInput) {
      fileInput = h('input', {type: 'file', hidden: true, 'aria-hidden': 'true'});
      // no Android o seletor filtra por tipo MIME e um .skretch chega como octet-stream: aceitar tudo e verificar pelo conteúdo
      if (!isNative()) fileInput.accept = '.skretch,.zip,.json,application/zip,application/json,' + MIME;
      fileInput.addEventListener('change', () => { const f = fileInput.files && fileInput.files[0]; fileInput.value = ''; if (f) importFile(f); });
      document.body.append(fileInput);
    }
    fileInput.click();
  }
  async function importFile(file, opts = {}) {
    let r;
    try { r = await busy('A verificar o ficheiro…', () => readProjectFile(file)); }
    catch (e) { await confirmDlg({title: 'Não deu para abrir', text: e.message || String(e), ok: 'OK', cancel: e.newer ? 'Fechar' : 'Fechar'}); return null; }
    if (opts.auto) return doImport(r, opts.auto);
    return importSheet(r);
  }
  function importSheet(r) {
    return new Promise(resolve => {
      const clash = projects.find(p => !p.deletedAt && (p.id === r.id || p.name.toLocaleLowerCase('pt-PT') === r.name.toLocaleLowerCase('pt-PT')));
      const thumbU = r.thumb ? URL.createObjectURL(r.thumb) : null;
      const s = sheet({title: 'Importar projeto', sub: r.kind === 'skretch' ? 'Ficheiro do Skretch Down' : 'Cópia antiga (texto)', onClose: v => { if (thumbU) setTimeout(() => URL.revokeObjectURL(thumbU), 400); if (v !== 'import') resolve(null); }});
      const st = r.manifest && r.manifest.stats || statsOf(r.model) || {};
      s.body.append(h('div', {class: 'pj-imp'}, thumbBox(null, '', Promise.resolve(thumbU)),
        h('div', null, h('b', {text: r.name}), h('small', {text: (r.kind === 'skretch' ? '.skretch' : '.json') + ' · ' + kb(r.size) + (r.appVersion ? ' · feito na versão ' + r.appVersion : '')}),
          r.verified ? h('span', {class: 'pj-ver', html: icon('check') + 'Ficheiro verificado'}) : h('span', {class: 'pj-ver', html: icon('check') + 'Modelo válido'}))));
      s.body.append(h('div', {class: 'pj-stats'},
        h('div', null, h('b', {text: st.area ? NF1.format(st.area) : '—'}), h('small', {text: 'm² de chão'})),
        h('div', null, h('b', {text: String(st.objects || 0)}), h('small', {text: 'objetos'})),
        h('div', null, h('b', {text: String(st.faces != null ? st.faces : (r.model.f || []).length)}), h('small', {text: 'faces'}))));
      let mode = 'new';
      if (clash) {
        const n2 = uniqueName(r.name);
        const opt = (k, title, sub) => h('button', {class: 'pj-opt' + (mode === k ? ' on' : ''), 'data-k': k, onclick: () => { mode = k; s.body.querySelectorAll('.pj-opt').forEach(o => o.classList.toggle('on', o.dataset.k === k)); }},
          h('span', {class: 'rd'}), h('div', null, h('b', {text: title}), h('small', {text: sub})));
        s.body.append(h('div', {class: 'pj-lbl', text: 'Já tens um projeto «' + clash.name + '»'}),
          opt('new', 'Importar como projeto novo', 'Fica «' + n2 + '»'), opt('replace', 'Substituir o meu', 'O teu fica guardado numa versão de segurança'));
        r._clash = clash; r._name2 = n2;
      }
      s.foot.append(h('button', {class: 'pj-btn sec', text: 'Cancelar', onclick: () => s.close(null)}),
        h('button', {class: 'pj-btn pri', text: 'Importar e abrir', onclick: async () => { s.close('import'); resolve(await doImport(r, mode)); }}));
    });
  }
  function uniqueName(n) {
    const names = new Set(projects.filter(p => !p.deletedAt).map(p => p.name.toLocaleLowerCase('pt-PT')));
    if (!names.has(n.toLocaleLowerCase('pt-PT'))) return n;
    for (let i = 2; i < 200; i++) { const c = n + ' (' + i + ')'; if (!names.has(c.toLocaleLowerCase('pt-PT'))) return c; }
    return n + ' (' + Date.now() + ')';
  }
  async function doImport(r, mode) {
    const clash = r._clash || projects.find(p => !p.deletedAt && (p.id === r.id || p.name.toLocaleLowerCase('pt-PT') === r.name.toLocaleLowerCase('pt-PT')));
    if (mode === 'replace' && clash) {
      const id = clash.id;
      if (cur && cur.id === id) await flushNow();
      const old = await store.head(id);
      await store.addVersion(id, {kind: 'safety', name: 'Antes de importar «' + r.name + '»', json: old, stats: statsOf(old), thumb: await store.getThumb(id)});
      await store.saveHead(id, r.json, {stats: statsOf(r.model)});
      if (r.thumb) { await store.setThumb(id, r.thumb); dropThumb(id); }
      upsert(await store.get(id));
      await open(id, {force: true});
      snack('Projeto substituído. O anterior ficou nas versões.');
      return cur;
    }
    const p = await createProject({name: clash ? (r._name2 || uniqueName(r.name)) : r.name, json: r.json, thumb: r.thumb, origin: 'importado'});
    if (p) snack('Projeto importado');
    return p;
  }

  /* ----- exportar: guardar no telemóvel ou descarregar ----- */
  const safeFile = n => SS.cleanName(n).replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60);
  function blobToBase64(blob) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
  }
  function fsPlugin() {
    const C = window.Capacitor; if (!C || !isNative()) return null;
    try { if (C.isPluginAvailable && !C.isPluginAvailable('Filesystem')) return null; return (C.registerPlugin && C.registerPlugin('Filesystem')) || (C.Plugins && C.Plugins.Filesystem) || null; } catch (e) { return null; }
  }
  // no Android: Documentos/Skretch Down (sem pedir permissões). No browser: transferência normal.
  async function saveFile(blob, fileName) {
    const FS = fsPlugin();
    if (!FS) {
      const u = URL.createObjectURL(blob), a = h('a', {href: u, download: fileName, style: 'display:none'});
      document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(u); }, 4000);
      return {where: 'Transferências', path: fileName, native: false};
    }
    const data = await blobToBase64(blob);
    const dot = fileName.lastIndexOf('.'), stem = fileName.slice(0, dot), ext = fileName.slice(dot);
    for (const [dir, folder, label] of [['DOCUMENTS', 'Skretch Down', 'Documentos › Skretch Down'], ['EXTERNAL_STORAGE', 'Documents/Skretch Down', 'Documentos › Skretch Down'], ['EXTERNAL', 'Skretch Down', 'pasta da app › Skretch Down']]) {
      try {
        let name = fileName;
        for (let i = 2; i < 50; i++) { try { await FS.stat({path: folder + '/' + name, directory: dir}); name = stem + ' (' + i + ')' + ext; } catch (e) { break; } }
        const r = await FS.writeFile({path: folder + '/' + name, data, directory: dir, recursive: true});
        return {where: label, path: label + ' › ' + name, uri: r && r.uri, native: true, name, blob};
      } catch (e) { console.warn('guardar em', dir, e); }
    }
    throw new Error('Não foi possível guardar o ficheiro neste telemóvel.');
  }
  /* Partilhar do Android (WhatsApp, Drive, e-mail…). Só existe a partir do APK 0.5.1; devolve null se não houver. A cópia vai para a
     cache da app, que o Android deixa entregar às outras apps sem pedir autorizações. */
  function sharePlugin() {
    const C = window.Capacitor; if (!C || !isNative()) return null;
    try { if (C.isPluginAvailable && !C.isPluginAvailable('Share')) return null; return (C.registerPlugin && C.registerPlugin('Share')) || (C.Plugins && C.Plugins.Share) || null; } catch (e) { return null; }
  }
  async function shareFile(blob, name) {
    const SH = sharePlugin(), FS = fsPlugin(); if (!SH || !FS) return false;
    const w = await FS.writeFile({path: 'partilhar/' + name, data: await blobToBase64(blob), directory: 'CACHE', recursive: true});
    try { await SH.share({title: name, files: [w.uri], dialogTitle: 'Partilhar ' + name}); } catch (e) { if (!/cancel/i.test(String(e && e.message))) throw e; }
    return true;
  }
  function openWith(uri, type) {
    const C = window.Capacitor; if (!C || !uri) return;
    try { const FO = (C.registerPlugin && C.registerPlugin('FileOpener')) || (C.Plugins && C.Plugins.FileOpener); if (FO) FO.open({filePath: uri, contentType: type, openWithDefault: false}).catch(() => A.toast('Não há nenhuma app para abrir este ficheiro.')); } catch (e) {}
  }

  /* ----- formatos ----- */
  async function exportPNG() {
    const W = Math.max(1, A.cv.clientWidth), H = Math.max(1, A.cv.clientHeight), k = Math.min(2, 4096 / W, 4096 / H);
    const c = A.shot(Math.round(W * k), Math.round(H * k));
    return canvasBlob(c, 'image/png');
  }
  // cena só com a geometria do modelo (sem grelha, eixos, seleção nem pré-visualizações), com materiais PBR
  function exportScene() {
    const T = THREE, out = new T.Scene(), mats = new Map();
    out.name = cur ? cur.name : 'Skretch Down';
    A.scene.updateMatrixWorld(true);
    const visible = o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
    let n = 0;
    A.scene.traverse(o => {
      if (!o.isMesh || !visible(o) || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.position.count) return;
      if (o.userData.noExport) return; if (Array.isArray(o.material)) { splitGroups(o, add); return; }
      if (o.isInstancedMesh) { const M = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const c = new T.Mesh(o.geometry, matOf(o.material)); c.name = 'planta-' + (++n); c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(o.matrixWorld, M); c.matrix.decompose(c.position, c.quaternion, c.scale); out.add(c); } return; }
      add(o);
    });
    // v060: móveis com vários materiais saem com uma malha por material (antes ficavam de fora)
    function splitGroups(o, fn) { const g = o.geometry, A3 = g.attributes; g.groups.forEach(q => { const h = new T.BufferGeometry(); for (const k in A3) { const a = A3[k]; h.setAttribute(k, new T.BufferAttribute(a.array.slice(q.start * a.itemSize, (q.start + q.count) * a.itemSize), a.itemSize)); } fn({material: o.material[q.materialIndex], geometry: h, matrixWorld: o.matrixWorld, userData: o.userData}); }); }
    function matOf(m) { let sm = mats.get(m); if (!sm) { sm = new T.MeshStandardMaterial({color: m.color ? m.color.clone() : 0xffffff, vertexColors: !!m.vertexColors, map: m.map || null, alphaTest: m.alphaTest || 0, transparent: !!m.transparent, opacity: m.opacity, roughness: 0.85, metalness: 0, side: m.side === T.DoubleSide ? T.DoubleSide : T.FrontSide}); mats.set(m, sm); } return sm; }
    function add(o) {
      const m = o.material; if (!m || (m.transparent && !o.userData.siteId && !o.userData.inst) || m.side === T.BackSide || m.depthTest === false) return;
      const c = new T.Mesh(o.geometry, matOf(m)); c.name = o.userData && o.userData.inst ? 'objeto-' + o.userData.inst : 'modelo-' + (++n);
      c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); c.matrix.decompose(c.position, c.quaternion, c.scale);
      out.add(c);
    }
    return out;
  }
  async function exportGLB() {
    await needGLTF();
    const sc = exportScene();
    if (!sc.children.length) throw new Error('O modelo está vazio.');
    const ab = await new Promise((res, rej) => { try { new THREE.GLTFExporter().parse(sc, r => res(r), rej, {binary: true, onlyVisible: true}); } catch (e) { rej(e); } });
    // verificação mínima: cabeçalho glTF 2 e comprimento certo
    const dv = new DataView(ab);
    if (dv.getUint32(0, true) !== 0x46546C67 || dv.getUint32(4, true) !== 2 || dv.getUint32(8, true) !== ab.byteLength) throw new Error('GLB inválido');
    return new Blob([ab], {type: 'model/gltf-binary'});
  }
  function exportOBJ(base) {
    const sc = exportScene(), v = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color();
    const obj = ['# Skretch Down ' + appVersion() + ' — ' + base, 'mtllib ' + base + '.mtl'], mtl = ['# Skretch Down'], used = new Map();
    let off = 1;
    sc.children.forEach(mesh => {
      const g = mesh.geometry, P = g.attributes.position, C = g.attributes.color, I = g.index;
      obj.push('o ' + mesh.name);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrix); obj.push('v ' + v.x.toFixed(4) + ' ' + v.y.toFixed(4) + ' ' + v.z.toFixed(4)); }
      const tri = I ? I.count / 3 : P.count / 3, byMat = new Map();
      for (let t = 0; t < tri; t++) {
        const a = I ? I.getX(t * 3) : t * 3, b = I ? I.getX(t * 3 + 1) : t * 3 + 1, c = I ? I.getX(t * 3 + 2) : t * 3 + 2;
        if (C) col.setRGB(C.getX(a), C.getY(a), C.getZ(a)); else col.copy(mesh.material.color);
        const hex = col.getHexString(); if (!byMat.has(hex)) byMat.set(hex, []);
        byMat.get(hex).push('f ' + (a + off) + ' ' + (b + off) + ' ' + (c + off));
        if (!used.has(hex)) used.set(hex, col.clone());
      }
      byMat.forEach((fs, hex) => { obj.push('usemtl c' + hex); obj.push(...fs); });
      off += P.count;
    });
    used.forEach((c, hex) => mtl.push('newmtl c' + hex, 'Kd ' + c.r.toFixed(4) + ' ' + c.g.toFixed(4) + ' ' + c.b.toFixed(4), 'Ka 0 0 0', 'd 1', ''));
    return {obj: new Blob([obj.join('\n') + '\n'], {type: 'model/obj'}), mtl: new Blob([mtl.join('\n')], {type: 'text/plain'})};
  }
  // formatos de exportação (partilhados pela folha «Exportar», pelo menu e pela pesquisa)
  const EXPORTS = {
    skretch: async (id, base) => { const b = await buildSkretch(id); const r = await saveFile(b.blob, base + '.skretch'); return Object.assign(r, {kind: 'skretch', type: MIME}); },
    png: async (id, base) => { const b = await exportPNG(); const r = await saveFile(b, base + '.png'); return Object.assign(r, {kind: 'png', type: 'image/png'}); },
    glb: async (id, base) => { const b = await exportGLB(); const r = await saveFile(b, base + '.glb'); return Object.assign(r, {kind: 'glb', type: 'model/gltf-binary'}); },
    obj: async (id, base) => { const o = exportOBJ(base); const r = await saveFile(o.obj, base + '.obj'); await saveFile(o.mtl, (r.name ? r.name.replace(/\.obj$/, '') : base) + '.mtl'); return Object.assign(r, {kind: 'obj', type: 'model/obj'}); },
  };
  // o projeto atual tem de existir para exportar (um desenho ainda sem projeto grava-se agora)
  async function ensureCurrent() {
    if (!store) return null;
    if (!cur && !isEmptyModel(A.model)) { dirty = true; lastJson = A.snapJ(); await flush(); }
    else await flushNow();
    return cur;
  }
  async function exportAs(kind, id) {
    if (!EXPORTS[kind]) return null;
    if (!id) { await ensureCurrent(); id = cur && cur.id; }
    if (!id) { A.toast('Desenha alguma coisa primeiro.'); return null; }
    if (kind !== 'skretch' && !(cur && cur.id === id)) { A.toast('Abre o projeto para exportar a imagem ou o 3D.'); return null; }
    const p = projects.find(x => x.id === id) || cur;
    try {
      const r = await busy('A preparar o ficheiro…', () => EXPORTS[kind](id, safeFile(p ? p.name : 'Projeto')));
      if (r) doneSheet(r);
      return r;
    } catch (e) { console.warn(e); A.toast(e.message || 'Não deu para exportar.'); return null; }
  }
  // v0.6 «Foto»: guarda uma imagem já feita pelo mesmo caminho das exportações
  async function saveImage(blob, ext) {
    await ensureCurrent();
    try { const r = await busy('A guardar a foto…', () => saveFile(blob, safeFile((cur ? cur.name : 'Projeto') + ' - foto') + '.' + ext)); if (r) doneSheet(Object.assign(r, {kind: 'png', type: blob.type})); return r; }
    catch (e) { console.warn(e); A.toast(e.message || 'Não deu para guardar a foto.'); return null; }
  }
  async function exportSheet(id) {
    if (!id) { await ensureCurrent(); id = cur && cur.id; }
    if (!id) { A.toast('Desenha alguma coisa primeiro.'); return; }
    const p = projects.find(x => x.id === id) || cur, here = cur && cur.id === id;
    const s = sheet({title: 'Exportar', sub: p ? p.name : '', foot: false});
    const fmt = (ext, acc, title, sub, size, kind, off) => h('button', {class: 'pj-fmt', disabled: off ? true : null, 'data-fmt': kind, onclick: () => { s.close(); exportAs(kind, id); }},
      h('span', {class: 'ext' + (acc ? ' acc' : ''), html: ext.startsWith('<') ? ext : null, text: ext.startsWith('<') ? null : ext}), h('div', null, h('b', {text: title}), h('small', {text: sub})), size ? h('span', {class: 'sz', text: size}) : null);
    const est = p && p.size ? '~' + kb(Math.round(p.size * 0.18) + 30000) : null;
    s.body.append(h('div', {class: 'pj-grp', text: 'Projeto'}),
      fmt(icon('home'), true, 'Projeto (.skretch)', 'Cópia de segurança ou para abrir noutro telemóvel', est, 'skretch'),
      h('div', {class: 'pj-grp', text: 'Imagem e 3D'}),
      fmt('PNG', false, 'Imagem da vista', here ? 'A vista atual em alta resolução (2×)' : 'Abre o projeto para exportar a imagem', null, 'png', !here),
      fmt('GLB', false, 'Modelo 3D (glTF)', here ? 'Blender, visualizadores 3D e realidade aumentada' : 'Abre o projeto para exportar o 3D', null, 'glb', !here),
      fmt('OBJ', false, 'Modelo 3D (OBJ + MTL)', here ? 'SketchUp no computador, 3ds Max e quase todas as apps 3D' : 'Abre o projeto para exportar o 3D', null, 'obj', !here));
    return s;
  }
  function doneSheet(r) {
    const s = sheet({title: '', dialog: true});
    s.head.remove();
    s.body.append(h('div', {class: 'pj-done'}, h('span', {class: 'ok', html: icon('check')}),
      h('h3', {class: 'pj-h3', style: 'font-family:var(--e-display);font-size:22px;margin:0 0 4px', text: r.native ? 'Guardado no telemóvel' : 'Ficheiro descarregado'}),
      h('p', {style: 'margin:0;color:var(--e-ink-3);font-size:14.5px', text: r.native ? 'Encontras o ficheiro na app Os meus ficheiros:' : 'Está na pasta de transferências do navegador.'}),
      r.native ? h('div', {class: 'pj-path', text: r.path}) : null));
    if (r.native && r.uri && r.kind === 'png') s.foot.append(h('button', {class: 'pj-btn sec', text: 'Abrir', onclick: () => { s.close(); openWith(r.uri, r.type); }}));
    const can = r.blob && sharePlugin();
    s.foot.append(h('button', {class: 'pj-btn ' + (can ? 'sec' : 'pri'), text: 'OK', onclick: () => s.close()}));
    if (can) s.foot.append(h('button', {class: 'pj-btn pri', text: 'Partilhar', onclick: () => { s.close(); shareFile(r.blob, r.name).catch(e => { console.warn(e); A.toast('Não deu para partilhar. O ficheiro está guardado no telemóvel.'); }); }}));
  }

  /* ================= Voltar do Android ================= */
  EXT.onBack.push(() => {
    if (stack.length) { stack[stack.length - 1].close(); return true; }
    // folhas da casca (definições, pesquisa…) abertas por cima da galeria: o app.js fecha-as primeiro
    if (document.querySelector('.sheet.show, #pad.show')) return false;
    if (galleryOpen()) {
      // aberta a partir do desenho: Voltar regressa ao desenho
      if (!galHome && cur && !cur.deletedAt) { hideGallery(); return true; }
      // sem projeto aberto, a galeria é o ecrã inicial: Voltar sai da app (2 toques)
      if (Date.now() - backArmed < 2000) { const App = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; if (App && App.exitApp) App.exitApp(); return true; }
      backArmed = Date.now(); A.toast('Toca outra vez em Voltar para sair'); return true;
    }
    return false;
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) { e.stopPropagation(); stack[stack.length - 1].close(); } }, true);

  /* ================= gravar ao sair / pausar ================= */
  const onHide = () => { if (dirty) flush(); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') onHide(); });
  addEventListener('pagehide', onHide);
  try {
    const C = window.Capacitor, App = C && ((C.Plugins && C.Plugins.App) || null);
    if (App && App.addListener) App.addListener('pause', onHide);
  } catch (e) {}
  EXT.onSave.push(onSave);

  /* ================= arranque ================= */
  async function init() {
    let st = null;
    try { st = await SS.open(); } catch (e) { st = null; }
    if (!st) { console.warn('projetos: IndexedDB indisponível — fica o modo antigo (localStorage)'); emit('unavailable'); return; }
    const mig = await SS.migrate(st, window.localStorage, {statsOf: j => statsOf(j), appVersion: appVersion()});
    if (mig.status === 'failed') {
      console.warn('migração falhou', mig.error);
      A.toast('Não foi possível preparar os projetos. O teu desenho continua seguro.');
      emit('unavailable'); return;
    }
    store = st; EXT.store = {mirrorMax: MIRROR_MAX};
    try { sortBy = localStorage.getItem('skretch.gallery.sort') || sortBy; if (!SORTS[sortBy]) sortBy = 'modified'; } catch (e) {}
    await store.purgeExpired().catch(() => 0);
    await refresh();
    const active = projects.filter(p => !p.deletedAt);
    const lastId = await store.kvGet('lastOpen');
    const mir = readMirror(), idbRev = (await store.kvGet('mirrorRev')) || 0;
    mirRev = Math.max(mir ? mir.rev : 0, idbRev);
    cur = active.find(p => p.id === lastId) || null;
    // quem é mais recente: o espelho do localStorage (o editor já o mostra) ou a cabeça no IndexedDB?
    let ls = null; try { ls = localStorage.getItem(KEY); } catch (e) {}
    const lsModel = SS.parseModel(ls);
    if (cur) {
      const head = await store.head(cur.id);
      if (!lsModel) {
        // sem espelho legível: o IndexedDB é a fonte (o espelho volta a ser escrito)
        if (head && SS.parseModel(head)) loadIntoEditor(SS.parseModel(head)); else cur = null;
      } else if (ls !== head) {
        const foreign = !mir || mir.h !== SS.hash(ls);
        if (foreign || mir.rev > idbRev) {
          // o espelho foi escrito sem passar por aqui (a app fechou antes de gravar, ou uma versão antiga editou): o espelho ganha
          if (head && foreign) await store.addVersion(cur.id, {kind: 'safety', name: 'Antes de recuperar', json: head, stats: statsOf(head)});
          mirJson = ls;
          cur = await store.saveHead(cur.id, ls, {stats: statsOf(lsModel), kv: {lastOpen: cur.id, mirrorRev: mirRev}});
        } else if (head) loadIntoEditor(SS.parseModel(head)); // espelho antigo: o IndexedDB é mais recente
      }
    }
    if (!cur && lsModel && (lsModel.f && lsModel.f.length || lsModel.inst && lsModel.inst.length || lsModel.e && lsModel.e.length)) {
      // desenho no espelho sem projeto (a app fechou antes de o primeiro projeto nascer): vira projeto
      const known = await Promise.all(active.map(p => store.head(p.id)));
      if (!known.includes(ls)) {
        cur = await store.create({name: defaultName(), json: ls, stats: statsOf(lsModel), app: appVersion(), origin: 'recuperado'});
        await store.tx(['kv'], 'readwrite', S => putKv(S, {lastOpen: cur.id, mirrorRev: mirRev}));
      }
    }
    if (cur) upsert(cur);
    EXT.store = {mirrorMax: MIRROR_MAX};
    ready = true;
    if (dirty) { setStatus('saving'); flush(); } else setStatus('saved');
    if (cur && !(await store.getThumb(cur.id))) setTimeout(() => saveThumb(), 900);
    emit('ready');
    if (projects.filter(p => !p.deletedAt).length > 1) showGallery({home: true});
  }

  /* ================= treino da Academia (v0.5) =================
     Um projeto de treino numa base à parte («skretch-academia»): guardar, versões e exportar funcionam a sério sem tocar nos
     projetos. O desenho aberto é gravado antes; a base verdadeira e o espelho no localStorage ficam intocados até ao fim. */
  const PRAC = 'skretch-academia';
  let bootDone; const booted = new Promise(r => { bootDone = r; });
  let real = null;
  const practice = {
    get on() { return !!real; },
    // swap() troca o modelo do editor no mesmo instante em que se troca a base
    async enter(name, json, swap) {
      await booted;
      let st = null, p = null, gone = false;
      if (store) {
        try {
          await flushNow(); if (cur && thumbDirty) await saveThumb();
          st = await SS.open({name: PRAC, timeout: 2500});
          if (st) {
            // o que ficar a meio quando se sai nunca continua sobre o projeto verdadeiro
            const tx = st.tx.bind(st); st.tx = (...a) => new Promise((res, rej) => tx(...a).then(v => gone || res(v), e => gone || rej(e)));
            p = await st.create({name, json, stats: statsOf(json)});
          }
        } catch (e) { console.warn('treino', e); st = null; }
        for (let i = 0; i < 20 && dirty; i++) await flushNow();
        if (dirty) return false; // o desenho aberto ainda não está guardado: não se entra
      }
      real = {store, cur, projects, lastVersionAt, editsSinceVersion, lastThumbAt, thumbDirty, status, lastJson, close() { gone = true; if (st) try { st.db.close(); } catch (e) {} }};
      EXT.sandbox = j => { if (st && !gone) st.saveHead(p.id, j, {stats: statsOf(j)}).catch(() => {}); };
      if (st) { store = st; cur = p; projects = [p]; thumbDirty = false; status = 'saved'; }
      swap(); emit('open');
      return true;
    },
    leave(swap) {
      if (!real) return;
      while (stack.length) { const n = stack.length; stack[n - 1].close(); if (stack.length >= n) stack.pop(); }
      const r = real; r.close(); swap();
      store = r.store; cur = r.cur; projects = r.projects; lastVersionAt = r.lastVersionAt; editsSinceVersion = r.editsSinceVersion; lastThumbAt = r.lastThumbAt;
      thumbDirty = r.thumbDirty; status = r.status; lastJson = r.lastJson; dirty = false;
      real = null; EXT.sandbox = null; practice.clean(); emit('open');
    },
    clean() { try { indexedDB.deleteDatabase(PRAC); } catch (e) {} }
  };
  practice.clean(); // sobras de um treino interrompido (a app foi fechada a meio)

  window.SkretchProjects = {_exportScene: () => exportScene(),
    practice, booted,
    get available() { return !!store; }, get ready() { return ready; },
    current: () => (cur ? Object.assign({}, cur) : null),
    list: async (o = {}) => { await refresh(); return projects.filter(p => (o.trash ? !!p.deletedAt : !p.deletedAt)).map(p => Object.assign({}, p)); },
    open, rename, duplicate, trash, restore: restoreFromTrash, showGallery: () => showGallery(), hideGallery, get galleryOpen() { return galleryOpen(); },
    newProject: newProjectSheet, create: createProject, newFromTemplate, exportAs, saveImage, saveVersion, planArt, plans: () => (PL ? Object.keys(PL.PLANS).map(k => ({id: k, name: PL.PLANS[k].name, rooms: PL.PLANS[k].rooms})) : []), versions: versionsSheet, exportSheet, importFile, pickFile, menu: projectMenu,
    flush: flushNow, get status() { return status; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // para testes e para outras partes da app
    _: {saveFile, shareFile, statsOf, readProjectFile, buildSkretch, exportGLB, exportPNG, exportOBJ, validateModel, store: () => store, saveThumb, rel},
  };
  init().catch(e => { console.warn('projetos: arranque falhou', e); emit('unavailable'); }).then(() => bootDone());
})();
