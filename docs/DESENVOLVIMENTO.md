# PrevQuedasRV Web — guia de desenvolvimento

Este guia é para quem vai manter ou estender o código. Ele cobre a arquitetura, a estrutura de pastas,
o formato dos dados, o salvamento, as telas do app e do editor e as convenções que não são óbvias
lendo o código. Para usar o editor, veja o [tutorial de uso](TUTORIAL.md).

---

## 1. Visão geral

O projeto tem três partes, e todas rodam localmente:

| Parte | Arquivo de entrada | Precisa do servidor? | Para que serve |
|---|---|---|---|
| **App** (visitante) | `public/index.html` | **Não**: só lê arquivos estáticos | Experiência em RV: Cardboard ou "janela mágica" no celular |
| **Editor** | `public/editor.html` | Sim | Criar e editar ambientes no PC |
| **Servidor local** | `tools/server.js` | — | Serve `public/` e grava os ambientes em disco |

```
            ┌──────────── PC (desenvolvimento / autoria) ─────────────┐
            │ editor.html ──HTTP──► tools/server.js ──► public/ambientes/ (json + arquivos)
            └─────────────────────────────────────────────────────────┘
                                         │  (pasta public/ publicada como está)
                                         ▼
                 index.html (app) — GitHub Pages, navegador do celular ou WebView do React Native
                 lê data/scenes.js + ambientes/index.json + ambientes/<id>/ambiente.json
```

As cenas originais (`public/data/scenes.js`) e os arquivos de `public/assets/` foram gerados uma única vez
a partir do projeto Unity original, que saiu do repositório. Para consultá-lo, use o histórico do git
(commit `2dae21e`, incluindo o exportador `web-aframe/tools/export-unity.js`).

Stack: **A-Frame 1.7.1** (three.js r173, fork `super-three`), JavaScript puro sem bundler.
O editor é um módulo ES que importa `OrbitControls` e `TransformControls` do three.js por import map.
O servidor é Node puro, **sem dependências**.

---

## 2. Rodando

```bash
npm start            # node tools/server.js -> http://localhost:8080 (não precisa de npm install)
npm run phone        # adb reverse tcp:8080 + servidor (testar no Android via USB)
npm install          # só para o comando abaixo (baixa o aframe/three)
npm run vendor       # recopia OrbitControls/TransformControls para public/vendor/three-addons e o decodificador Meshopt para public/vendor/meshopt_decoder.js
```

### Como contribuir: Homologação e Produção

O App do visitante fica no ar em dois lugares (veja a [ADR 0004](adr/0004-homologacao-na-vercel.md)):

| | Produção | Homologação | Preview |
|---|---|---|---|
| **Endereço** | https://previnequedas.com.br/ | https://previnequedashomologacao.vercel.app/ | Link que a Vercel comenta no PR |
| **Branch** | `main` | `homologacao` (branch padrão do repo) | A do PR (`feat/*`, `fix/*`, `docs/*`) |
| **Hospedagem** | GitHub Pages (`.github/workflows/pages.yml`) | Vercel (`vercel.json`) | Vercel |
| **Serve para** | Visitantes | Equipe e cliente aprovarem antes da Produção | Equipe testar um PR antes do merge |

Toda mudança segue o mesmo caminho, sem exceção (hotfix e Ambientes publicados também):

```
feat/*  ──PR, squash──►  homologacao  ──PR, merge commit──►  main
         (Preview)        (Homologação)                     (Produção)
```

**1. Crie a branch a partir da `homologacao`**

```bash
git switch homologacao && git pull
git switch -c feat/<assunto>      # fix/<assunto> para correção, docs/<assunto> só para documentação
```

Os commits seguem o padrão `feat: …`, `fix: …`, `docs: …`, `ci: …`.

**2. Abra o PR para a `homologacao`**

Como ela é a branch padrão, o PR já abre mirando nela. A descrição segue o modelo do repo (proposta, `Closes #n`, impactos,
evidências e risco). O merge é **squash**.

**3. Teste no Preview**

A Vercel comenta no PR o link do Preview. Abra no celular e nos óculos. O Preview mostra a faixa "HOMOLOGAÇÃO", como a
Homologação. Não é preciso login na Vercel.

**4. Valide na Homologação**

Depois do merge, a Vercel publica a `homologacao` em poucos minutos. É ali que o cliente e os profissionais de saúde aprovam
funcionalidades e Ambientes. A Homologação é diferente da Produção de propósito: faixa âmbar "HOMOLOGAÇÃO", título
"Homologação · Previne Quedas VR", o Aplicativo instalado se chama "Previne HML" e tem ícone e cor âmbar, e os buscadores não indexam o site (`noindex`). Quem faz
isso é o `tools/homolog.js`, que só roda no build da Vercel. Não rode ele localmente: ele recusa e sairia sujando arquivos.

**5. Leve para a Produção**

Abra um PR **de `homologacao` para `main`**. Na descrição, liste os PRs incluídos e anote quem aprovou na Homologação.
O merge é **"Create a merge commit"**, o único botão que a `main` oferece. Depois do merge, o `pages.yml` publica em
https://previnequedas.com.br/.

**O que a `main` bloqueia** (ruleset `main-producao` + workflow `origem-main.yml`)

