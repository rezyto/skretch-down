# Skretch Down v0.4 / v0.5: ferramentas e funcionalidades

Autor: chefe de Ferramentas e Funcionalidades · 27/12/2026 · Base: v0.3.0 (`24318ec`)

## Ponto de partida

- **O que já existe:** 14 ferramentas (Selecionar, Parede, Linha, Retângulo, Push/Pull, Mover, Rodar só a 90° em objetos, Offset, Fita, Biblioteca, Chão, Rodapé, Pintar, Apagar), inferência, lupa, teclado de medidas, 60 objetos paramétricos e 16 materiais.
- **Como se guarda:** um só projeto, no `localStorage`, com até 200 cópias completas no histórico.
- **O que falta para ser SketchUp** (`ACEITACAO.md`): cotas, áreas, copiar e matriz, ver por dentro, rodar livre, camadas, cenas, arco e círculo.

**Regra deste plano:** cada ferramenta nova usa o padrão que já existe (`EXT.tools[x] = {activate, down/move/up, value, revalue}`) e a caixa de medidas. Assim, tudo o que se desenha aceita um valor escrito depois, como no SketchUp.

**Esforço:** S ≤ 2 dias · M ≈ 1 semana · L ≥ 2 semanas (com testes em node e no exame de interface).

**Gestos usados:**
- **Caneta:** desenha e atua.
- **1 dedo:** roda a vista, ou desenha se o «modo dedo» estiver ligado.
- **2 dedos:** deslocam e aproximam a vista. 2 toques desfazem (igual ao SketchUp para iPad, ver fontes).
- **Toque longo (0,5 s):** muda o modo da ferramenta, no lugar do Ctrl e do Alt do computador.

---

## 0. Fundações (obrigatórias antes de tudo o resto)

Sem isto, as ferramentas novas ficam lentas ou partem a geometria.

- **R-14 Fluidez:**
  - ao mover um objeto, mudar só a `mesh.matrix`;
  - na geometria, no máximo 1 rebuild por frame (`requestAnimationFrame`) e só das faces tocadas.
  - **Aceitação:** casa 12 × 12 com 40 objetos, arrastar um sofá a ≥ 30 fps num S24 (medir com `performance.now`).
- **R-15 Sólido nas paredes:** cada aresta usada por 2 faces. Sem isto, as cotas, as áreas e os vãos falham nos cantos. Aceitação: exame D6 e D7 passam.
- **R-18 Gesto cancelado:** `pointercancel` cancela a operação em vez de a confirmar.
- **R-17 Botão Voltar:** fecha a folha aberta, depois cancela a ferramenta, e só sai da app com 2 toques.
- **R-16 Histórico:** limite de 30 MB, além do n.º de passos.

**Esforço:** M · **Dependências:** nenhuma.

---

## Backlog por ordem de valor

### 1. Paredes à prova de erro (v0.4, M)

**O que o utilizador faz:**
- **Modo «Divisão»:** na barra da Parede, escreve `12;12` (largura e fundo) e toca 1 vez para fixar o canto. Sai uma casa fechada.
- **Juntas em T:** uma parede nova que começa ou acaba em cima de outra existente encaixa no eixo ou na face dela, e é aparada com junta em T limpa.
- **Altura por parede:** seleciona-se a parede e aparece «Altura 2,70» na barra, para editar.
- **Zoom automático:** enquanto se desenha, a vista recua quando a linha sai do ecrã.
- **Limpar a direção:** depois de uma medida escrita, a direção antiga deixa de valer (r1).

**Porquê:** é a primeira coisa que se faz numa casa. Os testes a4a e r1 e o «4 gestos para 12 m» são as falhas que o cliente sente.

**Dependências:** R-15. `K.walls` já junta por geometria pegajosa. Falta a inferência «sobre a parede» (aresta do topo ou eixo).

