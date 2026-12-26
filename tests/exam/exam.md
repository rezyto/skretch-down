# Exame de aceitação: Casa 3D (modelador ao estilo SketchUp para telemóvel)

Objetivo: dizer, de forma objetiva e repetível, se um utilizador real num **Samsung S24 Ultra
(412×915 CSS px, S Pen + dedos)** consegue desenhar uma casa **com medidas exatas** sem lutar com a app.
Uma tarefa só passa se a geometria final cumprir o critério numérico. "Quase certo" é FAIL.

Executar: `python3 /home/claude/exam/run_exam.py [index.html] [pasta_saida]` → `pasta_saida/results.md` + `pasta_saida/shots/`
(pasta por omissão: `/home/claude/exam`; usar pastas diferentes se houver corridas em simultâneo).
NOT-IMPLEMENTED (falta a funcionalidade) conta como FAIL.

## Como o examinador mexe na app

- **Caneta**: CDP `Input.dispatchMouseEvent` com `pointerType:'pen'`; a caneta a pairar é `mouseMoved` com `buttons=0`.
  Um "toque de caneta" = pairar → pressionar → largar no mesmo sítio, sem mexer.
- **Dedos**: CDP `Input.dispatchTouchEvent` (eventos touch reais → PointerEvent `pointerType:'touch'`), incluindo 2 dedos.
- **Botões**: `page.tap()` (toque real). **Medidas**: toque em `#vcbIn`, escrever, Enter.
- O modelo **só é lido**, nunca escrito, através de `window.__casa`.

Tolerâncias globais: medidas **±1 mm**; ângulos **≤ 0,5°** em relação ao eixo; planaridade **< 1e-6 m**;
pontos no ecrã **≤ 12 px**.

## Contrato para quem constrói a app (manter compatível)

| Coisa | Esperado |
|---|---|
| Barra de ferramentas | `#tools button[data-tool=NOME]`. Nomes: `select`, `line`, `rect`, `push`, `move`, `offset`, `tape`, `erase`, `paint` |
| Caixa de medidas | `<input id="vcbIn">` dentro de um `<form>` (Enter = aplicar). Aceita `4;3`, `4 3`, `4x3`, vírgula decimal `2,7`, unidades `mm`, `cm`, `m` |
| Teclas próprias (opcional) | se `#vcbIn` usar `inputmode=decimal/numeric/none`, tem de haver botões visíveis `[data-key=K]` com K ∈ `0`…`9`, `,`, `;`, `-`, `m`, `cm`, `mm`, e `enter` (ou `ok`). O examinador escreve tocando nessas teclas quando existem |
| Desfazer / refazer | `#undo`, `#redo` |
| Vistas | botões `[data-view=iso|top|front|right|fit]` (podem estar numa folha aberta por `#views`) |
| Recentrar com 1 toque | `[data-action=fit]` visível no ecrã principal (recomendado) |
| Dica | `#hintTx` ou `[data-role=hint]` (texto do passo seguinte) |
| Erro humano simulado | toques de caneta dirigidos a um ponto 3D caem a (+1,3; −1,1) px do píxel exato: só encaixes/arredondamentos dão medidas exatas |
| Modelo (leitura) | `window.__casa.model` = `{v:[[x,y,z]...], f:[{o:[i...], h:[[i...]...], c:'#hex'}], e?:[[i,j]...]}`; `e` = arestas soltas (linhas que não fazem face). Y é para cima, metros |
| Câmara (leitura) | `window.__casa.camera` = a `THREE.Camera` usada para desenhar. Se faltar, o examinador apanha a `PerspectiveCamera` através de um shim no three.js |
| Protocolo Linha | toque de caneta = ponto; a linha encadeia; escrever um número = comprimento na direção atual; tocar no 1.º ponto fecha e cria face; `Escape` termina |
| Protocolo Fita (`tape`) | toque numa aresta, mover perpendicular, escrever distância → linha-guia paralela; o retângulo encaixa nas guias e nos cruzamentos |
| Protocolo Offset | toque numa face, mover para dentro, escrever distância → contorno interior (anel + face interior) |

---

## A — Navegação (dedos)

### A1 — Rodar a vista com um dedo, suave
Tarefa: com um modelo 6×4×2,7, arrastar um dedo 200 px na horizontal.
Critério: rotação total entre 20° e 200°; nenhum passo de 10 px roda mais de 12° nem mais de 3× a mediana;
rolamento ≤ 0,5°; câmara nunca de cabeça para baixo; inclinação muda ≤ 2°; o centro do modelo nunca sai do ecrã.
Porquê: rodar é o gesto mais usado; saltos ou o modelo a fugir fazem a pessoa perder-se.

### A2 — Rodar para cima e para baixo sem virar
Tarefa: arrastar o dedo para cima e para baixo várias vezes, muito para além dos polos.
Critério: sem NaN; `up.y > 0` sempre; rolamento ≤ 0,5°; nenhum salto > 15° na direção da vista entre amostras.
Porquê: no SketchUp a vista nunca "capota"; capotar desorienta.

