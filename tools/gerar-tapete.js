#!/usr/bin/env node
/*
 * Gera o tapete do banheiro com riscos: uma toalha usada como tapete, com fiapos, franja nas pontas
 * curtas e dobras de quem chutou uma das pontas. Node puro, sem dependências.
 *
 *   assets/models/tapete-toalha.glb           a malha com as dobras (objeto e malha "tapete")
 *   assets/textures/tapete-toalha.png         a foto de tapete.png com fiapos soltos e a franja (alfa)
 *   assets/textures/tapete-toalha-normal.png  felpa, relevo do jacquard e fiapos
 *
 * O .glb é só o ponto de partida: depois de ajustado no Blender, o arquivo do Blender é a fonte da
 * verdade. Por isso o script NÃO sobrescreve o .glb que já existe, a não ser com --forcar. As texturas
 * são sempre geradas de novo; elas dependem só de tapete.png e dos UVs abaixo, que devem continuar
 * os mesmos no Blender:
 *   corpo  u 0.013 → 0.987 ao longo do comprimento, v 0.427 → 0.983 ao longo da largura (a foto)
 *   franja da ponta chutada  v de LINHAS_FRANJA[0], da ponta da franja para dentro na mesma direção
 *   franja da outra ponta    v de LINHAS_FRANJA[1]
 *
 * Coordenadas do .glb em metros, Y para cima (no Blender o tapete fica deitado, Z para cima):
 * x ao longo do comprimento (0,75 m, ponta chutada em +x, a mais perto da câmera), z ao longo da largura (0,43 m).
 * O nó "tapete" do ambiente aplica só a posição (rotação nula e escala 1).
 *
 * Uso: node tools/gerar-tapete.js [--semente 7] [--altura 1.0] [--forcar]
 * Depois rode `npm run pwa` para o cache offline pegar os arquivos novos.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { escreverPng, lerPng } = require('./png');

const PUBLIC = path.join(__dirname, '..', 'public');
const COMPRIMENTO = 0.75, LARGURA = 0.428, FRANJA = 0.03; // metros, do tapete original
const NX = 90, NZ = 36, NF = 2; // segmentos: comprimento, largura, franja
const U0 = 0.013, U1 = 0.987, V0 = 0.427, V1 = 0.983; // a foto, como no tapete original
const TAM = 512;
const LINHAS_FRANJA = [[16, 52], [80, 116]]; // faixas da imagem (linhas) usadas pela franja de cada ponta
const LINHA_CORPO = Math.floor(V0 * TAM), FIM_CORPO = Math.ceil(V1 * TAM);

function erro(msg) { process.stderr.write('gerar-tapete: ' + msg + '\n'); process.exit(1); }

function argumentos(argv) {
  const a = { semente: 7, altura: 1.0, forcar: false };
  for (let i = 0; i < argv.length; i++) {
    const nome = argv[i].replace(/^--/, '');
    if (nome === 'forcar') { a.forcar = true; continue; }
    const v = argv[++i];
    if (!Object.hasOwn(a, nome) || v === undefined || v.trim() === '') erro('argumento desconhecido ou sem valor: ' + argv[i - 1]);
    a[nome] = Number(v);
  }
  if (!Number.isInteger(a.semente)) erro('--semente precisa ser um inteiro');
  if (!Number.isFinite(a.altura) || a.altura < 0 || a.altura > 1.2) erro('--altura precisa ser um número de 0 a 1.2');
  return a;
}

// sorteio com semente (mulberry32): a mesma semente gera sempre os mesmos arquivos
function sorteio(semente) {
  let s = semente | 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const entre = (rnd, a, b) => a + (b - a) * rnd();

// ------------------------------------------------------------------ malha

/*
 * Cada fileira ao longo do comprimento é uma curva de comprimento fixo (pano não estica). As dobras
 * são definidas pelo ângulo do pano em cada ponto: ele sobe e desce numa senoide e volta ao chão.
 * Como o pano sobe, a ponta chutada fica mais perto do meio, como acontece de verdade; a outra ponta
 * fica no lugar. As dobras são mais altas de um lado da largura e um pouco tortas (o chute foi no canto).
 */
