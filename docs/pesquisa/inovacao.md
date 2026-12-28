# Skretch Down — Inovação «nunca visto» (pesquisa + protótipos)

*Dezembro 2026 · S24 Ultra · Capacitor 7 + Three.js r128 · gratuito e offline primeiro*

## 1. Resumo

As apps de casas para telemóvel (magicplan, Planner 5D, Homestyler, RoomSketcher) fazem três coisas: digitalizar divisões com AR ou LiDAR, arrastar móveis de catálogos e gerar imagens com IA na nuvem. Quase todas cobram pelas funções «inteligentes» e precisam de servidor. Nenhuma trata a **caneta** como instrumento de desenho a sério no Android. Nenhuma **conhece as regras portuguesas** (RGEU). Nenhuma **mobila respeitando folgas reais** sem internet.

O espaço livre para o Skretch Down fica no cruzamento de três coisas: **S Pen, regras portuguesas e inteligência local, sem servidor**. Foram feitos **5 protótipos** que funcionam e foram testados no Playwright. Estão em `protos/`:

| # | Protótipo | Resultado do teste |
|---|---|---|
| 01 | Esboço → Divisão (S Pen), com verificador RGEU | Retângulo e forma em L tortos ficam com paredes direitas, cotas a 5 cm e área. O rabisco apaga. Ao tocar numa cota, escreve-se a medida e o verificador assinala quando deixa de cumprir. |
| 02 | Barra de comandos e voz em pt-PT | **27/27 frases** entendidas, incluindo números por extenso («quatro metros e meio», «dois e vinte», «oitenta»). Constrói a planta ao vivo e avisa quando uma porta tem menos de 0,77 m. |
| 03 | Estudo solar real | Nascer e pôr do sol em Lisboa: 06:12/21:05 a 21 de junho e 07:51/17:19 a 21 de dezembro. Altura máxima 74,7° e 27,9°, a ±1 min das tabelas. Sombras, luz que entra pelas janelas e % do chão da sala com sol. |
| 04 | Exportar GLB + AR + visualizador `.html` | GLB passa o **validador oficial Khronos com 0 erros e 0 avisos**. Visualizador num só ficheiro (640 KB) abre offline num telemóvel. Gera o intent do Scene Viewer. |
| 05 | Mobilar com folgas reais | Testa centenas de arranjos e mostra 3 propostas. Verificação independente: **0 violações** em 5 quartos. Quando não cabe, diz porquê, por exemplo «cama 160 não cabe num quarto de 3,00 × 2,90». |

Tiras de imagens: `shots/TIRA-01-esboco.png`, `shots/TIRA-03-sol.png`, `shots/TIRA-05-mobilar.png`. Mais 20 capturas individuais.

**Não é preciso o PC do utilizador.** Tudo foi feito e testado na nuvem.

---

## 2. O que a pesquisa confirmou (factos que mudam o plano)