- Push direto e force push na `main`: só entra por PR.
- PR para a `main` vindo de outra branch que não a `homologacao`: o check `origem` falha e o merge fica travado.
- Squash e rebase no PR para a `main`. Com squash, a `main` ganharia commits que a `homologacao` não tem, e todo PR seguinte
  mostraria conflitos e commits repetidos.

Não é preciso trazer a `main` de volta para a `homologacao` depois do merge: o merge commit não muda arquivos.

### Publicação no GitHub Pages

O workflow `.github/workflows/pages.yml` publica a pasta `public/` a cada push na `main` que mexa nela.
O site fica em https://previnequedas.com.br/ (domínio próprio, configurado em "Custom domain" no Pages). Como o Pages é estático, só o **app** funciona
lá. O **editor** precisa do `tools/server.js` e roda localmente. Para publicar ambientes novos, crie-os no editor
local, marque como publicados e faça commit da pasta `public/ambientes/` seguindo o caminho acima, como qualquer mudança.

### Aplicativo instalado (PWA)

O App do visitante pode ser instalado pelo Chrome do Android, no menu ⋮ → "Instalar app" (veja a [ADR 0001](adr/0001-pwa-em-vez-de-loja.md)),
e no Safari do iPhone/iPad, em Compartilhar → "Adicionar à Tela de Início". O Safari não tem API de instalar, então lá o app só mostra essa instrução ([ADR 0008](adr/0008-iphone-como-pwa-e-giroscopio-no-toque.md)).
O `public/manifest.json` define o nome, os ícones (`assets/marca/icone-*.png`, gerados de `docs/identidade/figma/icone-*.svg`) e a abertura em tela cheia. O `public/sw.js` guarda o
app e as Cenas originais para uso offline. Os ambientes e o editor não passam pelo service worker.

A lista de arquivos do pré-cache e a versão do `sw.js` são geradas por `npm run pwa` (`tools/pwa.js`). O workflow do Pages
roda esse comando antes de publicar, mas rode também localmente para testar offline depois de mexer no app ou em `assets/`.
O código do app (`.html`, `.js`, `.css`, `.json`) vem da rede primeiro: com internet, uma versão publicada já vale na primeira
abertura. Se a rede não responde em 3 s (sem internet, Wi-Fi sem internet), o app abre pelo cache. Mídias (modelos, áudios,
vídeo, imagens) vêm do cache e só mudam quando o service worker novo termina de baixar tudo, em segundo plano. Por isso, ao
trocar o conteúdo de uma mídia, troque também o nome do arquivo.
Use só caminhos relativos no app: ele roda na raiz de `https://previnequedas.com.br/` e localmente, e não deve depender do caminho.

Em `http://localhost:8080` o service worker não guarda nada e deixa tudo ir para a rede: o que você alterar aparece no
primeiro load (se um service worker antigo já estava instalado, a partir do segundo). Para testar offline, abra por
`http://127.0.0.1:8080`, que guarda o cache normalmente; rode `npm run pwa` antes, senão o cache offline fica com a versão
anterior (e mídias alteradas não aparecem nem online).

O servidor aceita `--port` e `--host` (padrão `127.0.0.1`). Para abrir pela rede local, use `node tools/server.js --host 0.0.0.0`.
Nesse caso o giroscópio do celular só funciona em `localhost` ou HTTPS.

URLs úteis:

- `http://localhost:8080/?cena=0..5`: cenas originais (0 tutorial, 1 menu, 2–5 cômodos).
- `http://localhost:8080/?amb=<id>&modo=magic`: um ambiente criado no editor, sem a tela de entrada.
- `http://localhost:8080/editor.html#<id>`: abre o editor direto num ambiente.

---

## 3. Estrutura de pastas

```
(raiz do repositório)
├─ package.json
├─ README.md                    índice + início rápido
├─ .github/workflows/pages.yml  publica public/ no GitHub Pages
├─ docs/
│  ├─ DESENVOLVIMENTO.md        este arquivo
│  ├─ TUTORIAL.md               manual de uso
│  └─ img/                      prints usados nos docs
├─ tools/
│  ├─ vendor-addons.js          copia addons do three + gera o "shim" three.js para o import map + decodificador Meshopt
│  └─ server.js                 servidor estático + API do editor (sem dependências)
└─ public/                      tudo que vai para o celular/APK
   ├─ index.html                app do visitante
   ├─ editor.html               editor
   ├─ css/app.css, css/editor.css
   ├─ js/
   │  ├─ engine.js              motor compartilhado (monta qualquer ambiente)  -> window.PrevEngine
   │  ├─ app.js                 app do visitante                                -> window.PrevQuedas
   │  ├─ editor.js              editor (módulo ES)                              -> window.PrevEditor
   │  └─ components.js          componentes A-Frame
   ├─ data/scenes.js            GERADO: cenas originais, materiais, UI  -> window.PREV_DATA
   ├─ assets/                   GERADO: models/*.glb, audio/*.mp3, textures/*.png, ui/*.png, video/*.mp4
   ├─ vendor/                   GERADO: aframe.min.js, three-addons/
   └─ ambientes/                criado pelo servidor: conteúdo feito no editor (versionar se quiser)
      ├─ index.json
      └─ <id>/ambiente.json, <id>/arquivos/*
```