function malha(rnd, alturaRel) {
  const dobras = [ // centro (m a partir da ponta chutada), comprimento de pano da dobra, ângulo máximo
    { c: 0.085, l: 0.13, ang: 1.45 },
    { c: 0.205, l: 0.12, ang: 1.35 },
    { c: 0.315, l: 0.11, ang: 1.20 },
    { c: 0.410, l: 0.10, ang: 1.00 }
  ].map((d) => ({ ...d, c: d.c + entre(rnd, -0.008, 0.008), torto: entre(rnd, 0.012, 0.022) }));

  const angulo = (s, t) => { // t de 0 a 1 ao longo da largura
    const lado = 0.6 + 0.4 * t; // o lado do chute dobra mais
    let a = 0;
    for (const d of dobras) {
      const ini = d.c + d.torto * (t - 0.5) - d.l / 2, f = (s - ini) / d.l;
      if (f > 0 && f < 1) a += d.ang * alturaRel * lado * Math.sin(2 * Math.PI * f);
    }
    return a;
  };

  const SUB = 40, pos = [], uv = [], fileiras = [];
  for (let j = 0; j <= NZ; j++) {
    const t = j / NZ, z = -LARGURA / 2 + LARGURA * t;
    const pts = [[0, 0]]; // integra da ponta chutada (+x) para -x; depois desloca a outra ponta para -0,375
    let x = 0, y = 0;
    for (let i = 0; i < NX; i++) for (let k = 0; k < SUB; k++) {
      const ds = COMPRIMENTO / NX / SUB, a = angulo((i + (k + 0.5) / SUB) * COMPRIMENTO / NX, t);
      x -= Math.cos(a) * ds; y += Math.sin(a) * ds;
      if (k === SUB - 1) pts.push([x, Math.max(0, y)]);
    }
    const dx = -COMPRIMENTO / 2 - x;
    fileiras.push(pts.map(([px, py]) => [px + dx, py, z]));
  }
  // corpo: grade (NX+1) x (NZ+1); u segue o pano (não a projeção), para a foto não esticar nas dobras
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    pos.push(fileiras[j][i]);
    uv.push([U1 - (U1 - U0) * i / NX, V0 + (V1 - V0) * j / NZ]); // a foto na mesma posição do tapete original
  }
  const idx = [];
  const grade = (base, nu, nv) => { // triângulos com a face de cima para +y
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  };
  grade(0, NX, NZ);
  for (let q = 0; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]]; // i anda para -x
  // franjas: tiras deitadas no chão, saindo das pontas; a linha k=0 é a borda do pano
  for (const [ponta, linhas] of [[0, LINHAS_FRANJA[0]], [NX, LINHAS_FRANJA[1]]]) {
    const base = pos.length, sentido = ponta === 0 ? 1 : -1; // para fora do pano, em x
    for (let j = 0; j <= NZ; j++) for (let k = 0; k <= NF; k++) {
      const [x, , z] = fileiras[j][ponta];
      pos.push([x + sentido * FRANJA * k / NF, 0, z]);
      uv.push([0.02 + 0.96 * j / NZ, (linhas[0] + (linhas[1] - linhas[0]) * k / NF) / TAM]);
    }
    // a grade da franja anda em k (nu = NF) e depois em j; na ponta -x o sentido inverte a face
    const ini = idx.length;
    grade(base, NF, NZ);
    if (sentido === -1) for (let q = ini; q < idx.length; q += 3) [idx[q + 1], idx[q + 2]] = [idx[q + 2], idx[q + 1]];
  }
  const nor = normais(pos, idx);
  return { pos, uv, nor, idx, fileiras };
}

function normais(pos, idx) {
  const n = pos.map(() => [0, 0, 0]);
  for (let q = 0; q < idx.length; q += 3) {
    const [a, b, c] = [pos[idx[q]], pos[idx[q + 1]], pos[idx[q + 2]]];
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [idx[q], idx[q + 1], idx[q + 2]]) for (let k = 0; k < 3; k++) n[v][k] += f[k];
  }
  return n.map((v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); });
}

