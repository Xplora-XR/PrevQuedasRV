# Aplicativo instalado como PWA, fora da Play Store

O cliente quer que o App do visitante seja instalado no Android com um toque e apareça como ícone na tela inicial. Escolhemos entregar isso como PWA (manifest + service worker) servida pelo GitHub Pages, sem publicar na Play Store, para não depender de conta de desenvolvedor, de revisão da loja nem de nova versão a cada Ambiente publicado. A pessoa chega pelo QR code, toca em "Instalar app" e o app funciona offline. O conteúdo novo chega sozinho, porque o app é lido da web.

## Considered Options

- **TWA (Trusted Web Activity) na Play Store**: é a mesma PWA embrulhada para a loja. Ficou para depois. Exige `/.well-known/assetlinks.json` na raiz do domínio, o que é inviável em `*.github.io/PrevQuedasRV/` e exige domínio próprio, além de conta Play e teste fechado (12 testadores por 14 dias). A PWA é pré-requisito, então nada se perde.
- **Wrapper nativo com os arquivos embutidos** (React Native WebView, já previsto em `docs/DESENVOLVIMENTO.md`, ou Capacitor): funciona offline desde a instalação, mas cada Ambiente novo exige uma nova versão na loja.
- **iOS**: fora do escopo por enquanto. A App Store costuma rejeitar apps que são só um site embrulhado. Depois o iPhone passou a ser atendido como PWA pela Tela de Início (ADR 0008).

## Consequences

- A identidade do Aplicativo instalado é a **origem** (domínio). Mudar de domínio depois que houver instalações obriga todo mundo a reinstalar e a perder o cache offline. Por isso o QR code só é distribuído **depois** de o domínio definitivo estar no ar.
- Hoje o app está em `https://xplora-xr.github.io/PrevQuedasRV/`, que serve para testes internos. O domínio próprio do cliente entra pelo "Custom domain" do GitHub Pages (CNAME + DNS). Nesse caso o app passa a ser servido na raiz (`/`), e não em `/PrevQuedasRV/`. Por isso manifest, service worker e app usam apenas caminhos relativos e funcionam nos dois endereços sem mudar código.
- Sem a loja, a instalação depende do Chrome. Links abertos dentro do WhatsApp, do Instagram ou do Samsung Internet não oferecem a instalação, e o app mostra a instrução "Abra no Chrome → ⋮ → Instalar app".
