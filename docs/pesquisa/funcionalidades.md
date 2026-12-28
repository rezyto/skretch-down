# Skretch Down: mapa completo de funcionalidades (v0.5 → v1.0)

Pesquisa de concorrência e engenharia · 27/12/2026 · base: v0.3.2 (14 ferramentas, 61 objetos, motor de arestas e faces planas)
Mockups: `shots/telhado.png`, `shots/escadas.png`, `shots/planta-cotas.png` (fontes HTML em `mock/`).

---

## 1. Resumo

**Hoje o Skretch Down é um «SketchUp de bolso» com paredes.** Desenha, puxa, mobila e pinta. Ainda não é um programa de *casas*.

**O que falta para ser profissional:**
- pisos;
- telhados;
- escadas;
- divisões com área;
- plantas cotadas, alçados e cortes à escala, prontos para mostrar à câmara municipal ou ao empreiteiro.

O plano da v0.4 (`docs/v0.4/ferramentas.md`) já cobre o básico da modelação: cotas, matriz, rodar livre, raio-X, camadas, planta 2D em PNG e gestor de projetos. **Este documento continua a partir daí.**

**Onde está a oportunidade:**

| App | O que faz bem | O que lhe falta |
|---|---|---|
| SketchUp para iPad | modelação livre, completa | não percebe nada de arquitetura: não tem pisos, telhados nem escadas, e a documentação exige o LayOut no computador. Custa £235/ano ([AEC Magazine](https://aecmag.com/software/sketchup-for-ipad/)) |
| Planner 5D, Homestyler, Floorplanner | fáceis de usar | imprecisos e cheios de paywalls. No Planner 5D, 80–90 % dos objetos são pagos ([Apartment Therapy](https://www.apartmenttherapy.com/room-design-apps-review-37496994)), e o máximo são 3 pisos ([Planner 5D](https://support.planner5d.com/en/articles/5892830-creating-a-new-floor-android)) |
| Archicad, Revit, Chief Architect | arquitetura a sério | só no computador e muito caros |

**Posicionamento proposto: «BIM-lite de bolso».**
- A precisão e a liberdade do SketchUp.
- A inteligência de casa do Chief Architect e do Archicad, numa versão leve: paredes com camadas, telhado gerado das paredes e escadas com regras.
- A documentação do Archicad: folhas A4/A3 à escala.
- Regras portuguesas (RGEU, DL 163/2006) verificadas enquanto se desenha.
- Grátis, sem conta, offline. Desenhada para S Pen e dedos.

Nenhuma app de telemóvel junta tudo isto. A verificação de regras PT em tempo real, como «escada cumpre o art. 46.º» ou «pé-direito < 2,40 m», **não existe em nenhuma app de consumo.** É o «nunca visto».

**Decisão técnica mais importante:** passar a ter **elementos paramétricos** (Parede, Laje, Telhado, Escada, Vão, Divisão, Piso), guardados como parâmetros e regenerados em geometria. Ficam ao lado da geometria livre que já existe.
- Sem isto não há planta 2D com hachura, quantidades, cotas que se atualizam, nem paredes com camadas editáveis depois de criadas.
- O motor atual (faces planas «pegajosas») fica para a modelação livre e para o mobiliário à medida.

---

## 2. Como ler as tabelas

**Esforço:**

| Sigla | Duração | Tamanho |
|---|---|---|
| **S** | ≤ 3 dias | — |
| **M** | 1–2 semanas | — |
| **L** | 3–5 semanas | — |
| **XL** | > 5 semanas | ou um subsistema novo |

**Valor para quem desenha uma casa no telemóvel:** ★★★ crítico · ★★ forte · ★ bom.

**Dependências do motor:**

| Sigla | Significado |
|---|---|
| **G** | geometria livre atual (`kernel.js`) |
| **C** | componentes e instâncias (`components.js`) |
| **P** | nova camada de **elementos paramétricos** (ver §8) |
| **L** | **níveis / pisos** |
| **B** | **booleanas de sólidos** (CSG ou BSP) |
| **2D** | **gerador de desenho 2D** (corte horizontal e vertical em vetor) |

**Gestos-base, os mesmos em toda a app** (mantém a v0.3.2: caneta desenha, dedos navegam):

| Gesto | Ação |
|---|---|
| Caneta | desenhar e atuar |
| Pairar com a caneta (*hover*, o S Pen deteta a 1–2 cm) | pré-visualizar o encaixe e a medida sem tocar. **Vantagem que o iPad + Apple Pencil antigo não tinha nem a maioria das apps Android usa** |
| Botão lateral da S Pen premido | modificador (o Ctrl/Alt do computador): copiar em Mover, bloquear o eixo de inferência, conta-gotas em Pintar |
| 1 dedo | orbitar |
| 2 dedos | deslocar e aproximar |
| 2 toques com 2 dedos | desfazer |
| 3 dedos | refazer |
| Toque longo | menu radial da ferramenta |
| Duplo toque | entrar num grupo ou elemento |
| Teclado de medidas | sempre aceita um valor escrito depois do gesto (padrão VCB do SketchUp) |

---

## 3. Mapa completo por área

### 3.1 Desenho e precisão

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Formatos de medida** | Aceita `3,2` · `3.2` · `320cm` · `3m20` · `3,20 m` · `320` (em modo cm) · `2,5;4` (L;P) · `5x` · `/5` · `30°` · `1:20` (inclinação) · expressões `2,4+0,15`. Vírgula decimal PT por omissão | SketchUp (VCB), Shapr3D (campos), Archicad | ★★★ | S | — | Teclado de 4 colunas com `m` `cm` `;` `x` `°`. Escrever à mão com a S Pen no campo (reconhecimento de dígitos do Android) |
| **Arco (2 pontos, 3 pontos, centro)** e **sector** | Polilinha facetada com nº de segmentos editável (`12s`) | SketchUp ([ferramentas iPad](https://help.sketchup.com/en/sketchup-ipad/ipad-expanded-toolset), [web](https://help.sketchup.com/en/sketchup-web/sketchup-web-expanded-toolbar)), Homestyler (arco de 3 pontos e corda/flecha, jul 2026 ([novidades](https://www.homestyler.com/int/about/updates))) | ★★ | M | G (curva lógica, ver §8) | Toca A, toca B, arrasta a flecha. A flecha encaixa em «semicírculo» e «tangente» com vibração curta |
| **Círculo / polígono** (inscrito e circunscrito) | Círculo com 24 lados por omissão; polígono 3–64 | SketchUp, todos os CAD | ★★ | S | G | Centro + raio. `6s` muda os lados. Pairar mostra o raio |
| **Retângulo rodado / 3 pontos** | Retângulo em qualquer ângulo | SketchUp (iPad e web) | ★★ | S | G | A, B (direção), C (largura) |
| **Mão livre** | Traço suavizado que vira polilinha ou é reconhecido como linha, arco ou retângulo | SketchUp (mão livre), Concepts, Morpholio | ★ | M | G | Pressão da S Pen = espessura só no modo «esboço» (notas). Com «reconhecer formas», pausar 0,4 s no fim do traço «endireita», como nos Samsung Notes |
| **Linhas e pontos de construção (guias)** | Guias infinitas e paralelas a distância (Fita), pontos-guia, guias a ângulo (Transferidor). Ficam na camada «Guias» | SketchUp (Fita, Transferidor), Live Home 3D (smart guides ([specs](https://www.livehome3d.com/android/tech-specs))) | ★★★ | S | G (`m.g` já existe) | Fita: toca numa aresta e arrasta, escreve `0,60` = guia paralela. «Apagar guias» na barra |
| **Transferidor** | Mede e cria guias angulares; encaixe de 15° | SketchUp | ★★ | S | G | Centro, base, ângulo. Botão da S Pen = bloquear o plano |
| **Encaixe angular e de comprimento** | Encaixe a 15/30/45/90° relativo ao último segmento; incremento de comprimento (1 cm, 5 cm ou 10 cm) configurável | SketchUp para iPad (encaixe de 0,1 m ou 1 m ([AEC](https://aecmag.com/software/sketchup-for-ipad/))) | ★★★ | S | — | Nas Definições, «Encaixe de comprimento». A lupa mostra o valor arredondado |
| **Inferência rica** | Ponto final, meio, centro de arco, sobre face, sobre aresta, paralelo, perpendicular, «a partir de» (linha tracejada a ligar 2 pontos), eixos coloridos | SketchUp (padrão de referência) | ★★★ | M | G, C (caixas das instâncias, R-28) | Pairar mostra a inferência antes do toque, um ganho enorme no telemóvel. O botão lateral prende a inferência atual, como o Shift do SketchUp |
| **Restrições leves** | Fixar comprimento, paralelo, perpendicular e igual, em linhas de planta e paredes (não é um *solver* completo) | Shapr3D (paralelo, perpendicular, tangente, coincidente, ponto médio, concêntrico, horizontal/vertical, igual, simetria; verde = totalmente definido ([CAD constraints](https://www.shapr3d.com/product/cad-constraints))) | ★ | L | P | Ícone de cadeado ao lado da cota. É o que a planta de uma casa precisa: «esta parede tem sempre 3,20» |
| **Simetria e espelho** | Espelhar uma seleção numa linha ou plano; **modo simetria ao vivo** (o que desenhas de um lado aparece do outro) | SketchUp (Inverter/Flip), Live Home 3D (espelhar objetos) | ★★ | M | G, C (`det3<0` já previsto) | Desenhar o eixo com 2 toques; o «espelho ao vivo» mostra o outro lado a tracejado |
| **Matriz linear e polar** | `5x` (cópias), `/5` (divide); polar à volta de um centro | SketchUp | ★★★ | S (v0.4) | C | Já previsto na v0.4 |
| **Matriz ao longo de um caminho** | Cópias ao longo de uma polilinha: postes, árvores, luminárias | extensões do SketchUp | ★ | M | C | Escolher objeto → tocar no caminho → `n` ou espaçamento |
| **Alinhar e distribuir** | Esquerda, centro, direita, topo; distribuir igual; encostar a 0 cm | Live Home 3D, Planner 5D | ★★ | S | C | Barra de seleção múltipla. Distribuir num toque |
| **Eixos e grelha de trabalho** | Mover os eixos de desenho (casas não ortogonais), plano de trabalho numa face | SketchUp (Eixos) | ★★ | M | G | Toca numa face → «Desenhar nesta face» |
| **Desenhar por cima de uma imagem ou PDF** | Importa uma planta (foto, PDF) e calibra a escala com 2 pontos e uma medida | RoomSketcher (desenhar por cima de uma planta ([features](https://www.roomsketcher.com/features/))), Homestyler (PDF ([novidades](https://www.homestyler.com/int/about/updates))) | ★★★ | M | — (textura num plano) | Câmara do telemóvel ou ficheiro → toca 2 pontos → escreve `5,40`. **Muito valioso em PT: as plantas antigas das câmaras municipais são em papel** |

### 3.2 Modificação

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Escala** | Puxadores na caixa; uniforme ou por eixo; `1,5` ou `2,10m` (medida alvo) | SketchUp | ★★ | M | G, C | Puxadores com 44 dp de área de toque. Botão da S Pen = escala a partir do centro. Nos objetos paramétricos: muda os parâmetros e não estica |
| **Inverter (flip)** | Inverte segundo um eixo vermelho, verde ou azul, com cópia opcional | SketchUp (Flip, com Flip Copy) | ★★ | S | C | 3 botões na barra |
| **Follow Me (seguir caminho)** | Perfil extrudido ao longo de um caminho: sancas, rodapés à medida, molduras, corrimãos, lancis, muros curvos | SketchUp | ★★ | L | G (juntas em esquadria 3D) | Toca no perfil → desenha ou toca o caminho. **Biblioteca de perfis PT** (sanca, rodapé de 10 cm, peitoril com pingadeira) |
| **Intersetar faces** | Cria arestas onde as faces se cruzam (com o modelo ou dentro do grupo) | SketchUp | ★★ | L | G (interseção de planos + `recomputePlane`) | Menu de contexto da seleção |
| **Booleanas de sólidos** (união, subtrair, interseção, aparar, dividir, casca exterior) | Sobre grupos «sólidos» (fechados, *manifold*) | SketchUp (Solid Tools no iPad, também gratuitas no web ([solid tools](https://help.sketchup.com/pt-br/sketchup-ipad/solid-tools))), Shapr3D (Parasolid) | ★★ | XL | B | Seleciona A, toca «Subtrair», toca B. Indicador «É sólido ✓/✗» no inspector, como a Entity Info do SketchUp |
| **Arredondar e chanfrar arestas** | Arredondar ou chanfrar uma aresta entre 2 faces (bancadas, degraus, pilares) | Shapr3D, Fusion; extensões do SketchUp | ★ | L | G (só planar: chanfre fácil; arredondado facetado) | Toca na aresta → arrasta o raio |
| **Suavizar e amaciar** | Esconde as arestas entre facetas de curvas (sombreado contínuo) | SketchUp (Soften/Smooth) | ★★ | S | G (`e.soft`, normais por vértice) | Automático para arcos e círculos puxados; deslizador de ângulo no inspector |
| **Offset em arestas e faces** | Já existe; acrescentar offset de **seleção de arestas** (não só de faces) | SketchUp | ★ | S | G | — |
| **Dividir aresta em n** | Divide uma aresta em `n` partes iguais (pontos de referência) | SketchUp (Divide) | ★ | S | G | Toque longo na aresta → «Dividir» → `4` |
| **Esticar e mover vértices e arestas** | Mover uma aresta ou vértice (o telhado inclina, a parede fica em trapézio) | SketchUp (Mover em sub-elementos) | ★★ | M | G (`moveVerts` existe; falta a triangulação de não-planares) | Seleção de aresta com a caneta (pairar realça a aresta) |
| **Projetar e estampar** (*drape*) | Projeta linhas numa face ou num terreno (caminhos no jardim) | SketchUp Sandbox | ★ | L | G + terreno | — |

### 3.3 Organização

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Grupos e componentes com edição ao vivo** | Duplo toque entra (o resto fica esbatido); editar 1 instância muda todas; «Tornar único» | SketchUp | ★★★ | L | C (`groupFromFaces` já existe) | Duplo toque para entrar e toque fora para sair. Migalhas de pão no topo: «Casa › Cozinha › Módulo 60» |
| **Camadas (Tags) automáticas + próprias** | Paredes, Lajes, Telhado, Vãos, Mobília, Iluminação, Cotas, Texto, Guias, Terreno; camadas criadas pelo utilizador; cor por camada | SketchUp (Tags), Archicad (camadas) | ★★★ | S/M | C, P | Painel lateral com olho, cadeado e «isolar» (toque longo no olho) |
| **Árvore do modelo (Outliner)** | Piso › Divisão › Elementos; pesquisa; arrastar para reagrupar | SketchUp (Outliner), Archicad (Navegador) | ★★ | M | C, P, L | Folha lateral (tablet) ou de baixo (telemóvel). Toque = selecionar e enquadrar |
| **Filtros de seleção** | Selecionar só paredes, só mobília, «todas as instâncias de», «mesmo material», «na mesma camada» | SketchUp (Select: Add/Remove/Inverse), Archicad | ★★ | S | C, P | Laço com a caneta (desenhar à volta). Janela vs. cruzamento conforme o sentido do traço, como no SketchUp |
| **Trancar, esconder, isolar** | Por elemento ou camada | SketchUp | ★★ | S | C | Inspector com 3 ícones. «Mostrar tudo» na barra |
| **Materiais do projeto** | Lista de materiais usados, substituir em bloco | SketchUp (Materiais › No modelo) | ★★ | S | — | Toque longo → «Substituir em todo o projeto» |

### 3.4 Arquitetura (o coração da v0.5–v0.8)

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Pisos / níveis** | Lista de pisos com cota, **pé-direito** e espessura de laje; piso ativo; os outros ficam esbatidos, escondidos ou em «fantasma»; copiar o contorno para o piso de cima. **Sem limite** (o Planner 5D só tem 3 ([fonte](https://support.planner5d.com/en/articles/5892830-creating-a-new-floor-android)); o Live Home 3D não tem limite ([specs](https://www.livehome3d.com/android/tech-specs))) | Archicad (pisos), Revit (níveis), Chief, Live Home 3D, Planner 5D | ★★★ | L | L, P | Seletor de piso no canto (ver o mockup das escadas). Deslizar na vertical com 2 dedos no seletor muda de piso. «Cave», «R/C», «1.º andar», «Sótão» em PT |
| **Lajes** | Geradas pelo contorno das paredes (face exterior, eixo ou interior) ou desenhadas; vãos (escada, claraboia); espessura e camadas | Archicad (Laje), Revit (Floor), Live Home 3D (Floor/Ceiling com aberturas) | ★★★ | M | P, L | «Laje automática» ao criar um piso; desenhar um vão = retângulo sobre a laje |
| **Paredes paramétricas com camadas** | Espessura total = soma das camadas: reboco 2 + tijolo 11 + caixa-de-ar 4 + isolamento 6 + tijolo 15 + reboco 2 cm. Material e cor **de cada lado**. Alinhamento (eixo, interior, exterior), altura própria ou «até ao piso de cima», topo inclinado (empenas) | Archicad (composições), Revit (tipos de parede), Chief | ★★★ | L | P | Inspector da parede com uma «sanduíche» visual (corte da parede). **Catálogo PT:** parede dupla de tijolo 30/35 cm, tijolo de 11/15, ETICS, betão, pladur 10 cm. Pintar um lado com a caneta pinta só esse lado |
| **Paredes curvas** | Parede em arco com vãos (os vãos em faces facetadas exigem o paramétrico) | Sweet Home 3D (redondas e inclinadas ([features](https://www.sweethome3d.com/features/))), Live Home 3D (paredes em arco) | ★ | L | P | Modo «Arco» na barra da Parede |
| **Divisões automáticas** | Deteta espaços fechados por paredes (também com vãos sem porta); nome, **área útil m²**, **perímetro**, pé-direito, revestimento de chão, teto e rodapé | RoomSketcher (áreas automáticas ([features](https://www.roomsketcher.com/features/))), Sweet Home 3D, Chief (Room), magicplan | ★★★ | M | P (grafo de paredes 2D) | Etiqueta toca-e-edita («Sala 27,7 m²»). Nomes sugeridos pela forma e pelo mobiliário (banheira → I.S.). **Aviso RGEU** de área mínima |
| **Tetos** | Teto por divisão (plano, falso teto com sanca, inclinado sob o telhado) | Live Home 3D (Ceiling Rect), Chief | ★★ | M | P, L | Interruptor «Teto» no inspector da divisão |
| **Gerador de telhados** | A partir do contorno exterior: **2 águas, 4 águas, 1 água, mansarda, plano com platibanda**, meia-empena (*dutch gable*). Inclinação em ° ou %, beiral, espessura, arranque. **Cada lado = água ou empena** | Chief Architect (telhado automático: cada parede exterior é uma água, «Full Gable Wall» por parede, meia-empena, reconstrução automática ([KB-00758](https://www.chiefarchitect.com/support/article/KB-00758/generating-automatic-hip-and-gable-roofs.html))); Live Home 3D (12 modelos + 16 trapeiras ([specs](https://www.livehome3d.com/android/tech-specs))); Homestyler (telhado paramétrico, trapeiras, abr 2026) | ★★★ | L (retângulo/L) → XL (polígono qualquer) | P, L, *straight skeleton* | **Mockup `telhado.png`.** Toca numa parede para alternar água ↔ empena; arrasta o beiral; `30` ou `57%`. As paredes da empena sobem automaticamente até ao telhado |
| **Trapeiras e claraboias** | Trapeira de 2 águas, de 1 água ou *velux* no plano do telhado | Live Home 3D (16 trapeiras), Homestyler | ★ | L | P | Arrastar da biblioteca para a água |
| **Escadas paramétricas** | **Reta, em L, em U, caracol, com degraus em leque**; altura a vencer = diferença entre pisos; nº de degraus por **Blondel 2E + C ≈ 63 cm**; espelho e cobertor; largura; patamar; corrimão (esq./dir./ambos); guarda; **abre o vão na laje de cima**; verifica a altura livre | Archicad (Stair tool com regras e normas, linha de passo), Revit, Homestyler (escadas paramétricas, abr 2026), Planner 5D (vão de escada manual) | ★★★ | L | P, L, B (vão na laje) | **Mockup `escadas.png`.** Arrastar o arranque com a caneta; toque no patamar roda a direção; medidor de conforto ao vivo |
| **Guardas e corrimãos** | Ao longo de uma escada, varanda ou caminho: vidro, barras verticais, cabos, muro; altura 1,10 m (varanda) e 0,90 m (escada interior); regra dos vãos ≤ 9 cm | Archicad (Railing), Revit, Homestyler (vedações e guardas) | ★★ | M | P, Follow Me | Desenhar o caminho ou «automático» numa laje ou escada |
| **Portas e janelas paramétricas PT** | Catálogo PT (ver `biblioteca.md` §1–2): portas de 0,70/0,80/0,90 × 2,00/2,10; janelas de correr e batente com estore, peitoril de pedra, caixilharia em alumínio, PVC ou madeira; **mão e sentido**; **arco na planta** | Archicad (objetos GDL), Revit (famílias), Sweet Home 3D (vãos calculados ao largar ([features](https://www.sweethome3d.com/features/))) | ★★★ | M (builder já desenhado) | C (`openingForInst`) | Largar na parede; puxadores laterais mudam a largura com encaixe às medidas de catálogo; toque duplo inverte a mão |
| **Cozinha modular** | Módulos de 30/40/45/60/80/90 em fila, tampo contínuo, rodapé de cozinha, cozinhas I, L e U «num gesto» | IKEA Kitchen Planner, Homestyler | ★★ | M | C | Desenhar a linha da bancada → enche de módulos; arrastar para trocar |
| **Casa de banho modular** | Kits (sanita, bidé, lavatório, base de duche 80×80, banheira) com zonas livres e azulejo até 2,10 m | Homestyler, RoomSketcher | ★★ | M | C | «Encher divisão» → escolher um esquema |
| **Terreno e jardim** | Lote (polígono e cotas), terreno com curvas de nível (Sandbox: a partir de contornos, grelha, esculpir), caminhos, relva, muros, portões, árvores | SketchUp Sandbox, Live Home 3D (edição avançada de terreno) | ★★ | L/XL | G (malha triangular — o motor é só planar → precisa de um tipo «malha») | Esculpir com a pressão da caneta (subir/baixar); 2 dedos = navegar |
| **Piscina** | Paramétrica (retangular, em L, com degraus), recorte automático no terreno ou laje, água, bordadura | Homestyler (piscina paramétrica, out 2026 ([novidades](https://www.homestyler.com/int/about/updates))) | ★ | M | P, B | Desenhar um retângulo no terreno → «Piscina» |
| **Garagem e anexos** | Portão seccionado (biblioteca), laje com pendente, telheiro / alpendre | Homestyler (varandas, alpendres) | ★ | S | P | — |
| **Fachada** | Cor e material por fachada, cantarias (molduras em volta dos vãos), socos, platibandas, beirados tradicionais | Archicad (perfis complexos) | ★★ | M | P, Follow Me | Pintar a fachada inteira com 1 toque (seleção «parede exterior») |
| **Estrutura simples** | Pilares e vigas (betão 30×30), sapatas só desenhadas | Archicad, Revit | ★ | S | P | — |
| **Verificador PT (RGEU / DL 163)** | Avisos ao vivo: pé-direito, áreas mínimas, escada, portas ≥ 0,77 m úteis, corredores ≥ 1,10 m, I.S. com 1,50 m de manobra, janelas ≥ 1/10 da área | **ninguém** | ★★★ | M | P (dados semânticos) | Ponto âmbar na etiqueta da divisão; painel «Verificação» com a lista |

### 3.5 Documentação

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Cotas automáticas** | Cadeias exteriores (vãos, total), cotas interiores por divisão, cotas de vãos (L × A), cotas de nível (±0,00) | Archicad (cotagem automática), RoomSketcher (cotas com 1 toque) | ★★★ | M | P, 2D | Interruptor «Cotas» na folha; arrastar uma cadeia para a afastar |
| **Cota manual associativa** | Liga-se a vértices e atualiza (`model.dims`, já desenhado na v0.4) | SketchUp, todos | ★★★ | M (v0.4) | G | Toca A, toca B, arrasta o afastamento |
| **Planta 2D gerada** | Corte horizontal a 1,10–1,20 m: paredes **cortadas e hachuradas**, vãos com **arco da porta**, janelas com 3 linhas, mobília em projeção, escadas com seta de subida e linha de corte, nomes e áreas | Archicad/Revit (padrão profissional), Sweet Home 3D, Live Home 3D (plano vetorial) | ★★★ | L | **2D**, P | **Mockup `planta-cotas.png`** |
| **Alçados** | Projeção ortográfica de cada fachada (N, S, E, O), linhas com espessuras por profundidade, cotas de nível | Archicad, Revit, Chief | ★★★ | L | 2D (linhas escondidas) | Separador «Alçados» na folha; toca numa parede em planta → «Alçado desta parede» |
| **Cortes** | Plano de corte vertical (A-A, B-B) com preenchimento do corte e cotas de pé-direito | Archicad, Revit, SketchUp (o preenchimento só com laços fechados) | ★★ | L | 2D, P (sólidos para o preenchimento) | Desenhar a linha de corte na planta com a caneta; o marcador A-A aparece |
| **Folhas A4/A3 à escala** | Composição com várias vistas, legenda e carimbo (projeto, desenho, escala, data, revisão), escala gráfica, norte; PDF vetorial | SketchUp + LayOut (só no computador), Archicad (Layout Book), Live Home 3D (PDF 2D) | ★★★ | L | 2D + PDF (jsPDF ou escritor próprio) | Miniaturas das folhas em baixo; arrastar uma vista para a folha; mudar a escala 1:50 / 1:100 / 1:200 |
| **Quadro de áreas** | Por divisão e por piso: área útil, bruta, de implantação, de construção | Archicad (mapas de zonas), RoomSketcher | ★★★ | S | P | Gerado; tabela na folha e exportável |
| **Mapas de quantidades** | m² de pavimento por material, m² de parede por lado (tinta, já descontados os vãos), ml de rodapé, nº e lista de portas e janelas (mapa de vãos), m² de telhado, m³ de betão | Archicad e Revit (schedules), magicplan | ★★★ | M | P | Separador «Mapas»; tocar numa linha realça os elementos no 3D |
| **Orçamento estimado** | Preço unitário editável por material ou elemento (€/m², €/ml, €/un), mão-de-obra, IVA 6 %/23 %, margem; exportar PDF ou CSV | magicplan (linhas de custo, regras de IVA e margem, bibliotecas e modelos, PDF/Excel ([estimativas](https://help.magicplan.app/estimate-materials-and-costs))) | ★★ | M | P | Folha «Orçamento»; preços de referência PT por omissão, todos editáveis e com aviso de que são indicativos |
| **Texto, etiquetas e texto 3D** | Etiqueta com linha de chamada (área por omissão), texto 3D extrudido (letreiros, números da porta) | SketchUp (Text, 3D Text) | ★ | S | G | Toca → escreve com o teclado ou a S Pen |
| **Anotações e esboço sobre a vista** | Desenho à mão sobre uma vista guardada (revisões com o cliente) | SketchUp para iPad (Markup) | ★★ | S | — (camada 2D por cena) | **Caneta com pressão**; borracha do botão lateral |

### 3.6 Vistas e cenas

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Cenas guardadas** | Guarda a câmara, as camadas visíveis, os planos de corte, o estilo, as sombras e o piso ativo | SketchUp (cenas: câmara, geometria escondida, tags, cortes ativos, estilo e nevoeiro, sombras, ambiente, eixos ([creating scenes](https://help.sketchup.com/en/sketchup/creating-scenes))) | ★★★ | S | — | Tira de miniaturas; «+» guarda; arrastar reordena |
| **Animação entre cenas** | Transição suave e apresentação automática; exportar vídeo MP4 | SketchUp, Live Home 3D (vídeo, 360°) | ★★ | M | — | «Apresentar» em ecrã inteiro; tocar avança |
| **Planos de corte** | Livre (horizontal ou vertical), arrastável, com preenchimento a cinzento | SketchUp, Archicad | ★★★ | M | 2D/P para o preenchimento | Arrastar a seta do plano com a caneta; mostrar a cota do corte |
| **Casa de bonecas / raio-X / paredes baixas** | (v0.4) + **«paredes cortadas a 1,2 m»** como nos programas de interiores | Planner 5D, Homestyler | ★★★ | S (v0.4) | — | Botão olho com 4 estados |
| **Estilos** | Realista, sombreado, monocromático, linhas escondidas, esboço, maquete branca, **planta colorida** | SketchUp (Styles), RoomSketcher (planta P&B ou a cores) | ★★ | M | render | Galeria com miniatura ao vivo |
| **Sombras e geolocalização** | Hora, data, cidade (lista PT offline: Lisboa, Porto, Faro…), norte; estudo solar animado | SketchUp, Sweet Home 3D (sol pela hora e local) | ★★ | M | render | Deslizador da hora com a caneta (grão fino) |
| **Passeio em primeira pessoa** | Câmara a 1,60 m, colisões com paredes, sobe escadas | SketchUp (Walk), Live Home 3D | ★★ | M | P (escadas como rampas de colisão) | Joystick virtual à esquerda; olhar com o dedo direito; inclinar o telemóvel (giroscópio) opcional |
| **Vista 360° e AR por exportação** | Panorama 360° (JPG) e partilha `.glb` para apps de AR | Live Home 3D (360°), SketchUp para iPad (AR) | ★ | M | — | Ver o plano de AR em `ferramentas.md` |
| **Modo apresentação ao cliente** | Ecrã limpo, cenas, medidas sob toque, sem ferramentas | SketchUp (Present) | ★★ | S | — | Bloqueia a edição; 1 dedo orbita |

### 3.7 Produtividade e projeto

| Funcionalidade | O que faz | Quem tem | Valor | Esf. | Motor | S Pen e toque |
|---|---|---|---|---|---|---|
| **Pesquisa de comandos** | Escreve «telh» → Telhado; também acha definições e objetos | Shapr3D, Figma, Blender (F3) | ★★★ | S | — | Lupa na barra; aceita escrita à mão com a S Pen |
| **Atalhos da S Pen** | Botão = modificador; **Air Actions** (gestos no ar com o botão): desfazer/refazer e trocar de ferramenta (a confirmar se a WebView os recebe; caso contrário, usar o plugin nativo) | — (oportunidade S24 Ultra) | ★★ | M | nativo | Definições › Caneta |
| **Menu radial** | Toque longo (dedo) ou botão + toque (caneta) abre um anel com as 8 ferramentas mais usadas, configurável | Concepts, Procreate (QuickMenu) | ★★★ | S | — | O anel aparece debaixo da caneta |
| **Histórico visual** | Lista de passos com nome e miniatura; voltar a qualquer passo; ramificação «versão B» | SketchUp (não tem), Shapr3D (histórico paramétrico) | ★★ | M | modelo (snapshots → deltas, ver §8) | Deslizar na lista; manter premido = pré-visualizar |
| **Versões e variantes** | «Guardar variante» (layout A/B da cozinha), comparar lado a lado | — (raro) | ★★ | M | projeto | Miniaturas lado a lado |
| **Gestor de projetos** | Grelha com miniaturas, pastas, pesquisa, duplicar, reciclagem 30 dias; modelos T0–T3, moradia térrea e moradia com 2 pisos | Planner 5D, Homestyler | ★★★ | M (v0.4) | IndexedDB | Card com toque longo → ações |
| **Importar e exportar ficheiros** | Exportar: `.skd` (projeto zip: JSON + miniaturas + texturas), **PDF** (folhas), PNG, **glTF/GLB**, OBJ, STL, **DXF** (planta para o arquiteto), CSV (mapas). Importar: `.skd`, glTF, OBJ, imagem ou PDF para decalcar, **DXF 2D** (planta) | Live Home 3D (COLLADA, OBJ, glTF, PDF ([specs](https://www.livehome3d.com/android/tech-specs))), Sweet Home 3D (PDF, imagens, 3D) | ★★★ | L | — | Folha de partilha nativa do Android (`@capacitor/share` e Filesystem); «Abrir com Skretch Down» a partir do gestor de ficheiros (intent filter) |
| **Copiar e colar entre projetos** | Área de transferência interna (JSON) entre projetos | SketchUp | ★★ | S | C | Copiar no projeto A → abrir B → colar no local |
| **Medir áreas e volumes** | Toca numa face = área; seleção = soma; grupo sólido = volume (m³ de betão, por exemplo) | SketchUp (Entity Info) | ★★ | S | G, B (volume) | Inspector mostra área e volume ao vivo |
| **Unidades** | m / cm / mm; ° ou %; vírgula decimal | todos | ★★ | S (v0.4) | — | — |
| **Cópia de segurança** | Exportar tudo (zip) e guardar automaticamente uma pasta escolhida (SAF) | — | ★★ | M | nativo | Definições › Projetos |

---

## 4. As queixas dos utilizadores e como as vencemos

| Queixa (fonte) | Como o Skretch Down responde |
|---|---|
| **SketchUp para iPad parece uma «versão bebé»**, com ferramentas pouco intuitivas face ao computador; «os planos mexem-se inesperadamente ao selecionar» ([App Store](https://apps.apple.com/us/app/sketchup-viewer/id796352563)) | Seleção e edição separadas: a caneta seleciona sem arrastar (limiar de 6 px e meio segundo); **pairar mostra o que vai ser selecionado**; mover só com a ferramenta Mover ou com os puxadores |
| **SketchUp para iPad: limitado para licenciamento** (texto, exportar para entrega na câmara); «sinto falta de botões e ferramentas que não existem» ([fórum SketchUp](https://forums.sketchup.com/t/what-is-the-consensus-on-sketchup-for-ipad/219972)) | Documentação dentro da app: folhas, cotas, quadro de áreas, PDF e DXF. Pesquisa de comandos para encontrar tudo |
| **Exportações que não respeitam a escala, zoom aleatório, falhas a carregar materiais, recupera um save antigo** ([App Store](https://apps.apple.com/us/app/sketchup-viewer/id796352563)) | Testes de exportação à escala (medir o PDF), gravação automática transacional (IndexedDB e diário de operações), materiais procedimentais locais |
| **Trial com cartão obrigatório; £235/ano** ([App Store](https://apps.apple.com/us/app/sketchup-viewer/id796352563), [AEC](https://aecmag.com/software/sketchup-for-ipad/)) | Grátis, sem conta, offline. Nada fica bloqueado |
| **Planner 5D: renovações sem aviso, sem reembolso; mobília atrás de paywall** ([Capterra](https://www.capterra.com/p/164022/Planner-5D/reviews/)); 80–90 % dos itens pagos ([Apartment Therapy](https://www.apartmenttherapy.com/room-design-apps-review-37496994)) | Biblioteca paramétrica completa, gratuita, sem créditos |
| **Planner 5D: «janelas e portas saltam depois de postas na parede»; bugs a editar cor e tamanho; pés-direitos irregulares limitados; atrasos no render; zoom 3D difícil** ([Capterra](https://www.capterra.com/p/164022/Planner-5D/reviews/)) | Vãos ligados à parede por parâmetro (posição ao longo da parede, não coordenadas soltas); pé-direito por divisão e teto inclinado; zoom para o ponto sob os dedos com sensibilidade nas Definições |
| **Shapr3D: obriga a calcular medidas cedo, encaixes «horríveis e complicados», UI «demasiado complicada»** ([fórum Shapr3D](https://discourse.shapr3d.com/t/terrible-user-experience-for-ipad-pro/10540)) | Desenhar à vontade e afinar depois: todas as medidas são editáveis a seguir (inspector), as restrições são opcionais e a inferência ao estilo SketchUp (não um *solver*) |
| **Apps de telemóvel com menus a tapar o modelo** (crítica interna à v0.3: o modelo só tem 73 % do ecrã) | Modo Minimal, folhas a meia altura que deixam ver o modelo (mockups), painéis que se recolhem sozinhos durante o gesto |

---

## 5. Os 25 recursos de maior impacto (por ordem)

Ordem pensada para quem desenha a sua casa e a quer mostrar à família, ao empreiteiro ou à câmara municipal. ✓v0.4 = já está no plano da v0.4 (fica aqui pela importância).

1. **Elementos paramétricos (motor P)**: parede, laje, vão e divisão como objetos com parâmetros. Desbloqueia quase tudo o que vem a seguir. XL
2. **Pisos com pé-direito e lajes automáticas.** L
3. **Divisões automáticas com nome, área e perímetro.** M
4. **Planta 2D gerada**, com paredes hachuradas, arcos das portas e áreas. L
5. **Cotas automáticas** (cadeias exteriores e interiores) + cota manual associativa (✓v0.4). M
6. **Folhas A4/A3 à escala + PDF vetorial + carimbo.** L
7. **Gerador de telhados** (2, 4, 1 água, mansarda, plano; empena por lado). L→XL
8. **Escadas paramétricas com Blondel e RGEU**, que abrem o vão na laje. L
9. **Portas e janelas paramétricas PT** com arco na planta (builder da `biblioteca.md`). M
10. **Formatos de medida PT completos** (`3m20`, `320cm`, `2,5;4`, expressões). S
11. **Inferência rica + pré-visualização ao pairar com a S Pen.** M
12. **Gestor de projetos + importar e exportar `.skd`, GLB, PDF, DXF** (✓v0.4 parcial). L
13. **Paredes com camadas e material de cada lado.** L
14. **Mapas de quantidades** (pavimento, tinta, rodapé, vãos). M
15. **Verificador RGEU / DL 163/2006 ao vivo.** M
16. **Alçados automáticos.** L
17. **Cenas + animação + modo apresentação.** S/M
18. **Planos de corte livres + cortes A-A na folha.** M/L
19. **Grupos e componentes com edição ao vivo + árvore do modelo.** L
20. **Decalcar uma planta (foto ou PDF) com calibração de escala.** M
21. **Arco, círculo, polígono e mão livre com reconhecimento** (✓v0.4 parcial). M
22. **Orçamento estimado com preços editáveis.** M
23. **Menu radial + pesquisa de comandos.** S
24. **Follow Me com biblioteca de perfis PT** (sancas, rodapés, peitoris). L
25. **Terreno (lote, curvas de nível) + jardim e piscina.** L/XL

---

## 6. Regras de arquitetura portuguesas a aplicar (valores por omissão e avisos)

| Tema | Regra | Fonte | Como entra na app |
|---|---|---|---|
| **Pé-direito** | Piso a piso ≥ 2,70 m; pé-direito livre ≥ **2,40 m**; vestíbulos, corredores, I.S., despensas e arrecadações ≥ 2,20 m | RGEU art. 65.º (texto consolidado, [CM Vagos](https://www.cm-vagos.pt/wire_paper/download/ate_process_legislation/4/T0JQI09FQyNMT0VBUEFFIzE=/MzgzODI=)) | Piso novo: 2,70 piso a piso e laje de 0,25. Aviso por divisão abaixo do mínimo, conforme o tipo |
| **Tetos inclinados e sótãos** | Com vigas, inclinados ou abobadados: 2,40 m em ≥ 80 % da área (o resto ≥ 2,20). Sótãos, águas-furtadas e mansardas: 2,40 m em metade da área (o resto ≥ 2,00) | [AC Arquitetos](https://www.ac-arquitetos.com/post/alturas-minimas-em-habitacao-o-que-diz-a-lei-e-como-cumprir) (blogue; confirmar no DR) | O telhado calcula a área útil do sótão por faixas de altura (> 2,40, 2,00–2,40, < 2,00) |
| **Escadas (RGEU)** | Largura do lanço ≥ 0,80 m em moradia (0,90 m em pequenos edifícios multifamiliares; 1,10 m nos maiores); cobertor ≥ 0,25 m; espelho ≤ 0,193 m (0,28 / 0,175 m em edifícios de 3–5 pisos sem elevador) | RGEU art. 46.º ([CM Vagos](https://www.cm-vagos.pt/wire_paper/download/ate_process_legislation/4/T0JQI09FQyNMT0VBUEFFIzE=/MzgzODI=)) | Verificação no painel da escada (mockup) |
| **Escadas (acessibilidade)** | Lanços em espaços comuns ≥ 1,20 m; cobertor ≥ 0,28 m; espelho ≤ 0,18 m; corrimão a 0,85–0,90 m, prolongado ≥ 0,30 m; corrimão dos dois lados se o desnível > 0,40 m. **Escadas interiores de habitação: lanços e patamares ≥ 1,00 m, patamares com profundidade ≥ 1,20 m** | DL 163/2006, 2.4.1–2.4.9 e 3.3.5 ([OA](https://ordemdosarquitectos.org/backend/uploads/decretolei_163_2006_a8acccc42f.pdf)) | Perfil «Acessível» opcional (mais exigente) |
| **Conforto (Blondel)** | 2E + C ≈ 0,63 m (zona verde 0,62–0,64 m); altura livre ≥ 2,00 m (ideal 2,10–2,15) | `biblioteca.md` §0 ([ArchDaily](https://www.archdaily.com/892647/how-to-make-calculations-for-staircase-designs)) | Medidor do mockup |
| **Portas** | Vão com largura útil ≥ **0,77 m** (portas interiores; por isso a folha tem de ser de 0,90); altura útil ≥ 2,00 m; entrada de edifícios ≥ 0,87 m | DL 163/2006, 4.9.1, 4.9.2 e 2.2.3 ([OA](https://ordemdosarquitectos.org/backend/uploads/decretolei_163_2006_a8acccc42f.pdf)) | Catálogo com folhas de 0,70/0,80/0,90; aviso «largura útil < 0,77» no perfil Acessível |
| **Corredores e zonas de manobra** | Corredores ≥ 1,10 m (troços ≤ 1,50 m podem ter 0,90); cozinha com 1,20 m entre bancadas e zona de manobra de 360°; entrada com zona de manobra de 360° | DL 163/2006, 3.3.1–3.3.3 | Círculo de Ø 1,50 m mostrado na planta (camada «Acessibilidade») |
| **Cozinha (RGEU)** | ≥ 1,10 m livres entre bancadas opostas; dimensão mínima de 1,70 m | RGEU art. 69.º ([CM Vagos](https://www.cm-vagos.pt/wire_paper/download/ate_process_legislation/4/T0JQI09FQyNMT0VBUEFFIzE=/MzgzODI=)) | Aviso na cozinha modular |
| **Instalações sanitárias** | Área ≥ 3,5 m² (T0–T2), 4,5 m² (T3–T4), 6 m² (≥ T5); lavatório, sanita, bidé e banheira ou duche | RGEU art. 68.º e 84.º; DL 163/2006 3.3.4 | Aviso por tipologia; o kit da I.S. inclui bidé |
| **Iluminação natural** | Vãos de janela ≥ 1/10 da área da divisão e ≥ 1,08 m² (em tosco) | RGEU art. 71.º ([CM Vagos](https://www.cm-vagos.pt/wire_paper/download/ate_process_legislation/4/T0JQI09FQyNMT0VBUEFFIzE=/MzgzODI=)) | A divisão calcula a soma dos vãos / área → aviso |
| **Áreas mínimas dos compartimentos e tipologias** | Tabelas do art. 66.º (quartos de casal, duplos e simples; sala por tipologia) | RGEU art. 66.º. **Não confirmado: a cópia consultada omite as tabelas.** Obter o texto do DR antes de implementar | Avisos de área mínima só depois de verificados |
| **Guardas** | ≥ 1,10 m em varandas e terraços; ≥ 1,00 m em escadas; vãos ≤ 9 cm; nada escalável até 0,45 m (NP 4491) | `biblioteca.md` §0 ([AC Arquitetos](https://www.ac-arquitetos.com/post/guardas-em-varandas-e-escadas-requisitos-essenciais-de-seguranca-a-nao-ignorar)) | Valor por omissão da guarda |

**Aviso legal na app:** «Verificação indicativa. Não substitui o projeto de um técnico habilitado.» Os valores ficam num ficheiro `rules-pt.json` versionado, para os atualizar sem mexer no código.

---

## 7. Roadmap v0.5 → v1.0 (versões temáticas)

Cada versão é web (atualização automática), salvo indicação. Os APKs juntam as mudanças nativas.

| Versão | Tema | Conteúdo | Saída «uau» |
|---|---|---|---|
| **v0.5 «Fundações BIM-lite»** | motor P + pisos | Elementos paramétricos Parede, Laje e Vão (migração das paredes v3 → v4, ver §8); **pisos** com pé-direito; lajes automáticas; divisões com área e perímetro; formatos de medida PT; inferência ao pairar; pesquisa de comandos; menu radial | Desenhar um T2 de 2 pisos com as áreas certas em 10 minutos |
| **v0.6 «Casa completa»** | cobertura e circulação | **Telhados** (retângulo e L: 2, 4, 1 água, plano; empena por lado); **escadas** (reta, L, U) com Blondel e RGEU e vão na laje; guardas; portas e janelas paramétricas PT (builder); paredes com camadas e material de cada lado; tetos | Mockups `telhado` e `escadas` a funcionar |
| **v0.7 «Desenhos»** | documentação | Motor 2D (corte horizontal); **planta hachurada** com arcos e cotas automáticas; quadro de áreas; **folhas A4/A3** + PDF vetorial; alçados; exportar DXF e PNG. **APK:** Share, Filesystem, abrir `.skd` | Mockup `planta-cotas` = PDF real |
| **v0.8 «Obra»** | quantidades e regras | Mapas de quantidades; **orçamento** com preços editáveis e IVA; **verificador RGEU/DL 163** com painel; cortes A-A; cozinha e I.S. modulares; decalcar planta por foto ou PDF | «Quanto custa o chão da sala?» com 1 toque |
| **v0.9 «Modelação pro»** | ferramentas avançadas | Grupos e componentes com edição ao vivo + árvore; Follow Me com perfis; escala e inverter; intersetar faces; arredondar e chanfrar; telhados em polígonos quaisquer (*straight skeleton*) + mansarda + trapeiras; escada caracol; booleanas (subtrair e unir) em sólidos | Sancas e beirados à medida |
| **v1.0 «Apresentar»** | exterior e render | Terreno (lote, curvas, esculpir), jardim, piscina; cenas animadas + vídeo MP4; sol por cidade PT; passeio com escadas; estilos; 360°; anotações à mão sobre cenas; variantes A/B; cópia de segurança automática. **APK final** | Visita virtual da casa com o sol de Agosto às 18h |

**Gates de qualidade por versão** (mantém a fase 5 do PLANO): testes do motor em node, exame da interface com capturas 412×915 e DeX, teste real no S24 Ultra, 30 fps com casa mobilada de 2 pisos (≈ 150 instâncias), PDF medido à régua (erro < 0,5 %).

---

## 8. Riscos técnicos no motor (e mitigação)

| # | Risco | Onde | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | **As paredes são geometria «cozida».** `K.walls` gera faces soltas; depois de criadas, a espessura, as camadas, a altura e o alinhamento já não se editam, e a planta 2D não sabe o que é uma parede | `walls.js` | Bloqueia a planta hachurada, as quantidades, as camadas e as cotas que se atualizam | Camada **P**: `m.elems:[{id,type:'wall',axis:[[x,z],[x,z]],t,layers,h,lvl,align,openings:[{inst,u}]}]` → gerador → faces marcadas com `f.el=id` (só de leitura na geometria livre; «Explodir» converte). Regenerar só os elementos afetados (as juntas em esquadria e em T tratadas no grafo 2D das paredes). Migração v3→v4: reconhecer as paredes antigas pelo padrão das faces, ou deixá-las como geometria livre |
| R2 | **Desempenho O(n²)**: `weld` percorre todos os vértices; `hasEdge` usa `m.e.some` | `kernel.js` l. 36–43 | Casas com 2 pisos e telhados podem ter dezenas de milhares de vértices → lentidão ao editar | Grelha espacial (hash de células de 1e-3 m) para soldar; `Map` de arestas por chave `ek`; regeneração incremental por elemento |
| R3 | **Só faces planas**: arcos e círculos são polígonos sem memória de curva | `kernel.js` | O raio não se edita, a suavização falha e os vãos em paredes curvas são difíceis | Guardar `curve:{type:'arc',c,r,a0,a1,seg}` nas arestas geradas (como o SketchUp); `e.soft` para as arestas interiores; paredes curvas como elemento P (o vão é cortado no espaço paramétrico u da parede) |
| R4 | **Booleanas sem sólidos**: a geometria pegajosa não é *manifold* | — | Vãos na laje, piscinas e escadas a cortar lajes, preenchimento dos cortes | Para os elementos P, booleanas em 2D (polígonos com buracos: Clipper/`polygon-clipping`, cerca de 20–40 KB) antes da extrusão. Booleanas 3D só para grupos sólidos (BSP do `three-bvh-csg` ou `manifold-3d` em WASM, cerca de 300 KB) — aceitável na v0.9 |
| R5 | **Telhados em polígonos quaisquer**: o *straight skeleton* é numericamente frágil (eventos simultâneos, ângulos quase colineares) | novo | Telhados partidos ou com faces invertidas | v0.6: casos fechados (retângulo, L, T, U) por decomposição em retângulos + cumeeiras explícitas, o modelo do Chief («cada parede exterior = uma água»). v0.9: *straight skeleton* com pesos (inclinação por lado), simplificar o contorno (colinear < 1 cm), testes com 200 contornos aleatórios e recurso ao «telhado manual» |
| R6 | **Tolerâncias** `TOL 1e-4` e `PTOL 1e-5` com coordenadas grandes (lote de 40 m) e cotas em cm | `kernel.js` | Soldaduras falsas, faces que não fecham | Coordenadas locais por piso/elemento; tolerância relativa à caixa; testes de regressão com cotas PT típicas |
| R7 | **Histórico = cópias completas** (até 200 snapshots) | app | Memória a crescer muito com 2 pisos, telhados e texturas | Desfazer por **comandos e deltas** nos elementos P (pequenos); snapshot da geometria livre só quando muda; limite em MB (R-16) |
| R8 | **Gerador 2D**: o corte horizontal e as linhas escondidas dos alçados em JS no telemóvel | novo | PDFs lentos ou errados | A planta vem **dos elementos P** (paredes cortadas = polígonos 2D exatos, sem raycasting). Só a mobília e a geometria livre usam corte de malha (plano × triângulos → segmentos). Alçados: ordenação por profundidade + recorte 2D por faces (pintor vetorial) com Clipper; cache por vista |
| R9 | **PDF vetorial na WebView** (`window.print` não funciona) | plataforma | Folhas impossíveis | Escritor de PDF próprio mínimo (linhas, polígonos, texto com Inter embebido em subset) ou jsPDF (cerca de 350 KB); guardar com o Filesystem → Share |
| R10 | **Níveis**: as faces e instâncias atuais não sabem em que piso estão | modelo | Esbatido e esconder por piso, quantidades por piso | `lvl` em elementos, instâncias e geometria livre (por omissão: piso cuja cota contém o `y` mínimo); grupos por piso no render (1 `THREE.Group` por nível) |
| R11 | **S Pen ao pairar e botão lateral na WebView**: os `pointer events` dão `pointerType:'pen'`, `buttons` e `hover` (pointermove sem `buttons`), mas as Air Actions não chegam à WebView | plataforma | Funcionalidades de caneta parciais | Testar no S24 (v0.5, dia 1). Botão lateral = `buttons & 2` (*barrel*). Air Actions só com um plugin nativo (opcional) |
| R12 | **Ficheiros**: DXF e PDF de entrada | — | Importações frágeis | DXF: só LINE, LWPOLYLINE, ARC, CIRCLE e TEXT (planta). PDF: rasterizar com pdf.js (cerca de 1 MB, carregado só quando é preciso) para decalcar, sem vetorizar |

---

## 9. Mockups (412×915, linguagem visual atual: claro técnico, #1a6fe0, Inter)

- **`shots/telhado.png`**: gerador de telhado sobre a moradia, com a pré-visualização em telha e o contorno azul.
  - Cumeeira, inclinação, beiral e altura com etiquetas.
  - Folha: 5 tipos; inclinação em ° e %, beiral, arranque trancado ao piso, revestimento; mini-planta para alternar água ↔ empena por lado; resumo (m² de telhado, altura máxima) e «Criar telhado».
- **`shots/escadas.png`**: escada em L com patamar entre o Piso 0 e o Piso 1.
  - Em 3D: corrimão, linha de passo e cotas.
  - Seletor de piso no canto.
  - Medidor de Blondel com zona verde; degraus, espelho e cobertor; altura a vencer trancada; largura; corrimão esq./dir./ambos; verificação RGEU com 1 aviso de altura livre.
- **`shots/planta-cotas.png`**: folha A4 1:100.
  - Planta do T2 com paredes hachuradas, janelas, portas com arco, cadeias de cotas, áreas por divisão, marcas de corte A-A e norte.
  - Quadro de áreas, legenda, escala gráfica, notas, vista 3D e carimbo.
  - Separadores Plantas, Alçados, Cortes e Mapas; miniaturas das folhas; interruptores Cotas, Áreas, Hachura, Mobília e Eixos; A4 e 1:100; «PDF».

---

## 10. Fontes consultadas

**SketchUp:**
- [ferramentas expandidas, iPad](https://help.sketchup.com/en/sketchup-ipad/ipad-expanded-toolset)
- [barra expandida, web](https://help.sketchup.com/en/sketchup-web/sketchup-web-expanded-toolbar)
- [Solid Tools](https://help.sketchup.com/pt-br/sketchup-ipad/solid-tools)
- [Cenas](https://help.sketchup.com/en/sketchup/creating-scenes)
- [revisão na AEC Magazine](https://aecmag.com/software/sketchup-for-ipad/)
- [fórum SketchUp](https://forums.sketchup.com/t/what-is-the-consensus-on-sketchup-for-ipad/219972)
- [App Store](https://apps.apple.com/us/app/sketchup-viewer/id796352563)

**Shapr3D:**
- [restrições](https://www.shapr3d.com/product/cad-constraints)
- [fórum, queixas de UX](https://discourse.shapr3d.com/t/terrible-user-experience-for-ipad-pro/10540)

**Chief Architect:** [telhados automáticos KB-00758](https://www.chiefarchitect.com/support/article/KB-00758/generating-automatic-hip-and-gable-roofs.html)

**Outras apps:**
- [Live Home 3D, especificações Android](https://www.livehome3d.com/android/tech-specs)
- [Sweet Home 3D, funcionalidades](https://www.sweethome3d.com/features/)
- [RoomSketcher, funcionalidades](https://www.roomsketcher.com/features/)
- [magicplan, estimativas](https://help.magicplan.app/estimate-materials-and-costs)
- [Homestyler, novidades](https://www.homestyler.com/int/about/updates)
- [Planner 5D, pisos](https://support.planner5d.com/en/articles/5892830-creating-a-new-floor-android)
- [Planner 5D, críticas no Capterra](https://www.capterra.com/p/164022/Planner-5D/reviews/)
- [comparação de apps, Apartment Therapy](https://www.apartmenttherapy.com/room-design-apps-review-37496994)

**Legislação:**
- [RGEU consolidado (CM Vagos)](https://www.cm-vagos.pt/wire_paper/download/ate_process_legislation/4/T0JQI09FQyNMT0VBUEFFIzE=/MzgzODI=)
- [DL 163/2006 (Ordem dos Arquitectos)](https://ordemdosarquitectos.org/backend/uploads/decretolei_163_2006_a8acccc42f.pdf)
- [alturas mínimas (AC Arquitetos)](https://www.ac-arquitetos.com/post/alturas-minimas-em-habitacao-o-que-diz-a-lei-e-como-cumprir)

**Algoritmo:** [Straight skeleton (Wikipedia)](https://en.wikipedia.org/wiki/Straight_skeleton) (telhados a partir de polígonos)

**Não verificado diretamente** (conhecimento geral, confirmar antes de citar ao cliente):
- regras de escada do Archicad: a página da Graphisoft bloqueia o acesso automático;
- tabelas do art. 66.º do RGEU;
- Air Actions da S Pen na WebView.
