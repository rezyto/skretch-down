# Skretch Down v0.4 — Design moderno: direção «Estirador»

Ficheiros: `tokens.css` (tokens e componentes), `mockup.html?s=<ecrã>&t=dark`, `icon.svg`, capturas em `shots/` (o «antes» está em `shots/before/`).
Ecrãs da maqueta: `main draw keypad selected inspector library drawer onboard update splash empty toast`, em `phone-*` (412×915), `tab-*` (800×1280) e `dex-*` (1280×800), cada um claro e escuro.

## 1. O que está hoje (crítica honesta, a partir das capturas)
- **O cromado come o modelo.** Cabeçalho opaco (57 px) mais barra de 14 ferramentas em 2 filas (≈100 px) deixam ~73 % do ecrã para o 3D. As etiquetas de 10–11 px ficam apertadas e «Selecionar» quase não cabe no botão ativo.
- **O laranja #e8590c com texto branco dá 3,6:1** e falha AA nas etiquetas pequenas. O acento cobre o botão inteiro e pesa demais.
- **Sobreposições.** O toast («Rodapé colocado») fica por cima da barra do objeto selecionado (07-selected). A barra do objeto parte em 2 linhas e corta «Medidas». O título fica «Skretch Do…».
- **As folhas parecem formulários.** Definições e Medidas são listas de `<input>` cruas. Na biblioteca há ícones minúsculos, quando a app já gera pré-visualizações 3D ótimas (`#libPrev`).
- **Teclado:** está bem resolvido, mas o visor da medida (`#padDisp`) quase não se vê e as unidades misturam-se com os números.
- **DeX:** a regra `@media (min-width:900px){nav{14 colunas}}` vem antes da regra base e por isso perde: em 1280 px continuam 2 filas de 7, com botões de 180 px de largura (bug de 1 linha).
- **O modo escuro funciona,** mas é só uma inversão: cartões e campos têm o mesmo tom e falta hierarquia.

