# Motor de geometria (src/kernel)

## Ficheiros e ordem de carregamento
```html
<script src="kernel/kernel.js"></script>      <!-- arestas + faces planas (base) -->
<script src="kernel/components.js"></script>  <!-- matrizes, componentes e grupos -->
<script src="kernel/walls.js"></script>       <!-- ferramenta Parede -->
<script src="kernel/openings.js"></script>    <!-- aberturas (portas/janelas) -->
<script src="kernel/smartwalls.js"></script>  <!-- paredes inteligentes (K.sw) -->
```
Todos estendem `window.Kernel`. Em node, `require('src/kernel/smartwalls.js')` carrega tudo e devolve o mesmo objeto `K`.
Testes: `node tests/kernel/run.js` (inclui os antigos `tests/ktest*.js`).

## Convenções
- Metros. Y para cima. Chão em y = 0 (as paredes usam o y do primeiro ponto).
- Faces: `o` com a regra da mão direita a apontar para fora. O chão interior aponta para cima; a base das paredes aponta para baixo.
- "Esquerda" de uma linha = lado esquerdo de quem a percorre vista de cima: andar para +X tem a esquerda em −Z.
- Matrizes 4×4 coluna-major (`THREE.Matrix4.elements`). `K.M4.rotationY(a)` = `makeRotationY(a)`.
- Referencial de uma face (`K.faceFrame`): `u` horizontal (para a direita, olhando a face de frente), `v` para cima (`K.basis(n)`).
  A origem (u = 0, v = 0) é a ponta esquerda e o ponto mais baixo do contorno exterior da face.

## Modelo v3
`K.create()` → `{v, e, f, g, defs:{}, inst:[], meta:{version:3, units:'m', settings:{}, seq}}`. `K.migrate(m)` atualiza modelos antigos (mantém `f.mat`).
A geometria solta (`v/e/f`) é pegajosa; as instâncias nunca se colam a ela.

## API nova
| Função | Faz |
|---|---|
| `K.M4.{identity, translation, rotationY, scale, multiply(a,b), applyToPoint, applyToDir, invert, getPosition, det3, clean}` | Matrizes |
| `K.defFromGeo(m, {name, cat, geo, params, gen, cut, id?}) → defId` | Cria definição (calcula `box`, gera arestas se faltarem) |
| `K.place(m, defId, T?) → instId` · `K.moveInst(m, id, T)` · `K.removeInst(m, id)` · `K.getInst(m, id)` | Instâncias |
| `K.rotateInst(m, id, quartos=1)` | Roda 90° × quartos em torno do eixo vertical da origem da instância (centro da base). Sem erro acumulado |
| `K.instBox(m, id) → [[min],[max]]` · `K.instGeo(m, id) → {v,e,f}` | Caixa e geometria no mundo |
| `K.explode(m, id)` | Copia para a geometria solta (cola-se: uma base pousada num chão abre-lhe um buraco, como no SketchUp) e apaga a instância |
| `K.groupFromFaces(m, faceIdxs, name) → instId` | Faces soltas → grupo (origem no centro da base da caixa). As arestas partilhadas com outras faces ficam |
| `K.purgeDefs(m)` | Apaga definições sem instâncias |
| `K.walls(m, pts, {thickness=0.15, height=2.7, align, closed, color}) → {ok, faces, floor, outer, inner, reason}` | Paredes. `align`: `center`, `left`, `right` e, só em fechadas, `inside`/`outside` (a linha desenhada é a face exterior/interior) |
| `K.cutOpening(m, faceIdx, {u0, v0, w, h}, depth='through'\|metros) → {ok, through, depth, reason}` | Vão retangular. `'through'` atravessa até à face paralela de trás; um número faz um nicho |
| `K.openingForInst(m, instId, {centre=true}) → {ok, ...}` | Abre o vão de `defs[..].cut` na parede onde a instância encosta, guarda `inst.opening` e centra a caixilharia na espessura da parede |
| `K.closeOpening(m, instId, {T?}) → {ok, closed}` | Fecha o vão desta instância (parede volta a ficar cheia, com as cores). `T`: posição antiga, para instâncias sem registo |
| `K.reopenForInst(m, instId, {T?}) → {ok, closed, opened, reason}` | Fecha e volta a abrir (depois de mover, rodar ou mudar a definição). Se não der para abrir, a parede fica fechada e `ok:false` |
| `K.faceFrame(m, fi)` · `K.faceAtXZ(m, y, [x,z], up?)` · `K.mergeCoplanar(m, faces)` | Auxiliares |

Os erros vêm como `{ok:false, reason:'texto em pt-PT'}`. Um erro em `cutOpening` deixa o modelo como estava.

