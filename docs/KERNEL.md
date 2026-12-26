# Motor de geometria (src/kernel)

## Ficheiros e ordem de carregamento
```html
<script src="kernel/kernel.js"></script>      <!-- arestas + faces planas (base) -->
<script src="kernel/components.js"></script>  <!-- matrizes, componentes e grupos -->
<script src="kernel/walls.js"></script>       <!-- ferramenta Parede -->
<script src="kernel/openings.js"></script>    <!-- aberturas (portas/janelas) -->
```
Todos estendem `window.Kernel`. Em node, `require('src/kernel/openings.js')` carrega tudo e devolve o mesmo objeto `K`.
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
| `K.openingForInst(m, instId) → {ok, ...}` | Abre o vão de `defs[..].cut` na parede onde a instância encosta |
| `K.faceFrame(m, fi)` · `K.faceAtXZ(m, y, [x,z], up?)` · `K.mergeCoplanar(m, faces)` | Auxiliares |

Os erros vêm como `{ok:false, reason:'texto em pt-PT'}`. Um erro em `cutOpening` deixa o modelo como estava.

### Vão de uma instância (`cut`)
No referencial local da instância o vão é x ∈ [−w/2, w/2], y ∈ [sill, sill + h] (sill = 0 por omissão), no plano das costas z = `box.min.z`.
A origem local fica no chão, por isso uma janela com peitoril de 0,9 m tem a caixilharia em y = 0,9 na sua `geo`.
A parede escolhida é, por esta ordem: a face paralela que coincide com as costas (até 1 mm), a que corta a caixa da instância,
ou a mais próxima até 0,5 m atrás. O centro do vão tem de cair dentro dessa face.

## Paredes: como funciona
Limpa a linha (pontos repetidos e colineares), desvia-a para os dois lados (meia-esquadria, chanfro se o ângulo for menor que ~29°),
desenha o contorno no chão com `addLines` e sobe-o com `pushPull`. Em linhas fechadas o anel sobe e o interior fica como chão.
Paredes novas que tocam ou se sobrepõem a paredes existentes (juntas em T, cruzes, desenhar pelo eixo) juntam-se através da
geometria pegajosa. Os topos e as bases que ficam partidos são unidos numa só face.

## Limitações
- Linhas que voltam para trás sobre si mesmas (180°) e paredes mais grossas que um troço dão erro.
- Ângulos muito agudos no lado de dentro mantêm a meia-esquadria (pode passar além de um troço muito curto).
- O vão é geometria: mover ou apagar a janela não fecha o buraco (usar Desfazer). Um vão tem de caber numa só face de cada lado
  (não pode atravessar uma junta em T nem um canto).
- Paredes de alturas diferentes em T juntam-se bem; paredes que se cruzam com topos a alturas diferentes não foram testadas a fundo.
- O chão interior partilha arestas com a base das paredes (3 faces por aresta). É esperado; os testes de "fechado" excluem o chão.
- Paredes só em planos horizontais (linha no chão ou a um y constante).
