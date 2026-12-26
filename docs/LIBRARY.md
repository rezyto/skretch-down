# Biblioteca de objetos — Skretch Down

Ficheiro único: `src/library/library.js` (JavaScript simples, sem dependências). No browser fica em `window.Library`; no node, `require('src/library/library.js')`. Para a app o carregar, a integração deve pôr `<script src="library/library.js"></script>` no sítio de `<!--LIBRARY-->` em `src/index.html`.

## API
- `Library.items` — lista de objetos `{id, name, cat, icon, params, mount, build(params), dims(params)}`.
  - `build(params)` → `{geo:{v,e,f}, cut?}`. Os parâmetros que faltam usam o valor por omissão. Números em texto (`"0,9"`, `"0.9"`) são convertidos e limitados a min/max. Escolhas ou cores inválidas voltam ao valor por omissão.
  - `dims(params)` → `{w, d, h, y0}`: a caixa que o objeto ocupa (largura em X, fundo em Z, altura em Y a partir de `y0`). Os testes usam-na.
  - `mount`: `floor` (chão), `wall` (parede, com «Altura ao chão»), `ceiling` (teto, com «Altura do teto»), `counter` (bancada) ou `opening` (vão).
- `Library.cats` — `[{id, name}]`.
- `Library.materials` — 16 materiais de chão e parede `{id, name, color, pattern: wood|tile|stone|carpet|plain, scale}` (`scale` = tamanho da peça ou tábua, em metros).
- `Library.skirting(pts, {height=0.08, thickness=0.015, closed=true, gaps=[], side, color})` → `geo`.
- `Library.get(id)`, `Library.build(id, params)`.

## Convenções
- Metros. Y para cima. A origem fica no centro da base e no chão (y = 0). A frente olha para +Z e as costas ficam em z = −profundidade/2; a frente fica em +profundidade/2 e o objeto está centrado em X.
- Objetos de parede e de teto: a origem continua no chão. A geometria começa na altura dada pelo parâmetro `elev` («Altura ao chão») ou termina em `ceil` («Altura do teto»). Assim, quem os pousa no chão ou os encosta a uma parede não tem de somar alturas. **A interface não deve marcar estes objetos com `wall: true`**, senão a altura conta duas vezes.
- Janelas e portas: `cut = {w, h, sill}` (as portas têm `sill: 0`). A caixilharia ou o aro ocupa exatamente x ∈ [−w/2, w/2] e y ∈ [sill, sill+h], com a origem no chão (como em `K.openingForInst`). No fundo, a peça vai de −depth/2 a +depth/2, em que `depth` é a espessura do caixilho ou do aro. Nas portas convém igualar o aro à espessura da parede.
- Geometria: cada peça é uma casca fechada com vértices próprios. As faces são planas, com `o` virado para fora (regra da mão direita) e `h: []`. `e` contém todas as arestas dos contornos, sem repetir. As peças podem tocar-se ou cruzar-se, como num grupo do SketchUp.
- Formas: caixas, cilindros facetados (12 ou 16 lados, 24 em peças redondas grandes como mesa, tapete ou espelho) e perfis extrudidos (portátil, cortinado, exaustor, rodapé). Desenhos originais, sem marcas.
- Televisão e monitor: a largura e a altura do ecrã vêm da diagonal em polegadas, com a proporção 16:9 (ou 21:9 no monitor). Moldura de 8 mm.
- Sofá com chaise: a palavra «Direita» refere-se a quem olha o sofá de frente (+X).
- Mesa de jantar com cadeiras: as cadeiras fazem parte do mesmo objeto. Ficam meio metidas debaixo do tampo e estreitam quando a mesa é curta. Com 8 lugares vão 3 de cada lado e 1 em cada topo.

## Rodapé
`skirting(pts, opts)`: `pts` = `[[x,y,z]]` (a altura vem do 1.º ponto) ou `[[x,z]]`. Num contorno fechado, a tira vai para dentro, seja qual for o sentido do contorno. Num contorno aberto vai para a esquerda, ou para a direita com `side:'right'`. Faz cantos em meia-esquadria e ignora pontos repetidos. Em ângulos muito agudos (< ~30°), a ponta fica direita em vez de em meia-esquadria. `gaps = [[ini, fim]]` são distâncias ao longo do contorno, contadas a partir do 1.º ponto. Num contorno fechado, um vão que passe pelo 1.º ponto continua do outro lado.

