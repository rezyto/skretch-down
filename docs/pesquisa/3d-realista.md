# Skretch Down — 3D realista: pesquisa e protótipo

Estado: investigação concluída, com um protótipo que funciona em `/home/claude/research-3d/proto/index.html`. Não mexi em `/home/claude/skretch`.

**Capturas** (`/home/claude/research-3d/shots/`):
- `realista.png`: refinado, 24 frames acumulados.
- `realista-navegar.png`: o frame que se vê enquanto o dedo mexe.
- `esboco.png`
- `noite.png`
- `realista-maqueta.png`
- `atual.png` e `atual-iso.png`: a app de hoje, com a mesma sala.
- `comparacao.png`: lado a lado.
- `estilos.png`
- `tonemapping.png`

**Como abrir o protótipo.** Servir a pasta `proto/` por HTTP, por exemplo `python3 -m http.server 8931`, e abrir `index.html`. Parâmetros:
- `?style=esboco|realista|noite`
- `view=interior|aereo`
- `acc=24`: número de frames de refinamento.
- `tm=aces|agx|neutral`
- `az`/`elev`: posição do sol.
- `exp`: exposição.

Os botões no topo trocam o estilo e a vista. Arrasta-se para orbitar.

---

## 1. Diagnóstico do 3D atual

O que se vê em `atual.png` e no código (`src/ui/app.js` l. 69–77 e `src/ui/features.js` l. 159–184 e 575):

| Sintoma | Causa no código |
|---|---|
| Tudo «chapado», sem volume | `MeshLambertMaterial` com cor por vértice, 1 luz hemisférica e 2 direcionais fixas. Não há **sombras** nem **oclusão ambiente**, por isso nada «assenta» no chão. |
| Cores lavadas ou estranhas (parede cinzenta, soalho amarelo-torrado) | Three r128 sem *tone mapping* e com gestão de cor antiga. As texturas são riscas desenhadas em canvas e não materiais. |
| A janela é um painel cinzento opaco | Não há céu, ambiente nem exterior. O vidro não reflete nada. |
| A mobília parece «de caixas» | 61 peças feitas só com caixas e cilindros de arestas vivas. Não há boleados, tecido nem veio. |
| A luz não depende do sítio nem da hora | Não há sol, orientação, noite nem candeeiros que iluminem. |
| Por dentro da sala é difícil ver | A câmara orbital não tem modo de passeio. Não há teto, corte nem cenas guardadas. |

O motor (B-rep com faces planas) e a biblioteca paramétrica estão bem e **não precisam de mudar**. O que falta é a camada de render. Os dois blocos que mais pesam são, por esta ordem:
1. Luz com sombras e AO, mais *tone mapping*.
2. Materiais PBR com texturas em escala real.

## 2. Como fazem os outros

