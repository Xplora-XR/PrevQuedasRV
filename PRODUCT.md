# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Facilitador** (profissional de saúde ou alguém da equipe): segura o celular, escolhe o Modo de visualização na Tela de entrada, ajusta a altura dos olhos e o campo de visão e entrega o Cardboard ao Visitante. É quem opera a Tela de entrada, com um toque rápido.
- **Visitante**: em geral uma pessoa idosa, que percorre os cômodos em RV e aprende a reconhecer riscos de queda em casa. Às vezes abre o app sozinho pelo QR code.
- **Equipe** (Editor, no PC): cria e publica Ambientes. Fora do App do visitante.

## Product Purpose

Realidade virtual no celular, com ou sem óculos Cardboard, para prevenção de quedas em casa. O Visitante olha para objetos de um cômodo e vê quais são riscos e como evitá-los. Para a equipe, sucesso é o Visitante reconhecer os riscos da própria casa depois da sessão.

## Positioning

Cômodos domésticos reais (Cenas originais e fotos 360° de casas reais, feitas no Editor) vistos em RV com o celular comum. Não exige headset caro nem app de loja.

## Operating Context

- Uso acompanhado: o Facilitador opera e o Visitante usa o Cardboard. O app costuma ser aberto várias vezes seguidas, para Visitantes diferentes.
- Android, pelo Chrome ou como Aplicativo instalado (PWA, ADR 0001), também sem internet.
- Seleção por mira com fuse de 1 s, ou toque na tela.
- Aparelho de teste: Moto g56 5G.

## Capabilities and Constraints

- Vocabulário em `GLOSSARY.md`. Decisões em `docs/adr/`.
- Textos em português (ADR 0003). Só caminhos relativos e nenhum recurso de CDN em runtime (ADR 0001).
- O gesto na Tela de entrada libera áudio, tela cheia e giroscópio. Nenhuma camada pode consumir esse gesto nem simulá-lo.
- Homologação na Vercel e produção no GitHub Pages (ADR 0004).

## Brand Commitments

- Nome visível: "Previne Quedas VR" (ADR 0006). O repositório e o código continuam "PrevQuedasRV".
- A identidade visual vem do Figma, exportado em `docs/identidade/figma/` (fonte da verdade). Cores: Floral White `#FFFAF3`, Dusk Blue `#3D4973`, Neon Ice `#47E2E4` e Amber `#ECA400`, na proporção 60·25·10·5. Fontes: Funnel Display para títulos e Plus Jakarta Sans para textos. Neon Ice nunca é usado como texto sobre fundo claro.
- Os textos atuais da Tela de entrada são mantidos.
- Não está confirmado com quem desenhou a marca que o símbolo se lê assim: traço = queda, arco = amparo e marcador = risco identificado.

## Evidence on Hand

- Ambientes de exemplo: Quarto e Banheiro da Dona Maria (`public/ambientes/`).
- Não há depoimentos, números de uso nem resultados clínicos. Nada disso deve ser inventado.

## Product Principles

1. Funciona no celular que a pessoa já tem, e sem internet.
2. O Facilitador nunca espera: cada tela se resolve com um toque.
3. Cuidado, não susto: a queda é o tema, mas o tom é de amparo.
4. Ser legível para quem enxerga pouco vem antes de ser bonito.

## Accessibility & Inclusion

Público idoso, com baixa visão e pouca destreza: texto grande, contraste alto, alvos de toque grandes e respeito a `prefers-reduced-motion`. O leitor de tela (TalkBack) lê o nome do app na Tela de entrada.