## Testes
- `node tests/library/test.js`: todos os itens com os valores por omissão, nos mínimos, nos máximos e com 18 combinações aleatórias (semente fixa). Verifica: tempo (< 20 ms), números finitos, faces planas e não degeneradas, cascas fechadas e com orientação coerente, volume positivo em cada peça, arestas iguais aos contornos, caixa igual a `dims()` (± 1 mm), cut igual aos parâmetros e caixilho dentro do vão, ecrã 16:9 com a diagonal certa, e rodapé (dentro da divisão, meia-esquadria, vãos, segmentos nulos, forma em L, ângulo agudo).
- `tests/library/preview.html`: folha de contactos com three.js. Procura o three.js em `../../../skretch-libtest/node_modules/three` (ou `?three=URL`). Opções: `?cat=`, `?ids=`, `?variant=1` (escolhas seguintes), `?extreme=min|max`, `?cols=`, `?cell=`.

## Itens

### Sofás (5)

| id | Nome | Parâmetros |
|---|---|---|
| `sofa-2` | Sofá de 2 lugares | Largura (1,6; 1,2–2), Profundidade (0,9; 0,75–1,1), Altura (0,85; 0,65–1), Pernas (Madeira/Metal/Sem pernas), Cor do tecido |
| `sofa-3` | Sofá de 3 lugares | Largura (2,1; 1,8–2,6), Profundidade (0,9; 0,75–1,1), Altura (0,85; 0,65–1), Pernas (Madeira/Metal/Sem pernas), Cor do tecido |
| `poltrona` | Poltrona | Largura (0,85; 0,65–1,1), Profundidade (0,9; 0,75–1,1), Altura (0,85; 0,65–1), Pernas (Madeira/Metal/Sem pernas), Cor do tecido |
| `sofa-chaise` | Sofá com chaise longue | Largura (2,6; 2–3,6), Profundidade total (1,6; 1,3–2), Profundidade do assento (0,95; 0,8–1,1), Altura (0,85; 0,65–1), Chaise (vista de frente) (Direita/Esquerda), Pernas (Madeira/Metal/Sem pernas), Cor do tecido |
| `puff` | Puff | Largura (0,5; 0,35–0,9), Profundidade (0,5; 0,35–0,9), Altura (0,42; 0,3–0,5), Forma (Quadrado/Redondo), Cor do tecido |

### Mesas (5)

| id | Nome | Parâmetros |
|---|---|---|
| `mesa-jantar` | Mesa de jantar | Largura (1,6; 1–3), Profundidade (0,9; 0,7–1,2), Altura (0,75; 0,7–0,8), Lugares (4/6/8), Com cadeiras (Sim/Não), Pés (Quatro pernas/Painéis), Cor da madeira, Cor das cadeiras (assento) |
| `mesa-centro` | Mesa de centro | Largura (1,1; 0,6–1,6), Profundidade (0,6; 0,4–1), Altura (0,42; 0,3–0,55), Forma (Retangular/Redonda), Cor |
| `mesa-apoio` | Mesa de apoio | Largura (0,5; 0,3–0,8), Profundidade (0,5; 0,3–0,8), Altura (0,55; 0,4–0,75), Forma (Quadrada/Redonda), Cor do tampo |
| `secretaria` | Secretária | Largura (1,2; 0,8–1,8), Profundidade (0,6; 0,5–0,8), Altura (0,75; 0,7–0,8), Gavetas (Bloco à direita/Bloco à esquerda/Sem gavetas), Cor do tampo, Cor da estrutura |
| `mesa-cozinha-redonda` | Mesa de cozinha redonda | Diâmetro (1; 0,7–1,4), Altura (0,75; 0,7–0,8), Cor do tampo, Cor do pé |

### Cadeiras (3)

