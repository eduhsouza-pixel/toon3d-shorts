# Revisão do piloto (08/11/2026)

## Decisões criativas

- História aprovada: o relojoeiro, narração em inglês. As outras duas estão em `STORYLINES.md`.
- Cada minuto do golpe aparece em imagem: relógio em 6:00 contra torre em 5:50 e 6:10, depois a fatia vermelha de vinte minutos.
- O bilhete final não tem legenda, porque a frase já está escrita nele.
- O tique-taque faz o papel da música e para no último plano.

## O que foi medido

- `hyperframes check`: passou, sem erros.
- Render: 960 quadros, 1080 x 1920, 30 fps, 32,0 s, H.264 e AAC, GPU local.
- Áudio final: -14,3 LUFS, pico verdadeiro de -1 dB, sem clipping.
- 24 planos, média de 1,33 s.

## O que só foi olhado

Quadros de cada plano e tiras de movimento da caminhada, chicotes, torre, calendário e reação.

## O que ninguém conferiu

O som foi medido, não ouvido. A mixagem pode precisar de ajuste de ouvido.

## Plano mais fraco

"People called him a saint": a auréola funciona, mas os moradores tiram o chapéu quase escondidos atrás do relojoeiro. Com mais tempo, eu abriria o enquadramento e daria uma reação visível a cada morador.

## Limites deste piloto

- A atuação é por poses e curvas. Falta a sutileza de um animador.
- Não há música: o catálogo gratuito precisa da CLI `heygen`, que não está instalada.

## Avisos mantidos

- `timeline_track_too_dense`: legendas em dois trilhos, por desenho.
- `canvas_content_at_edge`: a cena 3D ocupa a tela inteira de propósito.
- Mensagens do compilador de shader do Direct3D, sem efeito visual.
