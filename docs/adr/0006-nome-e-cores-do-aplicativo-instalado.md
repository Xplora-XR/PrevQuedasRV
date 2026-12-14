# Aplicativo instalado passa a se chamar "Previne Quedas VR", em Floral White

Com a nova identidade visual (Figma, `docs/identidade/`), o logo e o domínio dizem "previne quedas (VR)", e as cores são Floral White, Dusk Blue, Neon Ice e Amber. O manifest e o `index.html` diziam "Prev'quedasRV"/"PrevQuedas", em `#009293`. Decidimos alinhar o que aparece na tela inicial do Android:

- `name` e `<title>`: "Previne Quedas VR". O `short_name` é "Previne Quedas", ou "PrevineQuedas" se o launcher do aparelho de teste truncar.
- `background_color` e `theme_color` (manifest e `<meta name="theme-color">`): `#FFFAF3` (Floral White). Assim a splash do Chrome emenda na Vinheta, que começa com o símbolo no centro sobre o mesmo fundo.
- Ícones `any` gerados do ícone de fundo claro (é o que a splash mostra). O ícone `maskable` é gerado do ícone de fundo escuro, o ícone do app no Figma, com o símbolo ~4% menor para caber na zona segura.

Trocamos agora, enquanto há poucas instalações, porque o rótulo e o ícone na tela inicial de quem já instalou mudam a cada troca. "PrevQuedasRV" continua sendo o nome do repositório e do código.

## Considered Options

- **Manter o nome atual e trocar só cores e ícones**: o ícone diria "PrevQuedas" e o logo "previne quedas". A troca do nome ficaria para depois, com mais instalações.

## Consequences

- Quem já instalou vê o rótulo e o ícone mudarem quando o Chrome atualizar o WebAPK, às vezes com um aviso. Não precisa reinstalar, porque a identidade do app é a origem (ADR 0001).
- O `tools/homolog.js` encontra o `theme-color` e o `<title>` por regex, não por texto exato. Mudar cor ou título de novo não quebra o build da Homologação, que usa a cor Amber `#ECA400`, o nome "Previne HML" e o ícone âmbar `icone-homologacao.svg` (issue #36).