| id | Nome | Parâmetros |
|---|---|---|
| `cadeira-jantar` | Cadeira de jantar | Largura (0,45; 0,38–0,55), Profundidade (0,5; 0,42–0,6), Altura (0,9; 0,75–1,1), Cor da madeira, Cor do assento |
| `cadeira-escritorio` | Cadeira de escritório | Largura (0,62; 0,55–0,75), Profundidade (0,62; 0,55–0,75), Altura (1,05; 0,9–1,25), Braços (Sim/Não), Cor |
| `banco-alto` | Banco alto | Largura (0,4; 0,32–0,5), Profundidade (0,4; 0,32–0,5), Altura do assento (0,75; 0,6–0,85), Forma (Redondo/Quadrado), Encosto (Não/Sim), Cor do assento, Cor das pernas |

### Quarto (4)

| id | Nome | Parâmetros |
|---|---|---|
| `cama-solteiro` | Cama de solteiro | Largura (0,96; 0,86–1,1), Comprimento (2,06; 1,96–2,26), Altura da cabeceira (1; 0,7–1,3), Cor da estrutura, Cor do edredão |
| `cama-casal` | Cama de casal | Largura (1,46; 1,3–1,66), Comprimento (2,06; 1,96–2,26), Altura da cabeceira (1; 0,7–1,3), Cor da estrutura, Cor do edredão |
| `cama-king` | Cama king size | Largura (1,86; 1,7–2,06), Comprimento (2,06; 1,96–2,26), Altura da cabeceira (1; 0,7–1,3), Cor da estrutura, Cor do edredão |
| `mesa-cabeceira` | Mesa de cabeceira | Largura (0,45; 0,35–0,6), Profundidade (0,4; 0,3–0,5), Altura (0,5; 0,4–0,7), Gavetas (1/2/3), Pernas (Sim/Não), Cor |

### Armários e estantes (5)

| id | Nome | Parâmetros |
|---|---|---|
| `roupeiro` | Roupeiro | Largura (1,5; 0,8–3), Profundidade (0,6; 0,5–0,7), Altura (2,2; 1,8–2,6), Portas (2/3/4), Abertura (Batente/Correr), Cor, Cor dos puxadores |
| `comoda` | Cómoda | Largura (1; 0,6–1,6), Profundidade (0,45; 0,35–0,55), Altura (0,85; 0,6–1,2), Filas de gavetas (3/4/5), Colunas (1/2), Cor, Cor dos puxadores |
| `estante` | Estante | Largura (0,8; 0,4–2), Profundidade (0,3; 0,2–0,45), Altura (1,8; 0,8–2,4), Compartimentos (3/4/5/6), Costas (Sim/Não), Livros (Sim/Não), Cor |
| `movel-tv` | Móvel de TV | Largura (1,8; 1–2,6), Profundidade (0,4; 0,3–0,5), Altura (0,5; 0,35–0,7), Frentes (Portas/Gavetas), Pernas (Sim/Não), Cor, Cor do nicho |
| `aparador` | Aparador | Largura (1,6; 1–2,4), Profundidade (0,45; 0,35–0,55), Altura (0,8; 0,65–1), Portas (2/3/4), Cor, Cor das pernas |

### Cozinha (9)

| id | Nome | Parâmetros |
|---|---|---|
| `bancada-base` | Bancada (módulo baixo) | Largura (0,6; 0,3–1,2), Profundidade (0,6; 0,55–0,65), Altura (0,9; 0,85–0,95), Frentes (Portas/Gavetas/Gaveta e portas), Cor das frentes, Cor do tampo |
| `armario-superior` | Armário superior | Largura (0,6; 0,3–1,2), Profundidade (0,35; 0,3–0,4), Altura (0,7; 0,35–0,95), Altura ao chão (base) (1,45; 1,2–1,8), Portas (1/2), Cor |
| `coluna-forno` | Coluna de forno | Largura (0,6; 0,6–0,7), Profundidade (0,6; 0,55–0,65), Altura (2,1; 1,9–2,4), Equipamento (Forno e micro-ondas/Forno), Cor |
| `frigorifico` | Frigorífico | Largura (0,6; 0,55–0,95), Profundidade (0,65; 0,6–0,75), Altura (1,85; 0,8–2), Tipo (Combinado/Duas portas (americano)), Cor |
| `fogao` | Fogão com forno | Largura (0,6; 0,5–0,9), Profundidade (0,6; 0,55–0,65), Altura (0,9; 0,85–0,92), Cor |
| `placa` | Placa de encastrar | Largura (0,6; 0,3–0,9), Profundidade (0,52; 0,45–0,55), Altura da bancada (0,9; 0,7–1), Zonas (4/2/5) |
| `lava-loica` | Lava-loiça com móvel | Largura (0,8; 0,6–1,2), Profundidade (0,6; 0,55–0,65), Altura (0,9; 0,85–0,95), Cubas (1/2), Cor das frentes, Cor do tampo |
| `ilha` | Ilha de cozinha | Largura (1,8; 1,2–3), Profundidade (0,9; 0,8–1,2), Altura (0,9; 0,85–0,95), Balanço para bancos (atrás) (0,3; 0–0,4), Cor das frentes, Cor do tampo |
| `exaustor` | Exaustor de chaminé | Largura (0,6; 0,5–1), Profundidade (0,5; 0,4–0,6), Altura (0,9; 0,5–1,2), Altura ao chão (base) (1,55; 1,4–1,8), Cor |

