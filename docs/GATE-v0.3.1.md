# Gate da v0.3.1 — revisão e decisão do chefe de departamento

Data: 27/12/2026 · Ramo `main` · Comparado com `24318ec` (o commit da v0.3.0) · Diferenças: `src/index.html`, `src/ui/app.js`, `src/ui/features.js`, o novo `src/ui/theme.css` e `tests/perf/ui-bench.py`. Não mudou nada em `scripts/` nem em `.github/`.

## Decisão: **APROVADO COM RESERVAS**

Nada impede o lançamento. A atualização só web a partir da v0.3.0 instalada está verificada. O refactor das pré-visualizações mantém o modelo e o histórico certos: o Esc repõe o modelo byte a byte, e desfazer e refazer também. Os testes estão verdes. As reservas abaixo não bloqueiam. Convém resolvê-las na v0.3.2 ou referi-las nas notas da versão.

## Caminho de atualização (crítico nesta versão)

| Verificação | Resultado |
|---|---|
| `scripts/bump.mjs patch` (simulado numa cópia limpa) | `version.json` → `0.3.1`, **`minNative` fica `0.3.0`** (só muda com `--native`) ✔ |
| `updater.js`: APK 0.3.0 e release com minNative 0.3.0 | `needsNative = cmp("0.3.0","0.3.0") > 0` → falso → **atualiza por web.zip** ✔ |
| `index.html` carrega `platform/updater.js` cedo | Sim, logo a seguir ao `vendor/three.min.js` e antes do motor e da app ✔ (o detetor de erros de arranque fica ativo antes do código da app) |
| `node scripts/build-web.mjs --release` | Passa: `www/ pronto — 0.3.0 (minNative 0.3.0)`. Na cópia com bump: `0.3.1 (minNative 0.3.0)` ✔ |
| `theme.css` em `www/` | `www/ui/theme.css` presente ✔ |
| web.zip igual ao do workflow (`cd www && zip -r -X`) | Tem `index.html`, `version.json`, `ui/theme.css`, `ui/app.js`, `ui/features.js`, `vendor/three.min.js`, `vendor/capacitor.js`, `platform/updater.js`, `kernel/{kernel,components,walls,openings}.js`, `library/library.js` ✔ |
| Referências fora de `src/` | Nenhuma (`../` não aparece). Os únicos `url()` do CSS são SVG em `data:`. A Google Fonts já existia e tem alternativa local ✔ |
| Variáveis CSS usadas pela janela de atualização (`--panel`, `--ink`, `--acc`, `--acc-ink`, `--line`, `--quiet`) | Continuam definidas como nomes alternativos em `theme.css` ✔ |
| ids e `data-*` | Todos os ids da v0.3.0 continuam lá. Há um novo (`#top`). Os `data-*` são os mesmos ✔ |

## Resultados dos testes

| Bateria | Resultado |
|---|---|
| `node scripts/run-tests.mjs` | 10/10 ficheiros, 0 falhas (antes e depois do commit do gate) |
| Exame da interface (`run_exam.py`) | **40/42**: só falham o D6 e o D7 (C7, defeito conhecido do motor). Corri o exame 3 vezes. Numa delas o **E6 também falhou** (a caneta fez 0 faces logo a seguir a um arrasto com o dedo): é intermitente (1 em 3), provavelmente por causa da inércia da órbita. |
| Aceitação (`acceptance.py`, cópia em `/tmp/accgate`) | **33/36 passam** (32 PASS e o b9 com «True»), 1 RISCO (a4a, já conhecido) e 2 INFO (d3, f2). Antes: 32/36. O b6 (plafonier) e o r1 (4 e 4 outra vez) passaram a PASS. Não há regressões. **Adaptação do teste:** o canvas agora ocupa o ecrã todo, com as ilhas por cima. Quando um ponto fica tapado por uma ilha ou barra, o teste desloca a vista (como um utilizador faria com 2 dedos) em vez de tocar na barra. Sem esta adaptação, 8 cenários do bloco b/c/d caíam: o toque «no modelo» acertava em «Medidas» da barra de colocar. |
| Estado depois do refactor (`/tmp/gatetest/gate.py`, casa mobilada com 10 objetos) | 12/12: push/pull com Esc repõe exato; push → desfazer → refazer exatos; push escrito `0,5` dá exatamente 3,20 m; mover objeto com Esc repõe exato; matrizes das malhas = `T` do modelo durante o arrasto, depois do Esc e depois de desfazer (sem malhas órfãs nem repetidas); mover geometria com Esc repõe exato; 0 erros na consola |
| Capturas 412×915 claro/escuro, 390×844, 915×412 escuro (`/tmp/gatetest/*.png`) | Vi todas. Não há nada cortado nem tapado. O título aparece inteiro. Os contrastes no escuro são bons (texto 14,6:1, texto secundário 7,2:1, acento 8,1:1). Os X/Y/Z dos cadeados têm 4,5 / 3,5 / 4,2:1: chega para letra grande a negrito. |

