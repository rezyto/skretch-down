# Skretch Down — contrato entre as partes

Este ficheiro define as fronteiras e as interfaces entre as equipas. Cada uma mexe só nas suas pastas.

## Pastas e donos
| Pasta | Dono | Conteúdo |
|---|---|---|
| `src/kernel/` | Motor | Geometria: `kernel.js` (existe), `components.js`, `walls.js`, `openings.js` |
| `src/library/` | Biblioteca | Objetos paramétricos: mobília, janelas, portas, candeeiros, eletrónica, rodapés, materiais de chão |
| `src/ui/`, `src/index.html` | Integração (Claude principal) | Interface, ferramentas, painéis |
| raiz, `android/`, `.github/`, `scripts/`, `src/platform/`, `src/vendor/` | Plataforma | Capacitor, APK, versões, atualização automática, CI |
| `tests/` | Todos | Testes. Cada equipa junta os seus em `tests/<equipa>/` |

Sem bundler: o código é JavaScript simples (scripts clássicos que se registam em `window`, e também `module.exports` para os testes em node). Unidades em metros. Eixo Y para cima. Eixo vermelho = +X, verde = Z, azul = +Y.

## Modelo (JSON, guardado e versionado)
```
model = {
  v: [[x,y,z]], e: [[a,b]], f: [{o:[vi], h:[[vi]], c:'#hex', mat?:'id'}],  // geometria solta (pegajosa)
  g: [{p, d?}],                                                         // guias
  defs: { [defId]: Def },                                               // definições de componentes
  inst: [Inst],                                                         // instâncias colocadas
  meta: { version: 3, units: 'm', settings: {...} }
}
Def  = { id, name, cat, params?:{}, gen?:'library-id', geo: {v, e, f}, box:[[minx,miny,minz],[maxx,maxy,maxz]], cut?: Cut }
Inst = { id, def, T: [16 números, matriz coluna-major como THREE.Matrix4.elements], name?, c?:'#hex' }
Cut  = { w, h, sill?, depth?:'through' }   // aberturas: recorte retangular na parede onde a instância assenta
```
- A geometria de um componente vive em `defs[id].geo`, em coordenadas locais. A origem fica no centro da base e no chão. A frente olha para +Z e as costas encostam ao plano Z = −profundidade/2.
- A geometria das instâncias não se cola à geometria solta nem a outras instâncias (como os grupos do SketchUp).
- Uma face de `geo` é plana, com `o` virada para fora (regra da mão direita). Pode ter cor `c` ou material `mat`.

## Motor — API (`window.Kernel`, já existente, mais o seguinte)
- `K.defFromGeo(m, {name, cat, geo, params, gen, cut}) -> defId`
- `K.place(m, defId, T) -> instId`, `K.moveInst(m, instId, T)`, `K.removeInst(m, instId)`, `K.explode(m, instId)` (copia a geometria para solta)
- `K.groupFromFaces(m, faceIdxs, name) -> instId` (transforma geometria solta num grupo)
- `K.walls(m, pts, {thickness, height, align:'center'|'left'|'right', closed}) -> {faces}`: paredes a partir de uma linha, com cantos em meia-esquadria. Linha fechada dá parede oca, com o chão interior como face separada.
- `K.cutOpening(m, faceIdx, rect:{u0,v0,w,h}, depth:'through'|number) -> {ok}`: recorta e atravessa a parede (usa addLines + pushPull existentes).
- `K.instBox(m, instId) -> [[min],[max]]` (mundo), `K.pickInst(...)` não é do motor: a escolha com raios é da interface.
- Todos com testes em node em `tests/kernel/`.

## Biblioteca — API (`window.Library`)
```
Library.items: [{ id, name (pt-PT), cat, icon?: svg-string, params: [{key, label, type:'number'|'choice'|'color', default, min?, max?, step?, choices?}], build(params) -> {geo:{v,e,f}, cut?} }]
Library.cats: [{id, name}]       // ex.: sofas, mesas, cadeiras, camas, armarios, cozinha, casa-de-banho, iluminacao, eletronica, janelas, portas, rodapes, decoracao
Library.materials: [{id, name, color, pattern?:'wood'|'tile'|'stone'|'carpet'|'plain', scale}]   // para chão e paredes
Library.skirting(perimeterPts[], {height, thickness}) -> geo   // rodapé ao longo de um contorno
```
- Tudo paramétrico, com medidas reais por omissão (sofá de 3 lugares 2,10 × 0,90 × 0,85 m, mesa 1,60 × 0,90 × 0,75 m, porta 0,80 × 2,00 m...).
- Formas feitas de caixas, cilindros facetados e extrusões. Tudo direito, alinhado aos eixos. Desenhos originais, sem marcas nem modelos de terceiros.
- Janelas e portas devolvem `cut` (vão a recortar) e a caixilharia ou a folha dentro do vão.
- `build` é determinístico e rápido (< 20 ms). As faces são planas e não degeneradas, e cada peça é fechada.

## Plataforma
- Capacitor (Android), com a app web em `src/` (copiada para `www/` no build). three.js local em `src/vendor/` (funciona sem internet).
- Versão em `package.json` + `src/version.json` (`{version, notes}`).
- Atualização automática: ao abrir, a app lê a última release do GitHub (`rezyto/skretch-down`). Se a versão for mais recente, pergunta "Atualizar?" e descarrega o pacote web (zip) da release, aplicando-o sem reinstalar (@capgo/capacitor-updater em modo manual). Se a release exigir um APK novo (`minNative` > nativo atual), descarrega o APK e abre o instalador do Android.
- GitHub Actions: numa tag `v*`, testa, constrói o zip web e o APK assinado e cria a release com `version.json`, `web.zip` e `skretch-down.apk`.
