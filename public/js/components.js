/* global AFRAME, THREE */

/* Identidade visual (docs/identidade/, DESIGN.md): os mesmos tokens do css/app.css, para a UI 3D. */
var BRAND = window.BRAND = {
  floral: '#fffaf3', // fundos
  dusk: '#3d4973', // texto, ícones, ação principal
  neon: '#47e2e4', // interação: mira, foco, progresso; nunca texto sobre fundo claro
  amber: '#eca400', // só no logo
  muted: '#484848', // texto de apoio
  track: '#e2dfe0', // Dusk Blue a 15% sobre Floral White (opaco)
  display: '"Funnel Display", system-ui, sans-serif',
  body: '"Plus Jakarta Sans", system-ui, sans-serif'
};
// O canvas não espera o @font-face: carrega as fontes da marca (do css/app.css) e redesenha quando chegam.
BRAND.fontsReady = !document.fonts;
BRAND.fonts = (document.fonts ? Promise.all([
  document.fonts.load('700 32px "Funnel Display"', 'Aãç'),
  document.fonts.load('400 32px "Plus Jakarta Sans"', 'Aãç')
]) : Promise.resolve()).then(function () { BRAND.fontsReady = true; }, function () { BRAND.fontsReady = true; });
function redrawWhenFontsLoad(comp) {
  if (BRAND.fontsReady || comp.waitingFonts) return;
  comp.waitingFonts = true;
  BRAND.fonts.then(function () { if (comp.el.components[comp.attrName] === comp) comp.update(comp.data); });
}

/* Texto desenhado num canvas (suporta acentos, funciona offline, sem fontes MSDF). */
AFRAME.registerComponent('canvas-text', {
  schema: {
    text: { type: 'string' },
    width: { default: 1 },      // metros
    height: { default: 0.25 },  // metros
    size: { default: 0.6 },     // fracao da altura
    color: { default: '#3d4973' },
    background: { default: '' },
    radius: { default: 0 },     // fracao da altura (cantos arredondados)
    weight: { default: '700' },
    family: { default: 'body' }, // 'body' (Plus Jakarta Sans) ou 'display' (Funnel Display)
    align: { default: 'center' },
    icon: { default: '' }       // chave de ICONS, desenhada à esquerda do texto (só com align center)
  },
  init: function () {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.el.setObject3D('mesh', this.mesh);
  },
  update: function () {
    var d = this.data;
    var pxPerM = 512;
    var w = this.canvas.width = Math.max(4, Math.round(d.width * pxPerM));
    var h = this.canvas.height = Math.max(4, Math.round(d.height * pxPerM));
    var ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);
    if (d.background) {
      ctx.fillStyle = d.background;
      var r = d.radius * h;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(0, 0, w, h, r); else ctx.rect(0, 0, w, h);
      ctx.fill();
    }
    ctx.fillStyle = d.color;
    // diminui a fonte ate o texto (e o icone) caber na largura
    var px = Math.round(h * d.size);
    var family = d.family === 'display' ? BRAND.display : BRAND.body;
    var font = function () { return d.weight + ' ' + px + 'px ' + family; };
    var ic = ICONS[d.icon];
    var extra = function () { return ic ? px * 1.75 : 0; }; // icone (1,3 da fonte) + espaco
    ctx.font = font();
    while (px > 8 && ctx.measureText(d.text).width + extra() > w * 0.94) { px -= 2; ctx.font = font(); }
    ctx.textBaseline = 'middle';
    ctx.textAlign = d.align;
    var x = d.align === 'left' ? 0 : d.align === 'right' ? w : w / 2;
    if (ic) {
      var is = px * 1.3, x0 = (w - ctx.measureText(d.text).width - extra()) / 2;
      ctx.save();
      ctx.translate(x0, (h - is) / 2); ctx.scale(is / 24, is / 24);
      ctx.strokeStyle = d.color; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ic.forEach(function (path) { ctx.stroke(new Path2D(path)); });
      ctx.restore();
      ctx.textAlign = 'left'; x = x0 + extra();
    }
    ctx.fillText(d.text, x, h / 2);
    this.texture.needsUpdate = true;
    this.mesh.scale.set(d.width, d.height, 1);
    redrawWhenFontsLoad(this);
  },
  remove: function () {
    this.texture.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
    this.el.removeObject3D('mesh');
  }
});

