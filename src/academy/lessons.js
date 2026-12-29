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
      poly(m, P, o) { return K.addLines(m, P, true, Object.assign({hint: [0, 1, 0], color: '#f4f1ea'}, o)); },
      box(m, x, z, w, d, h) { H.poly(m, [[x, 0, z], [x + w, 0, z], [x + w, 0, z - d], [x, 0, z - d]]); const fi = m.f.findIndex(f => f.o.length === 4 && f.o.some(i => Math.abs(m.v[i][0] - x) < 1e-6 && Math.abs(m.v[i][2] - z) < 1e-6) && f.o.every(i => m.v[i][1] < 1e-6)); K.pushPull(m, fi, K.faceNormal(m, m.f[fi])[1] > 0 ? h : -h); }
    };
    return H;
  }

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
      {say: 'Desenha um retângulo no chão: arrasta de canto a canto.', do: [{tool: 'rect'}, {drag: [[0, 0, 0], [3, 0, -2]]}],
        check: c => c.faces(horiz).some(f => area(f.P) > 1) || (c.faces().length ? 'Ficou muito pequeno: arrasta até ao canto oposto.' : false), good: 'Uma face no chão.'},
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
      {say: 'Toca longe da linha vermelha: ela fica direita *na mesma*.', do: [{pen: [3, 0.9, 0]}], live: true, stay: true,
        check: c => { const e = c.freshEdges()[0]; if (!e) return false; if (!eq(e.a[1], e.b[1]) || !eq(e.a[2], e.b[2])) return 'Saiu torta: bloqueia o X antes de tocar.'; return e.len > 1 ? {ok: true, live: true} : 'Muito curta: toca mais à direita.'; }, good: 'Seguiu o eixo, não a caneta.'},
      {say: 'Bloqueia o *eixo Z*, o azul, e toca mais acima.', do: [{tap: '#locks [data-lock="2"]', ok: c => !!(c.A.lock && c.A.lock.axis === 2) || c.freshEdges().length > 0}, {pen: c => [last(c)[0], 2.4, 0]}], live: true, stay: true,
        check: c => { const e = c.freshEdges()[0]; if (!e) return false; if (!eq(e.a[0], e.b[0]) || !eq(e.a[2], e.b[2])) return 'Esta linha não ficou em pé: bloqueia o Z antes de tocar.'; return topY(c) > 0.8 ? {ok: true, live: true} : 'Toca mais acima.'; }, good: 'Uma linha em pé.'},
      {say: 'Outra vez o *X*, e toca no ponto onde começaste: a linha pára *por cima* dele.', do: [{tap: '#locks [data-lock="0"]', ok: c => !!(c.A.lock && c.A.lock.axis === 0) || c.freshEdges().length > 0}, {pen: [0, 0, 0]}], live: true, stay: true,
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
    place: {name: 'Colocar', lesson: 'mobilar', how: ['Toca onde queres o móvel.', 'Junto à parede, encosta sozinho.', 'Roda 90° no botão de baixo.']},
    floor: {name: 'Chão', lesson: 'chao', how: ['Escolhe o material.', 'Toca no chão da divisão.']},
    skirt: {name: 'Rodapé', lesson: 'chao', how: ['Toca no chão da divisão.', 'O rodapé dá a volta e salta as portas.']},
    paint: {name: 'Pintar', lesson: 'chao', how: ['Escolhe a cor.', 'Toca em cada face.']},
    erase: {name: 'Apagar', lesson: 'corrigir', how: ['Toca no que está a mais.', 'Enganaste-te? Anular repõe.']}
  };
  // desenho isométrico leve (canvas 2D): nada do modelo é usado
  function drawDemo(tool, g, w, h, t, C, pen) {
    const cl = x => Math.max(0, Math.min(1, x)), ez = x => { x = cl(x); return x * x * (3 - 2 * x); }, sg = (a, b) => ez((t - a) / (b - a)), lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const s = Math.min(w / 7.2, h / 4.6), ox = w / 2, oy = h * 0.6, X = p => [ox + (p[0] + p[2]) * s * 0.86, oy + (p[0] * -0.42 + p[2] * 0.42) * -s - p[1] * s - 0 * s];
    // x para a direita-baixo, z para a esquerda-baixo
    const iso = p => [ox + (p[0] - p[2]) * 0.82 * s, oy + (p[0] + p[2]) * 0.42 * s - p[1] * 0.95 * s]; void X;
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
    else if (tool === 'erase') { const off = t > 0.46; box(-1.8, -1.2, 1.4, 1.4, 0, 0.8); if (!off || t > 0.84) box(0.4, -0.4, 1.4, 1.4, 0, 0.8, t > 0.32 && t < 0.5); const q = sg(0.12, 0.34); hand([1.1 + (1 - q) * 1.4, 0.8, 0.3 + (1 - q)], t > 0.4 && t < 0.5); }
    else { const a = -1.9, z = -1.6, on = t > 0.5; poly([[a, 0, z], [a + 3.8, 0, z], [a + 3.8, 0, z + 3.2], [a, 0, z + 3.2]], C.card); poly([[a, 0, z], [a + 3.8, 0, z], [a + 3.8, 1.7, z], [a, 1.7, z]], C.top); const q = sg(0.1, 0.42), zz = on ? z + 0.02 : 1.2 - 2 * q; g.globalAlpha = on ? 1 : 0.55; box(-1, zz, 2.2, 0.9, 0, 0.42, !on); box(-1, zz, 2.2, 0.2, 0.42, 0.5, !on); g.globalAlpha = 1; hand([0.1, 0.42, zz + 0.6], t > 0.46 && t < 0.56); }
  }

  const api = {VERSION: 1, FIRST: 'parede', LEVELS, get LESSONS() { return LESSONS; }, DEMOS, help, drawDemo, _add: L, _u: {horiz, vert, span, area, topY, eq, at, edgeAt}};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else rootObj.SkretchLessons = api;
})(typeof self !== 'undefined' ? self : globalThis);
