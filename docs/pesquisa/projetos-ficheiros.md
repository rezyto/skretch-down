# Skretch Down: projetos, ficheiros, cópias de segurança e exportação

*Pesquisa de produto e engenharia, 28-12-2026. Base: app v0.3.2 (Capacitor 7.6, three r128, OTA por `@capgo/capacitor-updater`). Coerente com `research-ui/auditoria-e-design.md` (galeria, §5.5), `research-3d/3d-realista.md` (pacotes de texturas no Filesystem) e `research-features/funcionalidades.md` (camada paramétrica `m.elems`, folhas/PDF). Acento de ação: **azul `#1a6fe0`** (o terracota/creme foi recusado).*

Maquetas (412×915 a 2×, Playwright + Chrome/SwiftShader), em `/home/claude/research-files/shots/`:

| Ficheiro | O que mostra |
|---|---|
| `galeria.png`, `galeria-escuro.png` | Galeria «Projetos»: pesquisa, filtros, aviso de cópia, «Continuar», grelha com pastas, botão «Novo projeto» |
| `menu-projeto.png` | Toque longo num cartão → folha com 4 ações rápidas + lista (Renomear, Mover, Detalhes, Apagar → Reciclagem 30 dias) |
| `novo-projeto.png` | Folha «Novo projeto»: nome, 6 modelos (Vazio, Divisão com medidas, T1, T2, T3, Planta de foto/PDF), medidas, unidades, pasta |
| `exportar.png` | Folha «Exportar» com cartões de formato agrupados (Projeto, Modelo 3D, Planta 2D), opções do PDF à escala, Partilhar/Transferências |
| `historico.png`, `historico-escuro.png` | Versões: pré-visualização com diferenças, linha do tempo (atual, automáticas, segurança, nomeadas), Restaurar / Abrir cópia |
| `partilha.png` | `.skretch` recebido pelo WhatsApp → diálogo de importação com verificação, estatísticas e conflito de nome |

Fonte das maquetas: `mockup/fluxos.html` (`?s=gallery|menu|new|export|hist|recv`, `&t=dark`). Script: `scripts/shots-fluxos.py`. As miniaturas são renders reais da app (`thumbs/*.png`, `scripts/build.py`).

---

## 1. O que existe hoje e os problemas

**Código** (`src/ui/app.js`):
- Um único documento em `localStorage['skretch.model.v3']` (com leitura de recurso de `casa3d.model.v2` e `casa3d.model.v1`).
- `save()` grava o JSON inteiro **a cada `commit`**, de forma síncrona na thread principal. Se falhar (quota), mostra «Não guardado» e um toast.
- Um JSON estragado é copiado para `skretch.model.v3.estragado` e a app arranca vazia.
- As definições ficam em `localStorage['skretch.settings']` (`features.js`). Misturam preferências da app (tema, toque) com valores que deviam ser do projeto (altura e espessura da parede, rodapé).

**Menu `#menuSheet`** (`src/index.html`): Novo projeto (substitui o atual; só se recupera com «desfazer»), Apagar guias, «Copiar projeto (texto)», «Copiar modelo OBJ» (para a área de transferência e sem materiais), «Abrir ficheiro (.json)» por `<input type=file>`, uma caixa para colar JSON e um parágrafo de gestos.

**Problemas, por gravidade:**
1. **Risco de perda de dados.**
   - «Novo projeto» apaga o desenho atual; só se volta com «desfazer», e o histórico vive na memória.
   - O `localStorage` tem cerca de 5 MB por origem e é síncrono. Uma casa mobilada com 2 pisos e texturas passa disso, e a gravação falha.
   - Desinstalar a app apaga tudo e não há nenhuma cópia fora da app.