/* Anel de progresso do "olhar fixo" (fuse) em volta da mira. */
AFRAME.registerComponent('fuse-ring', {
  init: function () {
    var el = this.el;
    // contorno Dusk Blue em volta da mira Neon Ice: contraste sobre paredes claras e fotos (como o foco do app)
    var outline = document.createElement('a-entity');
    outline.setAttribute('geometry', 'primitive: ring; radiusInner: 0.009; radiusOuter: 0.0235');
    outline.setAttribute('material', 'color: ' + BRAND.dusk + '; shader: flat; depthTest: false; transparent: true; opacity: 0.85');
    outline.setAttribute('position', '0 0 -0.001');
    el.appendChild(outline);
    // trilho do progresso, só enquanto a mira está fixada
    var track = document.createElement('a-entity');
    track.setAttribute('geometry', 'primitive: ring; radiusInner: 0.0235; radiusOuter: 0.034');
    track.setAttribute('material', 'color: ' + BRAND.dusk + '; shader: flat; depthTest: false; transparent: true; opacity: 0.6');
    track.setAttribute('position', '0 0 -0.001');
    track.object3D.visible = false;
    el.appendChild(track);
    var ring = this.ring = document.createElement('a-entity');
    ring.setAttribute('geometry', 'primitive: ring; radiusInner: 0.025; radiusOuter: 0.0325; thetaLength: 0; thetaStart: 90');
    ring.setAttribute('material', 'color: ' + BRAND.neon + '; shader: flat; depthTest: false; transparent: true');
    ring.setAttribute('scale', '-1 1 1'); // cresce no sentido horario
    el.appendChild(ring);
    var dur = el.getAttribute('cursor').fuseTimeout;
    var start = null;
    var self = this;
    this.tick = function (t) {
      if (start === null) return;
      var p = Math.min(1, (t - start) / dur);
      ring.setAttribute('geometry', 'thetaLength', Math.max(0.01, p * 360));
    };
    el.addEventListener('fusing', function () { start = self.el.sceneEl.time; track.object3D.visible = true; el.setAttribute('scale', '1.4 1.4 1.4'); });
    var reset = function () { start = null; track.object3D.visible = false; ring.setAttribute('geometry', 'thetaLength', 0.01); el.setAttribute('scale', '1 1 1'); };
    el.addEventListener('mouseleave', reset);
    el.addEventListener('click', reset);
  }
});

/*
 * Objeto interativo: destaque ao olhar (troca de material, como no Unity)
 * e acao ao clicar/fixar o olhar. O alvo do raio e a caixa do BoxCollider.
 */
AFRAME.registerComponent('interactive', {
  schema: {
    target: { type: 'selector' }, // entidade com a malha a destacar
    marker: { default: false }    // sinal (sprite): destaque = aumentar
  },
  init: function () {
    var self = this;
    this.el.addEventListener('mouseenter', function () { self.highlight(true); });
    this.el.addEventListener('mouseleave', function () { self.highlight(false); });
  },
  highlight: function (on) {
    var target = this.data.target || this.el;
    if (this.data.marker) {
      var m = target.getObject3D('mesh');
      if (m) { m.userData.baseScale = m.userData.baseScale || m.scale.x; m.scale.setScalar(m.userData.baseScale * (on ? 1.3 : 1)); }
      return;
    }
    var hover = this.el.userDataHover;
    target.object3D.traverse(function (o) {
      if (!o.isMesh || o.userData.isHitBox) return;
      if (hover) {
        if (on) { o.userData.baseMaterial = o.userData.baseMaterial || o.material; o.material = hover; }
        else if (o.userData.baseMaterial) o.material = o.userData.baseMaterial;
      } else if (o.material && o.material.emissive) {
        o.material.emissive.setHex(on ? 0x1d5c5d : 0x000000); // Neon Ice a ~40%
      }
    });
  }
});

/* Mantem a entidade sempre virada para a camera (rotacao so em Y). */
AFRAME.registerComponent('look-at-camera', {
  schema: { yOnly: { default: true } },
  tick: function () {
    var cam = this.el.sceneEl.camera;
    if (!cam) return;
    var p = new THREE.Vector3();
    cam.getWorldPosition(p);
    var o = this.el.object3D;
    if (!this.data.yOnly) { o.lookAt(p); return; }
    var w = new THREE.Vector3();
    o.getWorldPosition(w);
    o.parent.updateMatrixWorld();
    var ang = Math.atan2(p.x - w.x, p.z - w.z);
    var pq = new THREE.Quaternion();
    o.parent.getWorldQuaternion(pq);
    o.quaternion.setFromEuler(new THREE.Euler(0, ang, 0)).premultiply(pq.invert());
  }
});

