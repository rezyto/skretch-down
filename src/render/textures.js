/* Skretch Down — v0.6 «Luz»: texturas procedimentais geradas na GPU (sem ficheiros nem rede).
   Cada gerador é uma função GLSL periódica gen(uv) → cor, altura (mm) e rugosidade. Uma passagem escreve cor + altura,
   outra tira o relevo (normal em RGB) e guarda a rugosidade no canal A, por isso cada material usa só 2 texturas.
   As alturas são em milímetros e o padrão em metros: o relevo tem a escala certa em qualquer resolução.
   const T = SkretchTextures.create(renderer, {budget: bytes});
   T.get(spec) → {map, nr} ou null (fica na fila) · T.step(n) gera até n · T.pending · T.trim(usados) · T.reset() (contexto perdido)
   window.SkretchTextures */
(function (root) {
  'use strict';
  const T3 = root.THREE;
  const LIB = /* glsl */`
precision highp float; precision highp int;
in vec2 vUv; layout(location=0) out vec4 oA; layout(location=1) out vec4 oH;
uniform vec3 A, B, J; uniform vec2 N, TILE; uniform float W, OFF, ROUGH, F1, F2, SEED;
uint hu(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v.x ^ v.z; }
float h1(vec2 p, float s){ return float(hu(uvec3(ivec3(floor(p.x+.5), floor(p.y+.5), s*17.)+7919)) >> 8u) / 16777215.; }
vec2 h2(vec2 p, float s){ return vec2(h1(p, s), h1(p, s+31.)); }
float vn(vec2 p, vec2 per, float s){ vec2 i = floor(p), f = p-i, u = f*f*f*(f*(f*6.-15.)+10.); vec2 a = mod(i, per), b = mod(i+1., per);
  return mix(mix(h1(a, s), h1(vec2(b.x, a.y), s), u.x), mix(h1(vec2(a.x, b.y), s), h1(b, s), u.x), u.y); }
float fbm(vec2 uv, vec2 per, int oct, float s){ float t = 0., a = .5, n = 0.; for (int o = 0; o < oct; o++) { t += a*vn(uv*per, per, s+float(o)); n += a; a *= .5; per *= 2.; } return t/n; }
// Voronoi periódico: x = distância ao bordo (em células), y = distância ao centro, zw = célula
vec4 vor(vec2 uv, vec2 per, float jit, float s, out vec2 rel){ vec2 p = uv*per, n = floor(p), f = p-n, mg, mr; float md = 8.;
  for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 g = vec2(i,j), o = .5+(h2(mod(n+g, per), s)-.5)*jit, r = g+o-f; float d = dot(r,r); if (d < md){ md = d; mr = r; mg = g; } }
  float bd = 8.; for (int j=-2;j<=2;j++) for (int i=-2;i<=2;i++){ vec2 g = mg+vec2(i,j), o = .5+(h2(mod(n+g, per), s)-.5)*jit, r = g+o-f; if (dot(mr-r, mr-r) > 1e-4) bd = min(bd, dot(.5*(mr+r), normalize(r-mr))); }
  rel = -mr; return vec4(bd, sqrt(md), mod(n+mg, per)); }
vec3 lin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
/* madeira: p em metros (x ao longo do veio), corte tangencial com arcos («catedral»), anéis com lenho tardio, fibras e poros.
   devolve x = escuro 0..1, y = altura (mm) */
vec2 wood(vec2 p, float s){ vec2 big = vec2(4096.);
  float n1 = vn(vec2(p.x*1.3+s*3.1, p.y*5.+s), big, 3.), n2 = vn(vec2(p.x*4.+s, p.y*16.+s*2.), big, 5.);
  float cx = (h1(vec2(s, 1.), 9.)-.5)*.12, k = mix(.012, .05, h1(vec2(s, 2.), 9.)), ph = h1(vec2(s, 3.), 9.)*6.;
  float z = .035 + .03*sin(p.x*1.7+ph) + (n1-.5)*.05, r = length(vec2(p.y-cx+(n2-.5)*.006, z)) + p.x*k*.2;
  float t = fract(r*105. + n2*.7), ring = smoothstep(.0, .8, t)*(1.-smoothstep(.86, 1., t));
  float fib = vn(vec2(p.x*9., p.y*700.), big, s+11.)*.6 + vn(vec2(p.x*30., p.y*1500.), big, s+13.)*.4;
  float por = smoothstep(.7, .95, vn(vec2(p.x*45., p.y*1100.), big, s+17.))*(.4+.6*ring);
  return vec2(clamp(.12 + ring*.42 + (fib-.5)*.34 + por*.3 + (n1-.5)*.3, 0., 1.), -ring*.05 - por*.12 + (fib-.5)*.06); }
vec3 tone(float id, float amt){ float k = h1(vec2(id, 7.), 21.)-.5, g = h1(vec2(id, 8.), 21.)-.5; return vec3(1.+k*amt+g*amt*.18, 1.+k*amt, 1.+k*amt-g*amt*.22); }
`;
  const TAIL = /* glsl */`
void main(){ vec3 c; float h, r; gen(vUv, c, h, r); oA = vec4(lin(clamp(c, 0., 1.)), 1.); oH = vec4(h, clamp(r, .02, 1.), 0., 1.); }`;
  const GEN = {
    plank: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float y = uv.y*N.y, row = floor(y), fy = y-row, W0 = TILE.y/N.y;
      float x = uv.x*N.x + h1(vec2(row, 0.), 2.), pc = floor(x), fx = x-pc, id = mod(pc, N.x)*37.+row+1.; float L = TILE.x/N.x;
      vec2 w = wood(vec2(fx*L, (fy-.5)*W0), id*1.7); float e = min(min(fy, 1.-fy)*W0, min(fx, 1.-fx)*L), g = smoothstep(.0, .0022, e);
      c = mix(A, B, w.x)*tone(id, .2); c *= mix(.42, 1., g); h = w.y - (1.-smoothstep(0., .003, e))*.9; r = ROUGH + (w.x-.3)*.14; }`,
    veneer: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float w1 = fbm(uv, vec2(1., 3.), 3, 3.), w2 = fbm(uv, vec2(3., 12.), 2, 7.);
      float arc = sin(uv.x*6.2832+w1*2.)*.35, t = fract(uv.y*N.y + w1*N.y*.32 + arc*.9*(.5+.5*cos(uv.y*12.566)) + w2*.5);
      float ring = smoothstep(0., .8, t)*(1.-smoothstep(.86, 1., t)), fib = vn(uv*vec2(14., 620.), vec2(14., 620.), 11.)*.6+vn(uv*vec2(40., 1000.), vec2(40., 1000.), 13.)*.4;
      float por = smoothstep(.72, .95, vn(uv*vec2(60., 800.), vec2(60., 800.), 17.))*(.4+.6*ring), kn = 0.;
      if (F1 > .5) { vec2 q; vec4 v = vor(uv, vec2(3., 4.), .8, 5., q); float d = length(q*vec2(1., .45)*TILE/vec2(3.,4.)*10.); kn = h1(v.zw, 4.) > .55 ? smoothstep(.17, .05, d) : 0.; }
      float d = clamp(.14 + ring*.2 + (fib-.5)*.3 + por*.24 + (w1-.5)*.5 + kn*.8, 0., 1.); c = mix(A, B, d); h = -ring*.03-por*.08+(fib-.5)*.05; r = ROUGH+(d-.3)*.12; }`,
    herring: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float k = N.x, P = 2.*k; vec2 p = uv*P, i = floor(p), f = p-i; float m = mod(i.x-i.y, P), W0 = TILE.x/P; vec2 q; float id;
      if (m < k) { q = vec2(m+f.x, f.y); id = mod(i.x-m, P)*13.+i.y; } else { float a = P-m-1.; q = vec2(a+f.y, f.x); id = mod(i.y-a, P)*17.+i.x+400.; }
      vec2 w = wood(vec2(q.x*W0, (q.y-.5)*W0), id*1.3+2.); float e = min(min(q.y, 1.-q.y), min(q.x, k-q.x))*W0, g = smoothstep(0., .0014, e);
      c = mix(A, B, w.x)*tone(id, .26); c *= mix(.5, 1., g); h = w.y-(1.-smoothstep(0., .002, e))*.6; r = ROUGH+(w.x-.3)*.14; }`,
    deck: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float y = uv.y*N.y, row = floor(y), fy = y-row, W0 = TILE.y/N.y, x = uv.x + h1(vec2(row,0.),2.), fx = fract(x), id = row+3.;
      vec2 w = wood(vec2(fx*TILE.x, (fy-.5)*W0), id*2.3); float ey = min(fy, 1.-fy)*W0, e = min(ey-.003, min(fx, 1.-fx)*TILE.x-.002), g = smoothstep(0., .002, e);
      float gr = .5+.5*cos(fy*6.2832*9.); c = mix(A, B, w.x*.8+gr*.12)*tone(id, .22); float grey = fbm(uv, vec2(4., 16.), 3, 9.); c = mix(c, vec3(dot(c, vec3(.33)))*1.08, .12+.2*grey); c *= mix(.12, 1., g);
      h = w.y*1.5 - gr*.5 - (1.-g)*6.; r = ROUGH+.1*w.x; }`,
    slat: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float y = uv.y*N.y, row = floor(y), fy = y-row, W0 = TILE.y/N.y; vec2 w = wood(vec2(fract(uv.x+h1(vec2(row,0.),2.))*TILE.x, (fy-.5)*W0), row*2.1+1.);
      float a = smoothstep(.0, .06, fy-.14)*(1.-smoothstep(.94, 1., fy)); c = mix(A, B, w.x)*tone(row+1., .14); c = mix(B*.3, c, a); h = a*9.; r = mix(.9, ROUGH, a); }`,
    tile: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 p = uv*N; p.x += OFF*mod(floor(p.y), 2.); vec2 i = floor(p), f = p-i, S = TILE/N; i.x = mod(i.x, N.x); vec2 e2 = min(f, 1.-f)*S; float e = min(e2.x, e2.y), w = W*.5;
      float in_ = smoothstep(w, w+.0012, e), id = i.y*41.+i.x+1., k = h1(vec2(id, 1.), 3.); float cl = fbm(uv, vec2(6.), 5, 8.), cl2 = fbm(uv+.37, vec2(22.), 3, 12.);
      float t = k*(F1 > 1.5 ? .45 : .55); if (mod(F1, 2.) > .5) t = clamp(cl*1.5-.35+(k-.5)*.35+(cl2-.5)*.35, 0., 1.); c = mix(A, B, t);
      float wav = (vn(uv*N*2.+k*9., N*2., 5.)-.5), gl = mod(F1, 4.) > 1.5 ? 1. : 0.; vec2 tilt = (h2(vec2(id, 2.), 6.)-.5);
      h = in_*(1.2 + gl*(wav*.35 + dot(f-.5, tilt)*.5)) - (1.-smoothstep(w, w+.004, e))*.4; if (F2 > .5) { float ly = fbm(uv, vec2(5., 9.), 5, 31.); h += in_*(floor(ly*9.)*.35+ly); c *= .86+.28*ly; }
      if (OFF > .4 && gl > .5) h += smoothstep(w, w+.012, e)*1.6;
      vec3 jc = J*(.9+.2*vn(uv*180., vec2(180.), 4.)); c = mix(jc, c, in_); r = mix(.92, ROUGH+(cl2-.5)*.1, in_); }`,
    hydraulic: `float ring(float d, float a, float b){ return smoothstep(a-.008, a+.008, d)*(1.-smoothstep(b-.008, b+.008, d)); }
      void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 p = uv*N.x, f = fract(p); float e = min(min(f.x,1.-f.x), min(f.y,1.-f.y))*TILE.x/N.x; vec2 q = abs(f-.5)*2.; q = q.x > q.y ? q : q.yx; float d0 = length(q), dc = length(q-1.);
        float a = atan(q.y, q.x), pet = d0-(.62+.16*cos(a*8.)); c = A; float blue = ring(dc, .52, .62), oc = 1.-smoothstep(.34, .356, dc);
        c = mix(c, B, 1.-smoothstep(-.012, .012, pet)); c = mix(c, A, 1.-smoothstep(-.012, .012, d0-(.44+.1*cos(a*8.)))); c = mix(c, J, 1.-smoothstep(-.012, .012, d0-(.26+.07*cos(a*8.+3.1416)))); c = mix(c, A, 1.-smoothstep(.1, .112, d0));
        c = mix(c, J, oc); c = mix(c, A, 1.-smoothstep(.16, .172, dc)); c = mix(c, B, blue);
        float n = fbm(uv, vec2(9.), 5, 4.); c *= .9+.18*n; c = mix(c, vec3(.78,.76,.72), .1); float g = smoothstep(.0006, .0016, e); c = mix(vec3(.62,.6,.56), c, g); h = g*.5; r = ROUGH+(n-.5)*.16; }`,
    flag: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec2 u2 = uv+ (vec2(fbm(uv, vec2(8.), 3, 1.), fbm(uv, vec2(8.), 3, 2.))-.5)*.03; vec4 v = vor(u2, N.xx, .85, 3., q); float S = TILE.x/N.x, e = v.x*S, in_ = smoothstep(.004, .012, e); float id = v.w*31.+v.z+1.;
      float n = fbm(uv, vec2(7.), 6, 5.), n2 = fbm(uv+.2, vec2(30.), 4, 9.), ly = fbm(uv+h2(vec2(id,1.),2.), vec2(5.,3.), 4, 15.); c = mix(A, B, clamp(n*1.3-.2+(h1(vec2(id,2.),2.)-.5)*.6, 0., 1.))*tone(id, .16)*(.9+.2*n2); c = mix(J*(.8+.4*n2), c, in_);
      h = in_*(5.+n2*1.2+floor(ly*6.)*.5+smoothstep(.01,.05,e)*1.2); r = mix(.95, ROUGH+(n2-.5)*.2, in_); }`,
    rubble: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q, u2 = uv+(vec2(fbm(uv, vec2(9.), 3, 1.), fbm(uv, vec2(9.), 3, 2.))-.5)*.035; vec4 v = vor(u2, vec2(N.x, N.x*1.7), .8, 6., q); float e = v.x*TILE.x/(N.x*1.4), in_ = smoothstep(.008, .022, e), id = v.w*31.+v.z+1.;
      float n = fbm(uv, vec2(10.), 6, 5.), n2 = fbm(uv+.2, vec2(48.), 4, 9.); c = mix(A, B, clamp(n*1.2-.1+(h1(vec2(id,2.),2.)-.5)*.8,0.,1.))*tone(id,.2)*(.85+.3*n2); c = mix(J*(.8+.3*n2), c, in_); vec2 tl = h2(vec2(id,3.),5.)-.5;
      h = in_*(8.+smoothstep(.01,.08,e)*14.+dot(q,tl)*14.+n*5.)+n2*2.5; r = ROUGH; }`,
    cobble: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec4 v = vor(uv, N.xx, .42, 6., q); float e = v.x*TILE.x/N.x, in_ = smoothstep(.003, .009, e), id = v.w*31.+v.z+1., n = fbm(uv, vec2(40.), 4, 5.); vec2 tl = h2(vec2(id,3.),5.)-.5;
      c = mix(A, B, clamp(h1(vec2(id,2.),2.)*.8+(n-.5)*.7,0.,1.)); c = mix(J*(.7+.4*n), c, in_); h = in_*(4.+smoothstep(.003,.03,e)*2.5+dot(q,tl)*3.+n*1.6); r = mix(.95, ROUGH+(n-.5)*.25, in_); }`,
    chips: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float H = -1.; c = B*.45; h = 0.; for (int k = 0; k < 3; k++) { vec2 q; float fk = float(k); vec4 v = vor(uv+vec2(.31,.17)*fk, N.xx*(1.+fk*.0), 1., 6.+fk*7., q); float id = v.w*31.+v.z+1.+fk*999., e = v.x*TILE.x/N.x; vec2 tl = h2(vec2(id,3.),5.)-.5; float hh = h1(vec2(id,4.),5.)+smoothstep(0., .3, v.x)*.8+dot(q,tl)*1.2;
        if (v.x > .06 && hh > H) { H = hh; float n = fbm(uv, vec2(70.), 3, 5.+fk); c = mix(B, A, clamp(h1(vec2(id,2.),2.)*1.1+(n-.5)*.5,0.,1.))*tone(id,.18)*(.6+.4*smoothstep(.0,.25,v.x)); h = hh*TILE.x/N.x*230.+n*1.5; } } c *= .72+.28*smoothstep(.2, 1.4, H); r = ROUGH; }`,
    marble: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 w = vec2(fbm(uv, vec2(3.), 5, 1.), fbm(uv+.4, vec2(3.), 5, 2.))-.5; vec2 u2 = uv+w*.34; float a = fbm(u2, vec2(3.), 5, 7.), b = fbm(u2+.23, vec2(7.), 5, 9.), cl = fbm(uv, vec2(2.), 5, 13.);
      float v1 = pow(1.-abs(a*2.-1.), 14.), v2 = pow(1.-abs(b*2.-1.), 26.)*.5, v3 = pow(1.-abs(fbm(u2, vec2(2.), 4, 19.)*2.-1.), 40.); c = mix(A, B, clamp(v1*.5+v2*.35+v3*.8+(cl-.5)*.28, 0., 1.));
      h = 0.; r = ROUGH; if (N.x > .5) { vec2 f = fract(uv*N.x); float e = min(min(f.x,1.-f.x),min(f.y,1.-f.y))*TILE.x/N.x, g = smoothstep(.0005,.0016,e); c *= mix(.72,1.,g); h = g*.4; } }`,
    granite: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec4 v = vor(uv, vec2(TILE.x*320.), 1., 3., q), v2 = vor(uv+.3, vec2(TILE.x*170.), 1., 9., q); float k = h1(v.zw, 5.), k2 = h1(v2.zw, 6.), n = fbm(uv, vec2(5.), 4, 2.);
      c = A*(.86+.2*k+.12*n); if (k2 > .72) c = mix(c, B, .75); if (k > .86) c = mix(c, vec3(1.), .35*(1.-F1)); if (k < .1) c = mix(c, B*.6, .8); h = 0.; r = ROUGH+(k-.5)*.12; }`,
    concrete: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = fbm(uv, vec2(3.), 6, 3.), n2 = fbm(uv+.3, vec2(14.), 5, 8.), n3 = fbm(uv, vec2(200.), 2, 5.); vec2 q; vec4 v = vor(uv, vec2(30.), 1., 4., q); float sz = h1(v.zw, 8.), pore = sz > .72 ? 1.-smoothstep(.03, .05+.09*(sz-.72), length(q)) : 0.; pore *= 1.-F1;
      float t = clamp(n*1.5-.35+(n2-.5)*.6, 0., 1.); c = mix(A, B, t)*(.96+.08*n3); c *= 1.-pore*.35; h = (n2-.5)*.5*(1.-F1*.6)+n3*.12-pore*1.6; r = ROUGH+(n2-.5)*.24; }`,
    plaster: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = fbm(uv, vec2(4.), 4, 3.), p = fbm(uv, vec2(150.), 3, 7.), p2 = fbm(uv, vec2(60.), 2, 9.); c = vec3(.965+.035*n+.015*(p-.5)); h = (n-.5)*1.1+(p-.5)*.32+(p2-.5)*.22; r = ROUGH; }`,
    render: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec4 v = vor(uv, vec2(TILE.x*200.), 1., 3., q); float n = fbm(uv, vec2(5.), 5, 3.), g = 1.-smoothstep(.1,.6,v.y); c = vec3(.9+.08*n+.05*g); h = g*.9*(.4+h1(v.zw,3.))+(n-.5)*1.6; r = ROUGH; }`,
    brick: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 p = uv*N; p.x += .5*mod(floor(p.y), 2.); vec2 wob = (vec2(fbm(uv, vec2(40.), 3, 1.), fbm(uv, vec2(40.), 3, 2.))-.5)*vec2(.03,.09); vec2 i = floor(p), f = p-i+wob, S = TILE/N; i.x = mod(i.x, N.x); float e = min(min(f.x,1.-f.x)*S.x, min(f.y,1.-f.y)*S.y), id = i.y*41.+i.x+1.;
      float in_ = smoothstep(.0038, .0078, e), n = fbm(uv, vec2(26.), 5, 5.), n2 = fbm(uv+.1, vec2(120.), 3, 7.), k = h1(vec2(id,1.),3.); c = mix(A, B, clamp(k*.8+(n-.5)*.9,0.,1.))*tone(id,.2); if (F1 < .5 && h1(vec2(id,5.),3.) > .88) c *= .68; c *= .86+.26*n2; if (F1 > .5) c = mix(c, vec3(.66,.5,.42), smoothstep(.62,.72,n)*.5);
      c = mix(J*(.8+.3*n2), c, in_); vec2 tl = h2(vec2(id,3.),5.)-.5; h = in_*(4.+dot(f-.5,tl)*1.4)+n*1.6+n2*.9; r = ROUGH; }`,
    roof: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 p = uv*N, i = floor(p), f = p-i; float id = mod(i.y,N.y)*41.+mod(i.x,N.x)+1., S = TILE.x/N.x*1000.; float a = f.x < .62 ? sin(f.x/.62*3.1416) : -.42*sin((f.x-.62)/.38*3.1416); float n = fbm(uv, vec2(12.), 5, 5.), n2 = fbm(uv, vec2(90.), 3, 7.);
      float lap = 1.-f.y; h = a*S*.2 + lap*16. + n2*.7; c = mix(A, B, clamp(h1(vec2(id,1.),3.)*.75+(n-.5)*.9,0.,1.))*tone(id,.14)*(.9+.2*n2); c *= (1.-.5*smoothstep(.1,.0,lap)); c *= .72+.28*smoothstep(-.42,.25,a); c = mix(c, c*vec3(.82,.88,.8), smoothstep(.55,.8,n)*.35); r = ROUGH; }`,
    seam: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float x = uv.x*N.x, f = fract(x), e = min(f,1.-f)*TILE.x/N.x, id = floor(x)+1.; float n = fbm(uv, vec2(4.), 5, 3.); c = mix(A,B,clamp(n*1.2-.1+(h1(vec2(id,1.),2.)-.5)*.3,0.,1.)); float rg = 1.-smoothstep(.008,.013,e); h = rg*22.; c *= mix(1.,.86,smoothstep(.03,.012,e)*(1.-rg)); r = ROUGH+(n-.5)*.16; }`,
    grass: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = fbm(uv, vec2(4.), 5, 3.), H = 0.; vec3 col = B*.55; for (int k = 0; k < 7; k++) { float fk = float(k); vec2 per = vec2(46.+fk*9.), p = (uv+fk*vec2(.137,.291))*per, i = floor(p);
        for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 g = i+vec2(x,y), id = mod(g, per); vec2 o = g+h2(id, 5.+fk)-p; float an = h1(id, 9.+fk)*6.2832, le = .55+.5*h1(id, 13.+fk); vec2 d = vec2(cos(an), sin(an)); float t = clamp(dot(-o,d), 0., le), w = .085*(1.-t/le*.85), ds = length(-o-d*t+vec2(-d.y,d.x)*t*t*.25); float hh = (.35+.65*t/le)*(.5+.5*h1(id,17.+fk))+fk*.04;
          if (ds < w && hh > H) { H = hh; float q = h1(id, 21.+fk); col = mix(B, A, clamp(.15+hh*.75+(n-.5)*.7, 0., 1.))*(.82+.36*q); col = mix(col, vec3(.72,.68,.42), step(.93, q)*.5); } } } c = col; h = H*9.; r = ROUGH; }`,
    soil: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = fbm(uv, vec2(5.), 6, 3.), n2 = fbm(uv, vec2(60.), 4, 7.), n3 = h1(floor(uv*TILE*700.), 5.); vec2 q; vec4 v = vor(uv, vec2(28.), 1., 4., q); float pb = h1(v.zw,3.) > .8 ? smoothstep(.0,.22,v.x) : 0.; pb *= 1.-F1; c = mix(A,B,clamp(n*1.4-.2+(n2-.5)*.7,0.,1.))*(.9+.2*n3); c = mix(c, c*1.35+.05, pb*.6); h = (n-.5)*7.*(1.-F1*.5)+n2*3.*(1.-F1*.6)+pb*5.+n3*.25; r = ROUGH; }`,
    asphalt: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec4 v = vor(uv, vec2(TILE.x*110.), 1., 3., q); float k = h1(v.zw,5.), n = fbm(uv, vec2(4.), 5, 3.), g = smoothstep(.02,.25,v.x); c = mix(B*.75, mix(B,A,clamp(k*1.1+(n-.5)*.4,0.,1.)), g); if (k > .93) c = mix(c, vec3(.62), .4*g); h = g*(1.2+k*1.4); r = ROUGH; }`,
    water: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = 0.; vec2 w = vec2(fbm(uv, vec2(5.), 3, 1.), fbm(uv, vec2(5.), 3, 2.))-.5; n = fbm(uv+w*.12, vec2(9.), 3, 3.)+.5*fbm(uv-w*.1, vec2(17.), 3, 6.); c = mix(A,B,fbm(uv, vec2(3.), 3, 8.)); h = n*34.; r = ROUGH; }`,
    carpet: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec4 v = vor(uv, vec2(TILE.x*190.), .7, 3., q); float k = h1(v.zw,5.), n = fbm(uv, vec2(5.), 4, 3.), g = 1.-smoothstep(.1,.62,v.y); c = mix(B,A,clamp(g*.7+k*.35+(n-.5)*.5,0.,1.))*(.72+.28*g); h = g*2.4*(.6+.6*k); r = ROUGH; }`,
    cork: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q, q2; vec4 v = vor(uv, N.xx, 1., 3., q), v2 = vor(uv+.2, N.xx*2.7, 1., 5., q2); float k = h1(v.zw,5.), k2 = h1(v2.zw,6.), n = fbm(uv, vec2(60.), 3, 3.); c = mix(A,B,clamp(k*.5+k2*.3+(n-.5)*.4,0.,1.)); if (k2 > .88) c *= .55; c *= .85+.15*smoothstep(0.,.06,v.x); h = n*.4; r = ROUGH; }`,
    // mobília: tecidos, pele, metais (cor neutra quando o material aceita tingimento)
    linen: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 p = uv*N.x, i = floor(p), f = p-i; float ck = mod(i.x+i.y, 2.); float sl = fbm(uv, vec2(5., N.x), 2, 2.), sl2 = fbm(uv, vec2(N.x, 5.), 2, 8.); vec2 d = abs(f-.5)*2.; float th = ck > .5 ? (1.-d.y*d.y)*(.7+.3*(1.-d.x*d.x)) : (1.-d.x*d.x)*(.7+.3*(1.-d.y*d.y)); float s = ck > .5 ? sl : sl2, big = fbm(uv, vec2(4.), 4, 12.);
      c = mix(B, A, clamp(th*.75+(s-.5)*.9+.15,0.,1.))*(.94+.12*big); h = th*.28*(.7+s*.6); r = ROUGH; }`,
    boucle: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float H = 0.; for (int k = 0; k < 2; k++) { vec2 q; vec4 v = vor(uv+float(k)*.21, N.xx*(1.+float(k)*.4), 1., 3.+float(k)*5., q); float a = h1(v.zw,5.)*6.28, l = length(q*mat2(cos(a),-sin(a),sin(a),cos(a))*vec2(1.,1.5)); float t = 1.-smoothstep(.12,.2,abs(l-.26)); H = max(H, t*(.6+.4*h1(v.zw,7.))+.35*(1.-smoothstep(0.,.6,l))); } float n = fbm(uv, vec2(120.), 2, 3.); c = mix(B, A, clamp(H*.9+.2*n,0.,1.)); h = H*1.5+n*.25; r = ROUGH; }`,
    velvet: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = fbm(uv, vec2(3.,4.), 5, 3.), f = vn(uv*vec2(500.), vec2(500.), 5.); c = mix(B, A, clamp(n*1.3-.2+(f-.5)*.25,0.,1.)); h = (n-.5)*1.+(f-.5)*.12; r = ROUGH; }`,
    leather: `void gen(vec2 uv, out vec3 c, out float h, out float r){ vec2 q; vec4 v = vor(uv, vec2(TILE.x*330.), 1., 3., q); float n = fbm(uv, vec2(5.), 5, 3.), g = smoothstep(.0,.16,v.x), wr = pow(1.-abs(fbm(uv, vec2(6.), 3, 9.)*2.-1.), 9.); c = mix(B, A, clamp(.35+g*.4+(n-.5)*.6-wr*.3,0.,1.)); h = g*.22+n*.8-wr*.5; r = ROUGH+(1.-g)*.2+(n-.5)*.16; }`,
    brushed: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = vn(uv*vec2(5.,420.), vec2(5.,420.), 3.)*.6+vn(uv*vec2(11.,900.), vec2(11.,900.), 5.)*.4, b = fbm(uv, vec2(2.), 3, 7.); c = mix(A,B,clamp(n*.8+(b-.5)*.3,0.,1.)); h = (n-.5)*.02; r = ROUGH+(n-.5)*.16; }`,
    powder: `void gen(vec2 uv, out vec3 c, out float h, out float r){ float n = fbm(uv, vec2(TILE.x*600.), 2, 3.); c = A*(.94+.12*n); h = n*.05; r = ROUGH; }`
  };
  // [N por omissão, tamanho em px]
  const META = {plank: [[2, 8], 1024], veneer: [[1, 20], 1024], herring: [[4, 4], 1024], deck: [[1, 8], 1024], slat: [[1, 8], 512], tile: [[2, 2], 1024], hydraulic: [[2, 2], 512], flag: [[4, 4], 1024], rubble: [[6, 6], 1024], cobble: [[12, 12], 1024], chips: [[14, 14], 1024],
    marble: [[0, 0], 1024], granite: [[1, 1], 512], concrete: [[1, 1], 1024], plaster: [[1, 1], 512], render: [[1, 1], 512], brick: [[4, 12], 1024], roof: [[8, 4], 1024], seam: [[4, 1], 512], grass: [[1, 1], 1024], soil: [[1, 1], 1024], asphalt: [[1, 1], 512], water: [[1, 1], 512], carpet: [[1, 1], 512], cork: [[26, 26], 512],
    linen: [[96, 96], 512], boucle: [[26, 26], 512], velvet: [[1, 1], 512], leather: [[1, 1], 512], brushed: [[1, 1], 512], powder: [[1, 1], 256]};
  const VERT = 'out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const NORM = /* glsl */`precision highp float; uniform sampler2D H; uniform vec2 STEP; out vec4 o;