**Aceitação:**
- `12;12` + 1 toque dá 4 paredes, chão e área de 144 m² (interior, conforme o alinhamento).
- Uma parede interior desenhada de face a face dá 2 T, sem faces sobrepostas.

### 2. Cotas permanentes e áreas das divisões (v0.4, M)

**O que o utilizador faz:**
- **Cota manual:** com a ferramenta Cota, toca no ponto A e no ponto B com a caneta e arrasta para afastar a linha. Também dá para tocar numa aresta e arrastar.
- **Cotas automáticas:** um interruptor «Cotar paredes» põe cotas interiores em cada troço de parede.
- **Áreas automáticas:** cada chão de divisão mostra uma etiqueta «Sala · 18,4 m²». Tocar na etiqueta permite mudar o nome (Sala, Quarto, Cozinha…).

**Porquê:** o cliente quer «medidas certas e vê-las no desenho». As áreas por divisão são o que um comprador ou um empreiteiro pede, e o Magicplan e o Planner 5D mostram-nas.

**Como fazer:**
- **Cota:** guarda pontos ligados a vértices: `model.dims:[{a:[x,y,z], b, off, vA?, vB?}]`.
- **Atualização:** a cota acompanha a geometria pelo índice do vértice. Se o vértice desaparecer, fica estática. É o mesmo comportamento do SketchUp, onde uma cota com o texto mudado deixa de se atualizar.
- **Deteção de divisões:** são as faces horizontais viradas para cima à altura do chão, rodeadas por bases de parede. O `K.walls` fechado já devolve `floor`. Para divisões partidas por paredes interiores, usar as faces resultantes da divisão.
- **Desenho:** etiquetas em HTML sobrepostas (projetadas a cada frame, sem texturas), escondidas quando estão de costas.

**Dependências:** R-15, camadas (item 6).

**Aceitação:**
- Casa 12 × 12 com uma parede a meio: 2 etiquetas cuja soma é igual à área interior.
- Mover uma parede com Mover atualiza a cota e a área.
- A cota sobrevive a guardar e desfazer.

### 3. Copiar, matriz e espelhar (v0.4, M)

**O que o utilizador faz:**
- **Copiar:** em Mover, um toque longo no objeto ou no botão «Copiar» da barra liga o modo Copiar (ícone +). Arrasta-se e escreve-se `1,2` para a distância.
- **Matriz:** a seguir, escreve-se `5x` (5 cópias à mesma distância) ou `/5` (5 cópias divididas no intervalo). É o mesmo «x3» do SketchUp para iPad.
- **Espelhar:** na barra do objeto, «Espelhar ↔» ou «↕» (eixo local).

**Porquê:** 6 cadeiras à volta da mesa, 3 janelas iguais, módulos de cozinha em série e quartos simétricos.

**Como fazer:**
- **Objetos:** novas `inst` com a mesma `def`. As janelas e portas chamam `openingForInst`.
- **Geometria solta:** copiar faces, que se colam (pegajosas).
- **Espelhar:** escala −1 na `T`. É preciso inverter a ordem dos triângulos no desenho quando `det3 < 0`. Num vão, reabre-o.

**Dependências:** R-24 já resolvido para janelas.

**Aceitação:**
- `5x` com 0,6 m dá 6 cadeiras alinhadas no eixo local.
- 3 janelas copiadas têm 3 vãos.
- 1 Desfazer remove a matriz inteira.

### 4. Rodar livre com transferidor (v0.4, M)

**O que o utilizador faz:**
1. Com Rodar, toca no centro (encaixa no centro da base, no canto, ou no eixo azul por omissão).
2. Toca na direção de referência e arrasta. Aparece um transferidor com encaixe de 15° (desliga-se com o cadeado).
3. Pode escrever `37,5`. Também serve com Copiar: `45` seguido de `8x`.

O botão «90°» atual mantém-se como atalho.

**Porquê:** móveis em diagonal, cadeiras em volta de uma mesa redonda e casas não alinhadas com os eixos.

