# Gate v0.3.2 — Skretch Down

**Veredicto: APROVADO COM RESERVAS**

Âmbito: `git diff 1543aff..HEAD` (v0.3.1 → junção v032-pro + v032-touch + correções do gate). Só atualização web (tudo em `src/`, `minNative` 0.3.0). Sem push e sem subir a versão.

## Regressões reportadas depois da junção

| Item | Resultado no gate | Causa / correção |
|---|---|---|
| Exame E6 (dedo navega, caneta desenha) | Não reproduzido no HEAD 5292c8c em 8 corridas (incl. CPU a 100 % e 3 exames em paralelo). | O teste dependia de um tempo fixo (900 ms) para a inércia parar e desenhava sempre no mesmo píxel. Harness endurecido nas duas cópias: espera a câmara parar (até 3 s), a caneta desenha onde o chão está à vista, e, se falhar, o detalhe diz a ferramenta e o estado. Na app: a inércia deixou de poder disparar com eventos em rajada (dt mínimo 8 ms, velocidade limitada). |
| Aceitação b6 (plafonier a 2,60 m) | Não reproduzido: PASS em 3 corridas (uma com CPU saturado). | `features.js` mantém a correção da v0.3.1 (`ceil` = `S.wallHeight`). A falha vista deve ter vindo de um estado intermédio da junção. |
| Aceitação r1 (4 e 4 sem mexer a caneta) | Não reproduzido: PASS em 3 corridas. | Igual à v0.3.1. |

## Defeitos encontrados e corrigidos pelo gate

1. **Desfazer pendente perdido ou fora de sítio** (toque com 2 dedos espera 300 ms por um 2.º toque): se a caneta pousasse nesse intervalo, o desfazer cancelava o traço novo. Só com dedos, um dedo a desenhar nesse intervalo deixava o desfazer «armado» e ele acontecia mais tarde, num gesto qualquer. Agora o desfazer corre *antes* da operação seguinte. O toque duplo com 2 dedos (ver tudo) continua a funcionar e anula esse desfazer.
2. **`pointercancel` do sistema contava como toque**: um toque com 2 dedos cancelado pelo Android desfazia. Agora um gesto cancelado nunca desfaz, refaz ou ativa ver tudo, e não deixa inércia.
3. **Caixa de seleção dos objetos errada**: o Box3Helper com matriz manual desenhava um cubo de 2 m à volta da origem do objeto (defeito antigo que o novo visual deixou à vista). Corrigido.
4. **Objeto selecionado tapado pelo inspetor** (telemóvel, Normal): a vista desliza uma vez para o mostrar acima do inspetor.
5. «Desagrupar» saía cortado («Desagru…»). Passou a «Separar» (com a dica «Desagrupar»).
6. Fuga de um material da grelha em cada troca de tema/interface. CSS órfão `#fingerBtn` removido.

Commits: `bf0dfb1` (gestos, teste de estados, E6), `d238975` (seleção, inspetor, «Separar»).

## Revisão (pontos verificados)

- Máquina de estados: sem estados presos depois de Voltar, `pointercancel`, teclado aberto ou lupa. A lupa esconde-se ao cancelar. O 2.º dedo repõe o modelo, o histórico e a seleção byte a byte (touch-nav T4 e gate S5).
- Definições: as da v0.3.1 (`skretch.settings` com `theme` auto/light/dark e `orbit`) são lidas tal como estão. Os campos novos vêm de DEF_SET. Repor mantém a interface e o tema.
- O tema muda ao vivo, incluindo as cores 3D (fundo, grelha, arestas, seleção). Normal↔Minimal ao vivo. Em 20 trocas: 0 ouvintes novos e 0 erros.
- Não há referências ao botão «Dedo» na interface, no menu nem na ajuda. A janela do atualizador mantém o estilo (usa `--panel/--acc/--ink/--line/--quiet`, que continuam definidos).
- web.zip (simulação do workflow): 19 ficheiros, incluindo `ui/shell.js`. `bump.mjs patch` numa cópia dá 0.3.2 com minNative 0.3.0 e versionCode 302. Com a app 0.3.0 instalada, needsNative = false.
- Consola: sem erros em nenhum teste.

## Números finais (HEAD d238975)

- `node scripts/run-tests.mjs`: 10/10
- `tests/ui/touch-nav.py`: 11/11
- `tests/ui/gate-state.py` (novo): 11/11. No HEAD da junção dava 8/11 (S1, S3 e S4 falhavam).
- Exame: 40/42 em 3 corridas (só D6 e D7, defeito conhecido do motor em C7)
- Aceitação: 32 PASS, só a4a RISCO (conhecido)
- Perf (ui-bench, mediana): push 0,90 ms / face 2,10 / inst 1,40 / órbita 0,20 ms de JS, contra 0,75 / 1,70 / 1,20 / 0,10 na v0.3.1. O render ficou igual ou melhor.
- Capturas: `/home/claude/design-pro/final/01…07` (+ 06b e 08-teclado)

## Reservas

1. O E6 e as falhas b6/r1 não se reproduziram: a causa exata da falha intermitente original fica por provar. O harness agora diz a ferramenta e o estado se voltar a falhar.
2. Com caneta, um toque de dedo em Selecionar não seleciona (navega). É coerente com o modelo «caneta desenha, dedos navegam», mas convém dizê-lo nas notas ou no arranque.
3. JS por movimento +0,1 a 0,4 ms (ganchos por frame do cubo de vistas e do estado). Fica muito abaixo de 16 ms.
4. Ainda por testar num aparelho real: palma e S Pen a pairar num S24 Ultra, e o gesto «Voltar» do Android.
5. D6/D7 (C7) e a4a continuam como na v0.3.1.
