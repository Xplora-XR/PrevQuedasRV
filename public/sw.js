/*
 * Service worker do App do visitante: deixa o app e as Cenas originais disponiveis offline.
 * Ambientes publicados (ambientes/) ficam no cache AMB depois de abertos uma vez com internet;
 * os nao publicados e o editor vao direto para a rede.
 *
 * A lista ARQUIVOS e a VERSAO sao geradas por `npm run pwa` (tools/pwa.js), que o workflow do
 * Pages tambem roda antes de publicar. A VERSAO muda quando qualquer arquivo muda, e isso
 * faz o navegador instalar este service worker de novo.
 */
// pwa:inicio (gerado, nao edite a mao)
const VERSAO = "f76e93c8d1fd";
const ARQUIVOS = [
 "assets/audio/escolha-cena.mp3",
 "assets/audio/prev-ban-barras.mp3",
 "assets/audio/prev-ban-lixeira.mp3",
 "assets/audio/prev-ban-piso-anti-derrapante.mp3",
 "assets/audio/prev-ban-tapetes.mp3",
 "assets/audio/prev-ban-torneira.mp3",
 "assets/audio/prev-pergunta-prev.mp3",
 "assets/audio/prev-quarto-canaleta.mp3",
 "assets/audio/prev-quarto-luminaria.mp3",
 "assets/audio/prev-quarto-mesa-cabeceira.mp3",
 "assets/audio/prev-quarto-puxadores.mp3",
 "assets/audio/prev-quarto-sapatos-guardados.mp3",
 "assets/audio/riscos-ban-box.mp3",
 "assets/audio/riscos-ban-lixeira.mp3",
 "assets/audio/riscos-ban-piso-molhado.mp3",
 "assets/audio/riscos-ban-tapete.mp3",
 "assets/audio/riscos-ban-torneira.mp3",
 "assets/audio/riscos-pergunta-risco.mp3",
 "assets/audio/riscos-quarto-criado-mudo.mp3",
 "assets/audio/riscos-quarto-fios.mp3",
 "assets/audio/riscos-quarto-puxador.mp3",
 "assets/audio/riscos-quarto-sapatos.mp3",
 "assets/fontes/funnel-display-latin-ext.woff2",
 "assets/fontes/funnel-display-latin.woff2",
 "assets/fontes/plus-jakarta-sans-latin-ext.woff2",
 "assets/fontes/plus-jakarta-sans-latin.woff2",
 "assets/marca/favicon.svg",
 "assets/marca/icone-192.png",
 "assets/marca/icone-512.png",
 "assets/marca/icone-maskable-512.png",
 "assets/marca/logo.svg",
 "assets/models/banheiro-risco.glb",
 "assets/models/banheiro.glb",
 "assets/models/canaleta.glb",
 "assets/models/pia.glb",
 "assets/models/piso-antiderrapante.glb",
 "assets/models/piso-molhado-1.glb",
 "assets/models/quarto-risco.glb",
 "assets/models/quarto.glb",
 "assets/models/sapateira.glb",
 "assets/models/sapato.glb",
 "assets/models/tapete-toalha.glb",
 "assets/models/tapete.glb",
 "assets/models/vaso.glb",
 "assets/textures/banheiro-espelho.jpg",
 "assets/textures/banheiro-reflexo.jpg",
 "assets/textures/banheiro-risco-espelho.jpg",
 "assets/textures/couro-gimp.png",
 "assets/textures/lajota-madeira-gimp.png",
 "assets/textures/madeira-escura-gimp.png",
 "assets/textures/madeira-gimp.png",
 "assets/textures/paper-gimp.png",
 "assets/textures/pedra-gimp.png",
 "assets/textures/piso-gimp.png",
 "assets/textures/piso-molhado-normal.png",
 "assets/textures/piso-molhado-risco.png",
 "assets/textures/piso-molhado.png",
 "assets/textures/tapete-anti-derrapante-gimp.png",
 "assets/textures/tapete-toalha-normal.png",
 "assets/textures/tapete-toalha.png",
 "assets/textures/tapete.png",
 "assets/textures/tecido-gimp.png",
 "assets/ui/barra-progress.png",
 "assets/ui/barra-video.png",
 "assets/ui/bt-bolinha.png",
 "assets/ui/bt-pause.png",
 "assets/ui/bt-play.png",
 "assets/ui/logo.png",
 "assets/ui/prev-banheiro.png",
 "assets/ui/prev-quarto.png",
 "assets/ui/risco-banheiro.png",
 "assets/ui/risco-quarto.png",
 "assets/video/tutorial-rv.mp4",
 "css/app.css",
 "data/scenes.js",
 "index.html",
 "js/app.js",
 "js/components.js",
 "js/engine.js",
 "manifest.json",
 "vendor/aframe.min.js",
 "vendor/meshopt_decoder.js"
];
// pwa:fim

