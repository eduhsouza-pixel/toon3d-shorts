# O que este projeto usa do HyperFrames

O HyperFrames renderiza HTML como vídeo: ele pausa a página, avança quadro a quadro e captura cada um. Daí vem a regra principal: o que aparece na tela precisa depender só do tempo. Versão fixada em `package.json`: 0.9.23.

## O que o `build` já garante

- `index.html` com a duração certa em `data-duration`, as composições `world` e `captions`, e cada som como `<audio>` com `id`, `class="clip"`, `data-start` e `data-duration`.
- A timeline raiz e a de cada composição registradas em `window.__timelines`.
- `window.__hf.buildReady["world"]` aguardando o filme ficar pronto, para o render não começar antes.
- Three.js local via importmap. A cópia em `assets/vendor/three` é a r181.

## O que depende de você

- O evento `hf-seek` chama o desenho do quadro. Isso já está em `createFilm`. Não crie outro laço de animação, nem `requestAnimationFrame`.
- Nada de `Math.random()`, `Date.now()`, `fetch` ou temporizadores no filme.
- Toda textura e geometria é criada uma vez, em `build()`. Um plano só muda posição, rotação, visibilidade e opacidade.
- Geometria recriada por quadro precisa de `dispose()`, como a fatia de 20 minutos em `S.twenty`.
- Fontes só por `@font-face` local. A exceção é a Nunito, que o HyperFrames traz embutida.

## Avisos esperados no `check`

- `canvas_content_at_edge`: a cena 3D ocupa a tela inteira de propósito.
- `timeline_track_too_dense`: as legendas alternam entre dois trilhos.

## Studio

```bash
node tools/story.mjs preview <história>
```

O Studio abre no navegador. Ele edita as tags geradas, então qualquer ajuste feito ali e que deva durar precisa voltar para `story.json`. O próximo `build` sobrescreve o HTML.

## Atualizar a versão

Troque o número em `package.json`, rode `npm install` e confirme com `npm test`. Depois renderize uma história antiga e compare com o MP4 anterior.