O que foi **gerado** (`data/`, `assets/`, `vendor/`) veio do exportador do Unity, que não está mais no repositório
(ver §1). Pode ser editado à mão com cuidado, porque não há mais como regenerar automaticamente.

---

## 4. Telas

### 4.1 App (`index.html` + `app.js`)

| Tela | Rota interna (`goTo`) | Montada por | O que faz |
|---|---|---|---|
| Entrada (HTML) | — | `index.html` `#intro` | Botões "Usar com óculos" e "Ver sem óculos". O gesto do usuário libera áudio, tela cheia e giroscópio (no iPhone, "Ver sem óculos" pede a permissão de movimento e, se negada, volta com `#aviso-giroscopio`; ADR 0008). Ao carregar, a Vinheta (`#vinheta` e o script inline logo depois de `#intro`) monta o logo e o leva ao cabeçalho; não roda com `modo=magic` nem na volta pelo ⌂. Os botões ficam desabilitados até o `boot()` (ADR 0005). |
| Tutorial | `tutorial` (ou `0`) | `buildTutorial()` | Vídeo num painel 3D, play/pause, barra de progresso, "Avançar". |
| Menu | `menu` (ou `1`) | `buildMenu()` | Os 4 cômodos originais e, se houver ambientes publicados, o card "Outros ambientes". |
| Outros ambientes | `lista:<página>` | `buildList()` | Grade 3×2 com miniaturas e paginação. Deixa um vão no centro, para a mira não abrir nada sozinha. |
| Cômodo original | `unity:<2..5>` (ou `2..5`) | `buildEnv(E.fromUnity(key))` | Cena exportada do Unity. |
| Ambiente do editor | `amb:<id>` | `fetch ambientes/<id>/ambiente.json` → `buildEnv` | Cômodo 3D ou foto 360°. |

Elementos fixos da cena: `#world` (conteúdo, limpo a cada troca), `#rig > #recenter > #camera > #cursor`.

- **`#rig`**: posição e orientação inicial do ambiente (o visitante olha para **+Z** do rig).
- **`#recenter`**: depois de montar, gira o rig para que o "para frente" da cena fique onde a pessoa já está olhando (`recenterView()`). Também carrega o componente `look-down-menu`.
- **`#cursor`**: mira com `fuse` de 1000 ms; o objeto muda de cor assim que a mira o atinge (raycaster sem intervalo). O raio sai da câmera (`raycaster.origin` compensa a distância da mira) e atinge apenas `.clickable`.

### 4.2 Editor (`editor.html` + `editor.js`)

**Lista** (`#home`)
- Cards "Criar ambiente": Cômodo 3D vazio, Cópia de um cômodo original, Foto 360° e Importar pacote.
- Grade "Meus ambientes", com as ações Editar, Testar, Duplicar, Exportar e Excluir.

**Área de edição** (`#workspace`, grade de 3 colunas)

| Região | Id | Conteúdo |
|---|---|---|
| Barra superior | `.topbar` | Nome editável, status de salvamento, desfazer/refazer, "Testar no app". |
| Painel esquerdo | `#tree` | Árvore de objetos, ou lista de pontos no modo foto. A bolinha tem a cor da marcação e o olho mostra ou esconde o objeto. |
| Centro | `#viewport` | Cena A-Frame `embedded`. |
| Painel direito | `#props` | Propriedades. O conteúdo depende do que está selecionado. |

Barras de ferramentas do centro:
- **`#vp-toolbar`** (cômodo 3D): Mover/Girar/Tamanho (W/E/R), No chão, Focar, De cima, Visitante e Sem teto.
- **`#vp-toolbar-photo`** (foto 360°): "+ Colocar ponto".

O painel direito (`renderProps()`) muda conforme a seleção:

| Seleção | Função | Seções |
|---|---|---|
| Nada | `envProps()` | Cômodo (medidas, piso, cores, teto), Aparência (brilho, fundo), Visitante, Narração de abertura, Publicação (publicar, exportar, excluir). No modo foto: trocar a foto e a direção inicial. |
| Boneco (`__spawn`) | `spawnProps()` | Posição, direção do olhar, "Pôr no centro da vista", "Ver como visitante". |
| Objeto | `nodeProps()` | Nome, visível, cor (formas), luz, Posição e tamanho, **Marcação** (`interactionSection`), ações. |
| Ponto da foto | `hotspotProps()` | Nome, legenda, tamanho do sinal, Marcação, ações. |

Diálogos (`<dialog>`):
- `#dlg-room`: novo cômodo.
- `#dlg-copy`: escolher um original.
- `#dlg-photo`: nome e foto.
- `#dlg-add`: abas **Objetos dos cômodos**, **Formas e marcadores** e **Modelos 3D (.glb)**.

Atalhos (ignorados enquanto se digita num campo):

| Tecla | Ação |
|---|---|
| Ctrl+S | Salvar agora |
| Ctrl+Z / Ctrl+Y (ou Ctrl+Shift+Z) | Desfazer / refazer |
| Ctrl+D | Duplicar |
| Delete / Backspace | Excluir |
| W / E / R | Mover / girar / tamanho |
| F | Focar no objeto |
| Esc | Cancela "colocar ponto", sai do modo visitante ou solta a seleção |