### A3 — Pinça aproxima para onde estão os dedos
Tarefa: pinça (afastar dedos ×3) num ponto fora do centro do ecrã.
Critério: o ponto do chão que estava sob a pinça continua ≤ 12 px do centro da pinça; distância da câmara a esse ponto ×0,2–0,7.
Porquê: para ver um detalhe (uma janela) aproxima-se nesse sítio; zoom só para o centro obriga a pan constante.

### A4 — Arrastar a vista com dois dedos
Tarefa: dois dedos movem 90,70 px juntos.
Critério: o ponto do chão sob os dedos segue-os (erro ≤ 12 px); a direção da vista não roda mais de 0,5°.
Porquê: pan previsível = "agarrar" o desenho.

### A5 — Voltar a uma vista boa
Tarefa: depois de baralhar a vista (pans e zoom-out), usar o comando "Ver tudo".
Critério: todos os vértices dentro do ecrã, modelo ocupa ≥ 35% da menor dimensão, câmara acima do chão. Regista-se o número de toques.
Porquê: é a rede de segurança de quem se perde.

### A6 — O modelo nunca se perde
Tarefa: 6 pans grandes + 4 pinças a afastar.
Critério: o modelo continua visível (≥ 3% do ecrã) **ou** existe um botão de recentrar com **1 toque** visível no ecrã principal (`[data-action=fit]`).
Porquê: o utilizador queixou-se de que é difícil mexer; ecrã vazio sem saída óbvia é o pior caso.

## B — Precisão

### B1 — Retângulo à mão, ligeiramente torto, sai direito
Tarefa: em perspetiva, arrastar a caneta ~160 px com 9 px de desvio e tremor.
Critério: 1 face nova; todas as arestas a ≤ 0,5° de um eixo; no chão (|y| < 1e-6).
Porquê: ninguém acerta o ângulo à mão; a app tem de endireitar.

### B2 — Retângulo na vista de cima, traço tremido
Tarefa: vista Cima (planta), arrasto tremido em diagonal.
Critério: arestas a ≤ 0,5° do eixo.

### B3 — Escrever medidas exatas `4;3`
Tarefa: 1 toque de caneta no chão, escrever `4;3`, Enter.
Critério: uma face 4,000 × 3,000 (±1 mm).

### B4 — Vírgula decimal
Tarefa: retângulo `4,5;3,25`, push/pull `2,7`.
Critério: 4,5 × 3,25 ±1 mm; altura de 0 a 2,700 ±1 mm (sobe a partir do chão).
Porquê: em Portugal escreve-se vírgula.

### B5 — Unidades
Tarefa: retângulo `450cm;325cm`, push `270cm`, depois push do topo `300mm`.
Critério: 4,5 × 3,25; altura 2,70; depois 3,00; continua com 6 faces (esticou, não criou faces internas).

### B6 — Corrigir escrevendo logo a seguir
Tarefa: desenhar um retângulo à mão e logo escrever `5;2`.
Critério: continua 1 face, agora 5 × 2 ±1 mm (como no SketchUp).

### B7 — Encaixe em vértice (endpoint)
Tarefa: começar um retângulo novo a 7 px do canto de um retângulo existente.
Critério: o novo retângulo tem um vértice **exatamente** (< 1e-6 m) nesse canto.

### B8 — Encaixe no ponto médio
Tarefa: começar a 6 px do meio de uma aresta.
Critério: um vértice exatamente no ponto médio.
Porquê: centrar portas/janelas sem fazer contas.

### B9 — Encaixe na aresta
Tarefa: começar a 5 px de uma aresta (a ¼ do comprimento).
Critério: o 1.º canto fica exatamente sobre a linha da aresta.

### B10 — Linha trava no eixo
Tarefa: ferramenta Linha, desenhar uma linha a 3° do eixo vermelho.
Critério: a aresta criada fica a ≤ 0,5° do eixo X.
Precisa: `data-tool="line"` e `model.e` ou faces.

### B11 — Linha com comprimento escrito
Tarefa: Linha, começar, apontar perto do eixo, escrever `3,5`.
Critério: aresta de 3,500 ±1 mm, alinhada ≤ 0,5°.

## C — Construir a casa

### C1 — Chão 6 × 4
Tarefa: Retângulo, toque no chão, `6;4`.
Critério: 1 face 6 × 4 ±1 mm em y = 0.

### C2 — Paredes 2,7 m com Push/Pull
Tarefa: Push/Pull no chão, `2,7`.
Critério: y de 0 a 2,700 ±1 mm; 6 faces; sólido fechado (cada aresta em exatamente 2 faces).

### C3 — Janela 1,2 × 1,1 com peitoril a 0,9 m
Tarefa: na parede da frente, janela 1,2 × 1,1 com o fundo a 0,90 m do chão (1 m do canto).
Critério: face 1,2 × 1,1 ±1 mm no plano da parede, **fundo a 0,900 ±1 mm**, e recortada na parede (buraco na face da parede).
Como o examinador tenta: se existir `tape`, cria guias a 0,9 e a 1,0 e encaixa o retângulo; senão, toca no ponto calculado (o que só passa se a app arredondar/encaixar para valores exatos).
Porquê: é a medida que o utilizador disse que "não fica direita".

