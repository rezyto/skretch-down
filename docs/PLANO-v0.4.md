# Skretch Down — plano da v0.4

Junta as propostas dos quatro especialistas (pormenores em `docs/v0.4/`): ferramentas, design moderno «Estirador», luz e cenas 3D, e biblioteca.

## Como vamos lançar
Em vez de esperar por tudo, sai uma versão por fase. Como a app se atualiza sozinha, recebes cada fase ao abri-la. A primeira (v0.3.1) já serve para testar a atualização automática no telemóvel. Só no fim é preciso instalar um APK novo, por causa do botão Partilhar nativo.

| Versão | Fase | O que recebes |
|---|---|---|
| v0.3.1 | 0 + 1a | Mais fluidez, correções e o novo visual (só cores e formas) |
| v0.3.2 | 1b | Dock por grupos, inspector do objeto, cubo de vista, guia inicial |
| v0.3.3 | 2 | Ferramentas novas |
| v0.3.4 | 3 | Biblioteca grande: janelas, portas, cozinha, casa de banho, escadas, materiais |
| v0.4.0 | 4 + 5 | Luz, sol, estilos, cenas, passeio, modo foto, APK novo |

## Fase 0 — Bases (primeiro, sem isto o resto falha)
- Fluidez: as pré-visualizações (mover, push/pull, colocar) deixam de reconstruir o modelo todo a cada movimento. Objetivo: 30 fps ou mais com a casa mobilada.
- Histórico limitado em memória. Paredes fechadas também por baixo.
- O botão Voltar e os toques cancelados pelo sistema já estão tratados (v0.3.0).

## Fase 1 — Design «Estirador»
- Papel quente e grafite, com um só acento terracota (#C2410C, contraste AA). Ilhas de "vidro" a flutuar sobre o modelo, para dar mais ecrã ao 3D (hoje fica com 73%).
- **1a (só CSS):** cores, tipografia, cantos, sombras, modo escuro. Corrige o título cortado, o aviso por cima da barra e o DeX em 2 filas.
- **1b (JS):** dock flutuante com grupos (Desenhar · Construir · Mobilar · Editar · Todas) e barra de opções por ferramenta. Inspector do objeto com medidas «− 2,10 m +» e acabamentos. Teclado de 4 colunas com m/cm/mm. Biblioteca com miniaturas 3D reais, pesquisa e favoritos. Cubo de vista. Guia inicial em 3 passos. Novo ecrã de atualização, splash e ícone.
- Layouts próprios para telemóvel na vertical e na horizontal, tablet e DeX (camadas à esquerda, inspector à direita).

## Fase 2 — Ferramentas
1. **Divisão num toque:** escreve `12;12` e a divisão aparece. Paredes ligam-se às existentes (juntas em T), altura por parede.
2. **Cotas permanentes e áreas** das divisões, com nome editável ("Sala 34,5 m²").
3. **Copiar, matriz e espelhar:** `5x` faz 5 cópias à mesma distância, `/5` divide o espaço.
4. **Rodar livre**, com transferidor, encaixe de 15° e ângulo escrito.
5. **Ver por dentro:** casa de bonecas (esconde as paredes da frente), raio X e corte de planta.
6. **Camadas automáticas** (paredes, mobília, cotas…): ligar, isolar, trancar.
7. **Planta 2D** vista de cima com cotas, para partilhar como imagem.
8. **Vários projetos** com miniaturas, mais modelos prontos de T0 a T3.
9. **Conta-gotas e um só balde** para cores e materiais.
10. **Círculo, arco e polígono.**
11. Painel do histórico, unidades m/cm/mm à escolha, vibração.

## Fase 3 — Biblioteca (casas portuguesas, medidas do RGEU)
- **Janelas:** 14 tipos num só construtor (fixa, batente 1–3 folhas, oscilo-batente, correr 2–4, elevar e correr, basculante, guilhotina, canto, óculo, porta-janela, marquise, claraboia). Opções: caixilharia de alumínio, PVC ou madeira, cor, quadrículas, estore com caixa, portadas, peitoril de pedra, grade, rede e abertura de 0 a 100%.
- **Portas:** 9 interiores e 6 exteriores (blindada, garagem seccionada, de celeiro, harmónio, pivotante…), com mão e sentido de abertura e o arco desenhado na planta.
- **Mais 85 objetos:** cozinha modular com tampo contínuo, cozinha em L e em U, casa de banho completa com bidé, toalheiro e termoacumulador, lareira e recuperador, beliche e berço, lavandaria, varanda com guarda de 1,10 m, escadas reta, em L, em U e caracol (regra de Blondel), tomadas e interruptores.
- **Mais 30 materiais:** azulejo português, mosaico hidráulico, calçada, microcimento, tijolo, mármores, madeiras e tecidos.
- **Colocação inteligente:** módulos de cozinha encostam uns aos outros, objetos de parede e de teto ficam à altura certa, divisões prontas (cozinha I/L/U, casa de banho).

## Fase 4 — Luz e cenas 3D
- Atualizar o Three.js (r128 para r170), com o código empacotado por esbuild.
- Dois modos: **Trabalho**, rápido como hoje, e **Apresentação**, com materiais realistas, sombras do sol, céu e iluminação ambiente.
- **Sol e luz:** hora, data, cidade e norte, com estudo solar.
- **Noite:** os candeeiros iluminam a casa.
- **9 estilos:** realista, sombreado, monocromático, raio X, linhas, esboço, maquete…
- **Cenas guardadas** com passeio animado. **Andar dentro da casa** a 1,6 m, com joystick e colisões. **Modo foto** que junta 16 a 64 imagens para sombras suaves.
- **Qualidade Baixa / Média / Alta / Foto,** com descida automática se o telemóvel ficar lento.

## Fase 5 — Qualidade (em cada versão)
- Testes automáticos, exame da interface, teste cego e teste de aceitação a correr antes de cada versão.
- Revisor e chefe de departamento em cada fase. Só sai quando o chefe aprovar.
- Teste real no S24 Ultra feito por ti (desempenho, caneta, atualização).

## Fica para depois (v0.5)
Vários pisos e lajes, telhados de 2 e 4 águas, exportar para PDF, OBJ, glTF e STL, texto, plano de corte livre, Follow Me, paredes curvas, escala. A realidade aumentada não funciona dentro desta app; vamos exportar o modelo para o abrir noutras apps.

## Equipa
Um agente por fase, cada um no seu ramo do git, revisto antes de juntar ao `main`:
- Plataforma e desempenho (fase 0)
- Design (fase 1)
- Ferramentas e motor (fase 2)
- Biblioteca (fase 3)
- Render 3D (fase 4)
- Revisor e chefe de departamento (fase 5)