---

## 5. Formato de um ambiente (`ambiente.json`)

```jsonc
{
  "id": "quarto-da-dona-maria-1a0f78",     // definido pelo servidor (slug do nome + 6 hex)
  "name": "Quarto da Dona Maria",
  "type": "model",                          // "model" (3D) | "photo" (foto 360)
  "published": true,                        // aparece em "Outros ambientes" no app
  "thumb": "ambientes/<id>/arquivos/miniatura.jpg",
  "updatedAt": "2026-11-08T21:26:12.124Z",  // definido pelo servidor
  "background": "#3d4973",
  "brightness": 1,                          // multiplicador das luzes
  "camera": { "position": [0, 1.6, 1.2], "yaw": 180 },     // ou { position, rotation: [qx,qy,qz,qw] }
  "intro": { "text": "…", "audio": null },  // narração ao entrar

  // ---- só type "model"
  "lighting": "room",                       // "room" (luzes padrão) | "unity" (luzes da cena original)
  "ambient": { "sky": [r, g, b] },          // usado com lighting "unity"
  "room": { "width": 4, "depth": 3.6, "height": 2.7, "floorColor": "#c8b59a",
            "wallColor": "#e8e4dc", "floorTexture": "lajota-madeira-gimp", "ceiling": true },
  "nodes": [ /* árvore de nós, ver abaixo */ ],
  "source": "3-Quarto-risco",               // só nas cópias de originais (informativo)

  // ---- só type "photo"
  "photo": "ambientes/<id>/arquivos/foto-abc.jpg",   // equiretangular 2:1
  "hotspots": [ { "id": "h1", "name": "Tapete", "label": "Tapete", "yaw": -119.8, "pitch": -63.9,
                  "size": 1.6, "interactive": { /* igual ao dos nós */ } } ]
}
```

**Nó** (`nodes[]`, recursivo via `children`):

```jsonc
{
  "id": "k3j9x0a", "name": "Tapete solto",
  "position": [x, y, z], "rotation": [qx, qy, qz, qw], "scale": [sx, sy, sz],   // locais ao pai
  "hidden": true,                     // opcional
  "group": true,                      // conjunto da biblioteca: clique seleciona o grupo
  "mesh": { "model": "quarto", "name": "luminaria" }      // malha de assets/models/<model>.glb
       |  { "file": "ambientes/<id>/arquivos/modelo-x.glb" }  // glb importado (cena inteira)
       |  { "file": "...glb", "part": [0, 3] }            // uma parte do glb (caminho de filhos a partir de gltf.scene)
       |  { "primitive": "box|cylinder|sphere|plane|marker|teleport", "color": "#hex" },  // teleport: circulo no chao
  "materials": ["madeira-clara"],     // ids de PREV_DATA.materials, um por primitiva
  "box": { "center": [..], "size": [..] },                // BoxCollider do Unity (área de seleção)
  "light": { "type": "point", "hex": "#fff3e0", "intensity": 1, "range": 5 },  // luz do editor
                                     // (luzes do Unity usam { type, color:[r,g,b], intensity, range })
  "interactive": {
    "kind": "risco|prevencao|info",
    "title": "…", "text": "…",
    "audio": "assets/audio/x.mp3" | "ambientes/<id>/arquivos/audio-x.webm" | null,
    "action": null | "menu" | "amb:<id>" | "teleport" | "tp:<nodeId>",
              // teleport: leva o visitante ate o objeto; tp:<id>: leva ate o ponto de teleporte <id> (app.js teleportTo)
    "hover": "prevencao"              // opcional: id de material de destaque (herdado do Unity)
  },
  "children": [ … ]
}
```

Os caminhos de arquivos são sempre **relativos à raiz de `public/`**, como `ambientes/<id>/arquivos/...`.
Assim o JSON funciona igual no servidor, no celular e dentro do APK.

`PrevEngine.normInteractive()` também aceita o formato antigo exportado do Unity (`{audio, hover, scene}`)
e o converte, por exemplo `scene: 1` → `action: "menu"`.

---

## 6. Salvamento e servidor

### 6.1 Como o editor salva

1. Toda alteração passa por `mutate(fn, opts)`, que:
   - tira um snapshot (`JSON.stringify(env)`) e aplica `fn`;
   - se algo mudou, empilha o snapshot em `undo` (máx. 100) e limpa `redo`;
   - chama `afterChange()`, que agenda o salvamento e redesenha a árvore, as propriedades e a cena 3D, conforme as opções.
2. Campos de texto usam `bindText()`:
   - atualizam o objeto **a cada tecla**, sem redesenhar;
   - registram **um** passo de desfazer por edição (snapshot no `focus`, empilhado no `change`).
3. O gizmo (setas) usa `dragging-changed`: guarda o snapshot no início do arrasto e o empilha no fim.
   Durante o arrasto, `objectChange` grava posição, rotação e escala direto no nó.