### Casa de banho (5)

| id | Nome | Parâmetros |
|---|---|---|
| `sanita` | Sanita | Largura (0,38; 0,34–0,45), Profundidade (0,65; 0,55–0,72), Altura (0,8; 0,7–0,9), Cor |
| `lavatorio` | Lavatório com móvel | Largura (0,8; 0,5–1,2), Profundidade (0,46; 0,4–0,55), Altura (0,85; 0,8–0,9), Frentes (Portas/Gavetas), Cor do móvel |
| `base-duche` | Base de duche com resguardo | Largura (0,9; 0,7–1,4), Profundidade (0,9; 0,7–1,2), Altura (com chuveiro) (2; 1,8–2,2), Resguardo (Frontal/Canto/Sem resguardo), Cor da base |
| `banheira` | Banheira | Largura (1,7; 1,4–1,9), Profundidade (0,75; 0,7–0,9), Altura (0,55; 0,45–0,6), Cor |
| `espelho` | Espelho | Largura (0,6; 0,3–1,2), Altura (0,8; 0,4–1,4), Espessura (0,025; 0,015–0,05), Altura ao chão (base) (1,1; 0,6–1,6), Forma (Retangular/Redondo), Moldura (Sim/Não), Cor da moldura |

### Iluminação (5)

| id | Nome | Parâmetros |
|---|---|---|
| `candeeiro-pendente` | Candeeiro de teto (pendente) | Diâmetro (0,35; 0,15–0,7), Altura do abajur (0,25; 0,1–0,5), Distância do teto ao fundo (0,8; 0,3–1,5), Altura do teto (2,6; 2,2–3,5), Forma (Cone/Cilindro/Globo), Cor do abajur |
| `plafonier` | Candeeiro de teto (plafonier) | Diâmetro (0,4; 0,2–0,8), Altura (0,1; 0,05–0,2), Altura do teto (2,6; 2,2–3,5), Cor |
| `candeeiro-pe` | Candeeiro de pé | Diâmetro do abajur (0,4; 0,25–0,6), Altura (1,6; 1,2–1,9), Cor do abajur, Cor da base |
| `candeeiro-mesa` | Candeeiro de mesa | Diâmetro do abajur (0,3; 0,15–0,45), Altura (0,5; 0,3–0,7), Cor do abajur, Cor da base |
| `aplique` | Aplique de parede | Largura (0,15; 0,1–0,3), Profundidade (0,15; 0,1–0,25), Altura (0,25; 0,15–0,4), Altura ao chão (base) (1,8; 1,4–2,2), Cor |

### Eletrónica (5)

| id | Nome | Parâmetros |
|---|---|---|
| `televisao` | Televisão | Polegadas (diagonal) (55; 32–85), Suporte (Pé/Parede), Altura ao chão (na parede) (1; 0,4–1,8), Cor |
| `monitor` | Monitor | Polegadas (diagonal) (24; 19–34), Formato (16:9/21:9), Cor |
| `computador-torre` | Computador (torre) | Largura (0,2; 0,15–0,25), Profundidade (0,45; 0,35–0,5), Altura (0,45; 0,35–0,5), Cor |
| `portatil` | Portátil | Largura (0,34; 0,28–0,42), Profundidade da base (0,24; 0,18–0,3), Cor |
| `colunas` | Coluna de som | Largura (0,18; 0,12–0,35), Profundidade (0,25; 0,15–0,4), Altura (0,32; 0,2–1,2), Cor |

