/* global AFRAME, THREE, PrevEngine */
/*
 * PrevQuedasRV (A-Frame) - app do visitante.
 * Fluxo: Tutorial -> Menu -> comodos originais (2..5) ou ambientes criados no editor.
 * Parametros de URL:
 *   ?cena=3            abre direto numa cena original (0..5)
 *   ?amb=<id>          abre direto um ambiente criado no editor
 *   ?modo=magic
 */
(function () {
  'use strict';

  var E = window.PrevEngine;
  var DATA = E.DATA;
  var params = new URLSearchParams(location.search);

  var sceneEl = document.querySelector('a-scene');
  var world = document.getElementById('world');
  var rig = document.getElementById('rig');
  var recenter = document.getElementById('recenter');
  var cameraEl = document.getElementById('camera');
  var loadingEl = document.getElementById('loading');
  var current = null;
  var loadToken = 0;
  var envList = []; // ambientes publicados (ambientes/index.json)
  var semRede = false; // a ultima lista veio do cache, nao da rede

  // ------------------------------------------------------------------ ajustes
  // Ajustes de visualizacao do Facilitador, salvos no aparelho. A altura dos olhos (E.EYE) vale para
  // todos os modos: com rastreamento de rotacao e posicao ela se cancela e vale a altura real da pessoa (ver placeXr).
  // O campo de visao (visao) amplia o do perfil do visor so no Cardboard (ver xr-tracking).
  var AJUSTES = {
    altura: { min: 0.8, max: 1.6, passo: 0.05, padrao: 1.0, texto: function (v) { return v.toFixed(2).replace('.', ',') + ' m'; } },
    visao: { min: 1.0, max: 1.6, passo: 0.05, padrao: 1.3, texto: function (v) { return '+' + Math.round((v - 1) * 100) + '%'; } }
  };
  function ajustar(campo, v) {
    var a = AJUSTES[campo];
    v = Math.round(+v / a.passo) * a.passo;
    return isFinite(v) ? +Math.min(a.max, Math.max(a.min, v)).toFixed(2) : a.padrao;
  }
  function lerAjustes() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem('prevquedas.ajustes')) || {}; } catch (e) {}
    return { altura: ajustar('altura', o.altura), visao: ajustar('visao', o.visao) };
  }
  function salvarAjustes(a) { try { localStorage.setItem('prevquedas.ajustes', JSON.stringify(a)); } catch (e) {} }
  console.assert(ajustar('altura', 1.23) === 1.25 && ajustar('altura', 9) === 1.6 && ajustar('altura', 'x') === 1, 'ajustar');
  console.assert(ajustar('visao', 1.23) === 1.25 && ajustar('visao', 2) === 1.6 && ajustar('visao', 0.5) === 1 &&
    ajustar('visao', undefined) === 1.3 && AJUSTES.visao.texto(1.3) === '+30%', 'ajustar visao');
  var visao = AJUSTES.visao.padrao; // fator do campo de visao, lido ao entrar (start)

  // ------------------------------------------------------------------ audio
  // Um unico elemento para as narracoes: tocar uma nova interrompe a anterior.
  var narration = new Audio();
  narration.preload = 'auto';
  function play(src) {
    if (!src) return;
    narration.pause();
    narration.src = src;
    narration.currentTime = 0;
    var p = narration.play();
    if (p && p.catch) p.catch(function (e) { console.warn('audio bloqueado', e); });
  }
  function stopAudio() { narration.pause(); }

  // Click de confirmacao ao selecionar na cena: gerado na hora, em canal proprio (nao corta a narracao).
  // Nasce suspenso pela politica de autoplay; start() o libera no gesto de entrada.
  var clickCtx = window.AudioContext ? new AudioContext() : null;
  function clickSound() {
    if (!clickCtx) return;
    var t = clickCtx.currentTime, o = clickCtx.createOscillator(), g = clickCtx.createGain();
    o.frequency.value = 600; // senoide (padrao), "toc" suave
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(g).connect(clickCtx.destination);
    o.start(t); o.stop(t + 0.06);
  }
  // A mira e o laser emitem 'click' no cursor e no objeto mirado, e os dois sobem ate a cena: so o objeto conta.
  sceneEl.addEventListener('click', function (e) {
    if (e.target.classList.contains('clickable')) clickSound();
  });

  // ------------------------------------------------------------------ placa de texto
  var panel = null;
  function hidePanel() { if (panel && panel.parentNode) panel.parentNode.removeChild(panel); panel = null; }
  function showPanel(title, text, kind) {
    hidePanel();
    if (!title && !text) return;
    var cam = sceneEl.camera;
    var pos = new THREE.Vector3(), dir = new THREE.Vector3();
    cam.getWorldPosition(pos); cam.getWorldDirection(dir);
    var p = pos.clone().add(dir.clone().multiplyScalar(1.3));
    p.y -= 0.12;
    panel = document.createElement('a-entity');
    var k = E.KINDS[kind] || { color: BRAND.dusk };
    var selo = kind === 'risco' || kind === 'prevencao' ? k.label : '';
    panel.setAttribute('text-panel', { title: title || '', text: text || '', accent: k.color, label: selo, width: 0.85 });
    panel.setAttribute('position', p.toArray().join(' '));
    panel.setAttribute('look-at-camera', 'yOnly: false'); // de frente mesmo olhando para o chao
    panel.userData = { dir: dir.clone(), born: performance.now() };
    world.appendChild(panel);
  }
  // some quando a pessoa desvia o olhar
  AFRAME.registerComponent('panel-watch', {
    tick: function () {
      if (!panel || !sceneEl.camera) return;
      var d = new THREE.Vector3();
      sceneEl.camera.getWorldDirection(d);
      if (performance.now() - panel.userData.born > 600 && d.angleTo(panel.userData.dir) > THREE.MathUtils.degToRad(40)) hidePanel();
    }
  });
  sceneEl.setAttribute('panel-watch', '');

  function onActivate(it, el) {
    if (it.action === 'teleport') return teleportTo(el, it);
    if (it.action && it.action.indexOf('tp:') === 0) {
      // leva ate outro ponto de teleporte (ex.: a porta da cozinha leva ao ponto "Cozinha",
      // do outro lado da parede); ao chegar mostra o titulo/audio do ponto de destino
      var dest = world.querySelector('[data-node-id="' + it.action.slice(3) + '"]');
      if (dest) return teleportTo(dest, dest.prevInteractive || {});
      return;
    }
    if (it.action && it.action.indexOf('amb:') === 0) return goTo(it.action);
    if (it.audio) play(it.audio);
    if (it.title || it.text) showPanel(it.title, it.text, it.kind);
  }

  // ------------------------------------------------------------------ teleporte
  // Escurece a vista, leva o visitante ate o ponto (olhos na altura E.EYE acima do piso dali)
  // e clareia de novo. A "cortina" e uma esfera preta presa a camera: funciona na tela, no
  // Cardboard e no VR (onde sobreposicoes HTML nao aparecem).
  var fade = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false }));
  fade.renderOrder = 10000; fade.visible = false; fade.frustumCulled = false;
  cameraEl.object3D.add(fade);
  var fadeAnim = null;
  function fadeTo(opacity, ms) {
    return new Promise(function (resolve) {
      fadeAnim = { from: fade.material.opacity, to: opacity, t0: performance.now(), ms: ms, done: resolve };
    });
  }
  AFRAME.registerComponent('teleport-fade', {
    tick: function (t) {
      if (!fadeAnim) return;
      var k = Math.min(1, (performance.now() - fadeAnim.t0) / fadeAnim.ms);
      fade.material.opacity = fadeAnim.from + (fadeAnim.to - fadeAnim.from) * k;
      fade.visible = fade.material.opacity > 0.001;
      if (k >= 1) { var done = fadeAnim.done; fadeAnim = null; done(); }
    }
  });
  sceneEl.setAttribute('teleport-fade', '');

  // O ponto onde o visitante esta (a menos de 0,6 m da cabeca, no plano) fica apagado e
  // desativado: nao prende a mira e nao atrapalha a vista. Volta ao sair dali.
  AFRAME.registerComponent('teleport-here', {
    init: function () { this.last = 0; },
    tick: function (t) {
      if (t - this.last < 200) return;
      this.last = t;
      var head = new THREE.Vector3(), p = new THREE.Vector3(), changed = false;
      cameraEl.object3D.getWorldPosition(head);
      document.querySelectorAll('#world [data-teleport]').forEach(function (hit) {
        var node = hit.parentNode;
        if (!node || !node.object3D) return;
        node.object3D.getWorldPosition(p);
        var here = Math.hypot(p.x - head.x, p.z - head.z) < 0.6;
        if (hit.classList.contains('clickable') === !here) return;
        hit.classList.toggle('clickable', !here);
        var mesh = node.getObject3D('mesh');
        if (mesh) mesh.visible = !here;
        changed = true;
      });
      if (changed) {
        var cur = document.getElementById('cursor');
        if (cur && cur.components.raycaster) cur.components.raycaster.refreshObjects();
      }
    }
  });
  sceneEl.setAttribute('teleport-here', '');

  var teleporting = false;
  function teleportTo(el, it) {
    if (teleporting) return;
    teleporting = true;
    hidePanel();
    var target = new THREE.Vector3();
    el.object3D.getWorldPosition(target);
    fadeTo(1, 180).then(function () {
      var r = rig.object3D;
      var head = new THREE.Vector3();
      cameraEl.object3D.getWorldPosition(head);
      // move no plano: quem esta no ponto e a cabeca (no VR ela pode estar fora do centro do rig)
      r.position.x += target.x - head.x;
      r.position.z += target.z - head.z;
      var floor = E.floorBelow(world.object3D, new THREE.Vector3(target.x, target.y + 1.5, target.z));
      r.position.y = (floor !== null ? floor : target.y) + E.EYE;
      return fadeTo(0, 260);
    }).then(function () {
      teleporting = false;
      if (it.audio) play(it.audio);
      if (it.title || it.text) showPanel(it.title, it.text, it.kind);
    });
  }

  // ------------------------------------------------------------------ ambientes
  function fetchJson(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(url + ': ' + r.status);
      return r.json();
    });
  }
  function loadEnvList() {
    return fetch('ambientes/index.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('index.json: ' + r.status);
      semRede = r.headers.get('X-Sem-Rede') === '1'; // veio do cache do service worker
      return r.json();
    }).then(function (d) {
      envList = (d.ambientes || []).filter(function (a) { return a.published; });
    }).catch(function () { envList = []; });
  }

  function buildEnv(env) {
    var token = loadToken;
    anchorHead = env.type === 'photo'; // foto 360: o centro da foto acompanha a cabeca
    return E.build(env, { world: world, rig: rig.object3D, onActivate: onActivate }).then(function () {
      if (token !== loadToken) return;
      sceneEl.setAttribute('background', 'color', env.background || BRAND.dusk);
      if (env.intro) {
        if (env.intro.audio) play(env.intro.audio);
        if (env.intro.text) setTimeout(function () { if (token === loadToken) showPanel(env.name, env.intro.text, 'info'); }, 300);
      }
    });
  }

  // ------------------------------------------------------------------ telas de interface
  // O canvas do Unity fica 5 m a frente, 8 x 4,5 m (1600 x 900 px * 0,005).
  var PX = 0.005;
  function resetRig() { rig.object3D.position.set(0, E.EYE, 0); rig.object3D.quaternion.identity(); }
  // Telas em painel Floral White sobre o fundo Dusk Blue da cena (DESIGN.md, UI 3D)
  function uiPanel(color) {
    resetRig();
    sceneEl.setAttribute('background', 'color', BRAND.dusk);
    var p = document.createElement('a-entity');
    // No Unity o canvas fica em z=+5 e a camera olha para +Z; aqui o rig tambem olha para +Z
    p.setAttribute('position', '0 ' + E.EYE + ' 5'); // na altura dos olhos
    p.setAttribute('rotation', '0 180 0');
    world.appendChild(p);
    var amb = document.createElement('a-entity');
    amb.setAttribute('light', { type: 'ambient', intensity: 3 });
    world.appendChild(amb);
    var bg = document.createElement('a-entity');
    bg.setAttribute('geometry', { primitive: 'plane', width: 1600 * PX, height: 900 * PX });
    bg.setAttribute('material', { color: color, shader: 'flat' });
    p.appendChild(bg);
    return p;
  }
  function uiImage(parent, src, x, y, w, h, opts) {
    var el = document.createElement('a-entity');
    el.setAttribute('geometry', { primitive: 'plane', width: w * PX, height: h * PX });
    el.setAttribute('material', Object.assign({ src: src, shader: 'flat', transparent: true }, opts || {}));
    el.setAttribute('position', (x * PX) + ' ' + (y * PX) + ' 0.01');
    parent.appendChild(el);
    return el;
  }
  function uiText(parent, text, x, y, w, h, opts) {
    var el = document.createElement('a-entity');
    el.setAttribute('canvas-text', Object.assign({ text: text, width: w * PX, height: h * PX }, opts || {}));
    el.setAttribute('position', (x * PX) + ' ' + (y * PX) + ' 0.02');
    parent.appendChild(el);
    return el;
  }
  // olhar para o botão acende o Neon Ice (estado de interação da marca)
  function uiTextButton(parent, text, x, y, w, h, onClick) {
    var el = uiText(parent, text, x, y, w, h, { color: BRAND.floral, background: BRAND.dusk, radius: 0.3, size: 0.46 });
    el.classList.add('clickable');
    el.addEventListener('mouseenter', function () { el.setAttribute('canvas-text', { color: BRAND.dusk, background: BRAND.neon }); el.object3D.scale.setScalar(1.06); });
    el.addEventListener('mouseleave', function () { el.setAttribute('canvas-text', { color: BRAND.floral, background: BRAND.dusk }); el.object3D.scale.setScalar(1); });
    el.addEventListener('click', onClick);
    return el;
  }
  function uiCard(parent, x, y, w, h, opts, onClick) {
    var el = document.createElement('a-entity');
    el.setAttribute('canvas-card', Object.assign({ width: w * PX, height: h * PX }, opts || {}));
    el.setAttribute('position', (x * PX) + ' ' + (y * PX) + ' 0.01');
    parent.appendChild(el);
    if (onClick) {
      el.classList.add('clickable');
      el.addEventListener('mouseenter', function () { el.setAttribute('canvas-card', 'hover', true); el.object3D.scale.setScalar(1.04); });
      el.addEventListener('mouseleave', function () { el.setAttribute('canvas-card', 'hover', false); el.object3D.scale.setScalar(1); });
      el.addEventListener('click', onClick);
    }
    return el;
  }
  function uiTitulo(parent, text) {
    return uiText(parent, text, 0, 370, 1100, 100, { color: BRAND.dusk, size: 0.72, family: 'display' });
  }

  function buildMenu() {
    var p = uiPanel(BRAND.floral);
    var shift = envList.length ? -170 : 0;
    uiTitulo(p, 'Escolha uma cena:');
    uiImage(p, 'assets/marca/logo.svg', 0, -390, 224, 70); // 1760 x 549
    var cena = function (x, y, tipo, comodo, icon, destino) {
      uiCard(p, x, y, 250, 250, { label: tipo === 'prevencao' ? 'PREVENÇÃO' : 'RISCOS', badge: tipo, icon: icon, title: comodo }, function () { goTo(destino); });
    };
    // vão entre as linhas: a mira começa no centro e não deve abrir nada sozinha
    cena(shift - 150, 152, 'prevencao', 'Quarto', 'bed', 2);
    cena(shift + 150, 152, 'prevencao', 'Banheiro', 'toilet', 4);
    cena(shift - 150, -152, 'risco', 'Quarto', 'bed', 3);
    cena(shift + 150, -152, 'risco', 'Banheiro', 'toilet', 5);
    uiText(p, 'Dentro do cômodo, olhe para baixo para voltar ao menu.', shift, -316, 860, 56, { color: BRAND.dusk, size: 0.62 });
    if (envList.length) {
      uiCard(p, 420, 0, 300, 570, { icon: 'houses', title: 'Outros\nambientes', sub: envList.length + (envList.length === 1 ? ' disponível' : ' disponíveis') },
        function () { goTo('lista:0'); });
    }
    play(DATA.ui.menuAudio);
    return Promise.resolve();
  }

  var PER_PAGE = 6;
  function buildList(page) {
    var p = uiPanel(BRAND.floral);
    var pages = Math.max(1, Math.ceil(envList.length / PER_PAGE));
    page = Math.max(0, Math.min(pages - 1, page));
    uiTitulo(p, 'Outros ambientes');
    var items = envList.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
    uiTextButton(p, 'Voltar ao menu', 0, -403, 360, 70, function () { goTo('menu'); });
    if (page > 0) uiTextButton(p, '‹ Anterior', -560, -403, 260, 70, function () { goTo('lista:' + (page - 1)); });
    if (page < pages - 1) uiTextButton(p, 'Próxima ›', 560, -403, 260, 70, function () { goTo('lista:' + (page + 1)); });
    return Promise.all(items.map(offlinePronto)).then(function (prontos) { items.forEach(function (a, i) {
      var ok = prontos[i];
      var col = i % 3, row = Math.floor(i / 3);
      var cols = Math.min(3, items.length - row * 3); // linha incompleta fica centralizada
      // deixa um vao no centro: a mira comeca ali e nao deve abrir nada sozinha
      var x = (col - (cols - 1) / 2) * 420, y = row === 0 ? 172 : -172;
      // desabilitado: sem clique, nada trava
      var card = uiCard(p, x, y, 380, 300, { title: a.name, layout: 'bottom', disabled: !ok }, ok ? function () { goTo('amb:' + a.id); } : null);
      if (!ok) uiText(card, 'precisa de internet', 0, 35, 350, 200, { color: BRAND.muted, background: '#d4d2d6', size: 0.13, weight: '600' });
      else if (a.thumb) uiImage(card, a.thumb + '?v=' + encodeURIComponent(a.updatedAt || ''), 0, 35, 350, 200, { color: '#ffffff', transparent: false });
      else uiText(card, a.type === 'photo' ? '360°' : '3D', 0, 35, 350, 200, { color: BRAND.floral, background: BRAND.dusk, size: 0.4, family: 'display' });
    }); });
  }
  // Com internet todo ambiente abre. Sem internet, so os que o service worker ja baixou inteiros (sw.js).
  function offlinePronto(a) {
    if (!semRede && navigator.onLine) return Promise.resolve(true);
    if (!window.caches) return Promise.resolve(false);
    return caches.match('ambientes/' + a.id + '/.completo').then(function (r) { return !!r; }, function () { return false; });
  }

  function buildTutorial() {
    var p = uiPanel(BRAND.floral);
    var video = document.getElementById('tutorial-video');
    if (!video) {
      video = document.createElement('video');
      video.id = 'tutorial-video';
      video.src = DATA.ui.video;
      video.setAttribute('playsinline', '');
      video.setAttribute('webkit-playsinline', '');
      video.crossOrigin = 'anonymous';
      video.preload = 'auto';
      document.body.appendChild(video);
      video.style.display = 'none';
    }
    video.currentTime = 0;
    var screen = document.createElement('a-entity');
    screen.setAttribute('geometry', { primitive: 'plane', width: 960 * PX, height: 540 * PX });
    screen.setAttribute('material', { src: '#tutorial-video', shader: 'flat' });
    screen.setAttribute('position', '0 ' + (32 * PX) + ' 0.01');
    p.appendChild(screen);

    var playBtn = uiCard(p, -435, -284, 92, 92, { icon: 'play', variant: 'action' }, function () {
      if (video.paused) video.play(); else video.pause();
    });
    // barra de progresso: trilho Dusk Blue 15%, preenchimento Neon Ice e marcador Dusk Blue (x de -352 a 442)
    var barra = function (cor, w, h, z) {
      var el = document.createElement('a-entity');
      el.setAttribute('geometry', { primitive: 'plane', width: w * PX, height: h * PX });
      el.setAttribute('material', { color: cor, shader: 'flat' });
      el.setAttribute('position', (45 * PX) + ' ' + (-284 * PX) + ' ' + z);
      p.appendChild(el);
      return el;
    };
    barra(BRAND.track, 794, 12, 0.01);
    var fill = barra(BRAND.neon, 794, 12, 0.012);
    fill.object3D.scale.x = 0.0001;
    var head = document.createElement('a-entity');
    head.setAttribute('geometry', { primitive: 'circle', radius: 18 * PX });
    head.setAttribute('material', { color: BRAND.dusk, shader: 'flat' });
    head.setAttribute('position', (-352 * PX) + ' ' + (-284 * PX) + ' 0.014');
    p.appendChild(head);
    var time = uiText(p, '00:00 / 00:00', 590, -284, 220, 40, { color: BRAND.dusk, size: 0.75 });
    uiTextButton(p, 'Avançar', 0, -372, 328, 80, function () { video.pause(); goTo('menu'); });

    var fmt = function (s) { s = Math.floor(s || 0); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2); };
    var update = function () {
      var f = video.duration ? video.currentTime / video.duration : 0;
      head.object3D.position.x = (-352 + f * (442 + 352)) * PX;
      fill.object3D.scale.x = Math.max(0.0001, f);
      fill.object3D.position.x = (-352 + f * 794 / 2) * PX;
      time.setAttribute('canvas-text', 'text', fmt(video.currentTime) + ' / ' + fmt(video.duration));
      playBtn.setAttribute('canvas-card', 'icon', video.paused ? 'play' : 'pause');
    };
    if (!video.dataset.wired) {
      video.dataset.wired = '1';
      ['timeupdate', 'play', 'pause', 'loadedmetadata'].forEach(function (e) { video.addEventListener(e, function () { if (current === 'tutorial') update(); }); });
    }
    return Promise.resolve();
  }

  // ------------------------------------------------------------------ navegacao
  // destinos: 'tutorial' | 'menu' | 'lista:<pagina>' | 'unity:<2..5>' | 'amb:<id>' (numeros 0..5 tambem servem)
  function route(target) {
    if (typeof target === 'number' || /^\d+$/.test(String(target))) {
      var i = Math.max(0, Math.min(5, +target | 0));
      return i === 0 ? 'tutorial' : i === 1 ? 'menu' : 'unity:' + i;
    }
    return String(target);
  }

  function goTo(target) {
    var r = route(target);
    loadToken++;
    stopAudio();
    hidePanel();
    var v = document.getElementById('tutorial-video');
    if (v) v.pause();
    E.clearWorld(world);
    current = r;
    var isRoom = r.indexOf('unity:') === 0 || r.indexOf('amb:') === 0;
    fadeAnim = null; fade.material.opacity = 0; fade.visible = false; teleporting = false;
    anchorHead = !isRoom; // telas de interface ficam na altura da cabeca (buildEnv ajusta para foto 360)
    loadingEl.textContent = 'Carregando…';
    loadingEl.hidden = !isRoom;
    recenter.setAttribute('look-down-menu', 'enabled', isRoom);
    var build;
    if (r === 'tutorial') build = buildTutorial;
    else if (r === 'menu') build = function () { return loadEnvList().then(buildMenu); };
    else if (r.indexOf('lista:') === 0) build = function () { return buildList(parseInt(r.slice(6), 10) || 0); };
    else if (r.indexOf('unity:') === 0) build = function () { var o = E.ORIGINALS.find(function (x) { return x.index === +r.slice(6); }); return buildEnv(E.fromUnity(o.key)); };
    else build = function () { return fetchJson('ambientes/' + encodeURIComponent(r.slice(4)) + '/ambiente.json').then(buildEnv); };
    var token = loadToken;
    Promise.resolve(build()).then(function () {
      if (token !== loadToken) return;
      loadingEl.hidden = true;
      applyXrHeight();
      recenterView();
      if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'scene', route: r }));
    }).catch(function (e) {
      console.error(e);
      loadingEl.hidden = false;
      loadingEl.textContent = 'Erro ao carregar: ' + e.message;
    });
  }
  sceneEl.addEventListener('menu-requested', function () { goTo('menu'); });

  // Gira o rig para que a direcao "para frente" da cena fique onde o usuario esta olhando
  var recenterYaw = 0;
  function recenterView(q) {
    var e = new THREE.Euler().setFromQuaternion(q || cameraEl.object3D.quaternion, 'YXZ');
    recenterYaw = Math.PI - e.y;
    recenter.object3D.rotation.set(0, recenterYaw, 0);
  }

  // ------------------------------------------------------------------ entrada
  var started = false; // o tutorial e os links ?cena/?amb valem so na primeira entrada
  function start() {
    var aj = lerAjustes();
    E.setEye(aj.altura);
    visao = aj.visao;
    document.getElementById('intro').hidden = true;
    document.getElementById('btn-toggle-stereo').hidden = !xrSupported;
    document.getElementById('btn-home').hidden = false;
    // gesto do usuario: libera o audio
    narration.src = DATA.ui.menuAudio; narration.muted = true;
    var p = narration.play(); if (p && p.then) p.then(function () { narration.pause(); narration.muted = false; }).catch(function () { narration.muted = false; });
    if (clickCtx) clickCtx.resume();
    if (started) goTo('menu');
    else if (params.has('amb')) goTo('amb:' + params.get('amb'));
    else goTo(params.has('cena') ? parseInt(params.get('cena'), 10) : 0);
    started = true;
  }

  // Volta a Tela de entrada (Sem oculos; no VR a pessoa sai pelo X do navegador antes).
  // Esvazia a cena para a mira nao clicar em nada atras da tela.
  function goHome() {
    loadToken++;
    stopAudio();
    hidePanel();
    var v = document.getElementById('tutorial-video');
    if (v) v.pause();
    E.clearWorld(world);
    current = null;
    recenter.setAttribute('look-down-menu', 'enabled', false);
    loadingEl.hidden = true;
    abrirAjustes(false);
    document.getElementById('intro').hidden = false;
    document.getElementById('btn-home').hidden = true;
    document.getElementById('btn-toggle-stereo').hidden = true;
  }
  document.getElementById('btn-home').addEventListener('click', function (e) {
    e.stopPropagation();
    goHome();
  });

  // ------------------------------------------------------------------ WebXR (Meta Quest e outros oculos)
  // O rastreamento da sessao decide (pose.emulatedPosition), nao o botao escolhido:
  //  - rotacao e posicao (Quest): o oculos informa a altura real da cabeca (referencia "local-floor"),
  //    que se soma a altura do rig (E.EYE). Para nao somar, o #recenter desce conforme a cena:
  //    comodo 3D desce E.EYE (o piso virtual fica no piso real e vale a altura real da pessoa);
  //    foto 360 e telas descem a altura da cabeca (os olhos ficam no centro da foto / das telas).
  //    Com referencia "local" (sem piso) a cabeca ja comeca perto de y = 0.
  //  - so rotacao (Cardboard no celular): a altura informada e um piso simulado; a cada quadro o
  //    #recenter poe os olhos no rig (E.EYE, o Ajuste de visualizacao).
  var xrTrack = null;     // 'rot': so rotacao, 'pos': rotacao e posicao, null: fora do VR ou aguardando
  var xrFloor = false;    // com 'pos': true para local-floor, false para local
  var anchorHead = true;  // true: conteudo na altura da cabeca (foto 360, telas)
  function applyXrHeight(y) {
    if (xrTrack !== 'pos') return; // 'rot' e ajustado a cada quadro (placeXr)
    if (y === undefined) y = cameraEl.object3D.position.y; // altura da cabeca informada pelo oculos
    recenter.object3D.position.y = anchorHead ? -y : (xrFloor ? -E.EYE : 0);
  }
  var xpq = new THREE.Quaternion();
  function poseQuat(t) { var q = t.orientation; return xpq.set(q.x, q.y, q.z, q.w); }
  function placeXr(t) {
    var o = recenter.object3D, h = t.position;
    o.rotation.set(0, recenterYaw, 0);
    // os olhos ficam na origem do rig (E.EYE acima do piso), como fora do VR
    o.position.set(h.x, h.y, h.z).applyQuaternion(o.quaternion).negate();
  }
  AFRAME.registerComponent('xr-tracking', {
    tick: function () {
      var frame = sceneEl.frame;
      if (!sceneEl.is('vr-mode') || !frame) return;
      var pose = frame.getViewerPose(sceneEl.renderer.xr.getReferenceSpace());
      if (!pose) return; // aguarda a primeira pose
      if (xrTrack === null) {
        // shortcut: decide pela primeira pose; se o Quest perder o rastreamento nesse instante, vira 'rot'. Se acontecer, esperar algumas poses.
        xrTrack = pose.emulatedPosition ? 'rot' : 'pos';
        xrFloor = pose.transform.position.y > 0.5;
        recenterView(poseQuat(pose.transform));
        applyXrHeight(pose.transform.position.y);
      }
      if (xrTrack !== 'rot') return;
      placeXr(pose.transform);
      // Campo de visao: o three.js copia a projecao do aparelho a cada quadro antes do tick,
      // entao dividir a escala daqui nao acumula. [0] e [5] mantem o deslocamento de cada olho.
      sceneEl.renderer.xr.getCamera().cameras.forEach(function (c) {
        var m = c.projectionMatrix.elements;
        m[0] /= visao; m[5] /= visao;
        c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      });
    }
  });
  sceneEl.setAttribute('xr-tracking', '');
  sceneEl.addEventListener('enter-vr', function () {
    if (!sceneEl.is('vr-mode')) return;
    xrTrack = null;
    document.getElementById('btn-toggle-stereo').hidden = true;
    document.getElementById('btn-home').hidden = true;
  });
  sceneEl.addEventListener('exit-vr', function () {
    xrTrack = null;
    recenter.object3D.position.set(0, 0, 0);
    recenter.object3D.rotation.set(0, recenterYaw, 0);
    var naEntrada = document.getElementById('intro').hidden === false;
    document.getElementById('btn-toggle-stereo').hidden = naEntrada || !xrSupported;
    document.getElementById('btn-home').hidden = naEntrada;
  });
  // O modo oculos e so o VR nativo (WebXR immersive-vr): sem ele, os botoes de oculos ficam escondidos.
  var xrSupported = false;
  if (navigator.xr && navigator.xr.isSessionSupported) {
    navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
      xrSupported = ok;
      document.getElementById('btn-xr').hidden = document.getElementById('btn-cardboard').hidden = !ok;
    }).catch(function () {});
  }
  // Precisa ser chamado direto no gesto do usuario.
  function enterNativeVR() {
    var p;
    try { p = sceneEl.enterVR(); } catch (e) { p = Promise.reject(e); }
    if (p && p.catch) p.catch(function (e) { console.warn('nao foi possivel entrar em VR', e); });
  }

  function startVR() { enterNativeVR(); start(); }
  document.getElementById('btn-xr').addEventListener('click', startVR);
  document.getElementById('btn-cardboard').addEventListener('click', startVR);
  // iOS 13+: o Safari so entrega o giroscopio depois de pedir permissao no toque; o evento e o que o look-controls
  // do A-Frame espera (ADR 0008). Entra sem esperar a resposta: o audio precisa do toque ainda valendo.
  var avisoGiroscopio = document.getElementById('aviso-giroscopio');
  function semGiroscopio() { goHome(); avisoGiroscopio.hidden = false; }
  function startMagic() {
    avisoGiroscopio.hidden = true;
    var D = window.DeviceOrientationEvent;
    if (D && D.requestPermission) {
      D.requestPermission().then(function (r) {
        if (r === 'granted') sceneEl.emit('deviceorientationpermissiongranted');
        else semGiroscopio();
      }).catch(semGiroscopio);
    }
    start();
  }
  document.getElementById('btn-magic').addEventListener('click', startMagic);

  // ------------------------------------------------------------------ tela de Ajustes (so na tela inicial)
  var ajustesEl = document.getElementById('ajustes');
  var ajustes = lerAjustes();
  function mostrarAjustes() {
    ajustesEl.querySelectorAll('.ajuste').forEach(function (div) {
      var campo = div.dataset.campo, a = AJUSTES[campo], v = ajustes[campo];
      div.querySelector('output').textContent = a.texto(v);
      div.querySelector('[data-passo="-1"]').disabled = v <= a.min;
      div.querySelector('[data-passo="1"]').disabled = v >= a.max;
    });
  }
  function abrirAjustes(on) {
    document.getElementById('intro-main').hidden = on;
    ajustesEl.hidden = !on;
    if (on) mostrarAjustes();
  }
  ajustesEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-passo]');
    if (!b) return;
    var campo = b.closest('.ajuste').dataset.campo;
    ajustes[campo] = ajustar(campo, ajustes[campo] + b.dataset.passo * AJUSTES[campo].passo);
    salvarAjustes(ajustes);
    mostrarAjustes();
  });
  document.getElementById('btn-ajustes').addEventListener('click', function () { abrirAjustes(true); });
  document.getElementById('btn-ajustes-voltar').addEventListener('click', function () { abrirAjustes(false); });
  document.getElementById('btn-ajustes-padrao').addEventListener('click', function () {
    ajustes = { altura: AJUSTES.altura.padrao, visao: AJUSTES.visao.padrao };
    salvarAjustes(ajustes);
    mostrarAjustes();
  });

  // ------------------------------------------------------------------ instalar o app (PWA)
  // O Chrome avisa (beforeinstallprompt) quando da para instalar. Sem esse aviso no Android (WhatsApp,
  // Instagram, Samsung Internet...), mostramos como instalar pelo Chrome.
  var btnInstall = document.getElementById('btn-install');
  var installHint = document.getElementById('install-hint');
  var installPrompt = null;
  var installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true || !!window.ReactNativeWebView;
  // Marca no localStorage (compartilhado entre o app instalado e o Chrome): numa aba do Chrome com o app
  // ja instalado o Chrome nao avisa nada, e a marca evita mostrar a instrucao de instalar.
  function markInstalled(on) { try { if (on) localStorage.setItem('prevquedas.instalado', '1'); else localStorage.removeItem('prevquedas.instalado'); } catch (e) {} }
  function wasInstalled() { try { return localStorage.getItem('prevquedas.instalado') === '1'; } catch (e) { return false; } }
  if (installed) markInstalled(true);
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); // no lugar da mini-barra do Chrome, usamos o nosso botao
    if (installed) return; // aberto pelo icone: o Chrome as vezes ainda avisa logo depois de instalar
    markInstalled(false); // o Chrome so avisa quando o app nao esta instalado (foi desinstalado)
    installPrompt = e;
    btnInstall.hidden = false;
    installHint.hidden = true;
  });
  btnInstall.addEventListener('click', function () {
    btnInstall.hidden = true; // cada aviso abre o dialogo uma vez so
    if (installPrompt) installPrompt.prompt();
    installPrompt = null;
  });
  window.addEventListener('appinstalled', function () {
    installed = true;
    markInstalled(true);
    btnInstall.hidden = installHint.hidden = true;
  });
  // shortcut: a marca fica se o app for desinstalado e o link aberto fora do Chrome (sem aviso do Chrome que a apague):
  // ai a instrucao nao aparece. Se incomodar, trocar por navigator.getInstalledRelatedApps() (exige URL absoluta no manifest).
  // iPhone/iPad (o iPadOS se diz Mac): o Safari nao tem aviso nem API de instalar, so a instrucao.
  // O app instalado tem localStorage separado do Safari, entao a instrucao continua no Safari depois de instalar.
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  if (!installed && ios) {
    installHint.textContent = 'Para instalar: no Safari, toque em Compartilhar → Adicionar à Tela de Início';
    installHint.hidden = false;
  } else if (!installed && !wasInstalled() && /Android/i.test(navigator.userAgent)) {
    setTimeout(function () { if (!installPrompt && !installed) installHint.hidden = false; }, 3000);
  }
  document.getElementById('btn-toggle-stereo').addEventListener('click', function (e) {
    e.stopPropagation();
    enterNativeVR();
  });

  // API para o app nativo (React Native) e para testes
  function look(yawDeg, pitchDeg) {
    var lc = cameraEl.components['look-controls'];
    lc.yawObject.rotation.y = THREE.MathUtils.degToRad(yawDeg || 0);
    lc.pitchObject.rotation.x = THREE.MathUtils.degToRad(pitchDeg || 0);
  }
  window.PrevQuedas = {
    goTo: goTo, recenter: recenterView, look: look,
    current: function () { return current; },
    nowPlaying: function () { return narration.paused ? null : narration.src; },
    panel: function () { return panel ? panel.getAttribute('text-panel') : null; }
  };

  function boot() {
    // O raio da mira sai do olho, nao do anel (1,2 m a frente): senao o botao "Voltar ao menu", mais perto
    // que isso, nunca e mirado. Fica aqui porque o cursor (rayOrigin: entity) zera a origem ao iniciar.
    document.getElementById('cursor').setAttribute('raycaster', 'origin', '0 0 1.2');
    // Os botoes de entrada nascem desabilitados: com os scripts em defer a Tela de entrada aparece antes do app (ADR 0005)
    ['btn-xr', 'btn-cardboard', 'btn-magic'].forEach(function (id) { document.getElementById(id).disabled = false; });
    document.getElementById('preparando').hidden = true;
    if (params.get('modo') === 'magic') start();
  }
  if (sceneEl.hasLoaded) boot(); else sceneEl.addEventListener('loaded', boot);
})();