4. `scheduleSave()` tem *debounce* de 700 ms e depois chama `saveNow()`, que faz `PUT /api/ambientes/<id>` com o JSON inteiro.
   Os salvamentos são serializados (`saving`/`savePending`). O status aparece na barra: "Alterado…", "Salvando…", "Salvo" ou "Erro ao salvar".
5. Se a página for fechada com salvamento pendente, `beforeunload` pede confirmação.
6. Desfazer e refazer trocam o `env` inteiro pelo snapshot e remontam a cena. A seleção é mantida se o nó ainda existir.

**Arquivos enviados** (áudio, foto, `.glb`):
- São gravados na hora, com `PUT /api/ambientes/<id>/arquivos/<nome>`, e o caminho retornado é posto no JSON.
- Os nomes levam sufixo aleatório (`audio-<uid>.webm`), então trocar um arquivo não sobrescreve o antigo.
  Com isso, desfazer sempre aponta para um arquivo que ainda existe.
- Arquivos que deixaram de ser usados **não** são apagados automaticamente. Eles só somem quando o ambiente é excluído.

**Miniatura** (`captureThumb()`):
- É gerada ao sair do ambiente, ao clicar em "Testar no app" e ao abrir um ambiente que ainda não tem miniatura.
- O processo:
  1. esconde os auxiliares (gizmo, contornos, boneco, corte do teto);
  2. renderiza do ponto de vista do visitante;
  3. recorta em 480×270 e envia `miniatura.jpg`.

### 6.2 API do servidor (`tools/server.js`)

| Método e rota | Corpo | Resposta / efeito |
|---|---|---|
| `GET /api/ambientes` | — | Lista: `[{id,name,type,published,thumb,updatedAt,order}]`. Também regenera `index.json`. |
| `POST /api/ambientes` | ambiente (JSON) | Cria com id novo e devolve o ambiente salvo. |
| `GET /api/ambientes/:id` | — | `ambiente.json` |
| `PUT /api/ambientes/:id` | ambiente (JSON) | Sobrescreve, define `id` e `updatedAt` e regenera `index.json`. |
| `DELETE /api/ambientes/:id` | — | Apaga a pasta inteira do ambiente. |
| `POST /api/ambientes/:id/duplicar` | — | Copia a pasta, troca `ambientes/<old>/` por `ambientes/<new>/` no JSON e marca `published=false`. |
| `GET /api/ambientes/:id/pacote` | — | Download de `<id>.prevamb.json`: `{formato, versao, id, ambiente, arquivos:{nome: base64}}`. |
| `POST /api/importar` | pacote | Cria um ambiente novo a partir do pacote, com caminhos reescritos e `published=false`. |
| `PUT /api/ambientes/:id/arquivos/:nome` | binário | Grava o arquivo (máx. 200 MB) e devolve `{path}`. |
| `DELETE /api/ambientes/:id/arquivos/:nome` | — | Apaga o arquivo. |

Detalhes:
- **Validação de nomes:**
  - id: `^[a-z0-9][a-z0-9-]{0,63}$`;
  - nome de arquivo: `^[\w][\w.-]{0,120}$`;
  - caminhos estáticos fora de `public/` dão 403.
- **Gravação atômica:** escreve em `arquivo.tmp` e depois faz `rename`.
- **`index.json`:** é reescrito a cada gravação. Fica ordenado por `order` e nome, e o app só mostra os itens com `published: true`.
- **Arquivos estáticos:** vão com `Cache-Control: no-cache` e suporte a `Range`, que o vídeo e o áudio usam para avançar e voltar.
- **Acesso:** só escuta em `127.0.0.1`. **Não há autenticação**: não exponha o servidor na internet.

---

## 7. Motor (`engine.js`, `window.PrevEngine`)

Funções principais:

| Função | Uso |
|---|---|
| `build(env, {world, rig, onActivate, editor})` | Monta o ambiente dentro de `world`. Devolve `Promise<ctx>` quando as malhas carregaram. `ctx.entities[id]` é a entidade de cada nó. |
| `clearWorld(world)` | Remove entidades e objetos three soltos (luzes direcionais, casco do cômodo). |
| `fromUnity(key)` | Converte uma cena original de `PREV_DATA` num ambiente (ids novos, câmera composta, interações normalizadas). |
| `newRoomEnv(name,w,d,h)` / `newPhotoEnv(name, photo)` | Ambientes vazios. |
| `libraryFromOriginals()` | Itens "Objetos dos cômodos": conjuntos (`PRESETS`) e peças avulsas, com a transformação de mundo já aplicada e a posição zerada. |
| `normInteractive(it)` | Normaliza a interação. |
| `dirFromYawPitch` / `yawPitchFromDir` | Conversão de direções (ver §8). |

Como um nó vira entidade (`buildNode`):
1. Cria uma `a-entity` com `data-node-id` e TRS (posição, rotação e escala).
2. Monta a malha:
   - glTF do Unity: `meshFrom()` clona a malha e **zera a transformação**, porque o GLTFLoader aplica a TRS do nó glTF no objeto da malha;
   - `.glb` importado: clona a cena inteira ou, com `mesh.part`, só aquela parte (com a transformação zerada).
     As partes vêm de `gltfParts()` no import do editor: um item por objeto de topo (descendo num pai único sem malha).
     São identificadas pelo caminho de filhos, não pelo índice do nó glTF, porque o GLTFLoader mistura as
     associações quando objetos compartilham a malha (duplicatas ligadas do Blender);
   - formas: geometria do three.
