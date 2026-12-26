# Skretch Down — plataforma (Android, versões, atualização automática)

## O que existe
| Ficheiro | Para quê |
|---|---|
| `package.json` | Versão da app (semântica, `X.Y.Z`) e dependências (Capacitor 7). |
| `src/version.json` | `{version, minNative, notes}` — vai dentro de cada pacote web. |
| `capacitor.config.json` | `appId pt.rezyto.skretchdown`, nome "Skretch Down", `webDir www`, updater em modo manual. |
| `android/` | Projeto Android gerado pelo Capacitor (ícone próprio, orientação livre, aceleração por hardware, permissão para instalar o APK novo). |
| `src/vendor/three.min.js` | three.js r128 local (a app funciona sem internet). |
| `src/vendor/capacitor.js` | Ponte do Capacitor (carregada sozinha pelo updater, só dentro da app Android). |
| `src/platform/updater.js` | Versão e atualização automática (`window.SkretchPlatform`). |
| `scripts/build-web.mjs` | Copia `src/` para `www/` e escreve `www/version.json`. |
| `scripts/bump.mjs` | Sobe a versão em todos os sítios (package.json, lock, version.json, Android). |
| `scripts/run-tests.mjs` | Corre todos os testes em node (`tests/ktest*.js` e `tests/<equipa>/**/*.test.js`). |
| `scripts/make-icons.py` | Gera o ícone e o ecrã de arranque (precisa de Pillow). |
| `.github/workflows/ci.yml` | Em cada push/PR para `main`: testes, build web e um APK de debug (artefacto). |
| `.github/workflows/release.yml` | Em cada tag `vX.Y.Z`: testes, `web.zip`, APK assinado e GitHub Release. |
| `tests/platform/` | Testes do updater (DOM falso, fetch simulado) e dos scripts. |

## Para o integrador: a linha no `src/index.html`
Depois do three.js e antes do código da app:
```html
<script src="vendor/three.min.js"></script>
<script src="platform/updater.js"></script>
```
O three.js já está em `vendor/three.min.js` (sem cdnjs). O `updater.js` arranca sozinho.
Num browser normal não faz nada (nem rede, nem erros). Na app Android:
- confirma ao plugin que o arranque correu bem (`notifyAppReady`), cerca de 1,5 s depois do `load`, se `window.THREE` existir e não tiver havido erros não apanhados no arranque. Se o pacote novo estiver estragado, o plugin volta à versão anterior e essa versão não volta a ser oferecida. Para outra regra de saúde, defina `SkretchPlatform.healthCheck = () => true/false` antes do `load`;
- verifica a última release e, se houver versão nova, mostra a janela "Há uma versão nova (x.y.z). Atualizar agora?".

API: `SkretchPlatform.version` (versão web), `.nativeVersion` (versão do APK instalado), `.isNative`, `.init()` (idempotente), `.checkForUpdate({silent?})` → `{status:'web'|'native'|'current'|'skipped'|'error'|'browser', release?}`. Pode ser usada, por exemplo, num botão "Procurar atualizações" do menu. Para desligar o arranque automático: `window.SKRETCH_NO_AUTOINIT = true` antes do script.

O `scripts/build-web.mjs --release` (usado no GitHub Actions) **falha** se o `index.html` não carregar `vendor/three.min.js` e `platform/updater.js`.

## Como funciona a atualização
1. Ao abrir, a app lê `https://api.github.com/repos/rezyto/skretch-down/releases/latest` (sem rede, com limite da API ou sem releases: não faz nada).
2. As notas da release têm uma linha escondida `<!-- skretch-meta {"version","minNative","webSha256"} -->`, escrita pelo workflow. É o mesmo conteúdo do `version.json` da release. O WebView não consegue ler os downloads de github.com diretamente, por causa do CORS.
3. Se a versão da release for maior do que a versão web atual:
   - **Pacote web** (o normal): o `@capgo/capacitor-updater` descarrega o `web.zip`, verifica o SHA-256 e aplica-o com `set()`. A app reinicia na versão nova, sem reinstalar.
   - **APK** (se `minNative` for maior do que a versão do APK instalado): o `@capacitor/filesystem` descarrega o `skretch-down.apk` para a cache e o `@capacitor-community/file-opener` abre o instalador do Android. Na primeira vez, o Android pede para "Permitir desta fonte" (a janela explica isto). Se algo falhar, abre o APK no browser.
