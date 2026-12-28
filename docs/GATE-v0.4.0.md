# Gate v0.4.0 «Casa nova» — Skretch Down

**Veredicto: APROVADO COM RESERVAS**

Âmbito: `git diff aa7c94d..HEAD` (junção dos ramos v040-ui, v040-lib e v040-proj, integração e correções do gate). Só atualização web
(tudo em `src/`; nada nativo; `minNative` continua 0.3.0). Sem push e sem subir a versão.

Não há bloqueadores. As reservas abaixo não põem desenhos em risco e não impedem a publicação.

## Integração feita

| # | Pedido | Estado |
|---|---|---|
| 1 | Nome e estado da gravação no topo | O topo da casca é a única fonte (`window.SkretchUI.handlesProjectName = true`, e o `projects.js` deixa de escrever no título). `#saveState` mostra o estado real do armazenamento (`SkretchProjects.status` / `onChange`): «A guardar…» (ponto azul a pulsar), «Guardado» / «Guardado há 3 min» / «Guardado às 14:05», «Não guardado» (vermelho) e «Ainda vazia». Sem IndexedDB fica o modo antigo, com o `.err` do `app.js`. Tocar no nome abre a galeria. |
| 2 | Ecrã vazio | As 4 plantas (Estúdio, T1, T2, Moradia) usam `SkretchProjects.newFromTemplate(id)` (API nova): cada uma cria um projeto com nome a partir de `platform/plans.js`. Foi acrescentada a **Moradia T3** em L (115 m², 3 quartos, testada sem buracos). As miniaturas dos botões são desenhadas a partir das próprias plantas e as áreas estão certas (48, 72, 115 m²; antes diziam 55, 80, 123). Um projeto aberto e ainda vazio é substituído, para não ficar perdido na galeria. «Abrir um ficheiro» usa o importador dos projetos (.skretch e .json). |
| 3 | Pesquisa | Ações novas: Os teus projetos, Novo projeto, Importar ficheiro, Exportar imagem / .skretch / GLB / OBJ (direto, com `SkretchProjects.exportAs`), Versões e Guardar versão (`SkretchProjects.saveVersion`). Os objetos vêm de `SkretchLibrary.search`, com miniatura, e abrem o catálogo com o objeto marcado. Tudo verificado a correr (PNG e GLB descarregados, a versão fica gravada). |
| 4 | Menu de contexto | A miniatura do cabeçalho usa `SkretchLibrary.thumbUrl` nos objetos do catálogo (antes chamava um `SL.thumb` que não existe e renderizava outra vez). |
| 5 | `#menuSheet` | Refeito em cartões com secções. Cabeçalho: projeto atual (nome, «Guardado há…», área) e um botão «Projetos». Projeto: Novo, Versões, Guardar versão, Renomear/duplicar. Exportar e importar: Imagem, Cópia .skretch, Modelo 3D, Abrir ficheiro. Ajuda: Tutorial, Apagar guias, Definições. Ícones monocromáticos (o arco-íris de cores saiu) e o azul só na ação principal. Sem projeto nem desenho, as ações que não fazem sentido ficam esbatidas. As entradas antigas (texto, colar, OBJ para a área de transferência) só aparecem no modo sem IndexedDB. O `patchMenu` foi removido, por isso já não há linhas soltas nem duplicadas. |
| 6 | Voltar e 1.º arranque depois do OTA | Voltar fecha primeiro as folhas dos projetos e depois as da casca (definições ou pesquisa por cima da galeria). Na galeria aberta a partir do desenho, Voltar regressa ao desenho. Na galeria aberta no arranque (vários projetos), Voltar pede um 2.º toque para sair. Novo teste `tests/ui/ota-migration.py`, com fixture real gravada pela própria v0.3.2 (`tests/fixtures/v032-localstorage.json`): migra para «A minha casa», abre logo o editor com o desenho, não mostra ecrã vazio nem tutorial (o tutorial só aparece a quem toca em «Desenhar paredes» num projeto vazio), `skretch.model.v3` e as definições ficam intactos byte a byte. Editar na v0.4 atualiza o espelho. Um recuo real para a 0.3.2 (construída a partir da etiqueta) vê o desenho mais recente, e o que se fizer lá volta para a v0.4, com o estado anterior guardado na versão «Antes de recuperar». 15/15. |

Também: o snackbar dos projetos usa o snackbar da casca no editor (fica por cima da doca e tem o mesmo aspeto). A janela do atualizador ganhou o aspeto Esquadro (claro e escuro, verificado com uma release simulada).

## Defeitos encontrados e corrigidos pelo gate

1. **Importar um ficheiro com guias malformadas deixava a app partida** (o `rebuild` rebentava a cada frame e o próximo commit gravava o modelo partido). O `validateModel` agora valida as guias (`p`/`d` vetores finitos), os componentes (objetos), que cada objeto aponta para um componente que existe, e os metadados. Além disso, o `loadIntoEditor` repõe o modelo anterior se o kernel rebentar ao abrir, e `createProject` devolve `null` sem criar o projeto. Há 6 testes novos em `projects.py`.
2. Fuga de *object URLs*: a miniatura do «Importar» quando se cancelava, e as miniaturas das versões ao fechar a folha.
3. Limites por entrada no .skretch: `model.json` até 64 MB e miniatura até 8 MB. O fflate corta cada entrada ao tamanho declarado no diretório central (verificado com uma bomba de 50 MB declarada como 10 B: dá 10 B), por isso o filtro trava as bombas zip.
4. Linhas do menu cortadas: o `.mgroup` encolhia dentro da folha. O «Ver ›» da biblioteca herdava o estilo de cartão antigo (`#libGrid button`) e aparecia partido em duas linhas.
5. Filtros da galeria («Reciclagem») cortados num telemóvel de 412 px. «Guardado · agora» saía cortado no topo.