3. Monta os filhos.
4. Se houver interação, cria uma **caixa invisível de seleção** (`[data-hit-for]`, classe `.clickable`):
   - usa `n.box` (BoxCollider do Unity) quando existe;
   - senão, a caixa envolvente do **nó e de todos os filhos**, depois que as malhas carregam. É isso que faz um conjunto inteiro ser selecionável.

   O componente `interactive` troca o material ao olhar: o material `risco`/`prevencao` do Unity, ou a cor do tipo. Nos marcadores, ele aumenta o sinal.

Luzes:
- `lighting: "unity"` reproduz a iluminação da cena original (hemisfério, ambiente e luzes da cena).
- `lighting: "room"` usa hemisfério, ambiente, uma pontual no teto e uma direcional.
- As duas são multiplicadas por `brightness`.

Casco do cômodo gerado (`buildRoomShell`):
- piso, 4 paredes, rodapé e teto, como **planos voltados para dentro**;
- vistos de fora, eles somem por *backface culling*, e por isso o editor enxerga o cômodo de cima.

### Poça de água do banheiro com riscos

As texturas da poça (`piso-molhado.png`, `piso-molhado-risco.png` e `piso-molhado-normal.png`) saem de `tools/gerar-poca.js`. O script é Node puro, sem dependências:

```bash
node tools/gerar-poca.js [--semente 42] [--ondulacao 1.0] [--gotas 3]   # grava em public/assets/textures
npm run pwa                                                              # o cache offline pega as texturas novas
```

- `--semente` escolhe a forma da poça; a mesma semente gera sempre os mesmos arquivos.
- `--ondulacao` controla a força das ondinhas do normal map.
- `--gotas` define o número de gotas soltas em volta (de 0 a 6).

A cor sai **pré-multiplicada pelo alfa**. Por isso, não edite esses PNGs no GIMP: mude o script e gere de novo.

O reflexo vem de `banheiro-reflexo.jpg`, uma foto 360° fixa do próprio banheiro (ADR 0007). Como ela foi feita:

- câmera 360° (`CubeCamera`) no centro da poça, 2 cm acima do chão, com a poça, o rig e o cursor escondidos;
- convertida para equirretangular 1024×512 em sRGB, na convenção do three.js: o topo da imagem é o teto e a costura fica em `u = 0`;
- salva em JPG com qualidade 85.

Ela só precisa ser refeita se o banheiro original mudar.

### Espelho dos banheiros

O espelho acima da pia é metal liso (`metalness: 1`, `roughness: 0`), e sem algo para refletir ele sai preto. Por isso os materiais `espelho` (Banheiro adaptado) e `espelho-risco` (Banheiro com riscos) têm um campo `envMap`: uma foto 360° fixa do cômodo, como a da poça (ADR 0007). Em `material()`, todo material com `envMap` (fora a água) vira `MeshBasicMaterial`: só a foto tingida pela cor, sem luz. O `MeshStandardMaterial` passaria a foto pelo PMREM, que reduz cada 90° a 1/4 da largura da foto, e o reflexo ficava embaçado de perto. Cada cena tem a sua foto, para o banheiro adaptado não refletir os riscos:

| Material | Foto |
|---|---|
| `espelho` | `assets/textures/banheiro-espelho.jpg` |
| `espelho-risco` | `assets/textures/banheiro-risco-espelho.jpg` |

Como elas foram feitas, em `index.html?modo=magic&juntar=0` (com `?juntar=0` o espelho continua uma malha separada):

- câmera 360° (`CubeCamera`) no centro da caixa envolvente do espelho, 5 cm à frente da face voltada para a câmera inicial, com o espelho e o rig escondidos;
- mesma conversão da foto da poça, mas em 2048×1024 (o espelho amplia o reflexo; em 1024×512 ficava embaçado): equirretangular em sRGB, convenção do three.js, JPG com qualidade 85;
- depois, `npm run pwa`.

O reflexo não tem paralaxe: ele se comporta como se o cômodo estivesse longe e desliza um pouco quando a pessoa mexe a cabeça. A pessoa também não aparece nele, porque não há avatar. As fotos só precisam ser refeitas se o banheiro mudar. A foto 360° "Banheiro da Dona Maria" foi renderizada antes disso e ainda mostra o espelho preto.

### Tapete do banheiro com riscos

O tapete é uma toalha usada como tapete, com fiapos, franja nas pontas curtas e 4 dobras de quem chutou a ponta mais perto da câmera inicial. Essa ponta fica quase embaixo dos pés: olhando para ela, passa-se do −70° do botão "Menu". A malha e as texturas saíram de `tools/gerar-tapete.js` (Node puro):

```bash
node tools/gerar-tapete.js [--semente 7] [--altura 1.0] [--forcar]   # texturas sempre; o .glb só com --forcar
npm run pwa
```