**Como fazer:**
- `K.M4` precisa de `rotationAxis(axis, ang, pivot)`. Hoje só há `rotationY`.
- A geometria solta roda os vértices selecionados.
- As janelas reabrem o vão, e só rodam no eixo vertical da parede.

**Aceitação:**
- Rodar 30° e depois 60° é igual a rodar 90° (erro < 1e-9).
- Matriz polar de 8 cadeiras a 45°.

### 5. Ver por dentro: Raio-X, Esconder paredes e Corte de planta (v0.4, M)

**O que o utilizador faz:** há um botão «olho» na barra de topo com 4 estados:
- **Normal.**
- **Paredes da frente escondidas** («casa de bonecas», ao estilo do Homestyler e do Planner 5D): as faces de parede cuja normal aponta para a câmara ficam a 15 % de opacidade e deixam de receber toques.
- **Raio-X:** tudo a 50 %.
- **Corte de planta:** um plano horizontal à altura de 1,2 m, que se arrasta com a caneta numa régua lateral.

**Porquê:** é o 3.º ponto da `ACEITACAO.md`. Mobilar sem estar sempre a rodar a vista.

**Como fazer:**
- three r128 tem `renderer.clippingPlanes` e `localClippingEnabled`, que são baratos.
- **Limitação honesta:** não haverá «section fill» (preencher o corte a cinzento) na v0.4. Os interiores das paredes ocas ficam visíveis. O SketchUp só preenche quando o corte forma laços fechados (ver fonte). Um preenchimento barato possível: desenhar as bases das paredes como faces a cinzento escuro à altura do corte.
- Os toques ignoram o que está escondido ou cortado.

**Aceitação:**
- No modo casa de bonecas, um toque através da parede da frente seleciona o sofá.
- O corte a 1,2 m deixa ver as janelas cortadas e as portas.

### 6. Camadas automáticas (Tags) (v0.4, S)

**O que o utilizador faz:** abre o painel «Camadas», que lista Paredes, Chão, Janelas e portas, Mobília, Iluminação, Cotas e etiquetas, Geometria e Guias. Cada camada tem 3 botões: olho (ligar e desligar), «Isolar» e cadeado.

**Porquê:** deixa mobilar sem tocar nas paredes e mostrar só a planta com cotas.

**Como fazer:**
- A camada é deduzida de `def.cat` e do tipo de face (parede ou chão), por isso não é preciso etiquetar à mão.
- Camadas próprias ficam para a v0.5 (`inst.tag`).
- Guardar em `meta.settings.layers`.

**Aceitação:** com a Mobília trancada, Apagar não toca em nenhum móvel. Com a camada desligada, ela não aparece na imagem exportada.

### 7. Modo Planta 2D e exportar imagem (v0.4, M)

**O que o utilizador faz:** carrega no botão «Planta». A câmara passa a ortográfica, de cima, com o corte a 1,2 m (item 5). Aparecem:
- as paredes a preto;
- as portas com o arco de abertura (símbolo 2D);
- as cotas, as áreas e os nomes das divisões;
- a escala gráfica e o norte.

Os 2 dedos deslocam e aproximam a vista, sem rodar. O botão «Partilhar imagem» gera um PNG (2× a resolução do ecrã, até 4096 px) e abre a folha de partilha do Android.

**Porquê:** uma planta legível é o que se mostra à família, ao empreiteiro ou à câmara municipal. O Magicplan exporta PDF e imagens.

**Como fazer:**
- `THREE.OrthographicCamera` e uma segunda `render` para `toDataURL`.
- **A partilha precisa do plugin nativo `@capacitor/share`, ou seja, de um APK novo (`minNative`).** Juntar todas as mudanças nativas da v0.4 num só APK.
- O PDF fica para a v0.5: vendorizar o jsPDF (cerca de 350 KB) com escala 1:50 / 1:100 em A4/A3. O `window.print()` não funciona na WebView.