| Facto | Consequência | Fonte |
|---|---|---|
| ML Kit Digital Ink funciona **totalmente offline**. Reconhece mais de 300 línguas, formas básicas e gestos (círculo, rabisco, risco, acento circunflexo). Os pacotes descarregam-se quando são precisos. | Números escritos à mão e gestos da caneta são possíveis com **plugin nativo** e sem custos. | [developers.google.com/ml-kit/vision/digital-ink-recognition](https://developers.google.com/ml-kit/vision/digital-ink-recognition) |
| Segundo a Samsung, o **botão da S Pen não chega ao JavaScript do browser**. Só o S Pen Remote SDK nativo o apanha. | O botão lateral como modificador obriga a plugin nativo. | [forum.developer.samsung.com/…/7914](https://forum.developer.samsung.com/t/how-to-handle-samsung-s-pen-button-event-in-the-browser-javascript/7914) |
| No S Pen Remote SDK, as Air actions **vêm desligadas** numa app nova. Para virem ligadas, a Samsung tem de dar uma `enable_key`. Só funcionam com a app à frente e gastam bateria. | As Air actions são extra opcional e o utilizador liga-as nas Definições. | [developer.samsung.com/galaxy-spen-remote/faq.html](https://developer.samsung.com/galaxy-spen-remote/faq.html) |
| O **pairar da caneta** chega ao Chrome como `pointermove` com `pointerType:"pen"` e `pressure:0`. Numa WebView de Capacitor **não chega**: há um bug do Chromium ligado ao foco e aos serviços de acessibilidade. | A mira de precisão funciona no Chrome. Na app, um plugin nativo apanha o `onHover` da WebView e envia-o ao JS. | [forum.obsidian.md/t/android-hover-support/112778](https://forum.obsidian.md/t/android-hover-support/112778) · [developer.android.com/…/advanced-stylus](https://developer.android.com/guide/topics/large-screens/advanced-stylus) |
| O Scene Viewer (AR grátis do Google) abre por intent `https://arvr.google.com/scene-viewer/1.0?file=…&mode=ar_preferred`. O ficheiro tem de ser **URL HTTPS**; a documentação não fala em ficheiros locais (`content://`). | Para AR **offline** com o modelo do utilizador é preciso plugin nativo próprio (ARCore + SceneView, Apache-2.0). O Scene Viewer serve como atalho quando o GLB está online. | [developers.google.com/ar/develop/java/scene-viewer](https://developers.google.com/ar/develop/java/scene-viewer) |
| WebXR `immersive-ar` está documentado para o **Chrome**. A WebView do Android não o expõe. | AR dentro da WebView fica fora de questão: vai por nativo. | [developer.android.com/develop/xr/develop-with-webxr](https://developer.android.com/develop/xr/develop-with-webxr) · [forum.babylonjs.com/…/42604](https://forum.babylonjs.com/t/does-babylonnative-to-android-support-webxr-i-use-webview-in-flutter-and-it-does-not-support-webxr/42604) |
| RGEU (resumo): quartos 10,5 / 9 / 6,5 m²; sala 10 m² (T0–T1), 12 m² (T2–T4), 16 m² (T5–T6); cozinha 6 m²; pé-direito 2,40 m (2,20 m em corredores, instalações sanitárias e arrumos); quartos até 9,5 m² com lado mínimo de 2,10 m. | São estas as regras do verificador (com aviso de que «não substitui o projeto de arquiteto»). | [ac-arquitetos.com/…rgeu-e-da-portaria-243-84](https://www.ac-arquitetos.com/post/areas-minimas-dos-fogos-compreender-os-requisitos-do-rgeu-e-da-portaria-243-84) · [RGEU no DRE](https://diariodarepublica.pt/dr/detalhe/decreto-lei/650-1975-310259) |
| O reconhecimento de plantas a partir de imagem continua a ser investigação pesada em 2025–26: MitUNet (segmentação de paredes), Raster2Seq (polígonos) e FloorplanVLM (modelo de visão e linguagem). | «Foto da planta → paredes» com modelo no aparelho é XL e arriscado. Uma versão clássica (linhas retas em plantas limpas) é viável. | [arxiv 2512.02413](https://arxiv.org/html/2512.02413) · [arxiv 2602.09016](https://arxiv.org/html/2602.09016v1) · [arxiv 2602.06507](https://arxiv.org/html/2602.06507) |
| O Planner 5D já faz «planta → 3D» com IA, mas **na nuvem e como serviço pago/B2B**. | Uma versão local e grátis para plantas desenhadas à mão seria diferenciadora, mas fica para fase posterior. | [planner5d.com/ai/floor-plan-to-3d-model](https://planner5d.com/ai/floor-plan-to-3d-model) · [tool.planner5d.com/b2b-floor-plan-recognition](https://tool.planner5d.com/b2b-floor-plan-recognition) |
| A comparação magicplan × RoomSketcher mostra o mercado focado em digitalização e plantas para profissionais, com assinatura. | O nosso caminho é desenhar a própria casa, sem assinatura. | [roomsketcher.com/blog/is-roomsketcher-better-than-magicplan](https://www.roomsketcher.com/blog/is-roomsketcher-better-than-magicplan/) |

Conhecimento técnico que não voltei a verificar nesta sessão (confirmar no aparelho):
- `MediaRecorder` + `canvas.captureStream()` grava WebM em qualquer Chrome; MP4 só nas versões recentes.
- `DeviceOrientationEvent` funciona na WebView.
- O `SpeechRecognizer` do Android reconhece pt-PT offline quando o pacote de voz está instalado.
- A S Pen do S24 Ultra tem Bluetooth (Air actions); a do S25 Ultra deixou de ter.

---

## 3. Todas as ideias avaliadas

Legenda. **Web**: só JS, sai por atualização automática. **Nativo**: precisa de plugin, logo de APK novo. Esforço: S (até 3 dias), M (1–2 semanas), L (3–5 semanas), XL (mais de 6 semanas).

| # | Ideia | Concorrentes têm? | Valor para quem desenha a casa | Viabilidade | Esforço | Riscos |
|---|---|---|---|---|---|---|
| 1 | **Esboço → Divisão** (retângulo ou L à mão vira paredes com cotas) | Não em apps de casas. «Ink to shape» existe em apps de notas (Samsung Notes, OneNote), mas só faz formas, sem cotas nem paredes. | Muito alto: o gesto mais natural é desenhar | **Web** (protótipo 01) | M | Formas curvas e diagonais; afinar limiares em aparelho real |
| 2 | **Rabisco apaga, círculo seleciona** | Raro (apps de notas) | Alto: sem trocar de ferramenta | Web (rabisco feito); ML Kit dá mais 9 gestos | S | Confusão com traço normal; resolve-se com «só caneta» |
| 3 | **Cotas escritas à mão** («3,20» escrito em cima da parede) | Não | Muito alto: dispensa o teclado | **Nativo** (ML Kit Digital Ink, offline) | M | Pacote da língua (~MB) descarregado na 1.ª vez; vírgula decimal |
| 4 | **Mira de precisão ao pairar** com a S Pen | Não no Android | Alto: acaba com o «dedo gordo» | Web no Chrome; na app precisa de **ponte nativa do hover** | S | Bug da WebView; a ponte nativa resolve |
| 5 | **Botão lateral = modificador** (premido: orbitar ou trancar eixo) | Não | Médio-alto | **Nativo** (S Pen Remote SDK) | M | Só Samsung; Air actions desligadas por omissão |
| 6 | **Pressão = espessura / intenção** (traço leve = guia, forte = parede) | Não | Médio | Web (`PointerEvent.pressure`) | S | Precisa de calibração |
| 7 | **Barra de comandos pt-PT** («parede de 4 metros», «porta de 80 aqui») | Não em português. Algumas apps têm chat com IA na nuvem. | Alto: rápido e acessível | **Web** (protótipo 02, 27/27) | S–M | Frases fora do padrão; a sugestão e os «chips» ajudam |
| 8 | **Voz** para a mesma barra | Não | Médio-alto (mãos ocupadas, obra) | Web Speech no Chrome; **nativo** na app (SpeechRecognizer) | S | Ruído; pacote offline pt-PT |
| 9 | **Verificador RGEU ao vivo** (áreas, lado mínimo, pé-direito, porta 0,77, escadas 2e+c) | **Não** (nenhuma app conhece regras portuguesas) | Muito alto: evita erros caros antes do arquiteto | **Web** (nos protótipos 01, 02 e 05) | M | Responsabilidade legal: dizer sempre «indicativo» |
| 10 | **Nomear divisões automaticamente** pela área e forma | Parcial (RoomPlan no iOS) | Médio | Web (protótipo 01) | S | Palpites errados; editável |
| 11 | **Mobilar com folgas reais** (60 cm ao lado da cama, 70 cm à frente do roupeiro, porta livre, janela livre) com 3 propostas | Há «AI decorate» na nuvem (Planner 5D, Homestyler), sem garantia de folgas | Muito alto | **Web** (protótipo 05, 0 violações) | M–L | Explosão combinatória em salas grandes: pesquisa por fases |
| 12 | **Cotas automáticas** e áreas permanentes | Comum | Alto (base) | Web (já no plano v0.4) | S | — |
| 13 | **Estudo solar real** para o local e a data, com % de sol pelas janelas | Raro em telemóvel. SketchUp desktop tem sombras, sem a métrica «sol na sala». | Alto: orientar a casa e escolher onde fica a sala | **Web** (protótipo 03) | S–M | Desempenho das sombras com casa mobilada; mapa 1024 em gama baixa |
| 14 | **Passeio noturno** com luzes reais | Raro | Médio | Web (Three.js) | M | GPU |
| 15 | **Olhar à volta mexendo o telemóvel** (giroscópio) | Raro | Médio-alto (efeito «uau» útil) | Web (`DeviceOrientation`) | S | Deriva e calibração; botão «recentrar» |
| 16 | **VR cardboard** em ecrã dividido | Quase extinto | Baixo-médio | Web (`StereoCamera` do Three) | S | Nicho |
| 17 | **Timelapse da construção** em vídeo | Não | Médio (partilhar nas redes) | Web (repor o histórico + `MediaRecorder`) | M | WebM vs MP4; tempo de codificação |
| 18 | **Antes/depois** com cortina deslizante | Comum em apps de IA | Médio | Web | S | — |
| 19 | **3D interativo num só ficheiro `.html`** que abre offline em qualquer browser | Não (os concorrentes dão links para a nuvem deles) | Alto: mandar ao empreiteiro ou à família pelo WhatsApp | **Web** + Partilhar nativo (já previsto) | S | Tamanho (~0,7 MB + modelo); minificar |
| 20 | **Exportar GLB** (Blender, SketchUp, impressão 3D, AR) | Comum nas pagas | Alto | **Web** (protótipo 04, Khronos 0 erros) | S | Texturas (fase 2) |
| 21 | **Ver no meu espaço, AR 1:1** (móvel ou casa em miniatura) | Sim (IKEA Kreativ, Houzz, magicplan) | Alto | **Nativo** (ARCore + SceneView). O Scene Viewer só serve com URL HTTPS. | L | ARCore em aparelhos sem suporte; tamanho do APK |
| 22 | **Medir parede real com ARCore** (toca canto a canto) | Sim (magicplan e outras) | Médio-alto | Nativo | L | Precisão ±1–3 cm sem LiDAR |
| 23 | **Foto de planta desenhada → paredes** | Planner 5D (nuvem, pago) | Alto | Clássico no aparelho (OpenCV.js: linhas e retas): viável em plantas limpas. ML no aparelho: XL. | L / XL | Plantas sujas; escalas |
| 24 | **Foto de tecido ou azulejo → textura sem costuras** | Raro | Médio-alto (escolher o chão real) | **Web** (recorte + desfasamento + mistura das costuras) | S–M | Iluminação desigual na foto |
| 25 | **Desenhar por cima de uma foto** (perspetiva da sala real) | Não | Médio | Web (câmara + 4 pontos de perspetiva) | M | Calibração da perspetiva |
| 26 | **Dicas térmicas e de energia** (área de vidro por orientação, sombreamento no verão) | Não em apps de consumo | Médio-alto | Web (usa o motor solar do protótipo 03) | M | Não é certificado energético: dizer isso |
| 27 | **Catálogo com medidas reais** de móveis comuns | IKEA Place/Kreativ (só IKEA) | Alto | Web | M | **Legal:** as medidas são factos, mas não usar nomes, imagens nem modelos da IKEA. Usar «Cama 160×200», «Roupeiro 200×60». |
| 28 | **Colaborar sem servidor** (WebRTC com troca do convite por QR) | Não | Baixo-médio | Web, mas troca de SDP manual e NAT difícil sem servidor TURN | L | Fiabilidade fraca: deixar para depois |
| 29 | **DeX**: rato, roda, atalhos (L = linha, R = retângulo, Espaço = orbitar) | SketchUp desktop | Médio | Web | S | — |
| 30 | **Escadas que se calculam sozinhas** (n.º de degraus, espelho, cobertor) | Raro | Alto | Web (no protótipo 02) | S | — |

---

## 4. Top 8 «nunca visto» e como se usam

1. **Esboço → Divisão com S Pen** *(protótipo 01)*
   Com a caneta, o utilizador desenha à mão um quadrado torto. Ao levantar a caneta, o traço «derrete» em paredes direitas de 15 cm, com cotas arredondadas a 5 cm, área e nome provável («Quarto de casal 13,76 m²»). Funciona com formas em L e outros polígonos ortogonais. Um rabisco por cima apaga. Diferença: as apps de notas só endireitam formas; aqui nasce uma divisão com medidas.

2. **Escrever a medida à mão** *(nativo, ML Kit)*
   Escreve-se «3,20» por cima de uma parede e ela passa a ter 3,20 m. A parede seguinte acompanha, como já faz o protótipo ao tocar numa cota. Tudo offline.

3. **Verificador RGEU ao vivo** *(protótipos 01, 02 e 05)*
   Um painel discreto mostra, por divisão, «✓ cumpre» ou «✗ mín. 10,50 m²». Cobre também pé-direito < 2,40 m, porta < 0,77 m e escada fora de 2e+c ≈ 63 cm. No fim aparece o resumo da tipologia (T2 cumpre / não cumpre). Nenhuma app no mercado faz isto para Portugal.

4. **Barra de comandos e voz em português** *(protótipo 02)*
   Por baixo do modelo há uma barra: «parede de quatro metros e meio para sul», «porta de oitenta aqui», «janela 1,20 por 1 na parede 2», «quarto 3 por 4», «pé direito 2,70», «desfazer». Enquanto se escreve, aparecem «chips» com o que foi entendido. O microfone usa a mesma barra. Sem servidor.

5. **Mobilar com folgas reais** *(protótipo 05)*
   No quarto, o utilizador toca em «Mobilar». Surgem 3 propostas em miniatura, com as folgas desenhadas a tracejado verde e a abertura da porta a laranja. Se não couber, a app diz o que falha e sugere a solução: cama 140 ou mais 10 cm de quarto.

6. **Estudo solar com «sol pelas janelas»** *(protótipo 03)*
   Escolhe-se a localidade (ou o GPS) e o dia, e carrega-se no ▶ para ver o sol a percorrer o dia. Sombras reais, mancha de sol dentro de casa e a métrica «27 % do chão da sala com sol às 12:30 de 21 de dezembro». O botão «Rodar casa 15°» mostra logo o efeito da orientação.

7. **Ver no meu espaço (AR 1:1)** *(protótipo 04 + nativo)*
   O botão grande «Ver no meu espaço» abre a câmara e o sofá (ou a casa em maquete) aparece no chão real à escala. Na fase 1 usa-se o exportador GLB já validado com «Abrir com…» (qualquer visualizador AR instalado). Na fase 2 entra o plugin próprio com ARCore e SceneView, totalmente offline.

8. **Partilhar um 3D que abre em qualquer lado** *(protótipo 04)*
   Partilhar → «3D interativo» gera **um só ficheiro `.html`** que se manda pelo WhatsApp ou e-mail. O empreiteiro abre-o no telemóvel, roda e faz zoom. Sem conta, sem nuvem, sem instalar nada. Também exporta `.glb` para Blender, SketchUp ou impressão 3D.

---

## 5. Protótipos: ficheiros e como foram testados

Todos em `/home/claude/research-innov/protos/`, com o estilo «Estirador» (papel #F6F1E7, grafite, acento #C2410C). Os testes estão em `/home/claude/research-innov/tests/` e correm no Playwright com Chrome e SwiftShader, usando eventos de ponteiro sintéticos.

| Ficheiro | Teste | O que se viu |
|---|---|---|
| `01-esboco-para-divisao.html` | `t01.js`: traço à mão com tremor (±8 px), L com 6 lados, mira a pairar, rabisco, tocar na cota e escrever 2,90 | Retângulo 4,30 × 3,20 m, L com 6 paredes e cotas exatas, rabisco remove a L. Cota a 2,90 m passa o quarto para 9,28 m² e o verificador marca «✗ mín. 10,50 m²» a vermelho. `shots/01-*.png`, `TIRA-01-esboco.png` |
| `02-barra-de-comandos.html` | `t02.js`: 27 frases com resultado esperado + sessão de 8 comandos | 27/27. Planta construída só por texto, porta e janela nos sítios certos, aviso de acessibilidade. `shots/02-barra-comandos.png` |
| `03-estudo-solar.html` | `t03.js`: confronto com efemérides de Lisboa + 9 fotogramas (junho e dezembro) | Erro ≤ 1 min no nascer e no pôr do sol. Sombras longas a NO às 08:00 de junho, sol a entrar fundo na sala ao meio-dia de dezembro (27 %), 0 % ao meio-dia de junho (sol alto: o beiral natural funciona). `TIRA-03-sol.png` |
| `04-ar-e-partilha.html` | `t04.js`: exportar GLB → validador Khronos; gerar `.html` autónomo → abrir num telemóvel virtual (412 × 860) | GLB de 35 KB, **0 erros / 0 avisos**. Visualizador abre e roda. `shots/04-*.png`, `protos/out/cadeirao.glb`, `protos/out/cadeirao-3d.html` |
| `05-mobilar-com-folgas.html` | `t05.js`: 5 quartos (2,70–4,50 m), verificação independente de sobreposições e folgas | 0 violações. Quartos pequenos demais dão «não cabe» com explicação. `TIRA-05-mobilar.png` |

Limites honestos dos protótipos:
- O endireitar só trata formas ortogonais. Paredes diagonais e curvas ficam para uma fase seguinte (o traço aberto já encaixa a 15°).
- O AR não foi testado num telemóvel real: aqui só se gera o intent e o GLB.
- O mobilar cobre quartos. Sala, cozinha e casa de banho precisam de regras próprias (bancada com 120 cm à frente, 70 cm à frente da sanita…).
- A voz não foi testada: não há microfone na nuvem.

---

## 6. O que precisa de APK novo

| Plugin nativo | Para quê | Base gratuita |
|---|---|---|
| **Ponte de caneta** (hover + botão lateral + borracha via `MotionEvent`) | Mira ao pairar e botão lateral como modificador, sem depender do bug da WebView | API Android `onHover`/`onGenericMotionEvent` na WebView, enviado ao JS. Opcional: S Pen Remote SDK para Air actions. |
| **Tinta digital** | Números à mão e 9 gestos | ML Kit Digital Ink (offline, sem custo) |
| **Voz** | Barra de comandos falada | `SpeechRecognizer` do Android (plugin comunitário do Capacitor ou próprio) |
| **AR** | Ver no meu espaço; mais tarde, medir paredes | ARCore + SceneView (Apache-2.0). O Scene Viewer fica como alternativa quando há URL HTTPS. |
| **Partilhar / guardar ficheiros** | `.html`, `.glb`, vídeo | Já previsto na v0.4 (Share + Filesystem do Capacitor) |

Tudo o resto chega pela **atualização automática**, sem APK: endireitar, verificador, comandos escritos, mobilar, sol, giroscópio, timelapse, GLB, `.html`, texturas a partir de fotos e DeX.

---

## 7. Plano por fases

| Fase | Versão | Conteúdo | Tipo |
|---|---|---|---|
| A | v0.4.x (logo a seguir à v0.4.0) | Barra de comandos escrita (02) · Estudo solar (03) · Exportar GLB e 3D `.html` (04) · Escadas calculadas | Web, atualização automática |
| B | v0.5.0 | Esboço → Divisão (01) integrado no motor de paredes real · Verificador RGEU completo (tipologias T0–T5, pé-direito, portas, escadas) · Nome automático das divisões | Web |
| C | v0.5.x | Mobilar com folgas (05) para quarto, sala, cozinha e casa de banho · Olhar à volta com giroscópio · Timelapse · Antes/depois | Web |
| D | **v0.6.0 (APK novo)** | Ponte de caneta (mira + botão lateral) · ML Kit (medidas à mão + gestos) · Voz · Definição «Air actions» | Nativo |
| E | v0.7.0 (APK novo) | AR «Ver no meu espaço» com ARCore + SceneView · Medir parede · Textura a partir de foto | Nativo + Web |
| F | futuro | Foto de planta → paredes (primeiro clássico, depois ML) · Dicas térmicas · Colaboração | Investigação |

Ordem recomendada: **A → B primeiro**. Tudo é web, mostra-se logo ao utilizador e é aí que está o maior efeito «nunca visto»: caneta que vira paredes e regras portuguesas. O APK novo (D) junta todos os plugins de uma vez, para só se instalar uma vez.
