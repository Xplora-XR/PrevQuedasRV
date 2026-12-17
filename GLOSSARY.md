# PrevQuedasRV

Realidade virtual no celular para prevenção de quedas em casa: o visitante percorre cômodos e aprende a reconhecer riscos.

## Partes do sistema

**App do visitante**:
A experiência em RV que a pessoa usa no celular, com ou sem óculos Cardboard. É a única parte que vai para o celular.
_Avoid_: site, player, sistema

**Aplicativo instalado**:
O App do visitante adicionado à tela inicial do Android, aberto por um ícone como um app de loja e utilizável sem internet.
_Avoid_: APK, app nativo, atalho

**Editor**:
A ferramenta de PC em que a equipe cria e publica ambientes. Não faz parte do Aplicativo instalado.
_Avoid_: CMS, painel

## Visualização

**Modo de visualização**:
Como a pessoa entra no App do visitante: Cardboard, Sem óculos ou Óculos de RV. Cardboard e Óculos de RV usam o VR nativo do aparelho (WebXR); sem WebXR só existe Sem óculos.
_Avoid_: modo VR, modo estéreo

**Rastreamento**:
O que o aparelho percebe da cabeça do Visitante: **só rotação** (Cardboard, Sem óculos) ou **rotação e posição** (Óculos de RV).
_Avoid_: 3DoF/6DoF fora de contexto técnico

**Ajustes de visualização**:
Altura dos olhos e Campo de visão, escolhidos pelo Facilitador. Valem só com Rastreamento só rotação; com rotação e posição valem a altura real da pessoa e o campo de visão do próprio óculos. A altura é da pessoa, não do Ambiente. O **Campo de visão** amplia, só no Cardboard, o campo de visão do perfil do visor (de +0% a +30%), para os objetos não parecerem perto demais; Sem óculos a câmera usa sempre 80°.
_Avoid_: configurações, calibração

**Tela de entrada**:
A primeira tela do App do visitante, fora da cena 3D: onde se escolhe o Modo de visualização e se abrem os Ajustes de visualização. O botão ⌂ (Sem óculos) volta para ela.
_Avoid_: home, menu inicial

**Vinheta**:
A animação curta do logo que o App do visitante mostra ao carregar e que termina na Tela de entrada. Não aparece com `modo=magic` nem na volta pelo ⌂. Não é a Narração de abertura (do Ambiente) nem a splash do Android (que o Chrome mostra antes dela).
_Avoid_: abertura, intro, splash, animação de abertura

**Menu**:
A tela dentro da cena em que o Visitante escolhe o cômodo (Cenas originais e Ambientes publicados). O botão "☰ Menu", que aparece olhando para os pés, volta para ela.
_Avoid_: home, tela inicial

**Facilitador**:
Quem acompanha o Visitante durante o uso e define os Ajustes de visualização.
_Avoid_: operador, admin

## Conteúdo

**Cena original**:
Um dos cômodos herdados do app Unity original, que vem sempre com o App do visitante.
_Avoid_: fase, nível

**Ambiente**:
Um cômodo ou foto 360° criado no Editor, com riscos, narrações e pontos de teleporte.
_Avoid_: cena (reservado para Cena original), mapa

**Narração de abertura**:
Texto e/ou áudio de um Ambiente, definido no Editor, que aparece assim que o Visitante entra nele. No código é `env.intro`.
_Avoid_: intro, vinheta

**Ambiente publicado**:
Um Ambiente que o Editor liberou para aparecer no App do visitante. Os não publicados existem apenas para a equipe.
_Avoid_: ambiente ativo, ambiente visível

## Entrega

**Produção**:
O App do visitante em https://previnequedas.com.br/, publicado pelo GitHub Pages a partir da branch `main`. É o que os Visitantes usam.
_Avoid_: ambiente de produção, prod (Ambiente é o do Editor)

**Homologação**:
A cópia do App do visitante na Vercel, publicada a partir da branch `homologacao`, onde a equipe e o cliente aprovam mudanças antes da Produção. Mostra a faixa "HOMOLOGAÇÃO".
_Avoid_: ambiente de homologação, staging, HML (só no nome do Aplicativo instalado)

**Preview**:
A cópia temporária na Vercel que cada PR para a `homologacao` ganha, para a equipe testar antes do merge.
_Avoid_: homologação (a Homologação é só a da branch `homologacao`)