### Vão de uma instância (`cut`)
No referencial local da instância o vão é x ∈ [−w/2, w/2], y ∈ [sill, sill + h] (sill = 0 por omissão), no plano das costas z = `box.min.z`.
A origem local fica no chão, por isso uma janela com peitoril de 0,9 m tem a caixilharia em y = 0,9 na sua `geo`.
A parede escolhida é, por esta ordem: a face paralela que coincide com as costas (até 1 mm), a face virada para o mesmo lado
que a frente até 0,3 m à frente da caixa (caixilharia metida na espessura), a mais próxima até 0,5 m atrás, ou a face virada
para dentro que corta a caixa. O centro do vão tem de cair dentro dessa face, e o vão só atravessa até à face de trás da própria parede.

### O vão segue a janela (`inst.opening`)
`openingForInst` guarda na instância `opening = {n, front:[4 pontos], back:[4 pontos], depth, pre:[8 bool], c:[{c,mat},{c,mat}]}`
(só números: passa pelo JSON, guardar, desfazer). `closeOpening` tira as faces do vão, tapa a frente, as costas e os lados
sem face (a soleira de uma porta), junta as tampas às faces vizinhas do mesmo plano com a mesma cor (`mergeCoplanar`), apaga as
arestas da caixa que ficaram soltas e tira os cantos que ficaram a meio de uma aresta (se não existiam antes do recorte).
A parede fica com a mesma topologia e área que tinha antes do vão. Se a parede mudou entretanto (vértices dos cantos já não
existem), dá erro e deixa o modelo como estava.

## Paredes: como funciona
Limpa a linha (pontos repetidos e colineares), desvia-a para os dois lados (meia-esquadria, chanfro se o ângulo for menor que ~29°),
desenha o contorno no chão com `addLines` e sobe-o com `pushPull`. Em linhas fechadas o anel sobe e o interior fica como chão.
Paredes novas que tocam ou se sobrepõem a paredes existentes (juntas em T, cruzes, desenhar pelo eixo) juntam-se através da
geometria pegajosa. Os topos e as bases que ficam partidos são unidos numa só face.

## Limitações
- Linhas que voltam para trás sobre si mesmas (180°) e paredes mais grossas que um troço dão erro.
- Ângulos muito agudos no lado de dentro mantêm a meia-esquadria (pode passar além de um troço muito curto).
- Mexer na parede depois de abrir o vão (push/pull, mover vértices) invalida `inst.opening`: fechar dá erro e o buraco fica. Um vão tem de caber numa só face de cada lado
  (não pode atravessar uma junta em T nem um canto).
- Paredes de alturas diferentes em T juntam-se bem; paredes que se cruzam com topos a alturas diferentes não foram testadas a fundo.
- O chão interior partilha arestas com a base das paredes (3 faces por aresta). É esperado; os testes de "fechado" excluem o chão.
- Paredes só em planos horizontais (linha no chão ou a um y constante).

## Paredes inteligentes (`K.sw`)
API e regras: `docs/PLANO-v0.5-paredes.md`. Por dentro (`src/kernel/smartwalls.js`):
1. **Cantos** (`layout`): cada troço é um polígono no chão. Em cada nó as paredes ordenam-se por ângulo; lados vizinhos cruzam-se em meia-esquadria
   (chanfro abaixo de ~29°; degrau quando estão quase em linha com espessuras diferentes). Uma parede mais baixa não corta uma mais alta.
2. **Arranjo plano** (`arrange`): os polígonos e os vãos partem-se uns aos outros; cada célula sabe quem a cobre pelo número de voltas (sem testes de ponto).
3. **Sólido** (`solid`): intervalos cheios por célula → faces por troço e lado. No fim confirma-se que cada aresta tem as faces equilibradas; se não, `ok:false`.
4. **`commit`**: só entram os conjuntos ligados que mudaram; tudo o resto fica. Monta-se à parte e só no fim entra no modelo.
5. **`adopt`**: pares de lados paralelos nos topos → troços; o sólido gerado tem de cobrir exatamente as faces antigas, com as mesmas cores, ou a peça fica como estava.
   Nada chama `adopt` sozinho: é a interface que decide quando. Um projeto que passou por uma versão ≤ 0.4.2 perde as etiquetas; `migrate` guarda o grafo em `m.w.old` e `adopt` religa-o.

`openingForInst`/`closeOpening`/`reopenForInst` usam o grafo quando a face é de uma parede inteligente; se estiver alterada à mão, recortam nas faces como dantes.
`recomputePlane`, `pushPull` e `migrate` levam `f.w`, `f.ws` e `f.fr`.

Limites: bases só horizontais; um vão não atravessa a junta com outra parede; um troço mais curto do que a espessura da parede onde encosta pode ficar sem faces próprias;
pontos a menos de 0,02 mm são colados, por isso em grafos muito confusos uma face pode desviar-se até isso do plano; `K.walls` por cima de paredes inteligentes conta como alteração à mão.
