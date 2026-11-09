# Toon3D Shorts: manual para agentes de IA

Este repositório produz Shorts verticais de cerca de 30 segundos e mini episódios horizontais de até uns 6 minutos em 3D toon, feitos só com código: Three.js dentro do HyperFrames. Nenhum modelo de vídeo é usado. Cada história é um filme determinístico que renderiza igual toda vez.

Vale para qualquer IA. Se você tem terminal, siga este arquivo. Se você só tem chat, siga `prompts/chat-sem-terminal.md`.

## Regras que não mudam

1. **Não gere voz sem aprovação.** O roteiro precisa ser aprovado por uma pessoa antes do TTS, porque a geração pode ter custo. O comando `voice` exige `--approved` por esse motivo.
2. **A chave fica no `.env`.** Carregue `GEMINIAPIKEY` sem imprimir o valor. O `.env` nunca entra em commit nem em pacote de entrega.
3. **A história precisa ser própria.** Enredo, nomes, personagens e áudio não podem vir de vídeo de referência, a menos que a pessoa tenha o direito de usá-los. O que se reaproveita é o tipo de produção: ritmo, câmera, contorno, luz e legenda.
4. **Ficção não é fato.** Não escreva título, descrição ou narração dizendo que uma história inventada aconteceu.
5. **Tudo é função do tempo.** Em `film.js` não pode haver `Math.random()`, `Date.now()`, temporizadores, rede ou estado guardado entre quadros. Use `rng(seed)` e `wob(t, seed)`.
6. **Não edite arquivos gerados.** `index.html`, `compositions/*`, `assets/world/config.js` e `CREDITS.md` são escritos pelo `build`. Mude `story.json`.
7. **Não edite a cópia do kit dentro da história.** Para objeto ou cenário só daquela história, crie um arquivo novo em `assets/world/` e importe em `film.js`. Melhoria geral vai em `kit/`, seguida de `kit-sync`.
8. **Não publique nem envie nada sem pedido explícito.** Render pronto fica na máquina até a pessoa decidir.
9. **Sons CC BY exigem crédito.** O `build` lista em `CREDITS.md` os que a história usa. Esse texto vai na descrição do vídeo.

## Ordem de trabalho

| Passo | O que fazer | Onde ler |
| --- | --- | --- |
| 1 | Rode `node tools/story.mjs doctor` | |
| 2 | Proponha três histórias e deixe a pessoa escolher | `docs/ROTEIRO.md` |
| 3 | Escreva a narração e peça aprovação do texto final | `docs/ROTEIRO.md` |
| 4 | `node tools/story.mjs new <história> --title "Título" --lang pt` | |
| 5 | Salve o texto em `narration.txt` | |
| 6 | `node tools/story.mjs voice <história> --approved` | `docs/PRODUCAO.md` |
| 7 | `node tools/story.mjs fit <história>` até a voz caber na duração | `docs/PRODUCAO.md` |
| 8 | `node tools/story.mjs words <história>` lista os tempos das palavras | `docs/PRODUCAO.md` |
| 9 | Preencha as legendas e os sons em `story.json` | `docs/API.md` |
| 10 | Escreva os planos em `assets/world/film.js` | `docs/PLANOS.md`, `docs/API.md` |
| 11 | `check`, `snapshot`, olhe os quadros e corrija | `docs/QA.md` |
| 12 | `render`, meça o áudio e escreva `REVIEW.md` | `docs/QA.md` |

Antes de escrever planos, leia `docs/ESTILO.md` e `stories/relojoeiro/assets/world/film.js`, o exemplo completo.

## O que muda em cada história

| Arquivo | Papel |
| --- | --- |
| `narration.txt` | Texto aprovado |
| `story.json` | Título, duração, sons e legendas |
| `assets/world/film.js` | Elenco, cenários, cortes e um plano por função |
| `assets/world/<outros>.js` | Objetos e cenários só desta história |
| `REVIEW.md` | O que foi medido, o que foi olhado e o que ninguém conferiu |

## Comandos

Todos partem da raiz do repositório.

```bash
node tools/story.mjs doctor
```

```bash
node tools/story.mjs new minha-historia --title "Minha história" --lang pt
```

```bash
node tools/story.mjs check minha-historia
```

```bash
node tools/story.mjs snapshot minha-historia --no-end --at 0.1,3,6,9,12
```

```bash
node tools/story.mjs render minha-historia
```

Sem argumentos, `node tools/story.mjs` lista todos os comandos. Em máquina sem GPU, use `render <história> --software`.

## Quando considerar pronto

- `check` passa sem erros. Os avisos `canvas_content_at_edge` e `timeline_track_too_dense` são esperados neste formato.
- Você olhou ao menos um quadro de cada plano e uma tira de movimento de cada chicote.
- O MP4 tem 1080 x 1920 no Short ou 1920 x 1080 no mini episódio, 30 fps, e o áudio fica perto de -14 LUFS com pico máximo de -1 dB.
- `REVIEW.md` existe e diz com honestidade o que não foi conferido. Se você não consegue ouvir, escreva que o som foi medido e não ouvido.
- A resposta final informa a pessoa sobre qualquer etapa pulada.
