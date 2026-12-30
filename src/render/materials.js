/* Skretch Down — v0.6 «Luz»: catálogo de materiais (faces do modelo com f.mat, telhados, rua e jardim).
   Um só sítio com os ids. Uso noutros módulos:
     f.mat = 'telha'; f.c = SkretchMaterials.get('telha').color;     // a cor plana é a do «Esboço» e a da Biblioteca
     mesh.userData.matId = 'agua';                                    // malhas soltas (fora do modelo): material só no «Realista»
   Campos: id, name (pt-PT), cat, color (cor plana), pattern + scale (textura do «Esboço», library.materials),
     g (gerador em textures.js), tile (tamanho real do padrão, em metros [u, v]), p (parâmetros do gerador), rough, metal, nrm (força do relevo).
   Os ids não mudam de nome depois de publicados (ficam gravados nos projetos).
   window.SkretchMaterials no browser, module.exports no node. */
(function (root, factory) {
  const M = factory();
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (typeof window !== 'undefined') {
    window.SkretchMaterials = M;
    // os materiais novos entram na ferramenta Chão (Library.materials); os antigos ficam como estavam
    const L = window.Library && window.Library.materials;
    if (L) M.LIST.forEach(m => { if (!m.hidden && !L.some(x => x.id === m.id)) L.push({id: m.id, name: m.name, color: m.color, pattern: m.pattern, scale: m.scale}); });
  }
})(this, function () {
  'use strict';
  const CATS = [
    {id: 'madeira', name: 'Madeira'}, {id: 'mosaico', name: 'Mosaico e azulejo'}, {id: 'pedra', name: 'Pedra e betão'},
    {id: 'parede', name: 'Tinta e parede'}, {id: 'telhado', name: 'Telhado'}, {id: 'rua', name: 'Rua e jardim'}, {id: 'outros', name: 'Outros'}
  ];
  const LIST = [
    // madeira
    {id: 'madeira-clara', name: 'Madeira clara', cat: 'madeira', color: '#d9b98c', pattern: 'wood', scale: 0.15, g: 'plank', tile: [2.4, 1.2], p: {rows: 8, a: '#e3cba6', b: '#c39f72'}, rough: 0.52, nrm: 0.5},
    {id: 'madeira-escura', name: 'Madeira escura', cat: 'madeira', color: '#6f4a30', pattern: 'wood', scale: 0.15, g: 'plank', tile: [2.4, 1.2], p: {rows: 8, a: '#7a5a40', b: '#483222'}, rough: 0.48, nrm: 0.5},
    {id: 'carvalho', name: 'Carvalho', cat: 'madeira', color: '#b8895a', pattern: 'wood', scale: 0.18, g: 'plank', tile: [2.4, 1.44], p: {rows: 8, a: '#cba87e', b: '#97714c'}, rough: 0.5, nrm: 0.5},
    {id: 'nogueira', name: 'Nogueira', cat: 'madeira', color: '#7d5639', pattern: 'wood', scale: 0.18, g: 'plank', tile: [2.4, 1.44], p: {rows: 8, a: '#8f6b4d', b: '#5a402d'}, rough: 0.46, nrm: 0.5},
    {id: 'espinha', name: 'Carvalho em espinha', cat: 'madeira', color: '#c39a6c', pattern: 'wood', scale: 0.09, g: 'herring', tile: [0.8, 0.8], p: {n: 4, a: '#d6b386', b: '#a67c50'}, rough: 0.48, nrm: 0.5},
    {id: 'deck', name: 'Deck de madeira', cat: 'madeira', color: '#a97e57', pattern: 'wood', scale: 0.14, g: 'deck', tile: [2.4, 1.12], p: {rows: 8, a: '#b98e64', b: '#8a6342'}, rough: 0.72, nrm: 1},
    {id: 'ripado', name: 'Ripado de madeira', cat: 'madeira', color: '#b98f63', pattern: 'wood', scale: 0.06, g: 'slat', tile: [2.4, 0.48], p: {rows: 8, a: '#c79d70', b: '#956c46'}, rough: 0.55, nrm: 1},
    // mosaico e azulejo
    {id: 'mosaico-branco', name: 'Mosaico branco', cat: 'mosaico', color: '#eeede8', pattern: 'tile', scale: 0.6, g: 'tile', tile: [1.2, 1.2], p: {n: [2, 2], a: '#eceae4', b: '#e2e0da', j: '#aeaba3', w: 0.003}, rough: 0.3, nrm: 0.6},
    {id: 'mosaico-cinza', name: 'Mosaico cinzento', cat: 'mosaico', color: '#9a9b9a', pattern: 'tile', scale: 0.6, g: 'tile', tile: [1.2, 1.2], p: {n: [2, 2], a: '#a3a29f', b: '#8d8c89', j: '#74736f', w: 0.0025, cloud: 1}, rough: 0.5, nrm: 0.6},
    {id: 'azulejo-branco', name: 'Azulejo branco', cat: 'mosaico', color: '#f5f6f4', pattern: 'tile', scale: 0.2, g: 'tile', tile: [0.8, 0.8], p: {n: [8, 8], a: '#f3f3ef', b: '#e9eae6', j: '#bdbab3', w: 0.002, wavy: 1}, rough: 0.14, nrm: 0.7},
    {id: 'azulejo-azul', name: 'Azulejo azul', cat: 'mosaico', color: '#5d86b0', pattern: 'tile', scale: 0.15, g: 'tile', tile: [0.6, 0.6], p: {n: [4, 4], a: '#5f89b4', b: '#456f9c', j: '#dcdad4', w: 0.002, wavy: 1}, rough: 0.14, nrm: 0.7},
    {id: 'azulejo-metro', name: 'Azulejo metro', cat: 'mosaico', color: '#f1f0eb', pattern: 'tile', scale: 0.2, g: 'tile', tile: [0.8, 0.6], p: {n: [4, 6], a: '#f1f0ea', b: '#e6e5df', j: '#b0ada5', w: 0.0022, off: 0.5, wavy: 1, bevel: 1}, rough: 0.15, nrm: 0.8},
    {id: 'azulejo-verde', name: 'Azulejo verde', cat: 'mosaico', color: '#5f7f68', pattern: 'tile', scale: 0.13, g: 'tile', tile: [0.52, 0.52], p: {n: [4, 4], a: '#66876f', b: '#48684f', j: '#d9d5cb', w: 0.002, wavy: 1}, rough: 0.14, nrm: 0.7},
    {id: 'hidraulico', name: 'Mosaico hidráulico', cat: 'mosaico', color: '#a9b0b3', pattern: 'tile', scale: 0.4, g: 'hydraulic', tile: [0.4, 0.4], p: {n: 2, a: '#e6e1d6', b: '#3f5668', c: '#b98a5a'}, rough: 0.55, nrm: 0.4},
    {id: 'tijoleira', name: 'Tijoleira', cat: 'mosaico', color: '#b9704b', pattern: 'tile', scale: 0.6, g: 'tile', tile: [1.2, 1.2], p: {n: [4, 4], a: '#c17a53', b: '#a15a38', j: '#cbb9a2', w: 0.006, cloud: 1}, rough: 0.68, nrm: 0.8},
    {id: 'pastilha', name: 'Pastilha de piscina', cat: 'mosaico', color: '#5fa9bf', pattern: 'tile', scale: 0.1, g: 'tile', tile: [0.4, 0.4], p: {n: [16, 16], a: '#7cc3d3', b: '#3f8fae', j: '#dfe9ea', w: 0.0015}, rough: 0.18, nrm: 0.5},
    // pedra e betão
    {id: 'pedra', name: 'Pedra', cat: 'pedra', color: '#a59d8f', pattern: 'stone', scale: 0.4, g: 'flag', tile: [1.6, 1.6], p: {n: 4, a: '#b3aa9b', b: '#8c8475', j: '#6f675b'}, rough: 0.78, nrm: 1},
    {id: 'marmore', name: 'Mármore', cat: 'pedra', color: '#e9e6e0', pattern: 'stone', scale: 0.8, g: 'marble', tile: [1.6, 1.6], p: {a: '#efece6', b: '#a8a49e', n: 2}, rough: 0.16, nrm: 0.2},
    {id: 'granito', name: 'Granito', cat: 'pedra', color: '#a9a7a3', pattern: 'stone', scale: 0.6, g: 'granite', tile: [0.8, 0.8], p: {a: '#b5b3ae', b: '#55534f'}, rough: 0.42, nrm: 0.2},
    {id: 'ardosia', name: 'Ardósia', cat: 'pedra', color: '#4c5157', pattern: 'stone', scale: 0.5, g: 'tile', tile: [1.2, 1.2], p: {n: [2, 4], a: '#555a60', b: '#3d4247', j: '#2c2f33', w: 0.004, cloud: 1, slate: 1, off: 0.5}, rough: 0.62, nrm: 1},
    {id: 'muro-pedra', name: 'Muro de pedra', cat: 'pedra', color: '#a3988a', pattern: 'stone', scale: 0.5, g: 'rubble', tile: [2, 2], p: {n: 6, a: '#b7ab99', b: '#81776a', j: '#c9c0b0'}, rough: 0.88, nrm: 1.2},
    {id: 'betao', name: 'Betão', cat: 'pedra', color: '#b4b2ad', pattern: 'plain', scale: 1, g: 'concrete', tile: [2.4, 2.4], p: {a: '#bcbab4', b: '#9b9993'}, rough: 0.8, nrm: 0.5},
    {id: 'microcimento', name: 'Microcimento', cat: 'pedra', color: '#c4bfb5', pattern: 'plain', scale: 1, g: 'concrete', tile: [3, 3], p: {a: '#cbc6bc', b: '#b3ada2', fine: 1}, rough: 0.6, nrm: 0.25},
    // tinta e parede
    {id: 'tinta-branca', name: 'Tinta branca', cat: 'parede', color: '#f4f2ec', pattern: 'plain', scale: 1, g: 'plaster', tile: [1.6, 1.6], p: {}, rough: 0.9, nrm: 0.35, tintable: 1},
    {id: 'tinta-cinza', name: 'Tinta cinza claro', cat: 'parede', color: '#d5d4d0', pattern: 'plain', scale: 1, g: 'plaster', tile: [1.6, 1.6], p: {}, rough: 0.9, nrm: 0.35, tintable: 1},
    {id: 'tinta-areia', name: 'Tinta areia', cat: 'parede', color: '#e6d9bf', pattern: 'plain', scale: 1, g: 'plaster', tile: [1.6, 1.6], p: {}, rough: 0.9, nrm: 0.35, tintable: 1},
    {id: 'tinta-verde', name: 'Tinta verde salva', cat: 'parede', color: '#b4bda6', pattern: 'plain', scale: 1, g: 'plaster', tile: [1.6, 1.6], p: {}, rough: 0.9, nrm: 0.35, tintable: 1},
    {id: 'tinta-azul', name: 'Tinta azul petróleo', cat: 'parede', color: '#4d6670', pattern: 'plain', scale: 1, g: 'plaster', tile: [1.6, 1.6], p: {}, rough: 0.9, nrm: 0.35, tintable: 1},
    {id: 'tinta-terracota', name: 'Tinta terracota', cat: 'parede', color: '#c58a6b', pattern: 'plain', scale: 1, g: 'plaster', tile: [1.6, 1.6], p: {}, rough: 0.9, nrm: 0.35, tintable: 1},
    {id: 'reboco', name: 'Reboco areado', cat: 'parede', color: '#efeae0', pattern: 'plain', scale: 1, g: 'render', tile: [1.2, 1.2], p: {}, rough: 0.95, nrm: 0.9, tintable: 1},
    {id: 'tijolo', name: 'Tijolo à vista', cat: 'parede', color: '#a65a3f', pattern: 'tile', scale: 0.25, g: 'brick', tile: [0.92, 0.92], p: {n: [4, 12], a: '#ab6a51', b: '#844a37', j: '#c4b9aa'}, rough: 0.88, nrm: 1.1},
    {id: 'tijolo-branco', name: 'Tijolo caiado', cat: 'parede', color: '#e8e3da', pattern: 'tile', scale: 0.25, g: 'brick', tile: [0.92, 0.92], p: {n: [4, 12], a: '#ece8df', b: '#dcd6ca', j: '#d8d2c7', worn: 1}, rough: 0.88, nrm: 1.1},
    // telhado (v sobe do beiral para a cumeeira, como em Kernel.basis)
    {id: 'telha', name: 'Telha cerâmica', cat: 'telhado', color: '#b9623f', pattern: 'tile', scale: 0.4, g: 'roof', tile: [1.6, 1.6], p: {n: [8, 4], a: '#c07a5b', b: '#935039'}, rough: 0.82, nrm: 1.4},
    {id: 'telha-preta', name: 'Telha antracite', cat: 'telhado', color: '#4b4c4f', pattern: 'tile', scale: 0.4, g: 'roof', tile: [1.6, 1.6], p: {n: [8, 4], a: '#58595c', b: '#3b3c3f'}, rough: 0.6, nrm: 1.4},
    {id: 'zinco', name: 'Zinco agrafado', cat: 'telhado', color: '#7f868b', pattern: 'plain', scale: 1, g: 'seam', tile: [2, 2], p: {n: 4, a: '#8a9196', b: '#737a7f'}, rough: 0.42, metal: 0.6, nrm: 1},
    // rua e jardim
    {id: 'relva', name: 'Relva', cat: 'rua', color: '#7d9a56', pattern: 'carpet', scale: 0.8, g: 'grass', tile: [2, 2], p: {a: '#b4bd80', b: '#6b7c49'}, rough: 0.95, nrm: 1},
    {id: 'terra', name: 'Terra', cat: 'rua', color: '#86684c', pattern: 'carpet', scale: 0.8, g: 'soil', tile: [1.6, 1.6], p: {a: '#94755a', b: '#5d4532'}, rough: 0.96, nrm: 1},
    {id: 'casca', name: 'Casca de pinheiro', cat: 'rua', color: '#7a4f36', pattern: 'carpet', scale: 0.6, g: 'chips', tile: [1, 1], p: {n: 14, a: '#966446', b: '#4c2f1f'}, rough: 0.95, nrm: 1.3},
    {id: 'areia', name: 'Areia', cat: 'rua', color: '#dcc89f', pattern: 'carpet', scale: 0.8, g: 'soil', tile: [2, 2], p: {a: '#e4d3ae', b: '#c6af84', fine: 1}, rough: 0.96, nrm: 0.6},
    {id: 'gravilha', name: 'Gravilha', cat: 'rua', color: '#bab4a8', pattern: 'stone', scale: 0.4, g: 'chips', tile: [1, 1], p: {n: 22, a: '#d3cdc1', b: '#8b857a'}, rough: 0.9, nrm: 1.3},
    {id: 'calcada', name: 'Calçada portuguesa', cat: 'rua', color: '#d3cfc5', pattern: 'tile', scale: 0.3, g: 'cobble', tile: [1.2, 1.2], p: {n: 12, a: '#e2ded4', b: '#bcb7ab', j: '#8d8677'}, rough: 0.7, nrm: 1.1},
    {id: 'lajeta', name: 'Lajeta de betão', cat: 'rua', color: '#bdb9b0', pattern: 'tile', scale: 1, g: 'tile', tile: [2, 2], p: {n: [4, 4], a: '#c4c0b7', b: '#aeaaa0', j: '#8a857b', w: 0.006, cloud: 1}, rough: 0.85, nrm: 0.9},
    {id: 'asfalto', name: 'Asfalto', cat: 'rua', color: '#55565a', pattern: 'stone', scale: 1, g: 'asphalt', tile: [1.6, 1.6], p: {a: '#66676a', b: '#3f4043'}, rough: 0.92, nrm: 1},
    {id: 'agua', name: 'Água', cat: 'rua', color: '#5aa7bd', pattern: 'plain', scale: 1, g: 'water', tile: [3, 3], p: {a: '#2f7f8f', b: '#1f6478'}, rough: 0.04, nrm: 0.5, water: 1},
    // outros
    {id: 'alcatifa', name: 'Alcatifa', cat: 'outros', color: '#8b8a86', pattern: 'carpet', scale: 0.5, g: 'carpet', tile: [0.6, 0.6], p: {a: '#97958f', b: '#76746f'}, rough: 1, nrm: 1},
    {id: 'cortica', name: 'Cortiça', cat: 'outros', color: '#c09b6d', pattern: 'carpet', scale: 0.4, g: 'cork', tile: [0.6, 0.6], p: {n: 26, a: '#cfab7c', b: '#8f6b43'}, rough: 0.85, nrm: 0.6},
    {id: 'metal-preto', name: 'Metal preto', cat: 'outros', color: '#2b2c2f', pattern: 'plain', scale: 1, g: null, tile: [1, 1], rough: 0.42, metal: 0.7},
    {id: 'inox', name: 'Inox', cat: 'outros', color: '#b9bcc0', pattern: 'plain', scale: 1, g: 'brushed', tile: [0.4, 0.4], p: {a: '#c2c5c9', b: '#a4a7ab'}, rough: 0.34, metal: 1, nrm: 0.2},
    {id: 'vidro', name: 'Vidro', cat: 'outros', color: '#bcd9e8', pattern: 'plain', scale: 1, g: null, tile: [1, 1], rough: 0.04, glass: 1}
  ];
  const BY = new Map(LIST.map(m => [m.id, m]));
  return {CATS, LIST, ids: LIST.map(m => m.id), get: id => BY.get(id) || null, has: id => BY.has(id)};
});
