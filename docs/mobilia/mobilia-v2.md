# Skretch Down: Mobília v2 (móveis editáveis ao pormenor)

> **Pedido:** «editar a mobília para conseguir imitar qualquer tipo de casa ao detalhe, desde os móveis, tudo direitinho».
> **Escolhido:** as quatro formas de editar: (a) medidas e peças, (b) materiais por peça, (c) construtor de móveis por módulos, (d) editar como desenho.
> **Entregáveis:** este documento, o protótipo do motor em `proto/` (com 10 testes a passar) e seis maquetas com 3D real em `shots/`.

| Ecrã | Ficheiro |
|---|---|
| Editor, separador Medidas (teclado de medidas aberto) | `shots/editor-medidas.png` |
| Editor, separador Peças (braços do sofá selecionados) | `shots/editor-pecas.png` |
| Editor, separador Materiais (tampo da mesa) | `shots/editor-materiais.png` |
| Construtor de cozinha numa parede de 3,00 m | `shots/cozinha.png` |
| Roupeiro sem portas, interior por coluna | `shots/roupeiro-interior.png` |
| Catálogo, «Os meus móveis» | `shots/meus-moveis.png` |

Todos os 3D das maquetas são **renderizações reais** com o three r128 da app. O gerador é o protótipo `proto/furn2.js`, e nada foi desenhado à mão. As maquetas usam os tokens `tokens.css` e as fontes da app.

---

## 0. Resumo

1. **Um móvel passa a ser uma árvore de peças.** Cada peça tem nome, papel (tampo, porta, gaveta, pé…), forma paramétrica, ranhura de material e regras escritas em fórmulas, como `porta.largura = (W − 2·esp)/nP`. É a ideia dos *Dynamic Components* do SketchUp, mas tipada e pensada para o telemóvel.
2. **Os projetos antigos não mudam.** Cada definição já guarda a geometria gerada. Um móvel v1 abre e desenha-se como antes, e só passa a v2 quando a pessoa toca em «Editar móvel».
3. **Há um editor de ecrã inteiro com 3D vivo e quatro separadores:** Medidas, Peças, Materiais e Variantes.
   - Tocar numa peça no 3D seleciona-a: fica com contorno azul e aparece uma barra com Esconder, Isolar e Separar.
   - As medidas escrevem-se num teclado próprio que aceita contas («200+40»).
4. **O construtor de módulos trata cozinhas, roupeiros e estantes como «corridas» ao longo de uma parede.**
   - A bancada, o rodapé, a frente entre bancada e armários e os armários superiores geram-se sozinhos.
   - Uma folga de até 15 cm leva um remate automático. Uma folga maior gera um aviso com a largura de módulo que cabe.
5. **Os materiais vão por ranhura** (corpo, frentes, puxadores, tampo, tecido…). Há 27 materiais de 6 famílias, cada um com tingimento e tamanho real do padrão. Encaixa no pipeline PBR da v0.4.1 «Luz».
6. **«Separar em desenho» tem dois níveis:** em peças (um grupo por peça, com nome e material) ou em geometria solta. A app diz o que se perde: parâmetros, fórmulas e peças automáticas.
7. **Plano:** 6 fases, cerca de 9 a 12 semanas de trabalho, e um catálogo-alvo de 120 peças priorizadas.

---

## 1. Pesquisa: como fazem os melhores

### 1.1 Componentes paramétricos (atributos e fórmulas)

