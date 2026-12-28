# Gate v0.4.2 — Mobília v2 (integração + revisão)

**Veredito: APROVADO COM RESERVAS**

Revisão de `git diff 0d7ef04..HEAD` (motor F0 + ramos v043-editor, v043-runs, v043-meus juntos e integrados). Só web (OTA para a APK 0.3.0, `minNative` fica 0.3.0); nada nativo. Sem push e sem bump.

## Integração feita
- **Ganchos do editor:** `hooks.split` → folha «Separar em desenho» (os meus móveis) e, depois de separar, a peça escolhida fica selecionada e enquadrada; `hooks.saveMine` → `MyFurniture.save` (com miniatura). `MyFurniture.edit` abre o editor (v2, e v1 com modelo v2 migra); ao concluir atualiza a ficha e oferece «Atualizar na casa» (um passo de Anular). O botão «Guardar como meu móvel» não aparece quando já se edita um dos meus.
- **Corridas:** «Editar módulo ao pormenor» guarda `module.ov` e as ranhuras próprias `p:…`; `runs.js` aplica-as ao módulo certo (m0 → mk). O mapa de peças leva ranhura e veio, e as faces levam material e cor plana: na casa a cozinha é desenhada pelo `furn-matfactory` com materiais por peça (já não em cores planas).
- **Entradas:** um só botão «Editar móvel» (v2; v1 com modelo migra, «Manter como está» abre só Medidas; janelas/portas mantêm «Medidas»); «Editar cozinha/roupeiro/estante» nas corridas; toque duplo abre editor ou construtor; «Cor e acabamento» nas corridas; barra Colocar → «Personalizar». «Guardar nos meus móveis» e «Separar em desenho» no Mais. Ordem dos scripts: motor e modelos → editor → os meus móveis → construtor (sem duplicados).
- **Recuo do OTA:** testado — com a base em v2, a 0.4.1 não abre o IndexedDB e cai no espelho `skretch.model.v3`, que continua a ser escrito (T2 mobilado = 875 KB < limite de 2 MB): mostra o desenho mais recente (25 objetos). Voltar à 0.4.2 abre normalmente.

## Correções do gate
- Bancada com cuba/placa **preta** na casa (normais nulas nos vértices dos furos) — corrigido em `furn-matfactory.js`.
- Analisador de fórmulas: texto sem fim **pendurava a app** (ciclo infinito); agora falha. Bloqueados `__proto__/constructor/prototype` em caminhos, funções só da lista própria (hasOwn), profundidade ≤ 64, fórmula ≤ 4000 car., repetições ≤ 400, listas ≤ 64; `Furn2Catalog.tpl` e `tplOf` só aceitam modelos da app (um `tpl:"__proto__"` de um ficheiro já não passa). `alt` (versões A/B) preservado na importação.
- Cotas do editor sobrepostas em móveis baixos; amostra «mate» → «Lacado»; peças separadas com nomes distintos («Porta 1 · Coluna 3»); parede muito comprida (≥ 4,5 m) já não dá aviso «Faltam 3,55 m», fica nota.

## Números
| Verificação | Resultado |
|---|---|
| `node scripts/run-tests.mjs` | 16/16 ficheiros (runs +2 testes, furn2 +1) |
| UI: touch-nav, gate-state, library, house, furniture-entry, furniture-editor, my-furniture, run-builder | 11, 11, 10, 8, 166, 31, 38, 24 — 0 falhas |
| `npm run test:projects` | 66 + 15, 0 falhas |
| Exame ×2 | 40/42 e 40/42 (só D6/D7) |
| Aceitação | 32 PASS (b9 ajustado: usa o editor novo + «Só este») |
| ui-bench (mediana, ms) 0.4.1 → 0.4.2 | push 0,95→1,00 · face 2,35→2,40 · inst 1,70→1,60 · órbita 0,20→0,30 (média 0,25→0,26) — dentro de 10 % pela média |
| T2 mobilado (cozinha em L + 23 peças) | 28 malhas, 16 k triângulos, 29 materiais, 12 texturas; carregar 118 ms; 2 fotogramas em SwiftShader 132 ms (casa vazia 59 ms — custo é rasterização por software) |
| Memória do editor | 10× abrir/fechar: 9 geometrias / 10 texturas estáveis; miniaturas limitadas a 48 |
| Anular | cozinha, Separar e editor: igual ao byte |
| XSS | nomes `<img onerror>`/`<svg onload>` em os meus móveis: não executam |
| web.zip (simulado) | 886 KB (0.4.1: 718 KB) — dentro de ~900 KB |
| Licenças | sem dependências novas; texturas procedimentais |

## Reservas
1. `furn-matfactory` guarda um material por cor personalizada sem limite (cresce só com cores novas escolhidas pela pessoa).
2. Fotograma no telemóvel real não medido (SwiftShader só dá a proporção); 16 k triângulos é pouco para a GPU do S24.
3. Depois de «Separar» a partir do editor, a vista enquadra as peças de cima; paredes altas podem ainda tapar parte (não há corte de paredes na casa).
4. Peças v1 do catálogo (cadeiras, WC) continuam sem editor de peças (só Medidas).
5. Aceitação b9 alterada (harness externo): passa pelo editor novo.

Capturas: `/home/claude/v043-shots/final/` (01–11 + `vitrine.png`).
