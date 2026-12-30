/* Skretch Down — v0.6 «Passear»: câmara na primeira pessoa (olhos a 1,60 m), polegar esquerdo anda, o resto do ecrã olha.
   As paredes travam (deslizando); os vãos das portas deixam passar. Sobe degraus até 45 cm (escadas e pisos).
   SkretchWalk.open({at, yaw}) · close() · active · pos · step(dx, dz) (testes) · eye(room) → câmara à altura dos olhos numa divisão (Foto). */
(function (root) {
  'use strict';
  const A = root.SkretchApp, K = A.K, T = root.THREE, doc = document.documentElement, EYE = 1.6, RAD = 0.24, SPEED = 1.7;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let W = null, el = null;

  /* cortes horizontais das faces verticais, à altura do corpo: segmentos no plano. Um vão de porta não dá segmento nenhum */
  function wallSegs(y0) {
    const m = A.model, S = [];
    m.f.forEach(f => {
      let t; try { t = A.triangulate(f); } catch (e) { return; } if (Math.abs(t.n[1]) > 0.35) return;
      for (const h of [0.5, 1.0, 1.5]) { const y = y0 + h; for (const x of t.tris) { const P = []; for (let i = 0; i < 3; i++) { const a = m.v[x[i]], b = m.v[x[(i + 1) % 3]]; if ((a[1] - y) * (b[1] - y) < 0) { const k = (y - a[1]) / (b[1] - a[1]); P.push([a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k]); } } if (P.length === 2 && Math.hypot(P[0][0] - P[1][0], P[0][1] - P[1][1]) > 1e-4) S.push([P[0][0], P[0][1], P[1][0], P[1][1]]); } }
    });
    return S;
  }
  function push(p, S) { // afasta o círculo das paredes
    for (let n = 0; n < 4; n++) { let hit = false; for (const s of S) { const dx = s[2] - s[0], dz = s[3] - s[1], k = clamp(((p[0] - s[0]) * dx + (p[1] - s[1]) * dz) / (dx * dx + dz * dz), 0, 1), x = p[0] - s[0] - dx * k, z = p[1] - s[1] - dz * k, d = Math.hypot(x, z); if (d < RAD - 1e-6) { hit = true; if (d < 1e-6) { const l = Math.hypot(dx, dz); p[0] += -dz / l * RAD; p[1] += dx / l * RAD; } else { p[0] += x / d * (RAD - d); p[1] += z / d * (RAD - d); } } } if (!hit) return true; }
    return S.every(s => { const dx = s[2] - s[0], dz = s[3] - s[1], k = clamp(((p[0] - s[0]) * dx + (p[1] - s[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(p[0] - s[0] - dx * k, p[1] - s[1] - dz * k) > RAD * .7; });
  }
  const cross = (p, q, S) => S.some(s => { const d = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), a = [s[0], s[1]], b = [s[2], s[3]]; return d(p, q, a) * d(p, q, b) < 0 && d(a, b, p) * d(a, b, q) < 0; });
  function floorAt(x, z, y) { // piso mais alto que se alcança com um passo
    let best = Math.max(0, -1e9); const m = A.model; if (y < -0.3) best = y;
    m.f.forEach(f => { let t; try { t = A.triangulate(f); } catch (e) { return; } if (t.n[1] < 0.6) return; for (const q of t.tris) { const a = m.v[q[0]], b = m.v[q[1]], c = m.v[q[2]], d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-9) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const h = a[1] * u + b[1] * v + c[1] * (1 - u - v); if (h <= y + 0.45 && h > best) best = h; } });
    (m.inst || []).forEach(it => { const d = m.defs[it.def]; if (!d || !/escad|^casa|laje/i.test((d.cat || '') + '|' + (d.gen || '') + '|' + (d.name || ''))) return; const M = new T.Matrix4().fromArray(it.T), r = new T.Raycaster(new T.Vector3(x, y + 0.46, z), new T.Vector3(0, -1, 0), 0, 4); const G = A.EXT.instGroup && A.EXT.instGroup.children.find(o => o.isMesh && o.userData.inst === it.id); void M; if (!G) return; const hs = r.intersectObject(G, false)[0]; if (hs && hs.point.y > best) best = hs.point.y; });
    return best;
  }
  const rooms = () => { try { return K.sw && K.sw.rooms ? K.sw.rooms(A.model) : []; } catch (e) { return []; } };
  const area = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
  // melhor sítio para uma fotografia: um canto livre da divisão, a olhar para o lado mais fundo
  function eye(r) {
    const y = r.y || 0, S = wallSegs(y), c = r.poly.reduce((s, p) => [s[0] + p[0] / r.poly.length, s[1] + p[1] / r.poly.length], [0, 0]); let best = null; const cone = innerWidth < innerHeight ? .9 : .78;
    const boxes = (A.model.inst || []).map(it => { try { return K.instBox(A.model, it.id); } catch (e) { return null; } }).filter(b => b && b[0][1] < y + 1.7 && b[1][1] > y + .5);
    const x0 = Math.min(...r.poly.map(p => p[0])), x1 = Math.max(...r.poly.map(p => p[0])), z0 = Math.min(...r.poly.map(p => p[1])), z1 = Math.max(...r.poly.map(p => p[1])), st = Math.max(.35, (x1 - x0 + z1 - z0) / 26);
    for (let x = x0 + .3; x < x1; x += st) for (let z = z0 + .3; z < z1; z += st) {
      if (!K.inRegion([x, z], r.poly, r.holes)) continue; const q = [x, z]; if (!push(q, S) || Math.hypot(q[0] - x, q[1] - z) > .12) continue; if (boxes.some(b => q[0] > b[0][0] - .25 && q[0] < b[1][0] + .25 && q[1] > b[0][2] - .25 && q[1] < b[1][2] + .25)) continue;
      for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, d = [Math.sin(a), -Math.cos(a)]; let s = 0, near = 9; for (const o of [-.5, -.25, 0, .25, .5]) { const e = [Math.sin(a + o), -Math.cos(a + o)]; let l = 0; for (; l < 9; l += .3) if (cross(q, [q[0] + e[0] * l, q[1] + e[1] * l], S)) break; s += Math.min(l, 7); near = Math.min(near, l); }
        const th = boxes.reduce((n, b) => { const bx = (b[0][0] + b[1][0]) / 2 - q[0], bz = (b[0][2] + b[1][2]) / 2 - q[1], l = Math.hypot(bx, bz); return n + (l > .8 && l < 6 && (bx * d[0] + bz * d[1]) / l > cone && !cross(q, [q[0] + bx * .93, q[1] + bz * .93], S) ? Math.min(1.5, (b[1][0] - b[0][0]) * (b[1][2] - b[0][2])) + .5 : 0); }, 0);
        const toC = ((c[0] - q[0]) * d[0] + (c[1] - q[1]) * d[1]); const v = s * .22 + th * 1.5 + Math.min(1.5, near) + clamp(toC, -1, 1.5) * .8; if (!best || v > best.v) best = {v, p: q.slice(), yaw: a}; }
    }
    if (!best) best = {p: c, yaw: 0}; return {pos: [best.p[0], y + EYE, best.p[1]], yaw: best.yaw, pitch: -.1};
  }

  function start(o) {
    const L = rooms().filter(r => r.poly && r.poly.length > 2 && area(r.poly) > 2.5); let r = null;
    if (o && o.at) return {p: [o.at[0], o.at[2] == null ? o.at[1] : o.at[2]], y: o.y || 0, yaw: o.yaw || 0, pitch: 0};
    r = L.find(x => K.inRegion([A.target.x, A.target.z], x.poly, x.holes)) || L.sort((a, b) => area(b.poly) - area(a.poly))[0];
    if (r) { const e = eye(r); return {p: [e.pos[0], e.pos[2]], y: r.y || 0, yaw: e.yaw, pitch: -.06}; }
    const b = A.modelBox(), c = b.getCenter(new T.Vector3()); return {p: [c.x, b.max.z + 4], y: 0, yaw: 0, pitch: 0};
  }
  function look() {
    const c = A.camera, d = [Math.sin(W.yaw) * Math.cos(W.pitch), Math.sin(W.pitch), -Math.cos(W.yaw) * Math.cos(W.pitch)];
    c.position.set(W.p[0], W.yy + EYE, W.p[1]); A.target.set(W.p[0] + d[0], W.yy + EYE + d[1], W.p[1] + d[2]); A.req();
  }
  // anda dx (direita) e dz (frente), em metros, com colisão em passos curtos
  function step(dx, dz) {
    const c = Math.cos(W.yaw), s = Math.sin(W.yaw), mx = dx * c + dz * s, mz = dx * s - dz * c, l = Math.hypot(mx, mz), n = Math.max(1, Math.ceil(l / 0.08)); let moved = false;
    for (let i = 0; i < n; i++) { const q = [W.p[0] + mx / n, W.p[1] + mz / n], ok = push(q, W.S) && !cross(W.p, q, W.S); if (!ok) break; W.p = q; moved = true; const y = floorAt(q[0], q[1], W.y); if (Math.abs(y - W.y) > .2) { W.y = y; W.S = wallSegs(y); } else W.y = y; }
    return moved;
  }
  function doors() { // a folha da porta por onde se passa não tapa a vista
    const m = A.model, near = new Set(); (m.inst || []).forEach(it => { const d = m.defs[it.def]; if (d && d.cat === 'portas' && Math.hypot(it.T[12] - W.p[0], it.T[14] - W.p[1]) < 1.25) near.add(it.id); }); const k = [...near].join(); if (k !== W.dk) { W.dk = k; root.SkretchRender.hidden = near; root.SkretchRender.touch(); if (A.EXT.instGroup) A.EXT.instGroup.children.forEach(o => { if (o.isMesh && o.userData.inst && A.model.defs) { const it = m.inst.find(i => i.id === o.userData.inst); if (it && (m.defs[it.def] || {}).cat === 'portas') o.visible = !near.has(it.id); } }); }
  }
  function tick(t) {
    if (!W) return; W.raf = requestAnimationFrame(tick); const dt = Math.min(.05, (t - (W.t || t)) / 1000); W.t = t; const k = W.keys, jx = W.jx + (k.d ? 1 : 0) - (k.a ? 1 : 0), jz = W.jz + (k.w ? 1 : 0) - (k.s ? 1 : 0), l = Math.hypot(jx, jz);
    W.v += ((l > .06 ? 1 : 0) - W.v) * Math.min(1, dt * 9); if (l > .06) { const g = Math.min(1, l) / l * SPEED * dt * W.v * 1.15; step(jx * g, jz * g); doors(); }
    if (k.q || k.e) W.yaw += ((k.e ? 1 : 0) - (k.q ? 1 : 0)) * dt * 1.6; const dy = W.y - W.yy; if (Math.abs(dy) > .001) W.yy += dy * Math.min(1, dt * 10); const key = [W.p[0], W.p[1], W.yy, W.yaw, W.pitch].map(x => x.toFixed(4)).join(); if (key !== W.key) { W.key = key; look(); }
  }
  function ui() {
    if (el) return el; el = document.createElement('div'); el.id = 'walk'; el.innerHTML = '<div class="wk-joy" aria-hidden="true"><i></i></div><button class="wk-x fb" type="button" aria-label="Sair do passeio"><svg class="i" aria-hidden="true"><use href="#i-close"/></svg><span>Sair</span></button><button class="wk-photo" type="button" aria-label="Tirar foto"><svg class="i" aria-hidden="true"><use href="#i-camera"/></svg></button><p class="wk-tip" role="status">Polegar esquerdo anda. Arrasta à direita para olhar.</p>';
    document.body.append(el); const joy = el.querySelector('.wk-joy'), nub = joy.firstChild; let jp = null, lp = null;
    el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} el.classList.add('used'); const left = e.clientX < innerWidth * .45 && e.clientY > innerHeight * .45; if (left && !jp && e.pointerType !== 'mouse') { jp = {id: e.pointerId, x: e.clientX, y: e.clientY}; joy.style.left = e.clientX + 'px'; joy.style.top = e.clientY + 'px'; joy.classList.add('on'); } else if (!lp) lp = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
    el.addEventListener('pointermove', e => { if (!W) return; if (jp && e.pointerId === jp.id) { let x = e.clientX - jp.x, y = e.clientY - jp.y; const l = Math.hypot(x, y), m = 52; if (l > m) { x *= m / l; y *= m / l; } nub.style.transform = `translate(${x}px,${y}px)`; W.jx = x / m; W.jz = -y / m; } else if (lp && e.pointerId === lp.id) { const k = A.camera.fov * Math.PI / 180 / innerHeight * 1.5; W.yaw -= (e.clientX - lp.x) * k; W.pitch = clamp(W.pitch + (e.clientY - lp.y) * k, -1.3, 1.3); lp.x = e.clientX; lp.y = e.clientY; } });
    const up = e => { if (jp && e.pointerId === jp.id) { jp = null; if (W) W.jx = W.jz = 0; nub.style.transform = ''; joy.classList.remove('on'); joy.style.left = joy.style.top = ''; } if (lp && e.pointerId === lp.id) lp = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.querySelector('.wk-x').onclick = () => close(); el.querySelector('.wk-photo').onclick = () => { if (root.SkretchFoto) { const w = W; close(true); root.SkretchFoto.open({walk: {at: w.p, y: w.y, yaw: w.yaw}}); } }; return el;
  }
  const KM = {arrowup: 'w', arrowdown: 's', arrowleft: 'q', arrowright: 'e', w: 'w', a: 'a', s: 's', d: 'd', q: 'q', e: 'e'};
  addEventListener('keydown', e => { if (!W) return; const k = KM[e.key.toLowerCase()]; if (k) { W.keys[k] = 1; e.preventDefault(); } if (e.key === 'Escape') close(); e.stopImmediatePropagation(); }, true);
  addEventListener('keyup', e => { if (!W) return; const k = KM[e.key.toLowerCase()]; if (k) delete W.keys[k]; }, true);
  function open(o) {
    if (W) return true; if (!A.model.f.length && !(A.model.inst || []).length) { A.toast('Desenha primeiro uma divisão para poderes passear.'); return false; }
    A.cancelTool(); A.setTool('select'); A.clearSel(); if (root.SkretchFeatures) root.SkretchFeatures.clearSel(); if (A.planMode) A.setPlan(false); A.session.still();
    const c = A.camera, s = start(o); W = {save: {p: c.position.clone(), t: A.target.clone(), fov: c.fov}, p: s.p, y: s.y, yy: s.y, yaw: s.yaw, pitch: s.pitch, jx: 0, jz: 0, v: 0, keys: {}, S: [], key: ''}; W.y = W.yy = floorAt(s.p[0], s.p[1], s.y); W.S = wallSegs(W.y); push(W.p, W.S);
    c.fov = A.stage.clientWidth < A.stage.clientHeight ? 74 : 60; c.updateProjectionMatrix(); ui().classList.remove('used'); el.classList.add('show'); doc.classList.add('luz-full'); root.SkretchRender.clean(true); dispatchEvent(new Event('resize')); look(); doors(); W.raf = requestAnimationFrame(tick); return true;
  }
  function close(keep) {
    if (!W) return false; cancelAnimationFrame(W.raf); const c = A.camera, s = W.save; W = null; c.fov = s.fov; c.position.copy(s.p); A.target.copy(s.t); c.updateProjectionMatrix(); el.classList.remove('show'); doc.classList.remove('luz-full'); root.SkretchRender.clean(false); root.SkretchRender.hidden = null; if (A.EXT.instGroup) A.EXT.instGroup.children.forEach(o => { if (o.isMesh) o.visible = true; }); root.SkretchRender.touch(); void keep; dispatchEvent(new Event('resize')); A.req(); return true;
  }
  A.EXT.onBack.unshift(() => close());
  root.SkretchWalk = {open, close, eye, rooms: () => rooms().filter(r => r.poly && r.poly.length > 2 && area(r.poly) > 1.5), step: (x, z) => { const r = step(x, z); look(); return r; }, get active() { return !!W; }, get pos() { return W && {x: W.p[0], z: W.p[1], y: W.y, yaw: W.yaw, pitch: W.pitch}; }, set yaw(v) { if (W) { W.yaw = v; look(); } }};
})(window);
