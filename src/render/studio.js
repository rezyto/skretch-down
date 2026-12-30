/* Skretch Down — v0.6 «Luz»: estúdio pequeno para miniaturas, pré-visualização do catálogo e amostras de material.
   Usa o renderizador da app num alvo fora do ecrã (não abre outro contexto da GPU) e os mesmos materiais da cena.
   SkretchStudio.can · paint(canvas, def, yaw, w, h) → caixa · thumb(def, px) → dataURL · swatches(ids, cb) · matsFor(renderer, req) → materiais para outro renderizador (editor de móveis)
   Em aparelhos sem GPU (can = false) quem chama fica com o desenho antigo. */
(function (root) {
  'use strict';
  const T = root.THREE, A = root.SkretchApp, SR = root.SkretchRender; if (!A || !SR) return; const R = A.renderer;
  const plainU = () => ({sdA: {value: null}, sdB: {value: null}, sdMin: {value: new T.Vector3()}, sdInv: {value: new T.Vector3(1, 1, 1)}, sdAmb: {value: new T.Vector3(1, 1, 1)}, sdCell: {value: .2}, sdOn: {value: 0}, sdEnvL: {value: 1}});
  function matsFor(r, req, scale, budget) {
    const tx = root.SkretchTextures.create(r, {budget: budget || 48 * 1048576, used: () => P.used()}); tx.scale = scale || 1; const P = root.SkretchPBR.create({textures: tx, uniforms: plainU(), onReady: req, plain: true});
    P.step = () => { if (tx.pending) tx.step(1); return tx.pending; }; P.tx = tx; return P;
  }
  function envScene() { // sala clara com três painéis de luz: reflexos credíveis nos metais e lacados
    const s = new T.Scene(), room = new T.Mesh(new T.BoxGeometry(12, 6, 12), new T.MeshBasicMaterial({color: new T.Color(.42, .42, .43), side: T.BackSide})); room.position.y = 2.5; s.add(room);
    const p = (w, h, x, y, z, i, ry, rx) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(i, i * .99, i * .96), side: T.DoubleSide})); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); s.add(m); };
    p(6, 3, 0, 5.4, 0, 5, 0, Math.PI / 2); p(3, 3, -5.8, 2.6, 1, 3, Math.PI / 2); p(3, 2, 3, 2.6, 5.8, 1.8, Math.PI); const f = new T.Mesh(new T.PlaneGeometry(12, 12), new T.MeshBasicMaterial({color: new T.Color(.3, .28, .25)})); f.rotation.x = -Math.PI / 2; f.position.y = -.49; s.add(f); return s;
  }
  let S = null;
  function setup() {
    if (S) return S; const sc = new T.Scene(), P = matsFor(R, () => { if (S) S.dirty = true; }, .5, 40 * 1048576), e = envScene(), pm = new T.PMREMGenerator(R); sc.environment = pm.fromScene(e, .03).texture; pm.dispose(); e.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    sc.environmentIntensity = .62; const sun = new T.DirectionalLight(0xfff4e6, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 4; sun.shadow.normalBias = .012; sc.add(sun, sun.target);
    const ground = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({opacity: .13})); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; return (S = {sc, P, sun, ground, grp: null, key: null, dirty: false, cam: new T.PerspectiveCamera(30, 1, .01, 100)});
  }
  function load(def, sync) {
    if (def.v2 && def.v2.parts) def = def.v2; const s = setup(); if (s.def === def && s.grp) { if (sync) s.P.defGeometry; return s; } if (s.grp) { s.sc.remove(s.grp); s.grp.children.forEach(m => m.geometry.dispose()); } const veg = def.veg && root.ExtMats, g = veg ? {} : s.P.defGeometry(def, sync), grp = new T.Group(); if (veg) { const m = new T.Mesh(root.ExtMats.vegGeo(def.veg.id, def.veg.params).clone(), s.P.convert(root.ExtMats.veg())); m.castShadow = m.receiveShadow = true; grp.add(m); }
    if (g.geo) { const m = new T.Mesh(g.geo, g.mats); m.castShadow = m.receiveShadow = true; grp.add(m); } if (g.glass) grp.add(new T.Mesh(g.glass, g.gmats)); s.sc.add(grp); s.grp = grp; s.def = def;
    const b = new T.Box3().setFromObject(grp), sp = b.getBoundingSphere(new T.Sphere()), r = Math.max(.05, sp.radius); s.box = b; s.sp = sp; s.ground.position.y = b.min.y - .001; s.sun.position.copy(sp.center).add(new T.Vector3(-.5, 1.9, .8).multiplyScalar(r * 2.4)); s.sun.target.position.copy(sp.center);
    Object.assign(s.sun.shadow.camera, {left: -r * 1.5, right: r * 1.5, top: r * 1.5, bottom: -r * 1.5, near: .01, far: r * 9}); s.sun.shadow.camera.updateProjectionMatrix(); s.sun.shadow.needsUpdate = true; return s;
  }
  function pixels(sc, cam, w, h) {
    const rt = new T.WebGLRenderTarget(w, h, {samples: 4, type: T.UnsignedByteType}); rt.texture.colorSpace = T.SRGBColorSpace; rt.texture.internalFormat = 'RGBA8'; rt.isXRRenderTarget = true; // o Three só aplica o tom e o sRGB fora do ecrã assim
    const cc = R.getClearColor(new T.Color()), ca = R.getClearAlpha(), tm = R.toneMapping, te = R.toneMappingExposure, buf = new Uint8Array(w * h * 4);
    try { R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.28; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(sc, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, buf); }
    finally { R.setRenderTarget(null); R.setClearColor(cc, ca); R.toneMapping = tm; R.toneMappingExposure = te; rt.dispose(); A.req(); }
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), row = w * 4; for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    for (let i = 0; i < im.data.length; i += 4) { const a = im.data[i + 3]; if (a && a < 255) { im.data[i] = Math.min(255, im.data[i] * 255 / a); im.data[i + 1] = Math.min(255, im.data[i + 1] * 255 / a); im.data[i + 2] = Math.min(255, im.data[i + 2] * 255 / a); } } x.putImageData(im, 0, 0); return c;
  }
  function frame(s, yaw, w, h, pad) { const c = s.cam; c.aspect = w / h; c.updateProjectionMatrix(); const d = new T.Vector3(.78, .56, 1.15).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), yaw || 0), r = s.sp.radius / Math.sin(Math.PI / 12) * (w < h ? h / w : 1) * (pad || 1.05); c.position.copy(s.sp.center).addScaledVector(d, r); c.near = r / 40; c.far = r * 4; c.lookAt(s.sp.center); c.updateProjectionMatrix(); }
  const api = root.SkretchStudio = {
    force: false, get can() { return api.force || !SR.soft; }, matsFor,
    // devolve true se ainda faltam texturas (quem chama volta a pedir no fotograma seguinte)
    paint(cv, def, yaw, w, h) { const s = load(def), k = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * k), H = Math.round(h * k), more = s.P.step(); frame(s, yaw, W, H); if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H; const x = cv.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(pixels(s.sc, s.cam, W, H), 0, 0); return !!more; },
    get box() { return S && S.box; },
    thumb(def, px) { const s = load(def, true); while (s.P.step()); frame(s, 0, px, px, 1.0); const c = pixels(s.sc, s.cam, px, px); let u = c.toDataURL('image/webp', .88); if (!/^data:image\/webp/.test(u)) u = c.toDataURL('image/png'); return u; },
    swatches(ids, cb) { // uma por fotograma, em pouca resolução; ficam em memória como imagem
      const L = ids.filter(i => !sw.has(i)); ids.forEach(i => { if (sw.has(i)) cb(i, sw.get(i)); }); if (!L.length || !api.can) return; const SM = root.SkretchMaterials, tx = root.SkretchTextures.create(R, {budget: 12 * 1048576}); tx.scale = .25;
      const P = root.SkretchPBR.create({textures: tx, uniforms: plainU(), plain: true}), sc = new T.Scene(), l = new T.DirectionalLight(0xffffff, 2.6); l.position.set(-1, 1.2, 1.4); sc.add(l, new T.HemisphereLight(0xffffff, 0xddd6cc, 1.5)); const g = new T.PlaneGeometry(1, 1), m = new T.Mesh(g), c = new T.OrthographicCamera(-.5, .5, .5, -.5, -1, 1); sc.add(m);
      const run = () => { const id = L.shift(); if (!id) { P.reset(); tx.dispose(); g.dispose(); return; } try { const s = P.catalog(id), z = /^(plank|herring|deck|slat|roof|flag|rubble|brick|tile|marble)$/.test(s.g || '') ? .8 : .45, t = s.tile || [1, 1], uv = g.attributes.uv; [[0, 1], [1, 1], [0, 0], [1, 0]].forEach((p, i) => uv.setXY(i, p[0] * z / t[0], p[1] * z / t[1])); uv.needsUpdate = true; if (s.glass) s.glass = 0; m.material = P.material(s, true); sw.set(id, pixels(sc, c, 88, 88).toDataURL('image/png')); cb(id, sw.get(id)); } catch (e) { console.warn(e); } void SM; setTimeout(run, 16); }; setTimeout(run, 30);
    },
    reset() { if (S) { S.P.reset(); S.P.tx.reset(); S = null; } }
  };
  const sw = new Map(); A.cv.addEventListener('webglcontextrestored', () => api.reset());
})(window);
