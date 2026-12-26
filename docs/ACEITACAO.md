# Aceitação — Skretch Down (chefe de departamento)

Data: 26/12/2026 · Versão testada: commit `35bb87d` (cópia limpa do `HEAD`), app `0.3.0`. Também corri a bateria no `7cf4631`, antes da correção do R-05. Esses resultados estão em `/home/claude/acceptance/run_7cf4631/`.
Ambiente: Chrome com swiftshader (GPU emulada no CPU), ecrã 412 × 915 (S24 Ultra), caneta e dedos emulados.
Os testes só usam a interface: toques, gestos de caneta e de dedos, e o teclado de medidas da própria app.
O `window.__casa` só serve para ler o modelo. Também serve para pôr a câmara em vistas fixas, como faria quem roda a vista. A navegação por gestos é avaliada à parte, no exame (secção A).

## Veredicto: **APROVADO COM RESERVAS**

No commit `35bb87d`, o produto responde ao essencial do pedido:
- A ferramenta Parede faz a casa de 12 × 12 com 6 toques e medidas.
- A espessura e a altura das paredes mudam nas Definições.
- As janelas e as portas abrem o vão sozinhas, centradas na parede, e as portas chegam ao chão.
- Há mobília de todas as categorias, sempre direita e no chão.
- Há chão por divisão, rodapé com folga nas portas, desfazer e refazer completos, e o projeto fica guardado ao reabrir a app.

No `7cf4631`, mover ou apagar uma janela deixava o buraco na parede (b12 e b13 falhavam). Isso ficou corrigido no `35bb87d` (R-05) e confirmado aqui: o vão acompanha a janela e fecha-se quando ela é apagada.

**A primeira versão (tag `v0.3.0`) está autorizada** assim que estiverem feitos os passos do cliente e do operador (B3). Sem eles não sai nenhum APK. As reservas estão nas prioridades da próxima fase.

## Pedidos do cliente

| # | Pedido | Estado | Provas |
|---|---|---|---|
| 1 | App Android (APK), no GitHub, com versões e atualização automática ao abrir | **Parcial**: pronto no código, mas nunca foi construído | O projeto Capacitor 7 é coerente (`appId pt.rezyto.skretchdown`, minSdk 23, compileSdk 35, Java 21, os plugins compilam com o SDK 35). O `release.yml` corre numa tag `vX.Y.Z` e faz isto: confirma que a tag é igual à versão do `package.json`, corre os testes, gera o `web.zip` com sha256, constrói o APK assinado e publica a release com o APK, o `web.zip`, o `version.json` e uma linha `skretch-meta` nas notas. O `updater.js` lê `releases/latest`. Se houver versão nova, pergunta «Há uma versão nova (x.y.z). Atualizar agora?». Depois aplica o `web.zip` sem reinstalar (capgo, com sha256 e reversão automática) ou descarrega o APK e abre o instalador quando o `minNative` sobe. Testes do atualizador: 53/53. **Não foi possível construir o APK aqui**: o primeiro build Gradle vai ser o do GitHub Actions. O repositório ainda não existe. A app não mostra a versão nem tem um botão «Procurar atualizações». |
| 2 | Parede: desenho a linha de 12 × 12 e fica logo parede com espessura e altura | **Cumprido** (com reservas) | a1: casa 12 × 12 com **6 toques e medidas** (Parede, início, 12, 12, 12, fechar), medidas exatas ao mm, cantos limpos e chão interior de 11,85² m². a3: com espessura 0,20 e altura 3,00 nas Definições, a casa sai com 0,20 × 3,00 exatos, e a dica da ferramenta mostra os valores em uso. a4: parede interior → 2 divisões de 68,44 m². Reservas: a4a, r1, falta um «retângulo de paredes» (`12;12`) e o R-15 (junção chão/parede). |
| 3 | Ao estilo SketchUp: intuitivo, muitas definições e ferramentas | **Parcial** | 14 ferramentas e 12 definições. Tem as ferramentas base do SketchUp e a inferência. Faltam várias ferramentas importantes (ver a tabela SketchUp). |
| 4 | Chão, sofá, mobília, janelas de vários tipos, candeeiros, TV, computador, mesinhas, armários, rodapés, mesas, tudo direito | **Cumprido** (com reservas) | Biblioteca com 61 objetos em 13 categorias, mais 16 materiais de chão. b4: um objeto de cada categoria, todos com a base a y = 0 e rotação de 90° exata. Janelas de 3 tipos e mais (fixa, correr, basculante, batente-2) e portas de 2 tipos (simples, dupla): o vão atravessa a parede, fica centrado na espessura (≤ 0,3 mm) e a porta chega ao chão. b5: cama, roupeiro, armário superior (a 1,45 m), TV e quadro ficam encostados à parede (0,5 mm) e virados para a sala. b7 a b11 passam: rodar 90°, copiar, Medidas, apagar e mover com medida escrita. b12 e b13: mover uma janela leva o vão com ela, e apagá-la fecha o vão (corrigido no `35bb87d`). **Falha:** b6 (os candeeiros de teto ficam a 2,60 m mesmo com o teto a 3 m). |
| 5 | Fácil de navegar e de construir; ângulos e medidas direitos sem mãos perfeitas | **Cumprido** (com reservas) | Exame de interface 40/42 (navegação A1 a A5 toda a passar). Teste cego 16/20. Todas as paredes, objetos e movimentos saíram alinhados aos eixos, com desvio da caneta de cerca de 1,7 px. Reservas: desenhar 12 m a partir da vista inicial pede 4 gestos de zoom e deslocação; r1 (direção antiga presa); a4a (é fácil começar na aresta errada). |
| 6 | Tudo feito e revisto, com revisor e chefe de departamento | **Cumprido** | `docs/REVISAO.md` tem 35 achados (1 crítico corrigido). Este documento e o `acceptance.py` são reproduzíveis. Ainda há achados abertos na revisão (R-14, R-15, R-16, R-22, R-23, entre outros). O R-05 foi corrigido durante a aceitação e confirmado. |