/* Placa de texto com titulo e paragrafo (quebra de linha automatica). */
AFRAME.registerComponent('text-panel', {
  schema: {
    title: { type: 'string' },
    text: { type: 'string' },
    accent: { default: '#3d4973' }, // cor do tipo (E.KINDS) na barra lateral e no selo
    label: { type: 'string' }, // selo do tipo: "Risco", "Prevenção" (vazio = sem selo)
    width: { default: 0.9 } // metros
  },
  init: function () {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false, depthTest: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.mesh.renderOrder = 20;
    this.el.setObject3D('mesh', this.mesh);
  },
  update: function () {
    var d = this.data;
    var W = 900, pad = 48, bar = 16, titleSize = 54, bodySize = 40, lineH = 56, badgeH = 52;
    var left = bar + pad - 8; // texto começa depois da barra do tipo
    var ctx = this.canvas.getContext('2d');
    ctx.font = '400 ' + bodySize + 'px ' + BRAND.body;
    var lines = [];
    String(d.text || '').split(/\n/).forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = '';
      if (!words.length) { lines.push(''); return; }
      words.forEach(function (w) {
        var t = line ? line + ' ' + w : w;
        if (ctx.measureText(t).width > W - left - pad && line) { lines.push(line); line = w; } else line = t;
      });
      lines.push(line);
    });
    if (lines.length > 14) { lines = lines.slice(0, 14); lines[13] += '…'; }
    var hasTitle = !!d.title, hasLabel = !!d.label;
    var H = pad * 2 + (hasLabel ? badgeH + 16 : 0) + (hasTitle ? titleSize + 18 : 0) + lines.length * lineH - (lines.length ? lineH - bodySize : 0);
    this.canvas.width = W; this.canvas.height = Math.max(H, 120);
    H = this.canvas.height;
    ctx = this.canvas.getContext('2d');
    // placa opaca: o contraste não depende do fundo (foto 360° ou cômodo)
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(0, 0, W, H, 32); else ctx.rect(0, 0, W, H);
    ctx.fillStyle = BRAND.floral;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = d.accent;
    ctx.fillRect(0, 0, bar, H);
    ctx.restore();
    var y = pad;
    ctx.textBaseline = 'top';
    if (hasLabel) {
      ctx.font = '700 32px ' + BRAND.body;
      var lw = ctx.measureText(d.label).width + 40;
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(left, y, lw, badgeH, badgeH / 2); else ctx.rect(left, y, lw, badgeH);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.label, left + 20, y + badgeH / 2 + 1);
      ctx.textBaseline = 'top';
      y += badgeH + 16;
    }
    if (hasTitle) {
      ctx.fillStyle = BRAND.dusk; ctx.font = '700 ' + titleSize + 'px ' + BRAND.display;
      ctx.fillText(d.title, left, y, W - left - pad);
      y += titleSize + 18;
    }
    ctx.fillStyle = BRAND.dusk; ctx.font = '400 ' + bodySize + 'px ' + BRAND.body;
    lines.forEach(function (l) { ctx.fillText(l, left, y); y += lineH; });
    this.texture.needsUpdate = true;
    this.mesh.scale.set(d.width, d.width * H / W, 1);
    redrawWhenFontsLoad(this);
  },
  remove: function () {
    this.texture.dispose(); this.material.dispose(); this.mesh.geometry.dispose();
    this.el.removeObject3D('mesh');
  }
});

/*
 * Botao "Voltar ao menu" que aparece quando a pessoa olha para baixo (fica no #recenter, irmao da camera).
 * Unico jeito de voltar ao Menu dentro de um comodo. Ao ser selecionado emite 'menu-requested' na cena.
 */
