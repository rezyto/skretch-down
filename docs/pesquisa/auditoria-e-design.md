# Skretch Down v0.3.2: auditoria de UI e proposta de design «Esquadro»

*Revisão de design de produto (ponto de vista: apps criativas profissionais). Telemóvel 412×915 a 2× (S24 Ultra), tablet 1280×800. Casa de demonstração montada pela interface real: paredes de 12×12 m, janela, porta, soalho, rodapé e 16 objetos.*

- Capturas do estado atual: `research-ui/audit/` (60 ficheiros, todos referidos abaixo)
- Maquetas da proposta: `research-ui/shots/`. Fontes HTML em `research-ui/mock/`, scripts em `research-ui/scripts/`
- Miniaturas renderizadas a partir dos geradores reais da biblioteca (61 peças): `research-ui/thumbs/`
- Renders do 3D proposto: `research-ui/mock/img/casa-*.png`

---

## 0. Veredicto direto

O utilizador tem razão. A app **funciona** (o motor é sólido: inferência, medidas exatas, vãos que cortam a parede, rodapé automático), mas a **pele é de protótipo**. Parece «feita por IA» por razões concretas e que se podem corrigir:

1. **Tudo tem o mesmo peso.** São 14 ferramentas em 14 botões iguais numa grelha 7×2, 6 ações iguais no inspetor, 13 categorias em chips de texto iguais e listas de linhas iguais com «›». Sem hierarquia não se percebe uma intenção.
2. **Explica em vez de mostrar.** Há frases longas e cortadas com «…» na linha de dica, um parágrafo de gestos no menu Projeto, notas técnicas nas Definições («Precisa da app nova», «8 px») e um bloco de texto na janela de atualização.
3. **Não há imagens.** A biblioteca mostra ícones de traço dentro de quadrados cinzentos, numa app que gera modelos 3D de todos os objetos. Não há miniaturas de projetos nem ilustrações.
4. **Usa os valores por omissão do sistema.** Azul `#1a6fe0`, interruptores e deslizadores Material, `<select>`, `<input type=color>` e campos numéricos de HTML com ponto decimal («0.85»), ao lado de vírgula noutros sítios («0,85»).
5. **O 3D é plano.** Luz Lambert, sem sombras nem oclusão, paredes bege, soalho laranja saturado e objetos cinzentos. Parece o SketchUp de 2010.
6. **Não há projetos.** Há um só documento, o título é o nome da app e, para fazer uma cópia de segurança, cola-se JSON numa caixa de texto.

---

## 1. Auditoria por ecrã

