# Modo óculos só pelo VR nativo (WebXR)

O App do visitante tinha dois modos óculos: o VR nativo do navegador (WebXR, `enterVR()` do A-Frame) e um Cardboard próprio (`stereo.js`), que desenhava a tela dividida e compensava a lente, com inclinação de conforto e parâmetros de lente por URL. O Cardboard próprio era reserva para aparelhos sem WebXR. Escolhemos manter só o nativo: o próprio era difícil de calibrar para cada visor, duplicava o comportamento do WebXR e espalhava ajustes pelo código. Dos Ajustes de visualização fica só a altura dos olhos.

## Consequences

- Aparelhos sem `immersive-vr` (iPhone/Safari, Android sem suporte, a WebView do React Native) não têm mais modo óculos: os botões "Usar com óculos" e 👓 ficam escondidos e só resta "Ver sem óculos".
- Saíram a inclinação de conforto (inclusive no WebXR só rotação) e os parâmetros `?altura`, `?inclinar`, `?modo=cardboard`, `?visor`, `?lentes`, `?base` e `?centro`.
- Voltar atrás significa recuperar `stereo.js` do histórico do git (issue #16).
- Exceção consciente (issue #43): no Cardboard, o Ajuste de visualização **Campo de visão** amplia o campo de visão do perfil do visor (de +0% a +60%, padrão +30%) reescalando a projeção de cada olho no `xr-tracking`. Os objetos pareciam perto demais. A imagem deixa de bater exatamente com as lentes, o que pode enjoar com valores altos, por isso há um teto (+60%) e o Meta Quest fica de fora.
