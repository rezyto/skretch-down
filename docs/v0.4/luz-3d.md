# Skretch Down v0.4 — Luz, render e cenas 3D

Responsável: render, luz e cenas. Estado: plano, com um protótipo que funciona (`/home/claude/plan-v04/render-proto.html`). O protótipo usa o **kernel e a biblioteca reais** da app (`K.walls`, `K.openingForInst`, `Library.build`) para montar uma casa de 12×12 m mobilada. Tem sol com sombras, céu e IBL, PBR, candeeiros à noite, AO e 8 estilos.

## 1. O que muda e porquê

Hoje a app usa `MeshLambertMaterial` com cores por vértice, uma luz hemisférica e 2 direcionais, sem sombras e sem *tone mapping*. Fica limpo, mas é «plano». Para a v0.4 proponho um **pipeline de dois andares**:

1. **Modo de trabalho** (o de hoje, melhorado): rápido, nítido e com as cores exatas. É o modo por omissão enquanto se desenha.
2. **Modo de apresentação** («Realista», «Noite», «Barro», «Foto»): materiais PBR, sol verdadeiro com sombras, céu, AO, *tone mapping* e luzes dos candeeiros.

A app já desenha **só quando é preciso** (`req()`). Isso é decisivo no telemóvel: um ecrã parado não gasta GPU. Por isso proponho **refinamento progressivo**. Enquanto o dedo mexe a câmara desenha-se em qualidade «de gesto». 150 ms depois de parar desenha-se 1 frame com AO. Ao fim de 1 s parado juntam-se até 8 frames com *jitter* (antialiasing e sombras suaves). Fica com ar de render sem custar bateria.

## 2. Atualizar o Three.js (r128 → r170+)