2. **Não há conceito de projeto.** Não há lista, nome, miniatura, pastas, duplicar nem reciclagem. O título no topo é o nome da app.
3. **Ficheiros de programador.** Para copiar, cola-se JSON numa nota. O OBJ vai para a área de transferência, de onde não se pode «guardar» num telemóvel. Não há partilha nativa, nem «Abrir com», nem receção do WhatsApp.
4. **Escrita na thread principal.** `JSON.stringify` + `setItem` a cada operação. Com 2 a 5 MB, cada gravação custa dezenas de ms e há travões ao desenhar. A Figma descreve o mesmo problema: serializar ficheiros grandes demora «a few seconds», e mesmo 100 ms já se notam ([Figma, autosave](https://www.figma.com/blog/behind-the-feature-autosave/)).
5. **Não há versões.** Um erro guardado é definitivo, e o `.estragado` só guarda 1 cópia.

---

## 2. Como fazem os outros

| App | Projetos e casa | Guardar e versões | Ficheiros, partilha e cópia |
|---|---|---|---|
| **SketchUp para iPad** | Ecrã inicial com ficheiros locais (ícone de pasta) e na nuvem (ícone de nuvem). «Create New» grava na pasta da app em *Files › On My iPad* ([help](https://help.sketchup.com/en/sketchup-ipad/working-sketchup-files)) | Versões **só** no Trimble Connect: número, data e tamanho; abrir, restaurar, guardar como novo e copiar geometria de uma versão antiga ([help](https://help.sketchup.com/en/sketchup-ipad/working-sketchup-files)) | «Open From» pelo Files: fica um marcador e as alterações voltam ao ficheiro original. AirDrop abre o ficheiro, ou importa-o para o modelo aberto. **Desinstalar apaga a pasta da app** ([help](https://help.sketchup.com/en/sketchup-ipad/working-sketchup-files)). Importa imagens, PDF, SKP, STL, DWG/DXF, DAE, KMZ e 3DS; exporta PNG, MP4, USDZ, STL, OBJ, DWG/DXF e PDF ([import/export](https://help.sketchup.com/hu/sketchup-ipad/importing-and-exporting)) |
| **SketchUp Web** | Na nuvem (Trimble Connect) | Gravação automática + histórico completo + cópias no cache do browser ([help](https://help.sketchup.com/en/sketchup-web/file-management)) | Na versão grátis: importa SKP/JPG/PNG e exporta STL/PDF. DAE, OBJ, DXF e outros são pagos ([help](https://help.sketchup.com/en/sketchup-web/file-management)) |
| **Shapr3D** | Painel com Recents + Spaces. Cada mosaico tem miniatura, título, quem editou e quando, e o estado (nuvem ou local). Menu por toque longo, seleção múltipla, ordenar por data ou nome, pastas por arrasto ou «New Folder with Selection» ([support](https://support.shapr3d.com/hc/en-us/articles/7873939944476)) | «Show Versions» no menu do projeto ([support](https://support.shapr3d.com/hc/en-us/articles/7873939944476)) | «Quick Export to Favorite Formats» em lote e «Save as .shapr». Apagar sincroniza e **não tem volta**, por isso aconselham exportar antes ([support](https://support.shapr3d.com/hc/en-us/articles/7873939944476)) |
| **Procreate** | Galeria com miniaturas grandes; *Stacks* (arrastar uma obra sobre outra); deslizar para Partilhar, Duplicar ou Apagar; renomear tocando no título ([organize](https://help.procreate.com/procreate/handbook/gallery/gallery-organize)) | Gravação automática contínua ([file types](https://help.procreate.com/procreate/handbook/gallery/gallery-file-types)) | `.procreate` nativo e leve, fácil de partilhar. Importa PSD, PDF, imagens, OBJ e USDZ ([file types](https://help.procreate.com/procreate/handbook/gallery/gallery-file-types)). Aviso explícito: os dados **só existem no iPad**, e apagar a app ou perder o iPad = perda; exportar `.procreate` para Files em vários sítios ([backup](https://help.procreate.com/articles/zmppbd-back-up-artwork)) |
| **Planner 5D** | Lista de projetos na conta | Gravação automática **só com sessão iniciada e rede**. Offline só sincroniza ao voltar a ligar, e abrir noutro aparelho pode sobrescrever ([save](https://support.planner5d.com/en/articles/15156440-how-to-save-projects)) | Imprimir/PDF e relatório PDF com alçados ([export](https://support.planner5d.com/en/articles/5876838-exporting-projects)); DWG/DXF à parte ([CAD](https://support.planner5d.com/en/articles/9582739-export-projects-in-dwg-or-dxf-formats)) |
| **magicplan** | Painel do projeto com separador «Export» e **botões de exportação personalizados guardados** ([9.5](https://help.magicplan.app/files-and-sharing-version-9.5.0-update)) | Na nuvem | PDF do relatório, PDF da planta com cotas, SVG/JPG/PNG, DXF (sem cotas), IFC, OBJ, USDZ (o único com mobília), estatísticas CSV e orçamento XLS ([formats](https://help.magicplan.app/export-formats)) |
| **Morpholio Trace** | Desenhos sobre imagens, PDF, mapas, conjuntos de desenhos, DWG e modelos 3D. Escala instantânea e régua de escala ([App Store](https://apps.apple.com/us/app/-/id547274918)) | — | Exporta imagens, PDF e conjuntos de desenhos; a versão Pro tem PSD e a Ultra tem DWG vetorial, IFC e BCF ([App Store](https://apps.apple.com/us/app/-/id547274918)) |
| **Figma** | — | Ponto automático **a cada 30 min** e também em falhas ou quebras de ligação. Versões com nome (título de 25 caracteres, descrição de 140). Restaurar **não destrói** nada: cria 2 pontos, um com o estado atual e outro com o restaurado. «Duplicate» cria um ficheiro a partir de uma versão. Histórico de 30 dias no plano grátis ([help](https://help.figma.com/hc/en-us/articles/360038006754)). As alterações pendentes vão para o IndexedDB como deltas, numa transação ([blog](https://www.figma.com/blog/behind-the-feature-autosave/)) | — |
| **Onshape** | — | Regista **todas** as alterações. As versões são **imutáveis** e com nome. Restaurar repõe o *workspace*; há ramos ([help](https://cad.onshape.com/help/Content/Document/versions_and_history.htm)) | — |

**O que levamos:**
1. **Galeria com miniatura real** (Shapr3D, Procreate) e menu por toque longo.
2. **Um formato nativo único e partilhável** (`.procreate`, `.shapr`) → `.skretch`.
3. **Restaurar sem destruir + versões com nome** (Figma, Onshape).
4. **Ser honesto sobre a desinstalação** (Procreate, SketchUp) e lembrar as cópias de segurança.
5. **Funcionar sem conta e sem rede**, ao contrário do Planner 5D: é o nosso trunfo.
6. **Exportação por cartões e favoritos** (magicplan, Shapr3D Quick Export).
7. **PDF da planta com cotas à escala**. É o que o SketchUp grátis não dá e o que se entrega na câmara municipal.

---
## 3. Galeria (ecrã inicial) e fluxos de projeto

Baseia-se em `research-ui/shots/galeria.png` e passa para a linguagem azul e neutra. A versão final está em `shots/galeria.png`.

### 3.1 Estrutura do ecrã «Projetos»
- **Barra:** símbolo + «Projetos», Importar (↓) e Definições.
- **Pesquisa** por nome, morada e notas. No DeX abre com Ctrl+F.
- **Filtros** (*chips*): Todos *n* · Recentes · Pastas · Favoritos · Reciclagem.
- **Aviso de cópia de segurança** (laranja e discreto, §8). Só aparece quando há motivo: «Sem cópia de segurança há 12 dias · 9 projetos só neste telemóvel · *Copiar agora*».
- **Continuar:** cartão grande do último projeto, com miniatura, «Guardado», medidas e área, e «Abrir». Um toque leva ao modelo em menos de 1 s.
- **Todos os projetos:** ordenar por Modificado / Nome / Criado / Tamanho (ascendente ou descendente, como no Shapr3D) e alternar grelha ↔ lista.
  - Cartões 4:3 com miniatura 3D, nome, data relativa e tamanho.
  - Selo de histórico (🕘 5) quando há versões com nome.
  - **Pastas** como pilha de 3 miniaturas + «+n» (as *Stacks* do Procreate).
- **Botão «+ Novo projeto»** (FAB azul em baixo, à direita).
- **Arrastar um cartão para cima de outro** cria uma pasta, como no Procreate. Arrastar para uma pasta move o projeto.

### 3.2 Toque longo → menu do projeto (`shots/menu-projeto.png`)
- O cartão levanta-se (escala 1,02, contorno azul, ✓) e abre uma folha com:
  - **cabeçalho:** miniatura, nome, «Modificado ontem, 21:14 · 860 KB», «5,0 × 4,0 m · 3 versões», ☆ Favorito;
  - **4 ações rápidas:** Partilhar · Exportar · Duplicar · Versões;
  - **lista:** Abrir · Renomear · Mover para pasta · Detalhes do projeto (morada, notas, unidades, paredes por omissão) · **Apagar** (vermelho, «Fica 30 dias na Reciclagem»).
- **Seleção múltipla:** depois do primeiro toque longo, cada toque soma um projeto. A barra de cima passa a «3 selecionados» com Partilhar, Exportar, Mover e Apagar.
- **Apagar** move para a Reciclagem (`deletedAt`) e mostra a snackbar «Projeto movido para a Reciclagem · *Anular*».
  - A Reciclagem lista «apaga-se em 27 dias», com Restaurar e Apagar já.
  - A limpeza corre ao arrancar.
  - «Esvaziar reciclagem» pede confirmação e diz «não dá para desfazer».
- **Renomear:** campo no próprio cartão (como no Procreate). Nunca deixa um nome vazio: volta a «Projeto sem nome».
- **Duplicar:** «Quarto principal (cópia)», com miniatura e definições. As versões **não** vão (como no «Duplicate» da Figma, que cria um ficheiro sem o histórico).

### 3.3 Novo projeto (`shots/novo-projeto.png`)
É uma folha a 95 % de altura, e não uma substituição silenciosa do projeto atual.
- **Nome** (focado; por omissão «Casa 28 dez»).
- **Modelos:**
  - **Vazio** (só a grelha);
  - **Divisão com medidas** (o painel azul pede largura, comprimento, pé-direito e espessura da parede e gera as 4 paredes, já como `m.elems` quando a camada paramétrica existir);
  - **Casa T1** (48 m²), **T2** (72 m²), **T3** (96 m²), plantas típicas portuguesas com as áreas mínimas do RGEU (ver `funcionalidades.md` §6);
  - **Planta de foto ou PDF** (decalcar).
- **Unidades:** m / cm / mm (fica em `meta.units`).
- **Pasta** de destino.
- **Rodapé:** «Abrir ficheiro» (SAF) e **«Criar projeto»** (azul).

**Planta de fundo a partir de imagem ou PDF (calibrar por 2 pontos):**
1. Escolher a origem: Câmara (`@capacitor/camera`, opcional), Galeria ou Ficheiro (PDF/JPG/PNG).
2. **PDF:** escolher a página (miniaturas com `pdf.js`, carregado só aqui, cerca de 1 MB fora do OTA ou num pacote descarregável) e rasterizar a 150–200 dpi, até 4096 px no lado maior.
3. **Endireitar e recortar** (4 cantos; perspetiva opcional para fotos tiradas de lado).
4. **Calibrar:** tocar em 2 pontos de uma cota conhecida (lupa ampliada, encaixe nas arestas com maior contraste) e escrever «5,40 m». Escala = 5,40 / distância em px. Mostra-se logo uma régua «1 m» sobre a imagem para verificar.
5. Fica um **plano de fundo** no chão (`m.underlays:[{id, blob, scale, rot, origin, opacity, locked}]`), 50 % opaco e bloqueado, com um interruptor no menu Vista.
   - A imagem vai para o projeto como blob e entra no `.skretch` como `assets/underlay-1.jpg`.
6. Começa logo com a ferramenta Parede.

### 3.4 Dentro do projeto
- O topo mostra **o nome do projeto** e o estado real de gravação: «Guardado», «A guardar…» ou «⚠ Não guardado — tocar».
- Tocar no nome abre o mesmo menu do projeto (Renomear, Versões, Exportar, Partilhar, Voltar aos projetos).
- **Voltar** (gesto do Android) no modelo → grava e volta à galeria com a miniatura atualizada. Nunca fecha a app sem gravar.

---

## 4. Armazenamento, gravação automática, versões e migração segura

### 4.1 Arquitetura: IndexedDB como base + espelho em ficheiros
**Decisão:** o **IndexedDB** é a base de trabalho, e o **Capacitor Filesystem** (`Directory.Data`) guarda um espelho em ficheiros `.skretch`.
- O IndexedDB tem transações atómicas: uma gravação fica inteira ou não fica. Aceita *Blobs* (miniaturas, texturas, plantas de fundo) e índices (galeria por data ou pasta), e não bloqueia a thread principal como o `localStorage`. A Figma escolheu-o pelas mesmas razões: grava em blocos, tem índices e tem «transactional operations for data integrity» ([blog](https://www.figma.com/blog/behind-the-feature-autosave/)).
- O espelho em ficheiros protege contra a corrupção ou a limpeza do armazenamento da WebView. É também o que entra na **Cópia automática do Android** (§8.1).

Módulo novo `src/platform/store.js` (`window.SkretchStore`), com a mesma API no browser e na app:

```
list({folder, q, sort})          → [{id, name, updatedAt, size, stats, thumbUrl, …}]
open(id)                         → {meta, model}
save(id, model, {reason})        → grava a «cabeça» (debounce)
flush()                          → grava já (pausa da app, voltar à galeria)
create({name, template, folder}) / duplicate(id) / rename(id, n) / move(id, folder)
trash(id) / restoreTrash(id) / purgeTrash()
snapshot(id, {kind, name, note}) / versions(id) / restoreVersion(id, ver) / openVersionAsCopy(id, ver)
exportSkretch(id, opts) → Blob   /  inspectSkretch(blob) → resumo  /  importSkretch(blob, {mode})
```

**Base `skretch` (IndexedDB v1):**

| Store | Chave | Conteúdo |
|---|---|---|
| `projects` | `id` (UUID) | `{id, name, folderId, favorite, createdAt, updatedAt, openedAt, deletedAt, headRev, size, schema, appVersion, stats:{area, rooms, objects, walls}, settings:{…projeto}, address, notes, tags}`: tudo o que a galeria precisa, sem tocar no modelo |
| `heads` | `id` | `{id, rev, json}`: o modelo atual (texto JSON) |
| `thumbs` | `id` | `Blob` WebP 512×384 (galeria e menu) |
| `versions` | `vid` · índice `[projectId, t]` | `{vid, projectId, t, kind:'auto'|'named'|'safety'|'open', name, note, gz: Blob, thumb: Blob, stats, diff}` |
| `assets` | `sha256` | `Blob` (textura própria, planta de fundo, GLB importado) + `refs:[projectId]` |
| `folders` | `id` | `{id, name, parentId, color, createdAt}` |
| `kv` | `chave` | estado das cópias, migrações, ordenação da galeria, última abertura |

**Gravação «à prova de falhas»:**
- **No IndexedDB:** `heads` e `projects` (`updatedAt`, `headRev`, `size`, `stats`) atualizam-se **na mesma transação**. Se a app morrer a meio, fica a cabeça anterior, inteira. Não é preciso gravar num temporário e trocar: a transação já faz isso.
- **Nos ficheiros (espelho, exportação, cópia):** escreve-se **o novo ficheiro primeiro** (`proj.skretch.tmp`), lê-se de volta e verifica-se o SHA-256 do `manifest.json`. Só depois se faz `Filesystem.rename` → `proj.skretch`, e a anterior passa a `proj.prev.skretch`. Ficam sempre 2 gerações.
- **Um só escritor:** `navigator.locks.request('skretch-store', …)` (Web Locks, Chrome 69+) evita 2 instâncias a gravar ao mesmo tempo. É uma proteção extra além do `launchMode="singleTask"`.

### 4.2 Gravação automática
1. O `commit()` marca o projeto como «sujo» e o topo passa a mostrar «A guardar…».
2. Grava após **800 ms sem alterações**, com um máximo de **5 s** durante edição contínua (não fica à espera para sempre). Usa `requestIdleCallback` para não cair a meio de um traço da caneta.
3. **Grava logo** quando:
   - a app passa a segundo plano (`App.addListener('pause')` / `visibilitychange`);
   - se volta à galeria;
   - se abre a folha de partilha ou de exportação;
   - antes de importar.
4. **Reutiliza o texto:** o `commit()` já gera `snapJ()` para o desfazer, e o mesmo texto vai para o disco (não se serializa duas vezes).
   - Acima de cerca de 3 MB, a serialização passa para um Worker: `postMessage` do modelo, com `structuredClone` feito pelo browser.
   - Fica para v0.6 o modelo da Figma, com deltas por operação no diário.
5. O estado é honesto: «Guardado · agora», «A guardar…», **«Não guardado — tocar para ver»** (quota esgotada → abre «Espaço» com o tamanho de cada projeto e «Exportar e libertar»).
6. **A miniatura** é renderizada fora do ecrã (`WebGLRenderer` partilhado, 512×384, vista isométrica de «ver tudo», tema claro) **ao sair do projeto** e de 2 em 2 minutos se mudou. Fica em `thumbs` como WebP.
7. A partir da v0.4 deixa de se gravar no `localStorage`, exceto o espelho de compatibilidade da §4.5.

### 4.3 `navigator.storage.persist()` e quotas
- Por omissão, os dados são «best-effort» e podem ser apagados sob pressão de espaço, por ordem LRU e por origem inteira. Uma origem persistente só perde os dados se o utilizador os apagar ([MDN](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- O Chromium decide **sem perguntar**, com base no envolvimento com o site. A recomendação é pedir após uma ação do utilizador, como gravar, e não no arranque. `persisted()` diz o estado ([web.dev](https://web.dev/articles/persistent-storage)).
- **Na app:** chamar `persist()` ao criar o primeiro projeto e guardar o resultado em `kv`. Na WebView os dados vivem na pasta privada da app e o risco é sobretudo «Limpar armazenamento» e desinstalar. É por isso que o espelho de ficheiros e as cópias (§8) são a defesa principal.
- **Mostrar o espaço:** `navigator.storage.estimate()` em Definições › Projetos e armazenamento.

### 4.4 Histórico de versões (`shots/historico.png`)
- **Tipos:**
  - **Automática**: de 10 em 10 min de edição real (com ≥ 20 operações) e ao abrir, se a última tiver mais de 1 h.
  - **Segurança** (laranja): **antes** de restaurar, importar para dentro do projeto, aplicar um modelo, migrar o formato, «Explodir» elementos ou apagar mais de 30 % do modelo.
  - **Nomeada** (azul): «Guardar o estado atual como versão…», com nome (≤ 40 caracteres) e nota.
- **Retenção:**
  - todas as automáticas das últimas 24 h (máximo de 48);
  - depois, 1 por dia durante 30 dias;
  - as nomeadas e as de segurança dos últimos 7 dias ficam até as apagares.
  - A regra está escrita no ecrã, como na Figma, que diz quanto tempo guarda.
- **Armazenamento:** JSON comprimido com `CompressionStream('gzip')` (nativo no Chromium; 5 a 10× menos espaço) + miniatura. Em v0.6+, deltas (JSON-patch sobre a versão anterior, com um ponto completo a cada 10).
- **Ecrã:**
  - pré-visualização grande da versão escolhida, com etiquetas de diferença face ao atual (+2 objetos, −1 parede), calculadas a partir de `stats` e da contagem por `def`;
  - linha do tempo por dia;
  - menu ⋮ em cada versão: Renomear, Exportar `.skretch`, Apagar.
- **Restaurar não destrói nada** (como na Figma, que cria 2 pontos): primeiro grava-se uma versão de segurança «Antes de restaurar», e só depois a cabeça passa a ser a versão escolhida. A snackbar diz «Versão restaurada · *Anular*».
- **«Abrir cópia»** cria um projeto novo a partir da versão, como o «Duplicate» da Figma ou o «save as new file» do SketchUp.
- O **desfazer** (memória) e as **versões** (disco) são coisas diferentes: o desfazer continua a ser a linha curta da sessão.

### 4.5 Migração segura do desenho atual: nunca perder o desenho do utilizador
Corre **uma vez**, no primeiro arranque da versão com projetos (flag `kv.migration.v4`). Pode repetir-se sem estragar nada.

1. **Ler em bruto:** `localStorage` `skretch.model.v3`, `casa3d.model.v2`, `casa3d.model.v1` e `skretch.model.v3.estragado`, **sem fazer `parse`**.
2. **Copiar antes de mexer:** gravar cada texto em bruto em `Directory.Data/legacy/<chave>-<data>.json` (Filesystem) **e** em `kv.legacy.<chave>`. Se as duas cópias falharem, **parar**: a app continua no modo antigo e mostra «Não foi possível preparar os projetos. O teu desenho continua seguro.»
3. **Converter numa cópia:** `JSON.parse` → `K.migrate` → validar (`v`, `f` e `inst` coerentes; índices dentro dos limites; números finitos).
4. **Criar o projeto** «O meu projeto» (o nome pode mudar-se depois):
   - cabeça = modelo convertido;
   - versão de segurança «Original da versão 0.3» com o **texto original sem alterações**;
   - miniatura;
   - `settings` do projeto copiadas das definições atuais (`wallHeight`, `wallThickness`, `wallAlign`, `skirt*`).
5. **Verificar:** ler de volta do IndexedDB e comparar o SHA-256 do texto gravado com o calculado. Só então gravar `kv.migration.v4 = {done, projectId, at}`.
6. **Outras chaves:**
   - Se `casa3d.model.v2` ou `v1` existirem e forem **diferentes** do v3, viram projetos numa pasta **«Recuperados»** («Projeto antigo (casa3d v2)»). Nunca vão para a Reciclagem, que apaga sozinha.
   - O `.estragado` fica em «Recuperados» como item só de leitura. Se o `parse` funcionar, abre como projeto; se não, oferece «Exportar o texto».
7. **Não apagar as chaves antigas.** Ocupam menos de 5 MB e são a rede de segurança.
8. **Recuo do OTA:**
   - Se o pacote novo falhar o `notifyAppReady`, o `@capgo/capacitor-updater` volta à 0.3.x, que lê `skretch.model.v3`.
   - Por isso, **durante 2 versões**, o projeto aberto também se grava em `localStorage['skretch.model.v3']` (só se tiver menos de 2 MB; *write-through* de compatibilidade). Um recuo vê o desenho mais recente e não o de antes da migração.
9. **Teste obrigatório:** fixtures reais (o `proj.json` da auditoria, um modelo de 4 MB e um JSON estragado) → migrar → comparar, mais uma simulação de falha de escrita a meio (o modo antigo tem de continuar intacto).

### 4.6 Desinstalar apaga tudo
- O utilizador tem de saber isto com clareza, como o Procreate diz ([backup](https://help.procreate.com/articles/zmppbd-back-up-artwork)) e o SketchUp para iPad também ([help](https://help.sketchup.com/en/sketchup-ipad/working-sketchup-files)).
- Linha fixa em Definições › Cópias de segurança: «Os projetos ficam neste telemóvel. Se desinstalares a app sem cópia, perdem-se.»
- As defesas são as da §8: Cópia automática do Android, uma pasta de cópia escolhida e «Exportar tudo».
- **Atenção à mudança de APK:** um APK de debug não atualiza por cima de um assinado (`PLATFORM.md`). Antes de qualquer reinstalação, a janela de atualização tem de oferecer «Exportar tudo primeiro».

---

## 5. O formato `.skretch`

> Nome: **`.skretch`** (é único, legível e não colide com `.skd` de outras apps). Os outros documentos falam em `.skd`: devem passar a dizer `.skretch`.

### 5.1 Contentor
É um **ZIP**, como o ODF e o EPUB, com a entrada `mimetype` **primeiro e sem compressão**, o que permite detetar o tipo pelos primeiros bytes. Para escrever e ler usa-se o **fflate** (0.8.x, cerca de 8 KB gzip, com Workers; já vem no three: `examples/jsm/libs/fflate.module.js`).

```
Casa T2 — proposta.skretch
├── mimetype                 application/vnd.skretchdown.project+zip  (stored, 1.ª entrada)
├── manifest.json            ver abaixo
├── model.json               modelo atual (v, e, f, g, defs, inst, elems, underlays, meta)
├── settings.json            definições do projeto (paredes, rodapé, unidades, estilo de render, cenas)
├── thumb.webp               512×384 (+ thumb.png 256×192 para leitores sem WebP)
├── assets/
│   ├── underlay-1.jpg       planta de fundo calibrada
│   ├── tex/<sha256>.webp    texturas próprias (as dos pacotes vão por referência)
│   └── models/<sha256>.glb  componentes importados
└── versions/                opcional
    ├── index.json           [{vid, t, kind, name, note, stats}]
    └── <vid>.json.gz
```

```json
{
  "format": "skretch", "container": 1, "schema": 4,
  "app": {"name": "Skretch Down", "version": "0.5.1", "minReader": "0.4.0"},
  "id": "7f1c…", "name": "Casa T2 — proposta", "created": "2026-12-20T09:30:00Z", "modified": "2026-12-26T18:40:00Z",
  "units": "m", "stats": {"area": 63.2, "rooms": 4, "objects": 24, "walls": 11},
  "texturePacks": [{"id": "esquadro-base", "version": 2}],
  "files": [{"path": "model.json", "size": 812331, "sha256": "…"}, …]
}
```

### 5.2 Versões do formato e migrações
- Há **2 números**: `container` (estrutura do ZIP) e `schema` (forma do modelo). Hoje `meta.version = 3`; com `m.elems` (`funcionalidades.md`, R1) passa a 4.
- `migrations = {3: m => …, 4: m => …}` são funções **puras e encadeadas**, aplicadas por ordem até ao `schema` atual. Cada uma tem *fixtures* de entrada e saída em `tests/files/`.
- **Ficheiro mais novo do que a app** (`schema` > suportado ou `minReader` > versão): «Este projeto foi feito numa versão mais recente. *Atualizar a app*» → `SkretchPlatform.checkForUpdate()`. Nunca se abre «meio-lido».
- **Ficheiro antigo:** migra **na cópia importada**. O original, em Transferências ou no WhatsApp, nunca é tocado.
- **Compatibilidade para trás:** importar continua a aceitar o `.json` antigo (o «Copiar projeto»).

### 5.3 Ler ficheiros de fora em segurança (vêm do WhatsApp ou do email)
- Limites:
  - ZIP com menos de 500 entradas e até 300 MB descomprimidos (proteção contra *zip bombs*);
  - recusar caminhos com `..` ou absolutos;
  - `model.json` até 100 MB.
- Verificar o `sha256` de cada ficheiro do manifesto. Validar o modelo (índices, números finitos, tamanhos de arrays) **antes** de entrar na cena.
- Mostrar os nomes com `textContent`, nunca com `innerHTML`. Não executar nada do ficheiro.
- O resumo do diálogo de importação (`shots/partilha.png`) vem **só** do `manifest.json` + `thumb.webp`, sem carregar o modelo, para ser instantâneo. Na importação a sério valida-se tudo.

### 5.4 Opções ao exportar `.skretch`
- Incluir versões: **só nomeadas** (por omissão) · todas · nenhuma.
- Incluir texturas dos pacotes: **não** (por omissão; quem recebe descarrega o pacote) · sim (ficheiro autónomo, maior).
- O tamanho estimado aparece ao vivo no cartão, como em `exportar.png`.

---

## 6. Abrir, partilhar e receber no Android

### 6.1 Os 6 caminhos de entrada e saída

| Caminho | Como | Plugin |
|---|---|---|
| **Abrir ficheiro** (botão Importar e «Abrir ficheiro» no Novo projeto) | Seletor do sistema (SAF, `ACTION_OPEN_DOCUMENT`): Transferências, Drive, cartão, pen USB-C | `@capawesome/capacitor-file-picker` 7.2.0: `pickFiles({types, limit})`. Lê-se com `fetch(file.webPath)` → `Blob`. O `readData` carrega o ficheiro inteiro em Base64 e pode rebentar a memória ([README](https://unpkg.com/@capawesome/capacitor-file-picker@7.2.0/README.md)) |
| **«Abrir com Skretch Down»** (gestor de ficheiros, anexo do Gmail) | `ACTION_VIEW` com URI `content://` | `@capacitor/app` (já instalado): `getLaunchUrl()` no arranque a frio e `appUrlOpen` com a app aberta. O `AppPlugin` trata `ACTION_VIEW` (verificado no código 7.1.2). Leitura: `Filesystem.readFile` aceita `content://` em leitura (a escrita em `content://` dá `NotSupportedForContentScheme`, verificado no 7.1.9) |
| **Receber partilha** (WhatsApp → Partilhar → Skretch Down) | `ACTION_SEND` / `SEND_MULTIPLE` com `EXTRA_STREAM` | **Plugin local `SkretchFiles`** (recomendado) ou `send-intent` 7.0.0 |
| **Partilhar** (WhatsApp, Gmail, Drive, Quick Share, Nearby) | Ficheiro em `Directory.Cache/share/` → folha de partilha | `@capacitor/share` 7.0.4: `Share.share({files:[uri], title})`. O `FileProvider` já existe (`cache-path` em `file_paths.xml`) |
| **Guardar em…** (escolher a pasta e o nome) | `ACTION_CREATE_DOCUMENT` | **Plugin local** (não há nenhum plugin Capacitor 7 mantido que faça «guardar como») |
| **Arrastar e largar no DeX / multi-janela** | `View.OnDragListener` no WebView → `requestDragAndDropPermissions(event)` → copiar | **Plugin local**. A origem tem de usar `DRAG_FLAG_GLOBAL` (o gestor de ficheiros da Samsung usa). O destino lê `clipData` e pede permissão imediatamente antes de usar ([Android](https://developer.android.com/develop/ui/views/touch-and-input/drag-drop/multi-window)) |

### 6.2 Plugin local `SkretchFiles`: porquê e o quê
- O `send-intent` precisa de uma **segunda Activity** (`SendIntentActivity`). O próprio README avisa que, se não se fizer `finish()`, ficam «two instances running» e o *intent* pode repetir-se ([send-intent](https://github.com/supernotes/send-intent)). Com a `MainActivity` em `singleTask` (que já temos) e um plugin local, há uma só WebView, um só escritor do IndexedDB e nenhuma dependência de terceiros.
- **Ficheiros:** `android/app/src/main/java/pt/rezyto/skretchdown/SkretchFilesPlugin.java` (cerca de 300 linhas), registado em `MainActivity` (`registerPlugin(SkretchFilesPlugin.class)` antes de `super.onCreate`). Em JS: `Capacitor.registerPlugin('SkretchFiles')`.
- **API:**
  - `getPending()` → `[{path, name, mime, size, source}]` mais o evento `received` (em `handleOnNewIntent`). Trata `VIEW`, `SEND` e `SEND_MULTIPLE`.
    - **Copia logo** o *stream* para `cache/inbox/`, porque a permissão do URI é temporária.
    - Lê o nome com `OpenableColumns.DISPLAY_NAME`.
    - `source` = `getReferrer()` (por exemplo, `com.whatsapp` → «Recebido pelo WhatsApp»).
  - `saveAs({sourcePath, name, mime})` → `ACTION_CREATE_DOCUMENT` → copia → `{uri, name}`.
  - `pickBackupFolder()` → `ACTION_OPEN_DOCUMENT_TREE` + `takePersistableUriPermission` → `{treeUri, label}`.
  - `writeToFolder({treeUri, sourcePath, name})` → escreve `name.tmp` com `DocumentFile`, faz `DocumentsContract.renameDocument` e guarda as últimas 3 cópias.
  - Arrastar e largar: evento `dropped` com `{files, x, y}`. Um GLB largado sobre a cena fica nesse ponto; um `.skretch` abre o diálogo.
- **Processamento em JS:** um só `Inbox.handle(file)`. Vê os primeiros bytes (`PK` + `mimetype`) e a extensão e encaminha:
  - `.skretch` / `.zip` → diálogo de importação (`shots/partilha.png`);
  - `.glb` / `.gltf` / `.obj` / `.stl` / `.dae` → «Inserir como componente no projeto aberto» ou «Projeto novo»;
  - imagem ou PDF → «Usar como planta de fundo»;
  - `.json` → projeto antigo.
  - Mais nada: «Este ficheiro não é um projeto do Skretch Down».

### 6.3 Diálogo de importação (`shots/partilha.png`)
- Origem: «Recebido pelo WhatsApp · agora».
- Cartão com a miniatura do ficheiro, o nome, o tamanho, o formato e a versão da app que o criou, e o selo «Ficheiro verificado» (manifesto e SHA-256 corretos).
- Estatísticas: área, divisões, objetos e versões.
- **Conflito** (mesmo `id` ou nome): «Importar como projeto novo» (por omissão, «(2)») ou «Substituir o meu». A segunda opção guarda o atual numa versão de segurança.
- Botões «Cancelar» / **«Importar e abrir»**.
- Se o `schema` for mais novo do que a app: o selo passa a laranja («Precisa da versão 0.6») e aparece o botão «Atualizar a app».

### 6.4 Alterações ao `AndroidManifest.xml` (obrigam a APK novo)
```xml
<application … android:allowBackup="true"
    android:fullBackupContent="@xml/backup_rules"
    android:dataExtractionRules="@xml/data_extraction_rules">
  <activity android:name=".MainActivity" android:launchMode="singleTask" …>
    <!-- (LAUNCHER existente) -->

    <!-- Abrir com: por tipo (sem scheme → content: e file: assumidos) -->
    <intent-filter>
      <action android:name="android.intent.action.VIEW"/>
      <category android:name="android.intent.category.DEFAULT"/>
      <data android:mimeType="application/vnd.skretchdown.project+zip"/>
      <data android:mimeType="application/zip"/>
      <data android:mimeType="application/octet-stream"/>
      <data android:mimeType="model/gltf-binary"/>
      <data android:mimeType="model/gltf+json"/>
      <data android:mimeType="model/obj"/>
      <data android:mimeType="model/stl"/>
    </intent-filter>
    <!-- Abrir com: por extensão, quando o fornecedor mostra o caminho (sem backtracking → variantes) -->
    <intent-filter>
      <action android:name="android.intent.action.VIEW"/>
      <category android:name="android.intent.category.DEFAULT"/>
      <data android:scheme="content" android:host="*" android:mimeType="*/*"/>
      <data android:scheme="file"/>
      <data android:pathPattern=".*\\.skretch"/>
      <data android:pathPattern=".*\\..*\\.skretch"/>
      <data android:pathPattern=".*\\..*\\..*\\.skretch"/>
    </intent-filter>
    <!-- Receber partilha -->
    <intent-filter>
      <action android:name="android.intent.action.SEND"/>
      <action android:name="android.intent.action.SEND_MULTIPLE"/>
      <category android:name="android.intent.category.DEFAULT"/>
      <data android:mimeType="application/octet-stream"/>
      <data android:mimeType="application/zip"/>
      <data android:mimeType="application/vnd.skretchdown.project+zip"/>
      <data android:mimeType="model/gltf-binary"/>
      <data android:mimeType="application/pdf"/>
      <data android:mimeType="image/*"/>
    </intent-filter>
  </activity>
</application>
```
Notas da documentação de [`<data>`](https://developer.android.com/guide/topics/manifest/data-element):
- os atributos de caminho só contam com `scheme` **e** `host`;
- o `pathPattern` não faz *backtracking*, daí as variantes para nomes com pontos;
- um `mimeType` sem `scheme` assume `content:` e `file:`;
- a comparação de tipos MIME distingue maiúsculas (usar minúsculas).

Na receção, o Android pede validação do tipo e do tamanho e trabalho pesado fora da thread principal, e desaconselha `*/*` ([receive](https://developer.android.com/training/sharing/receive)).

**Ponto fraco conhecido:** o WhatsApp e muitos clientes de email enviam ficheiros desconhecidos como `application/octet-stream`. Para aparecermos em «Abrir com» é preciso aceitar esse tipo, e a app aparece também para outros ficheiros binários. Mitigação: o `Inbox` deteta o conteúdo pelos bytes e recusa com uma frase clara. Muitas apps fazem o mesmo.

**Permissões novas: nenhuma.** O SAF e a partilha não precisam de `READ_EXTERNAL_STORAGE`. O README do *file-picker* só a pede para ler caminhos externos diretos ou EXIF não editado ([README](https://unpkg.com/@capawesome/capacitor-file-picker@7.2.0/README.md)).

---

## 7. Exportação e importação, por prioridade

O three r128 que já vem com a app inclui `GLTFExporter`, `OBJExporter`, `STLExporter`, `ColladaExporter`, `USDZExporter` e `PLYExporter`, e os *loaders* `GLTFLoader`, `OBJLoader`/`MTLLoader`, `STLLoader`, `ColladaLoader` e `SVGLoader` (`node_modules/three/examples/js/`). Carregam-se **só quando são precisos** (`<script>` dinâmico), para não aumentar o arranque.

### 7.1 Exportar

| Prio | Formato | Para quê | Como | Esforço |
|---|---|---|---|---|
| **P0** | **`.skretch`** | Cópia, outro telemóvel, enviar a alguém com a app | §5 (fflate) | M |
| **P0** | **PNG/JPG da vista** | WhatsApp, cliente, redes sociais | Render a 2–4× (`setPixelRatio`, `WebGLRenderTarget` em blocos acima de 4096 px), fundo opcional transparente, marca d'água desligável. Mais tarde, o modo «Fotografia» (`3d-realista.md`) | S |
| **P0** | **GLB** (glTF binário) | Blender, visualizadores, RA no Android (Scene Viewer), web | `GLTFExporter` `{binary:true}`. Y para cima e metros, como o glTF. As instâncias exportam-se como nós com a malha partilhada; materiais PBR | S |
| **P0** | **OBJ + MTL** (já existe, só texto) | SketchUp (desktop), 3ds Max, quase tudo | Passa a ficheiros: zip com `.obj` + `.mtl` + texturas, com grupos por objeto e materiais por cor | S |
| **P1** | **PDF da planta à escala** (1:50 / 1:100, A4/A3) | Câmara municipal, obra, empreiteiro | Escritor de PDF vetorial próprio. Exemplo: 1 m a 1:100 = 10 mm = 28,346 pt, exatamente. Paredes cortadas e preenchidas, vãos com arcos, cotas automáticas, áreas por divisão, escala gráfica, norte e carimbo (projeto, morada, data, escala). A Inter vai embutida em subconjunto. Depende do motor 2D (`funcionalidades.md` v0.7); antes disso faz-se um corte a 1,0 m das faces. **Testar medindo à régua** (erro < 0,5 %) | L |
| **P1** | **SVG da planta** | Editar no Illustrator/Inkscape, web | O mesmo gerador 2D do PDF, com `viewBox` em mm | S (depois do PDF) |
| **P1** | **STL** | Maqueta impressa em 3D | `STLExporter` binário. Opção «Escala da maqueta 1:100» → mm e espessura mínima de parede (avisar abaixo de 0,8 mm impressos) | S |
| **P1** | **DAE** (Collada) | SketchUp no PC e no iPad (importam DAE com cores; o SketchUp Web só o faz pago) | `ColladaExporter`. Nomes de materiais legíveis | S |
| **P2** | **DXF 2D** | Arquiteto em AutoCAD | Escritor R12 ASCII próprio: `LINE`, `LWPOLYLINE`, `ARC`, `TEXT`, `DIMENSION` como linhas e texto, camadas `PAREDES`, `VAOS`, `MOBILIARIO`, `COTAS`, `AREAS`, `$INSUNITS=6` (metros). O magicplan exporta DXF **sem cotas** ([formats](https://help.magicplan.app/export-formats)), e nós queremos as cotas | M |
| **P2** | **CSV** (áreas, quantidades) | Orçamentos | A partir dos `stats` e de `m.elems` | S |
| **P2** | **USDZ** | Clientes com iPhone (RA) | `USDZExporter` | S |
| **P3** | **IFC (mínimo)** | BIM, arquitetos e engenheiros | **Viável depois de `m.elems`**: escritor STEP IFC4 em JS (cerca de 700 linhas, sem o WASM do `web-ifc`): `IfcProject` → `IfcSite` → `IfcBuilding` → `IfcBuildingStorey`, `IfcWall` extrudida a partir do eixo e da espessura, `IfcOpeningElement` + `IfcRelVoidsElement`, `IfcDoor`/`IfcWindow`, `IfcSpace` por divisão e mobília como `IfcFurnishingElement` com `IfcTriangulatedFaceSet`. Validar no BIMcollab/IfcOpenShell. O magicplan e o Morpholio (Ultra) já oferecem IFC ([magicplan](https://help.magicplan.app/export-formats), [Trace](https://apps.apple.com/us/app/-/id547274918)) | L |

**Interface** (`shots/exportar.png`):
- Cartões de formato agrupados (Projeto · Modelo 3D · Planta 2D · Imagem), cada um com extensão, para quê e tamanho estimado.
- O formato escolhido abre as suas opções no próprio cartão (papel, escala, cotas, mobília).
- Rodapé: **Guardar em…** (SAF) e **Partilhar…** (azul).
- Lembra os últimos formatos usados, à maneira dos botões guardados do magicplan e do «Quick Export to Favorite Formats» do Shapr3D.
- Funciona também em lote, a partir da seleção múltipla da galeria.

### 7.2 Importar

| Prio | Formato | Entra como | Notas |
|---|---|---|---|
| **P0** | `.skretch`, `.json` (antigo) | Projeto | §5–§6 |
| **P1** | **Imagem / PDF** | Planta de fundo calibrada (§3.3) | O PDF usa `pdf.js` a pedido; 1 página, rasterizada |
| **P1** | **GLB / glTF** | **Componente** (`defs` do tipo `mesh` com o GLB em `assets/`, colocado como `inst`) | `GLTFLoader`. **Deteção de unidades**: se a caixa tiver mais de 50 m → «Parece estar em centímetros. Converter?». Pré-visualização antes de colocar. Limite de 200 mil triângulos (com aviso) |
| **P1** | **OBJ + MTL** | Componente | `OBJLoader` + `MTLLoader`. Seleção múltipla (`.obj` + `.mtl` + texturas) ou zip |
| **P2** | **STL** | Componente (uma cor) | `STLLoader` |
| **P2** | **DAE** | Componente | `ColladaLoader` (é o que o 3D Warehouse dá mais vezes) |
| **P2** | **DXF 2D** | Guias ou planta de fundo vetorial | Só `LINE`, `LWPOLYLINE`, `ARC`, `CIRCLE` e `TEXT`; unidades de `$INSUNITS` (`funcionalidades.md`, R12) |
| ✗ | **SKP** | — | Formato proprietário: só o SDK C da Trimble, com licença própria e sem versão web; ler `.skp` não compensa. Mensagem: «No SketchUp, exporta em DAE ou OBJ» |

---

## 8. Cópias de segurança (sem servidor)

São 3 camadas, da mais automática à mais manual. **Não há conta nem servidor**, e os projetos nunca saem do telemóvel sem uma ação do utilizador ou do sistema Android.

### 8.1 Cópia automática do Android (Google), quase grátis
- O manifesto já tem `allowBackup="true"`. A Cópia automática guarda **até 25 MB por app** numa pasta privada do Drive do utilizador, que **não conta para a quota**. Funciona assim ([Android](https://developer.android.com/identity/data/autobackup)):
  - corre de 24 em 24 h, com o aparelho parado e em Wi-Fi;
  - é cifrada ponta a ponta (com o PIN) no Android 9+;
  - **é reposta ao reinstalar**;
  - inclui a transferência para um telemóvel novo (secção `<device-transfer>`).
- Por omissão inclui `getFilesDir()` e `getDir()`, portanto também a pasta da WebView, que tem caches e pode passar dos 25 MB. **Acima de 25 MB a cópia não se faz** ([Android](https://developer.android.com/identity/data/autobackup)).
- **Regras** (`res/xml/data_extraction_rules.xml` + `backup_rules.xml` para o Android ≤ 11):
  - incluir `domain="file" path="projects/"`, o espelho `.skretch` (§4.1) com a cabeça de cada projeto, sem versões e sem texturas de pacote;
  - excluir `domain="root" path="app_webview/"`, os pacotes do *updater* e `cache/`.
- Na app: «Cópia do Google: incluída (12,4 MB de 25 MB)». Acima de 22 MB aparece um aviso e a sugestão da pasta de cópia (8.2).
- **Limite honesto:** a app não sabe se a cópia do Google está ligada no aparelho. Por isso apresenta-se como «ajuda» e não como garantia.

### 8.2 Pasta de cópia escolhida (SAF, automática)
- Definições › Cópias de segurança › **Pasta de cópia**. Usa `pickBackupFolder()` com permissão persistente: Documentos, cartão SD, pen USB-C ou um fornecedor que aceite árvores.
- **O Google Drive pode não oferecer «escolher pasta»** no seletor de árvores: confirmar no S24. Nesse caso, o caminho do Drive é o 8.3.
- **Quando:** ao sair de um projeto alterado (com 2 min de atraso) e 1 vez por dia.
- **Como:** `Nome do projeto.skretch` (tmp + rename), mantendo `Nome — 2026-12-27.skretch` e mais 2 cópias anteriores.
- Estado: «Última cópia: hoje, 14:31 · 9 projetos · Pasta: Documentos/Skretch Down».

### 8.3 «Exportar tudo» e «Restaurar cópia»
- **Exportar tudo:** cria `Skretch Down — cópia 2026-12-28.zip`, com um `.skretch` por projeto + `index.json` (pastas, favoritos, definições da app), e abre a **folha de partilha** (→ «Guardar no Drive», Gmail, Quick Share para o PC) ou **Guardar em…**.
- **Restaurar cópia:** lê o zip e mostra a lista com caixas de escolha.
  - Conflito por `id`: «Manter os dois» (por omissão) ou «Substituir» (com versão de segurança).
  - Nunca apaga projetos que não estejam no zip.

### 8.4 Lembretes
- Aviso na galeria (`shots/galeria.png`) **só** se houver projetos alterados desde a última cópia **e** a última cópia tiver mais de N dias. N pode ser 7, 14 ou 30 dias, ou Nunca; por omissão são 7.
- Ação direta: «Copiar agora», que faz a pasta de cópia se existir e, se não, o «Exportar tudo».
- **Momentos fortes:**
  - **antes de instalar um APK novo** (a janela de atualização ganha «Exportar tudo primeiro»);
  - depois de uma sessão longa (mais de 2 h num projeto), uma vez;
  - quando a quota passa dos 80 %.
- Sem notificações do sistema na v0.4. Pode haver uma notificação local mais tarde (`@capacitor/local-notifications`).

---

## 9. Plugins nativos, APK novo e `minNative`

### 9.1 Plugins (linha Capacitor 7; o npm já vai no Capacitor 9, por isso **fixar as versões 7.x**)

| Pacote | Versão | Estado | Para quê |
|---|---|---|---|
| `@capacitor/filesystem` | 7.1.9 | **já instalado** | Espelho `Directory.Data/projects`, cache de partilha, leitura de `content://` |
| `@capacitor/app` | 7.1.2 | **já instalado** | `getLaunchUrl`/`appUrlOpen` (Abrir com), `pause` (gravar), botão Voltar |
| `@capacitor/share` | 7.0.4 | **novo** | Folha de partilha com ficheiros |
| `@capawesome/capacitor-file-picker` | 7.2.0 | **novo** | Seletor SAF (vários ficheiros, filtro por tipo) |
| `SkretchFiles` (local, Java) | — | **novo** | Receber `SEND`, Guardar em…, pasta de cópia persistente, arrastar e largar |
| `@capacitor/haptics` | 7.0.5 | novo (UI) | Vibração (pedida em `auditoria-e-design.md`) |
| `@capacitor/camera` | 7.x | opcional (M) | Fotografar uma planta em papel |
| `send-intent` | 7.0.0 | alternativa | Só se não se fizer o plugin local |

O `file-picker` 7.2.0 usa `$androidxActivityVersion` (por omissão 1.13.0). O projeto define 1.9.2 em `variables.gradle`: **confirmar no build do CI** e, se o Gradle reclamar, subir para a 1.10.x.

### 9.2 Plano do APK 0.4.0 (`--native`)
1. `npm i @capacitor/share@7.0.4 @capawesome/capacitor-file-picker@7.2.0 @capacitor/haptics@7.0.5` (fixar exatamente) e `npx cap sync android`.
2. Criar `SkretchFilesPlugin.java` e registá-lo na `MainActivity`.
3. Fazer as alterações ao manifesto (§6.4) e criar `res/xml/data_extraction_rules.xml` + `backup_rules.xml`.
4. `node scripts/bump.mjs minor "Projetos, partilha e cópias de segurança" --native` → `version 0.4.0`, **`minNative 0.4.0`**.
5. **O código web deteta o que existe** (`Capacitor.isPluginAvailable('Share')`, `'SkretchFiles'`) e cai para alternativas:
   - `<input type=file>` para abrir;
   - `Filesystem.writeFile` em `Directory.Documents/Skretch Down/` para exportar (a validar no Android 14);
   - «Copiar» como último recurso.
   - Assim a fase S sai **por OTA** (sem APK), e o APK só acrescenta capacidades.
6. **Teste no S24 Ultra:**
   - partilhar um `.skretch` pelo WhatsApp, de outro telemóvel para este;
   - «Abrir com» no Meus Ficheiros da Samsung e no Gmail;
   - arrastar do Meus Ficheiros no DeX;
   - Guardar em… no Drive e em Transferências;
   - desinstalar e reinstalar com a Cópia do Google ligada (`adb shell bmgr backupnow pt.rezyto.skretchdown` para forçar);
   - recuo do OTA com a migração feita.
7. Release e o fluxo de «APK novo» que já existe (`PLATFORM.md`). A janela de atualização passa a oferecer **«Exportar tudo primeiro»**.

---

## 10. Metadados do projeto vs definições da app

| Do **projeto** (vão no `.skretch` → `settings.json` / `manifest.json`) | Da **app** (ficam no aparelho, `skretch.settings`) |
|---|---|
| Nome, morada, cliente, notas, etiquetas, pasta, favorito | Tema (claro/escuro/auto), interface Normal/Minimal, densidade, nomes das ferramentas |
| Unidades (m/cm/mm), casas decimais | Sensibilidade de toque, deslocar e zoom; S Pen; palma; vibração |
| **Parede por omissão** (altura, espessura, alinhamento), **rodapé** (altura, espessura) | Galeria: ordenação, grelha ou lista, filtro |
| Pisos (cotas e pé-direito), norte, localização (para o sol) | Pasta de cópia, frequência dos lembretes, Cópia do Google |
| Estilo de render, cenas guardadas, camadas e etiquetas visíveis | Formatos de exportação favoritos e as últimas opções do PDF |
| Escala e papel da planta, carimbo (autor, desenho nº, revisão) | Qualidade 3D (bateria/normal/alta), pacotes de texturas descarregados |
| Estatísticas automáticas (área, divisões, objetos), versão da app e `schema` | «Valores por omissão para projetos novos» (copiados para cada projeto ao criá-lo) |

- **Nas Definições:** quando há um projeto aberto, aparecem duas secções, **«Este projeto»** e **«App»**.
- As 5 chaves de parede e rodapé de hoje (`wallHeight`, `wallThickness`, `wallAlign`, `skirtHeight`, `skirtThickness`) passam a ser do projeto. A migração copia-as para «O meu projeto» e também para «Valores por omissão para projetos novos».
- O ecrã «Detalhes do projeto» (no menu do projeto) edita os campos da coluna da esquerda.

---

## 11. Plano por fases

### S: 1 a 2 semanas, **só OTA** (sem APK, `minNative` 0.3.0)
1. `src/platform/store.js` (IndexedDB) + **migração segura** (§4.5) + espelho de compatibilidade em `localStorage` + testes com fixtures e falhas simuladas.
2. Gravação automática com *debounce* e gravação na pausa, estado real no topo, nome do projeto no topo.
3. **Galeria**: Continuar, grelha, pesquisa, ordenar, Novo projeto (Vazio, Divisão com medidas), Renomear, Duplicar, Apagar → Reciclagem 30 dias, miniaturas renderizadas.
4. **`.skretch` v1** (fflate): exportar para `Documents/Skretch Down/` (ou descarregar no browser) e importar por `<input type=file>` (aceita `.skretch`, `.zip`, `.json`).
5. Exportar **PNG** e **GLB**, e o **OBJ+MTL** como ficheiro. Sai do menu a caixa de colar JSON (passa para «Importar texto antigo», em «Mais»).
6. Versões **automáticas e de segurança** gravadas, para já sem ecrã. Assim o histórico já existe quando chegar a interface.

### M: 3 a 5 semanas, **APK 0.4.0** (`minNative` 0.4.0)
1. Plugins + `SkretchFiles` + manifesto + regras de cópia (§9).
2. **Abrir com**, **receber partilha** com diálogo (`partilha.png`), **Partilhar**, **Guardar em…**, arrastar e largar no DeX.
3. **Ecrã de versões** (`historico.png`): nomear, restaurar sem destruir, abrir cópia, diferenças.
4. **Pastas**, Favoritos, seleção múltipla e menu do projeto completo (`menu-projeto.png`), Detalhes do projeto, definições do projeto vs da app.
5. **Folha Exportar** (`exportar.png`) + STL + DAE. Importar **GLB/OBJ/STL como componentes**.
6. **Cópias**: Exportar tudo / Restaurar, pasta de cópia, lembretes, estado da Cópia do Google.
7. Modelos **T1/T2/T3** e **planta de fundo de imagem** calibrada por 2 pontos.

### L: 2 a 3 meses (junto com a v0.7 «Desenhos» de `funcionalidades.md`)
1. **PDF e SVG da planta à escala** com cotas e carimbo; **DXF 2D**; CSV de áreas.
2. Planta de fundo a partir de **PDF** (`pdf.js` em pacote descarregável).
3. Versões por **deltas**, diário de operações (crash < 1 s de perda) e serialização num Worker.
4. **IFC mínimo** (depois de `m.elems`), importar DXF e DAE, exportar USDZ.
5. Exportação em lote e «formatos favoritos»; folha de partilha com pré-visualização da imagem.

---

## 12. Riscos e mitigação

| # | Risco | Mitigação |
|---|---|---|
| 1 | **Perder o desenho atual na migração** | Cópia em bruto em 2 sítios antes de converter; verificação por hash antes de marcar «feito»; nunca apagar as chaves antigas; modo antigo se algo falhar (§4.5) |
| 2 | **Recuo do OTA** para 0.3.x depois de migrar | Espelho de compatibilidade em `skretch.model.v3` durante 2 versões |
| 3 | **Desinstalar ou trocar de APK** (debug ↔ assinado) apaga tudo | 3 camadas de cópia (§8); «Exportar tudo primeiro» na janela de atualização; aviso honesto nas Definições |
| 4 | **Cópia do Google acima de 25 MB** (não se faz) | Regras que só incluem `projects/`; medidor nas Definições; aviso acima de 22 MB |
| 5 | **`application/octet-stream`** faz a app aparecer em «Abrir com» para tudo | Deteção pelo conteúdo e recusa clara; manter os filtros por extensão |
| 6 | **Ficheiros hostis** (zip bomb, caminhos, JSON gigante) | Limites, verificação de SHA-256 e do esquema, `textContent` (§5.3) |
| 7 | **Travões ao gravar** com modelos grandes | *Debounce* + `requestIdleCallback` + reutilizar `snapJ` + Worker acima de 3 MB; deltas na fase L |
| 8 | **Quota do IndexedDB / limpeza da WebView** | `persist()`, `estimate()`, espelho em ficheiros, aviso «Não guardado» que abre o ecrã de espaço |
| 9 | **Versões a ocupar muito** | gzip, retenção por regra, deltas; mostrar o tamanho por projeto e «Apagar versões automáticas» |
| 10 | **Compatibilidade de plugins** (o npm já está no Capacitor 9) | Fixar as versões 7.x exatas; testar `androidxActivityVersion` no CI; o plugin local reduz dependências |
| 11 | **Drive sem «escolher pasta» no SAF** | O caminho do Drive passa a ser «Exportar tudo» → Partilhar → Drive; testar no S24 |
| 12 | **PDF à escala errado** (queixa comum noutras apps) | Testes que medem o PDF (erro < 0,5 %); impressão de teste com régua de 10 cm no carimbo |
| 13 | **Dois escritores** (2 instâncias, ou partilha a abrir outra Activity) | `singleTask` + plugin local (sem segunda Activity) + Web Locks |
| 14 | **Formato a mudar** (`schema` 3 → 4 com `m.elems`) | `container` e `schema` separados, migrações puras com fixtures, `minReader` e «Atualizar a app» |

---

### Fontes principais
- SketchUp iPad: [ficheiros](https://help.sketchup.com/en/sketchup-ipad/working-sketchup-files) · [importar e exportar](https://help.sketchup.com/hu/sketchup-ipad/importing-and-exporting) · SketchUp Web: [ficheiros](https://help.sketchup.com/en/sketchup-web/file-management)
- Shapr3D: [projetos e pastas](https://support.shapr3d.com/hc/en-us/articles/7873939944476)
- Procreate: [tipos de ficheiro](https://help.procreate.com/procreate/handbook/gallery/gallery-file-types) · [organizar](https://help.procreate.com/procreate/handbook/gallery/gallery-organize) · [cópias](https://help.procreate.com/articles/zmppbd-back-up-artwork)
- Planner 5D: [guardar](https://support.planner5d.com/en/articles/15156440-how-to-save-projects) · [exportar](https://support.planner5d.com/en/articles/5876838-exporting-projects) · [CAD](https://support.planner5d.com/en/articles/9582739-export-projects-in-dwg-or-dxf-formats)
- magicplan: [formatos](https://help.magicplan.app/export-formats) · [ficheiros e partilha 9.5](https://help.magicplan.app/files-and-sharing-version-9.5.0-update)
- Morpholio Trace: [App Store](https://apps.apple.com/us/app/-/id547274918)
- Figma: [histórico de versões](https://help.figma.com/hc/en-us/articles/360038006754) · [autosave](https://www.figma.com/blog/behind-the-feature-autosave/)
- Onshape: [versões e histórico](https://cad.onshape.com/help/Content/Document/versions_and_history.htm)
- Android: [receber dados](https://developer.android.com/training/sharing/receive) · [`<data>`](https://developer.android.com/guide/topics/manifest/data-element) · [arrastar entre janelas](https://developer.android.com/develop/ui/views/touch-and-input/drag-drop/multi-window) · [Cópia automática](https://developer.android.com/identity/data/autobackup)
- Web: [quotas e limpeza (MDN)](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) · [armazenamento persistente](https://web.dev/articles/persistent-storage)
- Plugins: [file-picker 7.2.0](https://unpkg.com/@capawesome/capacitor-file-picker@7.2.0/README.md) · [send-intent](https://github.com/supernotes/send-intent) · versões confirmadas no npm a 28-12-2026; código de `@capacitor/app` 7.1.2 e `@capacitor/filesystem` 7.1.9 lido em `node_modules`
