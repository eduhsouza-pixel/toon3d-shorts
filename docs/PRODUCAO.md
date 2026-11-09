# Produção passo a passo

Os comandos partem da raiz do repositório. `<h>` é o nome da história.

## Preparar a máquina

Requisitos: Node 22 ou mais novo e ffmpeg no PATH. Python 3 só é necessário para voz e tempos de palavra.

```bash
npm install
```

```bash
python -m venv .venv
```

Instale as dependências de Python com o `pip` desse ambiente: `.venv/bin/pip install -r requirements.txt` no Linux e no macOS, ou `.venv\Scripts\pip install -r requirements.txt` no Windows. Para usar outro ambiente, defina `TOON3D_PYTHON` com o caminho do executável.

Copie `.env.example` para `.env` e preencha `GEMINIAPIKEY`. Depois confira tudo:

```bash
node tools/story.mjs doctor
```

## Voz

Só depois da aprovação do texto. O Gemini pode cobrar.

```bash
node tools/story.mjs voice <h> --approved --style "Sly, intimate storyteller in American English."
```

O resultado é `assets/audio/narration-raw.wav`. Para usar outro TTS, ou uma voz gravada, coloque nesse caminho um WAV PCM de 16 bits e pule este comando.

## Encaixar na duração

```bash
node tools/story.mjs fit <h>
```

O `fit` encurta as pausas, masteriza e escreve `assets/audio/narration.wav`. Ele também registra a voz em `story.json` e aumenta a duração do filme se a voz não couber.

Para acelerar, use `--tempo 1.07`, o valor do piloto. Se precisar de mais que 1,1, prefira encurtar o texto. Outras opções: `--keep` (pausa que sobra, 0,16 s), `--min` (menor pausa que é mexida, 0,22 s), `--last` e `--last-at` (pausa maior antes da frase final, em segundos do áudio original).

## Tempos das palavras

```bash
node tools/story.mjs words <h>
```

O comando grava `assets/audio/narration-words.json` e lista índice, início e palavra. O índice é o que as legendas usam. O transcritor pode dividir ou trocar palavras ("clock maker", "10"), então confira a posição pelo som da frase. Texto de legenda vem do roteiro aprovado, nunca da transcrição.

Na primeira execução o modelo é baixado uma vez.

## Mini episódio em 16:9

Em `story.json`, defina `"width": 1920` e `"height": 1080`. Se a história foi criada antes de o kit aceitar outros tamanhos, rode `kit-sync` nela.

Para o ritmo de conversa, use `fit <h> --keep 0.36`. O padrão corta pausas demais em texto longo: 357 s de voz bruta viraram 289 s, contra 315 s com `--keep 0.36`. Para segurar a pausa antes da frase final, some `--last 1.0 --last-at S`, com S em segundos do áudio bruto.

A referência medida foi 924 palavras transcritas em 5:15. O render do mini de 2:43 levou 16 min, cerca de 6 min por minuto de filme, então rode em segundo plano.

## Legendas

Em `story.json`, agrupe de 1 a 4 palavras: `[primeira, última, "texto"]`. O `build` calcula os tempos. Deixe de fora a frase que aparece escrita na cena.

## Planos

Escreva `assets/world/film.js` seguindo `docs/PLANOS.md`. Os inícios em `CUE` saem da lista do comando `words`.

## Sons

Cada som é uma linha em `audio` de `story.json`. Os efeitos prontos ficam em `assets/audio/sfx/`.

| Arquivo | Uso |
| --- | --- |
| `whoosh-a.wav`, `whoosh-b.wav`, `whoosh-c.wav` | Chicotes: 0,15 s a 0,22 s antes do corte |
| `click.mp3` | Tampa, botão, gesto pequeno |
| `coin.mp3` | Moeda |
| `paper.mp3` | Papel, página (CC BY) |
| `lock.mp3` | Trava (CC BY) |
| `door.mp3` | Porta pesada |
| `tick.mp3` | Tique-taque, base da cama |

Para aproveitar só um trecho do arquivo, use `mediaStart`. Para terminar suave, use `fadeOut`.

Cama que acompanha a tensão e para seco, como no piloto:

```bash
ffmpeg -y -stream_loop 5 -i assets/audio/sfx/tick.mp3 -t 29.47 -af "volume='if(lt(t,18.17),0.8,if(lt(t,24.13),0.8+0.55*(t-18.17)/5.96,1.35))':eval=frame,afade=out:st=29.43:d=0.04" -ar 48000 -ac 2 -c:a pcm_s16le assets/audio/tick-bed.wav
```

## Revisar e renderizar

Veja `docs/QA.md`.

```bash
node tools/story.mjs render <h>
```

O arquivo sai em `stories/<h>/renders/<h>.mp4`. Numa RTX 4050, 32 s de filme levam cerca de 70 s. Sem GPU, use `--software`, que é muito mais lento. Para um teste rápido, use `--draft`.

## Atualizar o kit

Depois de melhorar algo em `kit/`:

```bash
node tools/story.mjs kit-sync <h>
```

Cada história guarda a sua cópia do kit de propósito: mudar o kit não altera histórias antigas até você sincronizá-las.