- **O Blender é a fonte da verdade da malha** (`assets/models/tapete-toalha.glb`). Para ajustar as dobras, importe o `.glb` no Blender (*File → Import → glTF 2.0*), edite e exporte em *glTF Binary* por cima. Mantenha o nome do objeto e da malha (`tapete`), a origem no chão e os UVs. O script não sobrescreve o `.glb` sem `--forcar`, para não apagar esse ajuste.
- A textura não vai no `.glb`: o material `tapete-toalha` vem de `scenes.js`. No Blender, o tapete aparece sem cor.
- **As texturas** (`tapete-toalha.png` e `tapete-toalha-normal.png`) saem da foto `tapete.png`. Os UVs do corpo usam a foto, como no tapete original, e as franjas usam duas faixas no alto da imagem (linhas 16–52 e 80–116). Se os UVs mudarem no Blender, a franja e a foto saem do lugar.
- O material usa três campos que `material()` (em `engine.js`) aceita para qualquer material: `normalMap`, `alphaTest` (recorta a franja pelo alfa) e `doubleSide` (mostra o avesso embaixo das dobras).
- Ao mirar, o tapete fica vermelho liso, como os outros riscos. Nesse estado a franja aparece como uma faixa vermelha sólida, porque o material `risco` não recorta pelo alfa.

---

## 8. Convenções de coordenadas

- **Unity → three:** o exportador espelha X: posição `(-x, y, z)`, quaternion `(x, -y, -z, w)`, escala igual.
- **"Para frente" = +Z do rig.** É assim no Unity, e o app gira o `#recenter` para alinhar.
  - Em `camera: {yaw}`, `yaw` é o ângulo de +Z em torno de Y, em graus: `yaw = atan2(dir.x, dir.z)`.
  - A câmera do three olha para −Z. Por isso o editor soma π ao converter (`setLookFromEnvYaw`), e a miniatura multiplica por uma rotação de 180°.
- **Pontos da foto 360°:**
  - `yaw`/`pitch` em graus, com `dir = (sin yaw·cos pitch, sin pitch, cos yaw·cos pitch)`;
  - o ponto fica a `PHOTO_RADIUS = 1.7` m de `(0, EYE, 0)`; a esfera da foto tem raio `PHOTO_SKY_RADIUS = 2` m e centro nos olhos (perto, para a foto não parecer gigante no modo óculos).
- **Altura dos olhos:** no app, depois de montar um cômodo 3D, o rig é colocado a `EYE` m acima do piso que está embaixo dele (`snapEyeToFloor`, raio para baixo). O padrão é 1,0 m (com 1,6 m era preciso dobrar muito o pescoço para ver o chão no Cardboard), e o Facilitador muda nos Ajustes de visualização (de 0,8 a 1,6 m). Com rastreamento de rotação e posição (Meta Quest) vale a altura real da pessoa. A altura salva na câmera do ambiente é ignorada.
- **Esfera da foto:** o `a-sky` usa escala `-1 1 1`. O pixel `(u, v)` da imagem aparece na direção `(cos 2πu·sin πv, cos πv, sin 2πu·sin πv)`.
  Isso só importa se você **gerar** panorâmicas por código, como foi feito para os prints da documentação.

---

## 9. Componentes A-Frame (`components.js`)

