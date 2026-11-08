# Bíblia de estilo

Cada adjetivo aqui virou número. Os valores vêm do piloto `stories/relojoeiro` e estão no código do kit.

![Um quadro de cada plano do piloto](img/relojoeiro-planos.jpg)

## Formato

- 1080 x 1920, 30 fps, de 30 a 35 segundos.
- A narração é o relógio. O último plano segura cerca de 1,2 s depois da última palavra.

## Ritmo

- Plano médio entre 1,3 s e 1,9 s. O piloto tem 24 planos em 32 s.
- O corte cai no início da palavra que abre a imagem nova.
- Só o último plano pode passar de 2,5 s sem acontecer nada.
- O piloto usa 8 chicotes em 23 cortes. O corte seco é o padrão, e o chicote marca mudança de lugar ou de assunto.

## Personagens

- Cabeça esférica branca, raio 0,56, com rosto desenhado em textura de canvas.
- Membros de macarrão pretos: braço com raio 0,05 e perna com raio 0,062.
- Luvas brancas e corpo em forma de sino, com a roupa feita de poucos detalhes recortados.
- Cada personagem se distingue pela cor da roupa, pelo chapéu e pelo bigode, sem precisar de nome em tela.

## Tinta

- Contorno por casco invertido: 4,5 px nos personagens e de 2 a 3 px nos cenários.
- O traço afina com a distância, com fator `clamp(9 / distância, 0.32, 1.4)`, e pega a cor da névoa ao longe.

## Luz

- Sol direcional com sombra suave PCF de 4096 px, mais luz hemisférica e uma luz de preenchimento que acompanha a câmera.
- Sete climas prontos em `MOODS`: `day`, `golden`, `dusk`, `night`, `interiorWarm`, `interiorCool`, `wallWarm`.
- `aimShadow` recorta o mapa de sombra em volta do assunto de cada plano: de 3 a 14 unidades.

## Lente e cor

- Desfoque por profundidade com 44 amostras e raio máximo de 1 a 16 px, conforme o plano.
- Vinheta de 40% a 50%, grão de 1,2% e tone map neutro Khronos.
- Brilho só em luminância acima de 1,05, com força 0,2. Bloom na imagem toda é erro.

## Movimento

- A câmera nunca para: tremor de mão de 0,002 a 0,06, sobre um deslocamento lento.
- Chicote de 10 quadros centrado no corte, com 32 subamostras de motion blur e obturador de 1/30 s. O percurso é de cerca de 1,25 largura de quadro em qualquer lente.
- Reação com antecipação: agacha em 0,07 s, estica até 0,2 s e assenta até 0,42 s (`squash`).
- Toda chegada usa `E.back` ou `E.out`. Movimento linear fica só para coisas mecânicas.
- Personagem parado respira: use sempre `idle(t, seed)`, e `face()` para piscar.

## Legendas

- Nunito 900, 66 px, branco com contorno preto de 13 px, topo em 1300 px.
- De 1 a 4 palavras por vez, entrando com escala de 0,84 a 1 em 0,11 s.
- Palavra escrita na cena não ganha legenda.

## Som

- Voz masterizada em `loudnorm` com alvo de -15,5 LUFS. A mistura final fica perto de -14 LUFS com pico de -1 dB.
- Uma cama que acompanha a tensão e para seco no último plano. No piloto é um tique-taque que sobe de 18 s a 24 s e para em 29,47 s.
- Efeitos só em ações visíveis. Whoosh entra de 0,15 s a 0,22 s antes do corte, com volume entre 0,45 e 0,55.

## Proibido

- Vazio preto como fundo. Monte uma parede, mesmo que apareça só na fresta.
- Bloom em toda a imagem.
- Legenda repetindo o que está escrito na cena.
- Rosto trocando de expressão sem antecipação.
- Objeto importante encoberto por outro no enquadramento estreito.
- Silhueta, marca, personagem ou enquadramento reconhecível de outra obra.
