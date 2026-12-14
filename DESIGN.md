---
name: Previne Quedas VR
description: Realidade virtual no celular para prevenção de quedas em casa
colors:
  floral-white: "#fffaf3"
  dusk-blue: "#3d4973"
  neon-ice: "#47e2e4"
  amber: "#eca400"
  texto-apoio: "#484848"
  borda: "rgb(61 73 115 / 0.15)"
typography:
  display:
    fontFamily: "Funnel Display, system-ui, sans-serif"
    fontSize: "clamp(30px, 8.6vw, 40px)"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Funnel Display, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.15
  numeral:
    fontFamily: "Funnel Display, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  body:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, system-ui, sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.25
rounded:
  barra: "2px"
  raio: "16px"
  circulo: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "28px"
  3xl: "40px"
components:
  button-primary:
    backgroundColor: "{colors.dusk-blue}"
    textColor: "{colors.floral-white}"
    typography: "{typography.label}"
    rounded: "{rounded.raio}"
    padding: "14px 20px"
    height: "60px"
    width: "100%"
  button-secondary:
    backgroundColor: "{colors.floral-white}"
    textColor: "{colors.dusk-blue}"
    typography: "{typography.label}"
    rounded: "{rounded.raio}"
    padding: "14px 20px"
    height: "60px"
    width: "100%"
  button-icon:
    textColor: "{colors.dusk-blue}"
    rounded: "{rounded.circulo}"
    size: "48px"
  stepper-button:
    textColor: "{colors.dusk-blue}"
    rounded: "{rounded.raio}"
    size: "60px"
---

# Design System: Previne Quedas VR

## Overview

**Creative North Star: "O Amparo Sereno"**

Uma tela de app em coluna única, clara e calma, feita para ser lida por quem enxerga pouco e operada com o polegar. O fundo Floral White ocupa a tela inteira; o Dusk Blue carrega o texto, os títulos, os ícones e a ação principal; o Neon Ice aparece só quando algo está sendo tocado, selecionado ou carregando; o Amber fica dentro do logo. O sistema é plano: profundidade vem do contraste de cor e do contorno sólido, não de sombras.

A marca é a única coisa que se move com autoria. Na Vinheta, o logo se monta no centro e viaja (FLIP) até o lugar dele no cabeçalho; depois disso, a tela fica parada e responde ao toque com transições curtas. O tom é de cuidado, não de susto: nada pisca, nada chama atenção além do que o Facilitador precisa tocar.

A identidade é fixada pelo Figma do cliente (`docs/identidade/figma/`), na proporção 60 · 25 · 10 · 5. Este arquivo registra como ela foi aplicada no código entregue.

**Key Characteristics:**
- Fundo Floral White em tela cheia, sem cartões flutuando sobre ele.
- Dusk Blue como única cor de texto forte e de ação.
- Neon Ice reservado para foco, seleção e progresso.
- Raio único de 16 px e contorno sólido Dusk Blue de 2 px.
- Alvos de toque grandes (60 px de altura nos botões, 48 px nos ícones).
- Um único momento animado autoral: a Vinheta.

## Colors

Uma paleta quente e contida, com um azul profundo que segura tudo e dois acentos que quase não aparecem fora do logo.

