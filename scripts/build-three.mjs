#!/usr/bin/env node
// Gera src/vendor/three.min.js (window.THREE, IIFE clássico) e src/vendor/GLTFExporter.js a partir do three do npm.
// Uso: node scripts/build-three.mjs [--check]   (--check: só confirma que os ficheiros do git são os que este script gera)
// Só corre quando se atualiza o Three ou a lista abaixo; o resultado vai para o git e a app continua sem passo de compilação.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { ROOT } from './lib.mjs';

// tudo o que a app usa de THREE.* (o resto fica fora do ficheiro)
export const NAMES = `
WebGLRenderer WebGLRenderTarget WebGLCubeRenderTarget WebGL3DRenderTarget CubeCamera PMREMGenerator
Scene Group Object3D Mesh InstancedMesh Line LineLoop LineSegments Points Sprite SpriteMaterial Layers Fog
PerspectiveCamera OrthographicCamera
HemisphereLight DirectionalLight PointLight SpotLight AmbientLight
BufferGeometry BufferAttribute Float32BufferAttribute Uint32BufferAttribute Uint16BufferAttribute InstancedBufferAttribute InstancedBufferGeometry
BoxGeometry PlaneGeometry SphereGeometry CylinderGeometry ConeGeometry CircleGeometry RingGeometry ShapeGeometry ExtrudeGeometry TubeGeometry EdgesGeometry IcosahedronGeometry
Shape Path CatmullRomCurve3 LineCurve3 ShapeUtils
MeshBasicMaterial MeshLambertMaterial MeshPhongMaterial MeshStandardMaterial MeshPhysicalMaterial MeshDepthMaterial MeshNormalMaterial ShadowMaterial
LineBasicMaterial LineDashedMaterial PointsMaterial ShaderMaterial RawShaderMaterial
Texture CanvasTexture DataTexture Data3DTexture DepthTexture
GridHelper Box3Helper Raycaster
Vector2 Vector3 Vector4 Matrix3 Matrix4 Quaternion Euler Color Box2 Box3 Sphere Plane Ray Frustum MathUtils Clock
ColorManagement UniformsUtils UniformsLib ShaderChunk REVISION
FrontSide BackSide DoubleSide NoBlending NormalBlending AdditiveBlending MultiplyBlending CustomBlending
AddEquation ZeroFactor OneFactor SrcColorFactor SrcAlphaFactor OneMinusSrcAlphaFactor DstColorFactor DstAlphaFactor OneMinusDstAlphaFactor
NeverDepth AlwaysDepth LessDepth LessEqualDepth EqualDepth GreaterEqualDepth GreaterDepth NotEqualDepth
RepeatWrapping ClampToEdgeWrapping MirroredRepeatWrapping
NearestFilter LinearFilter NearestMipmapNearestFilter LinearMipmapNearestFilter NearestMipmapLinearFilter LinearMipmapLinearFilter
UnsignedByteType UnsignedShortType UnsignedIntType FloatType HalfFloatType UnsignedInt248Type
RGBAFormat RGFormat RedFormat DepthFormat DepthStencilFormat
NoColorSpace SRGBColorSpace LinearSRGBColorSpace
NoToneMapping LinearToneMapping ACESFilmicToneMapping AgXToneMapping NeutralToneMapping CustomToneMapping
BasicShadowMap PCFShadowMap PCFSoftShadowMap VSMShadowMap
CubeReflectionMapping EquirectangularReflectionMapping CubeUVReflectionMapping GLSL3 TangentSpaceNormalMap
StaticDrawUsage DynamicDrawUsage DataUtils
`.trim().split(/\s+/);

const pkg = JSON.parse(readFileSync(join(ROOT, 'node_modules/three/package.json'), 'utf8'));
const banner = `/*! three.js r${pkg.version.split('.')[1]} (MIT) — https://threejs.org · só as partes usadas pela Skretch Down; gerado por scripts/build-three.mjs */`;

/* A gestão de cor do Three fica desligada: as cores da app (hex e por vértice) chegam ao ecrã tal como estavam na r128
   (é isso que mantém o «Esboço» igual). Quem trabalha em linear (src/render, editor de móveis) converte às claras:
   Color.convertSRGBToLinear() e texture.colorSpace = SRGBColorSpace. */
const main = `import { ${NAMES.join(', ')} } from 'three';
ColorManagement.enabled = false;
window.THREE = { ${NAMES.join(', ')} };`;

const opts = { bundle: true, minify: true, format: 'iife', target: 'chrome90', legalComments: 'none', write: false, charset: 'utf8', logLevel: 'warning', absWorkingDir: ROOT };
const three = await build({ ...opts, stdin: { contents: main, resolveDir: ROOT, loader: 'js' }, banner: { js: banner } });
// o exportador usa o mesmo window.THREE (carregado antes), não uma segunda cópia
const ext = {
  name: 'three-global',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'g' }));
    b.onLoad({ filter: /.*/, namespace: 'g' }, () => ({ contents: 'module.exports = window.THREE;', loader: 'js' }));
  },
};
const exp = await build({ ...opts, plugins: [ext], stdin: { contents: `import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'; window.THREE.GLTFExporter = GLTFExporter;`, resolveDir: ROOT, loader: 'js' }, banner: { js: banner.replace('three.js', 'GLTFExporter do three.js') } });

let bad = 0;
for (const [file, r] of [['src/vendor/three.min.js', three], ['src/vendor/GLTFExporter.js', exp]]) {
  const txt = r.outputFiles[0].text, path = join(ROOT, file);
  if (process.argv.includes('--check')) { if (readFileSync(path, 'utf8') !== txt) { bad++; console.error(`ERRO: ${file} não é o que scripts/build-three.mjs gera`); } continue; }
  writeFileSync(path, txt);
  console.log(`${file}: ${(txt.length / 1024).toFixed(0)} KB (${(gzipSync(txt).length / 1024).toFixed(0)} KB gzip)`);
}
process.exit(bad ? 1 : 0);