**Aceitação:** a imagem da casa 12 × 12 mostra a cota «12,00» e a área. A imagem abre na Galeria e no WhatsApp.

### 8. Gestor de projetos e modelos T1/T2/T3 (v0.4, M)

**O que o utilizador faz:** no menu Projeto há uma grelha de cartões com miniatura, nome e data. Cada cartão tem «Abrir», «Duplicar», «Mudar o nome», «Apagar» (vai para a reciclagem durante 30 dias) e «Exportar .json». O botão «Novo» deixa escolher entre Vazio, T0, T1, T2, T3 e Moradia térrea.

**Porquê:** hoje só existe 1 projeto e o `localStorage` (cerca de 5 MB) enche, o que motivou o aviso do R-04. Com modelos, o utilizador começa a mobilar logo.

**Como fazer:**
- **IndexedDB** (só web, sem APK) para os projetos e as miniaturas. O `localStorage` fica só com o índice e as definições.
- A miniatura é um `toDataURL` de 256 px ao guardar.
- Os modelos são JSON feitos com `K.walls` e as janelas e portas da biblioteca, num ficheiro novo `src/ui/templates.js` (dono: integração).

**Aceitação:**
- 10 projetos de 2 MB cada sem aviso de quota.
- Duplicar e abrir a cópia dá geometria idêntica.
- T2 tem 2 quartos, sala, cozinha e casa de banho com áreas plausíveis (T2 ≈ 75–90 m²).

### 9. Materiais: conta-gotas e um só balde (v0.4, S)

**O que o utilizador faz:**
- Em Pintar, um toque longo numa face ou num objeto apanha o material (conta-gotas).
- O balde usa cores e texturas, aplicadas a faces e a objetos. Isto corrige o R-22: `inst.c` passa a ser usado.
- Uma fila de «materiais recentes» aparece por cima da paleta.

**Porquê:** acaba com a confusão entre Pintar e Chão e liberta 1 botão da barra.

**Aceitação:** apanhar o carvalho de um chão e pintar outro dá o mesmo `mat`. Pintar um sofá muda a cor e fica gravado.

### 10. Círculo, Arco e Polígono (v0.4, M)

**O que o utilizador faz:**
- **Círculo:** toca no centro (encaixa na face por baixo) e arrasta o raio. Escreve-se `0,6` para o raio ou `24s` para o n.º de lados.
- **Polígono:** igual, com 6 lados por omissão.
- **Arco de 2 pontos:** toca nas pontas e arrasta a flecha (ou escreve a flecha).
- Depois usa-se o Push/Pull como sempre.

**Porquê:** mesas redondas à medida, pilares, nichos e arcos de porta.

**Como fazer:** são polilinhas facetadas (`addLines`), sem curvas verdadeiras no motor. Guardar `f.smooth` para não desenhar as arestas laterais quando se puxa.

**Aceitação:** um círculo de raio 0,6 com 24 lados e um push de 0,75 dá um cilindro fechado com área de base ≈ 1,124 m².

### 11. Histórico, unidades e acessibilidade (v0.4, S)

**O que o utilizador faz:**
- **Histórico:** um painel com a lista de passos com nome («Parede 12 × 12», «Sofá colocado», «Matriz 5x»). Tocar num passo volta a esse ponto.
- **Unidades:** nas Definições escolhe-se entre «m (2,45)», «cm (245)» e «mm (2450)». Isto só muda o que se mostra e o teclado de medidas; o modelo fica em metros.
- **Vibração real:** implementa-se com `navigator.vibrate` ou com o plugin Haptics (R-26).
- **Acessibilidade:** botões de pelo menos 48 dp, `role="dialog"` e ARIA (R-32), modo esquerdino (a barra muda de lado) e texto grande.

