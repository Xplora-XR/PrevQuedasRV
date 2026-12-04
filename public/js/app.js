/* global AFRAME, THREE, PrevEngine */
/*
 * PrevQuedasRV (A-Frame) - app do visitante.
 * Fluxo: Tutorial -> Menu -> comodos originais (2..5) ou ambientes criados no editor.
 * Parametros de URL:
 *   ?cena=3            abre direto numa cena original (0..5)
 *   ?amb=<id>          abre direto um ambiente criado no editor
 *   ?modo=cardboard    pula a tela de entrada (usado pelo app React Native)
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

  // ------------------------------------------------------------------ perfis e ajustes
  // O que muda por Modo de visualizacao. A altura dos olhos (E.EYE) vale para todos: com
  // rastreamento de rotacao e posicao ela se cancela e vale a altura real da pessoa (ver placeXr).
  var PERFIS = {
    'cardboard':       { inclinar: true,  mira: 1.5, painel: 1.6, painelLargura: 1.0 },
    'sem-oculos':      { inclinar: false, mira: 1.2, painel: 1.3, painelLargura: 0.85 },
    'cardboard-webxr': { inclinar: true,  mira: 1.2, painel: 1.3, painelLargura: 0.85 }, // WebXR so rotacao (celular)
    'oculos-rv':       { inclinar: false, mira: 1.2, painel: 1.3, painelLargura: 0.85 }  // WebXR rotacao e posicao (Quest)
  };
  function perfil() {
    if (sceneEl.is('vr-mode')) return PERFIS[xrTrack === 'rot' ? 'cardboard-webxr' : 'oculos-rv'];
    return PERFIS[sceneEl.systems['stereo-mode'].data.enabled ? 'cardboard' : 'sem-oculos'];
  }

  // Ajustes de visualizacao do Facilitador, salvos no aparelho. ?altura= e ?inclinar= da URL valem por cima.
  var AJUSTES = { altura: { min: 0.8, max: 1.6, passo: 0.05, padrao: 1.0 }, inclinacao: { min: 0, max: 30, passo: 5, padrao: 15 } };
  function ajustar(campo, v) {
    var a = AJUSTES[campo];
    v = Math.round(+v / a.passo) * a.passo;
    return isFinite(v) ? +Math.min(a.max, Math.max(a.min, v)).toFixed(2) : a.padrao;
  }
  function lerAjustes() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem('prevquedas.ajustes')) || {}; } catch (e) {}
    return { altura: ajustar('altura', o.altura), inclinacao: ajustar('inclinacao', o.inclinacao) };
  }
  function salvarAjustes(a) { try { localStorage.setItem('prevquedas.ajustes', JSON.stringify(a)); } catch (e) {} }
  console.assert(ajustar('altura', 1.23) === 1.25 && ajustar('altura', 9) === 1.6 && ajustar('inclinacao', 'x') === 15, 'ajustar');
  var tilt = 15; // inclinacao de conforto em graus, definida em start()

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

  // ------------------------------------------------------------------ placa de texto
  var panel = null;
  function hidePanel() { if (panel && panel.parentNode) panel.parentNode.removeChild(panel); panel = null; }
  function showPanel(title, text, kind) {
    hidePanel();
    if (!title && !text) return;
    var cam = sceneEl.camera;
    var pos = new THREE.Vector3(), dir = new THREE.Vector3();
    cam.getWorldPosition(pos); cam.getWorldDirection(dir);
    var pf = perfil();
    var p = pos.clone().add(dir.clone().multiplyScalar(pf.painel));
    p.y -= 0.12;
    panel = document.createElement('a-entity');
    var k = E.KINDS[kind] || { color: '#00868a' };
    panel.setAttribute('text-panel', { title: title || '', text: text || '', accent: k.color, width: pf.painelLargura });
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
    if (it.action === 'menu') return goTo('menu');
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
      sceneEl.setAttribute('background', 'color', env.background || '#9fb6bf');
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
  function uiPanel(color) {
    resetRig();
    sceneEl.setAttribute('background', 'color', '#9fb6bf');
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
  function uiButton(el, onClick, base) {
    base = base || '#dbdbdb';
    el.classList.add('clickable');
    el.addEventListener('mouseenter', function () { if (el.hasAttribute('material')) el.setAttribute('material', 'color', '#ffffff'); el.object3D.scale.setScalar(1.06); });
    el.addEventListener('mouseleave', function () { if (el.hasAttribute('material')) el.setAttribute('material', 'color', base); el.object3D.scale.setScalar(1); });
    el.addEventListener('click', onClick);
    return el;
  }
  function uiTextButton(parent, text, x, y, w, h, onClick, bg) {
    var el = uiText(parent, text, x, y, w, h, { color: '#ffffff', background: bg || '#00686a', radius: 0.25, size: 0.5 });
    el.classList.add('clickable');
    el.addEventListener('mouseenter', function () { el.object3D.scale.setScalar(1.06); });
    el.addEventListener('mouseleave', function () { el.object3D.scale.setScalar(1); });
    el.addEventListener('click', onClick);
    return el;
  }

  function buildMenu() {
    var p = uiPanel('#009293');
    var img = DATA.ui.images;
    var shift = envList.length ? -170 : 0;
    uiText(p, 'Escolha uma cena:', 0, 383, 900, 90, { color: '#323232', size: 0.8 });
    uiText(p, "Prev'quedasRV", 0, -403, 600, 64, { color: '#323232', size: 0.85 });
    uiButton(uiImage(p, img['prev-quarto'], shift - 200, 154, 250, 250, { color: '#dbdbdb' }), function () { goTo(2); });
    uiButton(uiImage(p, img['prev-banheiro'], shift + 200, 154, 250, 250, { color: '#dbdbdb' }), function () { goTo(4); });
    uiButton(uiImage(p, img['risco-quarto'], shift - 200, -173, 250, 250, { color: '#dbdbdb' }), function () { goTo(3); });
    uiButton(uiImage(p, img['risco-banheiro'], shift + 200, -173, 250, 250, { color: '#dbdbdb' }), function () { goTo(5); });
    if (envList.length) {
      var card = document.createElement('a-entity');
      card.setAttribute('geometry', { primitive: 'plane', width: 300 * PX, height: 577 * PX });
      card.setAttribute('material', { color: '#dbdbdb', shader: 'flat' });
      card.setAttribute('position', (450 * PX) + ' ' + (-10 * PX) + ' 0.01');
      p.appendChild(card);
      uiText(card, 'Outros', 0, 60, 280, 60, { color: '#00686a', size: 0.8 });
      uiText(card, 'ambientes', 0, 0, 280, 60, { color: '#00686a', size: 0.8 });
      uiText(card, envList.length + (envList.length === 1 ? ' disponível' : ' disponíveis'), 0, -70, 280, 44, { color: '#323232', size: 0.7, weight: '400' });
      uiButton(card, function () { goTo('lista:0'); });
    }
    play(DATA.ui.menuAudio);
    return Promise.resolve();
  }

  var PER_PAGE = 6;
  function buildList(page) {
    var p = uiPanel('#009293');
    var pages = Math.max(1, Math.ceil(envList.length / PER_PAGE));
    page = Math.max(0, Math.min(pages - 1, page));
    uiText(p, 'Outros ambientes', 0, 383, 900, 90, { color: '#323232', size: 0.8 });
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
      var card = document.createElement('a-entity');
      card.setAttribute('geometry', { primitive: 'plane', width: 380 * PX, height: 300 * PX });
      card.setAttribute('material', { color: ok ? '#dbdbdb' : '#9aa9a9', shader: 'flat' });
      card.setAttribute('position', (x * PX) + ' ' + (y * PX) + ' 0.01');
      p.appendChild(card);
      if (!ok) uiText(card, 'precisa de internet', 0, 35, 360, 203, { color: '#ffffff', background: '#6f7f7f', size: 0.5 });
      else if (a.thumb) uiImage(card, a.thumb + '?v=' + encodeURIComponent(a.updatedAt || ''), 0, 35, 360, 203, { color: '#ffffff', transparent: false });
      else uiText(card, a.type === 'photo' ? '360°' : '3D', 0, 35, 360, 203, { color: '#ffffff', background: '#7fb3b4', size: 0.5 });
      uiText(card, a.name, 0, -110, 360, 56, { color: ok ? '#323232' : '#4a5555', size: 0.62 });
      if (ok) uiButton(card, function () { goTo('amb:' + a.id); }); // desabilitado: sem clique, nada trava
    }); });
  }
  // Com internet todo ambiente abre. Sem internet, so os que o service worker ja baixou inteiros (sw.js).
  function offlinePronto(a) {
    if (!semRede && navigator.onLine) return Promise.resolve(true);
    if (!window.caches) return Promise.resolve(false);
    return caches.match('ambientes/' + a.id + '/.completo').then(function (r) { return !!r; }, function () { return false; });
  }

  function buildTutorial() {
    var p = uiPanel('#e9eeee');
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

    var img = DATA.ui.images;
    var playBtn = uiButton(uiImage(p, img['bt-play'], -435, -284, 92, 92, { color: '#e6e6e6' }), function () {
      if (video.paused) video.play(); else video.pause();
    }, '#e6e6e6');
    uiImage(p, img['barra-video'], 45, -284, 800, 14, { color: '#ffffff' });
    var head = uiImage(p, img['bt-bolinha'], -352, -284, 40, 40, { color: '#ffffff' });
    var time = uiText(p, '00:00 / 00:00', 590, -284, 220, 40, { color: '#323232', size: 0.75 });
    uiTextButton(p, 'Avançar', 0, -372, 328, 80, function () { video.pause(); goTo('menu'); }, '#00868a');

    var fmt = function (s) { s = Math.floor(s || 0); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2); };
    var update = function () {
      var f = video.duration ? video.currentTime / video.duration : 0;
      head.object3D.position.x = (-352 + f * (442 + 352)) * PX;
      time.setAttribute('canvas-text', 'text', fmt(video.currentTime) + ' / ' + fmt(video.duration));
      playBtn.setAttribute('material', 'src', video.paused ? img['bt-play'] : img['bt-pause']);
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
  // Inclinacao de conforto (perfis com inclinar): a vista fica alguns graus mais para baixo
  // que a cabeca, para ver o chao (tapetes, fios) sem dobrar tanto o pescoco.
  // A mira e o raio acompanham, pois e a propria camera.
  function setStereo(on) {
    sceneEl.systems['stereo-mode'].setEnabled(on);
    var pf = perfil();
    var lc = cameraEl.components['look-controls'];
    // no WebXR a camera vem do oculos: a inclinacao e aplicada no #recenter (placeXr)
    if (lc) lc.pitchObject.rotation.x = pf.inclinar && !sceneEl.is('vr-mode') ? THREE.MathUtils.degToRad(-tilt) : 0;
    document.getElementById('cardboard-divider').hidden = !on;
    var cur = document.getElementById('cursor');
    // a mira fica a uma distancia confortavel; o raio sempre sai da camera
    cur.setAttribute('position', '0 0 ' + (-pf.mira));
    cur.setAttribute('raycaster', 'origin', '0 0 ' + pf.mira);
  }

  function start(mode) {
    var a = lerAjustes();
    E.setEye(E.parseAltura(params.get('altura')) || a.altura);
    tilt = params.has('inclinar') ? (parseFloat(params.get('inclinar')) || 0) : a.inclinacao;
    document.getElementById('intro').hidden = true;
    document.getElementById('btn-toggle-stereo').hidden = false;
    // gesto do usuario: libera audio, tela cheia e orientacao paisagem
    narration.src = DATA.ui.menuAudio; narration.muted = true;
    var p = narration.play(); if (p && p.then) p.then(function () { narration.pause(); narration.muted = false; }).catch(function () { narration.muted = false; });
    if (mode === 'cardboard') {
      var de = document.documentElement;
      if (de.requestFullscreen && !window.ReactNativeWebView) {
        de.requestFullscreen().then(function () {
          if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
        }).catch(function () {});
      }
    }
    setStereo(mode === 'cardboard');
    if (params.has('amb')) goTo('amb:' + params.get('amb'));
    else goTo(params.has('cena') ? parseInt(params.get('cena'), 10) : 0);
  }

  // ------------------------------------------------------------------ WebXR (Meta Quest e outros oculos)
  // O rastreamento da sessao decide (pose.emulatedPosition), nao o botao escolhido:
  //  - rotacao e posicao (Quest): o oculos informa a altura real da cabeca (referencia "local-floor"),
  //    que se soma a altura do rig (E.EYE). Para nao somar, o #recenter desce conforme a cena:
  //    comodo 3D desce E.EYE (o piso virtual fica no piso real e vale a altura real da pessoa);
  //    foto 360 e telas descem a altura da cabeca (os olhos ficam no centro da foto / das telas).
  //    Com referencia "local" (sem piso) a cabeca ja comeca perto de y = 0.
  //  - so rotacao (Cardboard no celular): a altura informada e um piso simulado; a cada quadro o
  //    #recenter poe os olhos no rig (E.EYE, o Ajuste de visualizacao) e aplica a inclinacao.
  var xrTrack = null;     // 'rot': so rotacao, 'pos': rotacao e posicao, null: fora do VR ou aguardando
  var xrFloor = false;    // com 'pos': true para local-floor, false para local
  var anchorHead = true;  // true: conteudo na altura da cabeca (foto 360, telas)
  function applyXrHeight(y) {
    if (xrTrack !== 'pos') return; // 'rot' e ajustado a cada quadro (placeXr)
    if (y === undefined) y = cameraEl.object3D.position.y; // altura da cabeca informada pelo oculos
    recenter.object3D.position.y = anchorHead ? -y : (xrFloor ? -E.EYE : 0);
  }
  var xq = new THREE.Quaternion(), xpq = new THREE.Quaternion(), xe = new THREE.Euler(), XAXIS = new THREE.Vector3(1, 0, 0), YAXIS = new THREE.Vector3(0, 1, 0);
  function poseQuat(t) { var q = t.orientation; return xpq.set(q.x, q.y, q.z, q.w); } // reaproveitado a cada quadro
  function placeXr(t) {
    var o = recenter.object3D, h = t.position;
    // inclina em torno do eixo lateral da cabeca: Ry(recentro + giro) * Rx(-tilt) * Ry(-giro) * cabeca
    var yaw = xe.setFromQuaternion(poseQuat(t), 'YXZ').y;
    o.quaternion.setFromAxisAngle(YAXIS, recenterYaw + yaw)
      .multiply(xq.setFromAxisAngle(XAXIS, -THREE.MathUtils.degToRad(tilt)))
      .multiply(xq.setFromAxisAngle(YAXIS, -yaw));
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
        setStereo(false); // aplica a mira do perfil
        recenterView(poseQuat(pose.transform));
        applyXrHeight(pose.transform.position.y);
      }
      if (xrTrack === 'rot') placeXr(pose.transform);
    }
  });
  sceneEl.setAttribute('xr-tracking', '');
  sceneEl.addEventListener('enter-vr', function () {
    if (!sceneEl.is('vr-mode')) return;
    xrTrack = null;
    setStereo(false);
    document.getElementById('btn-toggle-stereo').hidden = true;
  });
  sceneEl.addEventListener('exit-vr', function () {
    xrTrack = null;
    recenter.object3D.position.set(0, 0, 0);
    recenter.object3D.rotation.set(0, recenterYaw, 0);
    document.getElementById('btn-toggle-stereo').hidden = document.getElementById('intro').hidden === false;
  });
  var xrSupported = false; // aparelho com WebXR immersive-vr: o modo oculos usa a tela dividida nativa do A-Frame
  if (navigator.xr && navigator.xr.isSessionSupported) {
    navigator.xr.isSessionSupported('immersive-vr').then(function (ok) {
      xrSupported = ok;
      if (ok) document.getElementById('btn-xr').hidden = false;
    }).catch(function () {});
  }
  // Modo oculos nativo; se a entrada falhar, liga o Cardboard proprio (reserva).
  // Precisa ser chamado direto no gesto do usuario.
  function enterNativeVR() {
    var p;
    try { p = sceneEl.enterVR(); } catch (e) { p = Promise.reject(e); }
    if (p && p.catch) p.catch(function (e) { console.warn('nao foi possivel entrar em VR', e); setStereo(true); });
  }

  document.getElementById('btn-xr').addEventListener('click', function () {
    var p = sceneEl.enterVR(); // precisa ser chamado direto no gesto do usuario
    if (p && p.catch) p.catch(function (e) { console.warn('nao foi possivel entrar em VR', e); });
    start('xr');
  });
  document.getElementById('btn-cardboard').addEventListener('click', function () {
    if (!xrSupported) { start('cardboard'); return; }
    enterNativeVR();
    start('xr'); // sem tela cheia nem trava de paisagem, como o "Entrar em VR"
  });
  document.getElementById('btn-magic').addEventListener('click', function () { start('magic'); });

  // ------------------------------------------------------------------ tela de Ajustes (so na tela inicial)
  var ajustesEl = document.getElementById('ajustes');
  var ajustes = lerAjustes();
  function mostrarAjustes() {
    ajustesEl.querySelectorAll('.ajuste').forEach(function (div) {
      var campo = div.dataset.campo, a = AJUSTES[campo], v = ajustes[campo];
      div.querySelector('output').textContent = campo === 'altura' ? v.toFixed(2).replace('.', ',') + ' m' : v + '°';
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
    ajustes = { altura: AJUSTES.altura.padrao, inclinacao: AJUSTES.inclinacao.padrao };
    salvarAjustes(ajustes);
    mostrarAjustes();
  });

  // ------------------------------------------------------------------ instalar o app (PWA)
  // O Chrome avisa (beforeinstallprompt) quando da para instalar. Sem esse aviso no Android (WhatsApp,
  // Instagram, Samsung Internet...), mostramos como instalar pelo Chrome.
  var btnInstall = document.getElementById('btn-install');
  var installHint = document.getElementById('install-hint');
  var installPrompt = null;
  var installed = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!window.ReactNativeWebView;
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
  if (!installed && !wasInstalled() && /Android/i.test(navigator.userAgent)) {
    setTimeout(function () { if (!installPrompt && !installed) installHint.hidden = false; }, 3000);
  }
  document.getElementById('btn-toggle-stereo').addEventListener('click', function (e) {
    e.stopPropagation();
    if (sceneEl.systems['stereo-mode'].data.enabled) setStereo(false);
    else if (xrSupported) enterNativeVR();
    else setStereo(true);
  });

  // API para o app nativo (React Native) e para testes
  function look(yawDeg, pitchDeg) {
    var lc = cameraEl.components['look-controls'];
    lc.yawObject.rotation.y = THREE.MathUtils.degToRad(yawDeg || 0);
    lc.pitchObject.rotation.x = THREE.MathUtils.degToRad(pitchDeg || 0);
  }
  window.PrevQuedas = {
    goTo: goTo, setStereo: setStereo, recenter: recenterView, look: look,
    current: function () { return current; },
    nowPlaying: function () { return narration.paused ? null : narration.src; },
    panel: function () { return panel ? panel.getAttribute('text-panel') : null; }
  };

  function boot() {
    var modo = params.get('modo');
    if (modo === 'cardboard' || modo === 'magic') start(modo);
  }
  if (sceneEl.hasLoaded) boot(); else sceneEl.addEventListener('loaded', boot);
})();