**SketchUp Dynamic Components** é a referência mais próxima, porque também é um modelador e não uma loja.
- Cada componente tem atributos predefinidos:
  - posição (`X`, `Y`, `Z`), tamanho (`LenX`, `LenY`, `LenZ`) e rotação (`RotX…`);
  - `Hidden`, para esconder;
  - `Copies` e `Copy`, para repetir peças;
  - `Material`, que aceita nome, hex ou RGB.

  Fonte: [atributos predefinidos](https://help.sketchup.com/en/sketchup/dynamic-component-predefined-attributes).
- As fórmulas têm funções matemáticas e lógicas (`IF`, `AND`, `OR`) e funções próprias como `CHOOSE`, `OPTIONINDEX`, `CURRENT` e `NEAREST`. A `CURRENT` devolve o tamanho que a pessoa acabou de mudar. Fonte: [funções suportadas](https://help.sketchup.com/en/sketchup/dynamic-component-supported-functions).
- O atributo *Scale tool* escolhe que pegas de escala aparecem, o que limita como o objeto se pode esticar. Fonte: [esconder pegas de escala](https://help.sketchup.com/en/sketchup/hiding-scale-handles-dynamic-component).
- **O que levamos:** `repeat` (= `Copies`), `hide` (= `Hidden`), fórmulas relativas às medidas do pai, `constraints` com correção (= `CURRENT`/`NEAREST`) e eixos de esticar por parâmetro.
- **O que evitamos:**
  - as fórmulas livres sem tipos, que a pessoa comum nunca edita;
  - a dependência da versão Pro;
  - a caixa de diálogo em HTML. No telemóvel tudo é *stepper*, contador ou amostra.

**Roomle Rubens** (configurador de produto) é a melhor referência para **módulos que encaixam**. Fonte: [docking basics](https://docs.roomle.com/rubens/content-creation/scripting-course-and-resources/200_80_dockingbasics).
- Cada par de componentes liga-se por pontos de encaixe pai e filho. A ligação forma-se quando têm a mesma «máscara» e coincidem em posição e direção.
- Uma *docking range* gera pontos ao longo de um eixo, com um passo definido.
- As ligações disparam atribuições `onDock`, `onUpdate` e `onUnDock`.
- A configuração guarda **só posições**, e ao reabrir aceita desvios de até 100 mm.
- O aviso da própria documentação: as posições têm de ser calculáveis só a partir dos parâmetros guardados. Senão a configuração não reabre.
- **O que levamos:** a corrida guarda a lista ordenada de módulos e as larguras, e as posições recalculam-se sempre. Não guardamos coordenadas de encaixe.

**Shapr3D** juntou histórico paramétrico à modelação direta ([anúncio](https://www.shapr3d.com/content-library/shapr3d-history-based-parametric-modeling)). Para nós isto confirma a ideia de **dois modos**: paramétrico (o editor de móvel) e direto (depois de «Separar em desenho»).

### 1.2 Planeadores de cozinha e roupeiro

**Configura CET.** Fonte: [desenhar uma cozinha](https://support.configura.com/hc/en-us/articles/10213068098455-Drawing-a-Kitchen).
- Os armários encaixam uns nos outros e na parede, com folgas esquerda e direita.
- A bancada tem modo **Automático**, que segue os armários, ou **Manual**, com forma livre, cantos e juntas.
- Os remates (*fillers*) enchem sozinhos os cantos e as folgas retas.
- A máquina da loiça gera o seu próprio rodapé.

**CAD Decor (CAD Projekt).** Fonte: [manual de bancadas e remates](https://cadprojekt.com.pl/zasoby/pdf/instrukcje/obslugi/eng/O-Worktops-and-Cabinet-trims.pdf).
- Gera a bancada em todos os armários de pé com até 1700 mm de altura.
- Os remates (cornijas, rodapés) também se geram automaticamente.
- **Editar um elemento automático tira-lhe o estado «automático».** Adotamos esta regra tal e qual.

**IKEA PAX / METOD.**
- Roupeiro PAX: larguras 50, 75 e 100 cm, alturas 201 e 236 cm, fundos 35 e 58 cm ([IKEA](https://www.ikea.com/gb/en/customer-service/knowledge/articles/4g964bef-5b76-4g27-b5e6-cbd12b9f01ff.html)).
- Cozinha METOD: corpos de 20, 30, 40, 60 e 80 cm de largura e 60 ou 37 cm de fundo ([IKEA](https://www.ikea.com/se/en/customer-service/knowledge/articles/5g03d6cb-4ed3-4g4c-bd6d-52033730g335.html)).
- Espaço de cabide: roupa muito comprida 190 cm, camisas 80 cm, calças 60–70 cm ([IKEA](https://www.ikea.com/ca/en/rooms/bedroom/how-to/step-by-step-find-your-perfect-clothes-storage-system-puba0dfefd0)).
- O IKEA Kreativ monta salas em 3D (com LiDAR ou com medidas escritas) e apaga móveis de fotografias. Ainda **não trata componentes como puxadores e dobradiças, nem cozinhas** ([IKEA](https://www.ikea.com/ie/en/customer-service/knowledge/articles/bd4c868g-g864-47c2-gded-371b970fd8ee.html)). É precisamente o que propomos fazer.

**Homestyler** tem uma ferramenta de mobiliário à medida, com desenho paramétrico de armários, roupeiros e estantes (medidas, composição e materiais), desenhos para produção e orçamento em tempo real ([Homestyler](https://www.homestyler.com/solution/design_custom-furniture)).

### 1.3 Apps de casa no telemóvel ou computador

- **Planner 5D:** toca-se no objeto e abre-se a «chave de fendas». Escolhem-se cores e materiais, ou carrega-se uma textura própria ([suporte Android](https://support.planner5d.com/en/articles/5892870-edit-objects-android)). O material vale para o objeto inteiro e não há árvore de peças.
- **Sweet Home 3D:** a janela «Modificar móveis» mexe em nome, ângulo, posição, elevação, tamanho, cor ou textura, visibilidade e espelho ([guia](https://www.sweethome3d.com/userGuide.jsp)).
  - O assistente de importação tem 4 passos: ficheiro, orientação, nome e tamanho, e ícone. Serve de modelo para o nosso «Importar».

### 1.4 Medidas de referência (o que os valores por defeito devem respeitar)

| Tema | Valores | Fonte |
|---|---|---|
| Cozinha, módulos baixos | fundo 60; rodapé 10–12; bancada a ~90; armários superiores com 30–37 de fundo; 50–60 entre bancada e superiores; colunas de ~200–220 | [Arcadium3D](https://arcadium3d.com/articles/standard-kitchen-cabinet-sizes-eu-uk-us) |
| Cozinha, superiores | base a 1,50 m (há quem use 1,40); 58 cm acima da bancada; **≥ 65 cm acima da placa**; alturas 30/40/60/70/80/90 | [Planner 5D (pt)](https://planner5d.com/blog/pt/altura-de-armario-de-cozinha/) |
| Roupeiro | fundo interior ≥ 580 mm para cabide; prateleiras com 360–400 de fundo, espaçadas ~250; cabide duplo precisa de ≥ 2100 mm; gavetas até 1200 mm de altura; remate de ~70 mm junto à parede | [Houzz](https://www.houzz.com.au/magazine/how-to-plan-your-new-wardrobe-like-a-pro-stsetivw-vs~44357655) |
| Ergonomia | mesa 75 (73–78); cadeira 45 (43–47); sofá 42 (40–45); mesa de centro 42; secretária 74; bancada 87 (85–90); banco alto 65 (balcão de 90) ou 75 (bar de 105–110); colchão a 55–60 | [Studio Matrx](https://www.studiomatrx.org/guides/furniture-ergonomics-guide-india) |
| Camas em Portugal | solteiro 90–98; casal 135–140; *queen* 150–160; *king* 180; *super king* 200×200; comprimento 190/200 | [Mercado do Colchão](https://mercadodocolchao.pt/en/blog/medidas-de-colches-em-portugal-guia-para-uma-escolha-acertada) |

**Valores por defeito no Skretch Down**, os mesmos do protótipo:
- Cozinha:
  - rodapé 10, corpo 76 e bancada 4, o que dá 90 cm;
  - fundo 60 e saliência da bancada 2;
  - superiores a 1,45 m, com 72 de altura e 35 de fundo;
  - topo comum a 2,17 m;
  - larguras-padrão 15/20/30/40/45/50/60/80/90/100/120.
- Roupeiro: fundo 60, painéis de 18 mm, frentes de 19 mm, rodapé 8 e alturas rápidas 2,01 / 2,36 / «até ao teto».
- Cama: 90×190, 135×190, 150×200 e 160×200 como escolhas rápidas.
- Sofá: assento a 43, 72 cm por lugar e braço fino de 12 ou largo de 22.

### 1.5 Conclusão da pesquisa

- **Ninguém junta as quatro coisas no telemóvel:** medidas por peça, material por peça, módulos com peças automáticas e passagem a desenho livre.
  - Os configuradores (Roomle, CET, PAX) têm módulos mas não deixam desenhar.
  - Os modeladores (SketchUp) têm fórmulas mas não têm interface de telemóvel.
  - As apps de casa (Planner 5D, Kreativ) têm catálogo mas não editam peças.
- **É este o espaço do Skretch Down:** «um configurador de fábrica, com a liberdade de um modelador».

---

## 2. Modelo de dados v2

### 2.1 Modelo (template) de móvel

Um modelo é **dados JSON puros**, sem funções. Por isso pode ser guardado em «Os meus móveis», partilhado e posto dentro de um `.skretch`. O excerto vem do roupeiro do protótipo (`proto/defs/roupeiro.js`):

```json
{
  "v": 2, "id": "roupeiro", "rev": 1, "name": "Roupeiro", "cat": "armarios", "mount": "floor",
  "params": [
    {"key": "W",  "label": "Largura", "type": "len", "default": 2.00, "min": 0.8, "max": 4.0, "step": 0.01, "group": "medidas"},
    {"key": "H",  "label": "Altura",  "type": "len", "default": 2.36, "min": 1.8, "max": 2.7, "step": 0.01, "presets": [2.01, 2.36, "teto"]},
    {"key": "nP", "label": "Portas",  "type": "int", "default": 3, "min": 2, "max": 4, "group": "pecas"},
    {"key": "abertura", "type": "choice", "choices": ["batente", "correr"], "default": "batente"},
    {"key": "col", "label": "Interior por coluna", "type": "list", "of": ["cabide", "cabide2", "prateleiras", "gavetas"],
     "default": ["cabide", "gavetas", "cabide2", "prateleiras"]}
  ],
  "constraints": [
    {"if": "cw < 0.3", "msg": "Portas demasiado estreitas", "fix": {"nP": "max(2, floor((W - esp) / (0.3 + esp)))"}},
    {"if": "cw > 1.0", "msg": "Portas com mais de 1 m: acrescentei uma", "fix": {"nP": "min(4, ceil(W / 1.0))"}}
  ],
  "vars": {"esp": 0.018, "ft": 0.019, "zb": "-D/2", "zf": "D/2 - ft - 0.002", "cw": "(W - (nP + 1) * esp) / nP"},
  "slots": {
    "corpo":     {"label": "Corpo",     "mat": "lacado", "tint": "#efeeea"},
    "frentes":   {"label": "Portas",    "mat": "carvalho"},
    "puxadores": {"label": "Puxadores", "mat": "metal-preto"},
    "interior":  {"label": "Interior",  "mat": "carvalho-claro"}
  },
  "parts": [
    {"id": "lat", "name": "Lateral", "role": "estrutura", "slot": "corpo", "repeat": 2, "shape": "box", "grain": "y",
     "geo": ["i==0 ? -W/2 : W/2 - esp", "i==0 ? -W/2 + esp : W/2", 0, "H", "zb", "zf"]},
    {"id": "coluna", "name": "Coluna", "repeat": "nP",
     "vars": {"c": "at(col, i)", "x0": "-W/2 + esp + i * (cw + esp)", "x1": "x0 + cw"},
     "parts": [
       {"id": "prat", "name": "Prateleira", "role": "prateleira", "slot": "interior", "shape": "box",
        "hide": "c != 'prateleiras'", "repeat": "nPr", "vars": {"y": "yIn0 + (i + 1) * hIn / (nPr + 1)"},
        "geo": ["x0", "x1", "y", "y + esp", "zi0", "zi1"]}
     ]},
    {"id": "porta", "name": "Porta", "role": "porta", "slot": "frentes", "repeat": "nP", "hide": "abertura != 'batente'",
     "shape": "box", "grain": "y", "vars": {"dw": "W / nP", "a": "-W/2 + i*dw + gap", "b": "-W/2 + (i+1)*dw - gap"},
     "geo": ["a", "b", "rod + gap", "H - gap", "zf", "zf + ft"], "pivot": ["i % 2 == 0 && i != n - 1 ? a : b", 0, "zf + ft"]}
  ]
}
```

**Campos de uma peça**

| Campo | Significado |
|---|---|
| `id`, `name` | Identificador estável e nome em pt-PT. O nome aparece na lista e no rótulo do 3D. |
| `role` | O papel da peça: `estrutura`, `tampo`, `pe`, `porta`, `gaveta`, `puxador`, `prateleira`, `varao`, `almofada`, `braco`, `rodape`, `eletro`, `remate`, `revestimento`, `luz`, `decor`. Serve para filtros («esconder portas»), ícones, orçamento e IA futura. |
| `shape` + `geo` | Forma paramétrica (lista abaixo). As posições de `geo` são fórmulas. |
| `slot` | Nome da ranhura de material, ou fórmula começada por `=` (p. ex. `=choose(i%3,'roupa1','roupa2')`). |
| `repeat` | Fórmula com o número de cópias. Dentro dela existem `i` e `n`, como `Copies`/`Copy` dos DC. |
| `hide` | Fórmula booleana. |
| `vars` | Variáveis locais, avaliadas por ordem. Veem as do pai: é assim que «as fórmulas relativas ao pai» funcionam. |
| `at` | Deslocamento do grupo, como fórmula. Os filhos ficam em coordenadas do pai. |
| `parts` | Filhos. Um grupo sem `shape` só organiza. |
| `grain` | Eixo do veio da madeira (`x`, `y`, `z`). Por defeito é o lado mais comprido. |
| `pivot` | Eixo de abertura (portas), para «abrir portas» na pré-visualização e, mais tarde, animar. |

**Formas** (todas geram o formato `{v,e,f}` da `library.js`):

| `shape` | `geo` | Uso |
|---|---|---|
| `box` | `[x0,x1,y0,y1,z0,z1]` | painéis, tampos, portas |
| `rbox` | `+ [raio, eixo, segmentos]` | almofadas, braços, tampos boleados e «corridos» (raio = D/2) |
| `cyl` | `[eixo, cu, cv, r, a0, a1, seg, escalaTopo]` | pés (cónicos com escala), varões, puxadores, tampo redondo |
| `ext` | `[eixo, [[u,v]…], a0, a1]` | perfis: almofadas de encosto inclinadas, exaustor, rodapés com moldura, molduras de portas |
| `rev` | `[cx, cz, [[r,y]…], seg]` | pé central, candeeiros, vasos, puxadores de botão torneados |

**Parâmetros tipados**

| `type` | Controlo no editor | Extras |
|---|---|---|
| `len` | *stepper* em metros (mono) + teclado de medidas | `min`, `max`, `step`, `presets` (incluindo `"teto"`) |
| `int` | contador `− n +` | `min`, `max` |
| `num`, `angle` | *stepper* | unidades `°`, `%` |
| `bool` | interruptor | |
| `choice` | segmentado (≤ 3) ou cartões com pictograma (≥ 4) | `choices` |
| `list` | uma linha de escolhas por elemento (p. ex. interior de cada coluna) | `of` |

As **restrições** avaliam-se antes da geometria. Quando há `fix`, o parâmetro é corrigido e a pessoa vê um aviso, por exemplo: «Portas com mais de 1 m: acrescentei uma».

### 2.2 Definição v2 dentro de um projeto

A definição continua a ser a de hoje (`defs` + `inst`, matriz coluna-major), com campos a mais. Uma app antiga ignora-os e desenha `geo`.

```json
"defs": {
  "d12": {
    "id": "d12", "name": "Roupeiro do quarto", "cat": "armarios",
    "geo": {"v": [...], "e": [...], "f": [{"o": [0,1,2,3], "h": [], "c": "#c7a27a", "mat": "carvalho"}, ...]},
    "box": [[-1.2, 0, -0.3], [1.2, 2.36, 0.333]],
    "gen": "roupeiro",
    "params": {"W": 2.4, "H": 2.36, "D": 0.6, "nP": 3, "abertura": "batente", "col": ["cabide", "gavetas", "cabide2"]},
    "v": 2, "tpl": "roupeiro@1",
    "slots": {"frentes": {"mat": "carvalho"}, "corpo": {"mat": "lacado", "tint": "#f3f1ec"}},
    "ov": {"porta#2": {"slot": "vidro-fumado"}, "coluna#0/peca#3": {"hide": true}},
    "parts": [["lat#0", 0, 6, "estrutura"], ["lat#1", 6, 12, "estrutura"], ["porta#0", 120, 126, "porta"]]
  }
}
```

- `parts` é o **mapa de peças por intervalo de faces**. Ao tocar numa face do 3D, a app sabe qual é a peça. É assim que o editor seleciona sem reconstruir nada.
- `ov` guarda as alterações por peça (material, esconder). Ficam numa camada separada dos parâmetros: mudar a largura não apaga a porta de vidro.
- `tpl` fixa o modelo e a revisão. Se o modelo do catálogo evoluir, o objeto mantém a geometria guardada. Ao reeditar, corre `upgrade(rev → rev+1)` sobre os parâmetros.
- **Os modelos dos «meus móveis» vão dentro do projeto**, em `meta.lib = {"u:7f3a": {…modelo…}}`. Assim um `.skretch` partilhado abre noutro telemóvel com o móvel editável.

### 2.3 Registo em «Os meus móveis» (`.skretch-movel`)

```json
{
  "kind": "skretch-movel", "v": 1, "id": "u:7f3a", "name": "Sofá de canto",
  "base": "sofa-modular@1", "created": "2026-12-28T10:12:00Z",
  "tpl": { "v": 2, "id": "u:7f3a", "...": "cópia congelada do modelo, com presets e slots já escolhidos" },
  "params": {"nL": 3, "chaise": "direita", "braco": "fino"},
  "slots": {"tecido": {"mat": "linho", "tint": "#b9b2a6"}},
  "thumb": "data:image/webp;base64,…"
}
```

Fica guardado num novo *store* `moveis` do IndexedDB (`src/platform/store.js`) e pode ser exportado ou importado como ficheiro. O `.skretch-movel` é JSON: é pequeno e partilha-se por WhatsApp.

### 2.4 Corrida de módulos (cozinha, roupeiro, estante)

```json
{
  "v": 2, "kind": "run", "type": "cozinha", "wall": "w3", "side": 1, "offset": 0.0, "L": 3.00,
  "modules": [
    {"type": "coluna-frigo", "w": 0.60},
    {"type": "base-gavetas", "w": 0.40},
    {"type": "lava", "w": 0.80},
    {"type": "maquina-loica", "w": 0.60},
    {"type": "placa-forno", "w": 0.60, "wall": "exaustor"}
  ],
  "auto": {"bancada": true, "rodape": true, "salpico": "total", "superiores": true, "remates": true},
  "slots": {"frentes": {"mat": "lacado", "tint": "#7f8b74"}, "bancada": {"mat": "quartzo-branco"}, "puxadores": {"mat": "latao"}}
}
```

`Kitchen.run()` transforma isto num modelo Furn2 normal (ver `proto/kitchen.js`). O editor, o mapa de peças, os materiais e o «Separar» funcionam sem código especial.

---

## 3. Compatibilidade e migração v1 → v2

1. **Nada se regenera ao abrir.** Os 61 geradores v1 continuam na `library.js` e as definições v1 continuam a desenhar `def.geo`. Os ficheiros antigos ficam iguais ao byte.
2. **Migra-se só ao editar**, na primeira vez que se abre «Editar móvel» num objeto v1 com equivalente v2. A tabela está em `proto/migrate.js` (testada):

| v1 | v2 | Mapeamento |
|---|---|---|
| `roupeiro` | `roupeiro` | width/depth/height → W/D/H; doors → nP; kind «Correr» → `abertura: correr`; color → `corpo`/`frentes`; color2 → `puxadores` |
| `sofa-2`, `sofa-3`, `poltrona` | `sofa-modular` | n.º de lugares de acordo com o id; `lw = (width − 2·braço)/n`; legs → `pes`; color → `tecido` |
| `sofa-chaise` | `sofa-modular` | `side` → `chaise`; `seatDepth` → `D` |
| `mesa-jantar` | `mesa` | base «Painéis» → `cavalete`; cadeiras → **passam a peças separadas**, com aviso |
| `mesa-cozinha-redonda`, `mesa-centro` | `mesa` | forma redonda → `pes: central` / `retos` |

3. **Antes de trocar, mostra-se a diferença.** A migração gera um v2 e compara a caixa envolvente com a v1. Se as medidas diferirem mais de 1 cm, aparece um cartão «Este móvel ganhou peças novas. As medidas mantêm-se: 2,10 × 0,90 × 0,85 m». A pessoa escolhe **Editar versão nova** ou **Manter como está** (fica v1 e o editor mostra só o «Medidas» atual).
4. **Os itens sem equivalente** (p. ex. `quadro`, `planta`) ficam v1 até ganharem um modelo v2. O catálogo v2 (§9) substitui os itens v1 aos poucos, sempre com tabela de migração.
5. **Compatibilidade para a frente:** uma APK antiga que abra um projeto com móveis v2 vê a geometria guardada e ignora o resto. Só perde a edição.
6. **Kernel:**
   - O `defFromGeo` tem de copiar `v`, `tpl`, `slots`, `ov` e `parts`. Hoje copia só `params`, `gen` e `cut`.
   - O `normGeo` já conserva `f.mat`.
   - O `explode` já funciona com a geometria v2: foi testado no protótipo, a mesa dá 102 faces com o material mantido.

---

## 4. Geradores e fórmulas

### 4.1 Motor (`proto/furn2.js`, ~330 linhas, sem dependências)

- **Analisador de fórmulas próprio**, sem `eval`, por segurança e por causa da CSP. Tem:
  - aritmética e `^`;
  - comparações, `&&`, `||` e `!`;
  - o ternário `?:`;
  - listas `[a, b]` e índices `a[i]`;
  - texto entre aspas;
  - as funções `min`, `max`, `floor`, `ceil`, `round`, `abs`, `sqrt`, `sin`/`cos`/`tan` em graus, `clamp`, `choose`, `if`, `snap`, `sum`, `lerp`, `len`, `at` e `acc` (soma acumulada, para posicionar gavetas de alturas diferentes).

  As fórmulas compilam para *closures* e ficam em cache.
- **Ordem de avaliação:**
  1. parâmetros normalizados;
  2. restrições;
  3. `vars` globais;
  4. a árvore, recursiva. Cada grupo cria um âmbito que vê o do pai, com `i` e `n` por repetição.
- **Saída:** `{geo, parts[{id, key, name, role, slot, f0, f1, box, grain, pivot}], slots, params, warnings, dims}`. A chave `key` é estável e hierárquica (`coluna#1/gav#2/frente`), e é ela que as alterações por peça usam.
- **Desempenho no node:** o sofá gera-se em 1,9 ms e a cozinha de 5 módulos (60 peças, 589 faces) em 2,8 ms. No S24 conta-se com 2 a 3 vezes isso. Dá para reconstruir a cada fotograma enquanto se arrasta um *stepper*, com uma reconstrução por `requestAnimationFrame`.

### 4.2 Fórmulas-tipo

| Peça | Fórmula |
|---|---|
| Largura de cada porta (batente) | `dw = W / nP`; folga de 3 mm: `[−W/2 + i·dw + gap, −W/2 + (i+1)·dw − gap]` |
| Largura útil da coluna do roupeiro | `cw = (W − (nP+1)·esp) / nP` |
| Puxadores aos pares | `i%2==0 && i!=n−1 ? borda direita : borda esquerda` (portas ímpares abrem para dentro) |
| Prateleiras equidistantes | `y = yIn0 + (i+1)·hIn/(nPr+1)` |
| Gavetas de alturas diferentes | `hs = [0.30, 0.28, 0.18]`, `y0 = rod + acc(hs, i)` |
| Largura do sofá | `W = nL·lw + 2·aw`, com `aw = choose(braço, 0.22, 0.12, 0)` |
| Pés da chaise | lista de pontos calculada numa `var` e `repeat: len(pts)` |
| Folhas de correr sobrepostas | `lw = (W − 2·esp + (nP−1)·0,03) / nP`, alternando `z` entre duas calhas |

### 4.3 Escrita de modelos

- Os modelos do catálogo escrevem-se em JS (`defs/*.js`) mas **exportam JSON puro**.
- Helpers como `pillow()` (almofada boleada e inclinada) geram listas de fórmulas em texto. A fórmula continua a ser dado, e o helper só poupa escrita.
- **Guia de estilo:**
  - origem no centro da base e frente para +Z (a convenção da `library.js`);
  - nomes de variáveis curtos e iguais em todos os modelos: `W D H esp ft rod zb zf`;
  - todos os números em metros.

---

## 5. Sistema de módulos

### 5.1 Corrida ao longo de uma parede

1. Escolhe-se a parede no 3D ou na planta. A corrida fica **presa à parede** (`wall`, `side`, `offset`). Se a parede mudar de comprimento, a corrida volta a calcular-se e avisa se deixar de caber.
2. Os módulos põem-se da esquerda para a direita, cada um com uma largura da lista-padrão. Podem reordenar-se arrastando na faixa à escala (`shots/cozinha.png`).
3. **Peças automáticas** (marcadas `auto`; editar uma tira-lhe o estado automático, como no CAD Decor):
   - **bancada contínua** sobre os módulos baixos, partida nas colunas, com 2 cm de saliência e espessura de 2, 3, 4 ou 6 cm;
   - **rodapé contínuo**, recuado 5 cm, com a mesma cor das frentes ou em alumínio;
   - **frente entre bancada e superiores** (sem / 10 cm / total até aos superiores);
   - **superiores** por cima de cada módulo baixo, alinhados ao topo das colunas (2,17 m). Por cima da placa entra um **exaustor** e por baixo dos superiores uma **fita LED**;
   - **remates:** uma folga de até 15 cm leva um remate automático. Uma folga maior gera o aviso «Faltam 1,60 m: cabe um módulo de 1,20 m», e um toque acrescenta-o.
4. **Regras com a casa:** portas e janelas da parede ficam marcadas na faixa. Não se põe um superior nem uma coluna à frente de uma janela (aviso a vermelho). A placa fica a ≥ 65 cm do exaustor.

### 5.2 Cantos e cozinhas em L, U e ilha

- Os cantos ligam duas corridas por um **módulo de canto**:
  - canto cego 90 × 60 com remate;
  - canto em L de 90 × 90;
  - canto com carrossel.
- A bancada faz junta **de topo** ou **a 45°** (escolha), e o rodapé dá a volta.
- A ilha ou península é uma corrida sem parede. Tem frente nos dois lados e opção de bancada com balanço de 30 cm para bancos.

### 5.3 Catálogo de módulos de cozinha

| Módulo | Larguras | Peças |
|---|---|---|
| Base com portas | 30–100 | corpo, 1 ou 2 portas, puxadores, prateleira |
| Gaveteiro | 30–90 | 3 ou 4 gavetas (alturas por lista) |
| Lava-loiça | 60–120 | 2 portas, cuba simples/dupla, escorredor, torneira |
| Forno + placa | 60, 90 | forno (vidro preto + inox), gaveta, placa com zonas |
| Máquina da loiça | 45, 60 | frente integrada, rodapé próprio |
| Coluna frigorífico | 60 | 2 portas (frigorífico + congelador) |
| Coluna forno + micro-ondas | 60 | forno a 0,9 m, micro-ondas, gavetas |
| Coluna despensa | 30–60 | portas e prateleiras ou cestos |
| Frigorífico livre | 60–90 | eletrodoméstico à vista (americano 90) |
| Canto | 90 | ver §5.2 |
| Superior com portas / aberto / vidro | 30–100 | fundo 35 |
| Exaustor de chaminé / encastrado | 60, 90 | campânula + chaminé até ao teto |
| Remate | 3–15 | frente |

### 5.4 Roupeiros

- O roupeiro modular é uma corrida de **corpos** (50, 75 ou 100 cm), em que os vizinhos partilham a lateral.
- O interior configura-se **por coluna**: cabide alto, cabide duplo, prateleiras, gavetas e prateleiras, sapateira e espelho.
- Há portas de batente (1 por coluna de 50, 2 por coluna de 100), de correr (2 ou 3 folhas sobrepostas) ou nenhumas (*walk-in*).
- Há opção «até ao teto», com um sobre-roupeiro calculado.
- **Avisos ao vivo** (`shots/roupeiro-interior.png`):
  - altura livre de cabide (≥ 1,50 m para vestidos);
  - fundo interior < 58 cm → «cabides só de frente»;
  - gavetas acima de 1,20 m → aviso de alcance.

### 5.5 Estantes

- A estante é uma grelha de células (colunas × linhas) com divisórias, costas opcionais e, em cada célula, nada, porta, gaveta ou vidro.
- Os tipos são estante livre, de parede (pé-direito) e móvel de TV baixo.
- Os parâmetros são listas, como no roupeiro: larguras por coluna e alturas por linha.

---

## 6. Materiais por peça

- **Ranhuras (slots):** cada modelo declara as suas (`corpo`, `frentes`, `puxadores`, `tampo`, `pes`, `tecido`, `almofadas`, `bancada`, `rodape`…). As peças apontam para uma ranhura, e mudar a ranhura muda todas as peças ligadas.
  - Na lista de peças há um interruptor **«Material igual à estrutura»**, visível em `shots/editor-pecas.png`. Ao desligá-lo, a peça ganha uma ranhura própria, que fica guardada em `ov`.
- **Biblioteca de 27 materiais** (`proto/materials.js`), cada um com tipo, cor, rugosidade, metalicidade, tamanho real do padrão (`tile`, em metros), tingimento e gerador de textura:
  - **madeiras:** carvalho, carvalho claro, carvalho fumado, nogueira e pinho (com nós);
  - **lacados** (mate, brilho, melamina), com 12 tons com nome (Branco giz, Verde salva, Azul petróleo, Terracota…);
  - **metais:** preto, inox, latão e alumínio;
  - **vidros:** incolor, fumado e preto;
  - **tecidos:** linho, bouclé e veludo, além de pele;
  - **pedras:** mármore branco e verde, quartzo, granito preto e microcimento;
  - LED.
- **UV em metros por face**, com o veio ao longo do lado comprido da peça. O campo `grain` permite forçar o sentido: portas e laterais de roupeiro com veio vertical, tampo ao comprido. Esticar um sofá **não estica o tecido**. É a mesma regra do `3d-realista.md` §5.
- **Compatível com a v0.4.1 «Luz»:**
  - hoje as texturas são procedimentais (canvas 256–512 px, tileáveis);
  - quando entrarem as do ambientCG/Poly Haven em KTX2, troca-se só o gerador `tex` por ficheiros, e as ranhuras e as faces (`f.mat`) não mudam;
  - no estilo «Esboço», cada face usa `f.c` = cor plana do material (`flatColor`).
- **Na maqueta:** as amostras de material são esferas sombreadas geradas a partir da textura real (`FurnMat.swatch`). Em vez de ícones de cor, o tampo de nogueira vê-se como nogueira.

---

## 7. UX do editor (telemóvel + S Pen)

### 7.1 Como se entra

- Tocar num móvel e escolher **Editar móvel** no menu de contexto (substitui «Medidas»), ou tocar duas vezes no móvel.
- Ou em **Objetos → Os meus móveis → Criar móvel** (§7.6).

### 7.2 Estrutura do ecrã

O editor ocupa o ecrã inteiro (`shots/editor-*.png`):
- **Barra superior:** voltar, nome do móvel com as medidas em mono por baixo, e **Concluir** em azul.
- **Palco 3D (~45 % do ecrã):**
  - um dedo roda, dois dedos aproximam ou deslocam, toque duplo enquadra;
  - fundo de papel com grelha esbatida, luz de estúdio e sombra de contacto;
  - Anular e Refazer flutuantes à direita;
  - à esquerda, os interruptores **Portas** (mostrar, esconder, abrir) e **Interior**.
- **Cotas 3D em direto**, com etiqueta na cor do eixo (X vermelho, Y verde, Z azul). A cota que se está a editar fica a azul cheio.
- **Folha inferior** com 4 separadores: **Medidas · Peças · Materiais · Variantes**. Pode ser puxada para cima (mais controlos) ou para baixo (mais 3D).

### 7.3 Medidas (`shots/editor-medidas.png`)

- **Linhas com *stepper*:**
  - `−` e `+` andam o passo do parâmetro (1 cm, ou 5 mm na altura do assento);
  - manter carregado acelera;
  - cada tique dá vibração `selection`.
- **Tocar no valor abre o teclado de medidas:**
  - números grandes, vírgula portuguesa, operadores `− + ×` e alternância cm/m;
  - a linha de cima mostra a consequência ao vivo: «2,4 m = 240 cm · 3 portas × 80 cm»;
  - aceita «200+40», «3×80» e «2m40»;
  - **Seguinte** salta para o campo seguinte.
- **Escolhas rápidas** em segmentado, p. ex. altura 2,01 / 2,36 / **Teto** (lê o pé-direito da divisão).
- O subtítulo de cada linha explica a regra: «58–60 cm para cabides», «3 portas de 80 cm · máx. 4,00 m».

### 7.4 Peças (`shots/editor-pecas.png`)

- **Contagens no topo**, em cartões `− 3 +` (Lugares, Portas, Gavetas), e um segmentado para a chaise (Sem / Esq. / Dir.).
- **Lista de peças agrupada** por repetição («Braços ×2»), com ícone do papel, material e amostra.
- **Tocar numa peça, no 3D ou na lista, seleciona-a:**
  - contorno azul com véu leve no 3D;
  - etiqueta «Braço · 12 cm»;
  - mini-barra escura com **Esconder · Isolar · Separar**.
- **A linha selecionada abre os controlos da própria peça:**
  - cartões com pictograma (Largo 22 / Fino 12 / Sem);
  - altura do braço;
  - ligação de material ao pai.
- **Interior do roupeiro** (`shots/roupeiro-interior.png`):
  - colunas A, B e C com etiqueta no 3D;
  - a coluna selecionada fica dentro de uma caixa azul;
  - 4 cartões de tipo com pictograma, contadores de gavetas e prateleiras e aviso verde de altura de cabide;
  - «Copiar para todas».

### 7.5 Materiais e Variantes

**Materiais** (`shots/editor-materiais.png`):
- cartões das ranhuras (Tampo, Pés, Aro) com amostra e nome;
- famílias em fichas, com uma grelha 5 × 2 de esferas de material com textura real;
- abaixo da grelha: acabamento (Mate / Acetinado / Brilho), sentido do veio e «Aplicar também a» outras peças iguais do projeto.

**Variantes:**
- predefinições do modelo, p. ex. «Embutido teto a teto», «Correr 2 folhas» ou «Cama 150×200»;
- variantes A/B guardadas no próprio objeto (útil para mostrar ao cliente);
- **Guardar como meu móvel**.

### 7.6 Os meus móveis (`shots/meus-moveis.png`)

- No catálogo **Objetos** há uma ficha nova, **Os meus móveis**, com contagem.
- O cartão **Criar móvel** tem quatro entradas:
  - a partir de um modelo;
  - cozinha ou roupeiro (construtor);
  - desenhar do zero (seleciona geometria e escolhe «Tornar móvel»);
  - importar ficheiro (`.skretch-movel`, mais tarde glTF).
- Os cartões mostram miniatura 3D real, medidas em mono, materiais em pontos de cor, origem («de Roupeiro») e o selo «Na casa ×1».
- O menu «⋯» tem Editar, Duplicar, Exportar, Partilhar e Apagar (vai para a reciclagem).
- Ao guardar aparece a *snackbar* «Sofá de canto guardado nos teus móveis · Ver».

### 7.7 Construtor de cozinha (`shots/cozinha.png`)

- São três passos com indicador: **Parede ✓ → Módulos → Acabamentos**.
- Na faixa à escala da corrida, cada módulo tem ícone e largura. O módulo selecionado fica a azul e é também realçado no 3D, com caixa azul e etiqueta da largura no chão.
- Um indicador verde confirma «3,00 de 3,00 m · sem folgas», ao lado do botão **+ Módulo**.
- A paleta «Acrescentar» mostra **miniaturas 3D reais** de cada módulo, com o intervalo de larguras.
- As peças automáticas aparecem como interruptores com amostra e regra: bancada contínua, armários superiores, rodapé contínuo.

### 7.8 S Pen

- **Pairar** sobre uma peça mostra o nome e as medidas (cursor de mira).
- **Botão lateral + arrastar uma face** estica a peça ao longo desse eixo. Só são permitidos os eixos que o modelo deixa esticar, como o *Scale tool* dos DC.
- **Escrever números à mão** no campo (v0.6, ML Kit), como no plano v1.

### 7.9 Modo «Mínimo» das definições

Nas definições há um modo para utilizadores experientes:
- o editor abre como folha baixa com Medidas e Materiais lado a lado;
- os rótulos de ajuda desaparecem;
- o teclado abre logo ao tocar numa cota do 3D.

O tema escuro usa os tokens `[data-theme=dark]` sem mudanças: o palco passa a `#141517` e a luz de estúdio mantém-se.

---

## 8. «Separar em desenho»

São dois níveis, com uma folha que **explica o que se perde antes de confirmar**:

| | Separar em peças | Explodir em geometria |
|---|---|---|
| **Resultado** | Um **grupo por peça** (definição + instância no mesmo sítio). O nome da peça passa a nome do grupo, p. ex. «Porta 2». | Faces soltas, pegajosas, como qualquer desenho (`K.explode`). |
| **Mantém** | forma exata, material de cada face (`f.mat` + `f.c`), nomes, hierarquia (grupo «Roupeiro» com subgrupos) | forma, materiais por face |
| **Perde** | parâmetros, fórmulas, repetições, variantes, restrições, peças automáticas (bancada contínua deixa de seguir os módulos) e a ligação às ranhuras (mudar «frentes» já não muda todas as portas) | tudo isso e também os grupos e os nomes |
| **Para que serve** | empurrar ou puxar uma porta, fazer um recorte, apagar uma prateleira, mover uma peça à mão | modelar à vontade sobre a forma |

**Implementação:**
- `Furn2.toGroups(res)` (protótipo, testado) devolve `{name, role, slot, geo}` por peça.
- A UI chama `K.defFromGeo` + `K.place` para cada peça e põe todas num grupo-pai com a matriz da instância original.

**Segurança:**
- antes de separar, a app oferece «Guardar uma cópia editável em Os meus móveis» (ligado por defeito);
- o Anular repõe o móvel paramétrico de uma só vez (um único `commit`).

**Caminho intermédio (fase 5), «Peça livre»:**
- dentro do editor, uma peça passa a `shape: "mesh"` (geometria fixa) e o resto do móvel continua paramétrico;
- a peça livre acompanha o móvel por regras de ancoragem: colada à esquerda, à direita ou ao centro, ou a esticar por «zonas» como um *9-slice*;
- é assim que se faz «aquele puxador especial» ou «aquela perna torneada» sem perder as medidas do resto.

---

## 9. Catálogo-alvo (~120 peças)

**Prioridades:** **P0** para a primeira versão da Mobília v2, **P1** para a seguinte e **P2** quando houver tempo. «✓proto» marca o que já existe no protótipo.

### Sala (16)

| Peça | Parâmetros principais | P |
|---|---|---|
| Sofá modular (1–4 lugares, chaise E/D) ✓proto | nL, lw, D, H, hs, chaise, cl, braço (largo/fino/sem), pés (madeira/metal/sem), hp, almofadas | P0 |
| Sofá de canto em L (2 corridas) | lados A/B, módulo de canto, braços | P0 |
| Sofá-cama | + mecanismo (aberto/fechado), colchão 140×190 | P1 |
| Chaise longue solta | comprimento, encosto (sem/meio/total) | P1 |
| Poltrona | largura, encosto alto/baixo, braços, pés | P0 |
| Poltrona de orelhas | orelhas, capitoné (ext) | P2 |
| Puff / pufe redondo e quadrado | forma, D, H, base | P0 |
| Mesa de centro | forma (ret/corrida/redonda), H 40–45, prateleira inferior | P0 |
| Mesa de apoio | forma, H, tampo pedra | P0 |
| Móvel de TV | largura, n.º módulos, portas/gavetas/aberto, pés ou suspenso | P0 |
| Estante (grelha) | colunas×linhas, larguras/alturas por lista, costas, portas por célula | P0 |
| Estante de parede (pé-direito) | até ao teto, escada (P2) | P1 |
| Aparador | largura, portas/gavetas por módulo, pés | P0 |
| Cristaleira / vitrine | vidro nas portas, prateleiras de vidro | P1 |
| Lareira (moldura) | largura, abertura, pedra | P2 |
| Tapete | forma, medidas, franja | P1 |

### Mesas e cadeiras (14)

| Peça | Parâmetros | P |
|---|---|---|
| Mesa ✓proto | W, D, H, forma, espessura, raio, pés (retos/cónicos/cavalete/central), secção, recuo, aro | P0 |
| Mesa extensível | + extensão (fechada/aberta), tampo extra | P1 |
| Mesa de cozinha redonda | Ø, pé central | P0 |
| Mesa alta / balcão | H 90/105, apoio de pés | P1 |
| Secretária | W, D, gaveteiro E/D, calha de cabos | P0 |
| Secretária de canto | lados, raio interior | P1 |
| Cadeira de jantar | assento 45, encosto (ripas/estofado/palhinha), braços | P0 |
| Cadeira estofada | tecido, costura | P1 |
| Cadeira de escritório | altura 42–55, braços, rodas | P0 |
| Banco alto | assento 65/75, encosto, apoio de pés | P0 |
| Banco corrido | comprimento, almofada | P1 |
| Cadeira de baloiço | balanço (rev/ext) | P2 |
| Cadeira de exterior | ripas, material | P1 |
| Espreguiçadeira | inclinação, rodas | P2 |

### Quarto (14)

| Peça | Parâmetros | P |
|---|---|---|
| Cama | colchão (90×190, 135×190, 150×200, 160×200, 180×200), base (pés/estrado/gavetas/canapé), cabeceira (lisa/estofada/ripas/sem), altura do colchão 55–60 | P0 |
| Cama de solteiro com gaveta-cama | gaveta-cama | P1 |
| Beliche | 2 camas, escada E/D | P1 |
| Berço | grades, altura do estrado | P1 |
| Mesa de cabeceira | gavetas 1–3, nicho, pés/suspensa | P0 |
| Cómoda | colunas × filas de gavetas, pés | P0 |
| Roupeiro ✓proto | W, H, D, nP, batente/correr, puxador, interior por coluna, rodapé | P0 |
| Roupeiro modular (corrida de corpos 50/75/100) | corpos, interior, portas, até ao teto | P0 |
| Roupeiro de canto | L, prateleiras de canto | P1 |
| Closet aberto (*walk-in*) | corrida sem portas, ilha de gavetas | P1 |
| Sapateira | prateleiras inclinadas | P1 |
| Toucador | espelho, gaveta | P2 |
| Banco de pé de cama | comprimento, arrumação | P2 |
| Espelho de pé | moldura, apoio | P1 |

### Cozinha: módulos e eletrodomésticos (24)

| Peça | Parâmetros | P |
|---|---|---|
| Corrida linear ✓proto | parede, módulos, auto bancada/rodapé/superiores/salpico, puxadores | P0 |
| Corrida em L / U | 2–3 corridas + cantos | P0 |
| Ilha / península | dupla face, balanço para bancos | P0 |
| Base com portas ✓proto | 30–100 | P0 |
| Gaveteiro ✓proto | 30–90, alturas por lista | P0 |
| Lava-loiça ✓proto | 60–120, cuba simples/dupla, escorredor, torneira | P0 |
| Forno + placa ✓proto | 60/90, placa indução/gás | P0 |
| Máquina da loiça integrada ✓proto | 45/60 | P0 |
| Coluna frigorífico ✓proto | 60 | P0 |
| Coluna forno + micro-ondas | 60 | P0 |
| Coluna despensa | 30–60, cestos | P1 |
| Frigorífico livre / americano | 60–90 | P0 |
| Canto cego / L / carrossel | 90 | P0 |
| Superior portas ✓proto | 30–100, altura 60–90 | P0 |
| Superior aberto / vidro | prateleiras | P1 |
| Superior basculante | porta para cima | P1 |
| Exaustor de chaminé ✓proto | 60/90 | P0 |
| Exaustor de ilha / encastrado | | P1 |
| Remate ✓proto | 3–15 | P0 |
| Bancada livre (desenhada) | contorno, espessura, rebordo | P1 |
| Prateleira de parede | comprimento, suportes | P1 |
| Barra de utensílios / calha | comprimento | P2 |
| Máquina de lavar roupa (encastre/livre) | 60 | P1 |
| Micro-ondas livre | | P2 |

### Casa de banho (12)

| Peça | Parâmetros | P |
|---|---|---|
| Móvel de lavatório | largura 60–120, gavetas/portas, suspenso/pés, 1–2 cubas | P0 |
| Lavatório de pousar | forma, torneira de parede/bancada | P1 |
| Sanita (suspensa/pousada) | | P0 |
| Bidé | | P1 |
| Base de duche + resguardo | medidas, resguardo fixo/correr, lado | P0 |
| Banheira (encastre/livre) | medidas, avental | P0 |
| Espelho / espelho com armário | medidas, LED | P0 |
| Coluna de casa de banho | altura, portas | P1 |
| Toalheiro | elétrico/barra | P2 |
| Nicho de duche | | P2 |
| Radiador | elementos | P2 |
| Esquentador / termoacumulador | litros | P2 |

### Escritório, criança e arrumos (14)

| Peça | Parâmetros | P |
|---|---|---|
| Gaveteiro com rodas | gavetas | P1 |
| Arquivo | | P2 |
| Estante de escritório | | P1 |
| Cama de criança com proteção | | P1 |
| Secretária de criança | altura regulável | P2 |
| Baú de brinquedos | | P2 |
| Móvel de entrada / sapateira | | P1 |
| Cabide de parede / bengaleiro | | P1 |
| Despensa com prateleiras | | P1 |
| Armário de lavandaria | | P1 |
| Arrumação sob escada | segue os degraus | P2 |
| Prateleira flutuante | | P0 |
| Painel ripado | ripas, espaçamento | P1 |
| Divisória / biombo | | P2 |

### Iluminação, têxteis e decoração (14)

| Peça | Parâmetros | P |
|---|---|---|
| Candeeiro pendente | forma (rev), altura do cabo | P0 |
| Candeeiro de pé | | P0 |
| Candeeiro de mesa | | P0 |
| Aplique | | P1 |
| Calha de focos | n.º focos | P1 |
| Fita LED (auto em superiores) | | P0 |
| Cortinado / estore / persiana | largura, altura, franzido | P0 |
| Almofadas e mantas | | P2 |
| Quadro / espelho decorativo | | P0 |
| Planta em vaso (rev + glTF CC0) | | P1 |
| Livros e objetos de prateleira (auto) | enche prateleiras | P2 |
| Televisão (de parede/pousada) | polegadas | P0 |
| Colunas de som | | P2 |
| Relógio de parede | | P2 |

### Exterior (8)

| Peça | Parâmetros | P |
|---|---|---|
| Mesa e cadeiras de jardim | | P1 |
| Sofá de exterior modular | | P1 |
| Espreguiçadeira | | P2 |
| Guarda-sol | Ø | P2 |
| Churrasqueira / barbecue | | P2 |
| Vaso grande / floreira | | P1 |
| Pérgula | vãos | P2 |
| Estendal | | P2 |

**Contagem:** 116 peças e corridas, com 20 em P0 só na cozinha e no quarto. Os 61 itens v1 entram aqui à medida que ganham modelo v2.

---

## 10. Plano de implementação

Este plano encaixa no `PLANO-v1.md`.
- **F0 a F2** podem sair como **v0.4.3 «Mobília»**, logo a seguir à v0.4.1 «Luz» e à v0.4.2.
- **F3** antecipa a «cozinha modular» que o plano punha na v0.8.
- **F5** casa com a v0.9 «Modelação pro».

| Fase | Conteúdo | Esforço | Ficheiros a criar / alterar |
|---|---|---|---|
| **F0 Motor** | Passar `proto/furn2.js` para a app; testes; `defFromGeo` com `v/tpl/slots/ov/parts`; mapa face → peça no *raycast* | 3–4 dias | **novo** `src/library/furn2.js`, `tests/library/furn2.test.js`; **altera** `src/kernel/components.js` (copiar campos v2), `src/ui/features.js` (`instPick` devolve a peça) |
| **F1 Medidas e peças** | **Primeiro: repor o acesso à mobília** (botão e lista que «desapareceram» na 0.4.0) e teste de regressão. Depois: editor de ecrã inteiro (Medidas e Peças), teclado de medidas, *steppers* e contadores, mini-barra da peça, cotas 3D; 6 modelos P0 (sofá modular, roupeiro, mesa, cómoda, cama, estante); migração v1 → v2 ao editar | 2–2,5 sem. | **novo** `src/ui/furniture-editor.js`, `src/ui/furniture-editor.css`, `src/ui/measure-keypad.js`, `src/library/furn2-defs/*.js`, `src/library/furn2-migrate.js`; **altera** `src/ui/shell.js` (menu «Editar móvel»), `src/ui/features.js` (`openItem` → editor v2 quando há modelo), `src/ui/library-ui.js` |
| **F2 Materiais por peça** | Biblioteca de 27 materiais, ranhuras, amostras com textura, «igual ao pai», aplicar a iguais; UV em metros + veio; no «Esboço» só cor plana | 1–1,5 sem. | **novo** `src/library/furn-materials.js`; **altera** `src/ui/features.js` (materiais por face com `f.mat`), `src/library/library.js` (exportar `materials` partilhados) |
| **F3 Construtor de módulos** | Corridas presas à parede (cozinha linear, L, ilha; roupeiro modular; estante); peças automáticas; remates; avisos de janelas e alturas; 24 módulos de cozinha | 2,5–3 sem. | **novo** `src/library/runs.js` (de `proto/kitchen.js`), `src/ui/run-builder.js`, `src/ui/run-builder.css`; **altera** `src/kernel/walls.js` (evento «parede mudou» → recalcular a corrida) |
| **F4 Os meus móveis** | *Store* `moveis` no IndexedDB, `.skretch-movel` (exportar/importar/partilhar), `meta.lib` nos projetos, ficha no catálogo, «Criar móvel», miniaturas 3D | 1 sem. | **altera** `src/platform/store.js` (versão da BD + *store* `moveis`), `src/ui/library-ui.js`, `src/ui/projects.js` (exportar com `meta.lib`) |
| **F5 Editar como desenho** | Separar em peças, explodir, cópia de segurança; «Peça livre» (`shape: mesh` + ancoragem); S Pen a esticar por eixo | 1,5–2 sem. | **altera** `src/kernel/components.js` (`explodeToGroups`), `src/library/furn2.js` (forma `mesh`, ancoragem) |
| **F6 Catálogo** | Restantes P0, depois P1 (≈ 2–3 peças por dia, com testes dourados) | contínuo, 3–5 sem. | `src/library/furn2-defs/*.js`, `docs/LIBRARY.md` |

**Total até ao fim da F5:** cerca de 9 a 12 semanas para uma pessoa. A F6 corre em paralelo.

**Protótipo reutilizável** (`/home/claude/furniture/proto/`):
- `furn2.js` é o motor;
- `defs/roupeiro.js`, `defs/sofa.js` e `defs/mesa.js` são os modelos;
- `kitchen.js` são os módulos e a corrida;
- `materials.js` é a biblioteca de materiais e as texturas;
- `render3d.js` é a pré-visualização r128 (malha por peça, normais suavizadas, UV em metros, PMREM de estúdio, sombra VSM e de contacto, seleção, caixa de seleção, cotas);
- `migrate.js` é a migração v1 → v2;
- `test.js` tem os testes (`node proto/test.js` → **10 testes ok**).

---

## 11. Testes

1. **Unitários do motor:**
   - fórmulas (precedência, `^` à direita, erros com mensagem em pt-PT, variáveis desconhecidas);
   - restrições com correção;
   - `repeat`/`hide`;
   - chaves estáveis.
2. **Dourados por modelo:** para cada modelo × 3 predefinições, guarda-se um *hash* da geometria e a caixa envolvente. Uma mudança involuntária num modelo parte o teste.
3. **Propriedades (aleatório dentro dos limites)**, 500 combinações por modelo:
   - sem `NaN`;
   - sem faces de área nula;
   - todas as peças dentro da caixa ±1 mm;
   - medidas pedidas = medidas obtidas (±0,5 mm);
   - mapa de peças contínuo.
4. **Migração:** projetos-fixture v1 (`tests/fixtures`):
   - abrir dá geometria idêntica ao byte;
   - editar → v2 dá a caixa envolvente a ±1 cm;
   - uma APK antiga a abrir um projeto v2 desenha `geo`.
5. **Cozinha:**
   - soma das larguras;
   - remate automático ≤ 15 cm e aviso acima disso;
   - bancada partida nas colunas;
   - superiores nunca à frente de janelas;
   - exaustor ≥ 65 cm acima da placa;
   - corrida volta a calcular-se quando a parede muda.
6. **Separar:**
   - n.º de faces conservado;
   - materiais por face conservados;
   - um único passo de anular.
7. **Desempenho no S24:**
   - `build` da cozinha de 5 módulos < 8 ms;
   - editor a 60 fps com o *stepper* carregado;
   - ≤ 150 *draw calls* com 10 móveis v2 na cena (juntar malhas por material para desenhar; o mapa de peças fica para o *picking*).
8. **Visuais:** as maquetas deste documento renderizam-se em Chrome *headless* (swiftshader) como testes de captura, comparados com tolerância.
9. **Acessibilidade:**
   - alvos ≥ 44 px;
   - contraste AA nos dois temas;
   - leitor de ecrã lê «Largura, 2,40 metros, ajustável».

---

## 12. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| **Demasiados controlos num telemóvel** | Revelação progressiva: contagens no topo, peça só quando selecionada; modo **Mínimo** nas definições; predefinições em vez de fórmulas. A pessoa nunca vê fórmulas (só quem cria modelos). |
| **Muitas peças, muitos *draw calls*** (roupeiro com roupa ~70 peças) | Uma malha por material para desenhar e o mapa de faces para escolher; a roupa e a decoração só na pré-visualização; nível de detalhe (sem boleados ao longe). |
| **Modelos do catálogo mudam e estragam objetos guardados** | Geometria guardada é a verdade; `tpl@rev` + `upgrade()`; testes dourados. |
| **Fórmulas lentas ou em ciclo** | Sem recursão, só `vars` por ordem; limite de 2000 peças por móvel e de 64 repetições por nó (aviso). |
| **Faces côncavas nos perfis `ext`** | O protótipo triangula em leque (perfis convexos). Na app usar `THREE.ShapeUtils.triangulateShape` (*earcut*) para perfis côncavos e no kernel o caminho de faces já existente. |
| **Memória de texturas** | Procedimentais de 256–512 px agora; KTX2 só para os materiais em uso (`3d-realista.md` §5). |
| **Expectativa «qualquer móvel»** | Três saídas: modelo → construtor → desenhar e «Tornar móvel»; mais «Peça livre» para o pormenor que não cabe num parâmetro. |
| **Marcas e direitos** | Nenhum nome de marca na interface (dizer «corpos de 50/75/100», não «PAX»); todos os modelos originais; texturas CC0. |
| **Regressões na barra de objetos** (queixa atual) | Teste de UI que garante o botão **Objetos** visível em todos os modos (Normal/Mínimo, claro/escuro, telemóvel/tablet). |

---

### Ficheiros desta entrega

- `/home/claude/furniture/mobilia-v2.md`: este documento.
- `/home/claude/furniture/proto/`: `furn2.js`, `kitchen.js`, `materials.js`, `render3d.js`, `migrate.js`, `defs/{roupeiro,sofa,mesa}.js`, `test.js`.
- `/home/claude/furniture/mock/`: as maquetas em HTML (`editor-medidas.html`, `editor-pecas.html`, `editor-materiais.html`, `cozinha.html`, `roupeiro-interior.html`, `meus-moveis.html`), `mock.css`, `common.js`, `shot.py` (captura 412×915 a dpr 2 com swiftshader) e a cópia de `tokens.css`, das fontes e do `three.min.js` (r128).
- `/home/claude/furniture/shots/`: os 6 PNG de 824×1830.
