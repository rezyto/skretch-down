# Skretch Down: plano até à v1.0

O plano junta 5 pesquisas aprofundadas, que estão em `docs/pesquisa/`:
- 3D realista;
- projetos e ficheiros;
- auditoria e design;
- ferramentas profissionais e arquitetura;
- laboratório do «nunca visto».

Substitui o `PLANO-v0.4.md`.

**Objetivo:** um «Archicad de bolso» português, grátis e offline, feito para a S Pen. É preciso como o SketchUp, tem ferramentas próprias para casas, verifica as regras portuguesas (RGEU) e tem imagens realistas.

## Decisões de base

| Tema | Decisão |
|---|---|
| Identidade | «Esquadro» com **azul** em vez de terracota. Papel neutro e grafite, cor sem tons de creme. Títulos em Bricolage Grotesque, interface em Inter e **medidas em JetBrains Mono** (todas OFL). O logótipo é uma casa num só traço. |
| Navegação | Barra com 5 grupos (Selecionar · Desenhar · Objetos · Editar · Acabar) em vez da grelha 7×2, mais um **menu junto ao objeto** selecionado. Há pesquisa de ferramentas e objetos. |
| 3D | O motor passa de Three.js r128 para **r182** (um só ficheiro gerado com esbuild, sem mudar a arquitetura). Tem 3 estilos: **Esboço**, **Realista** e **Noite**, mais o modo **Foto**. A qualidade adapta-se: mais leve a navegar e completa parado. |
| Projetos | Os projetos passam a ficar em **IndexedDB**, com galeria, versões e o ficheiro **`.skretch`** (ZIP). O desenho atual migra sem perdas: as chaves antigas nunca se apagam. |
| Motor | Passa a ter uma camada de **elementos paramétricos** (parede, laje, vão, divisão, piso, telhado, escada) que gera a geometria. É a base das cotas, plantas, quantidades e regras. |
| Atualizações | A web.zip fica abaixo de cerca de 600 KB. As texturas vêm em pacotes à parte (GitHub Release, com cache local). O APK novo só sai quando houver plugins nativos, todos juntos. |

## Versões

| Versão | Tipo | Conteúdo |
|---|---|---|
| **v0.4.0 «Casa nova»** | OTA | Identidade Esquadro com azul; barra de 5 grupos; menu junto ao objeto; **biblioteca com miniaturas 3D**, pesquisa, favoritos e recentes; ecrã vazio e tutorial de 3 passos; **galeria de projetos** (novo, a partir de modelo, duplicar, renomear, apagar com reciclagem); IndexedDB + migração segura; gravação automática; exportar PNG, GLB e `.skretch`. Correções: objeto que ia parar atrás da parede; `t/house.py` |
| **v0.4.1 «Luz»** | OTA | Three r182; estilos Esboço, Realista e Noite; sol com sombras e luz pelas janelas; AO; tone mapping; materiais PBR com escala real em cada face (primeiro procedimentais); **Foto** em alta resolução para partilhar; contador de FPS para medir no S24 |
| **v0.4.2 «Nunca visto I»** | OTA | **Barra de comandos** em pt-PT («parede de 4,5 m», «porta de 80»); **estudo do sol** com local, data e hora; 3D partilhável num só `.html`; histórico de versões do projeto |
| **v0.5 «Fundações BIM-lite»** | OTA | Elementos paramétricos; **pisos**; lajes automáticas; **divisões com nome, área e perímetro**; **esboço à mão → divisão** com cotas; **verificador RGEU** ao vivo; medidas escritas à portuguesa (3,20 · 320 cm · 3m20) |
| **v0.6 «Casa completa» + APK 0.6** | APK novo | **Telhados** automáticos; **escadas** com Blondel e RGEU; guardas; portas e janelas com as medidas comerciais em Portugal; paredes com camadas. Nativo: partilhar e receber ficheiros (WhatsApp, Drive), «Abrir com», pasta de cópias de segurança, **ponte da S Pen** (botão lateral e mira ao pairar), **medidas escritas à mão** (ML Kit, offline), **voz**, vibração |
| **v0.7 «Desenhos»** | OTA | Planta hachurada com arcos de portas e **cotas automáticas**; quadro de áreas; folhas A4/A3 à escala e **PDF**; alçados; DXF; pacotes de texturas reais (ambientCG / Poly Haven, CC0) |
| **v0.8 «Obra»** | OTA (+ APK AR) | Mapas de quantidades; **orçamento** com preços editáveis; **mobilar automaticamente com folgas**; cozinha e casa de banho modulares; decalcar uma planta a partir de foto ou PDF; **AR «ver no meu espaço»** (ARCore) |
| **v0.9 «Modelação pro»** | OTA | Grupos e componentes com árvore; Follow Me; escala e espelho; booleanas; arredondar e chanfrar; telhados de qualquer forma; escada em caracol |
| **v1.0 «Apresentar»** | APK final | Terreno e jardim; cenas animadas e vídeo; passeio em primeira pessoa; 360°; variantes A/B; cópia automática |

## Qualidade em cada versão

- Testes do motor, exame da interface e aceitação.
- Revisor e chefe de departamento.
- Capturas a 412×915 e em DeX.
- **30 fps** com uma casa mobilada de 2 pisos.
- A v0.4.1 começa por medir o protótipo 3D no S24 real.

## Riscos principais

- Calor e desempenho reais no S24: medir primeiro e ter um modo «Bateria».
- Desempenho do motor com modelos grandes (`weld`/`hasEdge` são O(n)): indexar antes da v0.5.
- A migração para elementos paramétricos tem de converter as paredes da v0.3 sem perdas.
- O botão da S Pen e o pairar na WebView só funcionam com plugin nativo.
- Licenças: só CC0 e OFL, registadas em `LICENSES.json`.
