# Referência do kit

As coordenadas estão em unidades do mundo. O chão fica em `y = 0`. Um personagem tem cerca de 2,5 de altura e olha para +Z.

## story.json

| Campo | Tipo | Significado |
| --- | --- | --- |
| `id` | texto | Nome da pasta da história |
| `title` | texto | Título |
| `language` | `pt` ou `en` | Idioma, usado pelo transcritor |
| `duration` | número | Duração do filme em segundos |
| `width`, `height` | número, opcional | Tamanho do vídeo em pixels. Padrão: 1080 x 1920. Mini episódio: 1920 x 1080 |
| `background` | cor, opcional | Cor por trás do canvas |
| `voice.name`, `voice.style` | texto | Voz e orientação de interpretação do TTS |
| `audio` | lista | Sons da mistura, veja abaixo |
| `captions` | objeto | Legendas, veja abaixo |

Cada item de `audio`: `id` (único), `src`, `start`, `duration`, `track`, `volume`, e opcionalmente `mediaStart` (segundo do arquivo em que o som começa) e `fadeOut` (segundos).

`captions` aceita `top`, `fontSize`, `stroke`, `font`, `words` e `groups`. Cada grupo é `[primeiraPalavra, últimaPalavra, "texto"]`, com os índices do comando `words`, ou `{ "start": 0.2, "end": 2, "text": "..." }` quando ainda não há narração. Sem `top`, `fontSize` e `stroke`, o vertical usa 1300, 66 e 13, e o horizontal usa 905, 60 e 11.

## director.js

`createFilm({ duration, cue, shots, reset, build, fonts })` monta o filme e devolve uma promessa. Exporte como `ready`.

- `cue`: `[[nome, início, chicote], ...]`. `chicote` é `"R"`, `"L"`, `"U"` ou `null`. Os inícios são arredondados para o quadro mais próximo.
- `shots`: `{ nome(t, d) {...} }`.
- `reset()`: roda antes de cada plano.
- `build()`: cria cenários e elenco. Roda uma vez, depois das fontes e do renderizador.

`moodSetter(moods = MOODS, applyToWorld)` devolve `applyMood(nome)`. `applyToWorld(m)` recebe o clima, para aplicar céu ou janelas acesas do cenário.

`MOODS` tem `day`, `golden`, `dusk`, `night`, `interiorWarm`, `interiorCool` e `wallWarm`. Campos: `sunC`, `sunI`, `dir`, `skyC`, `gndC`, `hemiI`, `fillI`, `sky`, `exp`, `fog`, `lit`, `tint`, `vig`.

`cam(posição, alvo, opções)` posiciona a câmera. Opções: `t` e `seed` (tremor), `hh` (tamanho do tremor, padrão 0,012), `fov` (padrão 30), `roll`, `focus` (distância de foco, padrão a do alvo), `range` (distância em que o desfoque atinge o máximo), `dead` (faixa nítida em volta do foco), `maxR` (raio máximo em pixels, padrão 12).

`face(nome, t, seed, personagem)` devolve a expressão, ou `"blink"` nos instantes de piscar.

## engine.js

| Exportação | Uso |
| --- | --- |
| `THREE` | A biblioteca inteira |
| `W`, `H`, `FPS`, `INK` | Largura e altura do vídeo, 30 e a cor do contorno |
| `scene`, `camera`, `sun`, `hemi`, `fill` | Objetos globais |
| `rng(seed)` | Devolve um gerador pseudoaleatório determinístico |
| `clamp(x, a, b)`, `lerp(a, b, u)` | Matemática básica |
| `E` | Curvas: `lin`, `in`, `out`, `io`, `sine`, `back`, `spring` |
| `key(t, chaves)` | Interpolação por chaves `[tempo, valor, curva]` |
| `wob(t, seed, freq)` | Oscilação suave entre cerca de -1 e 1 |
| `M(geometria, material, { ink, cast, recv })` | Malha com contorno. `material` pode ser uma cor. `ink: 0` tira o contorno |
| `mat(cor, { rough, metal, emissive, ei, env })` | Material compartilhado |
| `texMat(textura, opções)` | Material com textura |
| `brass()`, `steel()` | Metais prontos |
| `at(obj, x, y, z, rx, ry, rz)` | Posiciona e devolve o objeto |
| `group(pai, ...filhos)` | Cria um grupo |
| `G` | Geometrias em cache: `box(l, a, p, raio)`, `cyl(rt, rb, a, seg)`, `sph(r)`, `tor(r, t)`, `plane(l, a)`, `circle(r)`, `lathe(id, pontos)`, `extrude(id, fnForma, opções)` |
| `canvasTex(l, a, desenha, { repeat, linear })` | Textura desenhada em canvas 2D |
| `aimShadow(x, y, z, tamanho, far)` | Recorta a sombra em volta do assunto |
| `setFog(cor, perto, longe)` | Névoa. `setFog(null)` desliga |
| `lens` | `focus`, `range`, `dead`, `maxR` |
| `look` | `exposure`, `vignette`, `bloom`, `tint`, `lift`, `grain` |

