/* Skretch Down — v0.6 «Luz»: posição do sol (equações da NOAA, sem rede) e céu.
   SkretchSky.sun({day, hour, lat, lon, north}) → {el, az, dir:[x,y,z]}   (−Z do modelo = norte quando north = 0)
   SkretchSky.times(day, lat, lon) → {rise, set} em horas · SkretchSky.look(el, night) → cores e intensidades (linear)
   SkretchSky.radiance(L, sunDir, x, y, z) → cor média do céu nessa direção (para o volume de luz; sem o disco solar) */
(function (root) {
  'use strict';
  const R = Math.PI / 180;
  function eq(day) { // declinação (rad) e equação do tempo (min)
    const g = 2 * Math.PI / 365 * (day - 1 + 0.5);
    return {d: 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g),
      t: 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g))};
  }
  // hora legal de Portugal continental: UTC no inverno, UTC+1 do fim de março ao fim de outubro (dia 86 a 299, aproximado)
  const tz = day => (day >= 86 && day <= 299 ? 1 : 0);
  function sun(o) {
    const {d, t} = eq(o.day), lat = o.lat * R, ha = ((o.hour - tz(o.day)) * 60 + t + 4 * o.lon) / 4 - 180, h = ha * R;
    const se = Math.sin(lat) * Math.sin(d) + Math.cos(lat) * Math.cos(d) * Math.cos(h), el = Math.asin(Math.max(-1, Math.min(1, se)));
    const az = Math.atan2(-Math.sin(h) * Math.cos(d), Math.sin(d) * Math.cos(lat) - Math.cos(d) * Math.cos(h) * Math.sin(lat)); // 0 = norte, para leste
    const a = az + (o.north || 0) * R, c = Math.cos(el);
    return {el: el / R, az: (az / R + 360) % 360, dir: [Math.sin(a) * c, Math.sin(el), -Math.cos(a) * c]};
  }
  function times(day, lat, lon) {
    const {d, t} = eq(day), c = (Math.sin(-0.833 * R) - Math.sin(lat * R) * Math.sin(d)) / (Math.cos(lat * R) * Math.cos(d));
    if (c > 1 || c < -1) return {rise: null, set: null};
    const h = Math.acos(c) / R, noon = 720 - 4 * lon - t + tz(day) * 60; return {rise: (noon - 4 * h) / 60, set: (noon + 4 * h) / 60};
  }
  // elevação do sol → [zénite, horizonte, cor do sol, força do sol, luz ambiente, chão]
  const K = [
    [-18, [.017, .030, .072], [.066, .086, .138], [0, 0, 0], 0, 1],
    [-9, [.012, .022, .055], [.06, .06, .10], [0, 0, 0], 0, 1],
    [-4, [.05, .085, .19], [.42, .25, .20], [0, 0, 0], 0, 1],
    [0, [.12, .19, .37], [.92, .52, .30], [1, .44, .18], .5, 1],
    [5, [.17, .30, .56], [.93, .74, .55], [1, .59, .31], 3.2, 1],
    [14, [.19, .37, .74], [.80, .82, .84], [1, .77, .52], 5.0, 1],
    [30, [.18, .39, .84], [.72, .84, .97], [1, .92, .79], 5.5, 1],
    [70, [.16, .37, .86], [.68, .83, 1.0], [1, .96, .89], 5.9, 1]
  ];
  const mix = (a, b, t) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t);
  function look(el) {
    let i = 0; while (i < K.length - 2 && el > K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1], t = Math.max(0, Math.min(1, (el - a[0]) / (b[0] - a[0])));
    return {el, zen: mix(a[1], b[1], t), hor: mix(a[2], b[2], t), sunCol: mix(a[3], b[3], t), sunI: mix(a[4], b[4], t), night: Math.max(0, Math.min(1, (1.5 - el) / 5.5))};
  }
  const lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
  // o céu que ilumina é menos saturado do que o que se vê: evita paredes azuis ou roxas
  function radiance(L, s, x, y, z) {
    const e = Math.max(0, y), t = Math.pow(e, .45), g = Math.max(0, x * s[0] + y * s[1] + z * s[2]), glow = L.sunI * .035 * Math.pow(g, 5), c = [0, 1, 2].map(i => L.hor[i] + (L.zen[i] - L.hor[i]) * t + L.sunCol[i] * glow), l = lum(c);
    return c.map((v, i) => (l + (v - l) * .32) * (i === 0 ? 1.03 : i === 2 ? .97 : 1) * 1.12);
  }
  const FRAG = /* glsl */`precision highp float; varying vec3 vD; uniform vec3 ZEN, HOR, SUN, SUNC; uniform float SI, NIGHT, CLOUD, PURE;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p){ vec2 i = floor(p), f = p-i; f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ float t = 0., a = .5; for (int i = 0; i < 6; i++) { t += a*n(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; } return t; }
void main(){ vec3 d = normalize(vD); float e = max(d.y, 0.), g = max(dot(d, SUN), 0.); vec3 c = mix(HOR, ZEN, pow(e, .45));
  c += SUNC*SI*(.035*pow(g, 5.)+.09*pow(g, 60.)); 
  if (d.y > .015) { vec2 p = d.xz/(d.y+.12)*.9; float w = fb(p*vec2(.55,1.1)+3.), cl = smoothstep(.5, .85, fb(p*.9+w*1.3))*CLOUD*smoothstep(.015, .16, d.y); vec3 lit = mix(HOR*1.12+SUNC*SI*.05, vec3(dot(HOR, vec3(.33)))*1.1, .4)*(.82+.4*w); c = mix(c, lit, cl*.78); }
  if (NIGHT > .3 && d.y > .02) { vec3 q = d*190.; vec2 u = abs(d.y) > .6 ? q.xz : vec2(atan(d.x, d.z)*150., d.y*190.); vec2 i = floor(u), f = fract(u)-.5; float r = h(i); float st = r > .988 ? smoothstep(.13, .0, length(f-(vec2(h(i+7.), h(i+3.))-.5)*.5)) : 0.; c += st*vec3(.35,.38,.45)*(r-.988)*110.*smoothstep(.02,.3,d.y)*smoothstep(.3,1.,NIGHT); }
  c += SUNC*SI*3.2*smoothstep(.99985, .99996, g)*(1.-PURE);
  // serra e arvoredo esbatidos no horizonte: dão profundidade à vista das janelas
  float az = atan(d.x, d.z); vec2 a = vec2(sin(az), cos(az)); float hill = .012+.045*fb(a*2.3+9.), tr = .004+.030*fb(a*7.)+.007*fb(a*60.)+.003*fb(a*170.), L0 = dot(HOR, vec3(.3,.5,.2));
  vec3 hz = mix(vec3(.30,.38,.44), vec3(.55,.42,.40), clamp(1.-SI/4., 0., 1.))*L0; c = mix(c, mix(hz, HOR, .45), smoothstep(hill+.003, hill-.003, d.y)); 
  vec3 tc = vec3(.17,.215,.115)*L0*(.75+.5*n(a*90.+d.y*300.)); c = mix(c, mix(tc, HOR, .22), smoothstep(tr+.0025, tr-.0025, d.y));
  vec3 gd = vec3(.225,.26,.135)*(L0*.8+SI*.09); c = mix(c, mix(gd, HOR, .25), smoothstep(.003, -.004, d.y)); if (PURE > .5) c = mix(vec3(dot(c, vec3(.2126,.7152,.0722))), c, .28);
  gl_FragColor = vec4(c, 1.); }`;
  function material() {
    const T = root.THREE; return new T.ShaderMaterial({side: T.BackSide, depthWrite: false, depthTest: false, fragmentShader: FRAG, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      uniforms: {ZEN: {value: new T.Vector3()}, HOR: {value: new T.Vector3()}, SUN: {value: new T.Vector3()}, SUNC: {value: new T.Vector3()}, SI: {value: 0}, NIGHT: {value: 0}, CLOUD: {value: 1}, PURE: {value: 0}}});
  }
  // cor do chão ao longe, igual à do céu desenhado abaixo do horizonte (o nevoeiro funde-se nela)
  const haze = L => { const l = L.hor[0] * .3 + L.hor[1] * .5 + L.hor[2] * .2, k = l * .8 + L.sunI * .09, g = [.225, .26, .135].map(x => x * k); return g.map((x, i) => x + (L.hor[i] - x) * .25); };
  const S = {sun, times, look, radiance, material, lum, haze};
  if (typeof module === 'object' && module.exports) module.exports = S;
  if (typeof window !== 'undefined') root.SkretchSky = S;
})(typeof window !== 'undefined' ? window : globalThis);
