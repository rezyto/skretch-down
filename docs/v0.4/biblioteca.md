# Skretch Down v0.4: plano da Biblioteca de objetos

Hoje: 61 itens, 13 categorias, 16 materiais, com testes fortes. Faltam variedade de janelas e portas, cozinha modular, peças portuguesas e estrutura. Meta: **+85 itens, +30 materiais, 3 categorias novas** (`estrutura`, `exterior`, `instalacoes`) e metadados para pousar os objetos automaticamente.

## 0. Medidas de referência (fontes abertas)
| Regra | Valor | Fonte |
|---|---|---|
| Escadas em habitação coletiva | espelho ≤ 0,193 m, cobertor ≥ 0,25 m; lança ≥ 0,80 m em moradia | RGEU, art. 46.º ([texto consolidado, CM Vagos](https://www.cm-vagos.pt/wire_paper/download/ate_process_legislation/4/T0JQI09FQyNMT0VBUEFFIzE=/MzgzODI=)) |
| Pé-direito | ≥ 2,40 m (2,20 em corredores, casas de banho e arrumos) | RGEU, art. 65.º (idem) |
| Cozinha | ≥ 1,10 m entre bancadas opostas | RGEU, art. 69.º (idem) |
| Casa de banho | lavatório, banheira, sanita e **bidé** obrigatórios; **esquentador a gás proibido** | RGEU, art. 84.º e 87.º (idem) |
| Acessibilidade (DL 163/2006) | porta com largura útil ≥ 0,77 m (por isso a folha tem de ser de 0,90); puxadores a 0,80–1,10 m; sanita a 0,45 m; lavatório a 0,80 m; escadas com espelho ≤ 0,18 e cobertor ≥ 0,28; corrimão a 0,85–0,90 m; 1,20 m entre bancadas | [DL 163/2006 (OA)](https://ordemdosarquitectos.org/backend/uploads/decretolei_163_2006_a8acccc42f.pdf) |
| Guardas | ≥ 1,10 m em varandas e terraços; ≥ 1,00 m em escadas; vãos ≤ 9 cm; nada que se possa escalar até 0,45 m (NP 4491:2009) | [AC Arquitetos](https://www.ac-arquitetos.com/post/guardas-em-varandas-e-escadas-requisitos-essenciais-de-seguranca-a-nao-ignorar) |
| Conforto da escada | 2e + c ≈ 0,63–0,65 m; altura livre ≥ 2,00 m (ideal 2,15); patamar a cada ~15 degraus | [ArchDaily](https://www.archdaily.com/892647/how-to-make-calculations-for-staircase-designs) |
| Cozinha | módulo base 60 × 58 × 77 cm + pés de 10 cm (+ tampo ≈ 0,90 m) | [módulo base, Leroy Merlin](https://www.leroymerlin.pt/produtos/modulo-inferior-delinia-60-x-58-x-77-cm-branco-436245.html) |
| Bancada | 85–95 cm; balcão de refeições ≈ 1,10 m | [Planner 5D, blogue](https://planner5d.com/blog/pt/altura-de-bancada-de-cozinha/) |
| Caixilharia | perfil de alumínio de 60 mm, vidro duplo, caixa de estore em PVC e guias de alumínio | [janela de correr com estore, Leroy Merlin](https://www.leroymerlin.pt/produtos/janela-com-estore-de-aluminio-de-correr-isoxa-150x115-cm-branco-82456509.html) |
| Categorias dos concorrentes | portas: batente, dupla, embutida, harmónio, garagem; janelas: francesa, batente, guilhotina, projetante, claraboia; categorias de canalização, eletricidade, exterior e AVAC | [biblioteca do magicplan](https://help.magicplan.app/the-magicplan-object-library) |

Fica por confirmar: a altura das tomadas e dos interruptores. A secção 4.12 do DL 163/2006 ficou cortada na página que abri. Proponho tomadas a 0,30 m, interruptores a 1,10 m e bancada a 1,10 m, como valores editáveis.

## 1. Sistema de janelas
Proponho **um só builder `janela(p)`**. Os itens passam a ser predefinições dele e todos partilham as opções:

| id | Tipo | Omissão L × A / peitoril |
|---|---|---|
| `janela-fixa` | fixa | 1,00 × 1,20 / 0,90 |
| `janela-batente-1/2/3` | batente, 1, 2 ou 3 folhas | 0,70, 1,20 ou 1,80 × 1,20 / 0,90 |
| `janela-oscilobatente` | oscilo-batente (1 ou 2 folhas) | 0,80 × 1,20 / 0,90 |
| `janela-correr-2/3/4` | correr, 2, 3 ou 4 folhas (4 = 2 centrais móveis) | 1,60, 2,40 ou 3,00 × 1,20 / 0,90 |
| `janela-elevar-correr` | elevar e correr (folhas largas, calha baixa) | 3,00 × 2,20 / 0 |
| `janela-basculante` | basculante | 0,60 × 0,60 / 1,50 |
| `janela-guilhotina` | guilhotina (folhas sobrepostas na vertical) | 0,90 × 1,50 / 0,80 |
| `janela-canto` | de canto (2 vãos a 90°, pilar mínimo) | 1,20 + 1,20 × 1,20 / 0,90 |
| `janela-oculo` | óculo redondo, 24 lados | Ø 0,60 / 1,50 |
| `porta-janela-1/2/correr` | porta-janela de batente ou de correr | 0,80, 1,40 ou 1,80 × 2,10 / 0 |
| `montra` | montra (fixo + bandeira) | 3,00 × 2,40 / 0 |
| `claraboia` | claraboia ou janela de telhado (`mount: roof`, inclinação) | 0,78 × 1,18 |
| `marquise` | marquise: frente de varanda fechada, módulos de correr sobre muro | 3,00 × 1,40 / 1,00 |

**Opções comuns:**
- `material`: Alumínio, PVC ou Madeira. Muda a espessura dos perfis: 45/55, 65/75 ou 70/80 mm.
- `color`: branco, antracite, imitação de madeira ou preto.
- `bars`: quadrículas, 0 a 3 travessas, ou grelha.
- `shutterBox`: sem estore, caixa monobloco (dentro do vão) ou caixa exterior à vista. Com `closed` de 0 a 1 e a cor das lâminas.
- `shutters`: portadas exteriores de 2 folhas, abertas ou fechadas.
- `stoneSill`: peitoril de pedra. Nas portas-janela, soleira.
- `grade`: grade de ferro, lisa ou com quadrícula.
- `rede`: rede mosquiteira de enrolar (calha e rede translúcida).
- `glass`: simples, duplo (2 planos de vidro visíveis) ou fosco.
- `open`: abertura de 0 a 1. A folha roda em planta (um retângulo rodado extrudido em Y continua plano) ou desliza. Serve para animar e para mostrar a janela aberta.
- `swing`: para dentro ou para fora.

**Convenções que faltam no contrato:**
1. Nos vãos, **+Z = exterior** (a porta de entrada já põe o puxador de barra em +Z).
2. `dims()` passa a aceitar **`z0`**, porque o peitoril e o estore saem só para fora. O protótipo já usa isto.
3. O `Cut` deve trazer a espessura da parede (`wallT`), para o peitoril ficar alinhado com a fachada e ter 3–4 cm de pingadeira.
4. A regra «caixilho dentro do vão» ganha uma exceção declarada (`trim`) para guarnições e peitoris. O teste deve aceitá-la.

## 2. Portas
- **Interiores:** `porta-lisa`, `porta-almofadada` (2, 3 ou 4 almofadas), `porta-vidro` (meia ou inteira, com quadrícula), `porta-correr-embutida` (já existe), `porta-celeiro` (de correr à vista, com calha e roldanas), `porta-harmonio`, `porta-dupla` (já existe; passa a aceitar folhas desiguais), `porta-pivotante` (eixo descentrado), `porta-bandeira` (porta com bandeira fixa por cima).
- **Exteriores:** `porta-blindada` (folha de 7 cm, olho mágico, puxador de barra), `porta-servico` (meia, com vidro), `garagem-seccionada` (painéis horizontais de 50 cm e `open`), `garagem-basculante`, `portao-correr` e `portao-batente-2` (ripas ou barras, de muro a muro).
- **Parâmetros comuns:**
  - largura do vão 0,60, 0,70, 0,80 ou 0,90 (+1,00 nas portas exteriores);
  - altura 2,00, 2,03 ou 2,10;
  - `hand` Esquerda/Direita e `swing` Para dentro/Para fora;
  - aro com a espessura da parede;
  - `trims` (guarnições 7 × 1 cm, de um ou dos dois lados);
  - `handle`: alavanca, maçaneta, barra ou concha;
  - `open` de 0 a 1.
- **Símbolo em planta:** um novo `item.plan(p)` devolve `{lines, arcs:[{c, r, a0, a1}]}` com o arco de abertura. A interface desenha-o na vista de topo e avisa quando o arco bate num móvel.

## 3. Itens novos (+85, ordenados por prioridade: P1 = v0.4)
**Cozinha, sistema modular (P1, 18 itens).** Grupo de encaixe `kitchen`:
- **Bases:** `coz-base-portas` (30–120), `coz-base-gavetoes` (2 ou 3), `coz-base-canto-l` (90 × 90), `coz-base-canto-cego` (100–120), `coz-base-lava` (cuba 1, 1½ ou 2), `coz-base-placa`, `coz-base-forno` (forno sob a placa), `coz-base-garrafeira` (15–30), `coz-mlv-integrada` (painel inteiro), `coz-remate` (painel de 2–10 cm).
- **Colunas:** `coz-coluna-frigo` (torre com frigorífico encastrado), `coz-coluna-forno-micro`, `coz-coluna-despensa`.
- **Superiores:** `coz-sup-portas`, `coz-sup-basculante`, `coz-sup-canto`, `coz-sup-exaustor` (exaustor integrado).
- **Ilha e equipamentos:** `coz-exaustor-ilha` (`mount: ceiling`), `coz-micro-ondas` (pousado), `coz-peninsula`.
- **Parâmetros comuns:** cores das frentes, do tampo e da caixa; puxador (barra, cava, sem puxador); altura do rodapé de 10 cm.
- **Tampo contínuo:** passa a ser gerado como o rodapé. `Library.worktop(pts, {depth:0.62, thickness:0.03, overhang:0.02, cutouts:[]})` usa os módulos base encostados. Também há um painel de parede entre a bancada e os superiores (resguardo).
- **Conjuntos paramétricos:** `cozinha-i`, `cozinha-l` (protótipo) e `cozinha-u`.

**Casa de banho (P1, 10 itens).**
- `bide` (0,36 × 0,55 × 0,40)
- `sanita-suspensa`
- `base-duche-extraplana`, retangular ou quadrada, 70–180 × 70–90, com resguardo de correr, batente ou fixo «walk-in»
- `banheira-canto`
- `banheira-ilha`
- `movel-suspenso` (1 ou 2 lavatórios)
- `lavatorio-coluna`
- `toalheiro` (de parede, aquecido em escada)
- `espelho-luz` (com faixa de LED)
- `termoacumulador` (50–100 l, cilindro deitado ou de pé, `mount: wall`)

**Sala (P1 e P2, 12 itens).**
- `sofa-modular`: em L ou em U, módulos de 0,8–1,0, lado da chaise, chaise-lounge e braços opcionais
- `sofa-cama`
- `poltrona-orelhas`
- `poltrona-baloico`
- `lareira-recuperador` (caixa, vidro e chaminé até ao teto)
- `salamandra` (cilindro ou caixa sobre pés, com tubo e cotovelo)
- `estante-modular` (grelha de cubos, n × m)
- `painel-tv` (ripado ou liso, com nicho)
- `movel-bar`
- `mesa-extensivel` (`open`)
- `mesa-centro-nesting` (mesas de encaixar)
- `banco-corrido`

**Quarto (P1 e P2, 9 itens).**
- `beliche` (escada e guarda)
- `cama-crianca` (com barreira)
- `berco` (0,60 × 1,20, grades a 6 cm)
- `cama-arrumacao` (gavetões)
- `cabeceira-estofada`
- `roupeiro-modular` (módulos de 50 e 100 com interiores: varão, prateleiras, gavetas; portas de correr ou batente com `open` para ver o interior)
- `toucador` (com espelho)
- `sapateira`
- `cadeira-quarto`

**Escritório (P2, 4 itens).** `secretaria-l`, `secretaria-elevatoria` (altura de 0,65 a 1,25 m), `arquivador`, `estante-escritorio`.

**Lavandaria (P1, 5 itens).** `maquina-lavar`, `maquina-secar`, `torre-lavar-secar`, `tanque` (pia de lavar roupa, em pedra ou resina, com esfregador), `estendal` (de chão ou de teto).

**Exterior e varanda (P2, 9 itens).** Nova categoria `exterior`:
- `mesa-exterior` e `cadeira-exterior` (ripadas)
- `espreguicadeira` (`open` = inclinação)
- `churrasqueira` (em alvenaria ou móvel)
- `vaso-exterior` (cubo ou cilindro, com arbusto)
- `floreira`
- `piscina-simples` (retangular, com degraus e bordadura; `cut` no terreno)
- `chapeu-sol`
- `banco-jardim`

O material `relva` faz parte da secção 4.

**Estrutura (P1, 12 itens).** Nova categoria `estrutura`:
- `escada-reta`, `escada-l` (protótipo), `escada-u` (com patamar), `escada-caracol` (diâmetro de 1,2–2,0 e degraus em leque sobre um pilar central; os degraus são prismas trapezoidais e por isso continuam planos)
- `guarda`: varanda ou escada, com ferro em barras verticais a ≤ 11 cm entre eixos, vidro com perfil, ou muro
- `corrimao` (de parede, a 0,90 m)
- `pilar` (quadrado ou redondo)
- `viga`
- `rampa` (inclinação em %, com aviso acima de 6 %)
- `degrau` (soleira ou degrau isolado)
- `varanda` (laje em consola com guarda de 1,10 m)
- `telhado-simples`: 1, 2 ou 4 águas, com inclinação e beirado. As faces inclinadas são planas.

Regras das escadas, iguais às do protótipo:
- número de espelhos = ⌈altura / espelho máximo⌉;
- cobertor = 0,63 − 2·espelho, limitado a 0,25–0,32;
- `info` com o resumo e um aviso se o espelho passar de 0,193 m;
- a interface avisa se a altura livre for < 2,00 m.

**Decoração (P2, 10 itens).**
- `cortina-varao` (pregas, `open`)
- `estore-rolo` e `estore-veneziano` (interiores, presos ao vão)
- `quadro-conjunto` (galeria de 3 a 5 quadros)
- `espelho-pe`
- `tapete` (+ formas: oval, corredor, com franja)
- `planta-alta`, `planta-suspensa` e `cacto`
- `livros` (fila paramétrica)
- `almofadas`
- `jarra`
- `relogio-parede`

**Iluminação (P2, 6 itens).** `calha-led` (perfil de teto ou sob os superiores), `foco-embutido` (grelha n × m), `calha-focos`, `candeeiro-arco`, `candelabro` (braços em anel), `fita-led-rodape`.

**Eletrónica (P2, 6 itens).** `frigorifico-americano` (dispensador), `garrafeira-eletrica`, `consola` (+ comando), `barra-som`, `router`, `ar-condicionado` (unidade interior split, `mount: wall` a 2,1 m).

**Instalações (P3, 8 itens).** Nova categoria `instalacoes`, com símbolos 3D pequenos e úteis para orçamentar:
- `tomada` (0,30; 1,10 na bancada)
- `interruptor` (1,10)
- `quadro-eletrico`
- `esquentador` (aviso se ficar numa casa de banho, RGEU art. 87.º)
- `caldeira`
- `radiador`
- `ponto-agua`
- `ralo`

## 4. Materiais (+30)
Texturas procedimentais num canvas de 256², que se repetem sem costura. `scale` é o tamanho real do mosaico; `rough` e `metal` servem um futuro renderizador PBR.

Formato de cada entrada: `id` (padrão; scale em m; rough/metal).
- **Madeiras:**
  - `soalho-espinha` (tábuas 1:6 a 45°, tom ±8 %, veio em seno; 0,6; 0,6/0)
  - `soalho-chevron` (0,6)
  - `pinho` (nós elípticos; 0,9; 0,7/0)
  - `madeira-branca` (1,2)
  - `cortica` (grão de 2 px em 3 tons; 0,3; 0,9/0)
  - `deck-exterior` (ripas de 14 cm, junta aberta; 0,7)
- **Pedras:**
  - `marmore-branco` e `marmore-preto` (3–4 veios Bézier com desfoque e transparência; 0,8; 0,2/0)
  - `marmore-rosa` (manchas com ruído de valor)
  - `granito-cinza` (pontos de 1–3 px em 4 tons; 0,4; 0,4/0)
  - `calcario-moleanos` (bege com «fósseis»)
  - `ardosia` (lajes com estrias)
  - `pedra-xisto` (Voronoi achatado; 0,6; 0,9/0)
  - `calcada` (calçada portuguesa: Voronoi branco e preto em ondas; 0,5)
  - `gravilha` (círculos de 2–4 px)
- **Cerâmicos:**
  - `azulejo-padrao-azul` e `azulejo-padrao-amarelo` (14 cm; motivo simétrico em 4 quadrantes: círculos, arcos e flor de 8 pétalas a cobalto sobre branco, com junta; 0,1/0)
  - `azulejo-metro` (7,5 × 15)
  - `azulejo-verde` (vidrado de 10 cm com variação de tom)
  - `mosaico-hidraulico` (20 cm, estrela e losangos em 3 cores; 0,5/0)
  - `mosaico-hex`
  - `xadrez` (30 cm)
  - `terrazzo` (lascas poligonais de 2–6 px em 4 cores; 0,4/0)
- **Paredes e chão contínuo:**
  - `cimento-afagado` (ruído suave + manchas + riscos; 1,5; 0,5/0)
  - `microcimento` (nuvens grandes; 2,0)
  - `tijolo-branco` (junta funda)
  - `reboco-areado` (ruído fino; 0,9/0)
  - `papel-riscas`
  - `papel-floral` (motivo em quincôncio)
- **Tecidos e outros:**
  - `linho` (trama de 1 px; 0,95/0)
  - `veludo` (1,0/0)
  - `relva` (2000 traços de 2–5 px em 3 verdes; 1,0/0)
- **Metais e vidro:**
  - `inox-escovado` (estrias de 1 px; 0,35/1)
  - `latao` (0,3/1)
  - `ferro-preto` (0,6/1)
  - `vidro-fosco` (`opacity` 0,6; 0,4/0)

O campo `pattern` passa a aceitar: `herringbone`, `chevron`, `veins`, `speckle`, `voronoi`, `motif` (função de desenho por id), `hex`, `noise`, `weave`, `stripes`, `brushed`, `grass`. Cada um é uma função `(ctx, mat, rng)` com semente fixa: o mesmo material dá sempre a mesma textura.

## 5. Experiência de utilização e modelo de dados
- **Pesquisa:** sem acentos e sem maiúsculas, sobre `name`, `tags` e categoria («estore» encontra janelas com estore).
- **Favoritos e recentes:** guardados em `localStorage`, como listas de `{id, params}`, para lembrar também a variante.
- **Variantes:** `item.variants: [{name, params}]` (ex.: «Janela de cozinha 1,00 × 1,00, peitoril 1,10»). Aparecem como miniaturas por baixo do item.
- **Divisões prontas:** `Library.presets: [{id, name, cat, items:[{id, params, at:[x,z], rot}]}]`. Incluem cozinha em I, L e U; casa de banho completa (sanita, bidé, lavatório, duche, toalheiro); suíte; sala com sofá em L, TV e tapete; escritório. Colocam-se como um grupo que se pode explodir.
- **Pousar automaticamente**, com os metadados novos:
  - `mount: floor|wall|ceiling|counter|opening|roof`;
  - `snap: {group:'kitchen'|'bath'|..., backToWall:true, sideBySide:true, againstWall:'head'}`.

  Regras:
  - as camas encostam a cabeceira à parede;
  - as sanitas e os bidés encostam as costas à parede;
  - os módulos de cozinha alinham lado a lado e o tampo regenera-se;
  - os objetos de parede pousam a `elev` (o default vem do item);
  - os objetos de teto vão ao pé-direito da divisão (`ceil` passa a vir do modelo, não do parâmetro);
  - os vãos só pousam em paredes.
- **Por região:** `defaults: {PT:{doorH:2.0, sill:0.9}}`, para mais tarde.
- **Outros campos novos:** `dims().z0`; `build().info`; `item.plan(p)` para o símbolo em planta; `trim` (peças que podem sair do vão); `params[].group` («Medidas», «Acabamentos», «Estado»), para o painel ficar curto no telemóvel.

## 6. Esforço e ordem
| Fase | Conteúdo | Esforço |
|---|---|---|
| v0.4-a | Contrato (z0, info, snap, tags, plan, trim) + testes adaptados | 1 dia |
| v0.4-b | Builder único de janelas, 14 tipos e opções (estore, portadas, peitoril, grade); portas com mão, sentido, guarnições e arco em planta | 3 dias |
| v0.4-c | Cozinha modular (18) + `worktop()` + cozinha I/L/U | 3 dias |
| v0.4-d | Casa de banho PT (10) + lavandaria (5) + escadas reta/L/U + guarda + varanda | 3 dias |
| v0.4-e | 15 materiais prioritários (azulejo-padrão, hidráulico, espinha, mármores, cimento, relva, calçada) + `rough`/`metal` | 1,5 dias |
| v0.4-f | Pesquisa, favoritos, recentes, variantes, 4 divisões prontas | 2 dias (Integração) |
| v0.5 | Sala, quarto e escritório P2, exterior, iluminação, eletrónica, 15 materiais restantes, caracol, telhado, piscina, `open` animado | 5 dias |
| v0.6 | Instalações (símbolos), avisos regulamentares, PBR | 3 dias |

Riscos:
- Com 150 itens, o ficheiro único passa as 4000 linhas. Proponho partir em `library/core.js` + `library/items-*.js`, mantendo um `window.Library`.
- Os ícones SVG crescem ao mesmo ritmo. É preciso gerá-los a partir de miniaturas 3D (como a folha de contactos), em vez de os desenhar à mão.

## Protótipos (fora do repositório)
`/home/claude/plan-v04/proto-library.js` tem 3 itens no formato exato de `Library.items` e reaproveita `Library._G`:
- `janela-correr-3-estore`: 3 folhas em 3 calhas; Alumínio, PVC ou Madeira; quadrículas; caixa monobloco com o estore descido de 0 a 1; peitoril de pedra.
- `escada-l`: espelhos e cobertor calculados (16 × 0,175 / 0,28 → 2e + c = 0,63); patamar a meio, mais abaixo ou mais acima; maciça ou de degraus soltos com vigas; guarda de 1,00 m com barras a 11 cm.
- `cozinha-l`: canto em L de 90, módulos de 60 com remate, placa e lava-loiça com máquina de lavar loiça ao lado, torre de frigorífico, superiores e exaustor, tampo contínuo em L.

Teste: `node /home/claude/plan-v04/lib/proto.test.js`. Passaram 497 741 verificações e falharam 0, em 129 builds (omissão, mínimos, máximos e 40 combinações aleatórias por item), com o máximo de 8 ms por build. Miniaturas: `/home/claude/plan-v04/shots/lib-prototipos.png`.
