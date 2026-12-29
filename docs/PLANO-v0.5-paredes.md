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
        s: {s1: {a:'n1', b:'n2', y:0, h:2.7, t:0.15, al:'center'|'left'|'right', c:'#f4f1ea', mats?:{L:{c,mat?}, R:{c,mat?}},
                 o?: [{i: instId|null, d: metros do nó a ao início do vão, w, h, sill}],   // portas e janelas
                 g: 'assinatura das faces geradas'}},
        rooms: {r1: {k, c:[x,z], y, name?}},   // identidade e nome das divisões
        q: contador de ids }
```
Cada face gerada leva `f.w = segId` e `f.ws = 'L'|'R'|'top'|'bot'|'end'` (`end` = topos das pontas, degraus, ombreiras, padieiras e peitoris).
O chão gerado de cada divisão leva `f.fr = roomId` (sem `f.w`). Um vão com peça guarda `inst.opening.w = segId`.
Pontos: `[x, z]` ou `[x, y, z]`. Esquerda (`L`) = lado esquerdo de quem vai de `a` para `b`, visto de cima (como em `K.walls`).

Todas as funções que editam devolvem `{ok, reason?, …}` e, se falharem, deixam o modelo igual ao byte. **Nunca alteram `m.w`, `m.inst`,
`m.defs`, faces ou vértices no sítio**: substituem-nos, por isso uma cópia rasa do modelo (o `cloneGeom` da app) chega para pré-visualizar.
```js
K.sw.add(m, p, q, {t,h,al,y,c,snap,force})      → {ok, seg, segs}   // une nós a < 1 mm, corta em T e em X, funde colineares; uma ponta na espessura de outra parede vai até ao eixo dela (snap:false desliga)
K.sw.addPath(m, pts, opts, closed)              → {ok, seg, segs}   // al aceita 'inside'|'outside' em fechadas
K.sw.move(m, segId, d, {force, carry, solo})    → {ok, segs, moved} // d > 0 = para a esquerda. Desloca a parede direita toda (todos os troços na mesma linha); vizinhas esticam/encolhem, ângulos mantêm-se. solo: só este troço, se puder separar-se num cruzamento
K.sw.moveNode(m, nodeId, p, {force, carry, free}) → {ok, node, pos, moved} // ponta encostada a uma parede direita desliza ao longo dela (free: não)
K.sw.setLength(m, segId, len, {fixed:'a'|'b', measure:'axis'|'L'|'R', force, carry}) → {ok, moved} // a parede do outro topo vai atrás
K.sw.set(m, segId|ids|'all', {t,h,al,c,mats}, {force}) → {ok, segs}
K.sw.remove(m, segId|ids, {force}) → {ok, removed?}  // tira também as portas/janelas dela
K.sw.split(m, segId, dist) → {ok, segs, node} · K.sw.duplicate(m, segId, d, opts) → {ok, seg, segs}
K.sw.segOfFace(m, fi) → segId|null
K.sw.info(m, segId) → {id, a:[x,z], b:[x,z], na, nb, len, lenL, lenR, dir:[x,0,z], nL:[x,0,z], y, h, t, al, c, lo, hi, altered, line:[segIds], joinA, joinB,
                       openings:[{inst, d, end, w, h, sill, kind:'porta'|'janela'}], corners3:[8 pontos: aL,aR,bL,bR em baixo e em cima]} | null
K.sw.rooms(m)   → [{id, poly:[[x,z]…], holes, y, area, perimeter, center:[x,z], segs, name}]   // áreas interiores (sem espessura), da maior para a menor. Também edges:[{a,b,virtual?}] e virtual:bool
K.sw.nameRoom(m, roomId, nome) · K.sw.list(m) → [segIds] · K.sw.lineOf(m, segId) → [segIds da mesma parede direita]
K.sw.faceRun(m, fi) → [faces do mesmo lado, seguidas e no mesmo plano]   // pintar ou destacar a parede toda
K.sw.seams(m) → Set(menor*1048576+maior)   // arestas que são só costura entre troços: não desenhar
K.sw.adopt(m)   → {ok, adopted}   // reconhece as paredes de projetos ≤ 0.4.2; o que não reconhecer fica como está
```
Falhas com dados: `{needsConfirm:true, segs}` (parede alterada à mão), `{min}` (comprimento mínimo, vãos), `{minH}` (altura mínima), `{max}` (até onde dá para mover).

Regras:
- **Alterada à mão** (puxar uma face, desenhar por cima, apagar uma face): não se marca nada; `info().altered` compara as faces com a assinatura `g`.
  Uma edição que não mude esse troço mantém as alterações; uma que as perdesse devolve `needsConfirm` e só segue com `{force:true}`.
- Passagens abertas: a ponta solta de uma parede com outra à frente, na mesma linha, desimpedida e a ≤ 1,30 m, separa divisões em `rooms()` com um traço
  `virtual:true` pelo eixo da parede (sem geometria: o chão continua um só; não conta se deixar um recanto < 0,6 m²). Essas partes têm entrada própria em `m.w.rooms` (`{v: id da divisão física, c, y, name?}`).
- Plantas novas (`plans.js`): divisórias contínuas com portas e janelas da Biblioteca e divisões com nome; com paredes abaixo de 2,20 m ficam passagens.
- Vãos: numa parede direita mantêm a distância à ponta mais próxima da parede toda (ao centro continuam ao centro). Se só deslizar uma divisória que lhe
  toca, o vão não sai do sítio (passa para o troço que ficou à volta dele). Não cabendo, `ok:false` com o mínimo.
- Móveis com as costas (ou um lado) a menos de 2 cm da parede acompanham-na, e o que está em cima deles também (`moved` = ids). `carry:false` desliga.
- Cor/material das faces e do chão mantêm-se, com as zonas desenhadas no chão. Quem apagou o chão de uma divisão não o vê voltar.
- Desenho livre do utilizador nunca é apagado. Uma edição = um passo de anular.

## Uso
- Ferramenta Parede: **cada parede fica feita logo**, em 3D ao vivo. Funciona tocando (ponto a ponto) e arrastando. Carregar na ponta continua; noutro sítio começa outra. Tocar 2× ou «Concluir» termina a corrente; nunca perde o que está feito.
- Selecionar: tocar numa parede seleciona **a parede inteira**; pegas nas pontas, seta ao meio, cotas em que se toca para escrever; segundo toque entra na face (modo desenho livre).
- Mover/Apagar/Copiar atuam na parede inteira.

## Academia
Lições interativas do básico ao avançado, em que é o modelo que confirma cada passo.
