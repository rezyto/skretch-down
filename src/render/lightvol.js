/* Skretch Down — v0.6 «Luz»: volume de luz difusa. É isto que dá a luz do dia a entrar pelas janelas, o ressalto das
   paredes e do chão, e a luz dos candeeiros que não têm sombra própria.
   A casa é passada para uma grelha de cubos (~20 cm). Em cada cubo vazio guarda-se a luz média (rgb) e a direção de onde vem
   mais (L1); os cubos de parede ficam com peso 0, por isso a luz não atravessa paredes ao interpolar no shader.
   A conta é um varrimento por direções (ordenadas discretas), num Worker: O(cubos × direções), sem lançar raios.
   voxelize(tris, opts) → grelha; solve(grelha, luz) → Promise {A, B} (Uint16Array em meia precisão); solveSync para testes.
   window.SkretchLightVol, module.exports no node. */
(function (root) {
  'use strict';
  /* tris: [{p:[ax,ay,az,bx,by,bz,cx,cy,cz], a:[r,g,b]}] · box: {min,max} · max: n.º máximo de cubos */
  function voxelize(tris, o) {
    const mn = o.min.slice(), mx = o.max.slice(), max = o.max3 || 90000, y0 = Math.min(0, mn[1]);
    let c = o.cell || 0.2, n;
    for (let k = 0; k < 40; k++) {
      n = [Math.ceil((mx[0] - mn[0]) / c) + 6, Math.ceil((mx[1] - y0) / c) + 4, Math.ceil((mx[2] - mn[2]) / c) + 6];
      if (n[0] * n[1] * n[2] <= max) break; c *= 1.07;
    }
    const min = [(mn[0] + mx[0]) / 2 - n[0] * c / 2, y0 - c, (mn[2] + mx[2]) / 2 - n[2] * c / 2], N = n[0] * n[1] * n[2];
    const solid = new Uint8Array(N), alb = new Float32Array(N * 3), cnt = new Uint16Array(N), G = o.ground || [.17, .18, .125];
    for (let z = 0; z < n[2]; z++) for (let x = 0; x < n[0]; x++) { const i = x + n[0] * n[1] * z; solid[i] = 1; alb[i * 3] = G[0]; alb[i * 3 + 1] = G[1]; alb[i * 3 + 2] = G[2]; }
    const st = c * 0.45, put = (x, y, z, a) => {
      const i = Math.floor((x - min[0]) / c), j = Math.floor((y - min[1]) / c), k = Math.floor((z - min[2]) / c); if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return;
      const q = i + n[0] * (j + n[1] * k); solid[q] = 1; if (cnt[q] === 0) { alb[q * 3] = alb[q * 3 + 1] = alb[q * 3 + 2] = 0; } if (cnt[q] < 60000) { const w = cnt[q]++; for (let e = 0; e < 3; e++) alb[q * 3 + e] += (a[e] - alb[q * 3 + e]) / (w + 1); }
    };
    for (const t of tris) {
      const p = t.p, ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[0], vy = p[7] - p[1], vz = p[8] - p[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue; nx /= l; ny /= l; nz /= l;
      const h = 0.012, nu = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / st));
      if (nu > 400) continue;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nu - i; j++) { const a = i / nu, b = j / nu; put(p[0] + ux * a + vx * b - nx * h, p[1] + uy * a + vy * b - ny * h, p[2] + uz * a + vz * b - nz * h, t.a); }
    }
    return {n, cell: c, min, solid, alb};
  }

  /* corre no Worker (tem de ser autónoma) */
  function core(g, L) {
    const nx = g.n[0], ny = g.n[1], nz = g.n[2], N = nx * ny * nz, S = g.solid, alb = g.alb, cell = g.cell, dims = [nx, ny, nz], str = [1, nx, nx * ny], PI = Math.PI;
    const M = L.dirs || 40, c0 = new Float32Array(N * 3), c1 = new Float32Array(N * 9), d0 = new Float32Array(N * 3), d1 = new Float32Array(N * 9), v0 = new Float32Array(N * 3), v1 = new Float32Array(N * 9);
    // cubos vazios encostados a parede: só aí é preciso a luz que chega à superfície
    const edge = new Int32Array(N).fill(-1); let ne = 0; const elist = [];
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = x + nx * (y + ny * z); if (S[i]) continue; let b = false; for (let dz = -1; dz <= 1 && !b; dz++) for (let dy = -1; dy <= 1 && !b; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, Z = z + dz; if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz && S[X + nx * (Y + ny * Z)]) { b = true; break; } } if (b) { edge[i] = ne++; elist.push(i); } }
    const E6 = new Float32Array(ne * 18), vis = new Float32Array(N);
    function sweep(d, sky, below, cb) { // luz a viajar segundo d; cb(i, r, g, b)
      const ad = d.map(Math.abs), a = ad[0] >= ad[1] && ad[0] >= ad[2] ? 0 : ad[1] >= ad[2] ? 1 : 2, b = (a + 1) % 3, c = (a + 2) % 3, sg = d[a] > 0 ? 1 : -1, ob = -d[b] / ad[a], oc = -d[c] / ad[a];
      const na = dims[a], nb = dims[b], nc = dims[c], sa = str[a], sb = str[b], sc = str[c], bi = Math.floor(ob), ci = Math.floor(oc), fb = ob - bi, fc = oc - ci, face = a * 2 + (sg > 0 ? 0 : 1);
      const W = [(1 - fb) * (1 - fc), fb * (1 - fc), (1 - fb) * fc, fb * fc]; let P = new Float32Array(nb * nc * 3), Q = new Float32Array(nb * nc * 3);
      for (let s = 0; s < na; s++) {
        const k = sg > 0 ? s : na - 1 - s, first = s === 0;
        for (let v = 0; v < nc; v++) for (let u = 0; u < nb; u++) {
          const i = k * sa + u * sb + v * sc, o = (u + v * nb) * 3; if (S[i]) { Q[o] = Q[o + 1] = Q[o + 2] = 0; continue; }
          let r = 0, gg = 0, bl = 0;
          for (let q = 0; q < 4; q++) {
            const w = W[q]; if (w < 1e-4) continue; const uu = u + bi + (q & 1), vv = v + ci + (q >> 1);
            if (first || uu < 0 || vv < 0 || uu >= nb || vv >= nc) { const K = d[1] > 0 && (first ? a === 1 : true) ? below : sky; r += w * K[0]; gg += w * K[1]; bl += w * K[2]; continue; }
            const j = i - sg * sa + (uu - u) * sb + (vv - v) * sc;
            if (S[j]) { const e = edge[i]; if (e >= 0 && cb !== 0) { const z = e * 18 + face * 3; r += w * alb[j * 3] * E6[z] / PI; gg += w * alb[j * 3 + 1] * E6[z + 1] / PI; bl += w * alb[j * 3 + 2] * E6[z + 2] / PI; } }
            else { const p = (uu + vv * nb) * 3; r += w * P[p]; gg += w * P[p + 1]; bl += w * P[p + 2]; }
          }
          Q[o] = r; Q[o + 1] = gg; Q[o + 2] = bl; if (cb) cb(i, r, gg, bl); else vis[i] = r;
        }
        const t = P; P = Q; Q = t;
      }
    }
    if (L.sun && L.sunE[0] + L.sunE[1] + L.sunE[2] > 1e-4) sweep([-L.sun[0], -L.sun[1], -L.sun[2]], [1, 1, 1], [0, 0, 0], 0);
    // candeeiros: luz direta por cubo, com sombra das paredes (percurso na grelha)
    for (const l of L.lamps || []) {
      const lc = l.p.map((q, e) => (q - g.min[e]) / cell), rr = (l.range || 7) / cell, X0 = Math.max(0, Math.floor(lc[0] - rr)), X1 = Math.min(nx - 1, Math.ceil(lc[0] + rr)), Y0 = Math.max(0, Math.floor(lc[1] - rr)), Y1 = Math.min(ny - 1, Math.ceil(lc[1] + rr)), Z0 = Math.max(0, Math.floor(lc[2] - rr)), Z1 = Math.min(nz - 1, Math.ceil(lc[2] + rr));
      const D0 = l.vol ? v0 : d0, D1 = l.vol ? v1 : d1;
      for (let z = Z0; z <= Z1; z++) for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const i = x + nx * (y + ny * z); if (S[i]) continue; const dx = lc[0] - x - .5, dy = lc[1] - y - .5, dz = lc[2] - z - .5, ds = Math.hypot(dx, dy, dz); if (ds > rr) continue;
        const st = Math.ceil(ds * 1.6); let hit = 0; for (let k = 1; k < st - 1; k++) { const t = k / st, X = Math.floor(x + .5 + dx * t), Y = Math.floor(y + .5 + dy * t), Z = Math.floor(z + .5 + dz * t); if (X >= 0 && Y >= 0 && Z >= 0 && X < nx && Y < ny && Z < nz && S[X + nx * (Y + ny * Z)]) { hit = 1; break; } }
        if (hit) continue; const m = Math.max(ds * cell, .3), f = 1 - Math.min(1, ds / rr), e0 = f * .74 / Math.pow(m, 1.25) / (4 * PI), q = 1 / Math.max(ds, 1e-6), s = [dx * q, dy * q, dz * q];
        let k = 1; if (l.dir) k = Math.max(0, -(s[0] * l.dir[0] + s[1] * l.dir[1] + s[2] * l.dir[2])) * 2;
        for (let e = 0; e < 3; e++) { const E = e0 * l.c[e] * k; D0[i * 3 + e] += E; for (let q2 = 0; q2 < 3; q2++) D1[i * 9 + e * 3 + q2] += 3 * E * s[q2]; }
      }
    }
    const dirs = []; for (let i = 0; i < M; i++) { const y = 1 - 2 * (i + .5) / M, r = Math.sqrt(1 - y * y), f = i * 2.399963 + .37; dirs.push([Math.cos(f) * r, y, Math.sin(f) * r]); }
    const it = L.bounces == null ? 3 : L.bounces;
    for (let b = 0; b <= it; b++) {
      for (let e = 0; e < ne; e++) { const i = elist[e]; for (let f = 0; f < 6; f++) { const a = f >> 1, sg = f & 1 ? -1 : 1, su = vis[i] * Math.max(0, L.sun ? L.sun[a] * sg : 0); for (let k = 0; k < 3; k++) { const q = i * 9 + k * 3 + a, m = c0[i * 3 + k] + d0[i * 3 + k] + v0[i * 3 + k]; E6[e * 18 + f * 3 + k] = Math.max(.25 * PI * m, PI * m + 2 * PI / 3 * (c1[q] + d1[q] + v1[q]) * sg) + su * (L.sunE ? L.sunE[k] : 0); } } }
      c0.fill(0); c1.fill(0);
      for (let m = 0; m < M; m++) { const d = dirs[m], sx = -d[0], sy = -d[1], sz = -d[2]; sweep(d, [L.sky[m * 3], L.sky[m * 3 + 1], L.sky[m * 3 + 2]], L.below, (i, r, gg, bl) => { const o = i * 3, p = i * 9; c0[o] += r; c0[o + 1] += gg; c0[o + 2] += bl; c1[p] += r * sx; c1[p + 1] += r * sy; c1[p + 2] += r * sz; c1[p + 3] += gg * sx; c1[p + 4] += gg * sy; c1[p + 5] += gg * sz; c1[p + 6] += bl * sx; c1[p + 7] += bl * sy; c1[p + 8] += bl * sz; }); }
      for (let i = 0; i < N * 3; i++) c0[i] /= M; for (let i = 0; i < N * 9; i++) c1[i] *= 3 / M;
    }
    // saída: A = rgb·peso + peso; B = direção (luminância)·peso. As paredes herdam um peso mínimo dos vizinhos (só conta se não houver mais nada)
    const fA = new Float32Array(N * 4), fB = new Float32Array(N * 4), Y = [.2126, .7152, .0722];
    for (let i = 0; i < N; i++) { if (S[i]) continue; for (let k = 0; k < 3; k++) { fA[i * 4 + k] = c0[i * 3 + k] + v0[i * 3 + k] + (L.fill ? L.fill[k] : 0); /* fill: ressaltos que a conta não segue */ let t = 0; for (let e = 0; e < 3; e++) t += Y[e] * (c1[i * 9 + e * 3 + k] + v1[i * 9 + e * 3 + k]); fB[i * 4 + k] = t; } fA[i * 4 + 3] = 1; }
    // alisa com os vizinhos vazios (tira as riscas das direções discretas)
    for (let pass = 0; pass < 2; pass++) for (const F of [fA, fB]) { const O = F.slice(); for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = x + nx * (y + ny * z); if (S[i]) continue; let w = 2, a = O[i * 4] * 2, b = O[i * 4 + 1] * 2, c = O[i * 4 + 2] * 2; for (let q = 0; q < 6; q++) { const X = x + (q === 0) - (q === 1), Y2 = y + (q === 2) - (q === 3), Z = z + (q === 4) - (q === 5); if (X < 0 || Y2 < 0 || Z < 0 || X >= nx || Y2 >= ny || Z >= nz) continue; const j = X + nx * (Y2 + ny * Z); if (S[j]) continue; w++; a += O[j * 4]; b += O[j * 4 + 1]; c += O[j * 4 + 2]; } F[i * 4] = a / w; F[i * 4 + 1] = b / w; F[i * 4 + 2] = c / w; } }
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = x + nx * (y + ny * z); if (!S[i]) continue; let c = 0; const a = [0, 0, 0], bb = [0, 0, 0]; for (let q = 0; q < 6; q++) { const X = x + (q === 0) - (q === 1), Y2 = y + (q === 2) - (q === 3), Z = z + (q === 4) - (q === 5); if (X < 0 || Y2 < 0 || Z < 0 || X >= nx || Y2 >= ny || Z >= nz) continue; const j = X + nx * (Y2 + ny * Z); if (S[j]) continue; c++; for (let k = 0; k < 3; k++) { a[k] += fA[j * 4 + k]; bb[k] += fB[j * 4 + k]; } } if (c) { const w = .002; for (let k = 0; k < 3; k++) { fA[i * 4 + k] = a[k] / c * w; fB[i * 4 + k] = bb[k] / c * w; } fA[i * 4 + 3] = w; } }
    const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), half = F => { const H = new Uint16Array(F.length); for (let i = 0; i < F.length; i++) { f32[0] = F[i]; const x = u32[0], s = x >>> 16 & 0x8000, e = (x >>> 23 & 255) - 112; H[i] = e <= 0 ? (e < -10 ? s : s | ((x & 0x7fffff | 0x800000) >> (14 - e))) : e > 30 ? s | 0x7bff : s | e << 10 | (x >>> 13 & 0x3ff); } return H; };
    return {A: half(fA), B: half(fB), lum: fA};
  }
  const dirsOf = M => { const D = []; for (let i = 0; i < M; i++) { const y = 1 - 2 * (i + .5) / M, r = Math.sqrt(1 - y * y), f = i * 2.399963 + .37; D.push([-Math.cos(f) * r, -y, -Math.sin(f) * r]); } return D; }; // sentido de onde a luz vem

  let worker = null, seq = 0; const wait = new Map();
  function getWorker() {
    if (worker !== null) return worker;
    try {
      const u = URL.createObjectURL(new Blob(['const core=' + core.toString() + ';onmessage=e=>{const{id,g,L}=e.data;let r;try{r=core(g,L);}catch(x){postMessage({id,err:String(x)});return;}postMessage({id,r},[r.A.buffer,r.B.buffer,r.lum.buffer]);}'], {type: 'text/javascript'}));
      worker = new Worker(u); worker.onmessage = e => { const w = wait.get(e.data.id); wait.delete(e.data.id); if (w) { if (e.data.err) w[1](new Error(e.data.err)); else w[0](e.data.r); } };
      worker.onerror = () => { const l = [...wait.values()]; wait.clear(); worker = false; l.forEach(w => w[1](new Error('worker'))); };
    } catch (e) { worker = false; }
    return worker;
  }
  function solve(g, L) {
    const w = typeof Worker !== 'undefined' && getWorker(), main = () => new Promise(r => setTimeout(() => r(core(g, L)), 30));
    if (!w) return main();
    return new Promise((res, rej) => { const id = ++seq; wait.set(id, [res, rej]); w.postMessage({id, g: {n: g.n, cell: g.cell, min: g.min, solid: g.solid, alb: g.alb}, L}); }).catch(main);
  }
  const api = {voxelize, solve, solveSync: core, dirsOf};
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') root.SkretchLightVol = api;
})(typeof window !== 'undefined' ? window : globalThis);
