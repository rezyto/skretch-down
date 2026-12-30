# v0.6 «Casa completa»
Três frentes em paralelo sobre a 0.5.x. Regras comuns: só `src/` (nada nativo), Three r128 hoje e r182 depois da frente Luz (não usar API que só exista numa delas fora de `src/render/`), uma edição = um passo de anular, modelo em JSON puro, projetos antigos abrem iguais, pt-PT com vírgula decimal, alvos ≥ 44 px, tema claro/escuro, nada cobre a doca ou as pegas.

## Luz (`v060-luz`) — dono de `src/render/*`, materiais e cena
`SkretchRender {style, setStyle('esboco'|'realista'|'noite'), sun:{h, day, north}, quality, photo(opts)}`; guarda em `m.meta.scene`. Materiais por `furn-matfactory.js`; faces do modelo com `f.mat` usam a mesma fábrica. Objetos com luz declaram `lamp:{pos,cor,lm,alcance}` na definição.

## Pisos, telhados e escadas (`v060-casa`) — dono de `src/kernel/{levels,roofs,stairs}.js`, `src/ui/house-ui.*`
`m.levels = [{id,name,y,h}]` com piso ativo; `m.roofs = [{id,level,segs|poly,type,pitch,overhang,t,mat}]`; escadas paramétricas com abertura na laje. Tudo reage a `K.sw`.

## Rua e jardim (`v060-rua`) — dono de `src/library/exterior*.js`, `src/kernel/site.js`, `src/ui/site-ui.*`
`m.site = {plot, surfaces:[{id,poly,mat,y}], runs:[{id,path,kind,h}], pools:[…]}`; vegetação leve por instâncias.
