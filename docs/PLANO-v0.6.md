# v0.6 «Casa completa»
Três frentes em paralelo sobre a 0.5.x. Regras comuns: só `src/` (nada nativo), Three r128 hoje e r182 depois da frente Luz (não usar API que só exista numa delas fora de `src/render/`), uma edição = um passo de anular, modelo em JSON puro, projetos antigos abrem iguais, pt-PT com vírgula decimal, alvos ≥ 44 px, tema claro/escuro, nada cobre a doca ou as pegas.

## Luz (`v060-luz`) — dono de `src/render/*`, materiais e cena
`SkretchRender {style, setStyle('esboco'|'realista'|'noite'), sun:{h, day, north}, quality, photo(opts)}`; guarda em `m.meta.scene`. Materiais por `furn-matfactory.js`; faces do modelo com `f.mat` usam a mesma fábrica. Objetos com luz declaram `lamp:{pos,cor,lm,alcance}` na definição.

## Pisos, telhados e escadas (`v060-casa`) — dono de `src/kernel/{levels,roofs,stairs}.js`, `src/ui/house-ui.*`
`m.levels = [{id,name,y,h}]` com piso ativo; `m.roofs = [{id,level,segs|poly,type,pitch,overhang,t,mat}]`; escadas paramétricas com abertura na laje. Tudo reage a `K.sw`.

Feito (motor `kernel/{solids,roofs,stairs,levels}.js`, interface `ui/house-ui.*`):
- `K.levels`: `list · add(m,{where:'cima'|'baixo',copy:'fora'|'tudo'|'nada',windows}) · remove · set(m,id,{h,t,name,slab,voids}) · setRoof(m,piso,medidas) · removeRoof · put(m,'escada'|'guarda'|'varanda'|'alpendre',medidas,T,id?) · check(m,escada) · fitStair · follow(antes,depois) · sync(m)`. `sync` corre sozinho no fim de cada edição de `K.sw` e em `commit()`; repetir não muda nada.
- Telhados, lajes, escadas e guardas são instâncias com `def.gen = 'casa-…'`, `def.v = 2`, `parts`/`slots` da mobília v2 e `f.mat` com os ids de `src/render/materials.js`. `parts[i][6]` (opcional) traz os eixos do padrão `[u…, v…]`, com v a descer a água: `FurnMatFactory.pushFaces(…, uvb)`.
- Visibilidade por piso: `EXT.vis(m)` → `{f,e,v}` com 0 escondido, 1 editável, 2 só para ver; `A.faceShown(fi)`, `A.faceLive(fi)`, `EXT.instVis(it)`, `A.baseY` (cota do piso ativo). Quem desenhar faces ou objetos por conta própria tem de os respeitar.
- Estado da vista em `m.meta.casa = {at, v:'tudo'|'corte'|'so'}`.

## Rua e jardim (`v060-rua`) — dono de `src/library/exterior*.js`, `src/kernel/site.js`, `src/ui/site-ui.*`
`m.site = {plot, surfaces:[{id,poly,mat,y}], runs:[{id,path,kind,h}], pools:[…]}`; vegetação leve por instâncias.