## Resultados dos testes

| Bateria | Resultado |
|---|---|
| Testes unitários (`node scripts/run-tests.mjs`) | 10/10 ficheiros a passar (no `35bb87d`) |
| Exame de interface (`run_exam.py`) | **40/42**. D6 e D7 falham: junção chão/parede com 4 arestas usadas por mais de 2 faces (R-15, já conhecido) |
| Teste cego (`holdout.py`) | **16/20**. H2, H3 e H14 são a mesma junção chão/parede; H13 é 1 aresta com mais de 2 faces num retângulo em cima de outra face |
| Aceitação (`/home/claude/acceptance/acceptance.py`) | **32 passam, 1 falha (b6), 2 riscos, 2 notas** (ver em baixo). No `7cf4631`: 29 passavam e 3 falhavam (b6, b12, b13) |

### Aceitação: detalhe
| Id | Cenário | Resultado |
|---|---|---|
| a0 | As Definições mostram 0,15 m e 2,70 m | PASSA |
| a1 | Casa 12 × 12 com a Parede: 6 toques e medidas (+4 gestos de navegação) | PASSA, medidas exatas |
| a2 | Desfazer a casa deixa o modelo vazio | PASSA |
| a3 | Espessura 0,2 e altura 3 nas Definições → paredes 0,20 × 3,00 | PASSA |
| a4 | Parede interior (começa na aresta interior, 11,8 m) → 2 chãos de 68,44 m² | PASSA |
| a4a | Parede interior começada na aresta exterior (a única visível da vista de sul) | **RISCO**: a parede atravessa a parede existente, não se liga a ela, o chão fica inteiro e não há aviso |
| b (×6) | Janelas fixa, correr, basculante e batente-2; portas simples e dupla | PASSAM: o vão atravessa, a peça fica centrada e a porta chega ao chão |
| b4 | Um objeto de cada categoria (13/13) | PASSA, todos no chão e ortogonais |
| b5 (×5) | Cama, roupeiro, armário superior, TV e quadro encostados à parede | PASSAM, 0,5 mm das costas à parede |
| b6 | Plafonier com teto de 3 m | **FALHA**: fica a 2,60 m, a flutuar |
| b7–b11 | Rodar 90°, copiar, Medidas (largura 2,4), apagar, mover 0,5 m escrito | PASSAM. A cópia sai sempre 0,5 m ao lado e não se escolhe a distância |
| b12 | Mover uma janela 1 m ao longo da parede | PASSA: o vão novo abre e o antigo fecha (no `7cf4631` falhava) |
| b13 | Apagar uma janela | PASSA: o vão fecha-se (no `7cf4631` falhava) |
| c1 | Material de chão diferente em cada divisão (carvalho e mosaico) | PASSA |
| c2 | Rodapé em cada divisão, com folga nas 2 portas e a correr ao longo da parede interior | PASSA. Tocar duas vezes na mesma divisão duplica o rodapé |
| d1 | Desfazer 34× até ficar vazio e refazer 34× → modelo idêntico | PASSA |
| d2 | Recarregar a app mantém tudo | PASSA |
| d3 | Histórico depois de reabrir | NOTA: perde-se |
| e1 | Desempenho com a casa mobilada (25 objetos) | PASSA (nenhum toque passa de 300 ms) |
| f1 | Sobreposições a 412 px e botões com menos de 44 px | PASSA (nenhuma sobreposição; 0 botões pequenos) |
| r1 | Escrever duas medidas seguidas sem mexer a caneta | **RISCO**: o 2.º troço volta para trás, por cima do 1.º |
| z1 | Erros de JavaScript | PASSA: nenhum |