## 2. Referências
- Shapr3D: «ilhas» fixas e partes contextuais que aparecem conforme a seleção. Trocaram ícones de linha por ícones preenchidos, com mais contraste num ambiente cheio de linhas ([blog](https://shapr3d.com/blog/behind-the-shapr3d-user-interface-refresh)).
- SketchUp para iPad: barra inicial com as ferramentas comuns, conjunto expandido atrás de «⋮», barra de modo por ferramenta, barra de contexto da seleção e caixa de medidas ([ajuda](https://help.sketchup.com/en/sketchup-ipad/getting-started)).
- Material 3 Expressive: barra flutuante para ações contextuais e cor «vibrante» para assinalar um modo temporário ([9to5Google](https://9to5google.com/2025/05/18/material-3-expressive-toolbars/)).
- One UI: em cima fica a área de ver, em baixo a de interagir (alcance do polegar) ([Samsung](https://developer.samsung.com/one-ui/layout/basic.html)).
- Procreate QuickMenu: menu radial junto à caneta ([handbook](https://help.procreate.com/procreate/handbook/interface-gestures/quickmenu)).
- Planner 5D: catálogo em folha com miniaturas grandes ([suporte](https://support.planner5d.com/en/articles/5897736-catalogue-menu-ios)).

## 3. Direção «Estirador»
A mesa de desenho do arquiteto: papel quente, grafite e um só acento terracota. O modelo é o protagonista e a interface flutua por cima dele em ilhas de vidro fosco.

**Princípios**
1. **O modelo primeiro:** nada opaco a toda a largura. São ilhas com 10 px de margem e o 3D vê-se por baixo.
2. **Cima para ver, baixo para fazer** (One UI): ferramentas, medida e inspector ficam em baixo. Em cima ficam só o projeto, desfazer/refazer, a vista e a dica.
3. **Contexto, não menus:** cada ferramenta mostra as suas opções numa fila de chips. Cada seleção mostra as suas ações no inspector.
4. **Números são heróis:** medidas em algarismos tabulares, grandes e sempre legíveis.
5. **Um acento, com significado:** terracota só para o que está ativo ou é primário. Vermelho, verde e azul são só dos eixos.

## 4. Sistema visual

### Cor (light-dark(); ver `tokens.css`)
| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--sd-canvas` | #EEF0F2 | #1B1E23 | fundo 3D |
| `--sd-bg` | #F4F2EE | #121316 | ecrãs inteiros |
| `--sd-surface` | #FFFFFF | #1C1D21 | folhas, cartões |
| `--sd-surface-2` | #F7F5F1 | #25272C | campos, teclas |
| `--sd-surface-3` | #EFECE6 | #2E3036 | premido |
| `--sd-glass` | #FFF @84 % | #1E1F24 @80 % | ilhas (blur 18 px) |
| `--sd-ink` | #1B1C1F (17:1) | #F1EFEA (14,6:1) | texto |
| `--sd-ink-2` | #5B5E66 (6,5:1) | #A9ACB3 (7,4:1) | secundário |
| `--sd-line` / `-2` | #E6E2DA / #D3CDC2 | #2E3036 / #3D4048 | divisórias |
| `--sd-accent` | **#C2410C** (branco 5,2:1) | **#FF8A57** (tinta #1A0E07 7,3:1) | primário |
| `--sd-accent-soft` / `--sd-on-soft` | #FDEBE1 / #9A3412 | #3A2219 / #FFB08C | ferramenta ativa |
| eixos | #E03131 · #2F9E44 · #1C7ED6 | iguais | X · Y · Z |
| perigo / sucesso | #C92A2A / #2B8A3E | #FF6B6B / #69DB7C | |

Os aliases antigos (`--bg --panel --ink --quiet --line --acc --acc-ink --red --green --blue`) apontam para os novos tokens, para o JS e o updater não partirem.

### Tipografia
Inter **local** em `vendor/` (resolve R-29), com `cv11`/`ss01`. Escala: 10,5 (micro, etiquetas do dock e títulos de secção em maiúsculas com +0,07 em) · 12 · 13 · 15 (corpo) · 17 · 20 (títulos de folha, −0,02 em) · 24 · 38 (visor do teclado). Pesos 500/600/650/700. Todos os números levam `font-variant-numeric: tabular-nums`.

### Ícones
Grelha de 24 px, traço de 1,75, pontas redondas (a família atual, afinada). **Estado ativo duotone:** a forma principal (`.f`) ganha um preenchimento de 22 %. É a lição do Shapr3D (formas cheias leem melhor no meio de linhas) sem perder a leveza.

### Espaço, raio, elevação
Grelha de 4 (4–32). Raios: 8 · 12 (botões de ícone) · 16 (teclas, ferramentas) · 22 (ilhas) · 28 (folhas e dock). Elevação: `e1` (segmentos), `e2` (ilhas), `e3` (folhas e modais), mais um contorno interno de 1 px (`--sd-hair`) que funciona em claro e escuro.

### Movimento
120 ms (premir: escala 0,92–0,96) · 200 ms (cor, estado) · 320 ms (folhas, entrada do inspector). Curvas: `cubic-bezier(.2,0,0,1)` padrão, `(.05,.7,.1,1)` para entradas e uma «mola» `(.34,1.45,.64,1)` ao ativar uma ferramenta. Com `prefers-reduced-motion`, todas as durações vão a 0 e ficam só as mudanças de opacidade e cor. A câmara (ver tudo, mudar de vista) anima em 350 ms, ou salta de imediato.

### Hápticos
Padrões: encaixe (inferência ganha) 8 ms · confirmar medida ou fechar parede 15 ms · bloquear eixo 10+10 ms · erro [20,40,20]. Usar `@capacitor/haptics` (nativo, impactos *light/medium*). Até haver APK novo, cai para `navigator.vibrate`. Tudo respeita a definição «Vibrar ao encaixar», que hoje não faz nada (R-26).

## 5. Layout

### Telemóvel retrato (412×915) — `phone-main`, `phone-draw`
- **Topo:** à esquerda, a ilha do **projeto** (`#menu`: marca, nome, «● Guardado», chevron). À direita, a ilha **↶ ↷ | ⚙** (`#undo #redo #settingsBtn`).
- **Dica** (`#hint`): pílula de vidro centrada, com o ícone da ferramenta.
- **Coluna de vista** (direita): **cubo de vista** (`#views`: tocar abre as vistas; arrastar orbita em v0.5), `#fitBtn [data-action=fit]` e Camadas.
- **Eixos** (`#locks`): coluna à esquerda, só enquanto se desenha. Quadrados X/Y/Z com letra (não depende só da cor) e cadeado.
- **Dock** (`#tools`): ilha flutuante com raio 28. Fila 1: **separadores de grupo** Desenhar · Construir · Mobilar · Editar, mais «Todas». Fila 2: **trilho com deslize horizontal** das 14 ferramentas, agrupadas com divisórias e com o fim esbatido a sugerir que há mais. Tocar num grupo desliza o trilho até ele. A ferramenta ativa fica em `accent-soft` com etiqueta forte. «Selecionar» vem primeiro.
- **Barra contextual** (`.ctx`) por cima do dock: o chip da ferramenta (vibrante) e as opções. Parede: Espessura · Altura · Alinhar. Retângulo: Divisão completa. Objetos: Rodar.
- **Cápsula de medida** (`#value`, à direita, por cima do dock) e, à esquerda, **Dedo** (`#fingerBtn`) e **Concluir** (`#doneBtn`, acento).
- **No viewport:** traço provisório com pontas, etiqueta «4,20 m» a meio e etiqueta de inferência («No eixo verde») na cor do eixo.

### Gaveta «Todas» — `phone-drawer`
Folha com uma grelha de 4 colunas por grupo e uma secção Vista (Ver tudo, Camadas, Cotas, Isolar). Os botões usam **`data-tool-alias`** e nunca `data-tool`: o exame faz `querySelector` do primeiro `[data-tool]` e um duplicado escondido partia o toque.

### Teclado de medidas — `phone-keypad`
O dock esconde-se e a folha sobe. Visor grande (38 px), com o rótulo da operação e o eixo bloqueado. Por baixo, as unidades **m | cm | mm** num controlo segmentado (`[data-key=m|cm|mm]`) e o botão de fechar. A grelha tem 4 colunas: 7 8 9 ⌫ / 4 5 6 ; / 1 2 3 ± / , 0 **Aplicar** (2 colunas). Todos os `data-key` atuais ficam (`Backspace`, `-`, `Enter`…). Termina com uma linha de ajuda («4;3» para retângulos). As teclas têm 54 px.

### Seleção e inspector — `phone-selected`, `phone-inspector`
Na **espreitadela** (por cima do dock, que continua tocável): miniatura, nome, medidas e fechar (`#instClose`). Depois 5 ações em mosaico: Rodar (`#instRot`), Copiar, Medidas, Desagrupar, **Apagar** a vermelho. Quando se puxa para cima, **expande** com parâmetros ao vivo: passos − valor + (tocar no valor abre o teclado), amostras de tecido e um segmentado para as pernas. Pontos de encaixe da folha: 0 · espreitar (~170 px) · 60 % · 92 %. No viewport, a caixa de seleção leva cantos em acento.

### Biblioteca — `phone-library`
Folha a 92 % com pesquisa, chips de categoria com ícone (`#libCats [data-cat]`) e uma **grelha de 2 colunas com miniaturas 3D reais** (geradas uma vez com o `pv` e guardadas em cache como dataURL), nome e medidas, mais um ♥ para favoritos. Ao escolher, a folha baixa para «espreitar» com Colocar, e a colocação mostra a fila contextual (Rodar 90° · Medidas · Terminar = `#placeBar`).

### Tablet (800×1280) — `tab-*`
O dock mostra as 14 ferramentas numa só fila, sem separadores de grupo (os divisores bastam). O inspector é uma **ilha à direita** (340 px), o teclado é uma folha centrada de 440 px e a biblioteca uma folha de 560 px.

### DeX / paisagem (1280×800) — `dex-*`
No topo, a ilha do projeto, as **vistas em segmentado ao centro** (`[data-view=iso|plan|front|right]` + ver tudo) e ↶ ↷ ⚙. À esquerda fica o painel **Camadas** (Paredes, Vãos, Mobília, Cotas, com contagem e 👁). À direita, um **inspector fixo** de 336 px, com Posição e Camada. O cubo flutua junto ao inspector. O dock fica centrado no espaço livre. Teclado físico: atalhos (L Linha, R Retângulo, P Push, M Mover, Espaço Selecionar, Ctrl+Z). Uma folha de atalhos abre com «?». Ao passar o rato, as dicas aparecem com 400 ms de atraso.

### Telemóvel paisagem
O dock passa a **trilho vertical à esquerda** (64 px, só ícones, etiqueta da ferramenta ativa). Topo compacto, inspector à direita (300 px) e teclado à direita em 2 colunas de 360 px.

### Paleta junto à caneta (v0.4, opcional)
Um toque longo com a S Pen (ou o botão lateral) abre um **anel com 6 ações** à volta da ponta: Selecionar, Linha, Push/Pull, Mover, Desfazer e Última ferramenta. A escolha faz-se num gesto (largar em cima). As ações são configuráveis nas Definições. É o QuickMenu do Procreate, perfeito para a S Pen.

## 6. Momentos
- **Splash** (`*-splash`): radial terracota suave, ícone de 112 px, «Casas à medida, com a caneta», barra fina e a versão. No Android, splash nativo de fundo liso com o ícone (Android 12+), passando sem salto para este ecrã.
- **Ícone** (`icon.svg`): mantém a casa isométrica do ícone atual (continuidade), agora clara sobre um *squircle* terracota em gradiente, com uma cota na base e uma S Pen a acabar o beiral. É preciso a versão *adaptive icon* (frente/fundo) e uma monocromática para os ícones temáticos.
- **Estado vazio** (`*-empty`): «Projeto em branco», com 3 arranques: Desenhar paredes · Divisão 4 × 3 m · Abrir exemplo.
- **Primeira utilização** (`*-onboard`): 3 marcas-guia com foco recortado. (1) Parede + medida. (2) Dedos: 1 roda, 2 aproximam, toque com 2 desfaz. (3) Objetos e o inspector. Há «Saltar» sempre e pode repetir-se nas Definições. Guarda `skretch.onboard.v1`.
- **Toasts** (`*-toast`): pílula escura em baixo, acima da medida, com ação opcional («Desfazer»). 2,5 s, ou 5 s se tiver ação. Uma de cada vez. Com `role=status`.
- **Atualização** (`*-update`): cartão com faixa (0.3.2 → 0.4.0), 3 novidades com ícone, barra de progresso com MB e «Mais tarde / Atualizar». Mantém `#skretch-update`, `role=dialog` e `data-action` dos botões. Muda só o CSS inline do `updater.js` para usar os tokens.
- **Definições:** em grupos, como cartões de 16 px de raio. Interruptores em vez de caixas de seleção, passos para as medidas e segmentados para o tema (Auto/Claro/Escuro) e as unidades.

## 7. Migração

**Fase 1 — só CSS (seguro, nenhum id muda), ~1 dia**
1. Trocar o `:root` pelo de `tokens.css`. Os aliases antigos continuam.
2. Inter local. Ícones a 1,75 com duotone (acrescentar `class="f"` às formas, que é HTML mas não mexe em ids).
3. `header` como ilhas flutuantes (`position:absolute`, vidro). `#app` passa a grelha de 1 linha e o `#stage` ocupa tudo.
4. `nav#tools` como dock flutuante: com `flex` + `overflow-x:auto`, os 14 botões ficam no mesmo elemento. Corrigir o bug da ordem do `@media` no DeX.
5. Novo visual para `#value`, `#pad`/`#padGrid` (4 colunas: basta reordenar `PADK`, que é 1 linha de JS), `.sheet`, `.actbar` (como espreitadela), `#toast` (vai para baixo) e o modal do updater.
6. Tema escuro com superfícies em 3 níveis. Passar o `clearColor` do Three.js a `--sd-canvas`.

**Fase 2 — reestruturar o JS (média), ~3–4 dias**
- Separadores de grupo no dock, que fazem `scrollIntoView` do primeiro botão do grupo. Gaveta «Todas» com `data-tool-alias`.
- Barra contextual `.ctx` por ferramenta (registo `tool.options`).
- Inspector: `#instBar` passa a folha com pontos de encaixe e parâmetros ao vivo (reaproveita `libParams`). Os ids `inst*` ficam.
- Cubo de vista em SVG/Canvas (toque nas faces → `setView`). Segmentado de vistas no DeX.
- Miniaturas em cache na biblioteca, pesquisa e favoritos.
- Estado vazio, marcas-guia, botão Voltar do Android (R-17: fechar folha → cancelar → sair com 2 toques).
- Layouts de paisagem e DeX por `@media (orientation)` + `matchMedia` no JS.

**Fase 3 — nativa (precisa de APK)**
`@capacitor/haptics`, splash nativo, *adaptive icon*, paleta da S Pen (o botão lateral precisa do SDK S Pen Remote).

**Contrato do exame (não pode partir)**
- `#tools button[data-tool=…]` existem os 14, **visíveis** e tocáveis no telemóvel. O trilho desliza, mas o `tap` do Playwright faz *scroll into view*. Nenhum duplicado com `data-tool`.
- O dock nunca fica tapado pelo inspector na espreitadela. No inspector expandido e no teclado esconde-se, mas aí o exame não toca em ferramentas. **A validar a correr `run_exam.py` em cada fase.**
- `#vcbIn` está sempre no DOM e é visível quando a ferramenta pede medida. `[data-key]` visíveis só com o teclado aberto (o exame filtra por `vis`).
- `#undo #redo` sempre visíveis. `[data-action=fit]`: o primeiro visível é o `#fitBtn` (no DeX, o do segmentado). `[data-view]` no `#viewSheet` e no segmentado do DeX. `#views` continua a abrir a folha.
- `#locks button[data-lock]` com os mesmos valores (0, 1, 2, cur).

**Acessibilidade**
- Alvos ≥ 44 px (ferramentas 56×52, teclas 54, ações do inspector 62).
- AA: todos os pares texto/fundo da tabela ≥ 4,5:1. O `--sd-ink-3` só se usa em elementos desativados.
- Foco visível em azul (`--sd-focus`, 2,5 px), distinto do acento.
- Folhas com `role=dialog`, `aria-modal`, Escape e Voltar fecham, e o foco volta ao botão de origem (R-32).
- Eixos com letra além da cor. As cores das amostras têm nome («Cinzento-claro»). Pode fazer-se zoom ao texto (tirar `user-scalable=no`, porque a navegação 3D trata os gestos no canvas).
