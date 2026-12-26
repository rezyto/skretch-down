# Revisão de código — Skretch Down

Data: 2026-12-26 · Âmbito: `src/ui/app.js`, `src/ui/features.js`, `src/kernel/*`, `src/library/library.js`,
`src/platform/updater.js`, `scripts/*`, `.github/workflows/*`, configuração Android.
Foco: erros que um utilizador encontra no telemóvel e segurança das versões/atualizações.

## Resumo

| Gravidade | Total | Corrigido | Por corrigir |
|---|---|---|---|
| crítico | 1 | 1 | 0 |
| alto | 6 | 5 | 1 |
| médio | 12 | 7 | 5 |
| baixo | 16 | 4 | 12 |

Correções no commit `revisão: atualizador apanha erros do arranque…` (ver `git log --grep revisão`).
Testes depois das correções: `node scripts/run-tests.mjs` → 9/9 ficheiros a passar (updater: 53, eram 47 — 6 testes novos).
Exame de interface: 40/42, igual ao de antes das correções (D6/D7 já falhavam: ver R-15).
`/home/claude/t/house.py` (casa completa): sem erros.

## Achados

| # | Gravidade | Ficheiro:linha | Descrição | Estado | Correção recomendada / feita |
|---|---|---|---|---|---|
| R-01 | crítico | src/ui/app.js:1175 (`start`) | Se o projeto guardado no `localStorage` estiver danificado (ex.: aresta para um vértice que não existe), `rebuild()` rebenta no arranque **em cada abertura**: a app fica inutilizável até se apagarem os dados (e perde-se tudo). | corrigido | `migrate`/`rebuild` do arranque protegidos; o texto estragado fica em `skretch.model.v3.estragado`, arranca um projeto vazio e aparece um aviso. |
| R-02 | alto | src/platform/updater.js:335 | O ouvinte de erros do arranque só era posto em `init()` (depois do `DOMContentLoaded`), quando `app.js`/`features.js` já tinham corrido. Um pacote web com erro no código da app era **confirmado** (`notifyAppReady`) e o plugin não voltava atrás. | corrigido | Ouvinte posto logo ao carregar `updater.js`. Teste novo (11). |
| R-03 | alto | src/ui/features.js:397, src/ui/app.js:25 | Cada colocação criava uma definição nova com a geometria toda (média 8 KB, estante 55 KB) e as definições sem instâncias (objetos apagados, "Aplicar medidas") nunca eram apagadas (`purgeDefs` existia mas não era usado). O JSON crescia sem limite → quota do `localStorage` e histórico enorme. | corrigido | Reutiliza a definição de um objeto igual (mesmo gerador, medidas e vão); `K.purgeDefs` antes de guardar (o histórico guarda as suas próprias cópias, por isso desfazer continua a funcionar). |
| R-04 | alto | src/ui/app.js:25 (`save`) | `QuotaExceededError` era engolido em silêncio: o utilizador continuava a desenhar sem nada ser guardado. | corrigido | Aviso (no máximo 1 por minuto) a pedir para usar «Copiar projeto». |
| R-05 | alto | src/ui/features.js:145, 169, 174, 203, 372 | Mover, rodar, apagar, copiar ou mudar as medidas de uma **janela/porta** não mexe no vão: o buraco fica no sítio antigo (ou a cópia fica sem vão; medidas novas não recortam de novo). | corrigido | Guardar na instância a ligação ao vão (faces criadas) e ter `K.closeOpening`/reabrir ao mover/apagar/editar; até lá, impedir mover para fora do plano da parede e avisar ao apagar. **Corrigido:** `inst.opening` + `K.closeOpening`/`K.reopenForInst`; a interface fecha/reabre ao mover, rodar, mudar medidas, apagar e copiar. |
| R-06 | alto | .github/workflows/release.yml:103, 153 | Sem os segredos da chave, a release é publicada como **latest** com um APK assinado com a chave de debug. A app instalada (chave verdadeira) oferece esse APK e o Android recusa-o («App não instalada»); o inverso deixa utilizadores presos a uma assinatura de teste. | por corrigir | Falhar o job sem chave (ou publicar como `--prerelease`, que `parseRelease` ignora). |
| R-07 | médio | src/platform/updater.js:242, 383 | Se o plugin voltasse atrás antes de o ouvinte `updateFailed` estar registado, a versão falhada não era guardada e era oferecida de novo em cada arranque (ciclo descarregar → falhar). | corrigido | Guarda `skretch.update.pending` antes de `set()`; se o arranque seguinte corre uma versão mais antiga, marca-a como falhada; limpa depois de `notifyAppReady`. Testes 13 e 14. |
| R-08 | médio | src/platform/updater.js:317 | Sem saber a versão nativa (`App.getInfo` e `current()` falharam), um pacote web com `minNative` era aplicado às cegas (pode precisar de plugins que o APK não tem). | corrigido | Nesse caso pede o APK. Teste 15. |
| R-09 | médio | src/platform/updater.js:347, src/ui/features.js:584 | `P.healthCheck` substituía as outras verificações (podia esconder a falta do three.js) e a app não o definia. | corrigido | Passa a ser uma verificação extra; `features.js` define-o no fim do arranque. Teste 12. |
| R-10 | médio | src/ui/features.js:98 (`defGeom`) | A chave da cache de geometria (n.º vértices/faces + parâmetros + cor) colidia: depois de desfazer, o id `dN` é reutilizado (o `meta.seq` volta atrás) e um rodapé de outra divisão com o mesmo n.º de vértices aparecia com a geometria antiga. | corrigido | Impressão digital da geometria na chave; cache limpa de definições que já não existem. |
| R-11 | médio | src/ui/app.js:32 (`commit`) | A seleção (índices de faces/arestas) sobrevivia a operações que renumeram as faces (push/pull, linha, retângulo…); Mover/Apagar atuava depois sobre outra face. | corrigido | `commit()` limpa a seleção. |
| R-12 | médio | src/ui/app.js:850 | Pintar uma face com material (Chão) mudava a cor mas a textura continuava por cima. | corrigido | Remove `f.mat` ao pintar. |
| R-13 | médio | src/ui/features.js:391 | «Colocar» reconstruía o objeto paramétrico a cada movimento da caneta. | corrigido | Cache por item + medidas. |
| R-14 | médio | src/ui/features.js:203, src/ui/app.js:633, 679 | Pré-visualizações (mover objeto, mover, push/pull) fazem `JSON.parse` do modelo inteiro e `rebuild()` completo (retriangular todas as faces, objetos e materiais) **a cada `pointermove`**; num telemóvel com uma casa mobilada fica aos soluços. | por corrigir | Mover objeto: só mudar `mesh.matrix` durante a pré-visualização. Geometria: no máximo 1 rebuild por frame (juntar movimentos com `requestAnimationFrame`), reconstruir só as faces tocadas. |
| R-15 | médio | src/kernel/walls.js (exame C7) | Divisão fechada com paredes: 4 arestas usadas por mais de 2 faces e orientação incoerente (exame D6/D7 falha; já falhava antes da revisão). Pode estragar push/pull e vãos nesses cantos. | por corrigir | Rever as junções de canto em `K.walls` para dar um sólido variedade (cada aresta com 2 faces). |
| R-16 | médio | src/ui/app.js:32 | O histórico guarda até 200 cópias completas do JSON: com projetos grandes são centenas de MB no WebView. | por corrigir | Limitar por bytes (ex. 30 MB) além do n.º de passos. |
| R-17 | médio | (sem ficheiro) — Android | Não há tratamento do botão Voltar (`App.addListener('backButton')`): com uma folha aberta ou ferramenta a meio, Voltar fecha a app. | por corrigir | Fechar folha → cancelar ferramenta → só sair com 2 toques. |
| R-18 | médio | src/ui/app.js:1059 | `pointercancel` é tratado como `pointerup`: um gesto do sistema ou a palma que cancela o toque **confirma** a operação (push, mover, retângulo). | por corrigir | No `pointercancel` do ponteiro da ferramenta chamar `cancelTool()`. |
| R-19 | baixo | src/ui/app.js:917 | Corrigir a distância de «mover objeto» (escrever depois) deixava a mesma entrada duas vezes no histórico (1.º Desfazer sem efeito). | corrigido | Retira a entrada antes de `revalue`. |
| R-20 | baixo | src/ui/app.js:630, 646 | Push/pull fazia `JSON.parse` da base duas vezes por movimento. | corrigido | Vértices da base guardados em `st.baseV`. |
| R-21 | baixo | src/ui/features.js:111, 121, 502 | Fugas de memória GPU: material novo da textura a cada rebuild, `Box3Helper` da seleção e materiais do fantasma nunca libertados. | corrigido | Cache de materiais por textura e `dispose()` nos restantes. |
| R-22 | baixo | src/ui/features.js:194 | Pintar um objeto grava `it.c`, mas o desenho ignora `it.c`: nada muda e entra no histórico. | por corrigir | Usar `it.c` (material por instância) ou não deixar pintar objetos. |
| R-23 | baixo | src/ui/features.js:407 | `wallItem` é calculado e não usado; `mount: 'wall'` da biblioteca é ignorado (qualquer móvel encosta à parede; um aplique pode ir para o chão). | por corrigir | Usar `item.mount`. |
| R-24 | baixo | src/ui/features.js:169 | «Copiar» desloca 0,5 m em x/z do mundo, sem ter em conta a rotação; janela copiada sai da parede e fica sem vão. | corrigido (janelas/portas) | Janelas/portas: a cópia vai ao lado, ao longo do eixo x local, e abre o seu vão. Outros objetos: como antes.  Deslocar ao longo do eixo local x e recortar o vão. |
| R-25 | baixo | src/ui/features.js:15 | Definições lidas do `localStorage` sem validação (um valor não numérico dá NaN nas paredes). | por corrigir | Validar tipo/min/max com `SET_FIELDS`. |
| R-26 | baixo | src/ui/features.js:13, 32 | «Vibrar ao encaixar» não faz nada (não há `navigator.vibrate`); `units` não é usado. | por corrigir | Implementar ou tirar das Definições. |
| R-27 | baixo | src/ui/app.js:232, 275 | A inferência chama `getBoundingClientRect()` e cria um `Vector3` por vértice/aresta a cada movimento (O(V+E), mais guia×aresta). Aceitável até alguns milhares de arestas. | por corrigir | Ler o rect uma vez por evento; reutilizar vetores. |
| R-28 | baixo | src/ui/app.js:146 | `hitFace`/inferência ignoram os objetos: não há encaixe em móveis. | por corrigir | (decisão de produto) |
| R-29 | baixo | src/index.html:8-9 | Fonte Inter vem do Google Fonts: pedido externo a cada arranque (privacidade) e letra diferente sem rede. Não há código remoto (three.js é local). | por corrigir | Pôr a fonte em `vendor/`. |
| R-30 | baixo | android/app/src/main/res/xml/file_paths.xml:3 | `external-path path="."` dá ao FileProvider acesso a todo o armazenamento externo (só com permissão concedida, não exportado). | por corrigir | Deixar só `cache-path` (o APK é descarregado para a cache). |
| R-31 | baixo | .github/workflows/release.yml:46 | Os testes `ktest` correm duas vezes; não se verifica que o `versionName` do `build.gradle` é igual à tag (se falhar o `bump`, a versão nativa reportada fica errada e a lógica de `minNative` também). | por corrigir | Comparar `skretchVersionName` com a tag no passo de verificação. |
| R-32 | baixo | src/index.html:162-187 | Acessibilidade: folhas `.sheet` sem `role="dialog"`/`aria-modal` e sem Escape para fechar; `user-scalable=no`; cores da paleta anunciadas como «Cor #b5653b». | por corrigir | Papéis ARIA, Escape, nomes de cores. |
| R-33 | baixo | src/library/library.js:1352, app.js | pt-PT: «Tinta cinza claro» (vs. «Mosaico cinzento») → «Tinta cinzento-claro»; «Ponto guia» → «Ponto-guia»; «Push/Pull» em inglês (aceitável se for intencional). | por corrigir | Uniformizar. |
| R-34 | baixo | src/ui/features.js:325, 527 | `innerHTML` com `i.icon` sem escape e `mm.color` num `style`: as fontes são locais e de confiança (nomes e ids passam por `esc()`), por isso não é explorável hoje. | por corrigir | Se a biblioteca vier a aceitar dados externos, validar cores (`/^#[0-9a-f]{6}$/i`) e construir os ícones com DOM. |
| R-35 | baixo | src/platform/updater.js:251 | Fluxo do APK sem verificação de integridade (o `webSha256` só cobre o web.zip). O Android verifica a assinatura ao instalar por cima, por isso o risco é baixo. | por corrigir | Opcional: publicar o sha256 do APK na meta e verificar. |

## Verificado e sem problemas

- Comparação de versões (`cmp`), versões inválidas tratadas como "atual" (não oferece), rascunhos/prerelease ignorados.
- `web.zip` com `index.html` na raiz; `checksum` sha256 (capgo ≥ 6); `autoUpdate:false`, `resetWhenUpdate:true`, `appReadyTimeout` 15 s > atraso de confirmação.
- CORS: só lê `api.github.com` (permite CORS); downloads feitos pelo plugin nativo.
- Segredos: só vão para `GITHUB_ENV` (mascarados), nunca são impressos; keystore em `$RUNNER_TEMP`.
- Java 21 + Capacitor 7 + compileSdk 35; `REQUEST_INSTALL_PACKAGES` presente; `webContentsDebuggingEnabled:false`.
- Matrizes de colocação: `rotationY(atan2(n.x, n.z))` põe a frente para fora; costas a 0,5 mm da face; `openingForInst` encontra a face (rank 0).
- Rodapé: o UI orienta o contorno e a biblioteca escolhe o lado interior pela área com sinal (robusto nos dois sentidos).
- Uma só pré-visualização WebGL (`pv`) reutilizada (não cria contextos repetidos).