`lathe` e `extrude` usam `id` como chave de cache. Dois objetos diferentes precisam de ids diferentes.

## rig.js

`new Character(spec)` cria um personagem. Depois, `scene.add(c.root)`.

| Campo | Valores |
| --- | --- |
| `id` | Obrigatório e único |
| `coat` | Cor da roupa, obrigatória |
| `outfit` | `apron`, `uniform`, `coat`, `dress` |
| `hat` | `cap`, `derby`, `bun`, `flat`, `tufts`. Todos, menos `tufts`, usam `capColor` |
| `brows` | `bushy`, `thick`, `thin`, `none` |
| `mustache`, `mustacheColor` | `walrus`, `curl`, `thin`, `none` |
| `trim`, `cuff`, `shoe` | Cores de detalhe, punho e sapato |
| `blush`, `loupe` | Booleanos: bochecha rosada e lupa de relojoeiro |
| `scale`, `ink` | Escala e espessura do contorno (padrão 4,5) |
| `faces` | Expressões a preparar. Padrão: todas. Limite ao que usa em elencos grandes, porque cada uma é uma textura de 1024 px |

Expressões: `neutral`, `smile`, `smug`, `blink`, `shock`, `joy`, `worry`, `sideL`, `sideR`.

`c.place(true)` mostra e `c.place(false)` esconde. `c.pose(p)` aplica a pose, e os dois encadeiam.

| Campo de pose | Significado |
| --- | --- |
| `x`, `y`, `z`, `yaw`, `scale` | Posição, giro e escala |
| `lean`, `tilt` | Inclinação do tronco para frente e para o lado |
| `bob`, `squash` | Altura do quadril e amassar (positivo) ou esticar (negativo) |
| `head` | `[virar, assentir, inclinar]`. `assentir` positivo olha para baixo |
| `armL`, `armR`, `bendL`, `bendR` | Punho `[x, y, z]` no espaço do tronco e curvatura do braço |
| `footL`, `footR` | Pé `[x, y, z, rotação]` |
| `face`, `loupe` | Expressão e lupa (0 no olho, 1 na testa) |

Partes para pendurar objetos: `c.torso`, `c.head`, `c.handL`, `c.handR`.

`idle(t, seed, extra)` e `walk(fase, passada, altura)` devolvem campos de pose para espalhar em `pose()`. `blinkAt(t, seed)` diz se é hora de piscar. `makeMitten(pai, lado, { ink, cuff })` cria uma luva avulsa.

## props.js

| Objeto | Uso |
| --- | --- |
| `new Clock({ r, style, frame, shape, depth, ink, handColor })` | `.g`, `.set(h, m)`. `shape`: `round`, `octa`, `square`, `cuckoo`, `tall`. `style`: 0 a 4 |
| `new PocketWatch({ r, style, ink, lid })` | `.g`, `.set(h, m)`, `.setLid(ângulo)` |
| `makeNote(texto, { fontSize })` | Bilhete de 1,4 x 0,98, escrito à mão |
| `makeTag(texto, cor)` | Etiqueta |
| `makeCoin(r, rótulo)` | Moeda |
| `makeArm(lado, { cuff, ink, len })` | Braço solto para plano de mãos |
| `makeScrewdriver()` | Chave de fenda |
| `gearGeo(id, R, dentes, furo)` | Geometria de engrenagem |
| `dialTex(style)`, `tagTex(texto, cor)` | Texturas |

## sets.js

`buildStage({ x, floor, wall, trim, width, depth, height, sign })` é a sala neutra para começar: chão, quatro paredes e letreiro opcional. Devolve `{ root, X, wallZ, width, depth, height }`.

Os demais são cenários do piloto. Reaproveite ou copie para um arquivo da sua história e adapte, porque têm textos e placas próprios.

| Função | Campos úteis |
| --- | --- |
| `buildTown()` | `root`, `sky`, `skies`, `setLit(v)`, `setLamp(fn)`, `towerClock`, `bankDoors`, `bigSign`, `freeBoard`, `shop`, `doorX`, `wedge`, `sneak`. Banco em x = -8, loja em x = 4, mostrador da torre em cerca de (41, 24,6, 8) |
| `buildWorkshop(X)` | `root`, `benchY`, `clocks`, `watch1` a `watch3`, `tagDay`, `tagNight`, `coin`, `armCust`, `armKeep`, `armTool`, `driver`, `gears` |
| `buildVault(X)` | `root`, `doorPivot`, `wheel`, `note`, `noteY`, `shelves` |
| `buildCalendar(X)` | `root`, `flip` |

## Linha de comando

`node tools/story.mjs` sem argumentos lista tudo. `docs/PRODUCAO.md` explica cada etapa.