void main(){ ivec2 s = textureSize(H, 0), p = ivec2(gl_FragCoord.xy); 
  #define S(x,y) texelFetch(H, (p+ivec2(x,y)+s)%s, 0).r
  float dx = (S(1,0)-S(-1,0))*2.+S(1,1)-S(-1,1)+S(1,-1)-S(-1,-1), dy = (S(0,1)-S(0,-1))*2.+S(1,1)-S(1,-1)+S(-1,1)-S(-1,-1);
  vec3 n = normalize(vec3(-dx/8./STEP.x, -dy/8./STEP.y, 1.)); o = vec4(n*.5+.5, texelFetch(H, p, 0).g); }`;
  const hexv = h => { const c = new T3.Color(h || '#ffffff'); return new T3.Vector3(c.r, c.g, c.b); }; // sRGB tal e qual: a conversão para linear é no GLSL

  function create(renderer, o) {
    o = o || {};
    const cache = new Map(), queue = new Map(), progs = new Map(), quad = new T3.Mesh(new T3.PlaneGeometry(2, 2)), sc = new T3.Scene(), cam = new T3.PerspectiveCamera();
    quad.frustumCulled = false; sc.add(quad);
    const normMat = new T3.ShaderMaterial({glslVersion: T3.GLSL3, vertexShader: VERT, fragmentShader: NORM, uniforms: {H: {value: null}, STEP: {value: new T3.Vector2()}}, depthTest: false, depthWrite: false});
    const api = {budget: o.budget || 96 * 1048576, bytes: 0, scale: 1, made: 0};
    let tick = 0;
    const keyOf = s => s.g + '|' + s.tile + '|' + JSON.stringify(s.p || {}) + '|' + s.rough;
    function prog(g) {
      let m = progs.get(g);
      if (!m) { m = new T3.ShaderMaterial({glslVersion: T3.GLSL3, vertexShader: VERT, fragmentShader: LIB + GEN[g] + TAIL, depthTest: false, depthWrite: false,
        uniforms: {A: {value: null}, B: {value: null}, J: {value: null}, N: {value: new T3.Vector2()}, TILE: {value: new T3.Vector2()}, W: {value: 0}, OFF: {value: 0}, ROUGH: {value: 0.5}, F1: {value: 0}, F2: {value: 0}, SEED: {value: 0}}}); progs.set(g, m); }
      return m;
    }
    function make(s, k) {
      const meta = META[s.g], p = s.p || {}, u0 = prog(s.g), u = u0.uniforms;
      let size = Math.max(256, (s.size || meta[1]) * api.scale); const full = z => api.bytes + z * z * 10.7; if (full(size) > api.budget * .7) trim(); if (full(size) > api.budget * .7) size = Math.max(256, size / 2); if (full(size) > api.budget) size = 256;
      u.A.value = hexv(p.a); u.B.value = hexv(p.b || p.a); u.J.value = hexv(p.j || p.c || '#bbbbbb');
      const n = p.n == null ? (p.rows ? [s.g === 'plank' ? 2 : 1, p.rows] : meta[0]) : Array.isArray(p.n) ? p.n : [p.n, p.n]; u.N.value.set(n[0], n[1]); u.TILE.value.set(s.tile[0], s.tile[1]);
      u.W.value = p.w || 0; u.OFF.value = p.off || 0; u.ROUGH.value = s.rough == null ? 0.5 : s.rough;
      u.F1.value = s.g === 'tile' ? (p.cloud ? 1 : 0) + (p.wavy ? 2 : 0) : (p.fine || p.knots || p.worn || p.dark) ? 1 : 0; u.F2.value = p.slate ? 1 : 0;
      const rt = new T3.WebGLRenderTarget(size, size, {count: 2, depthBuffer: false, generateMipmaps: false});
      const [a, h] = rt.textures; a.colorSpace = T3.SRGBColorSpace; a.generateMipmaps = true; a.minFilter = T3.LinearMipmapLinearFilter; h.type = T3.HalfFloatType; h.minFilter = h.magFilter = T3.NearestFilter;
      const rn = new T3.WebGLRenderTarget(size, size, {depthBuffer: false, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter});
      for (const t of [a, rn.texture]) { t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
      const old = renderer.getRenderTarget(), ac = renderer.autoClear, sm = renderer.shadowMap.enabled, sa = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      try {
        quad.material = u0; renderer.setRenderTarget(rt); renderer.render(sc, cam);
        normMat.uniforms.H.value = h; normMat.uniforms.STEP.value.set(s.tile[0] / size * 1000, s.tile[1] / size * 1000);
        quad.material = normMat; renderer.setRenderTarget(rn); renderer.render(sc, cam);
      } finally { renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sa; void sm; }
      // a altura já não faz falta: 1×1 (o alvo é o dono das duas texturas)
      h.dispose();
      const e = {map: a, nr: rn.texture, rt, rn, bytes: Math.round(size * size * 10.7), use: ++tick, size}; cache.set(k, e); api.bytes += e.bytes; api.made++;
      return e;
    }
    function drop(k) { const e = cache.get(k); if (!e) return; e.rt.dispose(); e.rn.dispose(); api.bytes -= e.bytes; cache.delete(k); }
    // liberta as mais antigas que nenhum material está a usar (o.used() → Set de chaves), até ficar a 60 % do orçamento
    function trim() {
      if (api.bytes <= api.budget * 0.6) return; const used = o.used ? o.used() : new Set();
      for (const [k] of [...cache.entries()].filter(([k]) => !used.has(k)).sort((a, b) => a[1].use - b[1].use)) { if (api.bytes <= api.budget * 0.6) break; drop(k); }
    }
    Object.defineProperty(api, 'pending', {get: () => queue.size});
    return Object.assign(api, {
      keyOf,
      get(s, cb, sync) {
        if (!s || !s.g || !GEN[s.g]) return null;
        const k = keyOf(s), e = cache.get(k); if (e) { e.use = ++tick; return e; }
        if (sync) return make(s, k);
        if (!queue.has(k)) queue.set(k, {s, cbs: []}); if (cb) queue.get(k).cbs.push(cb); return null;
      },
      step(n) { let i = 0; for (const [k, q] of queue) { if (i++ >= (n || 1)) break; queue.delete(k); const e = cache.get(k) || make(q.s, k); q.cbs.forEach(f => f(e)); } return queue.size; },
      trim,
      reset() { cache.forEach((e, k) => drop(k)); api.bytes = 0; },
      dispose() { this.reset(); progs.forEach(m => m.dispose()); progs.clear(); normMat.dispose(); quad.geometry.dispose(); },
      stats: () => ({n: cache.size, bytes: api.bytes, pending: queue.size, programs: progs.size})
    });
  }
  root.SkretchTextures = {create, GENS: Object.keys(GEN)};
})(window);