### Decoração (4)

| id | Nome | Parâmetros |
|---|---|---|
| `tapete` | Tapete | Largura (2; 0,6–4), Profundidade (1,4; 0,4–3), Forma (Retangular/Redondo), Cor, Cor do centro |
| `planta` | Planta em vaso | Largura da folhagem (0,5; 0,25–1,2), Altura (1; 0,3–2,2), Diâmetro do vaso (0,3; 0,15–0,6), Tipo (Arbusto/Árvore), Cor do vaso |
| `quadro` | Quadro | Largura (0,6; 0,2–1,6), Altura (0,4; 0,2–1,2), Espessura (0,03; 0,015–0,05), Altura ao chão (base) (1,3; 0,6–1,9), Estilo (Abstrato/Liso), Cor da moldura, Cor da tela |
| `cortinado` | Cortinado | Largura (1,6; 0,6–4), Profundidade (0,12; 0,06–0,25), Altura (2,5; 1,5–3,2), Estado (Aberto/Fechado), Cor |

### Janelas (6)

| id | Nome | Parâmetros |
|---|---|---|
| `janela-fixa` | Janela fixa | Largura (1; 0,3–3), Altura (1,2; 0,3–2,6), Peitoril (altura ao chão) (0,9; 0–2), Espessura do caixilho (0,07; 0,05–0,2), Cor do caixilho |
| `janela-batente-1` | Janela de batente (1 folha) | Largura (0,7; 0,4–3), Altura (1,2; 0,4–2,6), Peitoril (altura ao chão) (0,9; 0–2), Espessura do caixilho (0,07; 0,05–0,2), Cor do caixilho, Puxador (Direita/Esquerda) |
| `janela-batente-2` | Janela de batente (2 folhas) | Largura (1,2; 0,7–3), Altura (1,2; 0,4–2,6), Peitoril (altura ao chão) (0,9; 0–2), Espessura do caixilho (0,07; 0,05–0,2), Cor do caixilho |
| `janela-correr` | Janela de correr (2 folhas) | Largura (1,6; 0,7–3), Altura (1,2; 0,4–2,6), Peitoril (altura ao chão) (0,9; 0–2), Espessura do caixilho (0,07; 0,05–0,2), Cor do caixilho |
| `janela-basculante` | Janela basculante | Largura (0,6; 0,3–3), Altura (0,4; 0,3–2,6), Peitoril (altura ao chão) (1,6; 0–2), Espessura do caixilho (0,07; 0,05–0,2), Cor do caixilho |
| `porta-janela` | Porta-janela (2 folhas) | Largura (1,4; 0,8–3), Altura (2,1; 1,8–2,6), Peitoril (altura ao chão) (0; 0–2), Espessura do caixilho (0,07; 0,05–0,2), Cor do caixilho |

### Portas (4)

| id | Nome | Parâmetros |
|---|---|---|
| `porta-simples` | Porta simples | Largura do vão (0.6/0.7/0.8/0.9/1), Altura (2; 1,9–2,4), Espessura do aro (parede) (0,15; 0,1–0,4), Puxador (Direita/Esquerda), Cor da folha, Cor do aro |
| `porta-dupla` | Porta dupla | Largura do vão (1,4; 1,1–2), Altura (2; 1,9–2,4), Espessura do aro (parede) (0,15; 0,1–0,4), Cor das folhas, Cor do aro |
| `porta-correr` | Porta de correr (embutida) | Largura do vão (0.6/0.7/0.8/0.9/1), Altura (2; 1,9–2,4), Espessura do aro (parede) (0,15; 0,1–0,4), Puxador (Direita/Esquerda), Cor da folha, Cor do aro |
| `porta-entrada` | Porta de entrada | Largura do vão (0.8/0.9/1/1.1), Altura (2,1; 2–2,4), Espessura do aro (parede) (0,2; 0,12–0,4), Puxador (Direita/Esquerda), Cor da folha, Cor do aro |

### Rodapés (1)

| id | Nome | Parâmetros |
|---|---|---|
| `rodape-reto` | Rodapé (troço reto) | Comprimento (1; 0,1–6), Altura (0,08; 0,04–0,15), Espessura (0,015; 0,008–0,03), Cor |