AFRAME.registerComponent('look-down-menu', {
  // so aparece olhando quase para os pes: objetos no chao (tapete, fios) ficam entre -40 e -65 graus
  schema: { enabled: { default: false }, pitch: { default: -70 } },
  init: function () {
    var b = this.button = document.createElement('a-entity');
    b.setAttribute('canvas-text', { text: 'Voltar ao menu', icon: 'home', width: 0.4, height: 0.128, size: 0.4, color: BRAND.floral, background: BRAND.dusk, radius: 0.5 });
    b.object3D.visible = false;
    this.el.appendChild(b);
    var self = this;
    b.addEventListener('mouseenter', function () { b.object3D.scale.setScalar(1.12); });
    b.addEventListener('mouseleave', function () { b.object3D.scale.setScalar(1); });
    b.addEventListener('click', function () { if (self.shown) self.el.sceneEl.emit('menu-requested'); });
    this.shown = false;
  },
  setShown: function (on) {
    if (on === this.shown) return;
    this.shown = on;
    this.button.object3D.visible = on;
    // desenhado antes da mira e sem teste de profundidade: o anel do fuse aparece por cima (o botao esta
    // mais perto que a mira) e moveis no chao nao o cobrem
    var mesh = this.button.getObject3D('mesh');
    if (mesh) { mesh.renderOrder = -1; mesh.material.depthTest = false; }
    if (on) this.button.classList.add('clickable'); else this.button.classList.remove('clickable');
    var cur = document.getElementById('cursor');
    if (cur && cur.components.raycaster) cur.components.raycaster.refreshObjects();
  },
  tick: function () {
    var cam = document.getElementById('camera');
    if (!cam) return;
    var e = new THREE.Euler().setFromQuaternion(cam.object3D.quaternion, 'YXZ');
    var pitch = THREE.MathUtils.radToDeg(e.x);
    var show = this.data.enabled && pitch < this.data.pitch;
    this.setShown(show);
    if (!show) return;
    // fica abaixo e a frente, na direcao em que a pessoa esta virada
    var yaw = e.y;
    var o = this.button.object3D;
    // (no modo VR a camera tem posicao propria dentro do #recenter: a altura real da cabeca)
    var c = cam.object3D.position;
    o.position.set(c.x - Math.sin(yaw) * 0.22, c.y - 0.9, c.z - Math.cos(yaw) * 0.22); // ~76 graus abaixo do horizonte
    o.lookAt(this.el.object3D.localToWorld(c.clone()));
  }
});

/*
 * Cartão desenhado em canvas (Menu, Outros ambientes, tutorial): fundo Floral White, contorno Dusk Blue,
 * faixa com o tipo, ícone de traço, título e subtítulo. Olhar para ele (hover) acende o contorno Neon Ice.
 */