### C4 — Porta 0,9 × 2,1 a tocar no chão
Tarefa: começar o retângulo na aresta de baixo da parede e escrever `0,9;2,1`.
Critério: face 0,9 × 2,1 ±1 mm, fundo em y = 0 ±1 mm, no plano exato da parede, e a parede deixa de existir por trás da porta (sem faces sobrepostas).

### C5 — Abrir a janela através da espessura da parede
Tarefa: parede 6 × 0,2 × 2,7; janela 1,2 × 1,1; Push/Pull para dentro `0,2`.
Critério: um segmento pelo centro da janela, de fora a fora, não atravessa nenhuma face (vão real); o sólido continua fechado (todas as arestas em 2 faces).
Porquê: no SketchUp empurrar até à face de trás abre o buraco.

### C6 — Esticar o topo de uma parede
Tarefa: Push/Pull no topo da parede, `0,3`.
Critério: altura +0,300 ±1 mm, número de faces igual (estica, não empilha).

### C7 — Paredes com espessura a partir do chão (Offset)
Tarefa: chão 6 × 4, Offset para dentro `0,2`, Push/Pull do anel `2,7`.
Critério: existem os dois contornos a 2,7 m e o chão interior 5,6 × 3,6 continua em y = 0.
Precisa: `data-tool="offset"`.

### C8 — Forma fechada com a Linha dá face
Tarefa: 5 pontos no chão com a Linha e fechar no 1.º.
Critério: aparece uma face plana de 5 lados nesses pontos (±5 cm).

## D — Robustez

### D1 — Desfazer/refazer exatos
Tarefa: 3 operações; 3× desfazer e 3× refazer com os botões.
Critério: cada estado é idêntico (vértices ±1e-9, mesmas faces) ao estado correspondente.

### D2 — Recarregar mantém o modelo
Critério: depois de `reload`, modelo idêntico.

### D3 — Sem erros na consola
Critério: nenhum `pageerror` nem `console.error` em todo o exame.

### D4 — Sem NaN
Critério: todos os vértices finitos em todos os modelos guardados durante o exame.

### D5 — Faces planas
Critério: desvio máximo de qualquer vértice ao plano da sua face < 1e-6 m.

### D6 — Sem duplicados nem degenerados
Critério: sem faces com o mesmo conjunto de vértices, faces com área < 1e-8, vértices repetidos (< 1e-6 m), arestas usadas por mais de 2 faces.

### D7 — Orientação coerente
Critério: cada aresta partilhada por 2 faces é percorrida em sentidos opostos (normais todas para fora).

### D8 — Sem faces sobrepostas (z-fighting)
Critério: nenhum par de faces paralelas a < 5 mm uma da outra que se sobreponha (faces "a 2 mm" contam como falha).
Porquê: faces sobrepostas piscam no ecrã e não se conseguem empurrar.

### D9 — Texto inválido não estraga nada
Tarefa: escrever `abc` e `4;;x` na caixa de medidas.
Critério: modelo igual e sem erros.

## E — UX no telemóvel

### E1 — Alvos de toque ≥ 44 px
Critério: todos os botões/campos visíveis (ecrã principal, paleta de cores, folhas Vistas e Projeto) ≥ 44 × 44 CSS px, a 412 e 390 px de largura.

### E2 — Nada sai do ecrã a 390 px
Critério: sem scroll horizontal, nenhum elemento fora da largura, texto da barra não cortado, controlos do ecrã de desenho não se sobrepõem — a 412 e 390 px.

### E3 — Medidas com o teclado aberto sem esconder o desenho
Tarefa: começar retângulo, tocar em `#vcbIn`; simula-se teclado de 360 px.
Critério: o campo fica visível; ≥ 45% da área visível é desenho; o canto em curso continua visível; escrever `4;3` cria o retângulo.
(Se a meta viewport tiver `interactive-widget=resizes-content` o layout é redimensionado; senão simula-se o Chrome Android: só o visual viewport encolhe e o browser desloca até ao campo.)

### E4 — A dica diz o passo seguinte
Critério: dica não vazia em todos os passos, muda depois do 1.º canto e ao começar o push/pull, depois do 1.º canto fala em medidas/canto, depois do retângulo sugere dar altura, ≤ 90 caracteres.

### E5 — O teclado deixa escrever `;` e unidades
Critério: `#vcbIn` não usa `inputmode` numérico, **ou** a app tem teclas `[data-key=";"]` e de unidades.
Porquê: o teclado numérico Android (inputmode=decimal) não tem `;` nem letras → `4;3` e `270cm` são impossíveis de escrever.

### E6 — Dedo navega, caneta desenha
Critério: com Retângulo ativo, arrastar o dedo mexe a câmara e não cria geometria; a caneta cria 1 face.

### E7 — Ferramentas essenciais existem
Critério: existem `select, line, rect, push, move, offset, tape, erase`.

### E8 — A caneta a pairar mostra o que vai acontecer
Critério: com Push/Pull, pairar a caneta sobre uma face muda > 400 píxeis (realce da face).
