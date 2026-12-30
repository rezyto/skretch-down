/* Skretch Down — Academia (v0.5): lições interativas num treino à parte.
   Os passos são dados (src/academy/lessons.js): uma frase, os gestos (que servem para o fantasma, para o «Mostra-me» e para os
   testes) e uma verificação feita sobre o MODELO. O desenho aberto não é tocado: SkretchApp.session troca modelo, histórico,
   câmara, ferramenta e seleção de uma vez, e SkretchProjects.practice põe um projeto de treino numa base à parte.
   window.SkretchAcademy = {open, close, start, first, exit, search, help, state} */
(function () {
  'use strict';
  const A = window.SkretchApp, D = window.SkretchLessons;
  if (!A || !D) return;
  const {K, THREE} = A, {sub, add, mul, dot, norm, len, dist} = K.v3;
  const $ = id => document.getElementById(id), root = document.documentElement;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const ico = n => '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
  const wait = ms => new Promise(r => setTimeout(r, ms)), now = () => performance.now();
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const P = () => window.SkretchProjects || null, F = () => window.SkretchFeatures || {};
  const m2 = v => (Math.round(Math.abs(v) * 100) / 100).toFixed(2).replace('.', ',');
  const penMode = () => { try { return localStorage.getItem('skretch.penSeen') === '1'; } catch (e) { return false; } };

  /* ================================================================ progresso */
  const PK = 'skretch.academia', RK = 'skretch.academia.resume';
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let prog = read(PK, {l: {}}); if (!prog.l || typeof prog.l !== 'object') prog = {l: {}};
  const saveProg = () => write(PK, prog);
  const isDone = id => !!(prog.l[id] && prog.l[id].done);
  const byId = id => D.LESSONS.find(l => l.id === id) || null;
  const nextOf = id => { const L = D.LESSONS, i = L.findIndex(l => l.id === id); return L.slice(i + 1).find(l => !isDone(l.id)) || L[i + 1] || null; };
  function resume() { const r = read(RK, null); const l = r && byId(r.id); return l && r.v === D.VERSION && r.step > 0 && r.step < l.steps.length && typeof r.json === 'string' ? r : null; }

  /* ================================================================ contexto dado às verificações */
  let S = null;   // lição a decorrer
  const ctx = {
    A, K, THREE, dist, m2,
    get m() { return A.model; }, get base() { return S.baseM; }, get st() { return A.st; }, get tool() { return A.tool; }, get data() { return S.data; },
    get idle() { return !A.st; },
    near: (a, b, t) => Math.abs(a - b) <= (t == null ? 0.004 : t),
    insts(gen) { return (A.model.inst || []).filter(it => { const d = A.model.defs[it.def]; return d && (!gen || d.gen === gen || d.cat === gen); }); },
    def: it => A.model.defs[it.def],
    pos: it => [it.T[12], it.T[13], it.T[14]],
    faces(fn) { const m = A.model; return (m.f || []).map((f, fi) => ({f, fi, n: K.faceNormal(m, f), P: f.o.map(i => m.v[i])})).filter(fn || (() => true)); },
    edges(fn) { const m = A.model; return (m.e || []).map(([a, b], ei) => ({ei, a: m.v[a], b: m.v[b], len: dist(m.v[a], m.v[b])})).filter(fn || (() => true)); },
    freshEdges() { const s = new Set((S.baseM.e || []).map(([a, b]) => [S.baseM.v[a], S.baseM.v[b]].map(p => p.map(x => x.toFixed(3)).join()).sort().join('|'))); return ctx.edges(e => !s.has([e.a, e.b].map(p => p.map(x => x.toFixed(3)).join()).sort().join('|'))); },
    box(P0) { const b = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]; P0.forEach(p => { for (let k = 0; k < 3; k++) { b[0][k] = Math.min(b[0][k], p[k]); b[1][k] = Math.max(b[1][k], p[k]); } }); return b; },
    walls() { return K.sw && A.model.w ? Object.keys(A.model.w.s).map(id => Object.assign({id}, K.sw.info(A.model, id), {seg: A.model.w.s[id]})) : []; },
    rooms() { return K.sw && A.model.w ? K.sw.rooms(A.model) : []; },
    selected: () => (F().selected ? F().selected() : []),
    // true, ou a frase que diz o que falta: «Ficou com 3,90 m: faltam 10 cm.»
    len(got, want, what) {
      const d = got - want; if (Math.abs(d) < 0.0051) return true;
      const cm = Math.round(Math.abs(d) * 100), q = cm >= 100 ? m2(d) + ' m' : cm + ' cm';
      return (what ? what + ' ficou com ' : 'Ficou com ') + m2(got) + ' m: ' + (d < 0 ? (cm === 1 ? 'falta ' : 'faltam ') + q : q + ' a mais') + '.';
    },
    cam: () => ({p: A.camera.position.toArray(), t: A.target.toArray(), d: A.camera.position.distanceTo(A.target), dir: A.camera.position.clone().sub(A.target).normalize().toArray()}),
    edited: () => S.edits > 0, nowMs: () => now() - S.stepT,
    sel: () => (window.SkretchWalls ? window.SkretchWalls.selected : []), roomMode: () => !!(window.SkretchWalls && window.SkretchWalls.roomMode),
    turned: () => { const a = S.cam0.dir, b = ctx.cam().dir; return Math.acos(Math.max(-1, Math.min(1, dot(a, b)))); }, zoomed: () => ctx.cam().d / S.cam0.d,
    // deslocação da vista à medida do que se vê (0,25 = um quarto do ecrã), sem contar com a rotação
    panned: () => dist(ctx.cam().t, S.cam0.t) / S.cam0.d / 0.8,
    fe: () => vis(document.querySelector('.fe')), feDims: () => { const e = document.querySelector('#feDims'), n = e && e.textContent.match(/\d+,\d+|\d+/g); return n && n.length >= 3 ? {w: +n[0].replace(',', '.'), d: +n[1].replace(',', '.'), h: +n[2].replace(',', '.')} : null; },
    feMat: id => { const f = window.FurnitureEditor, s = f && f.state; return !!(s && Object.values(s.slots || {}).some(x => x && x.mat === id)); },
    versions() { const p = P(); if (p && p.available && p.current() && now() - (S.vAt || 0) > 250) { S.vAt = now(); const s = S; p._.store().versions(p.current().id).then(v => { s.vers = v; }).catch(() => {}); } return S.vers || []; },
    toast: () => ($('toast').classList.contains('show') || now() - toastAt < 4000 ? $('toast').textContent : ''),
    rb: () => (window.RunBuilder ? window.RunBuilder.state : null),
    vis: el => vis(el), $: s => document.querySelector(s), $$: s => [...document.querySelectorAll(s)]
  };
  let toastAt = -1e9; new MutationObserver(() => { toastAt = now(); }).observe($('toast'), {childList: true, characterData: true, subtree: true});

  function vis(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return false;
    if (el.checkVisibility && !el.checkVisibility({opacityProperty: true, visibilityProperty: true})) return false;
    return true;
  }
  const onScreen = r => r.left + r.width / 2 > 0 && r.left + r.width / 2 < innerWidth && r.top + r.height / 2 > 0 && r.top + r.height / 2 < innerHeight;

  /* ================================================================ gestos: do passo (dados) para o ecrã */
  const TG = {level: 'house', roof: 'house', stair: 'house', rail: 'house', wall: 'draw', line: 'draw', rect: 'draw', tape: 'draw', push: 'edit', move: 'edit', rotate: 'edit', offset: 'edit', erase: 'edit', floor: 'finish', skirt: 'finish', paint: 'finish'};
  const CG = [['select'], ['wall', 'line', 'rect', 'tape'], ['level', 'roof', 'stair', 'rail'], ['push', 'move', 'rotate', 'offset'], ['library'], ['floor', 'skirt', 'paint'], ['erase']];
  function inClip(el, clip) { const r = el.getBoundingClientRect(), c = clip.getBoundingClientRect(); return r.left >= c.left - 4 && r.right <= c.right + 4 && r.top >= c.top - 4 && r.bottom <= c.bottom + 4; }
  // o botão em que se toca AGORA para chegar a uma ferramenta (grupo da doca, submenu da coluna ou o próprio botão)
  function toolBtn(t) {
    const fl = document.querySelector('#flyout.show [data-fly="' + t + '"]'); if (fl) return fl;
    const b = document.querySelector('#tools button[data-tool="' + t + '"]');
    if (root.dataset.lay === 'dock' && TG[t]) { if (vis(b) && inClip(b, $('strip'))) return b; return document.querySelector('#dock [data-group="' + TG[t] + '"]'); }
    if (vis(b)) return b;
    const g = CG.find(x => x.includes(t)) || [];
    return g.map(x => document.querySelector('#tools button[data-tool="' + x + '"]')).find(vis) || null;
  }
  const val = (v) => (typeof v === 'function' ? v(ctx) : v);
  function elOf(q) { q = val(q); if (!q) return null; if (typeof q !== 'string') return q; return [...document.querySelectorAll(q)].find(vis) || null; }
  const px = p => { const s = A.scr(p); return s.ok ? [s.x, s.y] : null; };
  // teclado de medidas aberto (o do desenho ou o dos móveis/cotas)
  function keypad() {
    const MK = window.MeasureKeypad;
    if (MK && MK.isOpen && MK.isOpen()) { const e = document.querySelector('.kp'); if (vis(e)) { const c = ((e.querySelector('#kpF b') || {}).textContent || '').replace(/\s*(cm|m)?$/, ''), u = e.querySelector('[data-u=m]'); return {el: e, mk: true, cur: c === '0' ? '' : c, zero: c === '0', unit: u && !u.hidden && !u.classList.contains('on') ? u : null, key: k => e.querySelector('[data-k="' + ({ok: 'next', Backspace: 'del'}[k] || k) + '"]')}; } }
    if ($('pad').classList.contains('show')) return {el: $('pad'), cur: $('vcbIn').value, key: k => document.querySelector('#padGrid [data-key="' + (k === 'ok' ? 'Enter' : k) + '"]')};
    return null;
  }
  const doneG = (g, i) => (g.ok ? !!g.ok(ctx) : g.tool ? A.tool === g.tool : !!S.marks[i]);
  // gesto atual, já em píxeis: {k:'tap'|'pen'|'drag'|'dbl'|'nav', i, pts, el, label, g}
  function current() {
    if (!S || S.ok) return null;
    const step = S.step, G = val(step.do) || [];
    for (let i = 0; i < G.length; i++) {
      const g = G[i]; if (doneG(g, i)) continue;
      const pk = keypad(); if (!pk) S.kpOn = S.kpZ = false;
      if (g.type != null) {
        const want = String(val(g.type));
        if (!pk) { const e = elOf(g.in || '#vcbIn'); return e ? tapOf(e, i, g, 'toca para escrever') : null; }
        if (pk.unit && !g.cm) return tapOf(pk.unit, i, g, 'em metros');
        // teclado das cotas: a 1.ª tecla substitui o valor que lá está
        const cur = pk.mk && !S.kpOn ? '' : pk.zero && !(S.kpZ && !want.startsWith('0')) ? '0' : pk.cur || ''; let k;
        if (cur === want) k = 'ok'; else if (want.startsWith(cur)) k = want[cur.length]; else k = 'Backspace';
        const e = pk.key(k); return e ? Object.assign(tapOf(e, i, g, k === 'ok' ? 'confirma' : 'escreve ' + want), {key: k}) : null;
      }
      if (g.tool) { const e = toolBtn(g.tool); return e ? tapOf(e, i, g) : null; }
      if (g.tap) { const e = elOf(g.tap); return e ? tapOf(e, i, g, g.label) : null; }
      if (g.handle) { const e = elOf(g.handle), w = e && val(g.to); if (!e) return null; const r = e.getBoundingClientRect(), a = [r.left + r.width / 2, r.top + r.height / 2]; let b = null;
        if (g.by) { const [p, q] = val(g.by).map(px); b = p && q && [a[0] + q[0] - p[0], a[1] + q[1] - p[1]]; } else b = w && px(w);
        return b ? {k: 'drag', i, g, el: e, hd: true, pts: [a, b], label: g.label || ''} : null; }
      if (g.nav) { const r = freeRect(), c = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2]; return {k: 'nav', nav: g.nav, i, g, pts: [c], span: Math.min(110, (r.x1 - r.x0) / 3, (r.y1 - r.y0) / 3), label: g.label || ''}; }
      const w = (g.drag ? val(g.drag) : [val(g.pen || g.dbl)]) || [], pts = w.map(p => p && px(p));
      if (!pts.length || pts.some(p => !p)) return null;
      return {k: g.drag ? 'drag' : g.dbl ? 'dbl' : 'pen', i, g, pts, world: w, label: g.label || ''};
    }
    return null;
  }
  let scrolled = null;
  function tapOf(e, i, g, label) {
    if (scrolled !== e) { scrolled = e; const r = e.getBoundingClientRect(); let p = e.parentElement, out = !onScreen(r);
      while (p && p !== document.body && !out) { const s = getComputedStyle(p); if (/auto|scroll/.test(s.overflowY + s.overflowX) && !inClip(e, p)) out = true; p = p.parentElement; }
      if (out && !e.closest('#strip')) e.scrollIntoView({block: 'center', inline: 'center', behavior: 'auto'}); }
    const r = e.getBoundingClientRect();
    return {k: 'tap', i, g, el: e, pts: [[r.left + r.width / 2, r.top + r.height / 2]], rect: [r.left, r.top, r.right, r.bottom], label: label || ''};
  }

  /* ================================================================ câmara: enquadrar os pontos do passo na área livre */
  function freeRect(noCard) {
    const lay = root.dataset.lay, W = innerWidth, H = innerHeight, hb = $('top').getBoundingClientRect().bottom;
    let x0 = 30, x1 = W - 30, y0 = Math.max(60, hb) + 12, y1 = H - 14;
    const low = ['#toolStrip.show', '#vcbRow>*', '#placeBar', '#palette.show', '#matBar', '#housePanel', '.hcard.show'].map(q => document.querySelector(q)).filter(vis).map(e => e.getBoundingClientRect().top);
    if (lay === 'dock') { y1 = Math.min($('strip').getBoundingClientRect().top - 74, ...low.map(t => t - 16)); } else { x0 = $('tools').getBoundingClientRect().right + 14; y1 = Math.min(H - 84, ...low.map(t => t - 16)); }
    if (vis($('rail'))) x1 = $('rail').getBoundingClientRect().left - 10;
    if (S && !noCard) { const c = S.cardSize || [360, 150]; if (wide()) x1 = Math.min(x1, W - c[0] - 26); else y0 += c[1] + 10; }
    return {x0, x1: Math.max(x0 + 120, x1), y0, y1: Math.max(y0 + 120, y1)};
  }
  const wide = () => root.dataset.lay === 'tab' || innerWidth > innerHeight;
  const DIRS = {iso: [0.62, 0.95, 1.2], plan: [0, 1, 0.0008], front: [0, 0.0008, 1], frente: [0.25, 0.5, 1.25], baixo: [0.55, 0.5, 1.2], dentro: [0.5, 1.5, 0.9], lado: [1.25, 0.7, 0.8], alto: [0.16, 2.4, 0.5], esquerda: [-0.8, 0.9, 1.1]};
  const cam = new THREE.PerspectiveCamera(); let camAnim = 0;
  function solve(P0, dir, r0, c0) {
    const r = r0 || freeRect(), cr = c0 || A.cv.getBoundingClientRect(), v = new THREE.Vector3(), T = new THREE.Vector3(), n = new THREE.Vector3(...norm(dir));
    P0.forEach(p => T.add(v.set(...p))); T.multiplyScalar(1 / P0.length);
    let d = 10; const fov = A.camera.fov, H = cr.height;
    cam.fov = fov; cam.aspect = cr.width / cr.height; cam.near = 0.01; cam.far = 1000; cam.updateProjectionMatrix();
    for (let k = 0; k < 16; k++) {
      cam.position.copy(T).addScaledVector(n, d); cam.up.set(0, 1, 0); cam.lookAt(T); cam.updateMatrixWorld();
      let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity, bad = false;
      P0.forEach(p => { v.set(...p).project(cam); if (v.z > 1) bad = true; const X = cr.left + (v.x + 1) / 2 * cr.width, Y = cr.top + (1 - v.y) / 2 * H; a = Math.min(a, X); b = Math.max(b, X); c = Math.min(c, Y); e = Math.max(e, Y); });
      if (bad) { d *= 1.6; continue; }
      const s = Math.max((b - a) / (r.x1 - r.x0), (e - c) / (r.y1 - r.y0), 0.02);
      const w = 2 * d * Math.tan(fov * Math.PI / 360) / H, dx = (a + b) / 2 - (r.x0 + r.x1) / 2, dy = (c + e) / 2 - (r.y0 + r.y1) / 2;
      const R = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), U = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      T.addScaledVector(R, dx * w).addScaledVector(U, -dy * w);
      d = Math.max(2.4, Math.min(60, d * (1 + (s - 1) * 0.9)));
    }
    return {p: T.clone().addScaledVector(n, d), t: T};
  }
  // retrato do que se fez, no mesmo ângulo da lição (sem eixos nem grelha); alpha: fundo transparente, para os cartões
  function portrait(w, h, alpha) {
    const v = S.lesson.shot || S.lesson.view || {}, B = ctx.box(A.model.v.concat(...(A.model.inst || []).map(it => boxPts(A.model.defs[it.def].box).map(p => new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().fromArray(it.T)).toArray())))), m = 0.07;
    const c0 = {left: 0, top: 0, width: w, height: h}, c = solve(boxPts(B), DIRS[v.shot || v.dir || 'iso'] || DIRS.iso, {x0: w * m, x1: w * (1 - m), y0: h * m, y1: h * (1 - m)}, c0), p0 = A.camera.position.clone(), t0 = A.target.clone();
    const off = A.scene.children.filter(o => o.visible && (o.type === 'Line' || o.type === 'GridHelper')); off.forEach(o => { o.visible = false; });
    A.camera.position.copy(c.p); A.target.copy(c.t); A.camera.lookAt(c.t); A.camera.updateMatrixWorld(); let out;
    try {
      if (!alpha) out = A.shot(w, h, {});
      else { const a = A.shot(w, h, {background: '#000000'}), b = A.shot(w, h, {background: '#ffffff'}), g = a.getContext('2d'), X = g.getImageData(0, 0, w, h), Y = b.getContext('2d').getImageData(0, 0, w, h);
        for (let i = 0; i < X.data.length; i += 4) { const al = 255 - Math.max(0, Y.data[i + 1] - X.data[i + 1]); for (let k = 0; k < 3; k++) X.data[i + k] = al ? Math.min(255, X.data[i + k] * 255 / al) : 0; X.data[i + 3] = al; } g.putImageData(X, 0, 0); out = a; }
    } finally { off.forEach(o => { o.visible = true; }); A.camera.position.copy(p0); A.target.copy(t0); A.camera.lookAt(t0); A.camera.updateMatrixWorld(); A.req(); }
    return out;
  }
  function moveCam(to, ms) {
    A.session.still(); const p0 = A.camera.position.clone(), t0 = A.target.clone(), s = now(); const id = ++camAnim;
    const f = () => { if (id !== camAnim) return; const k = ms ? Math.min(1, (now() - s) / ms) : 1, e = 1 - Math.pow(1 - k, 3);
      A.camera.position.lerpVectors(p0, to.p, e); A.target.lerpVectors(t0, to.t, e); A.req(); if (k < 1) requestAnimationFrame(f); else camAnim++; S && (S.camBusy = k < 1); };
    if (S) S.camBusy = true; f();
  }
  // pontos do mundo que o passo precisa de ter à vista
  function worldPts(step) {
    const out = []; (val(step.do) || []).forEach(g => { let w = null; try { w = g.drag ? val(g.drag) : g.pen || g.dbl ? [val(g.pen || g.dbl)] : null; } catch (e) {} if (w) w.forEach(p => p && out.push(p)); });
    return out;
  }
  function boxPts(b) { const o = []; for (let i = 0; i < 8; i++) o.push([b[i & 1][0], b[(i >> 1) & 1][1], b[(i >> 2) & 1][2]]); return o; }
  function frameStep(ms) {
    if (!S || inside()) return; const v = S.view, pts = worldPts(S.step), P0 = (v && v.box ? boxPts(val(v.box)) : A.model.v.map(p => p)).concat(pts);
    if (!P0.length) P0.push([-1, 0, -3], [5, 0, 1]);
    const pl = A.planMode; moveCam(solve(pl ? P0.map(p => [p[0], 0, p[2]]) : P0, DIRS[pl ? 'plan' : (v && v.dir) || 'iso']), reduced() ? 0 : ms);
  }
  // algum alvo fora da área útil?
  function offTarget() {
    if (!S || S.camBusy || overlayUp()) return false;
    const c = current(); if (!c || !c.world) return false;
    return c.pts.some(p => { const e = document.elementFromPoint(p[0], p[1]); return !e || (e !== A.cv && !(S.el && S.el.contains(e)) && !(e.closest && e.closest('#snack,#chip,#loupe'))); });
  }
  const overlayUp = () => ['#housePanel', '#wallPad.show', '#rb.show', '.fe.show', '.fe.in', '.pj-scrim', '.sheet.show', '.mf-scrim', '#pad.show'].some(q => vis(document.querySelector(q)));

  /* ================================================================ cartão */
  function build() {
    const T = $('tour'); T.innerHTML = '';
    T.innerHTML = '<div id="acShield" aria-hidden="true"></div><div id="acGhost" aria-hidden="true"><svg class="trail"><path/></svg><i class="ring"></i><i class="spot"></i><b class="lab"></b>' +
      '<svg class="pen" viewBox="0 0 64 64"><path class="pb" d="M4 60 9 44 46 7a7 7 0 0 1 10 0l1 1a7 7 0 0 1 0 10L20 55z"/><path class="pt" d="M4 60 9 44l11 11z"/><path class="pl" d="m41 12 11 11"/></svg>' +
      '<svg class="fin" viewBox="0 0 64 64"><path d="M22 34V12a5 5 0 0 1 10 0v15l3 .4a4.6 4.6 0 0 1 7.6 1.6 4.6 4.6 0 0 1 7 2.4 4.4 4.4 0 0 1 6.4 4V44c0 9-6 16-15 16h-3c-6 0-10-3-13-8L16 41c-2-4 3-7 6-4z"/></svg><i class="dot2"></i><i class="dot2 b"></i></div>' +
      '<section id="acCard" aria-live="polite"><div class="acTop"><span class="acN" id="acN"></span><span class="acBars" id="acBars"></span><button type="button" id="acExit" aria-label="Sair da lição" title="Sair">' + ico('close') + '</button></div>' +
      '<div class="acMid"><p id="acSay"></p><div id="acFig"></div></div><p id="acMsg"></p>' +
      '<div class="acFoot"><button type="button" id="acShow" class="soft">' + ico('play') + '<span>Mostra-me</span></button><button type="button" id="acAgain" title="Repetir este passo">' + ico('reset') + '<span>Repetir</span></button><button type="button" id="acFrame" title="Voltar a enquadrar">' + ico('fit') + '<span>Enquadrar</span></button><button type="button" id="acSkip">Saltar</button><button type="button" id="acSubmit" hidden></button></div></section>';
    $('acExit').onclick = () => exit(); $('acSkip').onclick = () => { if (S && S.ok) return next(); stopShow(); S.skipped++; next(); };
    $('acAgain').onclick = () => { stopShow(); again(); }; $('acShow').onclick = () => (S && S.show ? (stopShow(), again()) : showMe()); $('acFrame').onclick = () => frameStep(300);
    $('acShield').addEventListener('pointerdown', () => { if (S && S.show) { stopShow(); again(); } });
    $('acSubmit').onclick = () => { if (S) S.data.sub = true; };
    return T;
  }
  function say(h) { const e = $('acSay'); if (e.innerHTML !== h) e.innerHTML = h; }
  const rich = s => esc(s).replace(/\*(.+?)\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<kbd>$1</kbd>');
  function msg(t, kind) { const e = $('acMsg'); const k = kind || ''; if (e.dataset.k === k && e.textContent === (t || '')) return; e.dataset.k = k; e.textContent = t || ''; S.place = 0; }
  function renderCard() {
    const n = S.lesson.steps.length, i = S.i;
    $('acN').textContent = (i + 1) + ' de ' + n;
    $('acBars').innerHTML = S.lesson.steps.map((_, k) => '<i class="' + (k < i ? 'd' : k === i ? 'c' : '') + '"></i>').join('');
    say(rich(val(S.step.say))); msg(''); $('acFig').innerHTML = S.step.fig || ''; $('acCard').classList.toggle('hasFig', !!S.step.fig); $('acSubmit').hidden = !S.step.submit; if (S.step.submit) $('acSubmit').textContent = S.step.submit;
    $('acCard').classList.remove('ok'); $('acSkip').textContent = 'Saltar'; $('acShow').querySelector('span').textContent = 'Mostra-me'; $('acShow').classList.remove('strong');
    $('acShow').hidden = !S.step.do; S.place = 0;
  }
  // posição: o sítio com menos coisas por baixo (o alvo pesa sempre mais do que tudo)
  const CHROME = ['#housePanel', '.hcard.show', '.hov .wh', '.brand', '.acts', '#viewSeg', '#strip', '#dock', '#tools', '#vcbRow>*', '#rail', '#pad.show', '#instBar', '#placeBar', '#palette.show', '#matBar', '.rb.show .rb-top', '.rb.show .rb-steps', '.rb.show .rb-sheet', '.rb-wm.show',
    '.fe .fe-top', '.fe .fe-ur', '.fe .fe-selbar', '.fe .fe-sheet', '.kp', '.pj-panel', '.sheet.show>div', '.mf-scrim>div', '.mf-pill.show', '#snack.show', '#flyout.show', '#toolStrip.show', '.ts-pop', '.wcard.show', '#wallPad.show', '#wallOv .wh:not(.off)', '#wallOv .wlab:not(.off)', '[data-acad-avoid]'];
  const hit = (a, b, p) => Math.max(0, Math.min(a[2], b[2] + p) - Math.max(a[0], b[0] - p)) * Math.max(0, Math.min(a[3], b[3] + p) - Math.max(a[1], b[1] - p));
  function placeCard(cur) {
    const el = $('acCard'), W = innerWidth, H = innerHeight, w = wide(), hard = [], soft = [];
    if (cur && el.contains(cur.el || null)) cur = null;   // o alvo é um botão do próprio cartão
    if (cur) { if (cur.rect) hard.push([cur.rect, 10]); else cur.pts.forEach(p => hard.push([[p[0] - 26, p[1] - 26, p[0] + 26, p[1] + 26], 8]));
      if (cur.k === 'drag') { const [a, b] = [cur.pts[0], cur.pts[cur.pts.length - 1]]; for (let k = 1; k < 5; k++) { const q = [a[0] + (b[0] - a[0]) * k / 5, a[1] + (b[1] - a[1]) * k / 5]; soft.push([[q[0] - 20, q[1] - 20, q[0] + 20, q[1] + 20], 60]); } } }
    if (!overlayUp()) worldPts(S.step).forEach(p => { const q = px(p); if (q) soft.push([[q[0] - 22, q[1] - 22, q[0] + 22, q[1] + 22], 260]); });
    CHROME.forEach(q => document.querySelectorAll(q).forEach(e => { if (!vis(e)) return; const r = e.getBoundingClientRect(); soft.push([[r.left, r.top, r.right, r.bottom], q === '.acts' || q === '.brand' ? 40 : 6]); }));
    const sig = JSON.stringify([hard, soft, W, H, S.ok, $('acMsg').textContent]); if (sig === S.sig && S.place) return; S.sig = sig;
    const tryAt = compact => {
      el.classList.toggle('compact', compact);
      const cw = el.offsetWidth, ch = el.offsetHeight, xs = [...new Set([12, Math.round((W - cw) / 2), W - cw - 12])].filter(x => x >= 6);
      const prefX = w ? W - cw - 12 : Math.round((W - cw) / 2), top = Math.round($('top').getBoundingClientRect().bottom + 10); let best = null;
      const ys = [top]; for (let y = 8; y + ch <= H - 8; y += 10) ys.push(y); ys.push(H - ch - 8);
      for (const x of xs) for (const y of ys) {
        if (y < 6 || y + ch > H - 4) continue;
        const r = [x, y, x + cw, y + ch]; let c = Math.abs(y - top) * 6 + Math.abs(x - prefX) * 3, h2 = 0;
        if (S.pos && Math.abs(S.pos[0] - x) + Math.abs(S.pos[1] - y) < 14) c -= 500;
        hard.forEach(([b, p]) => { const a = hit(r, b, p); h2 += a; c += a * 1000; }); soft.forEach(([b, k]) => { c += hit(r, b, 0) * k; });
        if (!best || c < best.c) best = {x, y, c, h: h2};
      }
      return best;
    };
    let b = S.step.fig ? tryAt(true) : tryAt(false); if (S.step.fig) ; else if (!b || b.h > 0 || b.c > 45000) { const b2 = tryAt(true); if (b2 && (!b || b2.c < b.c * 0.8 || b.h > 0)) b = b2; else tryAt(false); }
    if (!b) return;
    S.pos = [b.x, b.y]; S.place = 1; el.style.transform = 'translate(' + b.x + 'px,' + b.y + 'px)'; if (!el.classList.contains('compact')) S.cardSize = [el.offsetWidth, el.offsetHeight];
    root.style.setProperty('--ac-y', b.y + 'px');
  }

  /* ================================================================ fantasma: caneta ou dedo a mostrar o gesto */
  const GH = {t0: 0, key: '', at: null};
  function ghost(cur, t) {
    const g = $('acGhost'); const q = s => g.querySelector(s);
    const hide = !cur || S.ok || (S.down && !S.show); g.classList.toggle('on', !hide); if (hide) { GH.key = ''; return; }
    const key = cur.i + cur.k + (cur.key || '') + (cur.el ? 'e' : ''); if (key !== GH.key) { GH.key = key; GH.t0 = t; }
    const pen = penMode() && cur.k !== 'nav'; g.classList.toggle('isPen', pen); g.classList.toggle('isNav', cur.k === 'nav');
    const a = cur.pts[0], b = cur.pts[cur.pts.length - 1], still = reduced() && !S.show, T = cur.k === 'drag' ? 2600 : 1900, k = S.show ? null : ((t - GH.t0) % T) / T;
    let p = a, down = 0, op = 1, tr = 0;
    const eo = x => x * x * (3 - 2 * x), cl = x => Math.max(0, Math.min(1, x));
    if (S.show) { p = GH.at || a; down = GH.dn || 0; tr = GH.tr || 0; }
    else if (still) { p = b; tr = 1; }
    else if (cur.k === 'drag') { const e = eo(cl((k - 0.2) / 0.5)); p = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; down = k > 0.13 && k < 0.78 ? 1 : 0; op = cl(k / 0.08) * cl((1 - k) / 0.14); tr = e; }
    else if (cur.k !== 'nav') { const z = eo(cl((k - 0.1) / 0.3)); p = [a[0] + (1 - z) * 16, a[1] + (1 - z) * 20]; down = k > 0.4 && k < 0.62 ? 1 : 0; op = cl(k / 0.1) * cl((1 - k) / 0.2); }
    const spot = q('.spot'), ring = q('.ring');
    if (cur.rect) { const r = cur.rect, m = 4; spot.style.cssText = 'display:block;left:' + (r[0] - m) + 'px;top:' + (r[1] - m) + 'px;width:' + (r[2] - r[0] + 2 * m) + 'px;height:' + (r[3] - r[1] + 2 * m) + 'px;border-radius:' + Math.min(26, (parseFloat(getComputedStyle(cur.el).borderTopLeftRadius) || 12) + m) + 'px'; ring.style.display = 'none'; }
    else { spot.style.display = 'none'; ring.style.display = cur.k === 'nav' ? 'none' : 'block'; const c = cur.k === 'drag' && S.stHere ? b : a; ring.style.transform = 'translate(' + c[0] + 'px,' + c[1] + 'px)'; ring.classList.toggle('dn', !!down); }
    const tp = q('.trail path'); tp.setAttribute('d', cur.k === 'drag' ? 'M' + a[0] + ' ' + a[1] + 'L' + (a[0] + (b[0] - a[0]) * Math.max(0.02, tr)) + ' ' + (a[1] + (b[1] - a[1]) * Math.max(0.02, tr)) : '');
    if (cur.k === 'nav') {
      const s = cur.span, z = still ? 0.7 : (Math.sin((t - GH.t0) / 520 - Math.PI / 2) + 1) / 2, c = a, d1 = q('.dot2'), d2 = q('.dot2.b'); let A1, B1 = null;
      if (cur.nav === 'orbit') A1 = [c[0] + (z - 0.5) * 2 * s, c[1] + Math.sin(z * Math.PI) * 14]; else if (cur.nav === 'zoom') { const e = 26 + z * s * 0.8; A1 = [c[0] - e, c[1] + e * 0.6]; B1 = [c[0] + e, c[1] - e * 0.6]; } else { A1 = [c[0] - 28 + (z - 0.5) * 1.6 * s, c[1]]; B1 = [A1[0] + 56, c[1] - 12]; }
      d1.style.transform = 'translate(' + A1[0] + 'px,' + A1[1] + 'px)'; d2.style.display = B1 ? 'block' : 'none'; if (B1) d2.style.transform = 'translate(' + B1[0] + 'px,' + B1[1] + 'px)'; p = A1;
    }
    const h = q(pen ? '.pen' : '.fin'); h.style.opacity = op; h.style.transform = pen ? 'translate(' + (p[0] - 3) + 'px,' + (p[1] - 49 - (1 - down) * 7) + 'px)' : 'translate(' + (p[0] - 19) + 'px,' + (p[1] - 4 + (1 - down) * 6) + 'px)';
    const lb = q('.lab'), tx = cur.label; lb.style.display = tx ? 'block' : 'none';
    if (tx) { if (lb.textContent !== tx) lb.textContent = tx; const c = cur.rect ? [(cur.rect[0] + cur.rect[2]) / 2, cur.rect[1]] : (cur.k === 'drag' ? b : a), hw = lb.offsetWidth / 2 + 6;
      const cy = c[1] - (cur.rect ? 38 : 58), over = S.pos && cy < S.pos[1] + $('acCard').offsetHeight && cy + 28 > S.pos[1] && c[0] > S.pos[0] - 20 && c[0] < S.pos[0] + $('acCard').offsetWidth + 20;
      lb.style.transform = 'translate(' + Math.max(8, Math.min(innerWidth - 2 * hw, c[0] - hw)) + 'px,' + Math.max(8, over || cy < 8 ? (cur.rect ? cur.rect[3] + 10 : c[1] + 26) : cy) + 'px)'; }
  }

  /* ================================================================ ciclo da lição */
  let raf = 0;
  function loop(t) {
    raf = requestAnimationFrame(loop); if (!S || S.closing) return;
    let cur = null; try { cur = current(); } catch (e) { cur = null; }
    if (cur && cur.world && $('flyout').classList.contains('show') && window.SkretchShell.closeFly) window.SkretchShell.closeFly(); // o submenu da coluna ficava por cima do alvo
    S.cur = cur; S.stHere = !!A.st;
    if (t - S.tPlace > 160 || !S.place) { S.tPlace = t; placeCard(cur); const off = offTarget(); $('acCard').classList.toggle('lost', off);
      // uma barra que abriu tapa o alvo: enquadra outra vez sozinho (só se a pessoa não estiver a mexer)
      if (off && !S.down && !A.st && !S.show) { if (!S.offAt) S.offAt = t; else if (t - S.offAt > 420 && S.auto < 4) { S.auto++; S.offAt = 0; frameStep(300); } } else S.offAt = 0; }
    ghost(S.step.quiet && !S.show ? null : cur, t);
    if (S.ok) { if (t - S.okAt > (S.show ? 1500 : 1100)) next(); return; }
    if (t - S.tCheck > 110) { S.tCheck = t; evaluate(t); }
    // a vista mudou sozinha (a Parede desenha-se de cima): volta a enquadrar o passo
    if (A.planMode !== S.plan) { S.plan = A.planMode; frameStep(380); }
    // muito tempo sem avançar: dica
    if (!S.show && t - S.tAct > 12000 && !S.hinted) { S.hinted = true; const h = val(S.step.hint) || (S.step.do && !S.step.quiet ? 'Preso? «Mostra-me» faz o gesto por ti.' : ''); if (h && !$('acMsg').textContent) msg(h, 'hint'); $('acShow').classList.add('strong'); }
  }
  function evaluate(t) {
    if (S.camBusy) { S.cam0 = null; return; } if (!S.cam0) S.cam0 = ctx.cam();   // a vista de partida é a que fica depois de enquadrar
    let r = false; try { r = S.step.check(ctx); } catch (e) { r = false; if (window.__acadDebug) console.warn(e); }
    if (r === true || (r && r.ok)) { if (A.st && !S.step.live && !(r && r.live)) return; S.err.push(r && r.err != null ? r.err : 0); return success(t); }
    // fechou-se o ecrã em que o passo acontece: volta ao início dessa parte em vez de deixar a pessoa sem saída
    if (S.step.need && !S.step.need(ctx) && !S.down) { if (!S.lost) S.lost = t; else if (t - S.lost > 1400) { S.lost = 0; stopShow(true); $('acShow').querySelector('span').textContent = 'Mostra-me'; return restart(chain(S.i), 'Fechou-se a meio: recomeça daqui.'); } } else S.lost = 0;
    // abriu-se outro ecrã por engano (construtor, editor): dizer como voltar
    if (!S.step.need && !S.cur && inside()) { if (!S.odd) S.odd = t; else if (t - S.odd > 1500) { msg('Este ecrã não é para já. Toca em Repetir para voltar ao passo.', 'warn'); return; } } else S.odd = 0;
    const changed = S.edits > 0 && !A.st;
    if (typeof r === 'string' && changed) { if (S.lastWrong !== S.edits) { S.lastWrong = S.edits; S.wrong++; } msg(r, 'warn'); }
    else if ($('acMsg').dataset.k === 'warn' && (!changed || A.st)) msg('');
    // todos os gestos feitos e ainda não está: o fantasma volta ao princípio
    if (!S.cur && !A.st) { if (!S.idleAt) S.idleAt = t; else if (t - S.idleAt > 2600) { S.marks = []; S.idleAt = 0; } } else S.idleAt = 0;
  }
  function success(t) {
    S.ok = true; S.okAt = t; const c = $('acCard'); c.classList.add('ok'); msg(val(S.step.good) || 'Feito.', 'good'); $('acSkip').textContent = 'Seguinte';
    try { if (window.SkretchSettings && window.SkretchSettings.haptics && navigator.vibrate) navigator.vibrate(12); } catch (e) {}
  }
  function closeOverlays() {
    document.querySelectorAll('.sheet.show, #pad.show').forEach(e => e.classList.remove('show'));
    try { if (window.MeasureKeypad && window.MeasureKeypad.isOpen()) window.MeasureKeypad.close(false); } catch (e) {}
    try { if (window.RunBuilder && window.RunBuilder.state) window.RunBuilder.close(); } catch (e) {}
    try { const FE = window.FurnitureEditor; if (FE && FE.close && vis(document.querySelector('.fe'))) FE.close(); } catch (e) {}
    try { if (window.SkretchLibraryUI && document.querySelector('#libSheet.show')) window.SkretchLibraryUI.close(); } catch (e) {}
    document.querySelectorAll('.mf-scrim').forEach(e => e.click()); document.querySelectorAll('.mf-coach,.mf-pop').forEach(e => e.remove());
    { const e = document.querySelector('[data-n]'); const b = e && e.closest('.show'); if (b) b.classList.remove('show'); }
    if (window.SkretchWalls) window.SkretchWalls.clear();
    if (F().clearSel) F().clearSel();
  }
  const DEFSET = {wallHeight: 2.7, wallThickness: 0.15, wallAlign: 'center', skirtHeight: 0.08, skirtThickness: 0.015, snapAxes: true, snapPoints: true, zoomToPoint: true};
  // valores de origem durante a lição (só em memória); se algo gravar as definições entretanto, gravam-se as do utilizador
  let userSet = null;
  function lessonSet(on) {
    const X = window.SkretchSettings; if (!X) return;
    if (on) { if (!userSet) { userSet = {}; Object.keys(DEFSET).forEach(k => { userSet[k] = X[k]; }); } Object.assign(X, DEFSET); }
    else if (userSet) { Object.assign(X, userSet); userSet = null; }
  }
  addEventListener('skretch:settings', () => { if (!userSet) return; try { localStorage.setItem('skretch.settings', JSON.stringify(Object.assign({}, window.SkretchSettings, userSet))); } catch (e) {} });

  function emptySession(json) { return {model: K.migrate(JSON.parse(json)), undoStack: [], redoStack: [], lastOp: null, tool: 'select', planMode: false, f: [], e: [], cam: [[9, 8, 11], [0, 0, 0]]}; }
  function seedOf(l) { const m = K.create(); if (l.seed) l.seed(K, m, D.help(K, window)); if (K.sw && !m.w) m.w = {n: {}, s: {}, rooms: {}}; /* um bloco desenhado não é para ser reconhecido como parede antiga */ return JSON.stringify(m); }
  let starting = false;
  async function start(id, o) {
    o = o || {}; const l = byId(id); if (!l || starting) return false; starting = true;
    try {
      const r = o.resume ? resume() : null, k = r && r.id === id ? r.step : 0, json = k ? r.json : seedOf(l);
      const from = o.from || (S ? S.from : acad.classList.contains('show') ? 'academia' : 'app');
      if (S) await leave(true);
      if (window.MyFurniture) await Promise.race([window.MyFurniture.list().catch(() => {}), wait(1500)]);
      A.cancelTool(); closeSheetsOnly();
      const keep = {ses: null, inst: ctx.selected(), gal: P() && P().galleryOpen, back: false};
      const swap = () => {
        A.cancelTool(); keep.ses = A.session.get(); if (['library', 'place'].includes(keep.ses.tool)) keep.ses.tool = 'select';
        if (F().clearSel) F().clearSel(); const SWL = window.SkretchWalls; if (SWL) { keep.walls = SWL.selected; keep.room = SWL.roomMode; SWL.clear(); SWL.roomMode = false; keep.ses.f = keep.walls.length ? [] : keep.ses.f; } lessonSet(true); if (window.MyFurniture && window.MyFurniture._sandbox) window.MyFurniture._sandbox(true);
        A.session.set(emptySession(json));
      };
      const pr = P() && P().practice;
      if (pr) { const ok = await pr.enter(l.title, json, swap); if (!ok) { A.toast('Não consegui guardar o teu desenho: a lição fica para depois.'); return false; } }
      else { A.EXT.sandbox = () => {}; swap(); }
      S = {lesson: l, i: 0, keep, from, marks: [], err: [], snaps: {}, wrong: 0, skipped: 0, helped: 0, edits: 0, t0: Date.now(), tPlace: 0, tCheck: 0, tAct: now(), data: {}, el: $('tour'), view: null};
      const T = build(); T.classList.add('show'); root.classList.add('acad-on'); root.classList.toggle('acad-menu', !!l.menu); hideAcademy(true);
      prog.last = id; saveProg(); cancelAnimationFrame(raf); go(k); raf = requestAnimationFrame(loop);
      return true;
    } finally { starting = false; }
  }
  const closeSheetsOnly = () => document.querySelectorAll('.sheet.show, #pad.show').forEach(e => e.classList.remove('show'));
  function go(i) {
    const l = S.lesson; if (i >= l.steps.length) return complete();
    if (!S.snaps[i]) S.snaps[i] = {ses: Object.assign(A.session.get(), {model: null}), json: A.snapJ(), tool: A.tool};
    S.i = i; const st = S.step = l.steps[i]; root.classList.toggle('acad-rail', !!st.rail);
    if (st.setup) { const m = A.model; st.setup(ctx, D.help(K, window)); A.save(); A.rebuild(); if (m !== A.model) A.save(); }
    if (st.start !== undefined && st.start && A.tool !== st.start) A.setTool(st.start);
    if (!(S.i && l.steps[i - 1].stay) && F().clearSel) { if (ctx.selected().length) F().clearSel(); if (!ctx.sel().length && A.sel.f.size + A.sel.e.size) A.clearSel(); } // o menu do último objeto não fica por cima do passo novo
    if (st.view || !S.view) S.view = st.view || l.view || null;
    const json = A.snapJ(); S.baseJ = json; S.snap = Object.assign(A.session.get(), {model: null}); S.snap.undoStack = S.snap.undoStack.slice(); S.snap.redoStack = [];
    write(RK, json.length < 6e5 ? {v: D.VERSION, id: l.id, step: i, json} : null);
    if (window.SkretchWalls && window.SkretchWalls.roomMode && i === 0) window.SkretchWalls.roomMode = false;
    reset(); renderCard(); placeCard(null);
    if (st.view || !i || needFrame()) frameStep(i ? 420 : 0); else frameKeep();
  }
  const inside = () => root.classList.contains('rb-on') || vis(document.querySelector('.fe')); // construtor ou editor abertos: a câmara é deles
  function needFrame() { if (inside()) return false; const r = freeRect(), v = S.view; return worldPts(S.step).concat(v && v.box ? boxPts(val(v.box)).map(p => (A.planMode ? [p[0], 0, p[2]] : p)) : []).some(p => { const q = px(p); return !q || q[0] < r.x0 - 6 || q[0] > r.x1 + 6 || q[1] < r.y0 - 6 || q[1] > r.y1 + 6; }); }
  function frameKeep() { S.camBusy = false; }
  function reset() { S.marks = []; S.auto = 0; S.offAt = 0; S.ok = false; S.edits = 0; S.lastWrong = -1; S.tAct = now(); S.hinted = false; S.baseM = JSON.parse(S.baseJ); S.data = {}; S.idleAt = 0; S.sig = ''; GH.key = ''; S.cam0 = null; S.stepT = now(); scrolled = null; if (S.step.enter) S.step.enter(ctx); }
  // passos que vivem dentro do mesmo ecrã (construtor, editor, linha a meio): o início da sequência
  function chain(i) { const T = S.lesson.steps; while (i > 0 && T[i - 1].stay) i--; return i; }
  function restart(k, why) {
    closeOverlays(); const s = S.snaps[k] || S.snaps[S.i]; A.session.set(Object.assign({}, s.ses, {model: JSON.parse(s.json), undoStack: s.ses.undoStack.slice(), redoStack: [], cam: A.session.get().cam})); A.save();
    S.err.length = Math.min(S.err.length, k); go(k); if (why) msg(why, 'hint');
  }
  // repetir o passo: tudo volta ao que era no início dele
  function again() {
    if (!S) return;
    if (S.step.need && S.step.need(ctx) && !S.edits) { reset(); renderCard(); return; }  // o construtor continua aberto: não há nada a desfazer
    const k = chain(S.i); if (k < S.i) return restart(k);
    closeOverlays();
    A.session.set(Object.assign({}, S.snap, {model: JSON.parse(S.baseJ), undoStack: S.snap.undoStack.slice(), redoStack: [], cam: A.session.get().cam})); A.save();
    if (S.step.start && A.tool !== S.step.start) A.setTool(S.step.start);
    reset(); renderCard(); frameStep(260);
  }
  function next() { if (!S) return; stopShow(true); if (!S.step.stay) { if ($('pad').classList.contains('show')) $('pad').classList.remove('show'); if (A.st) A.cancelTool(); } go(S.i + 1); }

  /* ================================================================ «Mostra-me»: executa os gestos do passo */
  function ev(type, x, y, o) {
    o = o || {}; const e = new PointerEvent(type, {bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerId: 9001, pointerType: 'mouse', isPrimary: true,
      button: type === 'pointermove' ? -1 : o.b || 0, buttons: type === 'pointerup' || (type === 'pointermove' && !o.down) ? 0 : 1 << (o.b ? 1 : 0), shiftKey: !!o.shift}); (o.el || A.cv).dispatchEvent(e);
  }
  // toque num botão: alguns respondem ao pointerdown (teclado das medidas), os outros ao click
  function press(e, a) { for (const t of ['pointerdown', 'pointerup']) e.dispatchEvent(new PointerEvent(t, {bubbles: true, cancelable: true, composed: true, clientX: a[0], clientY: a[1], pointerId: 9001, pointerType: 'mouse', isPrimary: true, button: 0, buttons: t === 'pointerdown' ? 1 : 0})); if (e.isConnected) e.click(); }
  function stopShow(keep) { if (!S || !S.show) return; S.show = null; $('acShield').classList.remove('on'); if (!keep) $('acShow').querySelector('span').textContent = 'Mostra-me'; }
  async function showMe() {
    if (!S || S.show) return; if (S.edits || S.ok || (overlayUp() && !(S.step.need && S.step.need(ctx)))) again();
    S.helped++; const tok = S.show = {}; const live = () => S && S.show === tok;
    $('acShield').classList.add('on'); $('acShow').querySelector('span').textContent = 'Parar'; msg('');
    const f = reduced() ? 0.45 : 1; let miss = 0;
    const glide = async (a, b, ms, dn, fn) => { const s = now(); for (;;) { if (!live()) return; const k = Math.min(1, (now() - s) / Math.max(1, ms)), e = k * k * (3 - 2 * k); GH.at = [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; GH.dn = dn; if (fn) fn(GH.at, e); if (k >= 1) return; await new Promise(r => requestAnimationFrame(r)); } };
    while (S && S.camBusy) await wait(30);
    
    for (let n = 0; n < 60 && live() && !S.ok; n++) {
      if (offTarget()) { frameStep(200); await wait(260); }
      const c = current(); if (!c) { await wait(140); if (++miss > 25) break; continue; } miss = 0;
      const a = c.pts[0], from = GH.at || [a[0] + 60, a[1] + 90]; GH.tr = 0;
      await glide(from, a, 420 * f, 0); if (!live()) break;
      if (c.k === 'tap') { GH.dn = 1; await wait(140 * f); if (!live()) break; press(c.el, a); await wait(c.key ? 110 : 420 * f); GH.dn = 0; }
      else if (c.k === 'nav') await playNav(c, live);
      else {
        const [x, y] = [a[0], a[1]], hel = c.hd ? c.el : null; if (!hel) for (const d of [-3, -1, 0]) { ev('pointermove', x + d, y + d); await wait(16); }
        GH.dn = 1; ev('pointerdown', x, y, {el: hel}); await wait(90);
        if (c.k === 'drag') { let q = a; for (const b of c.pts.slice(1)) { await glide(q, b, 900 * f, 1, (p, e) => { GH.tr = e; ev('pointermove', p[0], p[1], {down: true, el: hel}); }); q = b; } await wait(120); if (live()) ev('pointerup', q[0], q[1], {el: hel}); }
        else { ev('pointerup', x, y); if (c.k === 'dbl') { await wait(110); ev('pointerdown', x, y); ev('pointerup', x, y); } }
        if (live()) S.marks[c.i] = true; GH.dn = 0; await wait(320 * f);
      }
    }
    if (live() && !S.ok) { await wait(500); if (live() && !S.ok) { stopShow(); again(); } }
  }
  async function playNav(c, live) {
    const a = c.pts[0];
    if (c.nav === 'zoom') { for (let k = 0; k < 14 && live(); k++) { A.cv.dispatchEvent(new WheelEvent('wheel', {clientX: a[0], clientY: a[1], deltaY: -45, bubbles: true, cancelable: true})); await wait(40); } return; }
    const pan = c.nav === 'pan', s = c.span; ev('pointerdown', a[0] - s, a[1], {b: 2, shift: pan});
    for (let k = 1; k <= 24 && live(); k++) { ev('pointermove', a[0] - s + 2 * s * k / 24, a[1] + (pan ? 0 : Math.sin(k / 24 * 3.1) * 20), {down: true, b: 2}); await wait(28); }
    ev('pointerup', a[0] + s, a[1], {b: 2});
  }

  /* ================================================================ sinais do editor */
  A.EXT.onRebuild.push(o => { if (!S || (o && o.geom)) return; if (S.baseJ && A.snapJ() !== S.baseJ) { S.edits++; S.tAct = now(); } else if (S.edits) { S.edits = 0; S.marks = []; } });
  addEventListener('pointerdown', e => { const b = S && e.target.closest && e.target.closest('.kp [data-k]'); if (b) { const k = keypad(); S.kpZ = b.dataset.k === 'del' && !!(k && k.zero); S.kpOn = true; } }, true);
  document.addEventListener('click', e => { if (!S || S.closing) return; S.tAct = now(); const c = S.cur; if (c && c.k === 'tap' && c.g.type == null && c.el && (c.el === e.target || c.el.contains(e.target))) S.marks[c.i] = true; }, true);
  $('value').addEventListener('submit', () => { if (S && S.cur && S.cur.g.type != null) S.marks[S.cur.i] = true; }, true);
  let dn = null;
  addEventListener('pointerdown', e => { if (!S || (e.target !== A.cv && !(e.target.closest && e.target.closest('#wallOv')))) return; camAnim++; S.camBusy = false; S.down = e.isTrusted; S.tAct = now(); $('acShow').classList.remove('strong'); dn = {x: e.clientX, y: e.clientY, c: S.cur}; }, true);
  const upFn = e => { if (!S) return; S.down = false; S.tAct = now(); const d = dn; dn = null; if (!d || !d.c || !e.isTrusted || !['pen', 'drag', 'dbl'].includes(d.c.k)) return; const c = d.c, near = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r;
    if (near([d.x, d.y], c.pts[0], 46) && (c.k !== 'drag' || near([e.clientX, e.clientY], c.pts[c.pts.length - 1], 60))) { if (c.k === 'dbl') { c.n = (S.dbl || 0) + 1; S.dbl = c.n % 2; if (c.n < 2) return; } S.marks[c.i] = true; } };
  addEventListener('pointerup', upFn, true); addEventListener('pointercancel', () => { if (S) S.down = false; }, true);
  addEventListener('resize', () => { if (S) { S.place = 0; setTimeout(() => S && frameStep(0), 120); } });
  A.EXT.onBack.unshift(() => {
    if (acad.classList.contains('show')) { close(); return true; }
    if (helpEl && helpEl.classList.contains('show')) { hideHelp(); return true; }
    if (!S) return false;
    if (S.fin) { exit(); return true; }
    if (overlayUp()) { if (['#rb.show', '.fe', '.mf-scrim', '.pj-scrim'].some(q => vis(document.querySelector(q)))) return false; closeSheetsOnly(); return true; }
    exit(); return true;
  });

  /* ================================================================ fim da lição */
  function complete() {
    const l = S.lesson, e = S.err, prec = Math.max(0, Math.round(100 - 100 * (e.length ? e.reduce((a, b) => a + b, 0) / e.length : 0)));
    const score = l.score ? l.score(ctx) : null, alone = !S.helped && !S.skipped, all = !S.skipped;
    const old = prog.l[l.id] || {}, pr = score ? score.total : prec;
    if (all) prog.l[l.id] = {done: old.done || Date.now(), prec: Math.max(old.prec || 0, pr), alone: !!(old.alone || alone)};
    saveProg(); write(RK, null); write('skretch.tour', 'done');
    S.fin = true; S.closing = true; stopShow(true); $('acGhost').classList.remove('on');
    if (A.tool !== 'select') A.setTool('select'); closeOverlays();
    let img = ''; try { img = portrait(720, 480).toDataURL('image/webp', 0.86); } catch (x) {}
    const n = nextOf(l.id), T = $('tour'), box = document.createElement('div'); box.id = 'acFin'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Lição concluída');
    const secs = Math.round((Date.now() - S.t0) / 1000), tm = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
    box.innerHTML = '<div class="acFb"><div class="acShot"><img alt="O que fizeste nesta lição" src="' + img + '"></div><div class="acFt"><span class="acOk">' + ico('check') + (all ? 'Lição concluída' : 'Lição vista') + '</span><h2>' + esc(l.title) + '</h2><p>' + esc(l.done) + '</p>' +
      (score ? '<table class="acScore">' + score.rows.map(r => '<tr class="' + (r.ok ? 'ok' : 'no') + '"><th>' + esc(r.k) + '</th><td>' + esc(r.got) + '</td><td>' + esc(r.want) + '</td></tr>').join('') + '</table>' : '') +
      '<div class="acStats"><div><b>' + (all ? pr + '%' : '—') + '</b><span>precisão</span></div><div><b>' + tm + '</b><span>tempo</span></div><div><b>' + (S.helped ? S.helped + '×' : 'Nenhuma') + '</b><span>ajuda pedida</span></div></div>' +
      '<div class="acFa">' + (n ? '<button type="button" class="pri" id="acNextL"><small>A seguir</small><span>' + esc(n.title) + '</span>' + ico('chevr') + '</button>' : '') +
      (l.keep ? '<button type="button" id="acKeep"' + (n ? '' : ' class="solo"') + '>' + ico('folder') + 'Guardar como projeto</button>' : '') +
      '<div class="acF2"><button type="button" id="acRedo">Repetir</button><button type="button" id="acHome">' + (S.from === 'first' ? 'Desenhar a minha casa' : S.from === 'academia' ? 'Voltar à Academia' : 'Voltar ao meu desenho') + '</button></div></div></div></div>';
    T.append(box); T.classList.add('fin'); requestAnimationFrame(() => box.classList.add('in'));
    $('acHome').onclick = () => exit(); $('acRedo').onclick = () => start(l.id); if (n) $('acNextL').onclick = () => start(n.id);
    if (l.keep) $('acKeep').onclick = async () => { const json = A.snapJ(), name = l.keep; await leave(); hideAcademy(true); if (P() && P().available) { await P().create({name, json}); A.toast('«' + name + '» guardado nos teus projetos'); } };
  }
  // sai do treino e põe tudo como estava
  async function leave(quiet) {
    if (!S) return; const s = S; s.closing = true; stopShow(true); camAnim++; cancelAnimationFrame(raf); closeOverlays();
    const swap = () => { lessonSet(false); if (window.MyFurniture && window.MyFurniture._sandbox) window.MyFurniture._sandbox(false); const SWL = window.SkretchWalls; if (SWL) { SWL.clear(); SWL.roomMode = !!s.keep.room; } A.session.set(s.keep.ses); if (SWL && s.keep.walls.length) SWL.select(s.keep.walls); if (s.keep.inst.length && F().selectMany) F().selectMany(s.keep.inst); };
    const pr = P() && P().practice; if (pr && pr.on) pr.leave(swap); else { swap(); A.EXT.sandbox = null; }
    S = null; const T = $('tour'); T.classList.remove('show', 'fin'); T.innerHTML = ''; root.classList.remove('acad-on', 'acad-menu', 'acad-rail');
    $('snack').classList.remove('show'); $('toast').classList.remove('show');
    // animações de câmara que ainda corriam no treino (construtor de cozinhas) não mexem na vista reposta
    let touched = false; const tf = () => { touched = true; }; A.cv.addEventListener('pointerdown', tf, {once: true, capture: true});
    for (const ms of [60, 450]) setTimeout(() => { if (!S && !touched && !starting) { A.camera.position.set(...s.keep.ses.cam[0]); A.target.set(...s.keep.ses.cam[1]); A.req(); } }, ms);
    if (window.SkretchShell && window.SkretchShell.refresh) window.SkretchShell.refresh(quiet);
    return s;
  }
  async function exit() {
    if (!S) return; const from = S.from, fin = S.fin; if (from === 'first' && !fin) write('skretch.tour', 'skipped');
    await leave();
    if (from === 'academia') open(); else { renderAcademy(); if (from === 'first' && fin) A.setTool('wall'); }
  }

  /* ================================================================ ecrã da Academia */
  const acad = document.createElement('div'); acad.id = 'academy'; acad.setAttribute('role', 'dialog'); acad.setAttribute('aria-label', 'Academia'); acad.setAttribute('aria-hidden', 'true'); document.body.append(acad);
  const mins = l => l.min + ' min';
  const thumb = id => 'academy/thumbs/' + id + '.webp';
  function card(l) {
    const p = prog.l[l.id], d = isDone(l.id);
    return '<button type="button" class="acL' + (d ? ' done' : '') + '" data-lesson="' + l.id + '"><span class="th"><img alt="" loading="lazy" decoding="async" src="' + thumb(l.id) + '">' + (d ? '<i class="ck">' + ico('check') + '</i>' : '') + '</span><span class="tx"><b>' + esc(l.title) + '</b><small>' + esc(l.sum) + '</small><em>' + (d ? 'Precisão ' + p.prec + '%' : mins(l)) + '</em></span></button>';
  }
  function renderAcademy() {
    const r = resume(), n = D.LESSONS.filter(l => isDone(l.id)).length, all = D.LESSONS.length, nl = r ? byId(r.id) : D.LESSONS.find(l => !isDone(l.id)) || D.LESSONS[0], y = acad.scrollTop;
    const head = r ? 'Continua onde ficaste' : n ? (n === all ? 'Repete quando quiseres' : 'A seguir') : 'Começa aqui';
    acad.innerHTML = '<div class="acW"><header><button type="button" class="ib" id="acClose" aria-label="Fechar">' + ico('back') + '</button><span class="acP mono">' + n + ' / ' + all + '</span></header>' +
      '<div class="acHd"><h1>Academia</h1><p>Lições curtas em que se aprende a desenhar. Abrem num treino à parte: o teu desenho não muda.</p></div>' +
      '<button type="button" class="acHero" data-lesson="' + nl.id + '"' + (r ? ' data-resume="1"' : '') + '><span class="th"><img alt="" src="' + thumb(nl.id) + '"></span><span class="tx"><small>' + head + '</small><b>' + esc(nl.title) + '</b><em>' + (r ? 'Passo ' + (r.step + 1) + ' de ' + nl.steps.length : esc(nl.sum) + ' · ' + mins(nl)) + '</em></span><span class="go">' + (r ? 'Continuar' : 'Começar') + '</span></button>' +
      D.LEVELS.map((v, i) => { const L = D.LESSONS.filter(l => l.level === i + 1), k = L.filter(l => isDone(l.id)).length;
        return '<section><div class="acLv"><span class="mono">' + (i + 1) + '</span><div><h2>' + esc(v.name) + '</h2><p>' + esc(v.sum) + '</p></div><span class="pr" style="--p:' + (k / L.length) + '"><i></i><b class="mono">' + k + '/' + L.length + '</b></span></div><div class="acG">' + L.map(card).join('') + '</div></section>'; }).join('') + '</div>';
    acad.scrollTop = y;
  }
  acad.addEventListener('click', e => { if (e.target.closest('#acClose')) return close(); const b = e.target.closest('[data-lesson]'); if (b) start(b.dataset.lesson, {from: 'academia', resume: !!b.dataset.resume}); });
  function open(o) { closeSheetsOnly(); hideHelp(); renderAcademy(); acad.classList.add('show'); acad.setAttribute('aria-hidden', 'false'); root.classList.add('acad-open'); if (o && o.top) acad.scrollTop = 0; }
  function hideAcademy() { acad.classList.remove('show'); acad.setAttribute('aria-hidden', 'true'); root.classList.remove('acad-open'); }
  function close() { hideAcademy(); }

  /* ================================================================ pesquisa: «como fazer uma janela» */
  const nrm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const STOP = new Set('como fazer faz faco se um uma uns umas o a os as de do da dos das no na nos nas em para por com e que posso quero criar por ponho meter aprender licao tutorial porque quando onde qual nao consigo faco preciso vejo ver'.split(' '));
  function search(q) {
    q = nrm(q).replace(/[?¿!.,«»"]/g, ' '); const raw = q.split(/\s+/).filter(Boolean), W = raw.filter(w => !STOP.has(w)), how = /^(como|porque|aprender|tutorial|licao|ajuda)/.test(q);
    if (!W.length) return how ? D.LESSONS.slice(0, 4).map(hitOf) : [];
    return D.LESSONS.map(l => { const t = nrm(l.title).split(/[^a-z0-9]+/), k = nrm(l.keys + ' ' + l.sum).split(/[^a-z0-9]+/); let s = 0;
      // «mudo», «mudar», «muda»: chega o princípio da palavra
      let n = 0; const like = (x, w) => { let c = 0; while (c < x.length && c < w.length && x[c] === w[c]) c++; return c >= Math.max(3, w.length - 2) && c >= x.length - 4; };
      for (const w of W) { const st = w.length > 4 ? w.replace(/(oes|aes|s)$/, '') : w; if (t.some(x => x.startsWith(st))) s += 3; else if (k.some(x => x.startsWith(st))) s += 2; else if (w.length > 3 && t.concat(k).some(x => like(x, w))) s += 1.5; else continue; n++; }
      return n && n * 2 >= W.length + (how ? 0 : W.length > 1 ? 1 : 0) ? {l, s: s - (W.length - n)} : null; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, how ? 5 : 3).map(x => hitOf(x.l));
  }
  const hitOf = l => ({t: l.title, s: 'Lição · nível ' + l.level + ' · ' + mins(l), img: thumb(l.id), ic: 'learn', run: () => start(l.id, {from: 'app'})});

  /* ================================================================ «?» junto da dica: demonstração curta da ferramenta */
  let helpEl = null, helpRaf = 0;
  function hideHelp() { if (helpEl) { helpEl.classList.remove('show'); cancelAnimationFrame(helpRaf); } }
  function help(tool) {
    tool = tool || A.tool; const d = D.DEMOS[tool] || D.DEMOS.select, l = byId(d.lesson);
    if (!helpEl) { helpEl = document.createElement('div'); helpEl.id = 'acHelp'; helpEl.setAttribute('role', 'dialog'); helpEl.setAttribute('aria-label', 'Ajuda da ferramenta'); document.body.append(helpEl); helpEl.addEventListener('click', e => { if (e.target === helpEl || e.target.closest('[data-x]')) hideHelp(); const b = e.target.closest('[data-lesson]'); if (b) { hideHelp(); start(b.dataset.lesson, {from: 'app'}); } else if (e.target.closest('[data-all]')) open(); }); }
    helpEl.innerHTML = '<div class="hp"><div class="hh"><b>' + esc(d.name) + '</b><button type="button" class="ib" data-x aria-label="Fechar">' + ico('close') + '</button></div><canvas></canvas><ol>' + d.how.map((h, i) => '<li data-h="' + i + '">' + rich(h) + '</li>').join('') + '</ol>' +
      (l ? '<button type="button" class="hl" data-lesson="' + l.id + '"><img alt="" src="' + thumb(l.id) + '"><span><b>' + esc(l.title) + '</b><small>Lição · ' + mins(l) + '</small></span>' + ico('chevr') + '</button>' : '') + '<button type="button" class="ha" data-all>Ver toda a Academia</button></div>';
    helpEl.classList.add('show'); const cv = helpEl.querySelector('canvas'), li = [...helpEl.querySelectorAll('li')], t0 = now(), T = 10000 / 2;
    const cs = getComputedStyle(root), col = k => cs.getPropertyValue(k).trim(), C = {ink: col('--e-ink'), line: col('--e-line-2'), acc: col('--e-acc'), card: col('--e-card'), soft: col('--e-acc-soft'), side: col('--e-paper-3'), top: col('--e-paper-2'), ink3: col('--e-ink-3')};
    cancelAnimationFrame(helpRaf);
    const f = () => { if (!helpEl.classList.contains('show')) return; const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(3, devicePixelRatio || 1); if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
      const k = reduced() ? 0.86 : ((now() - t0) % T) / T, g = cv.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); D.drawDemo(tool, g, w, h, k, C, penMode());
      const n = Math.min(li.length - 1, Math.floor(Math.min(0.999, k / 0.86) * li.length)); li.forEach((e, i) => e.classList.toggle('on', i === n)); if (!reduced()) helpRaf = requestAnimationFrame(f); };
    f();
  }
  { const b = document.createElement('button'); b.id = 'hintHelp'; b.type = 'button'; b.setAttribute('aria-label', 'Como se usa esta ferramenta'); b.textContent = '?'; b.onclick = e => { e.stopPropagation(); help(); }; $('stage').append(b);
    const at = () => { const h = $('hint').getBoundingClientRect(), s = $('stage').getBoundingClientRect(), idle = $('hint').classList.contains('idle') || !vis($('hint')), lay = root.dataset.lay; let x, y;
      if (lay === 'col') { if (innerHeight <= 520) { b.style.cssText = ''; b.classList.add('corner'); return; } x = idle ? innerWidth - 56 : Math.min(innerWidth - 52, h.right + 6); y = idle ? h.bottom - 44 : h.top + h.height / 2 - 22; }
      else { x = idle ? h.left - 2 : Math.min($('rail').getBoundingClientRect().left - 46, h.right + 2); y = idle ? h.top - 2 : h.top + h.height / 2 - 22; }
      b.classList.remove('corner'); const t = 'translate(' + Math.round(x - s.left) + 'px,' + Math.round(y - s.top) + 'px)'; if (b._t !== t) { b._t = t; b.style.transform = t; } };
    const mo = new MutationObserver(() => { setTimeout(at, 0); setTimeout(at, 300); }); mo.observe($('hint'), {attributes: true, childList: true, subtree: true, characterData: true}); addEventListener('resize', () => setTimeout(at, 50)); setTimeout(at, 60); mo.observe(root, {attributes: true, attributeFilter: ['data-lay', 'class']}); }

  // primeira vez (ecrã vazio → «Desenhar paredes») e «Repetir o tutorial»
  function first() { return start(D.FIRST, {from: 'first'}); }

  window.SkretchAcademy = {open, close, start, first, exit, search, help, lessons: D.LESSONS, isDone, get on() { return !!S; },
    // para os testes: o gesto que falta, em píxeis, e o estado
    state: () => (S ? {id: S.lesson.id, i: S.i, n: S.lesson.steps.length, ok: !!S.ok, fin: !!S.fin, busy: !!S.camBusy || !!S.show, edits: S.edits, wrong: S.wrong, err: S.err, msg: $('acMsg') ? $('acMsg').textContent : '', age: now() - S.stepT} : null),
    _next: () => { const c = S && !S.closing ? current() : null; return c ? {k: c.k, i: c.i, pts: c.pts, rect: c.rect || null, hd: !!c.hd, nav: c.nav || null, key: c.key || null, span: c.span || 0, tag: c.el ? (c.el.id || c.el.dataset.tool || c.el.className || '') : ''} : null; },
    _portrait: (w, h) => portrait(w * 2, h * 2, true), _show: showMe, _again: again, _ctx: ctx};
  // pedido pendente guardado antes de o módulo carregar
  dispatchEvent(new Event('skretch:academy'));
})();
