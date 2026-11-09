# Como escrever planos

Um plano é uma função `S.nome(t, d)`. `t` são os segundos desde o início do plano e `d` é a duração. A função coloca tudo no lugar para aquele instante. Antes de cada plano, `reset()` esconde o que for opcional, então um plano não depende do anterior.

## Ordem dentro de um plano

```js
quarto(t, d) {
  setSets(true, false);            // 1. qual cenário aparece
  applyMood("interiorWarm");       // 2. luz: sempre antes de aimShadow
  hero.place(true).pose({ ...idle(t, 5), x: 0, z: 0.2, face: face("smile", t, 5, hero) }); // 3. elenco
  const u = clamp(t / d);          // 4. câmera, com deslocamento lento
  cam([0, 1.9, 3.6 - u * 0.5], [0, 1.95, 0.2], { t, seed: 7, fov: 28, focus: 3.3, range: 3, dead: 0.3, maxR: 14 });
  aimShadow(0, 1.5, 0, 6);         // 5. sombra em volta do assunto
}
```

Use `seed` diferente em cada plano, para os tremores de mão não se repetirem.

## A lista de cortes

```js
const CUE = [
  ["eye", 0, null],
  ["free", 2.8, "R"],   // entra com chicote para a direita
  ["tower", 5.55, "U"], // entra com chicote para cima
];
```

O início é o momento da palavra que abre o plano. O chicote acontece em volta desse instante, e os dois planos precisam estar prontos para ele: `"R"`, `"L"` ou `"U"`.

## Vários cenários

Monte cada cenário longe dos outros, no eixo X, e mostre um de cada vez. O piloto usa a cidade em 0, a oficina em 300, o cofre em 600 e o calendário em 900.

```js
const SHOPX = 300;
function setSets(town, shop) { T.root.visible = town; WS.root.visible = shop; }
```

## Receitas de câmera do piloto

Distâncias em unidades do mundo. O personagem tem cerca de 2,5 de altura.

| Plano | Câmera até o assunto | fov | Lente | Tremor |
| --- | --- | --- | --- | --- |
| Olho e rosto em close | 1,7 a 3,3 | 28 | `maxR: 15, range: 3, dead: 0.3` | 0,012 |
| Objeto na mesa, de cima | 4,4 a 5,5 | 26 a 30 | `maxR: 8 a 10, range: 1 a 2, dead: 0.35 a 0.8` | 0,012 |
| Macro quase rente | 1,9 | 22 | `maxR: 16, range: 0.9, dead: 0.25` | 0,012 |
| Fila na rua, em diagonal | 12 | 24 | `maxR: 10, range: 7, dead: 1` | 0,02 |
| Corpo inteiro | 7 | 26 | `maxR: 11, range: 11, dead: 1.1` | 0,012 |
| Contra-plongée de prédio | 16 a 17 | 28 a 30 | `maxR: 2, range: 40, dead: 5` | 0,02 |
| Torre distante, teleobjetiva | 15 a 21 | 25 a 26 | `maxR: 1 a 4` | 0,05 |
| Grande angular de corredor | 8,7 | 76 | `maxR: 3, range: 12, dead: 2` | 0,01 |
| Bilhete final | 2,3 | 30 | `maxR: 12, range: 0.8, dead: 0.3` | 0,002 |

## Pensar em 9:16

- A largura é pequena: com fov 30, a 7 unidades de distância cabem cerca de 2,1 de largura. Duas pessoas lado a lado pedem 10 ou mais.
- Empilhe em profundidade e em altura em vez de espalhar para os lados.
- Deixe o rosto e o objeto principal acima de 1300 px, onde a legenda começa.
- Texto em cena precisa ocupar ao menos 60% da largura para ser lido no celular.
- Olhe o que fica atrás do assunto. Em plano estreito, um poste ou coluna vira parte da cabeça.
- Em plano de cima, recue a câmera em Z cerca de metade da altura. Olhar exatamente para baixo deixa a orientação instável, e o texto gira.
- Para um bilhete de largura 0,8 caber com folga em fov 30, a câmera precisa estar a cerca de 3 de distância.

## Animar com `key`

```js
const x = key(t, [[0, -1.9], [0.34, -0.55, E.out], [0.62, -0.55], [0.96, -1.5, E.io]]);
```

Cada linha é `[tempo, valor, curva]`. A curva vale para o trecho que termina naquela chave, e sem curva é `E.io`. Funciona também com listas de números: `key(t, [[0, [0, 0, 0]], [1, [1, 2, 3]]])`.

## Atuação

```js
// andar: walk() mexe pernas e braços no lugar; quem desloca é você
const w = walk(t * 1.8, 0.3, 0.14);
hero.place(true).pose({ ...w, x: -11.6 + t * 3.2, z: -0.9, yaw: Math.PI / 2 });

// reação: agacha, estica e assenta
const take = key(t, [[0, 0.2], [0.07, 1, E.io], [0.2, -1, E.out], [0.42, 0, E.io]]);
hero.pose({ ...idle(t, 11), squash: take * 0.55, face: t > 0.09 ? "shock" : "neutral" });
```

- Um personagem caminha em +Z local. `yaw: Math.PI / 2` faz andar em +X.
- Troque a expressão durante um movimento, nunca com o corpo imóvel.
- Pulsos ficam em coordenadas do tronco: `armR: [lado, altura, frente]`. Braço levantado é algo como `[0.42, 0.95, 0.2]`.

## Objeto novo

Um objeto é um grupo de primitivas com contorno.

```js
const caixa = group(scene);
caixa.add(at(M(G.box(1, 0.6, 1, 0.04), "#8a5a30", { ink: 3 }), 0, 0.3, 0));
caixa.add(at(M(G.cyl(0.1, 0.1, 0.3, 16), brass(), { ink: 2 }), 0, 0.75, 0));
```

Para texto, desenhe num `canvasTex` e aplique com `texMat`. Use as fontes `CaveatLocal` (letra de mão), `PlayfairLocal` (serifada) e `OswaldLocal` (condensada).

## Mão em primeiro plano

Para um objeto que acompanha a câmera, faça `scene.add(camera)` e pendure o grupo na câmera. O piloto usa isso para o foco alternar entre o relógio de pulso e a torre ao fundo (`watchVsTower`).

## Pensar em 16:9

- Com o mesmo `fov`, a altura do quadro não muda. Um plano escrito para 9:16 continua enquadrando o personagem do mesmo jeito e só revela mais dos lados.
- Olhe os lados de cada plano: cenário que acaba, objeto escondido e porta aberta aparecem aqui.
- Use o lado livre do quadro. O gancho pode ter o texto à esquerda e o personagem à direita, sobre fundo preto.
- Mantenha o assunto acima da legenda, que fica em `top: 905`.
- O plano médio pode subir para cerca de 2 s. Mural com cartões, tira de bilhetes e calendário seguram bem a narração explicativa.
- Bilhete que fecha a cena precisa ocupar metade da altura do quadro. Texto escrito em cena não ganha legenda.
- Quem carrega objeto deve andar de modo que a mão ocupada fique do lado da câmera.
