# Reflexo da poça a partir de uma foto 360° fixa, só com recursos públicos do three.js

A poça de água do banheiro com riscos precisava parecer água: translúcida, com o piso aparecendo por baixo e um reflexo que acompanha o olhar no óculos. Um protótipo anterior, que nunca foi commitado, chegava ao mesmo visual, mas tinha dois pontos frágeis. Ele trocava um trecho do shader interno do three.js pelo nome (`#include <opaque_fragment>`), e esse nome já mudou antes (na r154) e pode mudar em qualquer atualização do A-Frame. Ele também tirava uma foto 360° do cômodo em tempo de execução, o que dependia do carregamento das texturas e rodava até no editor.

Escolhemos o material de água montado só com propriedades públicas do three.js (`waterMaterial` em `engine.js`), com um reflexo vindo de uma imagem 360° fixa do banheiro (`assets/textures/banheiro-reflexo.jpg`):
- A transparência normal apagaria o reflexo junto com a cor. Por isso a cor da textura já vem multiplicada pelo alfa (`tools/gerar-poca.js`) e a mistura é `CustomBlending` com `One`/`OneMinusSrcAlpha`.
- O alfa da mesma textura diz onde há reflexo (`specularIntensityMap`).

## Considered Options

- **Reflexo pintado na textura**: zero código no motor, mas no óculos o reflexo fica parado como um adesivo quando a pessoa mexe a cabeça.
- **Espelho em tempo real (`Reflector`)**: desenharia a cena de novo a cada quadro e em cada olho, pesado demais para o celular.
- **Captura 360° em tempo de execução, com troca de trecho do shader** (o protótipo, não commitado): mesmo visual, mas quebra sem aviso se o three.js renomear o trecho.
- **Duas camadas (uma transparente e uma aditiva)**: só recursos públicos, mas duplica a malha, e o destaque de risco deixaria as duas camadas vermelhas.

## Consequences

- Atualizar o A-Frame não afeta a água: ela não depende de nomes internos do three.js.
- O reflexo mostra o banheiro como ele era quando a foto foi tirada. Se o banheiro original mudar, a foto precisa ser refeita (procedimento em `docs/DESENVOLVIMENTO.md`, §7). Objetos que se mexem não aparecem no reflexo.
- Se a imagem 360° não carregar, a poça continua visível como mancha úmida, só sem reflexo.
- Os PNGs da poça não podem ser editados à mão, porque a cor está pré-multiplicada. Eles saem de `node tools/gerar-poca.js`.
- O campo `water` existe só em `scenes.js`. Ambientes criados no editor não têm água refletiva.
- O espelho dos dois banheiros usa o mesmo método (#54): um campo `envMap` em qualquer material de `scenes.js`, com uma foto 360° fixa capturada na frente do espelho, uma por cena, para o banheiro adaptado não refletir os riscos. Ele usa `MeshBasicMaterial` com fotos de 2048×1024: no `MeshStandardMaterial`, o PMREM reduzia a foto e o espelho, que amplia o reflexo, ficava embaçado. A foto da poça não serve, porque foi tirada a 2 cm do chão. Como o `Reflector` continua descartado, o espelho não tem paralaxe e não mostra a pessoa.