### Desempenho (swiftshader, CPU; um telemóvel com GPU deve ser bem mais rápido)
- Do toque até ao frame seguinte: colocar um objeto **141 ms** (o código da app corre em 17 ms), pior toque da Parede **135 ms**. Nenhuma operação passou dos 300 ms.
- Rodar a vista com a casa mobilada: frame mediano 16,7 ms (60 fps), **p95 100 ms e máximo 133 ms** (há soluços). Tarefas longas entre 115 e 141 ms.
- Causa provável dos soluços: R-14 (`rebuild()` completo e `JSON.parse` do modelo a cada movimento nas pré-visualizações). **Risco médio** com casas maiores no telemóvel. Não é bloqueio, mas é a primeira coisa a medir num aparelho real.

### Nota sobre o trabalho em curso
A meio da aceitação, testei uma versão intermédia por gravar de `openings.js` (início da correção do R-05). Nessa versão, janelas e portas ficaram descentradas 6,75 a 8,75 cm. A versão gravada no `35bb87d` já não tem este problema: todas ficam centradas (desvio 0,0 mm). **Regra para a equipa:** correr `acceptance.py` antes de gravar alterações ao motor ou à colocação de objetos.

## Capturas (`/home/claude/acceptance/shots/`)
`00_arranque` · `a0_definicoes` · `a1_casa_12x12` · `a2_definicoes_alteradas` · `a4a_parede_interior_mal_ligada` · `a4_duas_divisoes` · `b1_fachada_sul` · `b2_fachada_este` · `b3_porta_interior` · `b4_um_de_cada_categoria_cima` · `b4_um_de_cada_categoria_iso` · `b5_encostados_parede` · `b7_objeto_selecionado` · `b9_medidas` · `b12_janela_movida` · `b13_janela_apagada` · `c0_barra_materiais` · `c2_chao_rodape_iso` · `d0_casa_mobilada` · `f1_barra_objeto` · `f3_teclado_medidas` · `f4_biblioteca` · `f5_objeto_parametros` (todas `.png`).

Apreciação visual a 412 px:
- **O aspeto é profissional e coerente.** Tem cores sóbrias com um único acento laranja, ícones de traço uniformes, botões de 44 px ou mais e folhas inferiores ao estilo Android. Os objetos são simples (low-poly), mas reconhecem-se bem na planta e em perspetiva.
- Pormenores a melhorar:
  - Os avisos («Sofá colocado») aparecem por cima da barra do objeto selecionado (`b7`).
  - A barra do objeto ocupa 2 linhas (108 px) e encosta à dica de 2 linhas.
  - As categorias da biblioteca deslizam para o lado sem nenhuma indicação de que há mais.
  - A barra de 14 ferramentas em 2 filas tira 103 px à área de desenho.
  - `c3_rodape_porta_perto` e `d0_interior_olhos` saíram com a vista geral: não consegui pôr a câmara perto. O rodapé foi verificado pela geometria (c2).

## SketchUp: o que existe e o que falta
| Ferramenta ou convenção | Estado |
|---|---|
| Selecionar, Linha, Retângulo, Push/Pull, Mover (com distância escrita), Offset, Fita métrica com guias, Apagar | ✔ |
| Inferência (eixos, pontos, meios, arestas, guias), bloqueio de eixo, caixa de medidas | ✔ (com teclado próprio) |
| Rodar, deslocar e aproximar a vista (gestos), vistas padrão, Ver tudo | ✔ |
| Componentes | ◐ Biblioteca paramétrica, Desagrupar. Não se podem criar componentes próprios a partir de geometria (`K.groupFromFaces` existe no motor, mas não na interface) |
| Balde de tinta com materiais | ◐ Pintar usa cores; as texturas só se aplicam com a ferramenta Chão (que funciona em qualquer face) |
| Rodar com transferidor | ◐ Só 90° e só em objetos; não roda geometria solta |
| Copiar (Mover + Ctrl) e matriz (`x5`, `/5`) | ✘ (só «Copiar» de objeto, a 0,5 m fixos) |
| Cotas (Dimensions) e áreas das divisões | ✘ (estava no plano, Fase D) |
| Esconder, isolar e Tags/camadas (paredes, mobília, cotas) | ✘ (estava no plano, Fase D) |
| Raio X e plano de corte (Section plane) | ✘ |
| Arco, Círculo, Polígono | ✘ |
| Escala (Scale) | ✘ |
| Texto e etiquetas | ✘ |
| Cenas (vistas guardadas) | ✘ |
| Follow Me | ✘ |

