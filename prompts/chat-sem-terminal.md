# Prompt: IA de chat, sem acesso aos arquivos

Use quando a IA só conversa, como numa janela de chat.

1. No computador, gere o pacote de contexto:

```bash
node tools/story.mjs pack --full
```

2. Anexe `dist/contexto-ia.md` à conversa, ou cole o conteúdo.
3. Envie o texto abaixo.

```text
O arquivo anexo é o manual completo e o código de um projeto de Shorts em 3D toon. Você não tem terminal: quem roda os comandos sou eu.

Quero uma história sobre: [TEMA OU IDEIA].
Idioma: [português ou inglês].

Etapas:
1. Proponha três histórias diferentes e espere minha escolha.
2. Escreva a narração completa e espere minha aprovação.
3. Depois que eu mandar a lista de palavras do comando words, entregue os arquivos completos story.json e assets/world/film.js, prontos para colar, seguindo docs/PLANOS.md e docs/ESTILO.md.
4. Quando eu mandar os quadros do comando snapshot, aponte o que corrigir, usando docs/QA.md.

Entregue sempre arquivos inteiros. Diga quais comandos devo rodar a seguir.
```

Sem visão de imagens, a IA não consegue revisar quadros. Nesse caso, a revisão visual fica com você.