var ICONS = { // traço em grade 24 x 24, como os ícones do app (DESIGN.md, Shapes)
  bed: ['M3 6v12', 'M3 15h18', 'M21 18v-5.5a2.5 2.5 0 0 0-2.5-2.5H10v5', 'M8 11.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0'],
  toilet: ['M8.5 3h7v6h-7z', 'M4 9h16c0 3.9-3.1 7-7 7h-2c-3.9 0-7-3.1-7-7z', 'M8.5 16l-1 5h9l-1-5'],
  home: ['M3 10.5 12 3l9 7.5', 'M5 9v11h5v-6h4v6h5V9'], // o mesmo do botão de início (index.html)
  houses: ['M3 11l5-4.5 5 4.5', 'M4.5 10v8h7v-8', 'M13 8.5l4-3.5 4 3.5', 'M14.5 7.5V18H20V7.5'],
  play: ['M8 5.5v13l10.5-6.5z'],
  pause: ['M8.5 5.5v13', 'M15.5 5.5v13']
};
var BADGES = { risco: { color: '#d93b3b', symbol: '!' }, prevencao: { color: '#2e9e5b', symbol: '✓' } }; // = E.KINDS
AFRAME.registerComponent('canvas-card', {
  schema: {
    width: { default: 1 }, // metros
    height: { default: 1 },
    label: { type: 'string' }, // faixa do topo (vazio = sem faixa)
    badge: { default: '' }, // 'risco' | 'prevencao': círculo com o símbolo do tipo na faixa
    icon: { default: '' }, // chave de ICONS
    title: { type: 'string' }, // aceita \n
    sub: { type: 'string' },
    layout: { default: 'center' }, // 'center' | 'bottom' (só o título, embaixo: a miniatura fica por cima)
    variant: { default: '' }, // 'action': preenchido em Dusk Blue com ícone Floral White (botão de play)
    hover: { default: false },
    disabled: { default: false }
  },
  init: function () {
    this.canvas = document.createElement('canvas');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.el.setObject3D('mesh', this.mesh);
  },
  update: function () {
    var d = this.data, pxPerM = 512;
    var W = this.canvas.width = Math.max(4, Math.round(d.width * pxPerM));
    var H = this.canvas.height = Math.max(4, Math.round(d.height * pxPerM));
    var u = Math.min(W, H) / 100;
    var ctx = this.canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    var r = 7 * u, border = d.hover ? 4 * u : 1.2 * u, m = 2.5 * u; // margem: o contorno de hover cabe no canvas
    var shape = function () { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(m, m, W - 2 * m, H - 2 * m, r); else ctx.rect(m, m, W - 2 * m, H - 2 * m); };
    shape();
    var action = d.variant === 'action';
    ctx.fillStyle = action ? (d.hover ? BRAND.neon : BRAND.dusk) : d.disabled ? BRAND.track : BRAND.floral;
    ctx.fill();
    var y0 = 0;
    if (d.label) {
      var fh = 17 * u;
      ctx.save(); shape(); ctx.clip();
      ctx.fillStyle = BRAND.dusk; ctx.fillRect(0, 0, W, m + fh);
      ctx.restore();
      ctx.fillStyle = BRAND.floral; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.font = '700 ' + Math.round(7.5 * u) + 'px ' + BRAND.body;
      var badge = BADGES[d.badge];
      var tw = ctx.measureText(d.label).width, sr = 4.6 * u, gap = 3 * u;
      var cx = W / 2 + (badge ? (sr * 2 + gap) / 2 : 0), cy = m + fh / 2;
      ctx.fillText(d.label, cx, cy + 0.3 * u);
      if (badge) {
        var sx = cx - tw / 2 - gap - sr;
        ctx.fillStyle = badge.color; ctx.beginPath(); ctx.arc(sx, cy, sr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(6.5 * u) + 'px ' + BRAND.body;
        ctx.fillText(badge.symbol, sx, cy + 0.3 * u);
      }
      y0 = m + fh;
    }
    var color = action ? (d.hover ? BRAND.dusk : BRAND.floral) : d.disabled ? BRAND.muted : BRAND.dusk;
    var lines = String(d.title || '').split('\n').filter(Boolean);
    if (d.layout === 'bottom') {
      this.drawText(ctx, lines.join(' '), W / 2, H * 0.86, W * 0.9, Math.round(H * 0.09), '700', BRAND.body, color);
    } else {
      var lh = 15 * u, textBlock = lines.length * lh + (d.sub ? 12 * u : 0);
      var ic = ICONS[d.icon], is = ic ? Math.min(W - 2 * m, H - y0) * (action ? 0.6 : 0.42) : 0;
      var free = H - m - y0, top = y0 + (free - is - (ic ? 5 * u : 0) - textBlock) / 2;
      if (ic) {
        var k = is / 24;
        ctx.save();
        ctx.translate(W / 2 - is / 2, top); ctx.scale(k, k);
        ctx.strokeStyle = ctx.fillStyle = color; ctx.lineWidth = action ? 2.4 : 1.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ic.forEach(function (p) { var path = new Path2D(p); if (d.icon === 'play') ctx.fill(path); ctx.stroke(path); });
        ctx.restore();
        top += is + 5 * u;
      }
      var self = this;
      lines.forEach(function (l, i) { self.drawText(ctx, l, W / 2, top + lh * (i + 0.5), W * 0.86, Math.round(13 * u), '700', BRAND.display, color); });
      if (d.sub) this.drawText(ctx, d.sub, W / 2, top + lines.length * lh + 6 * u, W * 0.86, Math.round(8.5 * u), '400', BRAND.body, BRAND.muted);
    }
    // contorno: Dusk Blue; olhando para ele, Neon Ice por fora com o anel Dusk Blue por dentro (foco do app)
    shape();
    if (d.hover) {
      ctx.lineWidth = border; ctx.strokeStyle = BRAND.neon; ctx.stroke();
      ctx.lineWidth = 1.2 * u; ctx.strokeStyle = BRAND.dusk; ctx.stroke();
    } else if (!action) {
      ctx.lineWidth = border; ctx.strokeStyle = d.disabled ? 'rgba(61,73,115,0.35)' : BRAND.dusk; ctx.stroke();
    }
    this.texture.needsUpdate = true;
    this.mesh.scale.set(d.width, d.height, 1);
    redrawWhenFontsLoad(this);
  },
  // texto centralizado que encolhe até caber na largura
  drawText: function (ctx, t, x, y, max, px, weight, family, color) {
    ctx.font = weight + ' ' + px + 'px ' + family;
    while (px > 8 && ctx.measureText(t).width > max) { px -= 2; ctx.font = weight + ' ' + px + 'px ' + family; }
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(t, x, y);
  },
  remove: function () {
    this.texture.dispose(); this.material.dispose(); this.mesh.geometry.dispose();
    this.el.removeObject3D('mesh');
  }
});