**Aceitação:** em cm, a cota mostra «1200» e escrever `245` faz uma linha de 2,45 m. Tocar no 3.º passo do histórico é igual a 3 Desfazer.

---

## v0.5 (depois de a v0.4 estar estável num telemóvel real)

| # | Funcionalidade | Gesto e porquê | Esforço | Dependências |
|---|---|---|---|---|
| 12 | **Andares e níveis + lajes e tetos** | Seletor «Piso 0 / 1 / +» na barra de topo. Um piso novo copia o contorno exterior das paredes à altura «pé-direito + laje 0,25». Os outros pisos ficam esbatidos ou escondidos. O botão «Teto» fecha a divisão (ver de dentro e pôr os candeeiros de teto). | L | Camadas, R-15. Modelo: `meta.levels:[{name,y,h}]` e as faces e instâncias com `lvl`. |
| 13 | **Gerador de escadas** | Objeto paramétrico: reta, em L, em U ou caracol. Escreve-se a altura a vencer. O número de degraus é calculado pela regra de Blondel (2E + P ≈ 0,63 m) e aparece um aviso se a regra não for cumprida. Abre o buraco na laje de cima. | M | Biblioteca, níveis. |
| 14 | **Gerador de telhados** | Toca numa divisão ou num contorno. Tipos: 2 águas, 4 águas, 1 água e plano com platibanda. Medidas: inclinação (°/%), beiral 0,3–0,8 m e espessura. É o modelo de uso do Instant Roof: só a face dá 4 águas, mais 1 aresta dá uma empena. Primeiro só retângulos e L; polígonos gerais precisam de «straight skeleton» (L). | L | Níveis. |
| 15 | **Cenas (vistas guardadas)** | Botão «★ Guardar vista» com uma tira de miniaturas. Guarda a câmara, as camadas e o modo de vista. Transição animada para apresentar. | S | Camadas, item 5. |
| 16 | **Exportar PDF, OBJ, glTF e STL** | PDF da planta à escala (item 7). Os exportadores GLTFExporter, OBJExporter e STLExporter das examples do r128 são vendorizados, e o ficheiro vai para a folha de partilha. | M | Share e Filesystem (nativo). |
| 17 | **Plano de corte livre** | Toca numa face para pôr o plano, que se arrasta. Inclui «Alinhar vista» (elevações de cada parede). | M | Item 5. |
| 18 | **Texto e etiquetas** | Toca numa face e arrasta a linha de chamada. O texto proposto é a área, como no SketchUp. | S | Item 2. |
| 19 | **Encaixe em objetos e alinhar** | A inferência passa a ver os cantos, os meios e as faces da caixa dos móveis (R-28). Na barra de seleção múltipla: «Alinhar à esquerda / centro», «Distribuir». Inclui encostar a 0 cm de outro móvel. | M | R-27. |
| 20 | **Editar dentro de um grupo e criar componentes** | Um duplo toque entra no grupo (o resto fica esbatido) e «Sair» sai. «Criar grupo» usa o `K.groupFromFaces`, que já existe no motor. | L | Inferência por instância. |
| 21 | **Escala** | Puxadores nos cantos e nos meios da caixa. Escreve-se `1,5` ou `2,10m`. Nos objetos paramétricos é melhor mudar as medidas do que esticar. | M | — |
| 22 | **Follow Me** | Escolhe-se um perfil e toca-se num caminho: molduras, sancas, corrimãos e rodapés à medida. | L | Arco. |
| 23 | **Paredes curvas** | Parede em modo arco. É facetado, como o item 10, mas os vãos em faces facetadas não funcionam. | L | Item 10, R-15. |

### Realidade aumentada: avaliação honesta

- **WebXR dentro da app não é viável hoje.** Na Android WebView (Capacitor) o WebXR não existe: há relatos de quem testou com Capacitor, e a documentação da Google só fala do Chrome. Ver as fontes.
- **Alternativa realista (v0.6):**
  1. Exportar `.glb` com o GLTFExporter.
  2. Abrir o **Scene Viewer** da Google por intent, `mode=ar_preferred`.
  3. Problema: a documentação só aceita ficheiros por **HTTPS**, não `content://`. Seria preciso alojar o ficheiro, o que traz privacidade e custos.