## Revisão (pontos verificados)

- **Dados**: a migração copia o texto em bruto, verifica-o byte a byte e com hash, nunca apaga as chaves antigas, e se falhar desfaz o que criou e fica o modo antigo. A gravação automática (800 ms, no máximo 5 s) grava a cabeça e a ficha numa só transação. O espelho `skretch.model.v3` e o número de revisão são escritos de forma síncrona a cada gravação, e o arranque reconcilia (espelho mais novo, IndexedDB mais novo, ou mudado por fora pela 0.3.x). Restaurar uma versão ou importar por cima guarda sempre uma versão de segurança antes.
- **Segurança da importação**: 100 MB por ficheiro, 300 MB descomprimidos, 500 entradas, caminhos `..`/absolutos recusados, SHA-256 do manifesto verificado, JSON lido com um *reviver* que tira `__proto__`/`constructor`/`prototype` (testado: não polui), `validateModel` com índices dentro dos limites e números finitos, e versões mais recentes recusadas com uma mensagem clara.
- **XSS**: os nomes dos projetos e das versões, os nomes de componentes vindos de ficheiros e o texto da pesquisa entram sempre por `textContent`, pelo `h(..., {text})` ou por `esc()`. Os `innerHTML` restantes só têm ícones estáticos. Os nomes de ficheiro na exportação passam por `safeFile` (sem `\ / : * ? " < > |`).
- **Memória e ouvintes**: as miniaturas da galeria ficam em cache por projeto e são libertadas ao apagar ou trocar. O `onChange` da casca é registado uma só vez. O `shot()` liberta o *render target*.
- **Offline e fontes**: as fontes vêm só de ficheiros locais (`ui/fonts/*.woff2`). O fflate e o GLTFExporter carregam a pedido, de `vendor/`. O único URL externo é a API do GitHub do atualizador.
- **Licenças**: `THIRD-PARTY-LICENSES.md` (novo) lista three.js, GLTFExporter, fflate e Capacitor (MIT), as 4 fontes (OFL 1.1, texto em `ui/fonts/LICENSES-OFL.txt`) e os plugins nativos (o capgo updater é MPL-2.0 e é usado sem modificações).
- **Versão**: `node scripts/bump.mjs minor` numa cópia dá 0.4.0 com minNative 0.3.0 e versionCode 400, e `build-web --release` passa. Para a APK 0.3.0, needsNative = false (atualiza só pela web).

## Números (HEAD)

- `node scripts/run-tests.mjs`: **12/12** ficheiros
- `tests/ui/touch-nav.py` 11/11 · `gate-state.py` 11/11 · `library.py` 10/10 · `house.py` 8/8
- `npm run test:projects`: `projects.py` **66/66** (eram 61; mais 5 de importação estragada e de recuperação) e `ota-migration.py` **15/15** (novo)
- Exame: **40/42 nas 3 corridas** (só D6 e D7, o defeito conhecido do motor em C7)
- Aceitação: **32 PASS**, 0 FAIL (2 INFO)
- Desempenho (`tests/perf/ui-bench.py`, mediana do JS da app por movimento, v0.3.2 → v0.4.0): push 0,90 → 0,80 ms · face 2,00 → 1,80 ms · objeto 1,40 → 1,30 ms · órbita 0,20 → 0,20 ms. Nada pior do que 10 %. O render ficou igual (±0,1 ms).
- Arranque (file://, mediana de 5): pronto em 516 ms na v0.4.0 contra 634 ms na v0.3.2 (o IndexedDB abre em paralelo e o fflate e o GLTFExporter só carregam quando são precisos).
- **web.zip** (simulação do workflow, `zip -r -X` de `src/`): **717 KB** (v0.3.2: 262 KB). Dentro do alvo de cerca de 750 KB. Os maiores: `vendor/` 704 KB em disco (three.js 590 KB), miniaturas do catálogo 256 KB, fontes 216 KB.

Capturas finais: `/home/claude/v040-shots/final/01…12-*.png` e `vitrine.png` (extras em `final/extra/`).

## Reservas

1. A ferramenta Parede mostra só a planta da parede (o contorno no chão) enquanto se desenha, sem a altura. Seria mais intuitivo ver o volume. É trabalho da ferramenta, para a 0.4.x.
2. O chão das plantas prontas só fica pintado nas divisões fechadas pelo motor (T2 e Moradia têm divisões sem cor de chão). É cosmético.
3. O espelho de compatibilidade só se escreve até 2 MB. Num recuo do OTA com um modelo maior, a 0.3.x vê o último espelho que coube (o IndexedDB tem sempre o mais recente).
4. As miniaturas dos projetos (de 2 em 2 minutos, quando a app está parada) fazem um `readPixels` de 1024×768. No telemóvel deve ser uma pausa curta, mas não foi medida num aparelho real.
5. O menu de contexto mostra a miniatura do catálogo com a cor de origem (a cor escolhida pelo utilizador não se reflete na miniatura).
6. O exame continua com D6/D7 (motor, C7), tal como na v0.3.2.
