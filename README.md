<p align="center"><img src="docs/icon-512.png" width="120" alt="Ícone do Skretch Down"></p>

# Skretch Down

Modelador 3D gratuito para Android, ao estilo do SketchUp, pensado para desenhar e mobilar casas com medidas exatas. Dá para usar com o dedo e com a S Pen.

- Linhas e retângulos que ficam direitos sozinhos nos eixos, com inferência (pontos, meios, arestas, guias).
- Push/Pull, Mover, Offset, Fita métrica, Pintar e Apagar, com medidas exatas num teclado numérico.
- Paredes com espessura e altura, portas e janelas que abrem o vão sozinhas, e uma biblioteca de mobília paramétrica (em construção, ver `docs/PLANO.md`).
- Funciona sem internet. Os projetos ficam guardados no telemóvel.

## Instalar no Android
1. No telemóvel, abre **https://github.com/rezyto/skretch-down/releases/latest**.
2. Em **Assets**, toca em **skretch-down.apk** para o descarregar.
3. Abre o ficheiro descarregado (na notificação ou na app *Ficheiros*).
4. Se o Android disser que não é permitido instalar apps desta fonte, toca em **Definições**, ativa **Permitir desta fonte** (para o browser, ex. Chrome), volta atrás e toca em **Instalar**.
5. Se aparecer um aviso do Play Protect a dizer que a app é desconhecida, toca em **Mais detalhes** → **Instalar mesmo assim**. A app não vem da Play Store, por isso o aviso é normal.

## Atualizações automáticas
Sempre que abres a app, ela vê se há uma versão nova no GitHub. Se houver, pergunta **"Há uma versão nova (x.y.z). Atualizar agora?"** e mostra as novidades.
- **Atualizar**: na maioria das versões, descarrega só a parte da app que mudou e reinicia já atualizada, sem reinstalar.
- Quando a versão muda a parte nativa, a app descarrega o APK novo e abre o instalador do Android: basta tocar em **Instalar**. Os projetos ficam guardados.
- **Mais tarde**: volta a perguntar da próxima vez que abrires.
- Sem internet, a app abre normalmente e não pergunta nada.
- Se uma atualização correr mal ao arrancar, a app volta sozinha à versão anterior.

## Lançar uma versão nova (para quem desenvolve)
```bash
node scripts/bump.mjs patch "O que mudou nesta versão"   # patch | minor | major | X.Y.Z  (+ --native se mudou algo do Android)
git commit -am "v0.3.1"
git tag v0.3.1
git push && git push --tags
```
O GitHub Actions corre os testes, constrói o pacote web e o APK assinado e publica a release com `skretch-down.apk`, `web.zip` e `version.json`. As apps instaladas recebem a atualização da próxima vez que forem abertas.

A primeira vez é preciso pôr a chave de assinatura nos segredos do GitHub: ver [docs/PLATFORM.md](docs/PLATFORM.md).

## Desenvolver
```bash
npm ci
node scripts/run-tests.mjs     # testes
node scripts/build-web.mjs     # copia src/ → www/
python3 -m http.server -d www  # e abrir http://localhost:8000 no browser
```
- `src/`: a app (JavaScript simples, sem bundler). O motor está em `src/kernel/`, a biblioteca em `src/library/`, a interface em `src/ui/` e a atualização em `src/platform/`.
- `android/`: projeto Capacitor 7.
- `docs/`: plano, contrato entre as partes e notas da plataforma.

Código próprio. three.js (MIT) e Capacitor (MIT) estão incluídos.
