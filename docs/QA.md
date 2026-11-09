# Revisão

Um `check` aprovado não mostra como o filme ficou. Olhe os quadros.

## Rotina

```bash
node tools/story.mjs check <h>
```

Quadros de cada plano, um pouco depois do início de cada um:

```bash
node tools/story.mjs snapshot <h> --no-end --at 0.3,1.7,3.1
```

Tira de movimento em volta de um chicote ou gesto, com 8 quadros:

```bash
node tools/story.mjs snapshot <h> --range 2.72,2.9 --frames 8
```

As imagens ficam em `stories/<h>/.hyperframes/artifacts/`, junto com uma `contact-sheet`.

## O que procurar em cada plano

- O assunto está legível no celular, no formato do vídeo (9:16 ou 16:9), e acima da faixa da legenda.
- Nada entra na frente do rosto ou do objeto principal.
- Há um fundo atrás de tudo, sem vazio preto.
- A sombra existe e não aparece cortada.
- O texto em cena está nítido, com foco em cima dele.

## Problemas já vistos e como resolver

| Sintoma | Causa | Solução |
| --- | --- | --- |
| Imagem lavada ou brilhando inteira | Bloom alto | Mantenha `look.bloom` em 0,2. Só material emissivo passa de 1,05 |
| Tremor em superfícies paralelas (lupa, mostrador) | Z-fighting | Afaste as faces em ao menos 0,002 |
| Plano mostra as costas das pessoas | Câmera do lado errado | Personagem olha para +Z. Ponha a câmera com Z maior |
| Personagem escondido atrás de coluna | Enquadramento estreito | Mude a posição, não o tamanho da coluna |
| Mostrador enterrado no corpo do relógio | Frente do objeto calculada errada | Use a profundidade real da frente de cada formato (`zf` em `Clock`) |
| Vazio preto atrás de porta aberta | Não existe nada ali | Coloque uma parede simples no fundo |
| Sombra que lembra personagem famoso | Formas redondas no contorno | Redesenhe em perfil, com outros volumes |
| Lua ou sol enormes | Teleobjetiva amplia o céu | Reduza no cenário ou tire do plano |
| Chicote com cópias em degraus | Poucas subamostras para o percurso | Mantenha `WHIP_SAMPLES` em 32 e o chicote em 5 quadros de cada lado do corte |
| Objeto na mão cobrindo rostos | Primeiro plano grande | Reduza e desloque para o canto |
| Prateleiras fora do quadro | Cenário largo demais para 9:16 | Corredor estreito, mais uma grande angular |
| Sombra desaparece ou serrilha | `aimShadow` com tamanho errado | Use um tamanho só um pouco maior que o assunto |
| Texto do canvas em fonte padrão | Fonte não carregada | Liste em `fonts` de `createFilm` e declare `@font-face` |

## Áudio

Meça o MP4 final:

```bash
ffmpeg -hide_banner -nostats -i stories/<h>/renders/<h>.mp4 -af ebur128=peak=true -f null -
```

Alvo: perto de -14 LUFS integrado e pico verdadeiro no máximo em -1 dB. Se a voz estiver baixa, confira se o `fit` foi usado. Se a cama competir com a voz, baixe o `volume` dela em `story.json`.

Medir não é ouvir. Quem não consegue ouvir registra isso em `REVIEW.md`.

## Vídeo final

```bash
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration -of default=nw=1 stories/<h>/renders/<h>.mp4
```

## Modelo de REVIEW.md

```markdown
# Revisão de <história>

## Decisões criativas
## O que foi medido
Render, duração, LUFS, pico.
## O que só foi olhado
Quais quadros e tiras.
## O que ninguém conferiu
## Plano mais fraco
Qual é, e o que faria com mais tempo.
```