- **SketchUp** separa o *estilo* (arestas, faces, fundo e marca-d'água) do *render*. Os estilos de esboço com «extensões» e «perfis» são o que lhe dá identidade. O realismo vem de fora (V-Ray, Enscape). No telemóvel, o SketchUp e o Shapr3D fazem **refinamento progressivo**: navegam em baixa qualidade e afinam quando o dedo para.
- **Visualizadores web de arquitetura** (Planner 5D, Floorplanner, configuradores em Three.js) usam todos o mesmo pipeline:
  - PBR (`MeshStandardMaterial`);
  - HDRI pré-filtrado (PMREM) para a luz ambiente e os reflexos;
  - um sol direcional com o mapa de sombras justo à casa;
  - SSAO/GTAO, ACES e MSAA;
  - para o modo «foto», acumulação de amostras ou *path tracing*.
- O **truque de archviz** que mais rende num interior em *raster* é o **«portal» de luz na janela**: uma `RectAreaLight` do tamanho do vão, virada para dentro, que imita a luz do céu. Junta-se uma luz hemisférica fraca e quente que imita o ressalto do soalho, e um IBL **neutro** de interior (`RoomEnvironment`) em vez do HDRI exterior. Usado como IBL, o HDRI exterior deu um tom roxo/azulado às paredes (testado, ver §7).

## 3. Recomendação técnica (resumo)

1. **Two-tier render**, como no plano v0.4: o modo **Trabalho** é o de hoje (Lambert, arestas e rápido); a **Apresentação** tem os estilos «Esboço», «Realista», «Noite», «Raio-X» e «Planta».
2. **Three.js r182 (WebGLRenderer, WebGL 2)**, num *bundle* IIFE gerado por esbuild que expõe `window.THREE`. Detalhes em §4.
3. **Realista:**
   - `MeshStandardMaterial` com albedo, normal e rugosidade, e UV em metros por face (§5);
   - `scene.environment` = `RoomEnvironment` (PMREM, 0,22) e `scene.background` = HDRI de 512 px, que se vê pela janela;
   - sol `DirectionalLight` com sombra de 2048 px e caixa justa à casa;
   - portal `RectAreaLight` em cada janela (máx. 4) e hemisférica quente a 0,25;
   - GTAO (ou N8AO);
   - ACES com exposição 1,1;
   - MSAA 4× no *render target* HalfFloat;
   - *bloom* subtil.
4. **Refinamento progressivo** (já no protótipo):
   - durante o gesto: `pixelRatio × 0,6`, sem AO;
   - parado: qualidade total;
   - depois: 16–24 frames acumulados com *jitter* de subpíxel e do sol (0,7°), o que dá penumbras suaves e antialiasing perfeito.
5. **Noite:**
   - `PointLight` em cada candeeiro, em candelas, com 2 sombras de 512 px no máximo;
   - abajures emissivos e *bloom*;
   - HDRI noturno a 0,25.
6. **Esboço**:
   - faces Lambert planas e linhas de 1,4 px com `LineSegments2`;
   - «extensões» nas pontas de 3,5 cm ou 5 % do comprimento;
   - as arestas das caixas boleadas saem de uma caixa reduzida em 0,29·r, para a linha assentar no boleado.

## 4. Versão do Three.js e migração

**Escolha: r182**, que é a versão que usei no protótipo.
- A última é a r188 (`npm view three version`). Mas o `postprocessing` 6.39 aceita `three < 0.188`, e a r182 já tem tudo o que é preciso:
  - AgX e Neutral;
  - PCF suave;
  - `scene.environmentIntensity`;
  - GTAO, `RoomEnvironment` e `Sky`.
- Subir mais tarde, de 10 em 10 releases, como o guia aconselha.

**O que parte entre a r128 e a r182** ([Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)):

| Release | Mudança | Impacto no Skretch |
|---|---|---|
| r148 | `examples/js` removido; *addons* só em ES modules | Os *addons* passam a entrar pelo *bundle* |
| r150 / **r161** | `build/three.min.js` obsoleto e depois **removido** | Já não se pode usar `<script src="three.min.js">` |
| r152 | `outputEncoding`→`outputColorSpace`, `texture.encoding`→`colorSpace`, `ColorManagement` ligado ([anúncio](https://discourse.threejs.org/t/updates-to-color-management-in-three-js-r152/50791)) | `new THREE.Color(hex)` passa a converter para linear (as cores por vértice de `rgbOf()` ficam certas). Falta `t.colorSpace = SRGBColorSpace` no `CanvasTexture` de `features.js:715` |
| r155 | Luzes físicas por omissão (`useLegacyLights=false`, [anúncio](https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733)) | Para o modo Trabalho ficar igual, multiplicar por π: hemi 0,72→2,26, sol 0,55→1,73, sol2 0,18→0,57 (valores validados no protótipo da v0.4) |
| r155 | *Tone mapping* inline só no ecrã; com *composer* usa-se `OutputPass` | Novo código de pós |
| r163 | Acaba o WebGL 1 | Sem impacto: a WebView do S24 tem WebGL 2 |
| r182 | `PCFSoftShadowMap` obsoleto; `PCFShadowMap` passa a ser suave | Usar `PCFShadowMap` + `shadow.radius` |

A superfície de API usada hoje é pequena: Lambert, LineBasic e LineDashed, Hemisphere e Directional, `EdgesGeometry` e `CanvasTexture`, sem `Geometry` nem `Face3`. **A migração é de esforço M e risco baixo.**

**Como entrar sem *bundler* no código da app.** Recomendo um *bundle* IIFE do Three gerado uma vez:

```js
// scripts/three-entry.mjs  →  npx esbuild scripts/three-entry.mjs --bundle --minify --format=iife --outfile=src/vendor/three.bundle.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { Sky } from 'three/addons/objects/Sky.js';
window.THREE = Object.assign({}, THREE, { RoundedBoxGeometry, EffectComposer, RenderPass, GTAOPass, UnrealBloomPass,
  OutputPass, RoomEnvironment, EXRLoader, KTX2Loader, RectAreaLightUniformsLib, LineSegments2, LineSegmentsGeometry, LineMaterial, Sky });
```

- O `index.html` só troca `vendor/three.min.js` por `vendor/three.bundle.js`. O resto dos *scripts* continua igual e sem passo de *build*.
- O esbuild entra como `devDependency` e corre só quando se atualiza o Three. O ficheiro gerado vai para o git.
- A alternativa sem ferramenta, com *import map* e um `boot.mjs` que faz `window.THREE=…` e depois injeta os *scripts* clássicos por ordem, também funciona na WebView (Chrome ≥ 89). Mas cria uma corrida no arranque e piora o *cache* do *service worker*. Prefiro o IIFE.

**Tamanhos:**

| Ficheiro | Mínimo | gzip | Notas |
|---|---|---|---|
| `three.min.js` r128 (hoje) | 603 KB | — | |
| r182 (`three.module.min.js` + `three.core.min.js`) | 736 KB | 185 KB | |
| *Addons* acima | ≈150 KB | ≈45 KB | Valor estimado; o código-fonte tem 357 KB |

O web.zip passa de ~270 KB para ~330 KB.

**WebGPU: ainda não.**
- O Chrome para Android tem WebGPU desde a [versão 121 (Android 12+, Qualcomm/ARM)](https://developer.chrome.com/blog/new-in-webgpu-121?hl=en). Mas [nem esse anúncio nem o resumo de novembro de 2025](https://web.dev/blog/webgpu-supported-major-browsers) falam da **Android System WebView**, onde a app corre.
- O `WebGPURenderer` obriga a reescrever o pós-processamento em TSL/nós. O `EffectComposer`, o `onBeforeCompile` e o N8AO não servem.
- A única razão forte para o WebGPU seria o *path tracer*: a versão atual do three-gpu-pathtracer [exige WebGPU](https://github.com/gkjohnson/three-gpu-pathtracer) e a v0.0.31 pede `three >= 0.187`. A última versão em WebGL, a v0.0.23, pede `three >= 0.151` e funciona com a r182.
- Plano: manter WebGL 2 e pôr no menu de depuração um detetor `navigator.gpu?.requestAdapter()`, para medir no S24. Reavaliar na v0.6.

## 5. Materiais e texturas

**Fontes CC0** (podem ir dentro da app, sem atribuição obrigatória):
- [ambientCG](https://docs.ambientcg.com/license): CC0 1.0. Permite incluir os ficheiros num projeto e redistribuí-los.
- [Poly Haven](https://polyhaven.com/license): HDRIs, texturas e modelos em CC0. Os ToS pedem que se use a API ou os *downloads* e não *scraping*.
- HDRIs prontos e pequenos: [`@pmndrs/assets`](https://www.npmjs.com/package/@pmndrs/assets) (CC0) traz 18 HDRIs do Poly Haven reduzidos a 512 px em EXR DWAB, com 100–160 KB cada. Usei o `park` e o `night` no protótipo, extraídos do npm.

**Lista proposta** (1K, tile em metros reais, com o ID ambientCG como ponto de partida, a confirmar na escolha final):

| Material | Tile real | Ex. ambientCG / Poly Haven |
|---|---|---|
| Soalho carvalho, nogueira, espinha | 1,2 m | WoodFloor041/051/064, `wood_floor_deck` |
| Mosaico/azulejo 60×60, 30×60, metro | 0,6–1,2 m | Tiles074/101/108 |
| Mosaico hidráulico | 0,4 m | Tiles (padrões) |
| Betão, microcimento | 2 m | Concrete034, `concrete_floor_02` |
| Estuque/tinta | 2 m (só normal + rugosidade) | Plaster001/007 |
| Mármore | 1,2 m | Marble006/012 |
| Tecido linho, bouclé, veludo | 0,15 m | Fabric026/045/062 |
| Tapete de lã | 0,5 m | Carpet012 |
| Relva, calçada, gravilha | 1–2 m | Grass004, PavingStones092, Gravel022 |
| Tijolo à vista | 1,2 m | Bricks075 |

**Neste ambiente** não houve acesso de rede ao ambientCG nem ao Poly Haven (bloqueio do *proxy*; só o npm estava aberto). Por isso o protótipo usa texturas PBR **procedimentais** geradas por `/home/claude/research-3d/tools/gentex.py`: ruído periódico por FFT, tileável, com albedo, rugosidade e normal. São elas:
- soalho de carvalho em réguas de 15 cm;
- nogueira, linho, lã, estuque e betão.

Chegam para provar o pipeline. Na app final devem ser trocadas pelas do ambientCG, a correr o *script* numa máquina com rede.

**Formato e memória** ([Don McCurdy, 2024](https://www.donmccurdy.com/2024/02/11/web-texture-formats/)):
- O WebP/JPEG é pequeno para descarregar, mas na GPU ocupa o tamanho total. Uma textura 1024² com *mipmaps* ≈ 5,6 MB, e 3 mapas × 15 materiais ≈ 250 MB. É demasiado.
- O **KTX2/Basis** fica comprimido na GPU (4–8× menos memória). Usar ETC1S nas cores e UASTC nas normais e na rugosidade, com `KTX2Loader` (o transcodificador WASM tem ~500 KB e vai no pacote de texturas, não no OTA).
- Fallback: WebP 1K carregado só para os materiais **em uso** na cena.
- Medido aqui: as 14 texturas do protótipo dão 1,4 MB em JPEG, 813 KB em WebP q80 e 637 KB em WebP a 512 px.

**UVs das faces do B-rep: projeção planar por face, em metros.**
- A face já é plana e tem normal. Escolhe-se o eixo dominante da normal e projeta-se nas outras duas coordenadas, dividindo pelo tamanho do tile do material.
- Opcionalmente usa-se uma base própria por face: a direção da aresta mais comprida dá o eixo *u*, e o soalho segue a parede principal.
- É a função `worldUV()` do protótipo, com 20 linhas.
- Para os objetos da biblioteca, a mesma função corre na geometria local da peça. Assim, ao redimensionar um sofá, o tecido **não estica** (o UV é em metros).

**Editor de material** (no inspector):
- material base (miniatura);
- **cor/tingimento** (`color` multiplica o albedo);
- escala do tile (cm), rotação (0/45/90° e livre) e deslocamento, para alinhar as juntas;
- rugosidade de −/+ («mate ↔ brilhante»);
- relevo (`normalScale`);
- por defeito, vem um conjunto de valores por tipo (`k`), como no documento `luz-3d.md` §3.

**Valores que ficaram bem no protótipo:**
- `normalScale`: soalho 0,35, estuque 0,22, tecido 0,35.
- Soalho com `color 0xf0e8e0`, para tirar saturação ao albedo.
- Tecidos com o tile a 14 cm (com 1 m de tile pareciam toalha turca).

## 6. Mobília

Há três caminhos, que se podem combinar:

1. **Paramétrica melhorada (recomendado como base):**
   - manter os construtores da `library.js`, mas com `RoundedBoxGeometry` (boleado de 1–8 cm) nas almofadas, braços e tampos;
   - material por peça (tecido, nogueira, metal preto, latão, cerâmica);
   - almofadas soltas ligeiramente rodadas.
   O sofá, o cadeirão, a mesa e os candeeiros do protótipo são isto mesmo: ~150 linhas no total. Não exigem ficheiros nem licenças, **continuam paramétricos** e pesam zero KB. A diferença para hoje vê-se em `comparacao.png`.
2. **Modelos glTF CC0 para objetos «orgânicos»** (plantas, candeeiros de design, loiça, objetos decorativos):
   - O [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) é CC0 com 140 peças, mas de estilo *low-poly cartoon*. Fica bem só no «Esboço».
   - Os [modelos do Poly Haven](https://polyhaven.com/license) (CC0) são fotorrealistas: plantas em vaso, cadeiras, candeeiros.
   - Também há Quaternius (CC0) e KayKit (CC0).
   - Sketchfab: só os que têm CC0 ou CC-BY explícito. CC-BY obriga a um ecrã de créditos.
   - **Orçamento:** ≤ 20 mil triângulos por peça decorativa e ≤ 5 mil nas peças repetidas. Usar meshopt (`EXT_meshopt_compression`, descodificador de ~20 KB), que é mais leve do que o Draco (~300 KB de WASM), e texturas KTX2 de 512 px.
   - Escalar só **uniformemente**, ou ter variantes de tamanho (S/M/L).
3. **Híbrido para mobília «de medida»** (roupeiros, cozinhas, estantes): continua paramétrica. Os puxadores, torneiras e outros pormenores vêm de glTF pequenos colocados por âncoras.

**Licenças.** Manter `assets/LICENSES.json` com fonte, autor, licença e URL por ficheiro. Com CC0 não há obrigação, mas é boa prática e facilita a auditoria.

## 7. Luz e cenas

**Medido e afinado no protótipo** (interior de 5,0 × 4,2 × 2,7 m, janela de 2,2 × 1,8 m):

| Luz | Valor | Porquê |
|---|---|---|
| Sol `DirectionalLight` | 7,0, `0xfff0d8`, elev 33°, az 140°, sombra 2048, `bias -0.0003`, `normalBias 0.02`, `radius 3`, caixa ±6 m | Dá uma mancha de sol nítida no tapete e no sofá |
| Portal `RectAreaLight` no vão | 5, `0xfff6ea`, tamanho do vão | Luz suave do céu a entrar. [Sem sombras e só para materiais PBR](https://threejs.org/docs/pages/RectAreaLight.html); exige `RectAreaLightUniformsLib.init()` |
| `HemisphereLight` | 0,25, céu `0xfffaf2` e chão `0xc9a982` | Imita o ressalto quente do soalho (falso GI) |
| IBL | `RoomEnvironment` com PMREM a 0,22 | Neutro. Com o HDRI `park` como IBL, as paredes ficavam roxas |
| Fundo | HDRI `park` de 512 px, `backgroundIntensity 1.2` | Vê-se pela janela, desfocado como numa foto. Em 2K ficava mais nítido, mas com 1,5–6 MB |
| Noite | 3 `PointLight` de `0xffc080`, com 2,6, 3,2 e 1,0 cd; 2 com sombra de 512 px; abajur emissivo 0,3; lâmpada 4; *bloom* 0,3 com limiar 1,0; HDRI `night` a 0,25; hemi 0,08 | Ambiente acolhedor (`noite.png`). Os primeiros valores (9–12 cd) queimavam a imagem |

**Duas armadilhas encontradas e resolvidas:**
1. **Fuga de luz na junta parede/teto:** apareceu um risco brilhante no canto. Por omissão a sombra é desenhada com as faces de trás, e a face de baixo da laje fica a 1 cm do ponto, dentro do *bias*. A solução é `material.shadowSide = THREE.FrontSide` nas paredes e lajes grossas, e as paredes subirem pela laje. Ficou validado: com o sol desligado o risco desaparece, e com o `shadowSide` também.
2. **Penumbra demasiado larga na acumulação:** com um disco de 2,5° as sombras das pernas da mesa desapareciam. Com 0,7° fica realista; o sol real tem 0,53°.

**Tone mapping** (`tonemapping.png`):
- O **ACES** dá o ar mais «fotográfico» e com contraste. É o padrão do «Realista».
- O **Neutral** (Khronos PBR Neutral, [PR #27413](https://github.com/mrdoob/three.js/pull/27413)) mantém as cores dos materiais fiéis. Fica como opção «Cores fiéis», útil para escolher tintas.
- O **AgX** lavou a imagem com estas cores claras (como já se tinha visto na v0.4).

**Limites no telemóvel:**
- Cada luz soma custo a **todos** os píxeis, e mudar o número de luzes recompila os *shaders*.
- Regra: no máximo **8 luzes ativas** (as mais próximas da câmara; as outras ficam a 0 mas existem, para não recompilar).
- No máximo **2 sombras de PointLight** (cada uma tem 6 faces de cubo) e **4 portais** `RectAreaLight`.
- O sol é sempre a única sombra direcional.

**Painel «Cena»** (*bottom sheet* que se abre com ☀ na barra do 3D):
- **Estilo** (chips com miniatura): Trabalho · Esboço · Realista · Noite · Raio-X · Planta.
- **Hora** 05:00–22:00, **data** (mês e dia, com atalhos de solstício e equinócio), **local** (lista offline de cidades PT/BR/PALOP, ou lat/lon) e **Norte** (rosa-dos-ventos rodável). O sol vem das equações da NOAA, já escritas no protótipo da v0.4.
- **Céu**: HDRI (Dia limpo, Nublado, Pôr do sol, Noite) ou céu físico `Sky` (Preetham), com o sol sincronizado.
- **Luzes interiores**: todas ligadas ou desligadas, mais intensidade e temperatura por candeeiro (2700/3000/4000 K).
- **Exposição** (−2…+2 EV) e **Sombras** (on/off).
- **Qualidade**: Automática / Bateria / Alta.

## 8. Câmara e passeio

- **Modo passeio:**
  - olhos a 1,60 m (ajustável), fov 65–70°;
  - joystick à esquerda (1,4 m/s) e olhar arrastando à direita;
  - toque duplo no chão para «saltar» até lá;
  - colisão 2D com as faces verticais das paredes (raio 0,25 m), deixando passar pelos vãos de porta;
  - o teto ativa-se automaticamente.
  No protótipo, a vista «Interior» está a 1,45 m com fov 62°, o enquadramento de uma foto de imobiliário.
- **Corte e planta:**
  - plano de corte horizontal a 1,20 m, com `renderer.clippingPlanes` mais uma tampa a cinzento escuro desenhada com o *stencil*;
  - vista de cima ortográfica, que dá a «Planta» em estilo técnico;
  - modo «Maqueta»: esconde as paredes viradas para a câmara (normal·vista > 0) e o teto. Ver `realista-maqueta.png`, que esconde a parede da frente, a da direita e o teto.
- **Cenas guardadas** em `model.meta.scenes`, com câmara, estilo, hora e camadas. A transição dura 1,2 s com *ease-in-out*, e interpola também a hora do sol.
- **Foto:**
  - 1×, 2× ou 4K, fora do ecrã;
  - acumulação de 32–64 frames num *render target* float com *jitter* de câmara, do sol e dos candeeiros. É o mesmo algoritmo do protótipo, que hoje faz a média em JS (`readPixels`) e na app deve passar para a GPU;
  - opção futura: *path tracer* (three-gpu-pathtracer v0.0.23, em WebGL) para um «Foto+» com GI real, a correr minutos e não segundos.

## 9. Desempenho e qualidade adaptativa

**Medições no protótipo** (SwiftShader, CPU, 900×600 a dpr 1). São só **custos relativos**: o SwiftShader penaliza muito as sombras e os *render targets* float.

| Configuração | ms/frame | × Esboço |
|---|---|---|
| Esboço (Lambert e linhas grossas) | 39 | 1 |
| Realista sem pós-processamento extra (PBR, *composer* HalfFloat MSAA, portal) | 346 | 8,9 |
| + sombra do sol 2048 | 459 | 11,8 |
| + GTAO | 814 | 20,9 |
| + *bloom* (Realista completo) | 882 | 22,6 |
| **Realista «a navegar»** (0,6× resolução, sem AO) | 271 | 6,9 |
| Noite completa | 981 | 25 |
| Noite a navegar | 317 | 8,1 |

**Leitura:**
- O AO é o efeito mais caro, quase metade do frame.
- Por isso **o AO só existe com a câmara parada**, e a navegação a 0,6× custa ~⅓ do frame completo.
- A cena tem poucos triângulos (~60 mil), por isso o custo é de *fill-rate*. É proporcional aos píxeis.

**Estimativa para o S24 Ultra** (Adreno 750). O ecrã tem 1440×3120, mas a app a dpr 2 desenha ~1,6 MP.
- O modo de trabalho de hoje fica em ~2–3 ms.
- Aplicando os fatores (o SwiftShader exagera as sombras e o AO, por isso é um teto pessimista):
  - Realista a navegar ≈ 6–10 ms → 60 fps;
  - Realista parado com AO ≈ 15–25 ms, mas só se desenha 1 frame e depois acumula;
  - Foto com 32 frames a 4K ≈ 2–5 s.
- Ao fim de alguns minutos, o aquecimento do Snapdragon 8 Gen 3 tira 30–40 % ao desempenho sustentado. Isto **tem de ser medido no aparelho**, com um contador de FPS e de ms de GPU (`EXT_disjoint_timer_query_webgl2`, se existir).

**Política** (já parcialmente no protótipo: `setNav()` e `loop()`):
1. Desenhar só a pedido (como hoje com `req()`). Um ecrã parado tem custo zero.
2. Durante o gesto: `pixelRatio = min(dpr, 2) × 0,6`, sem AO e sem *bloom*, com o mapa de sombras congelado (`shadowMap.autoUpdate=false`, porque o sol não mexe quando só a câmara mexe).
3. 200 ms depois de parar: 1 frame com qualidade total, com AO.
4. Ao fim de 0,5 s parado: acumular 16 frames (sombras suaves e AA) e parar. São ~0,5 s de GPU por cada pausa.
5. *Governor*: se o p90 dos frames de gesto passar de 28 ms, desce a escala para 0,5 e o mapa de sombras para 1024. Sobe no máximo uma vez por sessão.
6. Com bateria < 20 % ou poupança de energia: «Bateria», que é o Realista sem AO, sem *bloom* e sem acumulação.

## 10. Tamanho das atualizações (OTA)

- O web.zip tem hoje ~270 KB.
- O [Capawesome](https://capawesome.io/docs/cloud/live-updates/bundle-size/) não dá um limite numérico. Aconselha a tirar os *source maps* e a pôr os ficheiros pesados numa CDN, porque os *bundles* pequenos «falham menos em redes instáveis».
- **Proposta de orçamento: OTA ≤ 600 KB** (código e UI, Three incluído), ≈ 2–3 s em 3G/4G fraco.

| Pacote | Conteúdo | Tamanho | Entrega |
|---|---|---|---|
| OTA (web.zip) | Código + Three r182 + *addons* + 2 HDRIs de 512 px (dia e noite) + texturas «fallback» procedimentais (geradas em canvas) | ~330 KB + ~280 KB ≈ 0,6 MB | Como hoje |
| Pacote «Materiais base» | 15 materiais 1K em KTX2 (cor ETC1S, normal e rugosidade UASTC+zstd) + transcodificador Basis | ~2,5–4 MB | GitHub Release `assets-v1`, descarregado no 1.º uso do estilo Realista |
| Pacote «Materiais extra» | +30 materiais (azulejo PT, hidráulico, mármores…) | ~6 MB | A pedido, a partir do editor de material |
| Pacote «Mobília HD» | glTF meshopt (plantas, candeeiros, decoração) | ~5–10 MB | A pedido |

**Como fazer:**
1. `assets/manifest.json` no Release, com `{id, ver, sha256, bytes, files[]}`.
2. Descarregar com `Filesystem.downloadFile`, como o `updater.js` já faz para o APK por causa do CORS do github.com.
3. Descompactar para `Directory.Data/assets/<id>/<ver>/`.
4. Servir com `Capacitor.convertFileSrc()`.
5. Validar o sha256.
6. Enquanto o pacote não chega (ou sem rede), usar as texturas procedimentais de canvas e as cores planas.
7. No ecrã «Armazenamento» das Definições: ver o espaço ocupado e apagar.

## 11. Plano por fases

| Fase | Entrega | Esforço |
|---|---|---|
| **A0** | Contador de FPS e ms de GPU, deteção de WebGPU e medição do protótipo no S24 (abrir `proto/` no Chrome do telemóvel) | S |
| **A1** | *Bundle* r182 (esbuild IIFE), luzes ×π, `colorSpace` nas texturas, capturas antes/depois do modo Trabalho | M |
| **A2** | `src/render/`: presets, `setNav`, refinamento progressivo, *composer* (MSAA + GTAO + Output) | M |
| **A3** | Realista: sol, sombra justa à casa, `shadowSide`, portais nas janelas, `RoomEnvironment`, HDRI de fundo, ACES/Neutral | M |
| **A4** | Materiais: tipo `k` por face e por peça, `worldUV` por face, editor de material (cor, escala, rotação, rugosidade), texturas procedimentais de recurso | M |
| **A5** | Pacotes de texturas (manifesto, *download*, cache, KTX2Loader) e escolha das texturas do ambientCG | M |
| **A6** | Mobília boleada (RoundedBox + materiais) nas 61 peças, por ordem de visibilidade: sofás, mesas, camas, candeeiros | L |
| **A7** | Noite: luzes dos candeeiros na biblioteca (`light:{pos,cd}`), emissivos, *bloom*, limite de 8 ativas | S/M |
| **A8** | Painel «Cena» (hora, data, local, Norte, céu, luzes, exposição) e cenas guardadas com transições | M |
| **A9** | Esboço: `LineSegments2`, extensões, perfis por Sobel (silhuetas), estilos Raio-X e Planta | M |
| **A10** | Passeio a 1,6 m com joystick e colisões; corte horizontal; Maqueta | L |
| **A11** | Foto: acumulação na GPU (1×/2×/4K) e partilha | M |
| **A12** | (v0.6) glTF CC0 decorativos e *path tracer* «Foto+» | L |

O MVP «uau» é A1–A4 + A7 + A11 (≈ 3–4 semanas para uma pessoa). Já transforma `atual.png` em `realista.png`.

## 12. Riscos

1. **Desempenho e aquecimento reais por medir.** Os números do SwiftShader são relativos. Mitigação: A0 primeiro; AO só parado; *governor*; preset «Bateria».
2. **Memória de texturas:** os JPEG/WebP ocupam muito na GPU. Mitigação: KTX2, carregar só os materiais em uso, 1K como máximo no telemóvel e `dispose()` ao mudar de estilo.
3. **Luzes e recompilação dos shaders:** mudar o número de luzes causa um engasgo de 100–500 ms. Mitigação: fixar N luzes por estilo e aquecer os *shaders* com `renderer.compileAsync()` ao entrar no estilo.
4. **Fugas de luz e acne das sombras** em paredes finas ou modelos «abertos» do utilizador. Mitigação: `shadowSide=FrontSide`, espessura mínima da laje e `normalBias` adaptado à caixa da casa.
5. **A migração muda as cores do modo Trabalho.** Mitigação: ×π nas luzes e testes de captura antes e depois (o Playwright já existe).
6. **Licenças de modelos e texturas:** usar só CC0, ou CC-BY com créditos, e manter `LICENSES.json`. Os ToS do Poly Haven proíbem *scraping*: descarregar pela API e uma única vez no *script* de *build*.
7. **WebGPU, path tracer e WebView:** suporte incerto na WebView. Ficam fora do MVP, com deteção em tempo de execução.
8. **OTA a crescer:** manter os *assets* pesados fora do web.zip e respeitar o orçamento de 600 KB.

---

### Ficheiros

- `/home/claude/research-3d/proto/index.html`: o protótipo (~529 linhas, *import map*, Three r182 em `proto/vendor/`).
- `/home/claude/research-3d/proto/tex/`: as texturas procedimentais.
- `/home/claude/research-3d/proto/hdri/`: os HDRIs `park`, `night` e outros (CC0 Poly Haven via `@pmndrs/assets`).
- `/home/claude/research-3d/tools/gentex.py`: o gerador de texturas PBR tileáveis.
- `/home/claude/research-3d/tools/shoot.py`: as capturas, com `--no-proxy-server` e a porta 8931. A 8765 está ocupada por outro servidor que serve a app.
- `/home/claude/research-3d/tools/bench.py`: as medições.
- `/home/claude/research-3d/tools/atual.py`: monta a mesma sala na app atual. As paredes vêm de `K.walls` e a mobília é colocada pela UI a partir da vista de cima.
  - Nota: os toques de caneta do *harness* antigo (`t/house.py`) **já não criam paredes** na v0.3.2, e a mobília colocada na vista iso cai em cima ou fora das paredes. Vale a pena o revisor da app confirmar.
