# Identidade visual

Marca do PrevQuedasRV ("previne quedas (VR)"), definida no Figma, e referências para levá-la ao App do visitante.

**Fonte da verdade:** o arquivo do Figma. Link: _(adicionar)_

Esta pasta é documentação. Ela não é publicada pelo GitHub Pages nem entra no pré-cache do Aplicativo instalado. O que o app usa em tempo de execução fica em `public/` (veja [Do Figma para o app](#do-figma-para-o-app)).

## Conteúdo

| Arquivo                    | O que é                                                                                                                                                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `referencia-abertura.html` | Proposta de roteiro da animação de abertura, tokens (cores, tipografia, forma, movimento), regras de uso e restrições do código atual. Abra no navegador. **É uma proposta**: as decisões saem do `/grill-with-docs` e vão para o `GLOSSARY.md`, `docs/adr/` e a issue da feature. |
| `figma/`                   | SVGs exportados do Figma, **sem edição**. Ao atualizar a marca, exporte de novo e substitua o arquivo, mantendo o nome.                                                                                                                                                            |

### `figma/`

Os nomes no Figma têm espaços, acentos e travessão. No repositório eles foram renomeados assim:

| No repositório            | Nome no Figma                                                     | Conteúdo                                                                                                    |
| ------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `logo.svg`                | `logo.svg`                                                        | Logo completo: símbolo + texto + tag VR (1760 × 549)                                                        |
| `logo-simbolo.svg`        | `logo 3.svg`                                                      | Símbolo sozinho (1292 × 1352)                                                                               |
| `logo-texto.svg`          | `logo_text.svg`                                                   | "previne quedas" (597 × 290)                                                                                |
| `logo-tag-vr.svg`         | `logo_vrtag.svg`                                                  | Tag "(VR)" (279 × 120)                                                                                      |
| `logo-com-fundo.svg`      | `Logo com Fundo.svg`                                              | Logo completo em quadro 1920 × 1920, fundo Floral White                                                     |
| `icone-fundo-escuro.svg`  | `icon.svg`                                                        | Ícone do app: símbolo claro sobre Dusk Blue                                                                 |
| `icone-fundo-claro.svg`   | `icon-1.svg`                                                      | Ícone do app: símbolo sobre Floral White                                                                    |
| `icone-homologacao.svg`   | —                                                                 | Ícone do app na Homologação: símbolo sobre Amber                                                            |
| `proporcao-de-cores.svg`  | `Proporção de cores.svg`                                          | Paleta e proporção 60 · 25 · 10 · 5                                                                         |
| `tipografia.svg`          | `Group 6.svg`                                                     | Funnel Display (títulos) e Plus Jakarta Sans (textos)                                                       |
| `exemplo-tela-inicio.svg` | `Exemplo de tela — Início.svg`                                    | Exemplo de tela aplicando a identidade                                                                      |
| `variacoes/`              | `logo 2`, `logo 4`, `logofundooculos`, `Frame 8`–`11`, `18`, `19` | Variações do símbolo: com a tag VR, dentro dos parênteses, sobre a silhueta de óculos, em quadros com fundo |

## Resumo da marca

Detalhes, contrastes e exemplos estão em `referencia-abertura.html`.

| Cor          | Hex       | Proporção | Uso                                                                                          |
| ------------ | --------- | --------- | -------------------------------------------------------------------------------------------- |
| Floral White | `#FFFAF3` | 60%       | Fundos, áreas de respiro e cartões                                                           |
| Dusk Blue    | `#3D4973` | 25%       | Textos, títulos, ícones e botão principal                                                    |
| Neon Ice     | `#47E2E4` | 10%       | Estados interativos, seleção, progresso e mira da RV. Nunca como texto sobre fundo claro     |
| Amber        | `#ECA400` | 5%        | Destaques pontuais, dicas e conquistas. Texto em Dusk Blue sobre ele só grande ou em negrito |

Texto de apoio: `#484848`. Títulos e subtítulos em **Funnel Display**; textos em **Plus Jakarta Sans**.

### Como o logo completo é montado

`logo.svg` é a composição das três partes, sem nenhuma outra mudança:

| Parte              | Escala  | Posição em `logo.svg` |
| ------------------ | ------- | --------------------- |
| `logo-simbolo.svg` | 0,38802 | (0; 0)                |
| `logo-texto.svg`   | 1,29204 | (564,842; 175,134)    |
| `logo-tag-vr.svg`  | 1,29204 | (1400,63; 174,098)    |

## Do Figma para o app

- **O que vai para `public/`:** só o que o app usa (SVGs em `public/assets/marca/`, fontes em `public/assets/fontes/`, ícones PNG em `public/assets/ui/`). O `tools/pwa.js` coloca no pré-cache tudo que está em `public/`, então originais e referências não vão para lá.
- **Fontes:** self-hosted (woff2, latin + latin-ext), nunca por CDN: o Aplicativo instalado funciona offline (ADR 0001).
- **Ícones:** os PNGs do manifest são gerados a partir de `icone-*.svg`. Para o ícone maskable, use fundo sem cantos arredondados e o símbolo ~4% menor: no `icon.svg` atual, o canto direito da base fica um pouco fora da zona segura.
- **Ícones da Homologação:** os PNGs ficam em `docs/identidade/homologacao/`, fora de `public/`, para a produção não levá-los no pré-cache. Só no build da Vercel, o `tools/homolog.js` copia esses PNGs por cima dos `icone-*.png`. Os ícones `any` saem do `icone-homologacao.svg` como ele está; o maskable sai sem `rx` e com o símbolo a 96%, como o de produção. Ao trocar o SVG, gere de novo os três PNGs, com os mesmos nomes e tamanhos dos de `public/assets/marca/`.
- **Cores do manifest e da Homologação:** ao trocar `theme_color` ou `<title>` no `index.html`, confira o `tools/homolog.js`, que troca esses trechos por regex e falha no build da Vercel se não os encontrar.
- Depois de mexer em `public/`, rode `npm run pwa`.