| # | Ecrã (captura) | Problemas concretos |
|---|---|---|
| 1 | **Primeiro arranque vazio**: `01-primeiro-arranque-vazio.png` | Grelha cinzenta infinita e três eixos, e mais nada: sem convite, sem modelo para começar, sem ilustração. A linha de dica «Linha — Toca onde começa a linha» é a única orientação, com letra de 13 px no fundo. A ferramenta ativa por omissão é **Linha**, e não **Parede**, embora o produto seja «desenhar casas». A barra de medidas (X/Y/Z, «Medida —») ocupa cerca de 70 px sem fazer nada. O título «Skretch Down / Guardado» diz o nome da app e não o do projeto. |
| 2 | **A desenhar paredes**: `02-parede-a-desenhar.png` | O feedback é bom (o comprimento aparece na caixa), mas a confirmação «Bloqueado no eixo vermelho» é um *toast* preto que tapa o botão **Concluir**. O botão Concluir (azul, à esquerda) só aparece neste estado e fica longe do polegar direito. Não aparece cota sobre o modelo junto da linha. |
| 3 | **Teclado de medidas**: `03-teclado-medidas.png`, `03b-teclado-com-valor.png` | É o melhor componente da app: teclas grandes, m/cm/mm. Problemas: o rótulo «Comprimento — em metros, ou escreve cm / mm» tem duas linhas de explicação; a tecla «;» é críptica (separador de 2 valores) e devia chamar-se «×» ou «larg.;comp.»; o teclado tapa 45 % do ecrã sem pré-visualização; o *toast* sobrepõe-se ao teclado; não há histórico de valores recentes (4,20 · 2,70 · 0,15). |
| 4 | **Casa mobilada**: `04-casa-mobilada.png` | O 3D é plano (sem sombras). A cama ficou **fora da casa**: o toque da caneta acertou na face exterior da parede e o objeto foi colocado aí. Falta prioridade ao chão e vista de raio X. O *toast* «Rodapé colocado» fica a flutuar a meio do ecrã. |
| 5 | **14 ferramentas ativas**: `10-ferramenta-00-select.png` … `10-ferramenta-13-erase.png` | A grelha 7×2 de botões idênticos é o principal fator de «cara de IA». A única diferença de estado é um fundo azul-claro. O jargão vem em inglês (Push/Pull, Offset). Os separadores verticais criam grupos que ninguém percebe. As dicas ficam cortadas: «Parede: … (0,15 × 2,70 m - muda nas D…», «Offset: Toca numa face para desenhar um contorno paralelo por …», «Fita: … ou mede ent…». **Rodar** só diz «Toca num objeto para o rodar 90°», o que não é uma ferramenta, é uma ação. **Objetos** escurece o ecrã e abre uma folha (`10-ferramenta-09-library.png`): mistura «ferramenta» com «navegação». **Chão** mostra uma barra de materiais com 5 amostras sem nome visível até tocar (`10-ferramenta-10-floor.png`). |
| 6 | **Biblioteca, 13 categorias**: `20-biblioteca-*.png` | Em todas, um ícone de traço numa caixa cinzenta + nome; nenhuma miniatura. As categorias são chips só com texto, em scroll horizontal e cortados («Armários e estantes», «Ilu»). Grelhas com buracos (Rodapés tem uma peça, Cadeiras três). Não há pesquisa, favoritos, recentes, contagem nem medidas no cartão. A folha tapa 40 a 60 % e a altura muda de categoria para categoria (salta). |
| 7 | **Detalhe do objeto**: `21-biblioteca-detalhe-objeto.png` | A pré-visualização 3D existe, mas cinzenta e sem sombra. Os parâmetros parecem uma folha de cálculo: `input type=number` com **ponto** («0.85», «0.9»), `<select>` nativo, seletor de cor nativo. A frase «(largura × fundo × altura)» explica o que um desenho de cota mostraria. O botão «Colocar» fica à esquerda e pequeno. |
| 8 | **Colocar objeto**: `22-colocar-objeto-fantasma.png`, `23-toast-objeto-colocado.png` | O nome aparece cortado («Poltr…»). Há três botões iguais (Rodar 90°, Medidas, Terminar) e o *toast* «Poltrona colocado» (concordância de género errada) tapa os botões. O fantasma é bom; a etiqueta «no chão» é útil, mas não tem estilo. |
| 9 | **Inspetor do objeto selecionado**: `24-inspetor-objeto-selecionado.png` | Tabela X/Y/Z/L/P/A com números alinhados à direita: parece um formulário de ERP. Seis botões-mosaico iguais (Apagar só muda a cor do texto). O inspetor **fica aberto ao trocar para Pintar/Chão/Rodapé** (`25`, `26`, `27`) e tapa metade da cena. Na planta tapa a planta (`31-vista-planta.png`). |
| 10 | **Pintar / Chão / Rodapé**: `25-pintar-materiais.png`, `26-chao.png`, `27-rodape.png` | A paleta de pintura são 8 quadrados de cor sem nome nem textura. A dica de Rodapé é boa, mas sem demonstração. |
| 11 | **Menu Vistas**: `30-menu-vistas.png` | Lista de 6 linhas com «›» para algo que o **cubo de vistas** e o botão Planta já fazem. Há quatro caminhos para a mesma função (cubo, botão planta, folha de vistas e, no tablet, o segmentado 3D/Planta/Frente/Lado). |
| 12 | **Planta**: `31-vista-planta.png` | O *toast* «Planta: arrastar desloca, dois dedos aproximam» aparece de cada vez, duas vezes por cima do inspetor. «Sair da planta» é um botão-etiqueta azul a meio do topo: é um modo em vez de uma vista. |
| 13 | **Menu Projeto (#menuSheet)**: `32-menu-projeto.png`, `32b-menu-projeto-fim.png` | É o ecrã mais «programador» da app. «Copiar projeto (texto, para cópia de segurança)», uma **caixa para colar JSON**, «Carregar texto colado» e um parágrafo de 6 linhas sobre gestos. Não há lista de projetos, nome, miniatura, duplicar, partilhar, exportar imagem nem a ação de ficheiro do Android (SAF). |
| 14 | **Definições**: `33-definicoes-0.png` … `33-definicoes-3.png` | A estrutura é boa (secções), mas o aspeto é genérico. Os interruptores e deslizadores são Material azuis por omissão. «Interface: Normal / Minimal» e «Tema» são segmentados de texto sem pré-visualização. As notas técnicas expõem o interior: «Precisa da app nova», «Distância mínima para arrastar 8 px». A secção **Projeto** repete o menu com ligações azuis. O botão «Repor valores de origem» em vermelho fica no fim sem confirmação visível. |
| 15 | **Toasts**: em `02`, `03`, `04`, `23`, `24`, `31` | Comprimido preto com letra de 15 px, ao centro, sobre conteúdo interativo. Não há ação «Anular», ícone nem tipo (informação, aviso ou sucesso). Usa-se como muleta para explicar a UI. |
| 16 | **Janela de atualização**: `34-janela-atualizacao.png` | Um parágrafo de 7 linhas com instruções do Android («toca em «Definições», ativa «Permitir desta fonte»…»), as notas da *release* em bruto num `<pre>` e botões azuis genéricos. Não há ilustração, versão em destaque nem lista de novidades com ícones. |
| 17 | **Tema escuro**: `40-tema-escuro.png`, `41-escuro-definicoes.png`, `42-escuro-biblioteca.png` | A UI fica escura, mas a **cena 3D fica igual**: soalho laranja-pastel e paredes bege num fundo quase preto, sem relação entre si. As grelhas da biblioteca no escuro mostram caixas cinzentas sobre cinzento. |
| 18 | **Minimal**: `50-minimal.png`, `51-minimal-submenu.png`, `52-minimal-escuro.png` | A ideia é boa (coluna à esquerda com submenus). Na execução: ícones de 20 px sem nome; o submenu sai para o centro da cena; o inspetor flutua a meio do modelo; a dica flutua no fundo sem fundo próprio (baixo contraste sobre a grelha). |
| 19 | **Tablet**: `60-tablet-vazio.png` … `65-tablet-escuro.png` | Barra de 14 ícones minúsculos sem nomes no topo e enormes zonas vazias. A biblioteca abre como **modal pequeno ao centro** (inconsistente com a folha do telemóvel). O inspetor lateral é bom, mas as ações ficam no fundo, à direita, longe do contexto. A barra de medidas fica escondida no fundo. |

**Transversal:** a Inter é carregada do Google Fonts (a APK sem rede cai na letra do sistema, por isso tem de ir no pacote). A cor de ação é o azul genérico. Não há movimento (as folhas aparecem sem mola) nem vibração em lado nenhum, embora exista a opção «Vibrar ao encaixar».

---

## 2. Os 10 maiores problemas, por ordem de impacto

1. **Barra de 14 ferramentas iguais** (`10-*`). Mata a hierarquia e o alcance com uma mão, e é o principal sinal de «gerado». → Doca de 5 grupos com faixa de opções contextual.
2. **3D plano e sem materiais** (`04`, `antes-depois-3d.png`). O utilizador pediu «mais realista». → Sombras, *tone mapping* ACES, textura de soalho e corte escuro no topo das paredes. Já foi demonstrado com o próprio modelo em `mock/img/casa-*.png`.
3. **Biblioteca sem imagens, pesquisa, favoritos nem recentes** (`20-*`). → Cartões com miniatura 3D renderizada (`thumbs/`), pesquisa, categorias por divisão e uma barra «Colocar».
4. **Sem gestão de projetos** (`32-*`). Colar JSON não é uma funcionalidade. → Galeria «Os teus projetos», ficheiro `.skd`, importar e exportar pelo seletor de ficheiros do Android, duplicar e partilhar imagem.
5. **Inspetor em forma de tabela que fica aberto** (`24`–`27`, `31`). → Menu de contexto junto da seleção, com manipuladores no 3D, e inspetor só quando se pede «Medidas».
6. **Toasts a explicar e a tapar** (todos). → Snackbar com «Anular», acima da doca, e dicas visuais no próprio modelo (cotas, eixos).
7. **Dicas em frases longas e cortadas.** → Microtexto de até 6 palavras + demonstração animada na primeira vez (aprendizagem progressiva).
8. **Linguagem e componentes por omissão** (azul, interruptores, `<select>`, ponto decimal). → Sistema Esquadro: tokens, componentes próprios, vírgula decimal sempre e letra monoespaçada para medidas.
9. **Primeiro arranque vazio e sem tutorial** (`01`). → Ecrã «Uma casa começa com uma parede.» + plantas prontas + tutorial interativo de 3 passos.
10. **Colocação que falha atrás de paredes** (`04`: cama fora de casa) e **4 caminhos para as vistas.** → Prioridade ao chão / raio X ao colocar; manter o cubo + o seletor 3D/Planta e tirar a folha Vistas.

---

## 3. Investigação: o que faz as apps profissionais parecerem trabalhadas

- **Shapr3D: menus que se adaptam à seleção.** Depois de pré-selecionar, o menu mostra as ferramentas que fazem sentido (face → Offset Face, perfil → Extrude, corpo → Move/Rotate), com «More» para o resto ([Adaptive UI](https://support.shapr3d.com/hc/en-us/articles/7873882619548)). Na revisão da interface, separaram superfícies **dinâmicas** de superfícies **fixas**, para «you never have to search for your tools», e marcaram visualmente as partes fixas como «âncoras» ([Behind the UI refresh](https://shapr3d.com/blog/behind-the-shapr3d-user-interface-refresh)).
  → Para nós: a doca é fixa e a faixa de opções e o menu de contexto são dinâmicos.
- **SketchUp para iPad: Search / Omnibar.** Encontra e corre comandos, faz pesquisa por conceito («transparent» → X-ray), mostra atalhos e, com Apple Pencil, aceita escrita à mão ([Omnibar](https://help.sketchup.com/en/sketchup-ipad/omnibar)). A barra principal fica à esquerda, a ferramenta extra fica atrás de «…» e **as 3 últimas ferramentas usadas ficam na barra** ([Primary tools](https://help.sketchup.com/en/sketchup-ipad/primary-sketchup-ipad-tools)). O Entity Info mostra área para faces, comprimento para arestas, material e etiquetas para componentes ([Entity Info](https://help.sketchup.com/en/sketchup-ipad/entity-info-panel)).
  → Para nós: o ecrã «Procurar ferramenta ou objeto» (`procurar.png`), etiquetas no inspetor do tablet e ferramentas recentes na coluna Minimal.
- **Procreate: biblioteca com pré-visualização real** de cada pincel, conjunto «Recent» no topo com até 8 pincéis, fixação de favoritos e pesquisa ao arrastar para baixo ([Brush Library](https://help.procreate.com/procreate/handbook/brushes/brush-library)). O **QuickMenu** é radial, com 6 botões, e abre com toque ou arrasto-e-solta; é personalizável e tem perfis ([QuickMenu](https://help.procreate.com/procreate/handbook/interface-gestures/quickmenu)).
  → Para nós: miniaturas 3D, «Usados há pouco», favoritos e um menu rápido radial no botão da S Pen.
- **Planner 5D:** catálogo de mais de 8 400 itens, alternância 2D/3D e «Snapshot» com luz, texturas e sombras realistas como argumento de venda ([App Store](https://apps.apple.com/app/planner-5d-room-house-design/id606173978)). O realismo do render **é** o produto aos olhos do utilizador.
- **Morpholio Trace:** a força está nas ferramentas de escala (Scale Pen, Instant Scale, réguas, áreas). Os utilizadores queixam-se de passos a mais para desenhar paredes ([App Store](https://apps.apple.com/app/morpholio-trace-sketch-cad/id547274918)).
  → Para nós: a parede tem de ser o caminho mais curto da app.
- **Linear:** temas gerados em LCH a partir de 3 variáveis (base, acento, contraste) em vez de 98; Inter Display nos títulos e Inter no texto; menos «chrome» azul para um aspeto mais neutro e intemporal ([How we redesigned the Linear UI](https://linear.app/blog/how-we-redesigned-the-linear-ui)).
  → Para nós: tokens pequenos e uma fonte de títulos com personalidade.
- **Material 3 Expressive (2025):** molas físicas (*spatial springs* para posição e *effects springs* para cor e opacidade), 35 formas com *morphing*, tipografia variável mais expressiva e vibração com intenção ([9to5Google](https://9to5google.com/2025/05/13/android-16-material-3-expressive-redesign/)). O One UI (Samsung) segue a ideia de zona de visualização em cima e zona de interação em baixo, com títulos grandes no topo das listas ([One UI](https://developer.samsung.com/one-ui/index.html)).
  → Para nós: as Definições com título grande e tudo o que é interativo na metade de baixo.
- **S Pen na Web/WebView:** os *Pointer Events* distinguem `pointerType:"pen"`, o pairar (hover) e o botão do corpo da caneta (`buttons` com o bit 2), e a borracha tem o valor 32 ([W3C Pointer Events](https://www.w3.org/TR/pointerevents/)). As Air Actions por Bluetooth chegam como *key events*, mas só se permite uma ação remota por app ([Samsung Air Actions](https://developer.samsung.com/galaxy-spen-remote/air-actions.html)).
  → Para nós: «botão da caneta + toque = menu rápido» e cursor de pré-visualização ao pairar; é viável sem SDK nativo.

---

## 4. Linguagem de design proposta: **«Esquadro»**

> O esquadro é o instrumento de quem desenha casas: rigoroso, de papel e grafite, com um único traço de cor. A app deve parecer um **caderno de arquiteto português**, e não um painel de administração.

### 4.1 Marca
- **Símbolo:** um quadrado escuro com cantos de 12 px e a casa desenhada num **único traço** (chão → parede → telhado → parede, a acabar para dentro), terminando num **ponto terracota**, o bico do lápis. Ver o canto superior esquerdo de todas as maquetas e `mock/icons.js → mark()`.
- **Nome no ecrã:** «Skretch Down» em Bricolage Grotesque 800, só na galeria. Dentro do projeto mostra-se **o nome do projeto** («Casa da Praia»).

### 4.2 Cor (tokens em `mock/esquadro.css`)

| Papel | Claro | Escuro | Uso |
|---|---|---|---|
| Papel (fundo) | `#F4EFE6` | `#171513` | fundo, palco 3D |
| Cartão | `#FFFDF9` | `#24211D` | superfícies flutuantes |
| Linha | `#DDD3C2` | `#35302A` | contornos de 1 px |
| Grafite (tinta) | `#1F1B17` | `#F3EEE6` | texto, estado «ligado» forte |
| **Terracota** | `#D4552A` | `#EE7448` | **uma única** cor de ação: FAB, botão principal, ferramenta ativa |
| **Azulejo** | `#2457A6` | `#6E9BE6` | **seleção** e edição no 3D (caixa, manipuladores, valor em edição) |
| Eixos | X `#D8453B` · Y `#3A9A57` · Z `#2F6FD6` | iguais | convenção SketchUp, só para eixos e cotas |

Regra: **terracota = fazer** e **azulejo = selecionado**. Não há outro azul na UI. As sombras são castanhas quentes (`rgba(60,40,20,…)`) e não pretas.

### 4.3 Tipografia (todas OFL 1.1, para incluir na APK; licenças verificadas nos pacotes `@fontsource`)
- **Bricolage Grotesque** 600–800 para títulos, nome do projeto e cabeçalhos de folhas. Tem carácter e é ligeiramente irregular, «de desenho». `letter-spacing: -0.02 a -0.03em`.
- **Inter** 400–700 para toda a UI.
- **JetBrains Mono** 500–600 para **todas as medidas**, coordenadas e o teclado de medidas. Dá números tabulares e o ar «técnico» de cota.
- **Instrument Serif Itálico**: uma única vez, no ecrã vazio («com uma parede.»), como assinatura editorial.
- Escala: 38 / 28 / 19 / 15 / 13 / 11,5 px. Rótulos de secção em maiúsculas, 12 px e espaçamento de 0,08em.

### 4.4 Ícones
Grelha de 24, traço de 1,75 e pontas redondas (`mock/icons.js`). No estado ativo, o ícone fica sobre fundo terracota-claro (`--terra-soft`) com o traço em terracota-escuro. Sem ícones preenchidos genéricos. Nos objetos, **a miniatura 3D substitui o ícone**.

### 4.5 Ilustração e estados vazios
- Desenho de linha em grafite + um ponto terracota (a mesma gramática do símbolo).
- O fundo do palco é uma grelha de papel em perspetiva que se esbate no topo (`vazio.png`).
- Cada estado vazio tem um título com personalidade, uma linha de ajuda e no máximo 3 ações grandes.

### 4.6 Movimento (molas, à Material 3 Expressive)
- **Folhas:** mola com `stiffness 380` e `damping 32` (cerca de 280 ms), com ligeira ultrapassagem. Saem com 180 ms *ease-in*.
- **Menu de contexto:** escala de 0,92 → 1 a partir do ponto de seleção, em 160 ms, e opacidade em mola de efeitos.
- **Ferramenta ativa:** o fundo desliza entre botões da doca (*shared indicator*) em 220 ms.
- **Encaixe:** o ponto pulsa uma vez (de 1 a 1,35 e volta, 120 ms) e o rótulo do eixo aparece em 90 ms.
- **Colocar objeto:** o fantasma «assenta» com uma mola de 6 mm de queda.
- **Anular:** o objeto volta para trás em 200 ms (a origem do movimento é visível).
- Respeitar `prefers-reduced-motion` e passar a cortes cruzados de 120 ms.

### 4.7 Vibração e som
- **Vibração** (Capacitor Haptics, desligável): `light` ao encaixar num ponto ou eixo, `medium` ao fechar uma divisão, `success` ao colocar um objeto e `selection` em cada «tique» do deslizador de medidas.
- **Som:** desligado por omissão. Opcionalmente, um clique de lápis seco a 25 % de volume ao fechar uma divisão.

---

## 5. Redesenho por componente

### 5.1 Doca + faixa de opções (substitui a grelha 7×2), visível em `menu-contexto.png` e `vazio.png`
- São **5 lugares** na zona do polegar: **Selecionar · Desenhar · [Objetos] · Editar · Acabar**.
  - Desenhar = Parede, Linha, Retângulo, Medir.
  - Editar = Puxar, Mover, Rodar, Contorno, Apagar.
  - Acabar = Pintar, Chão, Rodapé.
  - Objetos é o **FAB terracota** ao centro.
- Um toque usa a última ferramenta do grupo. Um toque longo, ou arrastar para cima, abre o leque do grupo (como os ícones com «•»).
- **Faixa de opções** contextual por cima da doca. Para Parede: `Espessura 15 cm` `Altura 2,70` `Ao centro`. Para Puxar: `Repetir última` `Criar nova face`. Isto substitui as dicas longas.
- **Nomes PT de verdade:** Push/Pull → **Puxar**, Offset → **Contorno**, Fita → **Medir**.
- A **barra de medidas** só existe enquanto se desenha. Aparece como cápsula em letra monoespaçada junto à doca, com os eixos como pontos coloridos.

### 5.2 Menu de contexto junto da seleção: `menu-contexto.png`
- É um cartão flutuante com seta, que aponta para o objeto. A primeira linha tem miniatura, nome e medidas em monoespaçada. A segunda tem as ações **Mover · Rodar · Duplicar · Medidas · Tecido · Mais**.
- **No 3D:** caixa azulejo, alças nos cantos da base, **anel de rotação** com alça (que encaixa a 15° e a 90°) e cotas nas arestas.
- **S Pen:** ao pairar, o cursor pré-visualiza o encaixe; **botão da caneta + toque** abre o **menu rápido radial** (6 lugares personalizáveis, como o QuickMenu do Procreate); a borracha da caneta (quando existir) apaga.
- **Toque longo** num objeto com o dedo abre o mesmo menu.
- Para faces e arestas, as ações mudam (à Shapr3D): face → Puxar, Pintar, Contorno; aresta → Mover, Dividir, Medir.

### 5.3 Biblioteca: `biblioteca.png`
- Folha a 88 %: título «Objetos» em Bricolage, «61 peças · tudo editável à medida» e fechar.
- **Pesquisa** («Procurar sofá, janela, candeeiro…»), com escrita à mão pela S Pen.
- **Categorias por divisão**, em chips com ícone e contagem: Favoritos · Sala · Quarto · Cozinha · Banho · Portas e janelas · Luz. As categorias por tipo ficam em subsecções.
- **«Usados há pouco»** numa fila de 84 px.
- **Grelha 2×N de cartões com miniatura 3D renderizada** a partir do gerador real (`thumbs/*.png`, script `scripts/thumbs.py`), com nome, medidas em monoespaçada e ♥. O selo «Na casa ×1» diz o que já foi usado.
- Ao tocar num cartão, ele fica marcado e aparece a **barra «Poltrona · 85 × 90 × 85 cm · Colocar ›»**. Pode-se também **arrastar o cartão diretamente para o modelo**. As medidas editam-se depois, no inspetor, e não antes.

### 5.4 Inspetor: `inspetor.png` (telemóvel) e o painel em `tablet.png`
- Abre a partir de «Medidas» ou com toque duplo no objeto. É uma meia-folha com miniatura, nome em Bricolage e o caminho «Sala · Sofás».
- Segmentado **Medidas | Acabamento | Posição**.
- Cada medida tem a cor do eixo, valor grande em monoespaçada com vírgula, −/+ e uma **régua para arrastar** (vibra a cada cm). «Manter proporções» é um interruptor.
- Acabamento com **amostras redondas** de tecido ou madeira (nada de seletores de cor nativos) e «Pernas» com mini-miniaturas.
- Barra fixa: Duplicar, Rodar, Apagar (ícones) e **Feito** (terracota).
- **Fecha automaticamente** ao trocar de ferramenta.
- No tablet é um painel lateral com os separadores **Objeto / Casa / Etiquetas**, uma árvore «Na casa» (como um *outliner*) e etiquetas como as Tags do SketchUp.

### 5.5 Menus e folhas, sem listas simples
- **Projeto → Galeria «Os teus projetos»** (`galeria.png`):
  - cartões com render, data e m²;
  - cartão «Novo projeto»;
  - Recentes, Favoritos, Pastas;
  - **Importar** (`.skd`, `.json`, `.obj`) pelo *Storage Access Framework*;
  - por projeto: Duplicar, Renomear, Partilhar imagem, Exportar OBJ/PNG/PDF da planta.
  - O texto JSON sai da UI (fica no ficheiro).
- **Vistas:** sai a folha. Ficam o cubo e o seletor 3D/Planta; Frente e Lado ficam no cubo ou na pesquisa.
- **Definições** (`definicoes.png`), em estilo One UI:
  - título grande e secções com mosaicos de ícone coloridos;
  - **Normal/Minimal com mini-pré-visualizações**, Tema com amostras;
  - S Pen e toque com deslizadores próprios (valor em monoespaçada, marca de valor por omissão, «Lento/Rápido»);
  - sem notas técnicas;
  - Projeto sai daqui.

### 5.6 Primeiro ecrã e tutorial
- **Vazio** (`vazio.png`): «Uma casa começa *com uma parede.*» e três caminhos — **Desenhar paredes** (principal), **Planta pronta** (Estúdio / T1 / T2 / Moradia) e **Abrir ficheiro**. Uma marca de destaque assinala «Desenhar» na doca.
- **Tutorial de 3 passos interativo** (`onboarding.png`): 1) Desenhar, 2) Navegar (os dedos rodam e aproximam), 3) Mobilar (arrastar um sofá).
  - Em cada passo, o utilizador **faz** a ação sobre um alvo tracejado; avança sozinho quando acerta.
  - Pode-se saltar e repetir a partir de «Aprender».
  - Nada de parágrafos de gestos.

### 5.7 Toasts e snackbars
- Snackbar escura **acima da doca** (nunca ao centro), com ícone + texto curto + **«Anular»** em terracota-claro, durante 4 s. Ver o estilo `.toast` em `esquadro.css`.
- As confirmações de encaixe («Bloqueado no eixo vermelho») passam a **etiqueta no próprio modelo**, junto do cursor, com a cor do eixo, como em `onboarding.png`.
- A dica de navegação da planta aparece **uma vez** na vida da app.

### 5.8 Procurar ferramenta ou objeto: `procurar.png`
- A lupa do topo (no tablet, Ctrl+K) abre uma paleta que mistura **objetos** (com miniatura), **ferramentas e ações** («Mudar medidas da janela selecionada»), **definições** e **cenas**.
- Pesquisa por sinónimos (como a pesquisa por conceito do SketchUp): «janela» encontra o peitoril.
- Aceita escrita à mão com a S Pen.

### 5.9 Janela de atualização
- Ilustração (o símbolo com «0.4.0» em Bricolage), 3 novidades com ícones, botões «Mais tarde» / **«Atualizar»**.
- As instruções de instalação da APK só aparecem **se** a instalação falhar, em passos numerados com capturas.

### 5.10 3D mais realista (o pedido principal): `antes-depois-3d.png`, `mock/img/casa-*.png`
Já implementado como prova em `scripts/hero.py`, com o mesmo three.js da app:
- `MeshStandardMaterial` + `HemisphereLight` quente + sol direcional com `PCFSoftShadowMap` (mapa de 2048 no telemóvel);
- `ACESFilmicToneMapping`, `SRGBColorSpace`;
- **textura de soalho** procedimental (canvas, sem ficheiros);
- **topo das paredes em grafite** (corte de planta), arestas a 35 % em vez de pretas;
- sombra de contacto no exterior e grelha de papel.

Próximos passos:
- SSAO ou AO cozida por vértice nos cantos;
- texturas para azulejo, tijolo e betão;
- vidro com transmissão nas janelas;
- **modo «Fotografia»** (render com mais amostras e sol a uma hora do dia) para partilhar, que é o «Snapshot» do Planner 5D.

No tema escuro, a cena passa a «noite» (`casa-telemovel-escuro.png`), em vez de manter o fundo bege.

---

## 6. Plano por fases

### S: 1 a 2 semanas (o maior ganho de perceção com o menor risco)
1. Tokens Esquadro + fontes **incluídas** na APK (Bricolage, Inter, JetBrains Mono, todas OFL) + ícones novos. Terracota/azulejo em vez do azul.
2. **3D:** sombras, ACES, soalho procedimental, topo das paredes escuro, arestas suaves (código de `scripts/hero.py`). Ligar a opção «Qualidade: Bateria / Normal / Alta».
3. **Miniaturas da biblioteca** geradas no primeiro arranque (o mesmo pipeline de `scripts/thumbs.py`, guardadas em IndexedDB) + cartões em 2 colunas + medidas em monoespaçada.
4. Snackbar acima da doca com «Anular»; *toasts* explicativos fora; vírgula decimal em todo o lado; corrigir «Poltrona colocado» → «Poltrona colocada» (género por item).
5. A barra de medidas só aparece a desenhar; as dicas passam a no máximo 6 palavras; nomes PT (Puxar, Contorno, Medir).
6. O inspetor fecha ao trocar de ferramenta; a colocação dá prioridade ao chão (corrige a cama fora de casa).

### M: 3 a 6 semanas
1. **Doca de 5 grupos + faixa de opções** + leque por toque longo; coluna Minimal com as 3 ferramentas recentes.
2. **Menu de contexto junto da seleção** + manipuladores 3D (anel de rotação, alças, cotas); toque longo; **botão da S Pen + toque → menu rápido radial**; pré-visualização ao pairar.
3. **Galeria de projetos** + formato `.skd` (zip com JSON + miniatura) + importar e exportar pelo SAF + partilhar PNG.
4. **Biblioteca completa:** pesquisa, favoritos, recentes, categorias por divisão, arrastar para o modelo.
5. Novas **Definições** (pré-visualizações, deslizadores próprios, vibração ligada).
6. Molas e vibração em todas as transições.

### L: 2 a 3 meses
1. **Procurar ferramenta ou objeto** (paleta universal com sinónimos e escrita à mão).
2. **Tutorial interativo de 3 passos** + plantas prontas (Estúdio/T1/T2/Moradia) + secção «Aprender».
3. **Modo Fotografia** (render de qualidade com hora do sol, AO, vidro) e cenas guardadas.
4. Tablet: painel Objeto/Casa/Etiquetas, *outliner*, **linha de histórico** com miniaturas (como em `tablet.png`) e Ctrl+K.
5. Materiais reais (texturas) e mais objetos; etiquetas/camadas (Tags).

---

### Índice de ficheiros
- **Auditoria:** `research-ui/audit/01-…65-*.png`
- **Maquetas:** `research-ui/shots/` (todas a 2×)
  - ecrãs: `vazio.png`, `onboarding.png`, `biblioteca.png`, `menu-contexto.png`, `inspetor.png`, `definicoes.png`, `galeria.png`, `procurar.png`, `tablet.png`
  - antes/depois: `antes-depois-{vazio,biblioteca,inspetor,definicoes,projetos,selecao,3d,tablet}.png`
- **Fontes das maquetas:** `research-ui/mock/*.html`, `esquadro.css`, `icons.js`, `chrome.js`, `fonts/`
- **Scripts:**
  - `research-ui/scripts/audit.py` (percorre os ecrãs)
  - `thumbs.py` (miniaturas)
  - `hero.py` (casa e render)
  - `shoot.py` (maquetas para PNG)