### Primary
- **Dusk Blue** (#3d4973): texto, títulos, ícones de traço, contorno de botões e preenchimento do botão principal. Sobre Floral White tem contraste 8,4:1. É também o anel interno do foco.

### Secondary
- **Neon Ice** (#47e2e4): estado de interação. Contorno de foco (`:focus-visible`), fundo da seleção de texto e brilho da barra "Preparando…". No logo, é o traço do símbolo.

### Tertiary
- **Amber** (#eca400): destaque de marca. No código entregue aparece só dentro do logo: o marcador do símbolo e os parênteses da tag "(VR)".

### Neutral
- **Floral White** (#fffaf3): fundo de todas as telas de interface, texto do botão principal, cor de tema e fundo do Aplicativo instalado (manifest).
- **Cinza de Apoio** (#484848): texto de apoio (dicas, descrições, "Preparando…"), 8,8:1 sobre Floral White.
- **Borda Dusk 15%** (rgb(61 73 115 / 0.15)): trilho da barra de progresso.

### Named Rules
**The Gelo Não Fala Rule.** Neon Ice nunca é texto sobre fundo claro. Ele marca estado (foco, seleção, progresso) e forma do logo; quem fala é o Dusk Blue.

**The 60 · 25 · 10 · 5 Rule.** Por tela, Floral White domina, Dusk Blue estrutura, Neon Ice pontua e Amber quase não aparece. Se o Amber está ganhando área fora do logo, a tela saiu da marca.

**The Âmbar Grande Rule.** Texto sobre Amber só em Dusk Blue, grande ou em negrito.

## Typography

**Display Font:** Funnel Display (com system-ui, sans-serif)
**Body Font:** Plus Jakarta Sans (com system-ui, sans-serif)

**Character:** Funnel Display, em negrito e com espaçamento levemente fechado, dá voz de marca aos títulos e aos números; Plus Jakarta Sans é larga e legível, e carrega dicas e botões em tamanhos generosos. As duas são auto-hospedadas (`public/assets/fontes/`, woff2, latin e latin-ext), sem CDN.

### Hierarchy
- **Display** (700, clamp(30px, 8.6vw, 40px), 1.12): a frase principal da Tela de entrada, com `text-wrap: balance`. No celular deitado cai para clamp(24px, 7.5vh, 34px).
- **Headline** (700, 32px, 1.15): título de telas internas, como "Ajustes".
- **Numeral** (700, 28px, 1, algarismos tabulares): valor ajustável do stepper.
- **Body** (400, 17px, 1.5): dicas e descrições, em Cinza de Apoio, até 34ch.
- **Body pequeno** (400, 15px): dica abaixo dos botões e notas secundárias.
- **Label** (600, 19px, 1.25): texto dos botões de largura total. "Preparando…" e rótulos de ajuste usam 600 em 15–17px.

### Named Rules
**The Nada Abaixo de 15 Rule.** O menor texto da interface tem 15 px. O público é idoso e de baixa visão.

## Layout

Coluna única centralizada, até 480 px de largura, ocupando a altura toda (`min-height: 100%`) com flex em coluna. Margens de 20 px nas laterais e no topo e 24 px embaixo, sempre somadas às safe areas (`max(20px, env(safe-area-inset-*))`). O cabeçalho tem o logo à esquerda (min(58vw, 232px)) e o ícone de ajustes à direita; o texto ocupa o espaço que sobra, centralizado na vertical; as ações ficam ancoradas no terço inferior, ao alcance do polegar, separadas por 12 px.

Ritmo de espaçamento em passos de 4: 4, 8, 12, 16, 20, 28 e 40 px. 12 px entre botões, 16 px no cabeçalho, 20 px entre título e dica, 28 px entre blocos de ajuste, 40 px acima do bloco de texto.

Celular deitado (`orientation: landscape` e `max-height: 520px`): a coluna vira grade de duas colunas, até 820 px, com o texto à esquerda e os botões à direita (`1fr minmax(260px, 0.8fr)`, 40 px de vão), sem rolagem.

## Elevation & Depth

O sistema é plano. As telas de interface não usam sombra: a hierarquia vem do preenchimento Dusk Blue contra o Floral White e do contorno de 2 px. A única "camada" é a sobreposição de tela cheia (Tela de entrada, Ajustes, Vinheta) sobre a cena 3D.

### Shadow Vocabulary
- **Anel de foco** (`outline: 3px solid neon-ice; outline-offset: 3px; box-shadow: 0 0 0 2px dusk-blue`): o anel escuro por dentro garante contraste do ciano sobre o Floral White.
- **Flutuante sobre a cena** (`box-shadow: 0 6px 20px rgb(0 0 0 / 0.25)` e `0 2px 8px rgb(0 0 0 / 0.25)`): só no aviso "Carregando…" e nos botões de canto, que ficam sobre a imagem 3D/360°, nunca sobre o Floral White.

### Named Rules
**The Plano Sobre Floral Rule.** Nada que fica sobre o Floral White ganha sombra. Sombra só existe para separar um controle da cena 3D.

## Shapes

Um raio só: 16 px, em botões de largura total, botões do stepper e no aviso "Carregando…". Botões só de ícone são círculos. A barra de progresso tem 4 px de altura e 2 px de raio. Contorno é sempre sólido, Dusk Blue, 2 px; não há bordas tracejadas nem divisórias.

Ícones são SVG de traço único em `currentColor`: 28 px na interface (24 px nos botões de canto), traço 1.8, pontas e junções arredondadas, sem preenchimento.

O logo (1760 × 549) é montado em camadas absolutas (símbolo, texto, tag) para animar só `transform` e `opacity`; as posições em % reproduzem o `logo.svg` do Figma e não devem ser alteradas à mão.

## Components

### Buttons
Firmes e grandes, feitos para um toque certeiro do polegar.
- **Shape:** cantos arredondados de 16 px, largura total, altura mínima de 60 px.
- **Primary:** fundo Dusk Blue, texto Floral White, contorno Dusk Blue de 2 px.
- **Secondary:** fundo transparente, texto e contorno Dusk Blue de 2 px. Quando não há WebXR nem Cardboard, "Ver sem óculos" vira o principal e ganha o preenchimento.
- **Hover / Focus / Active:** sem hover (o uso é por toque). Foco com o anel Neon Ice + Dusk Blue. Ao pressionar, `scale(0.98)` em 160 ms com a curva de saída; o secundário ganha um véu Dusk Blue de 8%.
- **Disabled:** opacidade 0.4 e cursor padrão. Os botões da Tela de entrada nascem desabilitados até o app terminar de carregar.

### Botão de ícone
- Círculo transparente de 48 px com ícone de traço de 28 px em Dusk Blue (ex.: ajustes). Sobre a cena 3D vira o **botão de canto**: círculo de 44 px, fundo Dusk Blue a 78%, ícone Floral White de 24 px, sombra flutuante.

### Stepper
- Dois botões quadrados de 60 px (raio 16 px, contorno Dusk Blue de 2 px, ícone − / +) ladeando o valor em Numeral centralizado. O valor é anunciado (`aria-live`).

### Progresso ("Preparando…")
- Rótulo 15 px/600 em Cinza de Apoio sobre uma barra de 4 px: trilho Borda Dusk 15% e um brilho Neon Ice que corre em 1,2 s com a curva de desenho. Com movimento reduzido, a barra fica parada em Neon Ice a 50%.

### Vinheta (assinatura)
O logo se monta e vai para o cabeçalho, em no máximo 3,0 s, animando só `transform` e `opacity` (seguem no compositor enquanto o A-Frame ocupa a thread principal).
- **0–1,3 s, queda e amparo:** o traço se desenha na diagonal, a cabeça cai, o arco gira, o corpo sobe e o marcador entra com leve ultrapassagem.
- **1,2–2,1 s, assinatura:** o símbolo desliza para o lugar, as palavras sobem por dentro de máscaras de linha e a tag "(VR)" se fecha, com as letras em mola.
- **2,3–3,0 s, passagem:** FLIP do centro (até 80% da largura, máx. 360 px) para o cabeçalho; o fundo some e os blocos da Tela de entrada sobem 16 px em cascata de 60 ms.
- **Pular:** clique na camada da Vinheta, Enter, Espaço ou Esc. A camada some em 200 ms e o logo reaparece no cabeçalho, sem salto. O toque de pular nunca chega aos botões.
- **Movimento reduzido:** logo já no lugar, só fade (~0,6 s).
- Curvas: saída `cubic-bezier(0.22, 1, 0.36, 1)`, desenho `cubic-bezier(0.65, 0, 0.35, 1)`, mola `cubic-bezier(0.34, 1.56, 0.64, 1)` (só nas letras da tag).

## Editor (PC da Equipe)

O Editor de ambientes (`public/editor.html`, `public/css/editor.css`) usa a mesma marca em densidade de desktop: fundo Floral White, texto e ação principal em Dusk Blue, Neon Ice na seleção da lista, nas abas ativas e no foco, Amber só no logo completo do cabeçalho (`public/assets/marca/logo.svg`, cópia sem edição do `logo.svg` do Figma). Títulos em Funnel Display, o resto em Plus Jakarta Sans a 14 px (a regra dos 15 px vale para o App do visitante).

- Raio de 16 px nos botões, cartões e diálogos; campos de formulário com 10 px. Cartões e diálogos com contorno sólido, sem tracejado.
- Sombra só na barra de ferramentas, no aviso e no toast que ficam sobre a cena 3D.
- As cores de Risco, Prevenção e Informação ficam como estão: são as mesmas dos contornos na cena 3D.

## UI 3D (dentro da cena)

Menu, Outros ambientes, tutorial, placas e mira são entidades do A-Frame: o CSS não chega nelas. Os tokens ficam em `window.BRAND` (`public/js/components.js`), espelhando o `css/app.css`. Os textos são desenhados em canvas (`canvas-text`, `text-panel`, `canvas-card`) com Funnel Display e Plus Jakarta Sans; o canvas não espera o `@font-face`, então os componentes redesenham quando `document.fonts` termina de carregar.

- **Telas (Menu, Outros ambientes, tutorial):** painel Floral White sobre o fundo Dusk Blue da cena, título em Funnel Display e botões Dusk Blue com texto Floral White.
- **Cartões (`canvas-card`):** Floral White, contorno Dusk Blue, raio proporcional. Olhar para um cartão acende o contorno Neon Ice com o anel Dusk Blue por dentro, como o foco do app. Os cartões das cenas originais têm uma faixa Dusk Blue com o tipo ("PREVENÇÃO" ou "RISCOS") e um selo na cor do tipo, um ícone de traço e o nome do cômodo. Desabilitado (sem internet): fundo Dusk Blue 15% e texto de apoio.
- **Placa de texto (`text-panel`):** opaca, em Floral White, para o contraste não depender do fundo (foto 360° ou cômodo). Barra lateral e selo na cor do tipo (Risco, Prevenção), título Funnel Display e texto Plus Jakarta Sans em Dusk Blue.
- **Mira:** anel Neon Ice com contorno Dusk Blue. Ao fixar o olhar, o progresso corre em Neon Ice sobre um trilho Dusk Blue.
- **Pontos de teleporte e rótulos das fotos 360°:** Neon Ice e Dusk Blue 90% com texto Floral White.
- As cores de Risco, Prevenção e Informação (`E.KINDS`) continuam as mesmas: são o código de cor dos objetos marcados.

## Do's and Don'ts

### Do:
- **Do** usar Floral White (#fffaf3) como fundo de tela cheia e Dusk Blue (#3d4973) para todo texto forte, ícone e ação principal.
- **Do** reservar Neon Ice (#47e2e4) para foco, seleção e progresso, sempre com o anel interno Dusk Blue no foco.
- **Do** manter botões de largura total com 60 px de altura mínima, raio de 16 px e contorno sólido de 2 px.
- **Do** desenhar ícones como SVG de traço único em `currentColor`, traço 1.8 e pontas arredondadas.
- **Do** limitar transições de estado a 160 ms com a curva de saída, e desligá-las com `prefers-reduced-motion`.
- **Do** somar as safe areas a todas as margens de borda da tela.

### Don't:
- **Don't** usar Neon Ice como cor de texto sobre fundo claro.
- **Don't** colocar texto pequeno ou fino sobre Amber; só Dusk Blue grande ou em negrito.
- **Don't** dar sombra a nada que esteja sobre o Floral White.
- **Don't** usar texto abaixo de 15 px nem alvos de toque abaixo de 44 px.
- **Don't** criar uma segunda animação autoral; a Vinheta é o único momento de marca em movimento, e as demais transições animam só `transform` e `opacity`.
- **Don't** alterar as cores, proporções ou posições internas do logo; ele vem do Figma.
