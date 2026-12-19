# iPhone atendido como PWA pela Tela de Início, com o giroscópio pedido no toque

A ADR 0001 deixou o iOS fora do escopo. No Safari do iPhone o app não oferecia instalação, e "Ver sem óculos" abria com a vista parada: a partir do iOS 13, o Safari só entrega a orientação do aparelho depois de `DeviceOrientationEvent.requestPermission()`, chamado dentro de um toque. A cena tem `device-orientation-permission-ui="enabled: false"` e o app não pedia a permissão, então o Safari nunca entregava os eventos (issue #56). Decidimos atender o iPhone com a mesma PWA, sem App Store:

- **Giroscópio**: o toque em "Ver sem óculos" chama `requestPermission()` e entra na cena sem esperar a resposta, porque o desbloqueio do áudio precisa do toque ainda valendo. Se a permissão é concedida, o `app.js` emite `deviceorientationpermissiongranted` na cena, o evento que o `look-controls` do A-Frame espera para ligar o giroscópio no iOS. No A-Frame 1.7 o `update` do `look-controls` já o religa sozinho, mas o evento é o caminho documentado e continua valendo se isso mudar. Se é negada, ou dá erro, o app volta à Tela de entrada com um aviso.
- **Instalação**: o Safari não tem `beforeinstallprompt` nem nenhuma API para instalar. No iPhone e no iPad sem o app instalado, a Tela de entrada mostra a instrução "no Safari, toque em Compartilhar → Adicionar à Tela de Início". O `<link rel="apple-touch-icon">` aponta para o ícone maskable, que tem fundo cheio.

## Considered Options

- **Ligar o `device-orientation-permission-ui` do A-Frame**: ele pede a permissão ao carregar a página, fora de um toque, e o Safari recusa. Aí mostra um modal próprio em inglês, fora da identidade visual.
- **Arrastar com o dedo como reserva quando não houver giroscópio**: no A-Frame o arrastar só gira na horizontal e pode conflitar com o "toque na tela para selecionar". Ficou de fora.
- **App na App Store**: a loja costuma rejeitar apps que são só um site embrulhado (ADR 0001).

## Consequences

- O iPhone continua sem modo óculos, porque o Safari não tem WebXR `immersive-vr` (ADR 0002).
- Com `?modo=magic` o app entra sem toque, então no iPhone a vista fica parada. Esse link serve à prévia do editor e à WebView, não ao Visitante.
- O app instalado no iPhone tem `localStorage` separado do Safari. Por isso a instrução de instalar continua aparecendo no Safari depois de instalar.
- O texto do aviso de permissão negada ("feche e abra o site de novo") depende de o Safari voltar a perguntar. Confirme num iPhone real ao mudar esse fluxo.
