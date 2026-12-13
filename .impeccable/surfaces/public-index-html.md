---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: ["public/css/app.css"]
---

# Tela de entrada + Vinheta (App do visitante)

Escopo: `public/index.html` (#vinheta, #intro, #ajustes, botões de canto) e `public/css/app.css`. Modo: Operate. A Vinheta é o único momento autoral. Issue #28, ADRs 0005 e 0006.

Público: o Facilitador, que segura o celular, escolhe o Modo de visualização com um toque e entrega o Cardboard a um Visitante idoso. O app é aberto várias vezes seguidas.

Restrições: textos atuais mantidos; nome visível "Previne Quedas VR"; a Vinheta tem no máximo 3,0 s, anima só propriedades de compositor, pula no `click` e nunca deixa o toque chegar aos botões. Os botões ficam `disabled` até o `boot()`.

## Direction contract

THESIS: a marca se monta e se transforma na própria Tela de entrada: o logo da Vinheta é o logo do cabeçalho, levado ao lugar dele (FLIP), sem corte nem segunda tela. A tela recusa o card centralizado com logo pequeno e botões empilhados no meio.

OWN-WORLD: base Floral White em tela cheia, Dusk Blue no texto e no botão principal, Neon Ice só no foco, na seleção e no progresso, Amber só no marcador do logo. Funnel Display nos títulos e Plus Jakarta Sans nos textos. Raio de 16 px, contorno sólido Dusk Blue de 2 px (como o cartão do Exemplo de tela). Ícones SVG de traço único Dusk Blue.

STORY: o Facilitador vê a marca se formar (queda → amparo), lê para que serve o app e toca no modo certo com o polegar.

FIRST VIEWPORT: logo completo no topo à esquerda (~200 px) e ⚙ à direita; o subtítulo atual como título grande em Funnel Display; a dica da mira em texto de apoio; botões de largura total no terço inferior (alcance do polegar), com o principal em Dusk Blue.

FORM: tela de app em coluna única, com a ação ancorada embaixo. seed: none (pinned) — mundo: "a identidade visual vem do Figma, exportado em docs/identidade/figma/ (fonte da verdade)"; superfície (issue #28): "A Tela de entrada é redesenhada com a identidade, tendo o `Exemplo de tela — Início` como referência, sem mudar o comportamento: mesmos botões, ids e fluxo", com a Vinheta no roteiro da referencia-abertura.html.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
