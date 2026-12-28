/* Skretch Down v0.4.0 — catálogo de objetos (folha #libSheet).
   Miniaturas 3D (library/thumbs/<id>.webp, feitas por scripts/build-thumbs.py), pesquisa sem acentos com sinónimos,
   categorias com ícone e contagem, favoritos e «usados há pouco» (localStorage), selo «Na casa ×n», toque = marcar,
   segundo toque ou «Colocar» = colocar, toque longo = detalhes e medidas. A folha arrasta-se entre meia e inteira.
   Expõe window.SkretchLibrary {items, search, open, thumbUrl}. Os ids usados pelos testes ficam: #libCats [data-cat],
   #libGrid [data-item], #libPlace, #libItem, #libParams, #lp_<param>, #libBack. */
(function () {
  'use strict';
  const A = window.SkretchApp, Lib = window.Library;
  const $ = id => document.getElementById(id);
  const sheet = $('libSheet'); if (!A || !Lib || !sheet) return;
  const panel = sheet.firstElementChild;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[-_/()·.,]+/g, ' ').replace(/\s+/g, ' ').trim();
  const thumbUrl = id => 'library/thumbs/' + id + '.webp';
  const buzz = ms => { try { if (A.buzz) A.buzz(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };

  /* ---------- ícones ---------- */
  const I = {
    search: '<path d="M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3 20 20"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    back: '<path d="m14.5 5-7 7 7 7"/>',
    chev: '<path d="m10 7 5 5-5 5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
    all: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    dims: '<path d="M3.5 8.5h17v7h-17z"/><path d="M7 8.5v2.5M10.5 8.5v3.5M14 8.5v2.5M17.5 8.5v3.5"/>',
    house: '<path d="M4 11 12 4.5l8 6.5"/><path d="M6 9.5V19h12V9.5"/>',
    rotate: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 3.5v4h-4"/>'
  };
  const svg = (k, c) => `<svg class="lb-i${c ? ' ' + c : ''}" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

  /* ---------- dados ---------- */
  const CAT_REP = {sofas: 'sofa-3', mesas: 'mesa-jantar', cadeiras: 'cadeira-jantar', camas: 'cama-casal', armarios: 'roupeiro', cozinha: 'fogao',
    'casa-de-banho': 'sanita', iluminacao: 'candeeiro-pe', eletronica: 'televisao', decoracao: 'planta', janelas: 'janela-batente-2', portas: 'porta-simples', rodapes: 'rodape-reto'};
  // sinónimos (pt-PT, sem acentos): cada grupo encontra-se por qualquer das palavras
  const SYN = [
    ['sofa', 'sofas', 'chaise', 'maple', 'canape', 'diva', 'poltrona', 'cadeirao'],
    ['luz', 'luzes', 'candeeiro', 'candeeiros', 'lampada', 'iluminacao', 'abajur', 'lustre', 'foco', 'aplique', 'plafonier', 'pendente'],
    ['roupeiro', 'armario', 'armarios', 'guarda roupa', 'closet'],
    ['cama', 'camas', 'dormir', 'colchao'],
    ['tv', 'televisao', 'televisor', 'televisoes'],
    ['pc', 'computador', 'desktop', 'torre'],
    ['portatil', 'laptop', 'notebook'],
    ['monitor', 'ecra'],
    ['coluna', 'colunas', 'som', 'altifalante'],
    ['frigorifico', 'frigo', 'geladeira'],
    ['fogao', 'forno'], ['placa', 'vitroceramica', 'inducao', 'fogareiro'], ['exaustor', 'chamine', 'extrator'],
    ['lava loica', 'pia', 'banca', 'lava louca'],
    ['sanita', 'retrete', 'wc', 'bide'], ['duche', 'chuveiro', 'polibao'], ['lavatorio', 'lavabo'],
    ['secretaria', 'escritorio', 'estudo'],
    ['cadeira', 'cadeiras', 'assento'], ['banco', 'bancos', 'mocho', 'banqueta'],
    ['janela', 'janelas', 'caixilho'], ['porta', 'portas'],
    ['planta', 'plantas', 'vaso', 'flor'], ['tapete', 'carpete', 'passadeira'], ['quadro', 'pintura', 'arte', 'tela'], ['cortinado', 'cortina', 'cortinas', 'cortinados'],
    ['comoda', 'gavetas', 'gaveteiro'], ['estante', 'prateleira', 'prateleiras', 'livros', 'biblioteca'], ['mesa de cabeceira', 'mesinha', 'cabeceira'],
    ['rodape', 'rodapes', 'remate']
].map(g => g.map(fold));
  const cats = (Lib.cats || []).map(c => ({...c, items: Lib.items.filter(i => i.cat === c.id)}));
  const catName = id => (cats.find(c => c.id === id) || {}).name || '';
  const dimCache = new Map();
  function dimsOf(it) {
    if (dimCache.has(it.id)) return dimCache.get(it.id);
    let b = null, x = {};
    try { b = A.EXT.lib && A.EXT.lib.dims(it); } catch (e) {}
    try { x = it.dims({}) || {}; } catch (e) {}
    const f = k => isFinite(x[k]) && x[k] > 0 ? x[k] : b ? b[k] : 0;
    const d = {w: f('w'), d: f('d'), h: f('h')};
    dimCache.set(it.id, d); return d;
  }
  const cm = v => Math.round((v || 0) * 100);
  const dimText = (d, unit) => `${cm(d.w)}\u2009×\u2009${cm(d.d)}\u2009×\u2009${cm(d.h)}${unit ? ' cm' : ''}`;
  const dimHTML = d => `${cm(d.w)}<i>×</i>${cm(d.d)}<i>×</i>${cm(d.h)}`;
  const hay = new Map(Lib.items.map(it => [it.id, fold(it.name + ' ' + catName(it.cat) + ' ' + it.id.replace(/-/g, ' '))]));
  function search(q) {
    const toks = fold(q).split(' ').filter(Boolean); if (!toks.length) return [];
    const out = [];
    for (const it of Lib.items) {
      const h = hay.get(it.id), nm = fold(it.name); let score = 0, ok = true;
      for (const t of toks) {
        let s = 0;
        if (nm.startsWith(t)) s = 10; else if ((' ' + nm).includes(' ' + t)) s = 8; else if ((' ' + h).includes(' ' + t)) s = 6; else if (t.length > 2 && h.includes(t)) s = 4;
        if (s < 8) {  // sinónimos: a palavra pertence a um grupo e o objeto tem outra palavra do grupo
          for (const g of SYN) {
            if (!g.some(w => w.startsWith(t) || (t.length > 3 && t.startsWith(w)))) continue;
            if (g.some(w => (' ' + nm).startsWith(' ' + w))) { s = 7; break; }
            if (g.some(w => (' ' + nm).includes(' ' + w))) s = Math.max(s, 5);
            else if (g.some(w => (' ' + h).includes(' ' + w))) s = Math.max(s, 3);
          }
        }
        if (!s && t.length > 3) { const t2 = t.replace(/(es|s)$/, ''); if (t2.length > 2 && h.includes(t2)) s = 3; }
        if (!s) { ok = false; break; }
        score += s;
      }
      if (ok) out.push({it, score});
    }
    return out.sort((a, b) => b.score - a.score || Lib.items.indexOf(a.it) - Lib.items.indexOf(b.it)).map(x => x.it);
  }
  const store = {
    get(k) { try { const v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v.filter(id => Lib.get(id)) : []; } catch (e) { return []; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const K_FAV = 'skretch.lib.fav', K_REC = 'skretch.lib.recent';
  const favs = () => store.get(K_FAV), recents = () => store.get(K_REC);
  function inHouse() {
    const m = A.model || {}, n = {};
    (m.inst || []).forEach(it => { const d = m.defs && m.defs[it.def]; if (d && d.gen) n[d.gen] = (n[d.gen] || 0) + 1; });
    return n;
  }

  /* ---------- estrutura (os nós antigos com id são reaproveitados: os testes e features.js usam-nos) ---------- */
  const old = {cats: $('libCats'), grid: $('libGrid'), item: $('libItem'), place: $('libPlace'), back: $('libBack'), title: $('libTitle'), prev: $('libPrev'), dims: $('libDims'), params: $('libParams')};
  panel.classList.add('lb-panel'); sheet.classList.add('lb-sheet');
  panel.innerHTML = '';
  const head = document.createElement('div'); head.className = 'lb-head';
  head.innerHTML = `<div class="lb-grab" aria-hidden="true"></div>
    <div class="lb-titlerow"><h2 class="lb-h1">Objetos</h2><span class="lb-sub" id="lbSub"></span><button class="lb-x" id="lbClose" aria-label="Fechar objetos">${svg('close')}</button></div>
    <label class="lb-search">${svg('search')}<input id="lbQ" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="Procurar sofá, janela, candeeiro…" aria-label="Procurar objetos"><button id="lbQx" class="lb-qx" aria-label="Limpar pesquisa" hidden>${svg('close')}</button></label>`;
  old.cats.className = 'lb-chips'; old.cats.setAttribute('role', 'tablist'); old.cats.removeAttribute('style');
  head.append(old.cats);
  const body = document.createElement('div'); body.className = 'lb-body'; body.id = 'lbBody';
  old.grid.className = 'lb-content'; old.grid.removeAttribute('style');
  body.append(old.grid);
  // detalhes
  const det = old.item; det.className = 'lb-det'; det.style.display = 'none';
  det.innerHTML = '';
  const dHead = document.createElement('div'); dHead.className = 'lb-dhead';
  old.back.className = 'lb-x lb-back'; old.back.innerHTML = svg('back');
  old.title.className = 'lb-dtitle';
  const dFav = document.createElement('button'); dFav.className = 'lb-fav lb-dfav'; dFav.id = 'lbDetFav'; dFav.innerHTML = svg('heart');
  dHead.append(old.back, old.title, dFav);
  const stage = document.createElement('div'); stage.className = 'lb-stage';
  stage.append(old.prev);
  stage.insertAdjacentHTML('beforeend', `<span class="lb-hint">${svg('rotate')}Arrasta para rodar</span>`);
  const dDims = document.createElement('div'); dDims.className = 'lb-ddims'; dDims.id = 'lbDims';
  old.dims.className = 'lb-sr';
  const pTitle = document.createElement('div'); pTitle.className = 'lb-sec lb-ptitle'; pTitle.innerHTML = '<span>Medidas e acabamento</span>';
  old.params.className = 'lb-params';
  det.append(dHead, stage, dDims, old.dims, pTitle, old.params);
  body.append(det);
  // barra de baixo
  const bar = document.createElement('div'); bar.className = 'lb-bar'; bar.id = 'libBar';
  bar.innerHTML = `<span class="lb-bth"><img id="lbBarImg" alt=""></span><span class="lb-binfo"><b id="lbBarName"></b><span id="lbBarDims"></span></span><button class="lb-bedit" id="lbEdit" aria-label="Medidas">${svg('dims')}<span>Medidas</span></button>`;
  old.place.className = 'lb-place'; old.place.removeAttribute('style');
  bar.append(old.place);
  panel.append(head, body, bar);

  /* ---------- estado ---------- */
  let mode = 'all', query = '', selId = null, counts = {}, inDetails = false, selFresh = false;
  const qIn = $('lbQ'), qX = $('lbQx');
  const EXT = [];   // 0.4.3: secções registadas por outros módulos (ui/my-furniture.js) — {id,label,icon,count,html,top,search,after,sub}
  const setSub = () => { const extra = EXT.map(x => (x.sub ? x.sub() : '')).filter(Boolean).join(' '); $('lbSub').textContent = extra ? `${Lib.items.length} peças ${extra}` : `${Lib.items.length} peças · tudo editável à medida`; };
  setSub();

  function renderChips() {
    const fv = favs().length;
    const chip = (attrs, icon, label, n, on) => `<button role="tab" ${attrs} class="lb-chip${on ? ' on' : ''}" aria-selected="${on}">${icon}<span>${esc(label)}</span>${n != null ? `<em>${n}</em>` : ''}</button>`;
    old.cats.innerHTML = chip('data-mode="all"', svg('all'), 'Tudo', Lib.items.length, mode === 'all' && !query) +
      EXT.map(x => chip(`data-mode="${esc(x.id)}"`, x.icon || '', x.label, x.count() || null, mode === x.id && !query)).join('') +   // 0.4.3: secções de fora (Os meus móveis)
      chip('data-mode="fav"', svg('heart', 'lb-ih'), 'Favoritos', fv || null, mode === 'fav' && !query) +
      cats.map(c => chip(`data-cat="${esc(c.id)}"`, catIcon(c.id), c.name, c.items.length, mode === c.id && !query)).join('');
  }
  function catIcon(cid) {
    const it = Lib.get(CAT_REP[cid]) || (cats.find(c => c.id === cid) || {items: []}).items[0];
    return (it && it.icon ? it.icon : '').replace('<svg ', '<svg class="lb-i" aria-hidden="true" ');
  }
  function card(it, fv) {
    const d = dimsOf(it), n = counts[it.id] || 0, on = selId === it.id;
    return `<div class="lb-card${on ? ' sel' : ''}" data-id="${esc(it.id)}">
      <button class="lb-hit" data-item="${esc(it.id)}" aria-label="${esc(it.name)}, ${dimText(d, true)}">
        <span class="lb-th"><img src="${thumbUrl(it.id)}" alt="" loading="lazy" decoding="async" draggable="false"></span>
        <span class="lb-meta"><b>${esc(it.name)}</b><span class="lb-dim">${dimHTML(d)}</span></span>
      </button>
      ${n ? `<span class="lb-badge">${svg('house')}Na casa ×${n}</span>` : ''}
      <button class="lb-fav${fv.includes(it.id) ? ' on' : ''}" data-fav="${esc(it.id)}" aria-pressed="${fv.includes(it.id)}" aria-label="Favorito: ${esc(it.name)}">${svg('heart')}</button>
    </div>`;
  }
  function mini(it) {
    return `<button class="lb-mini${selId === it.id ? ' sel' : ''}" data-item="${esc(it.id)}" aria-label="${esc(it.name)}"><span class="lb-th"><img src="${thumbUrl(it.id)}" alt="" loading="lazy" decoding="async" draggable="false"></span><span>${esc(it.name.replace(/ \(.*\)/, ''))}</span></button>`;
  }
  const sec = (title, n, extra) => `<div class="lb-sec"><span>${esc(title)}${n != null ? `<em>${n}</em>` : ''}</span>${extra || ''}</div>`;
  function renderContent() {
    const fv = favs(), rc = recents(); counts = inHouse();
    let h = '';
    const ext = EXT.find(x => x.id === mode);
    if (query) {
      h += EXT.map(x => (x.search ? x.search(query) : '')).join('');
      const r = search(query);
      h += sec(r.length ? `${r.length} ${r.length === 1 ? 'resultado' : 'resultados'}` : 'Sem resultados', null);
      if (r.length) h += `<div class="lb-grid">${r.map(it => card(it, fv)).join('')}</div>`;
      else h += `<div class="lb-empty">${svg('search')}<b>Nada com «${esc(query)}»</b><span>Experimenta: sofá, cama, janela, luz, armário</span></div>`;
    } else if (ext) { h += ext.html();
    } else if (mode === 'fav') {
      const its = fv.map(id => Lib.get(id)).filter(Boolean);
      h += sec('Favoritos', its.length || null);
      h += its.length ? `<div class="lb-grid">${its.map(it => card(it, fv)).join('')}</div>`
        : `<div class="lb-empty">${svg('heart')}<b>Ainda sem favoritos</b><span>Toca no coração de um objeto para o ter sempre à mão.</span></div>`;
    } else if (mode !== 'all') {
      const c = cats.find(x => x.id === mode);
      if (c && (c.id === 'cozinha' || c.id === 'armarios') && window.RunBuilder && window.RunBuilder.libRow) h += window.RunBuilder.libRow();  // v043 corridas
      if (c) h += sec(c.name, c.items.length) + `<div class="lb-grid">${c.items.map(it => card(it, fv)).join('')}</div>`;
    } else {
      h += EXT.map(x => (x.top ? x.top() : '')).join('');
      // v043 corridas (mobília v2 F3): «Construir à medida» — cozinha, roupeiro, estante
      if (window.RunBuilder && window.RunBuilder.libRow) h += window.RunBuilder.libRow();
      if (rc.length) h += sec('Usados há pouco', null, '<button class="lb-link" data-act="clear-rec">Limpar</button>') + `<div class="lb-row">${rc.map(id => mini(Lib.get(id))).join('')}</div>`;
      if (fv.length) h += sec('Favoritos', fv.length) + `<div class="lb-row">${fv.map(id => mini(Lib.get(id))).join('')}</div>`;
      cats.forEach(c => { h += sec(c.name, c.items.length, `<button class="lb-link" data-goto="${esc(c.id)}">Ver ${svg('chev')}</button>`) + `<div class="lb-grid">${c.items.map(it => card(it, fv)).join('')}</div>`; });
    }
    old.grid.innerHTML = h;
    EXT.forEach(x => { if (x.after) try { x.after(old.grid, mode, query); } catch (e) { console.warn(e); } });
  }
  function render() { setSub(); renderChips(); renderContent(); renderBar(); }
  function renderBar() {
    const it = selId && Lib.get(selId);
    bar.classList.toggle('show', !!it || inDetails);
    bar.classList.toggle('det', inDetails);
    if (!it) return;
    $('lbBarImg').src = thumbUrl(it.id);
    $('lbBarName').textContent = it.name;
    if (!inDetails) $('lbBarDims').textContent = dimText(dimsOf(it), true);
    if (!inDetails) old.place.textContent = 'Colocar';
  }
  function markSel() {
    old.grid.querySelectorAll('.lb-card.sel,.lb-mini.sel').forEach(e => e.classList.remove('sel'));
    if (selId) old.grid.querySelectorAll(`[data-id="${selId}"],.lb-mini[data-item="${selId}"]`).forEach(e => e.classList.add('sel'));
  }
  function select(id) {
    const it = Lib.get(id); if (!it) return;
    if (A.EXT.lib) A.EXT.lib.select(it);
    selId = id; selFresh = true; markSel(); renderBar(); buzz(6);
  }
  function setMode(m) {
    mode = m; query = ''; qIn.value = ''; qX.hidden = true;
    renderChips(); renderContent(); body.scrollTop = 0;
    const on = old.cats.querySelector('.on'); if (on && on.scrollIntoView) on.scrollIntoView({block: 'nearest', inline: 'center', behavior: 'smooth'});
  }
  function toggleFav(id) {
    const f = favs(), i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else f.unshift(id);
    store.set(K_FAV, f.slice(0, 60)); buzz(8);
    const on = i < 0;
    sheet.querySelectorAll(`[data-fav="${id}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    if (inDetails && selId === id) dFav.classList.toggle('on', on);
    if (A.toast) A.toast(on ? 'Guardado nos favoritos' : 'Tirado dos favoritos');
    renderChips(); if (mode === 'fav' && !query) renderContent();
  }
  function used(id) {
    const r = recents().filter(x => x !== id); r.unshift(id); store.set(K_REC, r.slice(0, 8));
  }

  // miniaturas aparecem suavemente quando chegam; se faltar uma, fica o ícone do objeto
  const onImg = e => { const im = e.target; if (im.tagName !== 'IMG') return; if (e.type === 'load') im.classList.add('ok');
    else { const card = im.closest('[data-item],[data-id]'), it = card && Lib.get(card.dataset.item || card.dataset.id); if (it && it.icon) { const sp = document.createElement('span'); sp.className = 'lb-noimg'; sp.innerHTML = it.icon; im.replaceWith(sp); } } };
  old.grid.addEventListener('load', onImg, true); old.grid.addEventListener('error', onImg, true);
  /* ---------- toques: marcar, segundo toque coloca, toque longo abre detalhes ---------- */
  let press = null;
  old.cats.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    buzz(5);
    if (b.dataset.cat) setMode(b.dataset.cat); else setMode(b.dataset.mode || 'all');
  });
  old.grid.addEventListener('pointerdown', e => {
    const hit = e.target.closest('[data-item]'); if (!hit) return;
    press = {id: hit.dataset.item, x: e.clientX, y: e.clientY, long: false, t: setTimeout(() => { if (press) { press.long = true; buzz(14); openDetails(press.id); } }, 480)};
  });
  const cancelPress = () => { if (press) { clearTimeout(press.t); } };
  old.grid.addEventListener('pointermove', e => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { cancelPress(); press = null; } });
  old.grid.addEventListener('pointercancel', () => { cancelPress(); press = null; });
  old.grid.addEventListener('pointerup', cancelPress);
  old.grid.addEventListener('contextmenu', e => { if (e.target.closest('[data-item]')) e.preventDefault(); });
  old.grid.addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]'); if (fav) { toggleFav(fav.dataset.fav); return; }
    const bld = e.target.closest('[data-build]'); if (bld && window.RunBuilder) { closeSheet(); window.RunBuilder.open(bld.dataset.build); return; }  // v043 corridas
    const go = e.target.closest('[data-goto]'); if (go) { setMode(go.dataset.goto); return; }
    const act = e.target.closest('[data-act]');
    if (act && act.dataset.act === 'clear-rec') { store.set(K_REC, []); renderContent(); return; }
    const hit = e.target.closest('[data-item]'); if (!hit) return;
    const wasLong = press && press.long && press.id === hit.dataset.item; press = null;
    if (wasLong) return;
    if (selFresh && selId === hit.dataset.item && A.EXT.lib && A.EXT.lib.cur && A.EXT.lib.cur.id === selId && !A.EXT.lib.editing) { place(); return; }
    select(hit.dataset.item);
  });
  function place() { if (!selId) return; old.place.click(); }
  $('lbEdit').addEventListener('click', () => { if (selId) openDetails(selId); });
  dFav.addEventListener('click', () => { if (selId) toggleFav(selId); });
  function openDetails(id) {
    const it = Lib.get(id); if (!it || !A.EXT.lib) return;
    selId = id; markSel();
    A.EXT.lib.openItem(it);
  }
  // pesquisa
  let qT = null;
  qIn.addEventListener('input', () => {
    clearTimeout(qT); qX.hidden = !qIn.value;
    qT = setTimeout(() => { query = qIn.value.trim(); if (inDetails) showCatalog(); renderChips(); renderContent(); body.scrollTop = 0; }, 90);
  });
  qIn.addEventListener('keydown', e => { if (e.key === 'Enter') { qIn.blur(); const f = old.grid.querySelector('.lb-hit'); if (f && query) select(f.dataset.item); } });
  qX.addEventListener('click', e => { e.preventDefault(); qIn.value = ''; query = ''; qX.hidden = true; renderChips(); renderContent(); qIn.focus(); });

  /* ---------- vistas ---------- */
  function showCatalog() {
    inDetails = false; sheet.classList.remove('lb-in-det');
    det.style.display = 'none'; old.grid.style.display = ''; old.cats.style.display = '';
  }
  function show() {
    const wasOpen = sheet.classList.contains('show');
    if (!wasOpen) selFresh = false;
    const L0 = A.EXT.lib;
    if (L0 && L0.editing && L0.cur) L0.select(L0.cur);   // voltar dos detalhes de um objeto já posto: deixa de editar
    if (L0 && (!L0.cur || L0.cur.id !== selId)) selId = L0.cur ? L0.cur.id : null;
    showCatalog(); render(); markSel();
    if (!sheet.classList.contains('show')) { openSheet(); }
  }
  function showDetails(it, editing) {
    inDetails = true; selId = it.id; sheet.classList.add('lb-in-det');
    det.style.display = 'block'; old.grid.style.display = 'none';
    dFav.classList.toggle('on', favs().includes(it.id)); dFav.setAttribute('aria-label', 'Favorito: ' + it.name);
    dFav.style.display = editing ? 'none' : '';
    const n = inHouse()[it.id] || 0;
    $('lbBarName').textContent = it.name; $('lbBarImg').src = thumbUrl(it.id);
    $('lbBarDims').textContent = editing ? 'A editar o objeto selecionado' : (n ? `Na casa ×${n}` : catName(it.cat));
    bar.classList.add('show', 'det');
    body.scrollTop = 0;
    if (!sheet.classList.contains('show')) openSheet();
    if (height < snapPx('tall') - 4) animateTo(snapPx('tall'));
  }
  function paramsChanged(d, cut) {
    const cell = (k, v) => `<div><span>${k}</span><b>${cm(v)}<small> cm</small></b></div>`;
    dDims.innerHTML = cell('Largura', d.w) + cell('Fundo', d.d) + cell('Altura', d.h) + (cut ? `<div class="cut"><span>Vão na parede</span><b>${cm(cut.w)} × ${cm(cut.h)}<small> cm</small></b></div>` : '');
  }

  /* ---------- folha: abrir com mola, arrastar entre meia e inteira, fechar ---------- */
  let height = 0, anim = null;
  const vh = () => sheet.clientHeight || innerHeight;
  function snapPx(k) {
    const H = vh(), top = parseFloat(getComputedStyle(panel).getPropertyValue('--lb-top')) || 12;
    return k === 'half' ? Math.round(H * 0.56) : k === 'full' ? H - top : Math.round(Math.min(H - top, H * 0.88));
  }
  function setH(h) { height = h; panel.style.height = Math.round(h) + 'px'; }
  function animateTo(target, v0 = 0, done) {
    cancelAnimationFrame(anim);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setH(target); if (done) done(); return; }
    let x = height, v = v0, last = performance.now();
    const k = 420, c = 34;   // mola um pouco sub-amortecida (pequeno ressalto)
    const step = now => {
      const dt = Math.min(0.032, (now - last) / 1000); last = now;
      const a = -k * (x - target) - c * v; v += a * dt; x += v * dt;
      if (Math.abs(x - target) < 0.5 && Math.abs(v) < 8) { setH(target); anim = null; if (done) done(); return; }
      setH(Math.max(0, x)); anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  function openSheet() {
    sheet.classList.add('show');
    setH(0); panel.style.opacity = '1';
    requestAnimationFrame(() => animateTo(snapPx('tall'), 0));
  }
  function closeSheet() {
    cancelAnimationFrame(anim);
    const startH = height, t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / 200), e = p * p;
      setH(startH * (1 - e)); sheet.style.setProperty('--lb-scrim', String(1 - e));
      if (p < 1) anim = requestAnimationFrame(step); else { sheet.classList.remove('show'); sheet.style.removeProperty('--lb-scrim'); anim = null; }
    };
    anim = requestAnimationFrame(step);
  }
  $('lbClose').addEventListener('click', closeSheet);
  sheet.addEventListener('click', e => { if (e.target === sheet) { e.stopImmediatePropagation(); closeSheet(); } }, true);
  // fechar por outros caminhos (Voltar do Android, Colocar): limpar o estado da animação
  new MutationObserver(() => { if (!sheet.classList.contains('show')) { cancelAnimationFrame(anim); anim = null; } }).observe(sheet, {attributes: true, attributeFilter: ['class']});
  // arrastar pela pega / título (ou pelo conteúdo quando está no topo e se puxa para baixo)
  let drag = null;
  function dragStart(e, fromBody) {
    if (e.button > 0) return;
    drag = {y: e.clientY, h: height, t: performance.now(), v: 0, ly: e.clientY, lt: performance.now(), body: fromBody, live: !fromBody, id: e.pointerId};
  }
  head.addEventListener('pointerdown', e => { if (e.target.closest('input,button:not(.lb-chip)') || e.target.closest('.lb-chips')) return; dragStart(e, false); try { head.setPointerCapture(e.pointerId); } catch (x) {} });
  body.addEventListener('pointerdown', e => { if (body.scrollTop <= 0 && e.pointerType !== 'mouse') dragStart(e, true); });
  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    if (drag.body && !drag.live) { if (dy > 8 && body.scrollTop <= 0) { drag.live = true; drag.y = e.clientY; drag.h = height; } else if (Math.abs(dy) > 8) { drag = null; return; } else return; }
    const now = performance.now(); drag.v = (e.clientY - drag.ly) / Math.max(1, now - drag.lt) * 1000; drag.ly = e.clientY; drag.lt = now;
    let h = drag.h - (e.clientY - drag.y); const max = snapPx('full');
    if (h > max) h = max + (h - max) * 0.25;   // resistência no topo
    cancelAnimationFrame(anim); setH(Math.max(60, h)); e.preventDefault();
  }
  function dragEnd(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null; if (!d.live) return;
    if (performance.now() - d.lt > 90) d.v = 0;   // parou antes de largar: sem lançamento
    const v = -d.v, proj = height + v * 0.18, pts = [snapPx('half'), snapPx('tall'), snapPx('full')];
    if (proj < pts[0] * 0.7 || (d.v > 1400 && height < pts[1])) { closeSheet(); return; }
    let best = pts[0]; pts.forEach(p => { if (Math.abs(p - proj) < Math.abs(best - proj)) best = p; });
    animateTo(best, v);
  }
  addEventListener('pointermove', dragMove, {passive: false});
  addEventListener('pointerup', dragEnd); addEventListener('pointercancel', dragEnd);
  addEventListener('resize', () => { if (sheet.classList.contains('show') && !anim) setH(Math.min(height, snapPx('full'))); });

  /* ---------- API ---------- */
  const pub = it => ({id: it.id, name: it.name, cat: it.cat, catName: catName(it.cat), dims: dimText(dimsOf(it), true), size: dimsOf(it), thumb: thumbUrl(it.id), mount: it.mount});
  window.SkretchLibraryUI = {show, showDetails, used, paramsChanged, close: closeSheet,
    // 0.4.3: secções de fora no catálogo (chip + conteúdo); refresh() volta a desenhar se a folha estiver aberta
    extend(x) { if (x && x.id && !EXT.some(e => e.id === x.id)) EXT.push(x); if (sheet.classList.contains('show') && !inDetails) render(); },
    refresh() { if (sheet.classList.contains('show') && !inDetails) { setSub(); renderChips(); renderContent(); } else setSub(); },
    setMode(m) { setMode(m); }, get mode() { return mode; }, get isOpen() { return sheet.classList.contains('show'); }};
  window.SkretchLibrary = {
    items: () => Lib.items.map(pub),
    search: q => search(q).map(pub),
    thumbUrl,
    cats: () => cats.map(c => ({id: c.id, name: c.name, count: c.items.length})),
    favorites: () => favs(), recents: () => recents(),
    /* abre o catálogo; opts: {cat, query, item} — item marca o objeto (e mostra a barra «Colocar») */
    open(opts) {
      opts = opts || {};
      if (opts.cat && (cats.some(c => c.id === opts.cat) || opts.cat === 'fav' || opts.cat === 'all' || EXT.some(x => x.id === opts.cat))) { mode = opts.cat; query = ''; qIn.value = ''; qX.hidden = true; }
      if (opts.query != null) { query = String(opts.query).trim(); qIn.value = query; qX.hidden = !query; }
      if (A.tool !== 'library' && A.setTool) A.setTool('library');
      show();
      if (opts.item && Lib.get(opts.item)) select(opts.item);
      return true;
    },
    select: id => { select(id); }
  };
})();
