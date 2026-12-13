# Scripts do App do visitante com `defer`, para a Vinheta pintar primeiro

O `index.html` carregava `vendor/aframe.min.js` (1,3 MB), `data/scenes.js`, `js/components.js` e `js/engine.js` de forma síncrona no `<head>`. Enquanto eles baixavam e executavam, nada aparecia na tela, então a Vinheta só apareceria depois do A-Frame. Decidimos pôr `defer` nesses quatro scripts e no `js/app.js`. A ordem de execução continua a do documento, e o body, com a Vinheta no topo, pinta enquanto eles baixam. O SVG, o CSS e o JS curto da Vinheta ficam fora do `defer`, para ela começar no primeiro quadro.

## Considered Options

- **Mover os scripts para o fim do body**: o efeito na pintura é o mesmo e o risco do A-Frame também (ele roda com a `<a-scene>` já no DOM), mas a mudança no HTML é maior.
- **Vinheta inline antes dos scripts no `<head>`**: não funciona. Nada do body pinta antes do head terminar, e marcação visível no head não é HTML válido.

## Consequences

- Não volte a pôr script síncrono no `<head>` do `index.html`: isso esconde a Vinheta até o script terminar.
- O A-Frame passa a registrar os elementos depois de a `<a-scene>` existir no DOM (atualização de Custom Elements). Cenas, `?cena=`, `?amb=…&modo=magic` e WebXR precisam continuar funcionando, e isso faz parte do teste desta mudança.
- Quando o A-Frame executa, a thread principal trava por algumas centenas de ms no celular. Por isso a Vinheta anima só propriedades de compositor (`transform`, `opacity`, `clip-path`/máscara), nunca `stroke-dashoffset` nem layout.
- A Tela de entrada pode aparecer antes de o app estar pronto. Os botões de entrada começam `disabled` e são habilitados no `boot()` (evento `loaded` da cena), com "Preparando…" anunciado por `aria-live` até lá.