| Componente | Função |
|---|---|
| `canvas-text` | Texto desenhado em canvas (acentos e offline). Diminui a fonte até caber na largura. `icon` desenha um ícone de `ICONS` à esquerda do texto. |
| `text-panel` | Placa com título e parágrafo, quebra de linha automática e faixa colorida do tipo. |
| `fuse-ring` | Anel de progresso da seleção pelo olhar, em volta da mira. |
| `interactive` | Destaque ao olhar: troca o material do alvo ou aumenta o marcador. |
| `look-at-camera` | Vira a entidade para a câmera. `yOnly: true` gira só no eixo vertical; `false` é um billboard completo, usado pela placa e pelas legendas. |
| `look-down-menu` | Botão com casinha e "Voltar ao menu" perto dos pés, quando o *pitch* passa de −70°. Emite `menu-requested`. É o único jeito de voltar ao Menu dentro de um cômodo (issue #49): não há casinha nem ação "menu" no editor. **O limite é de propósito:** objetos no chão ficam entre −40° e −65°, e um limite menor faria a mira selecionar o botão ao olhar um tapete. O botão é desenhado antes da mira e sem teste de profundidade, para o anel do fuse aparecer por cima. |

O app registra ainda `panel-watch`, que fecha a placa quando a pessoa desvia o olhar mais de 40°.
O editor registra `editor-tick`, que atualiza os contornos dos objetos.

---

## 10. Detalhes do editor

- **Câmera:**
  - Cômodo 3D: `OrbitControls`.
  - Foto 360° e modo Visitante: "olhar arrastando", com `look.yaw` e `look.pitch` e rotação `YXZ` na câmera.
  - A roda do mouse muda o FOV.
- **Seleção:**
  - O clique (sem arrastar) faz um raycast no `#world`. `nodeIdOf()` sobe a hierarquia até achar `data-hit-for` ou `data-node-id`.
  - `groupTarget()` faz o primeiro clique numa peça de um `group` selecionar o conjunto e o segundo selecionar a peça.
  - Raycasts que podem atingir sprites (marcadores) precisam de `raycaster.camera`.
- **Corte do teto ("Sem teto"):**
  - É um `THREE.Plane` aplicado como `material.clippingPlanes` em todos os materiais do mundo (`renderer.localClippingEnabled = true`).
  - A altura vem da parte de baixo dos nós chamados `teto*` (cômodos do Unity) ou de `room.height`.
  - Fica desligado no modo Visitante e na miniatura.
- **"No chão":** lança um raio para baixo a partir do centro do objeto, ignorando o próprio objeto e as caixas invisíveis, e apoia na primeira superfície encontrada.
- **Gravação de áudio:** `MediaRecorder` (normalmente `audio/webm;codecs=opus`). Não toca no Safari do iOS.
- **`<dialog>`:** o `returnValue` sobrevive entre aberturas, e Esc não o limpa. Por isso existe `openDialog()`.

---

## 11. Exportador do Unity (histórico)

O `tools/export-unity.js` gerou `public/data/` e `public/assets/` a partir do projeto Unity. Ambos saíram do
repositório e continuam disponíveis no commit `2dae21e`. Notas mantidas como referência:

- Lê os `.meta` para montar `guid → arquivo` e os nomes das malhas (`fileIDToRecycleName`).
- Faz o parse do YAML das cenas por tipo de documento:
  - `1` GameObject, `4` Transform, `33`/`23` MeshFilter/Renderer, `65` BoxCollider;
  - `82` AudioSource, `108` Light, `114` MonoBehaviour (EventTrigger), `1001` instância de prefab.
- **EventTrigger:** `eventID 0` é a entrada (troca o material), `4` é o clique (`AudioSource.Play` ou `AbrirCena(n)`).
- Converte FBX → GLB com o **FBX2glTF**, WAV → MP3 com o **ffmpeg**, se disponível, e copia texturas, UI e o vídeo.
- **Armadilhas que já deram problema:**
  - GUIDs que começam com dígitos não podem virar número: há uma regex estrita em `obj()`;
  - a câmera é filha de um transform *stripped* de prefab: o fallback é `'pi:'+id`.

---

## 12. APIs globais (integração e testes)

`window.PrevQuedas` (app):

| Membro | Função |
|---|---|
| `goTo(rota \| número)` | Navega para uma rota (ver §4.1). |
| `recenter()` | Recentraliza a vista. |
| `look(yawGraus, pitchGraus)` | Aponta o olhar, útil em testes. |
| `current()` | Rota atual. |
| `nowPlaying()` | Áudio tocando, ou `null`. |
| `panel()` | Dados da placa aberta, ou `null`. |

Dentro do WebView, o app envia `{type:'scene', route}` por `ReactNativeWebView.postMessage` a cada troca de tela.

`window.PrevEditor` (editor):
- `openEnv(id)`, `closeEnv()`, `select(id)`, `addNode(node)`, `dropToFloor(id)`
- `mutate(fn, opts)`, `saveNow()`, `captureThumb()`, `setFirstPerson(bool)`, `library()`
- getters `env`, `envId`, `selectedId`, `ctx`, `camera`, `orbit`

Não há testes automatizados versionados no repositório. Durante o desenvolvimento, os testes foram feitos com
**puppeteer-core** no Chrome headless (`--use-angle=swiftshader`), usando essas APIs para mirar com o cursor
real e conferir áudio, placa e navegação. Para recriar uma bateria de testes, use essas APIs.

---

## 13. Como estender

- **Novo tipo de forma:** some em `primitiveMesh()` (engine) e no array `SHAPES` (editor).
- **Novo conjunto de móveis:** adicione um item em `PRESETS` (engine) com `scene` e a lista de nomes de nós.
- **Nova ação ao selecionar:** trate em `onActivate()` (app) e adicione a opção no `<select>` de `interactionSection()` (editor).
- **Novo campo do ambiente:** leia em `build()`/`addLights()` (engine) e edite em `envProps()` (editor). Use `mutate()` para manter o desfazer funcionando.
- **Empacotar no app React Native CLI:** copie `public/` para `android/app/src/main/assets/www/` e sirva por
  `WebViewAssetLoader` (`https://appassets.androidplatform.net/`), para ter contexto seguro e giroscópio.
  Abra `index.html?modo=magic`. Na WebView não há WebXR, então lá não há modo óculos (ver ADR 0002). O editor e o `tools/` não precisam ir para o APK.

---

## 14. Limitações conhecidas

- **Iluminação:** é em tempo real, não reproduz os lightmaps do Unity.
- **Modo óculos só com WebXR:** aparelhos sem `immersive-vr` (iPhone, alguns Android, WebView) só têm "Ver sem óculos" (ADR 0002).
- **Modo óculos nativo (WebXR):** os botões HTML (👓 e outros) não aparecem dentro dele; sai-se pelo "voltar" do sistema ou pelo menu do óculos.
- **Áudio:** tocar um novo interrompe o anterior.
- **Cômodos gerados:** sempre retangulares, sem vãos de porta ou janela.
- **Áudio gravado:** `.webm` não toca no Safari do iOS.
- **Editor:** feito para PC (mouse e teclado). Não há controle de acesso nem edição simultânea.
- **Arquivos órfãos:** áudios e fotos substituídos ficam na pasta do ambiente até ele ser excluído.
