/* Skretch Down — Academia: o currículo (só dados).
   Passo = {say, do:[gestos], check(c), good, hint, view:{box,dir}, start, setup(c,h)}.
   Gestos: {tool} · {tap: seletor|fn} · {pen: ponto} · {dbl: ponto} · {drag: [ponto, ponto]} · {type: '4,2'} · {nav: 'orbit'|'zoom'|'pan'}; ok(c) diz se já está feito.
   check devolve true, {ok:true, err:0..1} ou uma frase curta com o que falta. Pontos em metros [x, altura, z]; frente = z maior.
   No texto: *negrito* e `medida`. */
(function (rootObj) {
  'use strict';
  const LEVELS = [
    {name: 'Primeiros passos', sum: 'Ver, desenhar paredes e pô-las à medida'},
    {name: 'A minha casa', sum: 'Divisões, chão, móveis, áreas e versões'},
    {name: 'Desenho livre', sum: 'Linhas, faces e volumes de qualquer forma'},
    {name: 'À medida', sum: 'Cozinha, roupeiro e móveis teus'},
    {name: 'Projetos completos', sum: 'Do papel em branco à casa pronta'}
  ];
  const LESSONS = [];
  const L = (level, id, title, min, sum, keys, o) => LESSONS.push(Object.assign({level, id, title, min, sum, keys}, o));

  /* ---------- ajudas para as lições ---------- */
  const horiz = f => Math.abs(f.n[1]) > 0.9, vert = f => Math.abs(f.n[1]) < 0.1;
  const span = (P, k) => Math.max(...P.map(p => p[k])) - Math.min(...P.map(p => p[k]));
  const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[2] - b[0] * a[2]; } return Math.abs(s) / 2; };
  const topY = c => c.m.v.reduce((s, p) => Math.max(s, p[1]), 0);
  const eq = (a, b, t) => Math.abs(a - b) <= (t || 0.006);
  const at = (p, q, t) => p.every((x, i) => Math.abs(x - q[i]) <= (t || 0.006));
  const edgeAt = (c, a, b) => c.edges(e => (at(e.a, a) && at(e.b, b)) || (at(e.a, b) && at(e.b, a))).length > 0;

  function help(K, win) {
    const H = {
      // divisão retangular com o canto da frente à esquerda em (x, z); medidas pelo eixo das paredes
      room(m, x, z, w, d, o) { return H.path(m, [[x, z], [x + w, z], [x + w, z - d], [x, z - d]], true, o); },
      path(m, pts, closed, o) {
        o = Object.assign({t: 0.15, h: 2.7, al: 'center'}, o);
        const r = K.sw ? K.sw.addPath(m, pts, o, closed) : K.walls(m, pts.map(p => [p[0], 0, p[1]]), {thickness: o.t, height: o.h, align: o.al, closed});
        if (r && r.ok === false) throw new Error('paredes: ' + r.reason); return r;
      },
      floor(m, mat) { const lib = win.Library, M = lib && lib.materials.find(x => x.id === mat); m.f.forEach(f => { if (f.o.every(i => Math.abs(m.v[i][1]) < 1e-6) && K.faceNormal(m, f)[1] > 0.5) { f.c = M ? M.color : '#d9c7a7'; if (M) f.mat = M.id; } }); },
      item(m, gen, x, z, ang, params) {
        const it = win.Library.items.find(i => i.id === gen), p = {}; (it.params || []).forEach(q => { p[q.key] = params && params[q.key] != null ? params[q.key] : q.default; });
        const b = it.build(p), id = K.defFromGeo(m, {name: it.name, cat: it.cat, geo: b.geo, params: p, gen, cut: b.cut}), c = Math.cos(ang || 0), s = Math.sin(ang || 0);
        return K.place(m, id, [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, 0, z, 1]);
      },
      // porta ou janela numa parede: ponto na face (x, z) e normal para fora
      open(m, gen, p, n) { const it = win.Library.items.find(i => i.id === gen), q = {}; (it.params || []).forEach(k => { q[k.key] = k.default; }); const b = it.build(q), z0 = Math.min(...b.geo.v.map(v => v[2]));
        const id = H.item(m, gen, p[0] + n[0] * (0.0005 - z0), p[1] + n[1] * (0.0005 - z0), Math.atan2(n[0], n[1])); const r = K.openingForInst(m, id); if (r && r.ok === false) throw new Error('vão: ' + r.reason); return id; },
      poly(m, P, o) { return K.addLines(m, P, true, Object.assign({hint: [0, 1, 0], color: '#f4f1ea'}, o)); },
      box(m, x, z, w, d, h) { H.poly(m, [[x, 0, z], [x + w, 0, z], [x + w, 0, z - d], [x, 0, z - d]]); const fi = m.f.findIndex(f => f.o.length === 4 && f.o.some(i => Math.abs(m.v[i][0] - x) < 1e-6 && Math.abs(m.v[i][2] - z) < 1e-6) && f.o.every(i => m.v[i][1] < 1e-6)); K.pushPull(m, fi, K.faceNormal(m, m.f[fi])[1] > 0 ? h : -h); }
    };
    return H;
  }

  /* ==================================================================== NÍVEL 1 — Primeiros passos */
  const W = c => c.walls(), long = c => W(c).map(w => w.len).sort((a, b) => b - a);
  const inner = r => { const b = [Math.max(...r.poly.map(p => p[0])) - Math.min(...r.poly.map(p => p[0])), Math.max(...r.poly.map(p => p[1])) - Math.min(...r.poly.map(p => p[1]))]; return b; };
  const sel = (p, o) => Object.assign({pen: p, ok: c => c.sel().length > 0, label: 'toca'}, o);
  const casa = (K, m, h) => { h.room(m, 0, 0, 5.15, 4.15, {}); h.floor(m, 'carvalho'); h.item(m, 'sofa-3', 2.6, -3.5); h.item(m, 'mesa-centro', 2.6, -2.2); h.item(m, 'planta', 4.6, -3.6); h.open(m, 'janela-batente-2', [1.4, 0.075], [0, 1]); h.open(m, 'porta-simples', [3.9, 0.075], [0, 1]); };
  L(1, 'vista', 'Mover-se no espaço', 1, 'Rodar, aproximar e ver de cima', 'rodar vista camara zoom aproximar afastar deslocar navegar dedos planta 3d mexer andar', {
    done: 'Os dedos mexem a vista; a caneta desenha. Um toque duplo no vazio volta a mostrar tudo.', seed: casa, view: {box: [[0, 0, -4.2], [5.2, 2.7, 0]]},
    steps: [
      {start: 'select', say: 'Arrasta com *um dedo* para dar a volta à casa.', do: [{nav: 'orbit', ok: () => false}], check: c => c.turned() > 0.45, good: 'A casa roda à volta dela própria.', hint: 'Com um só dedo, de um lado ao outro do ecrã.'},
      {say: '*Afasta dois dedos* para te aproximares.', do: [{nav: 'zoom', ok: () => false}], check: c => c.zoomed() < 0.8, good: 'Mais perto.', hint: 'Dois dedos ao mesmo tempo, a afastarem-se um do outro.'},
      {say: 'Com *dois dedos juntos*, desloca a vista.', do: [{nav: 'pan', ok: () => false}], check: c => c.panned() > 0.25, good: 'Para o lado, sem rodar.', hint: 'Mantém os dois dedos à mesma distância e arrasta.'},
      {rail: true, say: 'Vê a casa de cima: toca em *Planta*.', do: [{tap: '#planBtn, [data-seg-view=plan]', ok: c => c.A.planMode}], check: c => c.A.planMode, good: 'De cima vêem-se as divisões e as áreas.'},
      {rail: true, say: 'Volta ao *3D*.', do: [{tap: '#v3dBtn, [data-seg-view=iso]', ok: c => !c.A.planMode}], check: c => !c.A.planMode, good: 'Está tudo à vista outra vez.'}
    ]});

  L(1, 'parede', 'A primeira parede', 2, 'Desenhar, continuar e anular', 'parede paredes desenhar comecar primeira muro continuar anular desfazer', {
    done: 'Cada parede fica feita logo. Continuas da ponta, ou começas outra noutro sítio.', view: {box: [[0, 0, -3], [4, 0, 1.4]]},
    steps: [
      {say: 'Escolhe *Parede* e arrasta no chão, da esquerda para a direita.', do: [{tool: 'wall'}, {drag: [[0, 0, 0], [4, 0, 0]]}],
        check: c => { const l = long(c); return l.length ? l[0] > 0.95 || 'Ficou curta. Arrasta mais longe.' : false; }, good: 'Já tem altura e espessura.', hint: 'Enquanto desenhas paredes, a app mostra o chão visto de cima.'},
      {say: 'Carrega *na ponta* e arrasta para cima: a parede continua.', do: [{tool: 'wall'}, {drag: c => { const p = tip(c); return [[p[0], 0, p[1]], [p[0], 0, p[1] - 3]]; }}],
        check: c => { const n = Object.keys(c.m.w ? c.m.w.s : {}).length, n0 = Object.keys(c.base.w.s).length; if (n <= n0) return false; return Object.keys(c.m.w.n).length === n + 1 || 'Começou noutro sítio. Anula e carrega mesmo na ponta.'; }, good: 'O canto juntou-se sozinho.'},
      {say: 'Arrasta *noutro sítio*: começa uma parede separada.', do: [{tool: 'wall'}, {drag: [[0.5, 0, 1.2], [2.5, 0, 1.2]]}],
        check: c => { const n = W(c).length; if (n <= Object.keys(c.base.w.s).length) return false; return Object.keys(c.m.w.n).length >= n + 2 || 'Esta ficou ligada às outras. Começa longe das pontas.'; }, good: 'As outras não mudaram.'},
      {say: 'Essa não fazia falta: toca em *Desfazer*.', do: [{tap: '#undo'}], check: c => W(c).length < Object.keys(c.base.w.s).length, good: 'Um toque, uma parede a menos.'},
      {say: 'Toca em *Selecionar* para veres o resultado em 3D.', do: [{tool: 'select'}], check: c => c.tool === 'select' && !c.A.planMode, good: 'Duas paredes, um canto.', view: {box: [[0, 0, -3], [4, 2.7, 0]]}}
    ]});
  const tip = c => { const w = c.base.w || c.m.w, b = w && Object.values(w.n).sort((p, q) => q[0] - p[0] || p[1] - q[1])[0]; return b || [4, 0]; };

  L(1, 'medida', 'A medida exata', 2, 'Escrever em vez de acertar à mão', 'medida exata comprimento escrever teclado metros centimetros cota numero acertar', {
    done: 'Desenha à vontade e escreve depois: a medida manda sempre.', view: {box: [[0, 0, -3.2], [5.1, 0, 0.4]]},
    steps: [
      {say: 'Desenha uma parede com *mais ou menos* 4 metros.', do: [{tool: 'wall'}, {drag: [[0, 0, 0], [4, 0, 0]]}], check: c => { const l = long(c)[0]; return l ? l > 1 || 'Muito curta: arrasta mais.' : false; }, good: 'Agora acerta-se.'},
      {say: 'Escreve `4,2` na caixa das medidas e confirma.', do: [{type: '4,2'}], check: c => { const l = long(c)[0]; const r = c.len(l, 4.2, 'A parede'); return r === true ? true : c.edited() ? r : false; }, good: '4,20 m exatos.', hint: 'A caixa escura por baixo do desenho. A vírgula é a decimal; também podes escrever 420cm.'},
      {say: 'Continua da ponta, para cima.', do: [{tool: 'wall'}, {drag: [[4.2, 0, 0], [4.2, 0, -3]]}], check: c => W(c).length > 1 || false, good: 'Vê a medida junto da parede.'},
      {say: 'Toca *na medida* dessa parede e escreve `3,15`.', do: [{type: '3,15', in: c => c.$$('#wallOv .wlab:not(.off)').find(c.vis) || c.$('#vcbIn')}], check: c => { const w = W(c).find(x => Math.abs(x.dir[0]) < 0.1); if (!w) return false; const r = c.len(w.len, 3.15, 'A parede'); return r === true ? true : c.edited() ? r : false; }, good: 'As duas maneiras valem o mesmo.'}
    ]});

  L(1, 'divisao', 'Uma divisão 4 × 3', 1, 'Quatro paredes de uma vez, medidas por dentro', 'divisao quarto sala 4x3 retangular quatro paredes area metros quadrados fechar', {
    shot: {dir: 'dentro'}, done: 'As medidas de uma divisão são as de dentro: o espaço que fica para viver.', view: {box: [[0, 0, -3.2], [4.2, 0, 0]]},
    steps: [
      {say: 'Em *Parede*, liga o modo *Divisão*.', do: [{tool: 'wall'}, {tap: '#toolStrip [data-ts=room]', ok: c => c.roomMode()}], check: c => c.tool === 'wall' && c.roomMode(), good: 'Agora desenha-se de canto a canto.'},
      {say: 'Arrasta de um canto ao canto oposto.', do: [{drag: [[0, 0, 0], [3.75, 0, -2.75]]}], check: c => c.rooms().length > 0 || (W(c).length ? 'As paredes não fecharam. Liga o modo Divisão.' : false), good: 'Quatro paredes e chão.'},
      {say: 'Escreve `4;3` para a deixar certa.', do: [{type: '4;3'}], check: c => { const r = c.rooms()[0]; if (!r) return false; const [w, d] = inner(r); const a = c.len(w, 4, 'A largura'), b = c.len(d, 3, 'O fundo'); return a !== true ? a : b; }, good: '12 m² por dentro.', hint: 'Largura, ponto e vírgula, fundo.'},
      {say: 'Vê-a em 3D: toca em *Selecionar*.', do: [{tool: 'select'}], check: c => c.tool === 'select' && !c.A.planMode, good: 'Uma divisão pronta.', view: {box: [[0, 0, -3], [4, 2.7, 0]]}}
    ]});

  L(1, 'corrigir', 'Corrigir uma parede', 2, 'Comprimento, empurrar, apagar e anular', 'corrigir mudar parede esticar empurrar apagar mover maior menor comprimento altura anular alterar', {
    done: 'Toca numa parede e tens tudo ali: medidas, pegas e menu. As vizinhas acompanham.',
    seed: (K, m, h) => { h.room(m, 0, 0, 4.15, 3.15); h.floor(m, 'carvalho'); }, view: {box: [[-0.4, 0, -3.4], [5, 2.7, 2.2]]},
    steps: [
      {say: 'Com *Selecionar*, toca na parede da frente.', do: [{tool: 'select'}, sel([2.6, 1.2, 0.075])], check: c => c.sel().length > 0, good: 'A parede inteira, com pegas e medidas.'},
      {say: 'Toca na *medida* e escreve `4,8`.', do: [sel([2.6, 1.2, 0.075]), {type: '4,8', in: '#wallOv .wlab:not(.off)'}], check: c => { const r = c.rooms()[0]; if (!r) return false; const o = Math.max(...W(c).map(w => Math.max(w.lenL, w.lenR))), a = inner(r)[0]; if (eq(a, 4.8) || eq(o, 4.8)) return true; return c.edited() ? 'Ficou com ' + c.m2(a) + ' m por dentro. Escreve 4,8.' : false; }, good: 'A divisão esticou com ela.'},
      {say: '*Empurra* a parede para fora: arrasta a seta azul.', do: [sel([2.6, 1.2, 0.075]), {handle: '#wallOv .wh-push:not(.off)', by: [[2, 1.2, 0], [2, 1.2, 0.9]], to: [2, 1.2, 0.9]}],
        check: c => { const d = inner(c.rooms()[0] || {poly: [[0, 0]]})[1], d0 = 3; return d > d0 + 0.15 || (c.edited() ? (d < d0 - 0.01 ? 'Foi para dentro. Puxa para fora da sala.' : 'Arrasta um pouco mais.') : false); }, good: 'O chão cresceu também.'},
      {say: 'Apaga-a: no menu da parede, toca em *Apagar*.', do: [sel(c => [2.4, 1.2, frontZ(c)]), {tap: '.wcard.show [data-act=del]'}], check: c => W(c).length < Object.keys(c.base.w.s).length, good: 'Só saiu essa parede.'},
      {say: 'Arrependeste-te? *Desfazer* põe-na de volta.', do: [{tap: '#undo'}], check: c => W(c).length > Object.keys(c.base.w.s).length, good: 'Tudo como estava.'}
    ]});
  const frontZ = c => Math.max(...c.m.v.filter(p => p[1] > 1).map(p => p[2]), -9);

  L(1, 'abrir', 'Porta e janela', 2, 'Abrir vãos e levá-los ao sítio certo', 'porta janela vao abrir janelas portas entrada fachada', {
    done: 'Portas e janelas abrem o vão sozinhas, e fecham-no se as levares para outro lado.',
    seed: (K, m, h) => { h.room(m, 0, 0, 5.15, 3.65); h.floor(m, 'carvalho'); }, view: {box: [[-0.2, 0, -3.8], [5.4, 2.7, 0.2]]},
    steps: [
      {say: 'Toca na parede da frente, onde queres a porta.', do: [{tool: 'select'}, sel([3.9, 1, 0.075])], check: c => c.sel().length > 0, good: 'O menu da parede abre ao lado.'},
      {say: 'No menu, toca em *Porta*.', do: [sel([3.9, 1, 0.075], {ok: c => c.sel().length > 0 || c.insts('portas').length > 0}), {tap: '.wcard.show [data-act=door]'}], check: c => c.insts('portas').some(i => i.opening), good: 'Vão aberto no sítio onde tocaste.'},
      {say: 'Agora à esquerda: toca na parede e escolhe *Janela*.', do: [sel([1.2, 1.4, 0.075], {ok: c => c.sel().length > 0 || c.insts('janelas').length > 0}), {tap: '.wcard.show [data-act=window]'}], check: c => c.insts('janelas').some(i => i.opening) || (c.insts('portas').length > 1 ? 'Isso é outra porta. Anula e escolhe Janela.' : false), good: 'A altura vem certa: 1 m do chão.'},
      {say: 'Com *Mover*, leva a janela mais para a direita.', do: [{tool: 'move'}, {drag: c => { const p = c.pos(c.insts('janelas')[0]); return [[p[0], 1.5, 0.075], [p[0] + 1, 1.5, 0.075]]; }}],
        check: c => { const i = c.insts('janelas')[0], b = (c.base.inst || []).find(x => x.id === i.id), d = i.T[12] - b.T[12]; return (d > 0.3 && !!i.opening) || (c.edited() ? 'Leva-a ao longo da parede, para a direita.' : false); }, good: 'O vão foi atrás dela.'}
    ]});

  /* ==================================================================== NÍVEL 2 — A minha casa */
  const lib = (cat, id, o) => { const on = c => c.tool === 'place', cur = c => !!(c.A.EXT.lib.cur && c.A.EXT.lib.cur.id === id), open = c => c.vis(c.$('#libSheet.show')); return [
    {tap: '#tools [data-tool=library]', ok: c => (on(c) && cur(c)) || open(c)},
    {tap: '#libCats [data-cat="' + cat + '"]', ok: c => (on(c) && cur(c)) || !!c.$('#libCats [data-cat="' + cat + '"].on')},
    {tap: '#libGrid .lb-hit[data-item="' + id + '"]', ok: c => (on(c) && cur(c)) || (open(c) && !!c.$('#libGrid .lb-card.sel[data-id="' + id + '"]')), label: o && o.label},
    {tap: '#libPlace', ok: c => on(c) && cur(c)}]; };

  L(2, 'dividir', 'Dividir divisões', 2, 'Paredes interiores que encostam sozinhas', 'dividir divisoes parede interior divisoria quartos corredor separar t', {
    shot: {dir: 'dentro'}, done: 'Uma parede que toca noutra divide a sala: cada divisão fica com o seu chão e a sua área.',
    seed: (K, m, h) => { h.room(m, 0, 0, 8.15, 5.15); h.floor(m, 'carvalho'); }, view: {box: [[0, 0, -5.2], [8.2, 0, 0]]},
    steps: [
      {say: 'Com *Parede*, liga a parede de trás à da frente.', do: [{tool: 'wall'}, {drag: [[3.5, 0, -5.15], [3.5, 0, 0]]}], check: c => c.rooms().length > 1 || (W(c).length > 4 ? 'Ainda não encosta dos dois lados: vai de parede a parede.' : false), good: 'Duas divisões.', hint: 'Em cima de uma parede aparece «encosta à parede».'},
      {say: 'Divide também a da esquerda, de lado a lado.', do: [{tool: 'wall'}, {drag: [[0, 0, -2.5], [3.5, 0, -2.5]]}], check: c => c.rooms().length > 2 || (c.edited() ? 'Vai da parede da esquerda até à parede nova.' : false), good: 'Três divisões.'},
      {say: 'Falta passar: toca na parede do meio e escolhe *Porta*.', do: [{tool: 'select'}, sel(c => (c.A.planMode ? [3.5, 2.7, -1.2] : [3.575, 1.4, -1.2]), {ok: c => c.sel().length > 0 || c.insts('portas').length > 0}), {tap: '.wcard.show [data-act=door]'}], view: {box: [[0, 0, -5.2], [8.2, 2.7, 0]], dir: 'dentro'},
        check: c => c.insts('portas').some(i => i.opening), good: 'Já se passa de um lado ao outro.'},
      {say: 'E uma porta entre as duas da esquerda.', do: [{tool: 'select'}, sel([1.7, 1.9, -2.425], {ok: c => c.sel().length > 0 || c.insts('portas').length > 1}), {tap: '.wcard.show [data-act=door]'}], check: c => c.insts('portas').filter(i => i.opening).length > 1, good: 'Três divisões, todas ligadas.'}
    ]});

  L(2, 'chao', 'Chão, rodapé e cor', 2, 'Os acabamentos de uma sala', 'chao soalho madeira azulejo rodape pintar cor tinta material acabamento pavimento parede', {
    done: 'O rodapé salta as portas. Se mudares a sala, volta a pô-lo.',
    seed: (K, m, h) => { h.room(m, 0, 0, 4.65, 3.65); h.open(m, 'porta-simples', [3.4, 0.075], [0, 1]); h.open(m, 'janela-batente-2', [2.3, -3.575], [0, 1]); }, view: {box: [[0, 0, -3.7], [4.7, 2.7, 0]], dir: 'dentro'},
    steps: [
      {say: 'Em *Chão*, escolhe *Carvalho* e toca no chão da sala.', do: [{tool: 'floor'}, {tap: '#matBar [data-mat=carvalho]', ok: c => !!c.$('#matBar [data-mat=carvalho].on')}, {pen: [2.3, 0, -2.4]}], check: c => c.m.f.some(f => f.mat && !f.w) || (c.m.f.some(f => f.mat) ? 'Isso foi uma parede. Anula e toca no chão.' : false), good: 'Soalho à escala.'},
      {say: 'Com *Rodapé*, toca outra vez no chão.', do: [{tool: 'skirt'}, {pen: [2.3, 0, -2.4]}], check: c => c.insts('skirting').length > 0, good: 'Deu a volta e parou na porta.'},
      {say: 'Com *Pintar*, escolhe uma cor e toca na parede do fundo.', do: [{tool: 'paint'}, {tap: c => c.$$('#palette button')[4], ok: c => c.$$('#palette button').findIndex(b => b.classList.contains('on')) === 4}, {pen: [0.9, 1.9, -3.575]}], check: c => { const n = JSON.stringify(c.m.f.map(f => f.c)) !== JSON.stringify(c.base.f.map(f => f.c)); return n && c.edited(); }, good: 'Só essa face mudou de cor.', hint: 'As cores aparecem por cima da doca.'}
    ]});

  L(2, 'mobilar', 'Mobilar', 2, 'Escolher, encostar e rodar', 'mobilar mobilia movel moveis sofa cama mesa colocar por encostar rodar sala', {
    done: 'Junto a uma parede, os móveis encostam e viram-se sozinhos para a sala.',
    seed: (K, m, h) => { h.path(m, [[0, 0], [0, -4], [5, -4], [5, 0]], false); h.poly(m, [[0.075, 0, 0.075], [4.925, 0, 0.075], [4.925, 0, -3.925], [0.075, 0, -3.925]]); h.floor(m, 'carvalho'); }, view: {box: [[0, 0, -4], [5, 2.7, 0]]},
    steps: [
      {say: 'Abre *Mobília* e escolhe um *sofá de 3 lugares*.', do: lib('sofas', 'sofa-3'), check: c => c.tool === 'place' && c.A.EXT.lib.cur.cat === 'sofas', good: 'Segue a caneta até escolheres o sítio.'},
      {start: 'place', say: 'Toca na *parede do fundo*: encosta sozinho.', do: [{pen: [2.5, 0.6, -3.925]}], check: c => { const i = c.insts('sofas')[0]; return i ? c.pos(i)[2] < -3 || 'Ficou a meio da sala. Anula e toca na parede.' : false; }, good: 'Costas na parede, virado para a sala.'},
      {say: 'Agora uma *mesa de centro*, à frente do sofá.', do: lib('mesas', 'mesa-centro').concat([{pen: [2.5, 0, -2]}]), check: c => c.insts('mesa-centro').length > 0, good: 'Assenta no chão.'},
      {say: 'Uma *planta* para o canto do fundo, à esquerda.', do: lib('decoracao', 'planta').concat([{pen: [0.55, 0, -3.3]}]), check: c => { const i = c.insts('planta')[0]; if (!i) return false; const p = c.pos(i); return (p[0] > 0 && p[0] < 1.6 && p[2] < -2.2 && p[2] > -4) || 'Ficou noutro sítio. Anula e toca no chão, junto ao canto.'; }, good: 'Junto ao canto, sem entrar nas paredes.'},
      {say: 'Com *Rodar*, dá um toque na mesa.', do: [{tool: 'rotate'}, {pen: c => { const p = c.pos(c.insts('mesa-centro')[0]); return [p[0], 0.38, p[2]]; }}], check: c => c.edited() && c.insts('mesa-centro').some(i => Math.abs(i.T[0]) < 0.1), good: '90° por toque.'}
    ]});

  L(2, 'editar', 'Editar um móvel', 2, 'Medidas, peças e materiais', 'editar movel medidas tamanho largura estante material madeira personalizar cor roupeiro', {
    done: 'Qualquer móvel do catálogo aceita as tuas medidas, até ao centímetro.',
    seed: (K, m, h) => { h.path(m, [[0, 0], [0, -3], [4.4, -3], [4.4, 0]], false); h.poly(m, [[0.075, 0, 0.075], [4.325, 0, 0.075], [4.325, 0, -2.925], [0.075, 0, -2.925]]); h.floor(m, 'madeira-clara'); h.item(m, 'estante', 2.2, -2.75); }, view: {box: [[0.4, 0, -3], [4, 2.4, 0]]},
    steps: [
      {say: 'Toca *duas vezes* na estante para a abrir.', do: [{tool: 'select'}, {dbl: [2.2, 1, -2.6], ok: c => c.fe(), label: 'toca 2×'}], check: c => c.fe(), good: 'O editor do móvel.'},
      {need: c => c.fe(), say: 'Muda a *largura* para `1,6`.', do: [{type: '1,6', in: () => [...document.querySelectorAll('.fe .fe-row')].filter(r => /Largura/.test(r.textContent)).map(r => r.querySelector('.fe-step .v') || r.querySelector('.fe-seg button.on')).find(Boolean)}], stay: true,
        check: c => { const d = c.feDims(); return !!d && !(window.MeasureKeypad && window.MeasureKeypad.isOpen()) && eq(d.w, 1.6, 0.011); }, good: 'As prateleiras ajustaram-se.'},
      {need: c => c.fe(), say: 'Em *Materiais*, escolhe *Nogueira*.', stay: true, do: [{tap: '.fe [data-tab=materiais]', ok: c => !!c.$('.fe [data-tab=materiais].on')}, {tap: () => [...document.querySelectorAll('.fe .fe-body button')].find(b => /^\s*Nogueira/i.test(b.textContent.trim()) || /Nogueira/.test(b.getAttribute('aria-label') || ''))}],
        check: c => c.feMat('nogueira'), good: 'Muda o corpo todo de uma vez.'},
      {need: c => c.fe(), say: 'Toca em *Concluir*.', do: [{tap: '#feDone'}], check: c => !c.fe() && c.insts().some(i => { const b = c.def(i).box; return eq(b[1][0] - b[0][0], 1.6, 0.011); }), good: 'A estante da casa ficou assim.'}
    ]});

  L(2, 'planta', 'Planta e áreas', 2, 'Nomes, metros quadrados e ajustes', 'planta area areas metros quadrados nome divisao quarto cozinha sala cima 2d legenda', {
    shot: {dir: 'dentro'}, done: 'Em Planta vês o nome e a área de cada divisão, sempre certos.',
    seed: (K, m, h) => { h.room(m, 0, 0, 7.15, 4.65); h.path(m, [[4, 0], [4, -4.65]], false); h.floor(m, 'carvalho'); h.open(m, 'porta-simples', [4.075, -1.4], [1, 0]); }, view: {box: [[-0.2, 0, -4.8], [7.3, 0, 0.2]]},
    steps: [
      {rail: true, start: 'select', say: 'Toca em *Planta*.', do: [{tap: '#planBtn, [data-seg-view=plan]', ok: c => c.A.planMode}], check: c => c.A.planMode, good: 'Cada divisão mostra a sua área.'},
      {say: 'Toca na área da *esquerda* e chama-lhe *Sala*.', do: [{tap: c => roomEl(c, 0), ok: c => c.vis(c.$('.wrn.show,#roomName.show,[class*=wrn].show')) || !!c.$('[data-n=Sala]') && c.vis(c.$('[data-n=Sala]'))}, {tap: '[data-n=Sala]'}], check: c => c.rooms().some(r => r.name === 'Sala') || (c.rooms().some(r => r.name) ? 'Escolhe Sala.' : false), good: 'O nome fica guardado no projeto.'},
      {say: 'A da direita é o *Quarto*.', do: [{tap: c => roomEl(c, 1), ok: c => !!c.$('[data-n=Quarto]') && c.vis(c.$('[data-n=Quarto]'))}, {tap: '[data-n=Quarto]'}], check: c => c.rooms().some(r => r.name === 'Quarto'), good: 'Duas divisões com nome.'},
      {say: 'Com *Mover*, arrasta a parede do meio: as áreas mudam logo.', do: [{tool: 'move'}, {drag: [[4, 2.7, -3], [3.2, 2.7, -3]]}], check: c => { const q = c.rooms().find(r => r.name === 'Quarto'), b = c.K.sw.rooms(c.base).find(r => r.name === 'Quarto'); return !!(q && b && Math.abs(q.area - b.area) > 0.4); }, good: 'O que uma perde, a outra ganha.'},
      {rail: true, say: 'Volta ao *3D*.', do: [{tap: '#v3dBtn, [data-seg-view=iso]', ok: c => !c.A.planMode}], check: c => !c.A.planMode, good: 'A porta foi com a parede.', view: {box: [[0, 0, -4.7], [7.2, 2.7, 0]], dir: 'dentro'}}
    ]});
  const roomEl = (c, i) => c.$$('#wallOv .wroom:not(.off)').sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[i];

  L(2, 'guardar', 'Guardar, versões e exportar', 2, 'Experimentar sem medo de estragar', 'guardar versao versoes exportar imagem ficheiro partilhar recuperar voltar atras historico skretch png obj', {
    menu: true, done: 'O desenho guarda-se sozinho. As versões são para quando queres poder voltar atrás.', seed: casa, view: {box: [[0, 0, -4.2], [5.2, 2.7, 0]]},
    steps: [
      {say: 'No menu do projeto, escolhe *Guardar versão*.', do: [{tap: '#menu', ok: c => c.vis(c.$('#menuSheet.show')) || !!c.$('.pj-scrim')}, {tap: '#mSaveV', ok: c => !!c.$('.pj-scrim')}, {tap: '.pj-scrim .pj-btn.pri'}], check: c => c.versions().some(v => v.kind === 'named'), good: 'Um ponto a que podes voltar.', hint: 'O menu é a seta ao lado do nome, em cima.'},
      {say: 'Agora estraga à vontade: *apaga* o sofá.', do: [{tool: 'erase'}, {pen: [2.6, 0.75, -3.3]}], check: c => c.insts('sofa-3').length === 0 || (c.edited() ? 'Isso não era o sofá. Tudo bem: apaga-o também.' : false), good: 'Já não está. E agora?'},
      {say: 'Volta ao menu, abre *Versões* e escolhe a tua.', do: [{tap: '#menu', ok: c => c.vis(c.$('#menuSheet.show')) || !!c.$('.pj-vr')}, {tap: '#mVersions', ok: c => !!c.$('.pj-vr')}, {tap: '.pj-vr.k-named', ok: c => !!c.$('.pj-vr.k-named.on')}], stay: true, check: c => !!c.$('.pj-vr.k-named.on'), good: 'Vês como estava antes de mudares.'},
      {need: c => !!c.$('.pj-scrim'), say: 'Toca em *Restaurar* e confirma.', do: [{tap: () => [...document.querySelectorAll('.pj-scrim:not(.dlg) .pj-btn.pri')].find(b => /Restaurar/.test(b.textContent)), ok: c => !!c.$('.pj-scrim.dlg')}, {tap: '.pj-scrim.dlg .pj-btn.pri'}], check: c => c.insts('sofa-3').length > 0 && !c.$('.pj-scrim'), good: 'O sofá voltou.'},
      {say: 'Para partilhar: no menu, abre *Modelo 3D* e vê os formatos.', do: [{tap: '#menu', ok: c => c.vis(c.$('#menuSheet.show')) || !!c.$('.pj-fmt')}, {tap: '#mExp3d', ok: c => !!c.$('.pj-fmt')}], check: c => !!c.$('.pj-fmt'), good: 'Projeto, imagem ou 3D: escolhes no fim.'}
    ]});

  /* ==================================================================== NÍVEL 3 — Desenho livre */
  L(3, 'linha', 'Linhas que viram faces', 2, 'Fechar um contorno e dividi-lo', 'linha face fechar contorno desenhar forma poligono superficie nao fecha buraco', {
    done: 'Um contorno fechado no mesmo plano vira face. Uma linha de ponta a ponta divide-a.',
    view: {box: [[0, 0, -2], [3, 0, 0]]},
    steps: [
      {say: 'Com a *Linha*, toca nos quatro cantos e volta ao primeiro.', do: [{tool: 'line'}, {pen: [0, 0, 0], ok: c => !!c.st || c.freshEdges().length > 0}, {pen: [3, 0, 0], ok: c => c.freshEdges().length > 0}, {pen: [3, 0, -2], ok: c => c.freshEdges().length > 1}, {pen: [0, 0, -2], ok: c => c.freshEdges().length > 2}, {pen: [0, 0, 0], label: 'fecha aqui'}],
        check: c => c.faces().length > 0 || (c.edges().length > 3 ? 'O contorno ainda está aberto: acaba no ponto onde começaste.' : false), good: 'Fechou: nasceu uma face.', hint: 'Cada toque acrescenta uma linha. A face aparece quando tocas no primeiro canto.'},
      {say: 'Esta forma não tem face: *falta um bocado*. Une as duas pontas.', view: {box: [[4, 0, -2], [6.4, 0, 0]]},
        setup: c => { const P = [[4.8, 0, 0], [4, 0, 0], [4, 0, -2], [6.4, 0, -2], [6.4, 0, 0], [5.6, 0, 0]]; c.K.addLines(c.m, P, false, {hint: [0, 1, 0]}); },
        do: [{tool: 'line'}, {pen: [4.8, 0, 0], ok: c => !!c.st}, {pen: [5.6, 0, 0]}],
        check: c => c.faces().length > (c.base.f || []).length || (c.freshEdges().length ? 'Ainda há um intervalo. Começa e acaba em cima dos pontos verdes.' : false), good: 'Sem intervalos, a face aparece.', hint: 'Quando a caneta está mesmo na ponta, aparece um ponto verde.'},
      {say: 'Divide a face: liga o *meio* de um lado ao meio do outro.', do: [{tool: 'line'}, {pen: [5.2, 0, 0], ok: c => !!c.st, label: 'ponto azul: meio'}, {pen: [5.2, 0, -2]}],
        check: c => c.faces().length >= (c.base.f || []).length + 1 || (c.freshEdges().length ? 'A linha tem de ir de um lado ao outro da face.' : false), good: 'Duas faces independentes.', hint: 'O ponto azul marca o meio de uma linha.'}
    ]});

  L(3, 'puxar', 'Retângulo e Puxar', 2, 'De uma face a um volume', 'retangulo puxar volume altura extrudir push pull caixa bloco degrau escada furo', {
    done: 'Retângulo e Puxar fazem quase tudo: blocos, degraus, muros e rebaixos.',
    view: {box: [[0, 0, -2], [3, 0.9, 0]], dir: 'baixo'},
    steps: [
      {say: 'Desenha um retângulo no chão: arrasta de canto a canto.', do: [{tool: 'rect'}, {drag: [[0, 0, 0], [2.75, 0, -1.75]]}],
        check: c => c.faces(horiz).some(f => area(f.P) > 1) || (c.faces().length ? 'Ficou muito pequeno: arrasta até ao canto oposto.' : false), good: 'Uma face no chão.', hint: 'Carrega num canto, arrasta na diagonal e larga.'},
      {say: 'Dá-lhe a medida certa: escreve `3;2`.', do: [{type: '3;2', ok: c => c.faces(horiz).some(f => eq(area(f.P), 6))}],
        check: c => c.faces(horiz).some(f => (eq(span(f.P, 0), 3) && eq(span(f.P, 2), 2)) || (eq(span(f.P, 0), 2) && eq(span(f.P, 2), 3))) || 'Largura, ponto e vírgula, fundo: 3;2.', good: 'Exatamente 3 × 2 m.', hint: 'Logo depois de desenhar, a caixa das medidas corrige o que acabaste de fazer.'},
      {say: '*Puxa* a face para cima.', do: [{tool: 'push'}, {drag: [[1.5, 0, -1], [1.5, 0.6, -1]]}],
        check: c => topY(c) > 0.05 || (c.m.v.some(p => p[1] < -0.05) ? 'Foi para baixo do chão. Anula e puxa para cima.' : false), good: 'Já tem volume.'},
      {say: 'Escreve a altura: `0,45`.', do: [{type: '0,45', ok: c => eq(topY(c), 0.45)}], check: c => c.len(topY(c), 0.45, 'A altura'), good: '45 cm certos.'},
      {say: 'Desenha um retângulo *em cima* do bloco, até ao canto do fundo.', do: [{tool: 'rect'}, {drag: [[1.5, 0.45, 0], [3, 0.45, -2]]}],
        check: c => c.faces(f => horiz(f) && f.P.every(p => eq(p[1], 0.45))).length > 1 || (c.faces().length > c.base.f.length ? 'Tem de ficar em cima do bloco, encostado aos lados.' : false), good: 'O topo ficou dividido em dois.', hint: 'Começa em cima da aresta da frente, a meio: aparece um ponto azul.'},
      {say: 'Puxa essa metade até aos `0,45`: nasce um degrau.', do: [{tool: 'push'}, {drag: [[2.25, 0.45, -1], [2.25, 0.9, -1]], ok: c => topY(c) > 0.5}, {type: '0,45', ok: c => eq(topY(c), 0.9)}],
        check: c => topY(c) < 0.5 ? (c.m.v.length !== c.base.v.length ? 'Puxa para cima, não para baixo.' : false) : c.len(topY(c) - 0.45, 0.45, 'O degrau'), good: 'Dois degraus de 45 cm.'}
    ]});

  L(3, 'eixos', 'Eixos e bloqueios', 2, 'Linhas sempre direitas, mesmo no ar', 'eixo bloquear direito vertical altura x y z vermelho verde azul prender', {
    done: 'Com um eixo bloqueado, a linha não foge: podes tocar em qualquer lado.',
    view: {box: [[0, 0, -0.4], [3, 2.4, 0.4]], dir: 'frente'},
    steps: [
      {say: 'Começa uma linha e bloqueia o *eixo X*, o vermelho.', do: [{tool: 'line'}, {pen: [0, 0, 0], ok: c => !!c.st}, {tap: '#locks [data-lock="0"]', ok: c => !!(c.A.lock && c.A.lock.axis === 0)}], live: true, stay: true,
        check: c => !!(c.st && c.st.kind === 'line' && c.A.lock && c.A.lock.axis === 0), good: 'Agora só anda para os lados.', hint: 'Os botões X, Y e Z aparecem por baixo quando a Linha está escolhida.'},
      {need: c => !!c.st || c.edited(), say: 'Toca longe da linha vermelha: ela fica direita *na mesma*.', do: [{pen: [3, 0.9, 0]}], live: true, stay: true,
        check: c => { const e = c.freshEdges()[0]; if (!e) return false; if (!eq(e.a[1], e.b[1]) || !eq(e.a[2], e.b[2])) return 'Saiu torta: bloqueia o X antes de tocar.'; return e.len > 1 ? {ok: true, live: true} : 'Muito curta: toca mais à direita.'; }, good: 'Seguiu o eixo, não a caneta.'},
      {need: c => !!c.st || c.edited(), say: 'Bloqueia o *eixo Z*, o azul, e toca mais acima.', do: [{tap: '#locks [data-lock="2"]', ok: c => !!(c.A.lock && c.A.lock.axis === 2) || c.freshEdges().length > 0}, {pen: c => [last(c)[0], 2.4, 0]}], live: true, stay: true,
        check: c => { const e = c.freshEdges()[0]; if (!e) return false; if (!eq(e.a[0], e.b[0]) || !eq(e.a[2], e.b[2])) return 'Esta linha não ficou em pé: bloqueia o Z antes de tocar.'; return topY(c) > 0.8 ? {ok: true, live: true} : 'Toca mais acima.'; }, good: 'Uma linha em pé.'},
      {need: c => !!c.st || c.edited(), say: 'Outra vez o *X*, e toca no ponto onde começaste: a linha pára *por cima* dele.', do: [{tap: '#locks [data-lock="0"]', ok: c => !!(c.A.lock && c.A.lock.axis === 0) || c.freshEdges().length > 0}, {pen: [0, 0, 0]}], live: true, stay: true,
        check: c => { const e = c.freshEdges()[0]; if (!e) return false; const t = topY(c); return edgeAt(c, [Math.max(e.a[0], e.b[0]), t, 0], [0, t, 0]) ? {ok: true, live: true} : 'Não parou por cima do primeiro ponto: toca mesmo em cima dele.'; }, good: 'Alinhada sem medir.'},
      {say: 'Fecha a forma: toca no primeiro ponto.', do: [{tool: 'line'}, {pen: c => [0, topY(c), 0], ok: c => !!c.st || c.freshEdges().length > 0}, {pen: [0, 0, 0], label: 'fecha aqui'}],
        check: c => c.faces(vert).length > 0 || (c.freshEdges().length ? 'Ainda não fechou: acaba em cima do primeiro ponto.' : false), good: 'Uma face em pé, desenhada no ar.'}
    ]});
  const last = c => (c.st && c.st.last) || c.m.v[c.m.v.length - 1] || [3, 0, 0];

  L(3, 'guias', 'Medir e guias', 2, 'Linhas de apoio à distância exata', 'medir fita metrica guia distancia linha apoio cota marcar tracejado', {
    done: 'As guias são só apoio: apagam-se todas no menu do projeto.',
    seed: (K, m, h) => h.box(m, 0, 0, 4, 0.2, 2.4), view: {box: [[0, 0, -0.2], [4, 2.4, 0]], dir: 'frente'},
    steps: [
      {say: 'Com *Medir*, toca na aresta de baixo e leva a guia até `1` metro de altura.', do: [{tool: 'tape'}, {drag: [[1.3, 0, 0], [1.3, 1, 0]]}],
        check: c => { const g = (c.m.g || []).filter(x => x.d && Math.abs(x.d[0]) > 0.9); if (!g.length) return (c.m.g || []).length ? 'Isso é um ponto. Começa em cima da aresta de baixo.' : false; const x = g[g.length - 1]; return eq(x.p[1], 1, 0.0051) || 'A guia ficou a ' + c.m2(x.p[1]) + ' m. Anula e tenta a 1,00.'; }, good: 'Guia a 1 m do chão.', hint: 'Afasta a caneta para cima: a etiqueta mostra a distância.'},
      {say: 'Agora da aresta da esquerda, `1` metro para dentro.', do: [{tool: 'tape'}, {pen: [0, 1.7, 0], ok: c => !!c.st || c.m.g.length > c.base.g.length}, {pen: [1, 1.7, 0]}],
        check: c => { const g = c.m.g.filter(x => x.d && Math.abs(x.d[1]) > 0.9); if (!g.length) return c.m.g.length > c.base.g.length ? 'Começa na aresta em pé, à esquerda.' : false; const x = g[g.length - 1]; return eq(x.p[0], 1, 0.0051) || 'A guia ficou a ' + c.m2(x.p[0]) + ' m. Anula e tenta a 1,00.'; }, good: 'As duas guias cruzam-se.'},
      {say: 'Desenha um retângulo a começar no *cruzamento* das guias.', do: [{tool: 'rect'}, {drag: [[1, 1, 0], [2.5, 2, 0]]}],
        check: c => { const f = c.faces(x => vert(x) && x.P.every(p => eq(p[2], 0)) && x.P.length === 4 && span(x.P, 0) < 3.5 && x.P.some(p => at(p, [1, 1, 0]))); return f.length > 0 || (c.m.f.length > c.base.f.length ? 'Não começou no cruzamento das guias.' : false); }, good: 'Encaixou no sítio certo.', hint: 'No cruzamento aparece «Interseção» junto da caneta.'},
      {say: 'Empurra-o para dentro até *atravessar*: abre um vão.', do: [{tool: 'push'}, {drag: [[1.7, 1.5, 0], [1.7, 1.5, -0.2]]}],
        view: {box: [[0.9, 0.8, -0.3], [2.6, 2.1, 0]], dir: 'lado'},
        check: c => c.faces(f => f.f.h && f.f.h.length && Math.abs(f.n[2]) > 0.9).length > 1 || (c.m.f.length !== c.base.f.length ? 'Ainda não atravessou. Empurra até dizer «atravessa a parede».' : false), good: 'Vão aberto de lado a lado.'}
    ]});

  L(3, 'contorno', 'Contorno', 1, 'Uma faixa paralela à volta de uma face', 'contorno offset paralelo faixa muro espessura borda moldura floreira tanque', {
    done: 'Contorno mais Puxar: muros, molduras, floreiras e tanques em dois gestos.',
    seed: (K, m, h) => h.poly(m, [[0, 0, 0], [4, 0, 0], [4, 0, -2.6], [0, 0, -2.6]]), view: {box: [[0, 0, -2.6], [4, 0.8, 0]]},
    steps: [
      {say: 'Escolhe *Contorno*, toca na face e afasta da borda.', do: [{tool: 'offset'}, {drag: [[2, 0, -0.05], [2, 0, -0.3]]}],
        check: c => c.faces(horiz).length > 1 || false, good: 'Uma faixa à volta toda.', hint: 'Carrega perto da borda e arrasta para dentro.'},
      {say: 'Escreve a largura da faixa: `0,2`.', do: [{type: '0,2', ok: c => c.faces(horiz).some(f => eq(span(f.P, 0), 3.6))}],
        check: c => { const f = c.faces(horiz).map(x => span(x.P, 0)).sort((a, b) => a - b)[0]; return c.len((4 - f) / 2, 0.2, 'A faixa'); }, good: '20 cm em todos os lados.'},
      {say: 'Puxa só a faixa para cima, `0,6`.', do: [{tool: 'push'}, {drag: [[2, 0, -0.1], [2, 0.6, -0.1]], ok: c => topY(c) > 0.05}, {type: '0,6', ok: c => eq(topY(c), 0.6)}],
        check: c => { const t = topY(c); if (t < 0.05) return false; const inner = c.faces(f => horiz(f) && eq(f.P[0][1], t) && !(f.f.h && f.f.h.length)); if (inner.length) return 'Subiu o meio. Anula e puxa pela faixa da borda.'; return c.len(t, 0.6, 'O murete'); }, good: 'Uma floreira com fundo.'}
    ]});

  L(3, 'mover', 'Mover, rodar e copiar', 2, 'Pôr cada coisa no sítio exato', 'mover deslocar copiar duplicar rodar girar arrastar distancia cadeira mesa', {
    done: 'Depois de mover, a medida escrita corrige o último movimento.',
    seed: (K, m, h) => { h.item(m, 'mesa-centro', 1.8, -1.2); h.item(m, 'poltrona', 0, 0.3); }, view: {box: [[-0.5, 0, -2.9], [2.7, 0.9, 0.8]]},
    steps: [
      {say: 'Com *Mover*, arrasta a poltrona até à frente da mesa.', do: [{tool: 'move'}, {drag: [[0, 0.45, 0.3], [1.5, 0.45, 0.3]]}],
        check: c => { const p = c.pos(c.insts('poltrona')[0]); return p[0] > 0.9 || (Math.hypot(p[0], p[2] - 0.3) > 0.05 ? 'Leva-a mais para a direita, na direção vermelha.' : false); }, good: 'Segue os eixos sozinha.'},
      {say: 'Escreve a distância certa: `1,8`.', do: [{type: '1,8'}], check: c => { const p = c.pos(c.insts('poltrona')[0]); return c.len(Math.hypot(p[0], p[2] - 0.3), 1.8, 'O movimento'); }, good: '1,80 m certos.', hint: 'A medida escrita corrige sempre o último movimento.'},
      {say: 'Escolhe *Selecionar*, toca na poltrona e *duplica-a*.', do: [{tool: 'select'}, {pen: c => { const p = c.pos(c.insts('poltrona')[0]); return [p[0], 0.45, p[2]]; }, ok: c => c.selected().length > 0 || c.insts('poltrona').length > 1}, {tap: '#instCopy'}],
        check: c => c.insts('poltrona').length > 1, good: 'Duas poltronas iguais.', hint: 'Ao tocar na poltrona aparece um menu junto dela, com Duplicar.'},
      {say: 'Arrasta a cópia para o *outro lado* da mesa.', enter: () => window.SkretchFeatures.clearSel(), do: [{tool: 'move'}, {drag: c => { const i = c.insts('poltrona'), p = c.pos(i[i.length - 1]); return [[p[0], 0.45, p[2]], [p[0], 0.45, -2.4]]; }}],
        check: c => c.insts('poltrona').some(i => c.pos(i)[2] < -1.9) || (c.edited() ? 'Leva-a para trás da mesa, na direção verde.' : false), good: 'Já está virada para a mesa.'},
      {enter: () => window.SkretchFeatures.clearSel(), say: '*Roda* a da frente: cada toque são 90°. Vira-a para a mesa.', do: [{tool: 'rotate'}, {pen: c => { const p = c.pos(front(c)); return [p[0], 0.45, p[2]]; }, ok: () => false}],
        check: c => front(c).T[10] < -0.9 || (c.edited() ? 'Mais um toque.' : false), good: 'Frente a frente.'}
    ]});
  const front = c => c.insts('poltrona').slice().sort((a, b) => b.T[14] - a.T[14])[0];

  /* ==================================================================== NÍVEL 4 — À medida */
  const sala = (K, m, h) => { h.path(m, [[0, 0], [0, -3.4], [3.75, -3.4], [3.75, 0]], false); h.poly(m, [[0.075, 0, 0.075], [3.675, 0, 0.075], [3.675, 0, -3.325], [0.075, 0, -3.325]]); h.floor(m, 'mosaico-cinza'); };
  const runs = (c, t) => c.insts().filter(i => { const d = c.def(i); return d && d.run && d.run.type === t; });
  const mods = c => { const s = c.rb(); return s && s.spec.runs[s.ri] ? s.spec.runs[s.ri].modules : []; };
  const pickWall = (t, n) => [{tool: 'select'}, sel([1.9, 1.5, -3.325], {ok: c => c.sel().length > 0 || !!c.rb()}), {tap: '.wcard.show [data-act=more]', ok: c => !!c.rb() || !!c.$('.wcard.show [data-act="b:' + t + '"]')}, {tap: '.wcard.show [data-act="b:' + t + '"]', ok: c => !!c.rb()}];

  L(4, 'cozinha', 'Cozinha por módulos', 3, 'Uma parede cheia, sem folgas', 'cozinha modulos armarios bancada lava loica forno placa frigorifico movel', {
    done: 'A soma dos módulos bate sempre com a parede: o remate acerta o que falta.', seed: sala, view: {box: [[0, 0, -3.4], [3.75, 2.7, 0]]},
    steps: [
      {say: 'Toca na parede do fundo e, em *Mais*, escolhe *Cozinha aqui*.', do: pickWall('cozinha'), stay: true, check: c => !!c.rb() && c.rb().type === 'cozinha', good: 'Já traz uma proposta à medida da parede.'},
      {need: c => !!c.rb(), say: 'Em *Módulos*, toca no segundo armário.', stay: true, do: [{tap: '#rb [data-step=modulos].rb-step', ok: c => c.rb() && c.rb().step === 'modulos'}, {tap: '#rb [data-mod="1"]', ok: c => c.rb().sel === 1}], check: c => { const s = c.rb(); return !!s && s.step === 'modulos' && s.sel === 1; }, good: 'Largura e conteúdo mudam por baixo.'},
      {need: c => !!c.rb(), say: 'Troca-o por *gavetas*.', stay: true, do: [{tap: () => document.querySelector('#rb [data-swap="gav-3"]') || document.querySelector('#rb [data-swap="gav-4"]')}], check: c => /^gav/.test((mods(c)[1] || {}).type || '') && c.nowMs() > 400, good: 'Três gavetas no lugar da porta.', hint: 'Desce um pouco na folha: está em «Trocar por».'},
      {need: c => !!c.rb(), say: 'Em *Acabamentos*, abre *Frentes* e escolhe uma madeira.', stay: true, do: [{tap: '#rb [data-step=acab].rb-step', ok: c => c.rb() && c.rb().step === 'acab'}, {tap: '#rb [data-expand=frentes]', ok: c => c.rb() && c.rb().expand === 'frentes'}, {tap: '#rb [data-mat="frentes:nogueira"]'}], check: c => { const s = c.rb(), f = s && s.spec.slots.frentes; return !!f && /carvalho|nogueira|pinho/.test(f.mat); }, good: 'Todas as portas de uma vez.'},
      {need: c => !!c.rb(), say: 'Está boa: toca em *Concluir*.', do: [{tap: '#rbDone'}], check: c => runs(c, 'cozinha').length > 0, good: 'Se a parede mudar, a cozinha volta a calcular-se.'}
    ]});

  L(4, 'roupeiro', 'Roupeiro e interior', 2, 'Corpos, gavetas, varão e portas de correr', 'roupeiro armario roupa interior gavetas cabides varao portas correr quarto embutido', {
    done: 'Para mudar mais tarde, toca no roupeiro e em Editar roupeiro.', seed: (K, m, h) => { sala(K, m, h); h.floor(m, 'carvalho'); }, view: {box: [[0, 0, -3.4], [3.75, 2.7, 0]]},
    steps: [
      {say: 'Toca na parede do fundo e, em *Mais*, escolhe *Roupeiro aqui*.', do: pickWall('roupeiro'), stay: true, check: c => !!c.rb() && c.rb().type === 'roupeiro', good: 'De parede a parede.'},
      {need: c => !!c.rb(), say: 'Em *Corpos*, toca no primeiro corpo.', stay: true, do: [{tap: '#rb [data-step=modulos].rb-step', ok: c => c.rb() && c.rb().step === 'modulos'}, {tap: '#rb [data-mod="0"]'}], check: c => { const s = c.rb(); return !!s && s.step === 'modulos' && s.sel === 0 && c.nowMs() > 500; }, good: 'As portas escondem-se para veres o interior.'},
      {need: c => !!c.rb(), say: 'Escolhe *Gavetas* para esse corpo.', stay: true, do: [{tap: '#rb [data-int=gavetas]'}], check: c => (mods(c)[0] || {}).int === 'gavetas', good: 'Gavetas em baixo, prateleiras por cima.'},
      {need: c => !!c.rb(), say: 'Em *Acabamentos*, muda para portas *de correr*.', stay: true, do: [{tap: '#rb [data-step=acab].rb-step', ok: c => c.rb() && c.rb().step === 'acab'}, {tap: '#rb [data-auto=portas][data-v=correr]'}], check: c => { const s = c.rb(); return !!s && s.spec.auto.portas === 'correr'; }, good: 'Boas para quartos estreitos.'},
      {need: c => !!c.rb(), say: 'Toca em *Concluir*.', do: [{tap: '#rbDone'}], check: c => runs(c, 'roupeiro').length > 0, good: 'Um roupeiro à medida.'}
    ]});

  L(4, 'criar', 'Criar um móvel teu', 3, 'Do desenho ao teu catálogo', 'criar movel meu proprio inventar banco desenhar tornar guardar catalogo meus moveis', {
    done: 'Fica em «Os meus móveis», pronto a pôr em qualquer projeto.', view: {box: [[0, 0, -0.6], [1.5, 0.6, 0]], dir: 'baixo'},
    steps: [
      {say: 'Um banco: desenha a base e escreve `1,2;0,4`.', do: [{tool: 'rect'}, {drag: [[0, 0, 0], [1, 0, -0.5]], ok: c => c.faces().length > 0}, {type: '1,2;0,4'}], check: c => { const f = c.faces(horiz)[0]; if (!f) return false; const a = [span(f.P, 0), span(f.P, 2)].sort((x, y) => y - x); return (eq(a[0], 1.2) && eq(a[1], 0.4)) || (c.edited() ? 'Tem ' + c.m2(a[0]) + ' × ' + c.m2(a[1]) + ' m. Escreve 1,2;0,4.' : false); }, good: '1,20 × 0,40 m.'},
      {say: '*Puxa* a base até `0,45` de altura.', do: [{tool: 'push'}, {drag: [[0.6, 0, -0.2], [0.6, 0.4, -0.2]], ok: c => topY(c) > 0.05}, {type: '0,45', ok: c => eq(topY(c), 0.45)}], check: c => (topY(c) < 0.05 ? false : c.len(topY(c), 0.45, 'O banco')), good: 'À altura de sentar.'},
      {say: 'Seleciona uma face e toca em *Ligadas*: apanha o banco todo.', do: [{tool: 'select'}, {pen: [0.6, 0.45, -0.2], ok: c => c.A.sel.f.size > 0}, {tap: '#mfPillAll'}], stay: true, check: c => c.A.sel.f.size >= 6, good: 'Seis faces, um objeto.'},
      {need: c => c.A.sel.f.size >= 6 || !!c.$('#mfMakeOk'), say: 'Toca em *Tornar móvel* e confirma.', do: [{tap: '#mfPillMake', ok: c => !!c.$('#mfMakeOk')}, {tap: '#mfMakeOk'}], check: c => c.insts().some(i => c.def(i).my), good: 'Já está no teu catálogo.'},
      {say: 'Põe outro ao lado: *Mobília*, *Os meus móveis*.', do: [{tap: '#tools [data-tool=library]', ok: c => c.tool === 'place' || c.vis(c.$('#libSheet.show'))}, {tap: '#libCats [data-mode=meus]', ok: c => c.tool === 'place' || !!c.$('#libCats [data-mode=meus].on')}, {tap: () => document.querySelector('#libGrid .mf-card [data-item^="u:"], #libGrid [data-item^="u:"], #libGrid [data-my]'), ok: c => c.tool === 'place' || /^u:/.test((c.A.EXT.lib.cur || {}).id || '')}, {tap: '#libPlace', ok: c => c.tool === 'place'}, {pen: [0.6, 0, -1.2]}], view: {box: [[0, 0, -1.6], [1.4, 0.6, 0.2]]},
        check: c => c.insts().filter(i => c.def(i).my).length > 1, good: 'Usa-o as vezes que quiseres.'}
    ]});

  L(4, 'separar', 'Separar em desenho', 2, 'Mudar a forma de um móvel à mão', 'separar desagrupar explodir pecas geometria mudar forma movel prateleira', {
    done: 'Separado, o móvel deixa de ter medidas editáveis. Guarda uma cópia se precisares dele inteiro.',
    seed: (K, m, h) => h.item(m, 'estante', 0.6, -0.2), view: {box: [[-0.1, 0, -0.5], [1.4, 2, 0.4]], dir: 'frente'},
    steps: [
      {say: 'Toca na estante e abre *Mais*.', do: [{tool: 'select'}, {pen: [0.6, 1, 0], ok: c => c.selected().length > 0}, {tap: '#instMoreBtn', ok: c => c.vis(c.$('#instMore'))}], check: c => c.vis(c.$('#instSeparate')), stay: true, good: 'As ações menos usadas estão aqui.'},
      {need: c => c.vis(c.$('#instSeparate')) || !!c.$('#mfSepOk'), say: 'Escolhe *Separar em desenho* e confirma *Em peças*.', do: [{tap: '#instSeparate', ok: c => !!c.$('#mfSepOk')}, {tap: '#mfSepOk'}], check: c => c.insts().length > 3, good: 'Cada tábua é agora uma peça.'},
      {say: 'Com *Apagar*, tira uma *prateleira*.', enter: () => window.SkretchFeatures.clearSel(), do: [{tool: 'erase'}, {pen: c => shelf(c)}], check: c => c.insts().length < (c.base.inst || []).length, good: 'O resto não mexe.'},
      {say: 'Tira mais uma: fica espaço para uma televisão.', do: [{tool: 'erase'}, {pen: c => shelf(c)}], check: c => c.insts().length < (c.base.inst || []).length, good: 'Uma estante que não existia no catálogo.'}
    ]});
  // centro da frente de uma prateleira interior que se veja
  const shelf = c => { const L = c.insts().map(i => { const b = c.def(i).box, P = [0, 1].map(k => new c.THREE.Vector3(...b[k]).applyMatrix4(new c.THREE.Matrix4().fromArray(i.T))); const lo = P.map(p => p.toArray()), min = [0, 1, 2].map(k => Math.min(lo[0][k], lo[1][k])), max = [0, 1, 2].map(k => Math.max(lo[0][k], lo[1][k])); return {min, max}; }).filter(b => b.max[1] - b.min[1] < 0.06 && b.min[1] > 0.5 && b.max[1] < 1.85 && b.max[0] - b.min[0] > 0.3).sort((a, b) => Math.abs(a.min[1] - 1.05) - Math.abs(b.min[1] - 1.05)); const b = L[0]; return b ? [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.max[2]] : null; };

  /* ---- rua e jardim (v0.6) ---- */
  const SS = () => window.SkretchSite, sheetOn = c => c.vis(c.$('#siteSheet.show')), site = c => c.m.site || {surfaces: [], runs: [], pools: []}, mode = k => !!(SS().mode && SS().mode.k === k), c5 = () => mode('gate') && SS().mode.type === 'pedonal';
  const go = (card, on, tool) => [{tap: '#tools [data-tool=site]', ok: c => c.tool === 'site' || sheetOn(c) || on(c)}, {tap: '[data-ss=sheet]', ok: c => sheetOn(c) || on(c)}, {tap: '[data-go="' + card + '"]', ok: on}].filter((g, i) => i !== 1 || tool);
  const moradia = (K, m, h) => { h.room(m, -4, 3, 8, 6, {}); h.floor(m, 'carvalho'); h.open(m, 'porta-entrada', [1, 3.075], [0, 1]); h.open(m, 'janela-batente-2', [-2, 3.075], [0, 1]); };
  L(4, 'terreno', 'Terreno e muro', 3, 'O lote da casa, com muro e porta para a rua', 'terreno lote muro vedacao portao porta rua exterior relva grade pavimento', {
    done: 'Se empurrares uma parede, a relva recorta-se outra vez sozinha.', seed: moradia, view: {box: [[-7.5, 0, -5], [7.5, 2.7, 13]]},
    steps: [
      {say: 'Abre *Rua* e escolhe *Terreno*.', do: go('plot', () => mode('plot')), check: () => mode('plot'), good: 'Podes desenhá-lo ou escrever as medidas.'},
      {say: 'Em *Medidas*, escolhe `15 × 25`.', do: go('plot', c => mode('plot') || !!site(c).plot).concat([{tap: '[data-ss=dims]', ok: c => !!c.$('#sitePop') || !!site(c).plot}, {tap: '[data-wd="15,25"]', ok: c => !!site(c).plot}]), check: c => { const p = site(c).plot; return p ? c.near(area(p.poly.map(q => [q[0], 0, q[1]])), 375, 1) || 'Ficou com outra medida. Anula e escolhe 15 × 25.' : false; }, good: 'Fica à volta da casa, que se recorta sozinha.', hint: 'Também podes arrastar no chão de um canto ao outro.'},
      {say: 'Agora o muro: *Mais* e *Muro com grade*.', do: go('run:grade', () => mode('run'), 1), check: () => mode('run'), good: 'Desenha-se como uma parede.'},
      {say: 'Toca nos dois cantos da *frente* e em *Concluir*.', view: {box: [[-7.5, 0, 3], [7.5, 1.5, 13]]}, do: go('run:grade', c => mode('run') || site(c).runs.length > 0).concat([{pen: [-7.5, 0, 12.5], ok: c => !!c.st || site(c).runs.length > 0}, {pen: [7.5, 0, 12.5], ok: c => site(c).runs.length > 0}, {tap: '#doneBtn', ok: c => c.idle}]), check: c => { const r = site(c).runs[0]; if (!r || !c.idle) return false; const l = c.K.site.runInfo(r).len; return l > 14 || 'Ficou curto. Continua da ponta até ao outro canto.'; }, good: 'Encaixa nos cantos do terreno.'},
      {say: 'Escolhe *Porta* e toca no muro, em frente da entrada.', do: go('gate:pedonal', () => c5() || !!SS().mode).slice(0, 2).concat([{tap: '[data-ss="g:pedonal"]', ok: c5}, {pen: [1, 0.3, 12.5]}]), check: c => site(c).runs.some(r => r.gates.length > 0), good: 'O muro abre-se e ganha pilares.', hint: 'Toca mesmo em cima do muro.'}
    ]});
  L(4, 'jardim', 'Jardim e piscina', 3, 'Água, árvores e um jardim completo num toque', 'jardim piscina arvore arvores oliveira relva plantas flores exterior pronto', {
    done: 'O jardim pronto é um ponto de partida: cada peça muda-se como as outras.', view: {box: [[-9, 0, -11], [9, 2.7, 9]]},
    seed: (K, m, h) => { moradia(K, m, h); K.site.setPlot(m, [[-9, 8], [9, 8], [9, -11], [-9, -11]]); K.site.addSurface(m, [[0.2, 8], [1.8, 8], [1.8, 3], [0.2, 3]], 'calcada'); },
    steps: [
      {say: 'Abre *Rua* e escolhe *Piscina*.', do: go('pool:ret', () => mode('pool')), check: () => mode('pool'), good: 'Há também em L e de forma livre.'},
      {say: 'Arrasta de um canto ao outro, *atrás da casa*.', view: {box: [[-9, 0, -11], [9, 0, -3]], dir: 'alto'}, do: go('pool:ret', c => mode('pool') || site(c).pools.length > 0).concat([{drag: [[-4, 0, -5.5], [3, 0, -9]]}]), check: c => { const p = site(c).pools[0]; return p ? c.K.site.poolInfo(p).area > 8 || 'Ficou pequena. Anula e arrasta mais longe.' : false; }, good: 'Um buraco a sério, com água e degraus.'},
      {say: 'Uma *oliveira* para a frente, à esquerda.', view: {box: [[-9, 0, 2], [9, 3, 8]]}, do: go('item:oliveira', c => c.tool === 'place', 1).concat([{pen: [-5, 0, 5.8]}]), check: c => c.insts('oliveira').length > 0, good: 'Em *Medidas* mudas a altura e a idade.'},
      {say: 'Queres tudo de uma vez? Em *Rua*, toca em *Moderno*.', view: {box: [[-9, 0, -11], [9, 2.7, 8]]}, do: go('garden:moderno', c => !!(c.m.site && c.m.site.auto)), check: c => !!(c.m.site && c.m.site.auto), good: 'O que já tinhas posto fica onde estava.'},
      {say: 'Não era isto? *Anular* tira o jardim todo.', do: [{tap: '#undo'}], check: c => !(c.m.site && c.m.site.auto) && c.insts('oliveira').length > 0, good: 'Foi um só passo: podes experimentar os quatro.'}
    ]});

  /* ==================================================================== NÍVEL 5 — Projetos completos */
  L(5, 't1', 'Um T1 do princípio ao fim', 4, 'Paredes, portas, chão e móveis', 't1 apartamento casa completa projeto planta quarto sala casa de banho principio fim', {
    done: 'Uma casa de 40 m², feita por ti. Se gostas dela, guarda-a como projeto.', keep: 'O meu T1', shot: {dir: 'dentro'}, view: {box: [[0, 0, -5.2], [8.2, 0, 0]]},
    steps: [
      {say: 'Em *Parede*, no modo *Divisão*, arrasta o contorno e escreve `8;5`.', do: [{tool: 'wall'}, {tap: '#toolStrip [data-ts=room]', ok: c => c.roomMode() || c.rooms().length > 0}, {drag: [[0, 0, 0], [8, 0, -5]], ok: c => c.rooms().length > 0}, {type: '8;5'}], check: c => { const r = c.rooms()[0]; if (!r) return false; const [w, d] = inner(r), a = c.len(w, 8, 'A largura'), b = c.len(d, 5, 'O fundo'); return a !== true ? a : b; }, good: '40 m² por dentro.'},
      {say: 'Sai do modo *Divisão* e separa o quarto, de trás à frente.', do: [{tool: 'wall'}, {tap: '#toolStrip [data-ts=room]', ok: c => !c.roomMode()}, {drag: [[4.5, 0, -5.075], [4.5, 0, 0.075]]}], check: c => c.rooms().length > 1 || (c.edited() ? 'A parede tem de encostar às duas.' : false), good: 'Sala à esquerda, quarto à direita.'},
      {say: 'No quarto, fecha a *casa de banho* à frente.', do: [{tool: 'wall'}, {drag: [[4.5, 0, -1.75], [8.075, 0, -1.75]]}], check: c => c.rooms().length > 2 || (c.edited() ? 'Vai da parede do meio até à da direita.' : false), good: 'Três divisões.'},
      {say: '*Porta da rua*: toca na parede da frente, à esquerda.', view: {box: [[0, 0, -5.2], [8.2, 2.7, 0]], dir: 'dentro'}, do: [{tool: 'select'}, sel([3.4, 1.3, 0.15], {ok: c => c.sel().length > 0 || c.insts('portas').length > 0}), {tap: '.wcard.show [data-act=door]'}], check: c => c.insts('portas').length > 0, good: 'A entrada.'},
      {say: 'Portas para o *quarto* e para a *casa de banho*.', do: [{tool: 'select'}, sel([4.575, 1.9, -3.4], {ok: c => c.sel().length > 0 || c.insts('portas').length > 1}), {tap: '.wcard.show [data-act=door]', ok: c => c.insts('portas').length > 1}, sel([6.6, 1.9, -1.675], {ok: c => c.sel().length > 0 || c.insts('portas').length > 2}), {tap: '.wcard.show [data-act=door]'}], check: c => c.insts('portas').length > 2, good: 'Todas as divisões têm passagem.'},
      {say: 'Uma *janela* na sala, na parede da frente.', do: [{tool: 'select'}, sel([1.3, 1.4, 0.15], {ok: c => c.sel().length > 0 || c.insts('janelas').length > 0}), {tap: '.wcard.show [data-act=window]'}], check: c => c.insts('janelas').length > 0, good: 'Luz para a sala.'},
      {view: {box: [[0, 0, -5.2], [8.2, 2.7, 0]], dir: 'alto'}, say: '*Chão*: carvalho na sala e no quarto, mosaico na casa de banho.', do: [{tool: 'floor'}, {tap: '#matBar [data-mat=carvalho]', ok: c => !!c.$('#matBar [data-mat=carvalho].on') || nmat(c) >= 2}, {pen: [2.2, 0, -3.4], ok: c => matAt(c, 2.2, -3.4)}, {pen: [6.3, 0, -3.9], ok: c => matAt(c, 6.3, -3.9)}, {tap: '#matBar [data-mat=mosaico-cinza]', ok: c => !!c.$('#matBar [data-mat=mosaico-cinza].on')}, {pen: [6.4, 0, -1.2]}], check: c => nmat(c) >= 3, good: 'Cada divisão com o seu.'},
      {say: 'Um *sofá* na sala e uma *cama* no quarto.', do: lib('sofas', 'sofa-3').map(g => Object.assign({}, g, {ok: x => g.ok(x) || x.insts('sofas').length > 0})).concat([{pen: [2.2, 0, -4.3], ok: c => c.insts('sofas').length > 0}], lib('camas', 'cama-casal'), [{pen: [6.4, 0, -3.9]}]), check: c => c.insts('sofas').length > 0 && c.insts('camas').length > 0, good: 'Já se pode morar aqui.'}
    ]});
  const faceUnder = (c, x, z) => c.m.f.find(f => !f.w && f.o.every(i => Math.abs(c.m.v[i][1]) < 1e-4) && c.K.inRegion([x, z], f.o.map(i => [c.m.v[i][0], c.m.v[i][2]]), []));
  const matAt = (c, x, z) => { const f = faceUnder(c, x, z); return !!(f && f.mat); }, nmat = c => c.m.f.filter(f => !f.w && f.mat).length;

  /* ---- Casa: telhado, segundo piso e escada (v0.6) ---- */
  const casinha = (K, m, h) => { h.room(m, 0, 0, 7, 5, {t: 0.25}); h.floor(m, 'carvalho'); h.open(m, 'porta-entrada', [2, 0.125], [0, 1]); h.open(m, 'janela-batente-2', [5, 0.125], [0, 1]); h.open(m, 'janela-batente-2', [5.2, -5.125], [0, -1]); };
  const HP = c => c.vis(c.$('#housePanel')), roofR = c => (c.m.roofs || [])[0] || null, lvs = c => c.m.levels || [], ups = c => c.rooms().filter(r => r.y > 1), gen = (c, g) => c.insts('casa-' + g), casaV = c => (c.m.meta && c.m.meta.casa) || {};
  L(5, 'telhado', 'Pôr o telhado', 2, 'Forma, inclinação e esconder para ver dentro', 'telhado cobertura aguas telha inclinacao beiral cumeeira empena mansarda casa', {
    done: 'O telhado assenta nas paredes: se as mudares, ele refaz-se sozinho.', seed: casinha, view: {box: [[-0.6, 0, -5.6], [7.6, 5, 0.6]], dir: 'frente'},
    steps: [
      {live: true, stay: true, start: 'select', say: 'Em *Casa*, escolhe *Telhado*.', do: [{tool: 'roof', ok: c => HP(c) || !!roofR(c)}], check: c => HP(c) && !!roofR(c), good: 'Já se vê, ainda sem estar feito.'},
      {live: true, stay: true, need: HP, say: 'Escolhe a forma: *2 águas*.', do: [{tap: '#housePanel [data-v=duas]'}], check: c => !!roofR(c) && roofR(c).type === 'duas', good: 'Duas águas e duas empenas.', hint: 'As formas estão em imagens, no cimo do painel.'},
      {live: true, stay: true, need: HP, say: 'Carrega no *+* da inclinação até `60 %`.', do: [{tap: '#housePanel [data-up=pitch]', ok: c => !!roofR(c) && roofR(c).pitch >= 60}], check: c => !!roofR(c) && roofR(c).pitch >= 60, good: 'Mais inclinado. Ao lado vês os graus.'},
      {stay: true, need: c => HP(c) || c.idle, say: 'Toca em *Criar telhado*.', do: [{tap: '#housePanel [data-act=ok]'}], check: c => !HP(c) && !!roofR(c) && gen(c, 'telhado').length === 1, good: 'As paredes das empenas subiram até às telhas.'},
      {say: 'Arrasta a pega da *cumeeira* para baixo.', do: [{handle: '.hov .wh-ridge', by: [[0, 1, 0], [0, 0, 0]]}], check: c => !!roofR(c) && roofR(c).pitch < 58, good: 'A inclinação muda com a mão.', hint: 'É a pega redonda em cima do telhado.'},
      {rail: true, say: 'Para veres dentro, toca em *R/C*, à direita.', do: [{tap: '.lvbox [data-lv="0"]'}], check: c => casaV(c).v === 'corte', good: 'Está só escondido.'},
      {rail: true, say: 'A *casinha* mostra tudo outra vez.', do: [{tap: '.lvbox [data-lv=tudo]'}], check: c => casaV(c).v === 'tudo', good: 'Casa com telhado.'}
    ]});
  L(5, 'piso', 'Um segundo piso', 2, 'Acrescentar um andar e desenhar lá em cima', 'segundo piso andar primeiro andar pisos cave laje acrescentar casa sotao', {
    done: 'Cada piso tem as suas paredes, chão e móveis. A laje faz-se sozinha.', seed: (K, m, h) => { casinha(K, m, h); K.levels.setRoof(m, 'p0', {type: 'quatro', pitch: 40}); }, view: {box: [[-0.6, 0, -5.6], [7.6, 7, 0.6]], dir: 'frente'},
    steps: [
      {live: true, stay: true, start: 'select', say: 'Em *Casa*, escolhe *Piso*.', do: [{tool: 'level', ok: c => HP(c) || lvs(c).length > 1}], check: c => HP(c), good: 'Traz as paredes de fora e as janelas.'},
      {need: c => HP(c) || c.idle, say: 'Já se vê como fica. Confirma em *Acrescentar*.', do: [{tap: '#housePanel [data-act=ok]', ok: c => !HP(c)}], check: c => !HP(c) && lvs(c).length > 1, good: 'O telhado subiu para o andar novo.'},
      {say: 'Divide o andar com uma *parede* de trás à frente.', view: {box: [[0, 2.95, -5], [7, 2.95, 0]], dir: 'alto'}, do: [{tool: 'wall'}, {tap: '#toolStrip [data-ts=room]', ok: c => !c.roomMode()}, {drag: [[3.5, 2.95, -5], [3.5, 2.95, 0]]}], check: c => ups(c).length > 1 || (c.edited() ? 'A parede tem de encostar às duas.' : false), good: 'Só o andar mudou: o R/C está igual.', hint: 'Estás no 1.º andar: o azul claro é o piso de baixo.'},
      {rail: true, say: 'Os pisos estão à direita. Desce ao *R/C*.', do: [{tap: '.lvbox [data-lv="0"]'}], check: c => casaV(c).at === 'p0' && casaV(c).v === 'corte', good: 'O andar de cima ficou escondido.'},
      {rail: true, say: 'Vê a casa toda: toca na *casinha*, à direita.', view: {box: [[-0.6, 0, -5.6], [7.6, 7, 0.6]], dir: 'frente'}, do: [{tool: 'select'}, {tap: '.lvbox [data-lv=tudo]'}], check: c => casaV(c).v === 'tudo' && c.tool === 'select', good: 'Dois pisos e telhado.'}
    ]});
  L(5, 'escada', 'A escada certa', 3, 'Medidas confortáveis e vão na laje', 'escada escadas degraus espelho cobertor conforto regras caracol patamar corrimao guarda subir', {
    done: 'A escada calcula os degraus pela altura entre pisos. As regras são uma ajuda, não substituem um técnico.', seed: (K, m, h) => { casinha(K, m, h); const r = K.levels.add(m, {copy: 'fora', windows: true}); if (!r.ok) throw new Error(r.reason); m.meta.casa = {at: 'p0', v: 'corte'}; }, view: {box: [[-0.4, 0, -5.4], [7.4, 3, 0.4]], dir: 'dentro'},
    steps: [
      {live: true, stay: true, start: 'select', say: 'Em *Casa*, escolhe *Escada*.', do: [{tool: 'stair', ok: c => HP(c) || gen(c, 'escada').length > 0}], check: c => HP(c) && gen(c, 'escada').length > 0, good: 'Encostou-se sozinha a uma parede livre.'},
      {live: true, stay: true, need: HP, say: 'Escolhe a forma *Em L*.', do: [{tap: '#housePanel [data-set=type][data-v=l]'}], check: c => gen(c, 'escada').some(i => c.def(i).params.type === 'l'), good: 'Vira num patamar.', hint: 'Desliza as imagens para o lado, se não a vires.'},
      {live: true, stay: true, need: HP, say: 'Vê as contas em *Conforto*.', do: [{tap: '#housePanel [data-tab=b]'}], check: c => c.vis(c.$('#housePanel .hcf')), good: 'Dois espelhos e um cobertor somam 60 a 65 cm.'},
      {stay: true, need: c => HP(c) || c.idle, say: 'Toca em *Colocar escada*.', do: [{tap: '#housePanel [data-act=ok]'}], check: c => !HP(c) && gen(c, 'escada').length === 1, good: 'Feita, com o vão na laje.'},
      {rail: true, say: 'Sobe: toca em *1.º*, à direita.', do: [{tap: '.lvbox [data-lv="1"]'}], check: c => casaV(c).at !== 'p0' && casaV(c).v !== 'tudo' && !!lvs(c)[1].cut, good: 'O chão abriu e ficou com guarda à volta.'}
    ]});

  const PLAN = '<svg viewBox="30 22 316 226" role="img" aria-label="Planta de duas divisões, medidas por dentro: 3,50 e 2,50 metros de largura, 4,00 de fundo; porta em baixo à esquerda, janela em cima à direita"><g class="w"><path d="M40 34h238v158H40z"/><path d="M178 34v158"/></g><g class="o"><path d="M70 192h38"/><path d="M205 34h48"/></g><g class="d"><path d="M70 192v-36a36 36 0 0 1 38 36"/><path d="M205 31h48M205 37h48"/></g><g class="k"><path d="M44 212h130M44 207v10M174 207v10"/><path d="M182 212h92M182 207v10M274 207v10"/><path d="M298 38v150M293 38h10M293 188h10"/></g><g class="t"><text x="109" y="243">3,50</text><text x="228" y="243">2,50</text><text transform="translate(314 113) rotate(90)">4,00</text></g></svg>';
  L(5, 'desafio', 'Copia esta planta', 4, 'Sem ajudas, com avaliação das medidas', 'desafio copiar planta teste avaliacao medidas exercicio treino', {
    shot: {dir: 'dentro'}, done: 'As medidas são as de dentro. Repete até bater tudo certo.', view: {box: [[0, 0, -4.2], [6.2, 0, 0]]},
    steps: [{say: 'Copia esta planta. As medidas são *por dentro*.', fig: PLAN, submit: 'Avaliar', quiet: true,
      do: [{tool: 'wall', ok: c => c.tool === 'wall' || c.rooms().length > 1}, {tap: '#toolStrip [data-ts=room]', ok: c => c.roomMode()}, {drag: [[0, 0, 0], [3.5, 0, -4]], ok: c => c.rooms().length > 0}, {type: '3,5;4', ok: c => c.rooms().length > 1 || sized(c, 0, 3.5, 4)},
        {drag: [[3.575, 0, 0.075], [6, 0, -4]], ok: c => c.rooms().length > 1}, {type: '2,5;4', ok: c => sized(c, 1, 2.5, 4)}, {tool: 'select'},
        sel([1.3, 1.2, 0.15], {ok: c => c.sel().length > 0 || c.insts('portas').length > 0}), {tap: '.wcard.show [data-act=door]', ok: c => c.insts('portas').length > 0}, sel([4.9, 1.9, -4], {ok: c => c.sel().length > 0 || c.insts('janelas').length > 0}), {tap: '.wcard.show [data-act=window]', ok: c => c.insts('janelas').length > 0}, {tap: '#acSubmit'}],
      check: c => (c.data.sub ? (c.rooms().length > 1 ? true : (c.data.sub = false, 'Faltam divisões: a planta tem duas.')) : false), good: 'A avaliar…'}],
    score: c => {
      const R = byX(c), rows = [], num = (k, got, want) => { const e = Math.abs(got - want); rows.push({k, got: c.m2(got), want: c.m2(want), ok: e < 0.0051, s: Math.max(0, 1 - e / (want * 0.1))}); }, has = (k, n) => rows.push({k, got: n ? 'sim' : 'não', want: 'sim', ok: !!n, s: n ? 1 : 0});
      num('Largura à esquerda', inner(R[0])[0], 3.5); num('Largura à direita', inner(R[R.length - 1])[0], 2.5); num('Fundo', inner(R[0])[1], 4); has('Porta', c.insts('portas').length); has('Janela', c.insts('janelas').length);
      return {rows, total: Math.round(rows.reduce((s, r) => s + r.s, 0) / rows.length * 100)};
    }});
  const byX = c => c.rooms().slice().sort((a, b) => a.center[0] - b.center[0]);
  const sized = (c, i, w, d) => { const r = byX(c)[i]; return !!r && eq(inner(r)[0], w) && eq(inner(r)[1], d); };

  L(5, 'alpendre', 'Moradia com alpendre', 4, 'Pilares e laje em desenho livre', 'alpendre moradia telheiro pilares laje varanda exterior terraco cobertura desenho livre', {
    done: 'Paredes para a casa, desenho livre para o resto: pátios, pilares, lajes, muros.', keep: 'Moradia com alpendre',
    seed: (K, m, h) => { h.room(m, 0.075, -0.075, 5.85, 3.85); h.floor(m, 'carvalho'); h.open(m, 'porta-entrada', [3.4, 0], [0, 1]); h.open(m, 'janela-batente-2', [1.2, 0], [0, 1]); }, view: {box: [[0, 0, -4], [6, 2.8, 2.4]]},
    steps: [
      {say: 'O pavimento: um retângulo que começa no terreno e acaba *encostado à fachada*.', do: [{tool: 'rect'}, {drag: [[5.5, 0, 2.5], [0.5, 0, 0]]}], check: c => { const f = floorF(c)[0]; if (!f) return c.edited() ? 'Desenha no chão, à frente da casa.' : false; const w = span(f.P, 0), d = span(f.P, 2); if (Math.abs(Math.min(...f.P.map(p => p[2]))) > 0.006) return 'Ficou afastado da casa. Anula e larga em cima da aresta da fachada.'; return (w > 3.5 && w < 5.95 && d > 1.9 && d < 3.1) || 'Tem ' + c.m2(w) + ' × ' + c.m2(d) + ' m. Procura uns 5 × 2,50 m.'; }, good: '5 metros por 2,50, encostado à casa.', hint: 'Começa à direita, à frente da casa, e larga na base da parede, à esquerda.'},
      {say: '*Puxa-o* `0,15` para cima.', do: [{tool: 'push'}, {drag: [[3, 0, 1.4], [3, 0.6, 1.4]], ok: c => c.edited()}, {type: '0,15'}], check: c => { const t = deck(c); return t == null ? false : c.len(t, 0.15, 'O pavimento'); }, good: 'Um degrau de 15 cm.'},
      {say: 'A base de um pilar: um quadrado pequeno que acaba *no canto* da frente.', view: {box: [[0.3, 0, 1.5], [1.7, 0.5, 2.5]]}, do: [{tool: 'rect'}, {drag: c => [[lx(c) + 0.25, 0.15, fz(c) - 0.25], [lx(c), 0.15, fz(c)]]}], check: c => pilBase(c).length > 0 || (c.edited() ? 'Começa em cima do pavimento e acaba no canto, com 20 a 30 cm.' : false), good: 'Encostada aos dois lados.', hint: 'Começa dentro do pavimento, a um palmo do canto.'},
      {say: '*Puxa* o pilar e escreve `2,5`.', view: {box: [[0, 0, -4], [6, 2.8, 2.4]]}, do: [{tool: 'push'}, {drag: c => [[lx(c) + 0.12, 0.15, fz(c) - 0.12], [lx(c) + 0.12, 1.6, fz(c) - 0.12]], ok: c => pilTop(c) > 0.4}, {type: '2,5', ok: c => eq(pilTop(c), 2.65)}], check: c => (pilTop(c) < 0.4 ? (c.edited() ? 'Não foi o pilar. Anula e toca na base pequena.' : false) : c.len(pilTop(c) - 0.15, 2.5, 'O pilar')), good: '2,50 m de altura.'},
      {say: 'No outro canto da frente, outra base igual.', view: {box: [[4.4, 0, 1.5], [5.7, 0.5, 2.5]]}, do: [{tool: 'rect'}, {drag: c => [[rx(c) - 0.25, 0.15, fz(c) - 0.25], [rx(c), 0.15, fz(c)]]}], check: c => pilBase(c, 1).length > 0 || (c.edited() ? 'Acaba mesmo no canto do pavimento, com 20 a 30 cm.' : false), good: 'Falta puxá-la.'},
      {say: '*Puxa-a* até à altura do outro pilar: leva a caneta ao *topo* dele.', view: {box: [[0, 0, -4], [6, 2.8, 2.4]]}, do: [{tool: 'push'}, {drag: c => [[rx(c) - 0.12, 0.15, fz(c) - 0.12], [lx(c), 2.65, fz(c)]]}], check: c => (pilTop(c, 1) < 0.4 ? (c.edited() ? 'Não foi o pilar. Anula e toca na base pequena.' : false) : c.len(pilTop(c, 1), pilTop(c), 'O pilar')), good: 'Iguais, sem escrever nada.', hint: 'Encostando a caneta a um canto que já existe, a altura fica igual à dele.'},
      {say: 'A laje: retângulo do topo de um pilar, até *encostar à casa*, do outro lado.', do: [{tool: 'rect'}, {drag: c => [[lx(c), 2.65, fz(c)], [rx(c), 2.65, 0]]}], check: c => c.faces(f => horiz(f) && f.P.every(p => eq(p[1], 2.65, 0.02)) && span(f.P, 0) > 4).length > 0 || (c.edited() ? 'Começa no topo do pilar da esquerda.' : false), good: 'Apoiada nos pilares.', hint: 'Começa no canto de fora do pilar da esquerda.'},
      {say: 'As linhas fecharam um contorno e *nasceu uma face* à frente. Tira-a com *Apagar*.', do: [{tool: 'erase'}, {pen: c => [3, 1.2, fz(c)]}], check: c => !cover(c, 2, fz(c)), good: 'Já se vê a porta.', hint: 'Toca no meio da face, longe das linhas.'},
      {say: 'Puxa a laje e dá-lhe `0,2` de espessura.', view: {box: [[0, 0, -4], [6, 2.8, 2.4]]}, do: [{tool: 'push'}, {drag: [[2.4, 2.65, 1.3], [2.4, 3.7, 1.3]], ok: c => c.edited()}, {type: '0,2'}], check: c => { const t = topY(c); return t < 2.72 ? false : c.len(t - 2.65, 0.2, 'A laje'); }, good: 'A moradia tem alpendre.'}
    ]});
  const cover = (c, k, v) => c.faces(f => vert(f) && !f.f.w && f.P.every(p => eq(p[k], v)) && span(f.P, 1) > 1.5 && span(f.P, k ? 0 : 2) > 1).length > 0;
  const floorF = c => c.faces(x => horiz(x) && !x.f.w && x.P.every(p => eq(p[1], 0) && p[2] > -0.01));
  const lx = c => Math.min(...front2(c)), rx = c => Math.max(...front2(c)), front2 = c => c.m.v.filter(p => p[2] > 1.8).map(p => p[0]);
  const fz = c => Math.max(...c.m.v.map(p => p[2]));
  const deck = c => { const f = c.faces(x => horiz(x) && !x.f.w && x.P.every(p => p[2] > -0.01 && p[1] > 0.01 && p[1] < 2) && span(x.P, 0) > 4); return f.length ? f[0].P[0][1] : null; };
  const inP = (p, k) => (k ? p[0] > 4 : p[0] < 2) && p[2] > 1.5;
  const pilBase = (c, k) => c.faces(x => horiz(x) && !x.f.w && x.P.every(p => inP(p, k)) && x.P.some(p => at(p, [k ? rx(c) : lx(c), p[1], fz(c)])) && [0, 2].every(d => span(x.P, d) > 0.14 && span(x.P, d) < 0.41));
  const pilTop = (c, k) => c.m.v.reduce((s, p) => (inP(p, k) ? Math.max(s, p[1]) : s), 0);

  /* ==================================================================== demonstrações do «?» */
  const DEMOS = {
    select: {name: 'Selecionar', lesson: 'mover', how: ['Toca no que queres mexer.', 'Usa o menu que aparece ao lado.', 'Toca no vazio para largar.']},
    wall: {name: 'Parede', lesson: 'parede', how: ['Arrasta, ou toca em dois pontos.', 'Continua a partir da ponta.', 'Escreve a medida quando precisares.']},
    line: {name: 'Linha', lesson: 'linha', how: ['Toca onde começa.', 'Toca em cada canto.', 'Volta ao primeiro: nasce uma face.']},
    rect: {name: 'Retângulo', lesson: 'puxar', how: ['Carrega num canto.', 'Arrasta até ao canto oposto.', 'Escreve `4;3` para a medida exata.']},
    tape: {name: 'Medir', lesson: 'guias', how: ['Toca numa aresta.', 'Afasta para criar uma guia.', 'Entre dois pontos, só mede.']},
    push: {name: 'Puxar', lesson: 'puxar', how: ['Carrega numa face.', 'Arrasta para lhe dar volume.', 'Escreve a altura certa.']},
    move: {name: 'Mover', lesson: 'mover', how: ['Carrega no objeto.', 'Leva-o ao destino.', 'Escreve a distância para corrigir.']},
    rotate: {name: 'Rodar', lesson: 'mover', how: ['Toca num objeto.', 'Cada toque roda 90°.']},
    offset: {name: 'Contorno', lesson: 'contorno', how: ['Carrega numa face, junto à borda.', 'Afasta para dentro.', 'Puxa a faixa para fazer um muro.']},
    library: {name: 'Mobília', lesson: 'mobilar', how: ['Escolhe um móvel.', 'Toca onde o queres.', 'Junto à parede, encosta sozinho.']},
    level: {name: 'Piso', lesson: 'piso', how: ['Escolhe o que vem do piso de baixo.', 'Vê como fica e acrescenta.', 'Muda de piso na coluna da direita.']},
    roof: {name: 'Telhado', lesson: 'telhado', how: ['Escolhe a forma nas imagens.', 'Acerta a inclinação e o beiral.', 'Toca num lado para o tornar empena.']},
    stair: {name: 'Escada', lesson: 'escada', how: ['Escolhe a forma.', 'Arrasta-a para outra parede.', 'As contas dos degraus fazem-se sozinhas.']},
    rail: {name: 'Guarda', lesson: 'piso', how: ['Varanda, alpendre ou guarda.', 'Arrasta ao longo da parede.']},
    place: {name: 'Colocar', lesson: 'mobilar', how: ['Toca onde queres o móvel.', 'Junto à parede, encosta sozinho.', 'Roda 90° no botão de baixo.']},
    floor: {name: 'Chão', lesson: 'chao', how: ['Escolhe o material.', 'Toca no chão da divisão.']},
    skirt: {name: 'Rodapé', lesson: 'chao', how: ['Toca no chão da divisão.', 'O rodapé dá a volta e salta as portas.']},
    site: {name: 'Rua', lesson: 'terreno', how: ['Escolhe um cartão: terreno, muro, piscina…', 'Arrasta, toca nos cantos ou escreve as medidas.', 'Com Selecionar, mudas o que fizeste.']},
    paint: {name: 'Pintar', lesson: 'chao', how: ['Escolhe a cor.', 'Toca em cada face.']},
    erase: {name: 'Apagar', lesson: 'corrigir', how: ['Toca no que está a mais.', 'Enganaste-te? Anular repõe.']}
  };
  // desenho isométrico leve (canvas 2D): nada do modelo é usado
  function drawDemo(tool, g, w, h, t, C, pen) {
    const cl = x => Math.max(0, Math.min(1, x)), ez = x => { x = cl(x); return x * x * (3 - 2 * x); }, sg = (a, b) => ez((t - a) / (b - a)), lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const s = Math.min(w / 7.2, h / 4.9), ox = w / 2, oy = h * 0.64;
    // x para a direita-baixo, z para a esquerda-baixo
    const iso = p => [ox + (p[0] - p[2]) * 0.82 * s, oy + (p[0] + p[2]) * 0.42 * s - p[1] * 0.95 * s];
    const path = P => { g.beginPath(); P.forEach((p, i) => { const q = iso(p); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); };
    const poly = (P, fill, st) => { path(P); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = st || C.ink; g.lineWidth = 1.6; g.stroke(); };
    const line = (P, st, lw, dash) => { path(P); g.strokeStyle = st || C.ink; g.lineWidth = lw || 2; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]); };
    const box = (x, z, a, b, y, hh, hi) => { const st = hi ? C.acc : C.ink; if (hh > 0.01) { poly([[x, y, z + b], [x + a, y, z + b], [x + a, y + hh, z + b], [x, y + hh, z + b]], C.side, st); poly([[x + a, y, z], [x + a, y, z + b], [x + a, y + hh, z + b], [x + a, y + hh, z]], C.top, st); } poly([[x, y + hh, z], [x + a, y + hh, z], [x + a, y + hh, z + b], [x, y + hh, z + b]], hi ? C.soft : C.card, st); };
    const dot = (p, c) => { const q = iso(p); g.beginPath(); g.arc(q[0], q[1], 4.5, 0, 7); g.fillStyle = c || C.acc; g.fill(); };
    const tag = (p, tx) => { const q = iso(p); g.font = '600 12px MonoE, monospace'; const m = g.measureText(tx).width + 16; g.fillStyle = C.ink; g.beginPath(); if (g.roundRect) g.roundRect(q[0] - m / 2, q[1] - 34, m, 22, 7); else g.rect(q[0] - m / 2, q[1] - 34, m, 22); g.fill(); g.fillStyle = C.card; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tx, q[0], q[1] - 22.5); };
    const hand = (p, dn) => { const q = iso(p); g.save(); g.translate(q[0], q[1] - (dn ? 0 : 7)); if (dn) { g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fillStyle = C.acc; g.globalAlpha = 0.18; g.fill(); g.globalAlpha = 1; }
      g.lineJoin = 'round'; g.lineWidth = 1.8; g.strokeStyle = C.ink; g.fillStyle = C.card; g.beginPath(); if (pen !== false) { g.moveTo(0, 0); g.lineTo(5, -14); g.lineTo(33, -44); g.lineTo(43, -34); g.lineTo(14, -5); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(5, -14); g.lineTo(14, -5); g.closePath(); g.fillStyle = C.acc; g.fill(); } else { g.arc(0, 0, 11, 0, 7); g.fill(); g.stroke(); } g.restore(); };
    const wall = (a, b, hi) => { const T0 = 0.16, H = 1.5; if (Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1])) box(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), T0, 0, H, hi); else box(a[0], Math.min(a[1], b[1]), T0, Math.abs(b[1] - a[1]), 0, H, hi); };
    // chão de referência
    g.globalAlpha = 0.55; for (let i = -3; i <= 3; i++) { line([[i, 0, -3], [i, 0, 3]], C.line, 1); line([[-3, 0, i], [3, 0, i]], C.line, 1); } g.globalAlpha = 1;
    const chair = (x, z, r, hi) => { box(x, z, 0.8, 0.8, 0.3, 0.12, hi); const b = [[0, 0, 0.8, 0.12], [0, 0, 0.12, 0.8]][r % 2]; box(x + b[0], z + b[1], b[2], b[3], 0.42, 0.8, hi); };
    if (tool === 'wall') { const k = sg(0.08, 0.36), k2 = sg(0.48, 0.76), a = [-1.8, -1.6], b = [-1.8 + 3.6 * k, -1.6], c = [1.8, -1.6 + 3 * k2]; if (k > 0.02) wall(a, b, k < 1); if (k2 > 0.02) wall([1.8, -1.6], c, k2 < 1); const p = k2 > 0 ? [1.8, 0, c[1]] : [b[0], 0, -1.6]; if (k2 > 0.5) tag([1.8, 1.5, c[1] / 2 - 0.8], '3,00'); hand(p, (t > 0.08 && t < 0.38) || (t > 0.48 && t < 0.78)); }
    else if (tool === 'line') { const P = [[-1.7, 0, -1], [1.7, 0, -1], [1.7, 0, 1.3], [-1.7, 0, 1.3], [-1.7, 0, -1]], u = cl((t - 0.08) / 0.68) * 4, n = Math.floor(u), q = n >= 4 ? P[4] : lerp(P[n], P[n + 1], ez(u - n)); if (n >= 4) poly(P.slice(0, 4), C.soft, C.acc); line(P.slice(0, n + 1).concat([q]), C.acc, 2.6); P.slice(0, Math.min(4, n + 1)).forEach(p => dot(p)); hand(q, u - n < 0.12); }
    else if (tool === 'rect') { const k = sg(0.1, 0.62), a = [-1.8, 0, -1.2], b = [-1.8 + 3.6 * k, 0, -1.2 + 2.5 * k]; if (k > 0.01) poly([a, [b[0], 0, a[2]], b, [a[0], 0, b[2]]], C.soft, C.acc); if (k > 0.9) tag([0, 0, 0.2], '4,00 × 3,00'); hand(b, t > 0.08 && t < 0.66); }
    else if (tool === 'push') { const k = sg(0.18, 0.66); box(-1.5, -1.1, 3, 2.2, 0, 1.3 * k, true); if (k > 0.6) tag([0, 1.3 * k, 0], '1,30'); hand([0, 1.3 * k, 0], t > 0.14 && t < 0.7); }
    else if (tool === 'tape') { box(-1.7, -1.1, 3.4, 2.2, 0, 0.7); const k = sg(0.22, 0.66), z = 1.1 - 1.2 * k; if (k > 0) { line([[-2.6, 0.7, z], [2.6, 0.7, z]], C.acc, 1.8, [7, 5]); line([[0, 0.7, 1.1], [0, 0.7, z]], C.acc, 2); } if (k > 0.6) tag([0, 0.7, z], '1,20'); hand([0, 0.7, z], t > 0.18 && t < 0.7); }
    else if (tool === 'move' || tool === 'select') { const sel = tool === 'select', k = sel ? 0 : sg(0.2, 0.66), x = -1.8 + 2.4 * k; box(-0.6, -1.9, 2.4, 1, 0, 0.7); chair(x, 0.5, 0, sel ? t > 0.34 : t > 0.15); if (k > 0) line([[-1.4, 0, 0.9], [x + 0.4, 0, 0.9]], C.acc, 2, [6, 5]); if (sel && t > 0.44) tag([-1.4, 1.35, 0.9], 'Mover · Rodar · Duplicar'); if (!sel && k > 0.5) tag([x + 0.4, 1.3, 0.9], '1,40'); const q = sel ? sg(0.1, 0.3) : 1; hand([x + 0.4 + (1 - q) * 1.6, 0.42, 0.9 + (1 - q)], sel ? t > 0.3 && t < 0.4 : t > 0.16 && t < 0.7); }
    else if (tool === 'rotate') { const r = t < 0.28 ? 0 : 1; chair(-0.4, -0.4, t > 0.62 ? 0 : r, true); hand([0, 0.42, 0], (t > 0.24 && t < 0.32) || (t > 0.58 && t < 0.66)); }
    else if (tool === 'offset') { const k = sg(0.14, 0.42), u = sg(0.56, 0.8), d = 0.4 * k, a = -1.8, z = -1.3; if (u > 0.01) { box(a, z, 3.6, d, 0, 0.8 * u, true); box(a, z, d, 2.6, 0, 0.8 * u, true); box(a + 3.6 - d, z, d, 2.6, 0, 0.8 * u, true); box(a, z + 2.6 - d, 3.6, d, 0, 0.8 * u, true); } else { poly([[a, 0, z], [a + 3.6, 0, z], [a + 3.6, 0, z + 2.6], [a, 0, z + 2.6]], C.card); if (k > 0) poly([[a + d, 0, z + d], [a + 3.6 - d, 0, z + d], [a + 3.6 - d, 0, z + 2.6 - d], [a + d, 0, z + 2.6 - d]], C.soft, C.acc); } hand([0, 0.8 * u, 1.3 - (u > 0 ? 0.2 : d)], (t > 0.1 && t < 0.45) || (t > 0.54 && t < 0.82)); }
    else if (tool === 'floor' || tool === 'skirt' || tool === 'paint') { const on = t > 0.42, a = -1.9, z = -1.6, hi = tool === 'paint' && on; poly([[a, 0, z], [a + 3.8, 0, z], [a + 3.8, 0, z + 3.2], [a, 0, z + 3.2]], tool === 'floor' && on ? '#cfa877' : C.card); if (tool === 'floor' && on) for (let i = 1; i < 8; i++) line([[a, 0, z + i * 0.4], [a + 3.8, 0, z + i * 0.4]], 'rgba(80,50,20,.35)', 1); poly([[a, 0, z], [a + 3.8, 0, z], [a + 3.8, 1.7, z], [a, 1.7, z]], hi ? '#b5653b' : C.top); poly([[a, 0, z], [a, 0, z + 3.2], [a, 1.7, z + 3.2], [a, 1.7, z]], C.side);
      if (tool === 'skirt') { const k = sg(0.42, 0.8); poly([[a, 0, z], [a + 3.8 * k, 0, z], [a + 3.8 * k, 0.22, z], [a, 0.22, z]], C.acc, C.acc); poly([[a, 0, z], [a, 0, z + 3.2 * k], [a, 0.22, z + 3.2 * k], [a, 0.22, z]], C.acc, C.acc); } const q = sg(0.12, 0.34), p = tool === 'paint' ? [0, 0.9, z] : [0, 0, 0]; hand([p[0] + (1 - q) * 1.6, p[1], p[2] + (1 - q) * 1.2], t > 0.36 && t < 0.48); }
    else if (tool === 'level' || tool === 'roof' || tool === 'rail') { box(-1.6, -1.2, 3.2, 2.4, 0, 1.1); const k = sg(0.2, 0.6), y = 1.1 + 1.6 * (1 - k); if (tool === 'level') box(-1.6, -1.2, 3.2, 2.4, y, 1, true); else if (tool === 'roof') { const a = [[-1.8, y, -1.4], [1.8, y, -1.4], [1.8, y, 1.4], [-1.8, y, 1.4]], r = [[-0.6, y + 1.1, 0], [0.6, y + 1.1, 0]]; poly([a[0], a[1], r[1], r[0]], C.side, C.acc); poly([a[1], a[2], r[1]], C.top, C.acc); poly([a[2], a[3], r[0], r[1]], C.side, C.acc); } else { box(1.6, -0.9, 0.9, 1.8, 0.95 * k, 0.12, true); box(2.4, -0.9, 0.08, 1.8, 0.95 * k, 0.6, true); } }
    else if (tool === 'stair') { const n = Math.round(9 * sg(0.1, 0.7)); for (let i = 0; i < n; i++) box(1.5 - i * 0.36, -0.6, 0.36, 1.2, 0, 0.2 * (i + 1), i === n - 1); }
    else if (tool === 'site') { const k = sg(0.08, 0.42), q = sg(0.52, 0.82), a = [-2.6, 0, -2.1], b = [-2.6 + 5.2 * k, 0, -2.1 + 4.2 * k]; if (k > 0.01) poly([a, [b[0], 0, a[2]], b, [a[0], 0, b[2]]], '#a9c57e', k < 1 ? C.acc : C.ink); if (k > 0.9) box(-1, -1.2, 1.9, 1.4, 0, 1); if (q > 0.02) { box(-2.6, 2.02, 5.2 * q, 0.14, 0, 0.55, q < 1); tag([0, 0.55, 2.1], '5,20'); } hand(q > 0 ? [-2.6 + 5.2 * q, 0.5, 2.1] : b, (t > 0.06 && t < 0.44) || (t > 0.5 && t < 0.84)); }
    else if (tool === 'erase') { const off = t > 0.46; box(-1.8, -1.2, 1.4, 1.4, 0, 0.8); if (!off || t > 0.84) box(0.4, -0.4, 1.4, 1.4, 0, 0.8, t > 0.32 && t < 0.5); const q = sg(0.12, 0.34); hand([1.1 + (1 - q) * 1.4, 0.8, 0.3 + (1 - q)], t > 0.4 && t < 0.5); }
    else { const a = -1.9, z = -1.6, on = t > 0.5; poly([[a, 0, z], [a + 3.8, 0, z], [a + 3.8, 0, z + 3.2], [a, 0, z + 3.2]], C.card); poly([[a, 0, z], [a + 3.8, 0, z], [a + 3.8, 1.7, z], [a, 1.7, z]], C.top); const q = sg(0.1, 0.42), zz = on ? z + 0.02 : 1.2 - 2 * q; g.globalAlpha = on ? 1 : 0.55; box(-1, zz, 2.2, 0.9, 0, 0.42, !on); box(-1, zz, 2.2, 0.2, 0.42, 0.5, !on); g.globalAlpha = 1; hand([0.1, 0.42, zz + 0.6], t > 0.46 && t < 0.56); }
  }

  const api = {VERSION: 1, FIRST: 'parede', LEVELS, get LESSONS() { return LESSONS; }, DEMOS, help, drawDemo, _add: L, _u: {horiz, vert, span, area, topY, eq, at, edgeAt}};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rootObj.SkretchLessons = api;
})(typeof self !== 'undefined' ? self : globalThis);