const CACHE = 'app-' + VERSAO;
const BASE = self.registration.scope; // funciona em /PrevQuedasRV/ e na raiz de um dominio
// Em localhost (desenvolvimento) nao guarda nada: o que mudar no disco aparece no primeiro load.
// Para testar offline, abra por 127.0.0.1 (veja docs/DESENVOLVIMENTO.md).
const DEV = self.location.hostname === 'localhost';

self.addEventListener('install', (e) => {
  self.skipWaiting(); // atualizacao silenciosa: a versao nova assume sem perguntar ao usuario
  if (DEV) return;
  e.waitUntil(caches.open(CACHE).then((c) =>
    c.addAll(ARQUIVOS.map((f) => new Request(BASE + f, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('app-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (DEV) return;
  const req = e.request;
  // HEAD tambem: o A-Frame faz HEAD para ver o Content-Type antes de carregar imagens do material (src)
  if ((req.method !== 'GET' && req.method !== 'HEAD') || !req.url.startsWith(BASE)) return;
  let rel = req.url.slice(BASE.length).split(/[?#]/)[0];
  if (req.mode === 'navigate' && rel === '') rel = 'index.html'; // ./?cena=2 abre o mesmo index.html
  if (rel.startsWith('ambientes/')) {
    if (/editor\.html/.test(req.referrer)) return; // o editor sempre quer a versao atual do disco
    if (rel === 'ambientes/index.json') return e.respondWith(lerIndice(req));
    return e.respondWith(arquivoDeAmbiente(e, req, rel));
  }
  if (!ARQUIVOS.includes(rel)) return;
  if (req.method === 'GET' && CODIGO.test(rel)) return e.respondWith(redePrimeiro(e, BASE + rel));
  e.respondWith(caches.match(BASE + rel).then((res) => {
    if (!res) return fetch(req);
    if (req.method === 'HEAD') return new Response(null, { status: res.status, headers: res.headers });
    return comRange(req, res);
  }));
});

// Codigo do app (html, js, css, json): a rede primeiro, para uma versao publicada valer ja na primeira abertura.
// Sem resposta em LIMITE_REDE ms (sem internet, Wi-Fi sem internet), abre pelo cache; a resposta que chegar
// depois ainda atualiza o cache para a proxima abertura. Midias (modelos, audio, video, imagens) seguem cache primeiro:
// uma midia trocada sem mudar de nome so chega quando o service worker novo terminar de baixar tudo.
const CODIGO = /\.(html|js|css|json)$/;
const LIMITE_REDE = 3000;
// Depois de uma falha, o resto da abertura vai direto ao cache: sem isso cada leva de arquivos
// (index.html, depois os scripts que ele pede) esperaria o limite de novo.
let semRedeAte = 0;
function redePrimeiro(e, url) {
  const rede = fetch(url, { cache: 'no-cache' }).then(async (res) => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    await (await caches.open(CACHE)).put(url, res.clone());
    semRedeAte = 0;
    return res;
  });
  e.waitUntil(rede.catch(() => {}));
  const doCache = () => caches.match(url).then((res) => res || rede);
  if (Date.now() < semRedeAte) return doCache();
  const semRede = () => { semRedeAte = Date.now() + 30000; return doCache(); };
  const limite = new Promise((ok) => setTimeout(ok, LIMITE_REDE)).then(semRede);
  return Promise.race([rede, limite]).catch(semRede);
}

// ------------------------------------------------------------------ ambientes
// Um cache so (AMB) para todos os ambientes. Cada arquivo fica em BASE + 'ambientes/<id>/...'.
// AMB + 'ambientes/<id>/.completo' marca que o ambiente inteiro (com narracoes) ja foi baixado.
// AMB + 'ambientes/index.json' e a ultima lista vista com internet.
const AMB = 'ambientes';
const INDICE = BASE + 'ambientes/index.json';
const marca = (id) => BASE + 'ambientes/' + id + '/.completo';
let indice = null; // { id: { published, updatedAt } } da ultima lista

async function lerIndice(req) {
  const c = await caches.open(AMB);
  let res;
  try { res = await fetch(req); } catch (err) {
    const salvo = await c.match(INDICE);
    if (!salvo) throw err;
    // avisa o app que esta sem rede: navigator.onLine fica true em Wi-Fi sem internet
    const h = new Headers(salvo.headers); h.set('X-Sem-Rede', '1');
    return new Response(salvo.body, { status: salvo.status, headers: h });
  }
  if (!res.ok) return res;
  try {
    const novo = porId(await res.clone().json());
    const velho = indice || porId(await (await c.match(INDICE))?.json().catch(() => null));
    // ambiente alterado, despublicado ou apagado: joga fora o que estava no cache
    const mudou = Object.keys(velho).filter((id) => !novo[id]?.published || novo[id].updatedAt !== velho[id].updatedAt);
    for (const id of mudou) {
      const pre = BASE + 'ambientes/' + id + '/';
      for (const k of await c.keys()) if (k.url.startsWith(pre)) await c.delete(k);
    }
    await c.put(INDICE, res.clone());
    indice = novo;
  } catch (err) { console.warn('sw: indice de ambientes', err); }
  return res;
}
function porId(d) {
  const r = {};
  for (const a of (d && d.ambientes) || []) r[a.id] = { published: !!a.published, updatedAt: a.updatedAt };
  return r;
}
async function publicado(id) {
  if (!indice) indice = porId(await (await caches.match(INDICE))?.json().catch(() => null));
  return !!indice[id]?.published;
}

async function arquivoDeAmbiente(e, req, rel) {
  const url = BASE + rel;
  const id = rel.split('/')[1];
  let res = await caches.match(url, { cacheName: AMB });
  if (!res && req.method === 'GET' && await publicado(id)) {
    await baixar(url);
    res = await caches.match(url, { cacheName: AMB });
  }
  if (rel.endsWith('/ambiente.json') && await publicado(id)) e.waitUntil(completar(id).catch(() => {}));
  if (!res) return fetch(req);
  if (req.method === 'HEAD') return new Response(null, { status: res.status, headers: res.headers });
  return comRange(req, res);
}

// Um download por arquivo, mesmo que a pagina e completar() pecam o mesmo ao mesmo tempo
// (o modelo da Casa com Texturas tem ~38 MB). Resolve true se o arquivo ficou no cache.
const baixando = new Map();
function baixar(url) {
  if (!baixando.has(url)) {
    baixando.set(url, (async () => {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) return false;
        await (await caches.open(AMB)).put(url, res);
        return true;
      } catch (err) { return false; } // sem rede ou sem espaco: a pagina tenta direto na rede
      finally { baixando.delete(url); }
    })());
  }
  return baixando.get(url);
}

// Baixa tudo que o ambiente usa (narracoes dos pontos so tocam no clique) e marca como completo.
async function completar(id) {
  const c = await caches.open(AMB);
  if (await c.match(marca(id))) return;
  const json = await c.match(BASE + 'ambientes/' + id + '/ambiente.json');
  if (!json) return;
  const pre = 'ambientes/' + id + '/';
  const urls = new Set([BASE + pre + 'ambiente.json']);
  (function andar(v) {
    if (typeof v === 'string') { if (v.startsWith(pre)) urls.add(BASE + v.split(/[?#]/)[0]); }
    else if (v && typeof v === 'object') Object.values(v).forEach(andar);
  })(await json.json());
  for (const u of urls) if (!(await c.match(u)) && !(await baixar(u))) return; // fica para a proxima abertura
  if (await publicado(id)) await c.put(marca(id), new Response(indice[id].updatedAt || ''));
}

// <audio>/<video> pedem pedacos (Range); o cache guarda o arquivo inteiro, entao recortamos aqui.
async function comRange(req, res) {
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m) return res;
  const buf = await res.arrayBuffer();
  const ini = +m[1];
  const fim = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  if (ini > fim) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
  return new Response(buf.slice(ini, fim + 1), {
    status: 206,
    headers: {
      'Content-Type': res.headers.get('Content-Type') || '',
      'Content-Range': 'bytes ' + ini + '-' + fim + '/' + buf.byteLength,
      'Content-Length': String(fim - ini + 1)
    }
  });
}
