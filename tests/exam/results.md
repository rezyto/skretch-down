# Resultados do exame — Casa 3D

App: `/home/claude/casa3d/index.html`  
Data: 2026-12-26 20:17 · duração 125s · ecrã 412×915 (+390×800 nos testes E1/E2)

## Nota: 27/42 (64%)

| Secção | Passou | Total |
|---|---|---|
| A — Navegação | 4 | 6 |
| B — Precisão | 7 | 11 |
| C — Construir | 3 | 8 |
| D — Robustez | 8 | 9 |
| E — UX telemóvel | 5 | 8 |

NOT-IMPLEMENTED conta como falha.

| ID | Tarefa | Resultado | Motivo / medição |
|---|---|---|---|
| A1 | Rodar a vista com um dedo, suave | **PASS** | 92° em 200 px, passos uniformes (máx 4.6°), sem rolamento |
| A2 | Rodar para cima e para baixo sem virar | **PASS** | sem virar, maior variação por passo 9.2° |
| A3 | Pinça aproxima para onde estão os dedos | **FAIL** | o ponto sob a pinça fugiu 504 px (máx 12) |
| A4 | Arrastar a vista com dois dedos | **PASS** | chão segue os dedos (0.8 px) |
| A5 | Voltar a uma vista boa | **PASS** | modelo enquadrado (76% do ecrã) — 2 toque(s) |
| A6 | O modelo nunca se perde | **FAIL** | modelo visível (tamanho 1.1% do ecrã) depois de 6 pans + 4 pinças; botão de recentrar com 1 toque no ecrã principal: não |
| B1 | Retângulo à mão, ligeiramente torto, sai direito | **PASS** | arestas alinhadas (desvio máx 0.000°), 1.4400×1.7900 m |
| B2 | Retângulo na vista de cima, traço tremido | **PASS** | desvio máx 0.000°, 2.3000×2.5000 m |
| B3 | Escrever medidas exatas `4;3` | **PASS** | face 3.0000×4.0000 m (pedido 4×3) |
| B4 | Vírgula decimal | **PASS** | "4,5;3,25" → 3.2500×4.5000; "2,7" → y 0.0000…2.7000 |
| B5 | Unidades | **PASS** | "450cm;325cm" → 3.2500×4.5000; "270cm" → altura 2.7000; "300mm" no topo → altura 3.0000, 6 faces |
| B6 | Corrigir escrevendo logo a seguir | **PASS** | 1 face(s), 2.0000×5.0000 (pedido 5×2) |
| B7 | Encaixe em vértice (endpoint) | **PASS** | canto mais próximo do vértice a 0.0 mm (pedido exato) — começou a 7 px |
| B8 | Encaixe no ponto médio | **FAIL** | canto mais próximo do ponto médio a 100.0 mm (pedido exato) — começou a 6 px |
| B9 | Encaixe na aresta | **FAIL** | primeiro canto a 60.0 mm da aresta (pedido exato) — começou a 5 px |
| B10 | Linha trava no eixo | **NOT-IMPLEMENTED** | não existe ferramenta Linha (data-tool="line") |
| B11 | Linha com comprimento escrito | **NOT-IMPLEMENTED** | não existe ferramenta Linha (data-tool="line") |
| C1 | Chão 6 × 4 | **PASS** | 1 face(s), 4.0000×6.0000 no chão |
| C2 | Paredes 2,7 m com Push/Pull | **PASS** | y 0.0000…2.7000, 6 faces, sólido fechado: True |
| C3 | Janela 1,2 × 1,1 com peitoril a 0,9 m | **FAIL** | peitoril ficou a 0.954 m (pedido 0,900; não há forma de o pôr exato: sem guias/mover) [toque direto] |
| C4 | Porta 0,9 × 2,1 a tocar no chão | **FAIL** | fundo da porta a 90 mm do chão (sem encaixe na aresta) |
| C5 | Abrir a janela através da espessura da parede | **FAIL** | a janela continua tapada: 2 face(s) no vão (faces [4, 6]) |
| C6 | Esticar o topo de uma parede | **PASS** | altura 2.700→3.0000, faces 11→11 |
| C7 | Paredes com espessura a partir do chão (Offset) | **NOT-IMPLEMENTED** | não existe ferramenta Offset (data-tool="offset"): não há forma de fazer paredes ocas com espessura a partir do chão |
| C8 | Forma fechada com a Linha dá face | **NOT-IMPLEMENTED** | não existe ferramenta Linha (data-tool="line") |
| D1 | Desfazer/refazer exatos | **PASS** | 3× desfazer e 3× refazer repõem o modelo exato |
| D2 | Recarregar mantém o modelo | **PASS** | 7 faces antes, 7 depois de recarregar |
| D3 | Sem erros na consola | **PASS** | sem erros na consola |
| D4 | Sem NaN | **PASS** | 18 modelos verificados |
| D5 | Faces planas | **PASS** | desvio máximo de planaridade 2.86e-08 m |
| D6 | Sem duplicados nem degenerados | **PASS** | sem duplicados/degenerados/não-manifold |
| D7 | Orientação coerente | **PASS** | normais coerentes |
| D8 | Sem faces sobrepostas (z-fighting) | **FAIL** | faces coplanares sobrepostas em C5: faces (4, 6); C6: faces (4, 6) |
| D9 | Texto inválido não estraga nada | **PASS** | texto inválido rejeitado sem mexer no modelo |
| E1 | Alvos de toque ≥ 44 px | **FAIL** | 412px: #vcbIn 96×36, button[Cor #2f3237] 36×36, button[Cor #4f6d7a] 36×36, button[Cor #7a9a5c] 36×36, button[Cor #8a8f96] 36×36, button[Cor #b5653b] 36×36 (+3); 390px: #vcbIn 96×36, button[Cor #2f3237] 36×36, button[Cor #4f6d7a] 36×36, button[Cor #7a9a5c] 36×36, button[Cor #8a8f96] 36×36, button[Cor #b5653b] 36×36 (+3) |
| E2 | Nada sai do ecrã a 390 px | **PASS** | 412px: ok; 390px: ok |
| E3 | Medidas com o teclado aberto sem esconder o desenho | **PASS** | campo visível, 555px de desenho, retângulo 4×3 criado [Chrome Android: só o visual viewport encolhe; o browser desloca até ao campo] |
| E4 | A dica diz o passo seguinte | **PASS** | dicas: "Arrasta ou toca no canto oposto. Ou escreve as medidas, ex. 4;3" → "Feito. Agora usa o Push/Pull para lhe dar altura" |
| E5 | O teclado deixa escrever `;` e unidades | **FAIL** | inputmode="decimal": o teclado numérico do Android não tem ";" nem letras, logo "4;3" e "270cm" não se conseguem escrever no telemóvel, e a app não tem teclas próprias [data-key] |
| E6 | Dedo navega, caneta desenha | **PASS** | dedo: câmara mexeu, 0 faces; caneta: 1 face(s) |
| E7 | Ferramentas essenciais existem | **FAIL** | existem ['select', 'rect', 'push', 'paint', 'erase']; faltam ['line', 'move', 'offset', 'tape'] |
| E8 | A caneta a pairar mostra o que vai acontecer | **PASS** | 67826 píxeis mudaram ao pairar a caneta sobre uma face com Push/Pull |

Nota: foi preciso carregar em "Ver tudo" 2× porque o ponto a tocar estava fora do ecrã (ex.: [ 2.98  0.   -2.05]).

Toques de caneta dirigidos a pontos 3D têm um desvio realista de (1.3, -1.1) px.

Capturas: `shots/`