**Falta, por ordem de valor para este cliente** (casas e interiores no telemóvel):
1. **Cotas e áreas das divisões**: o cliente pede medidas certas e quer vê-las no desenho.
2. **Copiar e matriz com distância escrita** (objetos e paredes ou geometria): «duplicar», pôr 6 cadeiras ou 3 janelas iguais.
3. **Raio X, esconder paredes ou plano de corte**: ver e mobilar o interior sem estar sempre a rodar a vista.
4. **Rodar com ângulo livre** (com encaixe de 15°) para objetos e geometria.
5. **Tags/camadas** (paredes, mobília, cotas) com ligar e desligar.
6. Cenas (vistas guardadas) para mostrar o projeto.
7. Arco e Círculo (paredes curvas, mesas redondas à medida).
8. Escala, Texto, Follow Me: valor baixo para este uso.

## Bloqueios (corrigir antes da primeira versão)
- ~~B1: R-05, mover ou apagar uma janela ou porta não atualizava o vão~~ → **corrigido no `35bb87d`** e confirmado por b12 e b13.
- ~~B2: versão por gravar que descentrava janelas e portas~~ → **a versão gravada no `35bb87d` está correta**.
- **B3 — Passos do cliente e do operador, sem os quais não sai nenhum APK** (é o único bloqueio que falta):
  1. Criar o repositório **público** `rezyto/skretch-down` e enviar o `main`.
  2. **Entregar ao cliente, por um canal seguro, os ficheiros da chave** (`skretch-down-release.jks` e `GITHUB-SECRETS.txt`). Hoje só existem no espaço de trabalho (`/home/claude/skretch-secrets/`), não no PC do cliente, ao contrário do que diz o `PLATFORM.md`. Em alternativa, o cliente cria uma chave nova seguindo o `PLATFORM.md`.
  3. O cliente cria os **4 segredos** (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Desde o `7cf4631` a release **falha** sem eles.
  4. Enviar a tag `v0.3.0`. O primeiro build Gradle de sempre vai correr aqui: se falhar, ver as notas de `compileSdk` no `PLATFORM.md`.
  5. A primeira instalação é manual (autorizar a instalação a partir do browser).
  6. Nota: com a `v0.3.0` instalada, a pergunta «Atualizar agora?» só aparece a partir da `v0.3.1`. O primeiro teste real da atualização é publicar a `v0.3.1`, de preferência só com mudanças web.

## Prioridades da próxima fase
1. Os achados abertos da revisão que tocam no cliente: R-14 (fluidez com casa mobilada), R-15 (junção chão/parede: exame D6/D7 e teste cego H2, H3, H14), R-23 (aplique e quadro só na parede), R-24 (copiar no eixo do objeto).
2. **Parede mais à prova de erro**:
   - ligar e aparar uma parede nova a uma parede existente (junção em T), venha de que aresta vier (a4a);
   - limpar a direção antiga depois de uma medida escrita (r1);
   - modo «retângulo de paredes» com `12;12` (casa em 3 toques);
   - acompanhar a casa com o zoom enquanto se desenha (hoje são 4 gestos para 12 m).
3. **Cotas e áreas das divisões**, e **copiar ou matriz com distância escrita**.
4. **Raio X, esconder paredes e camadas** para mobilar por dentro.
5. Pormenores do produto:
   - os candeeiros de teto devem acompanhar a altura das paredes (b6);
   - rodapé: não duplicar quando se toca outra vez na mesma divisão;
   - mostrar a versão e um botão «Procurar atualizações» no menu Projeto;
   - os avisos não devem tapar a barra do objeto;
   - indicar que a lista de categorias desliza.
6. Testar num telemóvel real assim que houver APK: S Pen, desempenho e o fluxo de atualização web e APK.
