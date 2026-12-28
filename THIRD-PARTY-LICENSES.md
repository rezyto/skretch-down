# Componentes de terceiros

O código do Skretch Down é próprio (licença no `package.json`). Inclui ou usa estes componentes de terceiros:

## Dentro do pacote web (`src/`, vai no `web.zip` e na APK)

| Componente | Versão | Licença | Ficheiro(s) | Texto da licença |
|---|---|---|---|---|
| three.js | r128 | MIT | `src/vendor/three.min.js` | `src/vendor/LICENSES-vendor.txt` |
| GLTFExporter (exemplos do three.js) | r128 | MIT | `src/vendor/GLTFExporter.js` | `src/vendor/LICENSES-vendor.txt` |
| fflate | 0.8.2 | MIT | `src/vendor/fflate.min.js` | `src/vendor/LICENSES-vendor.txt` |
| Capacitor (ponte web) | 7.x | MIT | `src/vendor/capacitor.js` | <https://github.com/ionic-team/capacitor/blob/main/LICENSE> |
| Bricolage Grotesque (700, 800) | @fontsource | SIL OFL 1.1 | `src/ui/fonts/bricolage-*.woff2` | `src/ui/fonts/LICENSES-OFL.txt` |
| Inter (400–700) | @fontsource | SIL OFL 1.1 | `src/ui/fonts/inter-*.woff2` | `src/ui/fonts/LICENSES-OFL.txt` |
| JetBrains Mono (600) | @fontsource | SIL OFL 1.1 | `src/ui/fonts/jetbrains-mono-*.woff2` | `src/ui/fonts/LICENSES-OFL.txt` |
| Instrument Serif (400 itálico) | @fontsource | SIL OFL 1.1 | `src/ui/fonts/instrument-serif-*.woff2` | `src/ui/fonts/LICENSES-OFL.txt` |
| cyrb53 (hash em `src/platform/store.js`) | — | domínio público | `src/platform/store.js` | — |

As fontes são carregadas só a partir de ficheiros locais (`src/ui/tokens.css`), sem pedidos à internet.

## Na APK (nativo, via npm)

| Componente | Versão | Licença |
|---|---|---|
| @capacitor/core, @capacitor/android | 7.6.11 | MIT |
| @capacitor/app | 7.1.2 | MIT |
| @capacitor/browser | 7.0.5 | MIT |
| @capacitor/filesystem | 7.1.9 | MIT |
| @capacitor-community/file-opener | 7.0.1 | MIT |
| @capgo/capacitor-updater | 7.54.14 | MPL-2.0 (usado sem modificações) |

Miniaturas do catálogo (`src/library/thumbs/*.webp`): geradas por `scripts/build-thumbs.py` a partir dos modelos da própria app.