- **AR nativa completa:** um plugin ARCore próprio, de esforço L+, com risco alto.
- **Recomendação:** na v0.5 «Partilhar .glb», que abre noutras apps que leem glTF. A AR fica fora do âmbito até haver pedido firme.

### Desempenho e limites da WebView

- O corte de planta e o Raio-X custam pouco. As sombras em tempo real e o anti-aliasing com casas grandes custam muito: falar com o agente de luz para ter um modo «Qualidade / Bateria».
- As etiquetas em HTML ficam até cerca de 150. Acima disso, agrupar ou esconder pela distância.
- O IndexedDB é fiável na WebView. O `localStorage` não.
- Cada mudança nativa (Share, Filesystem, Haptics) obriga a um APK. Juntá-las todas num único `minNative 0.4.0`.

---

## Âmbito proposto para a v0.4

Fundações (0) + itens **1 a 11**, em 3 entregas web e 1 APK:
- **0.4.0-a (web):** fundações, paredes, cotas e áreas, camadas.
- **0.4.0-b (web):** copiar, matriz e espelhar; rodar livre; ver por dentro; círculo, arco e polígono; materiais.
- **0.4.0 (APK, `minNative`):** planta 2D com partilha, gestor de projetos com modelos, histórico, unidades e vibração.

**A barra fica cheia:** a v0.4 junta 5 ferramentas (Cota, Círculo, Arco, Polígono e o modo Divisão). Proposta para o agente de design: grupos com toque longo («Desenhar ▸ Linha / Retângulo / Círculo / Arco / Polígono», «Medir ▸ Fita / Cota / Texto»). Junta-se Chão a Pintar (item 9).

**Exame da v0.4 (para o chefe de departamento):**
- casa T2 a partir do modelo;
- uma parede nova em T;
- 6 cadeiras com `5x`;
- uma mesa rodada a 30°;
- planta exportada com cotas e áreas certas;
- mobilar no modo casa de bonecas;
- 10 projetos guardados;
- 30 fps ao arrastar.

---

## Fontes consultadas

- SketchUp para iPad, Começar (barras, toque firme, Apple Pencil, 2 dedos para desfazer): https://help.sketchup.com/es/sketchup-ipad/getting-started
- SketchUp para iPad, Mover e copiar, matriz «x3»: https://help.sketchup.com/cs/sketchup-ipad/move-tool
- SketchUp, planos de corte e preenchimento: https://help.sketchup.com/en/sketchup/slicing-model-peer-inside
- SketchUp, cotas e texto (a área por omissão): https://help.sketchup.com/en/sketchup/adding-text-labels-and-dimensions-model
- Extensões de arquitetura (Profile Builder, 1001bit, Medeek): https://blog.sketchup.com/article/5-helpful-extensions-architectural-workflows
- Instant Roof (2 águas, 4 águas, 1 água; beirais): https://sketchup.trimble.com/en/blog/article/instant-roof-instant-productivity
- Planner 5D, pisos (3 nas apps, piso de baixo esbatido): https://support.planner5d.com/en/articles/16475679-how-to-create-a-new-floor
- Magicplan, funcionalidades e exportação PDF e imagens: https://help.magicplan.app/about-magicplan
- WebXR na WebView, fórum three.js (Capacitor sem WebXR): https://discourse.threejs.org/t/will-webar-work-on-threejs-experiences-embedded-to-a-native-android-app/40570
- Android, WebXR (só o Chrome é referido): https://developer.android.com/develop/xr/develop-with-webxr
- Scene Viewer da Google (intent, só HTTPS): https://developers.google.com/ar/develop/java/scene-viewer
