# Toon3D Shorts

Shorts verticais de cerca de 30 segundos e mini episódios horizontais de até uns 6 minutos em 3D toon, feitos só com código. Personagens, cenários, câmera, luz e legendas saem de Three.js dentro do [HyperFrames](https://hyperframes.heygen.com). Nenhum modelo de vídeo é usado, e cada render sai igual ao anterior.

![Um quadro de cada plano do filme de exemplo](docs/img/relojoeiro-planos.jpg)

## O que tem aqui

| Pasta | Conteúdo |
| --- | --- |
| `kit/` | Motor de render, boneco, objetos, cenários, Three.js, fontes e sons |
| `template/` | Ponto de partida de toda história nova |
| `stories/relojoeiro/` | Exemplo completo de 32 s com 24 planos |
| `tools/` | Linha de comando e ferramentas de áudio |
| `docs/` | Estilo, roteiro, produção, planos, API e revisão |
| `prompts/` | Textos prontos para colar em qualquer IA |

## Instalar

Precisa de Node 22 ou mais novo e de ffmpeg no PATH. Python 3 só é usado para voz e tempos de palavra.

```bash
npm install
```

```bash
node tools/story.mjs doctor
```

O `docs/PRODUCAO.md` mostra como preparar o Python e a chave do Gemini TTS.

## Ver funcionando

```bash
node tools/story.mjs render relojoeiro
```

O vídeo sai em `stories/relojoeiro/renders/relojoeiro.mp4`.

## Fazer uma história nova

```bash
node tools/story.mjs new minha-historia --title "Minha história" --lang pt
```

Depois edite `narration.txt`, `story.json` e `assets/world/film.js` na pasta criada. O caminho completo está em `AGENTS.md`.

## Usar com IA

| Ferramenta | Como |
| --- | --- |
| Codex, Cursor, Windsurf e outros que leem `AGENTS.md` | Abra o repositório e peça a história |
| Claude Code | `CLAUDE.md` importa o `AGENTS.md` |
| Gemini CLI | `GEMINI.md` importa o `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md` aponta para o `AGENTS.md` |
| IA de chat, sem terminal | Siga `prompts/chat-sem-terminal.md` |

O texto pronto para pedir uma história está em `prompts/nova-historia.md`.

## Licenças

O código deste repositório está sob a licença MIT, em `LICENSE`. Os componentes de terceiros mantêm as próprias licenças, listadas em `THIRD_PARTY.md`. Sons CC BY exigem crédito onde o vídeo for publicado, e cada história gera o seu `CREDITS.md`.