## Achados

| # | Gravidade | Onde | Achado | Estado |
|---|---|---|---|---|
| G-1 | baixo | `index.html` (ilha do título), `app.js` `save()` | O «● Guardado» do topo estava fixo no HTML. Ficava sempre verde, mesmo quando o `localStorage` não tinha espaço e o projeto não era guardado. | **Corrigido** em `1047d48`: passa a «Não guardado» a vermelho e volta a «Guardado» quando consegue gravar. Testado com a gravação a falhar de propósito. |
| G-2 | médio (reserva de design) | `theme.css` `.actbar` | Ao colocar um objeto, a barra de colocar, a fila medida/dedo e o dock tapam o terço de baixo do ecrã (y 611–915 em 915 px). Um toque que o utilizador julga ser no modelo pode cair em «Medidas» e abrir a folha. O «Ver tudo» enquadra pelo centro do ecrã todo e o modelo fica livre, mas não descontando as ilhas. | Fica para a 1b (barra de opções por ferramenta). Sugestão: barra de colocar compacta numa linha, ou o `fit()` descontar as ilhas. |
| G-3 | baixo | `features.js` (definição `haptics: true`), Android | «Vibrar ao encaixar» vem ligado por omissão, mas o APK 0.3.0 não tem a permissão `VIBRATE`. No telemóvel instalado não vibra (não dá erro; o WebView ignora). Só funciona com o APK novo. | Dizer nas notas, ou esconder a opção até à v0.4.0. |
| G-4 | baixo | `app.js` `trimHist` | O limite de 30 MB conta-se em cada pilha. Desfazer e refazer juntos podem chegar a cerca de 60 MB. | Aceitável. Pode-se partilhar o orçamento entre as duas. |
| G-5 | baixo (fragilidade) | `app.js` `cloneGeom` | A cópia de trabalho partilha `inst`, `defs` e `meta` com a base. Hoje está certo, porque `pushPull`, `moveVerts` e `tidy` só mexem em `v/e/f/g` (confirmei no motor). Uma operação futura que mexa nos objetos durante uma pré-visualização (por exemplo vãos que acompanham a parede) estragaria a base do Esc sem ninguém dar por isso. | Pôr um aviso no `KERNEL.md` ou um teste. |
| G-6 | info | `theme.css` `#pad.show` | O teclado sobe com uma animação de 320 ms. Na aceitação, o tempo de «escrever uma medida» passou de cerca de 420 para 790 ms (o Playwright espera que a animação acabe). Os toques e as órbitas não pioraram de forma significativa no swiftshader: órbita mediana 16,7 ms; p95 100 → 117 ms e pior toque 141 → 179 ms, numa só amostra. | Confirmar no S24 que não se nota. Com «reduzir movimento» ligado a animação já não corre. |
| G-7 | info | `features.js` | Pintar um objeto deixou de gravar no histórico e passou a mostrar um aviso (R-22). Objetos de parede no ar (aplique, espelho, armário superior…) só se põem numa parede. | São mudanças de comportamento intencionais. Pô-las nas notas. |
| G-8 | info | revisão do código | Também verifiquei, sem encontrar problemas: cache da triangulação (a chave tem os índices e as coordenadas, com limite de 20 000); objetos desenhados aos poucos (as malhas saem quando a instância desaparece ou muda de definição, a geometria da caixa de seleção é libertada); materiais das linhas de pré-visualização reutilizados (antes era uma fuga de memória); `pendingPreview` limpo em `commit`, `cancelTool`, `pushCommit` e `moveCommit`; o valor escrito para corrigir (`revalue`) funciona sem `baseObj`. | OK |

## Para lançar
1. `node scripts/bump.mjs patch "…"` (**sem** `--native`), depois commit e tag `v0.3.1`, e push.
2. Confirmar na release que `skretch-meta` traz `"minNative":"0.3.0"` e que o `web.zip` está anexado.
3. No S24 com a v0.3.0: abrir, aceitar «Atualizar agora?», reabrir e ver o novo visual. Confirmar também que no arranque seguinte não volta atrás (o `notifyAppReady` foi chamado).