**Recomendo atualizar.** O protótipo usa a r170; a mais recente é a r188. Ganha-se:
- *tone mapping* **AgX** e um ACES melhor, e gestão de cor sRGB correta por omissão;
- luzes em unidades físicas, `scene.environmentIntensity`, um PMREM melhor, o shader `Sky`, `RoomEnvironment`, `GTAOPass` e `OutputPass`;
- compatibilidade com o N8AO, que [recomenda a r161 ou mais recente e exige WebGL 2](https://github.com/N8python/n8ao).

**Custo (M, 2 a 3 dias):**
- A r161 [removeu `build/three.js` e `three.min.js`](https://github.com/mrdoob/three.js/wiki/Migration-Guide). Só há módulos ES (`three.module.min.js`, 690 KB, contra os 603 KB de hoje). Como a app usa *scripts* simples, há duas saídas: um pequeno *bootstrap* `type="module"` que faz `window.THREE = THREE` e depois carrega `app.js`/`features.js` por ordem, ou um passo com **esbuild** em `scripts/` que gera um `three.bundle.js` com os *addons* precisos. Recomendo o esbuild, que também faz *tree-shaking* do N8AO (este importa o pacote `postprocessing`, com 620 KB).
- A r148 removeu `examples/js`. Os *addons* passam a vir do mesmo *bundle*.
- Cor: [desde a r152](https://discourse.threejs.org/t/updates-to-color-management-in-three-js-r152/50791) `outputEncoding` passa a `outputColorSpace`, as cores hex/CSS são tratadas como sRGB e as texturas de cor precisam de `colorSpace = SRGBColorSpace`. As texturas de `features.js` têm de ser marcadas.
- Luzes: a r155 passou `useLegacyLights` para `false`. Para manter o modo de trabalho igual, multiplica-se a intensidade das luzes por π. Testado no protótipo: hemi 0,72π, sol 0,55π.
- Risco: baixo a médio. Há testes de *kernel* e de biblioteca, mas não de render. Fazer capturas antes e depois com o Playwright.

## 3. Pipeline recomendado (modo de apresentação)

| Peça | Escolha | Notas |
|---|---|---|
| Renderer | WebGL 2, `antialias` nos modos sem pós-processamento | Com *composer*: `WebGLRenderTarget` HalfFloat com `samples: 4` (MSAA). |
| Cor | `outputColorSpace = sRGB`, **ACES** em «Realista» e «Barro» | Testei o AgX, que ficou lavado e dessaturado com estas cores claras. Fica como opção «Natural». |
| Sol | `DirectionalLight` 3,2, cor mais quente perto do horizonte | Sombra ortográfica ajustada à caixa do modelo (±10 m aqui), `bias -0.0004`, `normalBias 0.03`. |
| Posição do sol | Equações da NOAA (`sunPos(date, lat, lon)` no protótipo, 25 linhas) | Ano fracionário, equação do tempo, declinação, ângulo horário, zénite e azimute ([NOAA, solareqns.PDF](https://gml.noaa.gov/grad/solcalc/solareqns.PDF)). O Norte do modelo roda o azimute. |
| Céu e IBL exterior | `Sky` (turbidez 6, rayleigh 1,6) → `PMREMGenerator.fromScene` | Regenerar só quando se larga o *slider* da hora: custa cerca de 1 frame. |
| IBL interior | `RoomEnvironment` (PMREM único, guardado em cache) | O céu dá interiores azulados. Testado: o interior fica quente e neutro. |
| Materiais | `MeshStandardMaterial` por tipo de material (abaixo) | Uma malha por material: ~40 *draw calls* para 5,5 mil triângulos. |
| Vidro | Standard transparente (opacidade 0,18, rugosidade 0,04, `envMapIntensity 2`) | **Sem** `transmission`: obriga a um passe extra de toda a cena opaca. |
| AO | N8AO «Low» a meia resolução, só com a câmara parada | Alternativa sem dependências: `GTAOPass`. Configuração: raio 0,5 m, `distanceFalloff 0.25`, `screenSpaceRadius:false`. |
| Noite | PointLight por candeeiro (cd: pendente 14, pé 9, plafonier 7, mesa 5), abajur emissivo 1,2, *bloom* 0,35 | Até 1 sombra de PointLight em «Alta» (cubo de 256 px). O resto sem sombra. |
| Arestas | As de hoje, com opacidade 0,28 em «Realista» | Linhas grossas exigem `LineSegments2` (custo M). |

**Materiais PBR.** Cada face passa a ter um *tipo de material* (`k`). A biblioteca já usa cores fixas (`C.glass`, `C.inox`, `C.shade`…), e o protótipo deduz o tipo pela cor. Na versão final, a biblioteca deve escrever `k` nas faces e os materiais do utilizador (`Library.materials`, padrões *wood/tile/stone/carpet/plain*) devem mapear assim:

| Tipo | Rugosidade | Metal | Extra |
|---|---|---|---|
| madeira, soalho | 0,55–0,6 | 0 | textura de canvas com veio, `roughnessMap` de ruído |
| tinta, parede | 0,9 | 0 | — |
| azulejo, loiça | 0,2–0,3 | 0 | juntas na textura |
| pedra | 0,6 | 0 | — |
| tecido, tapete | 1,0 | 0 | — |
| metal, inox, latão | 0,3 | 1 | — |
| espelho | 0,02 | 1 | — |
| ecrã | 0,12 | 0,2 | emissivo opcional, «TV ligada» |
| abajur | 0,9 | 0 | emissivo à noite |

## 4. Medições (SwiftShader, CPU, só para comparar custos)

Feitas no protótipo com Playwright e Chrome `--use-angle=swiftshader`, viewport 412×915. Os números são **custo relativo**. O SwiftShader corre no CPU e é ordens de grandeza mais lento do que a Adreno 750 do S24 Ultra.

| Configuração (dpr 1, 0,38 MP) | ms/frame | × Sombreado |
|---|---|---|
| Sombreado (Lambert, como hoje) | 76 | 1,0 |
| PBR + IBL + ACES (*composer*) | 152 | 2,0 |
| + sombra do sol 2048 PCFSoft | 198 | 2,6 |
| + N8AO Low ½ res | 231 | 3,0 |
| Noite: 3 luzes + 1 sombra de cubo + *bloom* | 358 | 4,7 |

Com dpr 2 (1,5 MP) as presets deram: Baixa 218 ms, Média 436, Alta 968 e Sombreado 214. Um frame de Foto com 16 amostras levou 29 s.

**Estimativa para o telemóvel.** A cena tem poucos triângulos, por isso o custo é de *fill-rate*. O modo de hoje deve ficar em ~2–3 ms de GPU a 1,5 MP. Aplicando os fatores acima, «Alta» ≈ 9–14 ms (45–60 fps) e «Noite Alta» ≈ 12–18 ms. Com o aquecimento ao fim de alguns minutos conta-se com −30 %. A Foto com 16 amostras deve levar ~1–3 s no telemóvel. **Isto tem de ser confirmado no S24** com um contador de FPS de depuração (tarefa 0 do sprint).

## 5. Presets de qualidade

| | Baixa | Média | Alta | Foto |
|---|---|---|---|---|
| Pixel ratio | 1,25 | 1,75 | 2,0 | 2,5 ou saída 2× do ecrã (máx. 4096 px) |
| Pós-processamento | não (ACES no renderer, MSAA nativo) | não | *composer* HalfFloat, MSAA 4 | igual |
| Sombra do sol | não | 1024, PCF | 2048, PCFSoft, raio 3 | 4096, PCFSoft, mais 16–64 amostras de sol com *jitter* (≈1,5°) |
| AO | não | não | N8AO Low ½ res, câmara parada | N8AO High, resolução inteira |
| Luzes interiores | 3 sem sombra | 4 sem sombra | 6, 1 com sombra 256 | 8, 3 com sombra 512 |
| *Bloom* noturno | não | não | sim (0,35) | sim |
| Refinamento parado | não | 4 frames AA | 8 frames AA + sombra suave | acumula até terminar |

**Descida automática** (`govern()` no protótipo): guardam-se os tempos de 60 frames *durante gestos* e calcula-se o p90.
- Se p90 > 28 ms, desce um nível.
- Se p90 < 12 ms durante 3 s, sobe um nível, no máximo uma vez por sessão (histerese, para não «piscar»).
- Nunca sobe acima da escolha do utilizador. A primeira arrancada é sempre em «Média».

As definições oferecem «Automático (recomendado)» e as 3 opções fixas. A Foto não é uma preset de navegação: é uma ação.

## 6. Estilos de render (como no SketchUp)

Ficam num menu em fila de *chips* no topo do ecrã 3D, com miniatura. Estão todos no protótipo (`shots/luz-*.png`).

| Estilo | Como | Custo |
|---|---|---|
| **Sombreado** | O de hoje, com Lambert e cores | S |
| **Sombreado com texturas** | Lambert com as texturas de `features.js` | S |
| **Realista** | PBR, sol, céu, AO e arestas a 28 % | M |
| **Monocromático** | Um material cinzento e arestas | S |
| **Raio-X** | Faces a 35 % sem `depthWrite`, arestas por cima | S |
| **Linhas ocultas** | Faces brancas `MeshBasic` com *polygonOffset* e arestas | S |
| **Esboço** | Papel creme, 2 traços com *jitter* e extensões aleatórias nas pontas | S/M |
| **Barro** | Branco mate, sol, AO, sem arestas, ACES 1,0, céu a 0,1 | S |
| **Noite** | Realista sem sol, céu escuro, candeeiros acesos e *bloom* | M |

Opções de arestas, num painel à parte:
- arestas on/off, cor e opacidade;
- **perfis**: silhueta mais grossa. Faz-se num passe de deteção de arestas por profundidade e normais (Sobel), porque as linhas WebGL têm sempre 1 px;
- **extensões**: prolongar as pontas 4 %, como no estilo Esboço;
- **profundidade**: nevoeiro linear com a distância, que dá noção de fundo nas vistas exteriores.

## 7. Painel «Sol e luz»

*Bottom sheet* que se abre com um botão ☀ na barra do 3D:
- **Sombras**: interruptor grande.
- **Hora**: *slider* 05:00–22:00 com passo de 15 min e botão ▶ que anima o dia (estudo de sombras). Mostra o nascer e o pôr do sol calculados.
- **Data**: *slider* de mês com dia; atalhos «Solstício de verão», «Equinócio» e «Solstício de inverno».
- **Local**: pesquisa numa lista offline de ~300 cidades (`lat`, `lon` e fuso; prioridade a PT, BR e PALOP) ou latitude/longitude manual. Fuso automático por cidade e hora de verão da UE.
- **Norte**: rosa-dos-ventos que se roda com o dedo, valor em graus, e «Definir Norte» desenhando uma seta na planta.
- **Intensidade**: sol e luz ambiente; «Noite automática» quando o sol está abaixo do horizonte.
- **Luzes interiores**: «Todas ligadas/desligadas». No inspetor de cada candeeiro: ligado, intensidade e temperatura (2700 K / 3000 K / 4000 K).
- **Estudo solar**: gera uma tira de 4 imagens (09:30, 12:30, 15:00 e 16:45) com o teto invisível mas a projetar sombra. É o truque `colorWrite:false` com `castShadow`, que mostra onde entra o sol pelas janelas (ver `shots/luz-estudo-solar.png`).

## 8. Cenas (vistas guardadas)

Cada cena guarda `{nome, câmara (posição, alvo, fov), estilo, opções de arestas, data/hora/local, sombras, noite, camadas visíveis}` em `model.meta.scenes`. Passa pelo JSON, pelo «Guardar» e pelo «Desfazer». A UI é uma fila de miniaturas por baixo do 3D, com «+ Cena», tocar para ir, toque longo para renomear, atualizar ou apagar, e arrastar para reordenar.

A **transição** dura 1,2 s: interpolação da posição e do alvo com *ease-in-out*, e também da hora do sol. Assim, ir da cena «Manhã» para «Fim de tarde» anima a sombra. **Tour**: ▶ percorre todas as cenas com 2 s de pausa em cada uma.

## 9. Modo passeio (primeira pessoa)

- Botão «Passear». Câmara a **1,60 m** (ajustável de 1,0 a 2,0 m), fov 70°.
- **Joystick virtual** à esquerda para andar (1,4 m/s, com aceleração). Arrastar à direita para olhar (*yaw* e *pitch* limitados a ±80°). Toque duplo no chão para saltar até lá com animação.
- **Colisão** 2D com as faces verticais das paredes (raio 0,25 m), deixando passar pelos vãos de portas. Segue a altura do chão por *raycast* para baixo.
- Opcional: giroscópio (`DeviceOrientation`) para olhar.
- A qualidade baixa um nível enquanto se anda e refina quando se para.

## 10. Modo Foto e exportação

O botão 📷 tira uma foto da vista atual:
1. Escolher o tamanho: Ecrã, 2× ou 4K.
2. Render fora do ecrã com a preset Foto e **acumulação progressiva**. São N frames (16 por omissão, até 64) com *jitter* de subpíxel na câmara (`setViewOffset`) e do sol dentro de um disco de ≈1,5°. A média dá antialiasing perfeito e **penumbras suaves e realistas** (`shots/luz-foto.png`).
3. Barra de progresso; pode-se cancelar.
4. Gravar com `toBlob`, o Filesystem do Capacitor e Partilhar.

A implementação do protótipo usa `readPixels` e média em JS, o que é simples e chega. A versão final deve acumular num *render target* float na GPU.

O **traçado de raios** (three-gpu-pathtracer) fica **fora** da v0.4. A v0.0.25 [passou a exigir a three r185 e tornou obsoleto o `WebGLPathTracer`](https://www.github.com/gkjohnson/three-gpu-pathtracer/releases) em favor do WebGPU, e [só aceita `MeshStandard`/`Physical`](https://github.com/gkjohnson/three-gpu-pathtracer). O WebGPU numa WebView Android é incerto e o custo no telemóvel é alto. A reavaliar na v0.6.

**Vídeo do tour**: `canvas.captureStream(30)` com `MediaRecorder` (WebM), a 1080p com a preset Alta. Confirmar o suporte na WebView do S24 antes de prometer. A alternativa é gerar frames e fazer o *encode* com `WebCodecs`.

## 11. Organização do código

Novo `src/render/` (*scripts* simples, `window.Render`):
- `render.js`: presets, *governor*, refinamento;
- `sun.js`;
- `materials.js`;
- `styles.js`;
- `lights.js`;
- `scenes.js`;
- `walk.js`;
- `photo.js`.

O `app.js` passa a chamar `Render.*`. A biblioteca ganha `k` nas faces e `light:{pos,kind}` nos candeeiros.

## 12. Estimativas e riscos

| # | Tarefa | Esforço |
|---|---|---|
| 0 | Contador de FPS de depuração e medição no S24 | S |
| 1 | Atualizar o Three.js e o *bundle* esbuild; capturas antes e depois | M |
| 2 | Tipos de material, PBR e texturas sRGB | M |
| 3 | Sol (NOAA), sombras e painel «Sol e luz» com cidades | M |
| 4 | Céu, IBL exterior e interior, ACES | S |
| 5 | Estilos de render e opções de arestas (sem perfis) | M |
| 6 | Perfis por Sobel e nevoeiro | M |
| 7 | AO (N8AO ou GTAO) e refinamento progressivo | M |
| 8 | Noite: luzes dos candeeiros, emissivos e *bloom* | S/M |
| 9 | Presets e descida automática | S |
| 10 | Cenas, transições e tour | M |
| 11 | Modo passeio com colisões | L |
| 12 | Modo Foto e partilha | M |
| 13 | Vídeo do tour | M (com risco) |

Total ≈ 5–7 semanas para uma pessoa. O MVP v0.4 é composto pelas tarefas 0–5, 8, 9, 10 e 12.

**Riscos:**
1. Desempenho real e aquecimento no telemóvel, ainda por medir. A mitigação é o *governor*, o render a pedido e o AO só com a câmara parada.
2. A atualização do Three.js muda as cores do modo de trabalho. Mitigação: ×π nas luzes e testes de captura.
3. *Light leaks* e *acne* nas sombras com paredes finas. Vi pequenos riscos no estudo solar. Mitigação: `normalBias`, uma espessura mínima de laje e uma caixa de sombra justa.
4. A deteção do material pela cor falha nas cores do utilizador. Por isso o `k` explícito.
5. MediaRecorder e WebCodecs na WebView.
6. O tamanho do APK sobe +100–300 KB com os *addons*.
7. Com muitos candeeiros, o *shader* das luzes recompila. Mitigação: um número fixo de luzes ativas (as N mais perto da câmara) e intensidade 0 nas outras.

Boas práticas no telemóvel: [limitar o pixel ratio a 2 e evitar pós-processamento](https://discourse.threejs.org/t/what-are-your-best-practices-for-keeping-three-js-scenes-performant-on-mobile-devices/95775). O N8AO recomenda [«Low/Medium» em telemóveis topo de gama, e `halfRes` dá 2–4× de ganho](https://github.com/N8python/n8ao).

## Capturas (`/home/claude/plan-v04/shots/`)

- `luz-realista.png`
- `luz-sombreado.png`
- `luz-mono.png`
- `luz-raiox.png`
- `luz-linhas.png`
- `luz-esboco.png`
- `luz-barro.png`
- `luz-noite.png`
- `luz-noite-interior.png`
- `luz-interior-dia.png`
- `luz-estudo-solar.png` (e `luz-sol-*.png`)
- `luz-foto.png`
- `luz-bench-{baixa,media,alta}.png`

O protótipo aceita parâmetros no URL: `render-proto.html?style=noite&view=interior&date=2026-12-21&time=14&q=alta&auto=1`. Exige servir `/home/claude` por HTTP, por exemplo com `python3 -m http.server`.
