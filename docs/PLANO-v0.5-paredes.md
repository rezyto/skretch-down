# v0.5 «Paredes inteligentes + Academia»

## Diagnóstico (medido na 0.4.2 com gestos de caneta normais, `tests/ui/novato.py`)
| # | O que a pessoa faz | O que a app faz | Causa |
|---|---|---|---|
| D1 | Arrasta a 1.ª parede, depois arrasta a 2.ª a partir da ponta | A 2.ª perde-se e a ferramenta termina | `down` na ponta = distância 0 = `finish()`. A Linha tem o mesmo erro (`lineTo`) |
| D2 | Arrasta uma parede separada noutro sítio | Fica ligada à anterior por uma parede diagonal que ninguém pediu | `down` junta sempre o ponto à polilinha |
| D3 | Desenha uma parede | Só vê um risco no chão até «Concluir» | pré-visualização 2D |
| D4 | Toca numa parede | Seleciona 1 face de 11, e o menu «Cozinha/Roupeiro/Estante» tapa Mover e os outros botões | seleção por face; `rbWallMenu` por cima da doca |
| D5 | Move a parede 1 m | A parede fica com 1,15 m de espessura e a sala fica igual | só move os vértices da face |
| D6 | Apaga a parede | Só sai a pele de fora | idem |
| D7 | Quer mudar comprimento, altura ou espessura depois | Não há como | a parede não existe no modelo, só faces |

## Contrato: motor `src/kernel/smartwalls.js` (UMD, `K.sw`)
Dados em `m.w` (vai no JSON do projeto, no anular e no `.skretch`):
```js
m.w = { n: {n1: [x, z], …},
        s: {s1: {a:'n1', b:'n2', y:0, h:2.7, t:0.15, al:'center'|'left'|'right', c:'#f4f1ea', mats?:{L,R}}} }
```
Cada face gerada leva `f.w = segId` (e `f.ws = 'L'|'R'|'top'|'bot'|'end'`). Todas as funções devolvem `{ok, reason?, …}` e, se falharem, deixam o modelo igual ao byte.
```js
K.sw.add(m, [x,z], [x,z], {t,h,al,y})   → {ok, seg, segs}  // une nós a < 1 mm, corta em T e em X, funde colineares
K.sw.addPath(m, pts, opts, closed)      → {ok, segs}
K.sw.move(m, segId, d)                  → {ok}  // desloca na perpendicular; vizinhas esticam/encolhem, ângulos mantêm-se
K.sw.moveNode(m, nodeId, [x,z])         → {ok}
K.sw.setLength(m, segId, len, {fixed:'a'|'b', measure:'axis'|'L'|'R'}) → {ok}
K.sw.set(m, segId|ids|'all', {t,h,al,c,mats}) → {ok}
K.sw.remove(m, segId) · K.sw.split(m, segId, dist) → {ok, segs} · K.sw.duplicate(m, segId, d) → {ok, seg}
K.sw.segOfFace(m, fi) · K.sw.info(m, segId) → {a,b,len,lenL,lenR,dir,nL,h,t,openings,corners3}
K.sw.rooms(m)   → [{id, poly, area, perimeter, center, segs, name}]   // m.w.rooms guarda nomes
K.sw.adopt(m)   → {ok, adopted}   // reconhece as paredes de projetos ≤ 0.4.2; o que não reconhecer fica como está
```
Regras: vãos (portas/janelas) guardam a distância ao nó e reabrem-se; móveis encostados acompanham a parede; corridas de cozinha recalculam-se; cor/material do chão e das faces mantêm-se; desenho livre do utilizador nunca é apagado. Uma edição = um passo de anular.

## Uso
- Ferramenta Parede: **cada parede fica feita logo**, em 3D ao vivo. Funciona tocando (ponto a ponto) e arrastando. Carregar na ponta continua; noutro sítio começa outra. Tocar 2× ou «Concluir» termina a corrente; nunca perde o que está feito.
- Selecionar: tocar numa parede seleciona **a parede inteira**; pegas nas pontas, seta ao meio, cotas em que se toca para escrever; segundo toque entra na face (modo desenho livre).
- Mover/Apagar/Copiar atuam na parede inteira.

## Academia
Lições interativas do básico ao avançado, em que é o modelo que confirma cada passo.
