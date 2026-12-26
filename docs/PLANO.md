# Skretch Down — plano revisto (26/12/2026)

Objetivo: um modelador ao estilo SketchUp, para Android com S Pen, pensado para desenhar e mobilar casas com medidas exatas. É uma app instalada (APK), com versões no GitHub e atualização automática ao abrir.

## Já feito (v2)
- Motor de arestas e faces planas: faces automáticas, divisão de faces, porta encostada ao chão, aberturas que atravessam a parede, paredes ocas, telhados.
- Inferência (eixos, pontos, meios, arestas, guias), bloqueio de eixo, passos de medida, lupa e teclado de medidas.
- Ferramentas: Selecionar, Linha, Retângulo, Push/Pull, Mover, Offset, Fita, Pintar, Apagar.
- Exame 40/42 e teste cego 16/20. As falhas restantes são a junção chão/parede e um falso alarme.

## Fase A — Plataforma (agente de plataforma)
1. Estrutura Capacitor + Android, three.js local, versão.
2. Atualização automática: ao abrir, verifica a release e pergunta; pacote web sem reinstalar e APK quando muda a parte nativa.
3. GitHub Actions: release com APK assinado + zip web em cada tag `vX.Y.Z`.
4. Chave de assinatura: criada uma vez e guardada no teu PC. Tu colas os segredos no GitHub (eu nunca escrevo segredos).

## Fase B — Motor (agente do motor)
1. Componentes e grupos (instâncias isoladas, mover, rodar 90°, explodir).
2. Ferramenta Parede: desenhas a linha (ex. 12 × 12) e ela fica logo parede com espessura e altura definidas, cantos limpos, interior oco e chão.
3. Recorte de aberturas: janelas e portas colocadas numa parede abrem o vão sozinhas.

## Fase C — Biblioteca (agente da biblioteca)
Sofás, poltronas, mesas (jantar, centro, cabeceira, secretária), cadeiras, camas, roupeiros, cómodas, estantes, móvel de TV, cozinha (bancadas, armários, frigorífico, fogão), casa de banho (sanita, lavatório, base de duche, banheira), candeeiros (teto, pé, mesa), televisão, computador e monitor, tapetes, plantas simples. Janelas (fixa, batente 1 e 2 folhas, correr, basculante) e portas (simples, dupla, correr), com medidas editáveis. Rodapés automáticos. Materiais de chão (madeira, mosaico, pedra, alcatifa).

## Fase D — Interface (eu)
- Ferramenta Parede, com a espessura, a altura e o alinhamento no painel.
- Painel Biblioteca: categorias, pré-visualização e medidas editáveis. Toca e coloca: assenta no chão, encosta à parede e roda de 90 em 90°.
- Ferramenta Chão (tocar numa divisão para pôr o material) e Rodapé (tocar numa divisão).
- Painel Definições: unidades, altura e espessura das paredes, passo da grelha, encaixes, lupa, vibração, tema, modo do dedo, sensibilidade da órbita.
- Rodar e copiar componentes. Esconder ou isolar camadas (paredes, mobília, cotas).
- Cotas permanentes (medidas desenhadas) e áreas das divisões.

## Fase E — Qualidade
- Revisor: revê o código de cada fase (erros, robustez, desempenho no telemóvel).
- Chefe de departamento: aprova ou chumba contra os teus pedidos, com o exame, o teste cego e novos testes (casa 12 × 12 com paredes, portas, janelas e mobília).
- Só sai uma versão quando o chefe aprova.

## Riscos
- O APK é construído no GitHub Actions. Aqui não consigo correr um telemóvel Android, por isso o primeiro teste real é teu.
- A atualização sem reinstalar cobre a interface e o motor. Mudanças nativas pedem instalar o APK novo, e o Android obriga a confirmar.