4. Quando um APK novo é instalado, o updater volta ao pacote que vem dentro do APK (`resetWhenUpdate`).

**Quando usar `--native`?** Só quando a versão muda algo nativo: plugins Capacitor novos ou atualizados, `AndroidManifest`, ícone, `capacitor.config.json`, Gradle. Mudanças em `src/` (motor, interface, biblioteca) vão pelo pacote web.

## Lançar uma versão
```bash
node scripts/bump.mjs patch "Paredes com espessura editável"     # ou minor / major / 1.2.3
# (acrescentar --native se mudou algo nativo)
git commit -am "v0.3.1"
git tag v0.3.1
git push && git push --tags
```
O GitHub Actions faz o resto, em cerca de 10 minutos. Se a tag não bater com o `package.json`, a release falha de propósito.

## Chave de assinatura e segredos do GitHub (fazer uma vez)
A chave de release já foi criada (ficheiro `skretch-down-release.jks`). Junto dela vem um ficheiro de texto `GITHUB-SECRETS.txt` com os 4 valores. Nenhum dos dois está no repositório e nunca deve estar.

1. Abre `https://github.com/rezyto/skretch-down` no browser do PC (com a tua conta).
2. Clica em **Settings** (separador de cima, à direita).
3. No menu da esquerda: **Secrets and variables** → **Actions**.
4. Clica em **New repository secret** e cria, um de cada vez, copiando o valor do `GITHUB-SECRETS.txt`:
   - `ANDROID_KEYSTORE_BASE64`: a linha comprida, inteira e sem espaços.
   - `ANDROID_KEYSTORE_PASSWORD`
   - `ANDROID_KEY_ALIAS`
   - `ANDROID_KEY_PASSWORD`
5. Clica em **Add secret** depois de cada um.
6. Guarda o `.jks` e o `.txt` num sítio seguro (pen USB, gestor de passwords) e apaga outras cópias.

Sem estes segredos, a release sai na mesma, mas com um **APK de debug**, e as notas avisam disso. Esse APK não atualiza por cima de um APK assinado com a chave verdadeira, nem o contrário: é preciso desinstalar primeiro. Se a chave se perder, acontece o mesmo.

### Criar uma chave nova no PC Windows (só se precisares)
Com o Java (JDK 17+) instalado, no PowerShell:
```powershell
keytool -genkeypair -v -keystore skretch-down-release.jks -storetype PKCS12 -alias skretchdown -keyalg RSA -keysize 4096 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("skretch-down-release.jks")) | Set-Clipboard   # copia o BASE64
```

## Testar localmente
```bash
npm ci
node scripts/run-tests.mjs          # todos os testes
node scripts/build-web.mjs          # www/
npx cap sync android                # copia www/ para o projeto Android
cd android && ./gradlew assembleDebug   # precisa do Android SDK (Android Studio)
```

## Notas técnicas
- Capacitor 7.6, plugins: `@capgo/capacitor-updater` 7.x (modo manual, sem estatísticas: `statsUrl`, `channelUrl` e `updateUrl` vazios), `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/browser`, `@capacitor-community/file-opener`.
- Java 21 (o updater compila com Java 21), `compileSdk`/`targetSdk` 35, `minSdk` 23 (Android 6+).
- `versionCode = MAJOR*10000 + MINOR*100 + PATCH` (minor e patch < 100).
- Se o Gradle reclamar de `compileSdk` (uma dependência AndroidX a pedir 36), muda `compileSdkVersion = 36` em `android/variables.gradle` e acrescenta `android.suppressUnsupportedCompileSdk=36` a `android/gradle.properties`.
