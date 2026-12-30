/* Skretch Down — v0.6 «Luz»: botão ao lado da vista, cartão compacto (estilo, hora, dia, norte, exposição) e ecrã «Foto».
   window.SkretchLuz = {open, close, toggle} · window.SkretchFoto = {open, close, shoot} */
(function (root) {
  'use strict';
  const A = root.SkretchApp, R = root.SkretchRender, W = root.SkretchWalk, T = root.THREE, D = document, doc = D.documentElement;
  const h = (s) => { const t = D.createElement('template'); t.innerHTML = s.trim(); return t.content.firstElementChild; }, ic = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const SYM = {luz: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.500l1.400 1.400M17.100 17.100l1.400 1.400M5.500 18.500l1.400-1.400M17.100 6.900l1.400-1.400"/>', camera: '<path d="M4.500 8h3l1.600-2.500h5.800L16.500 8h3a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500v-8A1.500 1.500 0 0 1 4.500 8z"/><circle cx="12" cy="13" r="3.500"/>', walk: '<circle cx="13" cy="4.500" r="1.800"/><path d="m9 21 2.200-5.500L9.500 13l1-5 3.500 1 1.500 2.500 2.500 1M10.500 8 7.500 10v3M11.500 15l3 2.200L15.500 21"/>'};
  const defs = D.querySelector('svg defs'); for (const k in SYM) if (!D.getElementById('i-' + k)) { const s = D.createElementNS('http://www.w3.org/2000/svg', 'symbol'); s.id = 'i-' + k; s.setAttribute('viewBox', '0 0 24 24'); s.innerHTML = SYM[k]; defs.append(s); }
  const hhmm = x => { let m = Math.round(x * 60); m = ((m % 1440) + 1440) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const dayTxt = d => { const x = new Date(2025, 0, d); return x.getDate() + ' de ' + MES[x.getMonth()]; }, today = () => { const n = new Date(); return Math.min(365, Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12) - new Date(n.getFullYear(), 0, 1, 12)) / 864e5) + 1); };
  const north = a => ['de cima', 'cima à direita', 'da direita', 'baixo à direita', 'de baixo', 'baixo à esquerda', 'da esquerda', 'cima à esquerda'][Math.round(a / 45) % 8];

  /* ---------- botão ---------- */
  const box = h(`<div class="railbox lz-rail"><button class="ib" id="lightBtn" type="button" aria-label="Luz e estilo" title="Luz" aria-expanded="false">${ic('luz')}</button></div>`), vt = D.querySelector('#rail .vtog'); vt.after(box);
  const btn = box.firstChild;

  /* ---------- cartão ---------- */
  const card = h(`<section id="luz" role="dialog" aria-label="Luz">
  <header><b>Luz</b><span class="lz-st" role="status"></span><button class="ib lz-x" type="button" aria-label="Fechar">${ic('close')}</button></header>
  <div class="lz-seg lz-styles" role="radiogroup" aria-label="Estilo"><button type="button" role="radio" data-style="esboco"><i class="s1"></i>Esboço</button><button type="button" role="radio" data-style="realista"><i class="s2"></i>Realista</button><button type="button" role="radio" data-style="noite"><i class="s3"></i>Noite</button></div>
  <p class="lz-note"></p>
  <div class="lz-hour"><div class="lz-row"><span>Hora</span><output class="lz-h"></output></div><div class="lz-track"><input type="range" min="0" max="24" step="0.25" class="lz-r" data-k="h" aria-label="Hora do dia"></div><div class="lz-ends"><button type="button" data-go="rise">${ic('sun')}<span></span></button><button type="button" data-go="noon">Meio-dia</button><button type="button" data-go="set"><span></span>${ic('moon')}</button></div></div>
  <button type="button" class="lz-more" aria-expanded="false"><span>Dia, norte e exposição</span>${ic('chev')}</button>
  <div class="lz-adv" hidden>
    <div class="lz-row"><span>Dia</span><output class="lz-d"></output></div><input type="range" min="1" max="365" step="1" class="lz-r" data-k="day" aria-label="Dia do ano"><div class="lz-chips"><button type="button" data-day="172">Verão</button><button type="button" data-day="80">Primavera</button><button type="button" data-day="355">Inverno</button><button type="button" data-day="0">Hoje</button></div>
    <div class="lz-row"><span>Norte</span><output class="lz-n"></output></div><div class="lz-nrow"><button type="button" class="lz-dial" aria-label="Rodar o norte 45 graus"><i></i><em>N</em></button><input type="range" min="0" max="355" step="5" class="lz-r" data-k="north" aria-label="Direção do norte"></div>
    <div class="lz-row"><span>Exposição</span><output class="lz-e"></output></div><input type="range" min="-2" max="2" step="0.1" class="lz-r" data-k="ev" aria-label="Exposição">
    <label class="lz-sw"><span>Candeeiros acesos à noite</span><input type="checkbox" class="lz-lamps"></label>
    <div class="lz-row"><span>Qualidade</span></div><div class="lz-seg lz-q" role="radiogroup" aria-label="Qualidade"><button type="button" role="radio" data-q="auto">Automática</button><button type="button" role="radio" data-q="alta">Alta</button><button type="button" role="radio" data-q="bateria">Bateria</button></div>
  </div>
  <footer><button type="button" class="lz-act" data-act="foto">${ic('camera')}Foto</button><button type="button" class="lz-act" data-act="walk">${ic('walk')}Passear</button></footer></section>`);
  A.stage.append(card);
  const $ = s => card.querySelector(s), $$ = s => [...card.querySelectorAll(s)];
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'touchstart']) card.addEventListener(ev, e => e.stopPropagation(), {passive: true});
  const fill = (i, a, b) => i.style.setProperty('--p', ((+i.value - a) / (b - a) * 100).toFixed(1) + '%');
  function sync() {
    btn.classList.toggle('on', R.effective !== 'esboco'); btn.firstElementChild.firstElementChild.setAttribute('href', R.style === 'noite' ? '#i-moon' : '#i-luz'); if (!card.classList.contains('show')) return;
    const s = R.sun, t = R.times(), st = R.style, fb = st !== 'esboco' && R.effective === 'esboco', shown = fb && !R.chosen ? 'esboco' : st;
    $$('[data-style]').forEach(b => { const on = b.dataset.style === shown; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    card.dataset.style = shown; $('.lz-note').textContent = fb && !R.chosen ? 'Este aparelho está no Esboço para ficar mais leve. Podes escolher outro estilo.' : shown === 'esboco' ? 'Desenho limpo, com linhas e cores planas.' : shown === 'noite' ? 'Candeeiros, televisões e fitas LED iluminam a casa.' : '';
    const pr = (el, v) => { if (D.activeElement !== el || !drag) el.value = v; }; pr($('[data-k=h]'), s.h); pr($('[data-k=day]'), s.day); pr($('[data-k=north]'), s.north); pr($('[data-k=ev]'), R.exposure);
    $('.lz-h').textContent = hhmm(s.h); $('.lz-d').textContent = dayTxt(s.day); $('.lz-n').textContent = 'vem ' + north(s.north); $('.lz-e').textContent = (R.exposure > 0 ? '+' : R.exposure < 0 ? '−' : '') + Math.abs(R.exposure).toFixed(1).replace('.', ',') + ' EV'; $('.lz-dial i').style.transform = `rotate(${s.north}deg)`;
    $('[data-go=rise] span').textContent = hhmm(t.rise); $('[data-go=set] span').textContent = hhmm(t.set); const a = t.rise / 24 * 100, b = t.set / 24 * 100; $('.lz-track').style.background = `linear-gradient(90deg,#1d2740 0 ${a - 5}%,#e9965a ${a}%,#f7d58f ${a + 7}%,#8fc1f3 ${(a + b) / 2}%,#f7d58f ${b - 7}%,#e9814d ${b}%,#1d2740 ${b + 5}% 100%)`;
    $('.lz-lamps').checked = R.lights; $$('[data-q]').forEach(x => { const on = x.dataset.q === R.quality; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); fill($('[data-k=day]'), 1, 365); fill($('[data-k=north]'), 0, 355); fill($('[data-k=ev]'), -2, 2);
    const p = R.sunPos; $('.lz-st').textContent = shown === 'realista' ? (p.el > 0 ? `Sol a ${Math.round(p.el)}°` : 'Sol posto') : '';
  }
  let drag = false, raf = 0; const lazy = o => { Object.assign(lazy.o = lazy.o || {}, o); if (!raf) raf = requestAnimationFrame(() => { raf = 0; const x = lazy.o; lazy.o = null; R.set(x); }); }; // no máximo uma mudança por fotograma
  $$('.lz-r').forEach(i => { i.addEventListener('pointerdown', () => { drag = true; }); i.addEventListener('change', () => { drag = false; }); i.addEventListener('input', () => { if (R.style === 'esboco') R.setStyle('realista'); lazy({[i.dataset.k]: +i.value}); }); });
  // o cartão tapa a metade de baixo: a casa sobe para a parte livre e volta ao sítio ao fechar
  let slid = null;
  function slide(on) {
    const c = A.camera; if (!on) { if (slid && c.position.distanceTo(slid.p) < 1e-3) A.animateTo(slid.p0, slid.t0, 220); slid = null; return; }
    if (A.planMode || doc.dataset.lay !== 'dock' || !A.model.f.length) return; const H = A.size[1], v = A.modelBox().getCenter(new T.Vector3()).project(c), y = (1 - v.y) / 2 * H, top = parseFloat(getComputedStyle(doc).getPropertyValue('--over-px')) || 74, free = H - card.offsetHeight - (parseFloat(card.style.bottom) || 0), dy = y - (top + free) / 2; if (dy < 24 || v.z > 1) return;
    const k = c.position.distanceTo(A.target) * 2 * Math.tan(c.fov * Math.PI / 360) / H * dy, up = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1).multiplyScalar(-k); slid = {p0: c.position.clone(), t0: A.target.clone(), p: c.position.clone().add(up)}; A.animateTo(slid.p.clone(), A.target.clone().add(up), 260);
  }
  function place() { const cs = getComputedStyle(doc), dock = doc.dataset.lay === 'dock', u = dock ? parseFloat(cs.getPropertyValue('--under')) || 76 : 16; card.style.bottom = u + 'px'; card.style.maxHeight = Math.max(250, Math.min(doc.dataset.lay === 'tab' ? 620 : 372, A.stage.clientHeight - u - (parseFloat(cs.getPropertyValue('--over-px')) || 74) - 8)) + 'px'; }
  function open() { if (A.EXT.sandbox) { A.toast('Na Academia o desenho fica sempre em Esboço.'); return; } place(); card.classList.add('show'); doc.classList.add('luz-on'); btn.setAttribute('aria-expanded', 'true'); sync(); requestAnimationFrame(() => { place(); slide(true); }); }
  function close() { if (!card.classList.contains('show')) return false; card.classList.remove('show'); doc.classList.remove('luz-on'); btn.setAttribute('aria-expanded', 'false'); slide(false); return true; }
  btn.onclick = () => { if (!close()) open(); };
  card.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (b.classList.contains('lz-x')) close(); else if (d.style) R.setStyle(d.style); else if (d.q) R.quality = d.q; else if (d.day != null) R.set({day: +d.day || today()}); else if (b.classList.contains('lz-dial')) R.set({north: Math.round(R.sun.north / 45) * 45 + 45});
    else if (d.go) { const t = R.times(); if (R.style !== 'realista') R.setStyle('realista'); R.set({h: d.go === 'rise' ? t.rise + .75 : d.go === 'set' ? t.set - .75 : (t.rise + t.set) / 2}); }
    else if (b.classList.contains('lz-more')) { const a = $('.lz-adv'); a.hidden = !a.hidden; b.setAttribute('aria-expanded', !a.hidden); requestAnimationFrame(place); }
    else if (d.act) { close(); if (d.act === 'foto') foto.open(); else W.open(); }
  });
  $('.lz-lamps').onchange = e => R.set({lights: e.target.checked}); R.on(sync); addEventListener('resize', () => { if (card.classList.contains('show')) place(); });
  A.on('tool', () => { if (!/^(select|floor|paint)$/.test(A.tool)) close(); });

  /* ---------- Foto ---------- */
  const F = {v: {frame: 'atual', ar: '4:3', px: 1920, fmt: 'jpg'}}; let fe = null, ctl = null, save = null, canvas = null;
  const AR = {'4:3': 4 / 3, '16:9': 16 / 9, '3:4': 3 / 4, '9:16': 9 / 16, '1:1': 1};
  const size = () => { const a = AR[F.v.ar], L = F.v.px; return a >= 1 ? [L, Math.round(L / a / 2) * 2] : [Math.round(L * a / 2) * 2, L]; };
  function fui() {
    if (fe) return fe; fe = h(`<div id="foto" role="dialog" aria-label="Foto"><div class="ft-mask"><i></i></div>
  <header><button class="ib ft-x" type="button" aria-label="Fechar">${ic('close')}</button><b>Foto</b><span></span></header>
  <div class="ft-panel"><div class="ft-chips ft-frame" role="group" aria-label="Enquadramento"></div>
    <div class="ft-hour"><span>Hora</span><input type="range" min="0" max="24" step="0.25" class="lz-r" aria-label="Hora"><output></output></div>
    <div class="ft-chips ft-ar" role="group" aria-label="Formato">${Object.keys(AR).map(k => `<button type="button" data-ar="${k}">${k}</button>`).join('')}<i class="sep"></i><button type="button" data-px="1920">HD</button><button type="button" data-px="3840">4K</button><i class="sep"></i><button type="button" data-fmt="jpg">JPG</button><button type="button" data-fmt="png">PNG</button></div>
    <div class="ft-go"><button type="button" class="ft-shot" aria-label="Tirar foto"><i></i></button></div></div>
  <div class="ft-busy" hidden><div class="ft-card"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="34"/><circle class="p" cx="40" cy="40" r="34"/></svg><b role="status">0 %</b><p>A juntar luz para uma imagem limpa</p><button type="button" class="ft-cancel">Cancelar</button></div></div>
  <div class="ft-done" hidden><img alt="Foto do projeto"><div class="ft-acts"><button type="button" class="ft-again">Repetir</button><button type="button" class="ft-save">Guardar</button></div></div></div>`);
    D.body.append(fe); const q = s => fe.querySelector(s);
    q('.ft-x').onclick = () => foto.close(); q('.ft-shot').onclick = () => foto.shoot(); q('.ft-cancel').onclick = () => ctl && ctl.abort(); q('.ft-again').onclick = () => { q('.ft-done').hidden = true; canvas = null; }; q('.ft-save').onclick = () => saveIt();
    const r = q('.ft-hour input'); r.oninput = () => { if (R.style !== 'realista') R.setStyle('realista'); lazy({h: +r.value}); fsync(); };
    q('.ft-panel').addEventListener('click', e => { const b = e.target.closest('button[data-ar],button[data-px],button[data-fmt],button[data-f]'); if (!b) return; const d = b.dataset; if (d.ar) F.v.ar = d.ar; if (d.px) F.v.px = +d.px; if (d.fmt) F.v.fmt = d.fmt; if (d.f) { F.v.frame = d.f; frameCam(); } fsync(); });
    // arrastar no visor: roda à volta (fora) ou olha em redor (dentro)
    const m = q('.ft-mask'); let p = new Map(), dist = 0; m.addEventListener('pointerdown', e => { p.set(e.pointerId, [e.clientX, e.clientY]); try { m.setPointerCapture(e.pointerId); } catch (x) {} dist = 0; });
    m.addEventListener('pointermove', e => { const o = p.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; p.set(e.pointerId, [e.clientX, e.clientY]); const c = A.camera, t = A.target, V = [...p.values()]; if (V.length > 1) { const l = Math.hypot(V[0][0] - V[1][0], V[0][1] - V[1][1]); if (dist) { if (inside()) { c.fov = Math.max(30, Math.min(85, c.fov * dist / l)); c.updateProjectionMatrix(); } else c.position.sub(t).multiplyScalar(Math.max(.8, Math.min(1.25, dist / l))).add(t); } dist = l; A.req(); return; }
      const v = inside() ? t.clone().sub(c.position) : c.position.clone().sub(t), s = new T.Vector3(), k = inside() ? c.fov * Math.PI / 180 / innerHeight * 1.3 : -.006; let a = Math.atan2(v.x, v.z) + dx * k, el = Math.asin(Math.max(-1, Math.min(1, v.y / v.length()))) + dy * (inside() ? k : -k); el = Math.max(inside() ? -1.2 : .02, Math.min(1.4, el)); s.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(v.length()); if (inside()) t.copy(c.position).add(s); else c.position.copy(t).add(s); A.req(); });
    const up = e => { p.delete(e.pointerId); dist = 0; }; m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up); return fe;
  }
  const inside = () => /^(r|walk)/.test(F.v.frame);
  function mask() { const a = AR[F.v.ar], m = fe.querySelector('.ft-mask'), b = m.getBoundingClientRect(), top = 64, bot = fe.querySelector('.ft-panel').offsetHeight + 8, w0 = b.width - 24, h0 = b.height - top - bot, w = Math.min(w0, h0 * a), hh = w / a, i = m.firstElementChild; const x = (b.width - w) / 2, y = top + (h0 - hh) / 2; i.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px`; F.box = [x, y, w, hh]; }
  function fsync() { if (!fe) return; const q = s => fe.querySelector(s), L = W.rooms(); q('.ft-frame').innerHTML = [['atual', 'Vista atual'], ['fora', 'Por fora'], ...L.slice(0, 12).map((r, i) => ['r' + i, r.name || 'Divisão ' + (i + 1)])].map(([k, n]) => `<button type="button" data-f="${k}">${String(n).replace(/[<&]/g, '')}</button>`).join(''); fe.querySelectorAll('[data-ar],[data-px],[data-fmt],[data-f]').forEach(b => { const d = b.dataset, on = d.ar === F.v.ar || +d.px === F.v.px || d.fmt === F.v.fmt || d.f === F.v.frame; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); const r = q('.ft-hour input'); r.value = R.sun.h; q('.ft-hour').classList.toggle('off', R.style === 'noite'); q('.ft-hour output').textContent = R.style === 'noite' ? 'Noite' : hhmm(R.sun.h); const [w, hh] = size(); q('header span').textContent = `${w} × ${hh}`; mask(); }
  function frameCam() {
    const c = A.camera, f = F.v.frame; c.fov = save.fov; if (f === 'atual') { c.position.copy(save.p); A.target.copy(save.t); }
    else if (f === 'fora') { const s = A.modelBox().getBoundingSphere(new T.Sphere()), p = R.sunPos.dir, az = Math.atan2(p[0], p[2]) + .75, el = .3, d = Math.max(3, s.radius) / Math.sin(19 * Math.PI / 180) * .95; c.fov = 42; A.target.copy(s.center); c.position.copy(s.center).add(new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d)); }
    else if (f[0] === 'r') { const r = W.rooms()[+f.slice(1)]; if (r) look(W.eye(r)); } c.updateProjectionMatrix(); A.req();
  }
  function look(e) { const c = A.camera, k = Math.cos(e.pitch); c.fov = 72; c.position.set(...e.pos); A.target.set(e.pos[0] + Math.sin(e.yaw) * k, e.pos[1] + Math.sin(e.pitch), e.pos[2] - Math.cos(e.yaw) * k); c.updateProjectionMatrix(); A.req(); }
  // a câmara da foto é a parte do visor dentro da moldura
  function photoCam() { const [x, y, w, hh] = F.box, k = A.camera.clone(), H = A.size[1], V = A.size[0], f = Math.tan(k.fov * Math.PI / 360), off = (y + hh / 2 - H / 2) / H * 2; void x; void V; const n = new T.PerspectiveCamera(Math.atan(f * hh / H) * 360 / Math.PI, w / hh, k.near, k.far); n.position.copy(A.camera.position); n.up.set(0, 1, 0); n.lookAt(A.target); n.rotateX(-Math.atan(f * off)); n.updateMatrixWorld(); return n; }
  const foto = {
    open(o) {
      if (!A.model.f.length && !(A.model.inst || []).length) { A.toast('Desenha alguma coisa primeiro.'); return false; } if (save) return true; A.cancelTool(); A.setTool('select'); A.clearSel(); if (root.SkretchFeatures) root.SkretchFeatures.clearSel(); if (A.planMode) A.setPlan(false); A.session.still();
      const c = A.camera; save = {p: c.position.clone(), t: A.target.clone(), fov: c.fov}; F.v.frame = 'atual'; F.v.ar = innerWidth < innerHeight ? '3:4' : '4:3'; fui().classList.add('show'); doc.classList.add('luz-full'); R.clean(true); if (R.effective === 'esboco') R.force('realista'); dispatchEvent(new Event('resize'));
      if (o && o.walk) { F.v.frame = 'walk'; look({pos: [o.walk.at[0], o.walk.y + 1.6, o.walk.at[1]], yaw: o.walk.yaw, pitch: -.05}); } fsync(); requestAnimationFrame(fsync); return true;
    },
    close() { if (!save) return false; if (ctl) { ctl.abort(); return true; } const d = fe.querySelector('.ft-done'); if (!d.hidden) { d.hidden = true; canvas = null; return true; } const c = A.camera; c.fov = save.fov; c.position.copy(save.p); A.target.copy(save.t); c.updateProjectionMatrix(); save = null; canvas = null; fe.classList.remove('show'); doc.classList.remove('luz-full'); R.clean(false); R.force(null); dispatchEvent(new Event('resize')); A.req(); return true; },
    async shoot(o) {
      if (ctl || !save) return null; const [w, hh] = o && o.w ? [o.w, o.h] : size(), b = fe.querySelector('.ft-busy'), t = b.querySelector('b'), p = b.querySelector('.p'); ctl = new AbortController(); b.hidden = false; t.textContent = '0 %'; p.style.strokeDashoffset = 214;
      try { canvas = await R.photo({w, h: hh, cam: photoCam(), samples: (o && o.samples) || 32, signal: ctl.signal, progress: k => { t.textContent = Math.round(k * 100) + ' %'; p.style.strokeDashoffset = 214 * (1 - k); }}); }
      catch (e) { console.warn(e); canvas = null; A.toast(e.message || 'Não consegui tirar a foto.'); }
      ctl = null; b.hidden = true; if (canvas) { const d = fe.querySelector('.ft-done'), im = d.querySelector('img'), s = Math.min(1, 1400 / Math.max(w, hh)), k = D.createElement('canvas'); k.width = Math.round(w * s); k.height = Math.round(hh * s); k.getContext('2d').drawImage(canvas, 0, 0, k.width, k.height); im.src = k.toDataURL('image/jpeg', .9); d.hidden = false; } return canvas;
    },
    get canvas() { return canvas; }, get active() { return !!save; }, opts: F.v, sync: fsync
  };
  async function saveIt() { if (!canvas) return; const f = F.v.fmt, blob = await new Promise(r => canvas.toBlob(r, f === 'png' ? 'image/png' : 'image/jpeg', .93)), P = root.SkretchProjects; if (!blob) { A.toast('Não consegui criar a imagem.'); return; } const r = P && P.saveImage ? await P.saveImage(blob, f) : null; if (r) { fe.querySelector('.ft-done').hidden = true; canvas = null; } }
  addEventListener('resize', () => { if (save) requestAnimationFrame(mask); }); addEventListener('keydown', e => { if (!save) return; if (e.key === 'Escape') foto.close(); e.stopImmediatePropagation(); }, true);
  A.EXT.onBack.unshift(() => foto.close() || false); A.EXT.onBack.push(() => close());
  root.SkretchLuz = {open, close, toggle: () => btn.onclick(), card}; root.SkretchFoto = foto; sync();
})(window);