/** .glb com um nó e uma malha chamados "tapete" (o ambiente procura a malha pelo nome). Sem material: vem de scenes.js. */
function escreverGlb(caminho, { pos, uv, nor, idx }) {
  const f32 = (arr) => Buffer.from(Float32Array.from(arr.flat()).buffer);
  const partes = [f32(pos), f32(nor), f32(uv), Buffer.from(Uint16Array.from(idx).buffer)];
  const views = [], acc = [];
  let off = 0;
  partes.forEach((p, i) => {
    views.push({ buffer: 0, byteOffset: off, byteLength: p.length, target: i === 3 ? 34963 : 34962 });
    off += Math.ceil(p.length / 4) * 4;
  });
  const min = [0, 1, 2].map((k) => Math.min(...pos.map((p) => p[k]))), max = [0, 1, 2].map((k) => Math.max(...pos.map((p) => p[k])));
  acc.push({ bufferView: 0, componentType: 5126, count: pos.length, type: 'VEC3', min, max });
  acc.push({ bufferView: 1, componentType: 5126, count: nor.length, type: 'VEC3' });
  acc.push({ bufferView: 2, componentType: 5126, count: uv.length, type: 'VEC2' });
  acc.push({ bufferView: 3, componentType: 5123, count: idx.length, type: 'SCALAR' });
  const bin = Buffer.alloc(off);
  let o = 0;
  for (const p of partes) { p.copy(bin, o); o += Math.ceil(p.length / 4) * 4; }
  const json = {
    asset: { version: '2.0', generator: 'PrevQuedasRV tools/gerar-tapete.js' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'tapete', mesh: 0 }],
    meshes: [{ name: 'tapete', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
    buffers: [{ byteLength: bin.length }], bufferViews: views, accessors: acc
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
  const cab = Buffer.alloc(12), cj = Buffer.alloc(8), cb = Buffer.alloc(8);
  cab.write('glTF', 0); cab.writeUInt32LE(2, 4); cab.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  cj.writeUInt32LE(js.length, 0); cj.write('JSON', 4);
  cb.writeUInt32LE(bin.length, 0); cb.write('BIN\0', 4);
  fs.writeFileSync(caminho, Buffer.concat([cab, cj, js, cb, bin]));
}

// ------------------------------------------------------------------ texturas

function texturas(rnd) {
  const foto = lerPng(path.join(PUBLIC, 'assets', 'textures', 'tapete.png'));
  if (foto.largura !== TAM || foto.altura !== TAM) erro('tapete.png precisa ter 512 x 512');
  const cor = Uint8Array.from(foto.rgba), alt = new Float32Array(TAM * TAM);
  const no = (x, y) => (y * TAM + x) * 4;
  const noCorpo = (x, y) => y >= LINHA_CORPO && y < FIM_CORPO && x >= 0 && x < TAM;

  // cor média do pano: base da franja e cor de fundo fora do corpo (sem halo branco no mipmap)
  const media = [0, 0, 0];
  let n = 0;
  for (let y = LINHA_CORPO; y < FIM_CORPO; y++) for (let x = 8; x < TAM - 8; x++, n++) for (let k = 0; k < 3; k++) media[k] += cor[no(x, y) + k];
  for (let k = 0; k < 3; k++) media[k] /= n;
  for (let y = 0; y < TAM; y++) if (!noCorpo(0, y)) for (let x = 0; x < TAM; x++) cor.set([...media.map(Math.round), 0], no(x, y));

  // relevo da foto (jacquard e felpa): luminância menos a média local
  const lum = (x, y) => { const o = no(x, y); return (0.3 * foto.rgba[o] + 0.59 * foto.rgba[o + 1] + 0.11 * foto.rgba[o + 2]) / 255; };
  const R = 4;
  for (let y = LINHA_CORPO; y < FIM_CORPO; y++) for (let x = 0; x < TAM; x++) {
    let s = 0, c = 0;
    for (let dy = -R; dy <= R; dy += 2) for (let dx = -R; dx <= R; dx += 2) {
      const yy = Math.min(FIM_CORPO - 1, Math.max(LINHA_CORPO, y + dy)), xx = (x + dx + TAM) % TAM;
      s += lum(xx, yy); c++;
    }
    alt[y * TAM + x] = (lum(x, y) - s / c) * 1.6 + (rnd() - 0.5) * 0.10; // + laçadas da felpa
  }

  // fiapos soltos por cima do pano: linhas finas e tortas, mais claras, e bolinhas de felpa
  const pinta = (x, y, rgb, a, h) => {
    const xi = Math.round(x), yi = Math.round(y);
    if (!noCorpo(xi, yi)) return;
    const o = no((xi + TAM) % TAM, yi);
    for (let k = 0; k < 3; k++) cor[o + k] = Math.round(cor[o + k] * (1 - a) + rgb[k] * a);
    alt[yi * TAM + ((xi + TAM) % TAM)] += h;
  };
  for (let f = 0; f < 70; f++) {
    let x = entre(rnd, 8, TAM - 8), y = entre(rnd, LINHA_CORPO + 4, FIM_CORPO - 4), dir = entre(rnd, 0, 2 * Math.PI);
    const passos = Math.round(entre(rnd, 12, 40)), curva = entre(rnd, -0.25, 0.25);
    const claro = rnd() < 0.7, rgb = claro ? media.map((c) => Math.min(255, c * 1.22 + 18)) : [238, 234, 228];
    for (let p = 0; p < passos; p++) {
      pinta(x, y, rgb, 0.75, 0.35);
      dir += curva + entre(rnd, -0.3, 0.3);
      x += Math.cos(dir); y += Math.sin(dir);
    }
  }
  for (let b = 0; b < 260; b++) {
    const x = entre(rnd, 4, TAM - 4), y = entre(rnd, LINHA_CORPO + 2, FIM_CORPO - 2), rgb = media.map((c) => Math.min(255, c * 1.25 + 10));
    pinta(x, y, rgb, 0.6, 0.25); if (rnd() < 0.5) pinta(x + 1, y, rgb, 0.5, 0.2);
  }
  // pano usado: manchas largas e leves, um pouco mais escuras
  const mancha = Array.from({ length: 6 }, () => ({ x: entre(rnd, 0, TAM), y: entre(rnd, LINHA_CORPO, FIM_CORPO), r: entre(rnd, 40, 90) }));
  for (let y = LINHA_CORPO; y < FIM_CORPO; y++) for (let x = 0; x < TAM; x++) {
    let e = 0;
    for (const m of mancha) e += Math.exp(-((x - m.x) ** 2 + (y - m.y) ** 2) / (m.r * m.r));
    const o = no(x, y), f = 1 - 0.07 * Math.min(1, e);
    for (let k = 0; k < 3; k++) cor[o + k] = Math.round(cor[o + k] * f);
  }

  // franja: fios de ~2 px a cada ~3 px, comprimentos diferentes, meio tortos; a primeira linha é a barra
  for (const [l0, l1] of LINHAS_FRANJA) {
    const alto = l1 - l0;
    for (let x0 = 2; x0 < TAM - 2; x0 += entre(rnd, 2.6, 3.6)) {
      const comp = alto * entre(rnd, 0.55, 1), fase = entre(rnd, 0, 6.3), torce = entre(rnd, 0.4, 1.3);
      const rgb = media.map((c) => c * entre(rnd, 0.86, 1.06));
      for (let y = l0; y < l0 + comp; y++) {
        const cx = x0 + torce * Math.sin(fase + (y - l0) * 0.35) * ((y - l0) / alto);
        for (let x = Math.floor(cx - 1); x <= Math.ceil(cx + 1); x++) {
          if (x < 0 || x >= TAM || Math.abs(x - cx) > 1) continue;
          cor.set([...rgb.map(Math.round), 255], no(x, y));
        }
      }
    }
    for (let y = l0; y < l0 + 3; y++) for (let x = 0; x < TAM; x++) cor.set([...media.map((c) => Math.round(c * 0.92)), 255], no(x, y));
  }

  // normal map a partir da altura (só no corpo; franja e resto ficam planos)
  const normal = new Uint8Array(TAM * TAM * 3);
  for (let i = 0; i < TAM * TAM; i++) normal.set([128, 128, 255], i * 3);
  const h = (x, y) => alt[Math.min(FIM_CORPO - 1, Math.max(LINHA_CORPO, y)) * TAM + ((x + TAM) % TAM)];
  for (let y = LINHA_CORPO; y < FIM_CORPO; y++) for (let x = 0; x < TAM; x++) {
    const nx = -(h(x + 1, y) - h(x - 1, y)) * 2.2, ny = -(h(x, y + 1) - h(x, y - 1)) * 2.2, l = Math.hypot(nx, ny, 1);
    normal.set([nx / l, ny / l, 1 / l].map((v) => Math.round((v * 0.5 + 0.5) * 255)), (y * TAM + x) * 3);
  }
  return { cor, normal };
}

// ------------------------------------------------------------------ conferência

function conferir(m, t) {
  const { pos, uv, nor, idx, fileiras } = m;
  if (pos.length > 65535) erro('conferir: vértices demais para índice de 16 bits');
  if (idx.some((i) => i >= pos.length)) erro('conferir: índice fora da malha');
  if (nor.some((n) => Math.abs(Math.hypot(...n) - 1) > 1e-3)) erro('conferir: normal sem comprimento 1');
  if (uv.some(([u, v]) => u < 0 || u > 1 || v < 0 || v > 1)) erro('conferir: UV fora de 0..1');
  if (pos.some((p) => p[1] < 0)) erro('conferir: o tapete atravessa o chão');
  let maxY = 0;
  for (const f of fileiras) {
    let comp = 0;
    for (let i = 1; i < f.length; i++) comp += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
    if (Math.abs(comp - COMPRIMENTO) > 0.01) erro('conferir: o pano esticou ou encolheu (' + comp.toFixed(3) + ' m)');
    if (Math.abs(f[NX][0] + COMPRIMENTO / 2) > 1e-6 || f[NX][1] > 1e-6) erro('conferir: a ponta não chutada saiu do lugar');
    if (f[0][1] > 0.003) erro('conferir: a ponta chutada não está no chão');
    maxY = Math.max(maxY, ...f.map((p) => p[1]));
  }
  if (maxY > 0.07) erro('conferir: dobra alta demais (' + maxY.toFixed(3) + ' m)');
  for (let i = 0; i < idx.length; i += 3) if (nor[idx[i]][1] < -0.2 && pos[idx[i]][1] < 0.001) erro('conferir: face no chão virada para baixo');
  const alfa = (x, y) => t.cor[(y * TAM + x) * 4 + 3];
  for (let y = LINHA_CORPO; y < FIM_CORPO; y++) for (let x = 0; x < TAM; x++) if (alfa(x, y) !== 255) erro('conferir: buraco no corpo do pano');
  for (const [l0, l1] of LINHAS_FRANJA) {
    let cheio = 0, vazio = 0;
    for (let y = l0 + 3; y < l1; y++) for (let x = 0; x < TAM; x++) alfa(x, y) ? cheio++ : vazio++;
    if (cheio < vazio * 0.3 || vazio < cheio * 0.3) erro('conferir: franja sem fios separados');
  }
  for (let i = 0; i < t.normal.length; i += 3) {
    const len = Math.hypot(t.normal[i] / 127.5 - 1, t.normal[i + 1] / 127.5 - 1, t.normal[i + 2] / 127.5 - 1);
    if (Math.abs(len - 1) > 0.03) erro('conferir: normal map fora do comprimento 1');
  }
  return maxY;
}

function main() {
  const a = argumentos(process.argv.slice(2));
  const m = malha(sorteio(a.semente), a.altura), t = texturas(sorteio(a.semente + 1));
  const maxY = conferir(m, t);
  const tex = path.join(PUBLIC, 'assets', 'textures'), glb = path.join(PUBLIC, 'assets', 'models', 'tapete-toalha.glb');
  escreverPng(path.join(tex, 'tapete-toalha.png'), TAM, TAM, 4, t.cor);
  escreverPng(path.join(tex, 'tapete-toalha-normal.png'), TAM, TAM, 3, t.normal);
  console.log('texturas geradas em', path.resolve(tex));
  if (fs.existsSync(glb) && !a.forcar) {
    console.log('mantido', path.relative(process.cwd(), glb), '(o Blender é a fonte da verdade; --forcar sobrescreve)');
    return;
  }
  escreverGlb(glb, m);
  console.log('malha gerada:', path.relative(process.cwd(), glb), '-', m.pos.length, 'vértices,', m.idx.length / 3, 'triângulos, dobra mais alta', (maxY * 100).toFixed(1), 'cm');
}

main();
