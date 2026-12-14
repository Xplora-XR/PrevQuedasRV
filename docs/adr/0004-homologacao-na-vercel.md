# Homologação na Vercel, produção no GitHub Pages

O app só tinha um ambiente: cada merge na `main` ia direto para https://previnequedas.com.br/ pelo GitHub Pages. Precisávamos de um lugar onde o time testasse no celular e nos óculos e onde o cliente e os profissionais de saúde aprovassem funcionalidades e ambientes antes de irem ao ar. O GitHub Pages só publica um site por repo. Por isso a homologação foi para a Vercel, pela integração Git com a conta XPLORA STUDIO XR: a branch fixa `homologacao` é publicada numa URL `*.vercel.app` fixa, e cada PR ganha um preview. A produção continua no Pages, saindo da `main`. Escolhemos uma branch fixa em vez de só previews por PR porque quem aprova de fora precisa de um link que não muda (issue #25).

## Consequences

- O fluxo é `feat/* → homologacao → main`. O PR `homologacao → main` usa sempre merge commit, e o workflow `origem-main.yml` barra PRs para a `main` vindos de outra branch. Hotfix também passa pela `homologacao`.
- O build da Vercel roda `tools/homolog.js`, que muda só a cópia publicada: faixa "HOMOLOGAÇÃO", manifest "Previne HML" com ícone e cor âmbar (o app instalado não se confunde com o de produção; issue #36) e `noindex` pelo `vercel.json`. O Pages nunca roda esse script.
- O plano Hobby da Vercel não permite uso comercial. Ele vale enquanto o projeto é protótipo. No lançamento, a homologação migra para um plano gratuito que aceite uso comercial (por exemplo, Cloudflare Pages) ou para o Vercel Pro.
- No Hobby, só a conta XPLORA STUDIO XR vê o painel e os logs da Vercel, e a proteção de login dos previews fica desligada para o time conseguir abri-los. Os previews ficam públicos, como o próprio repo.
