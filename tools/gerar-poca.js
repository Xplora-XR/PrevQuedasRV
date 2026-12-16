#!/usr/bin/env node
/*
 * Gera as texturas da poça de água do banheiro com riscos (materiais "piso-molhado" e
 * "piso-molhado-risco" em public/data/scenes.js). Node puro, sem dependências.
 *
 *   piso-molhado.png         cor + transparência: água escura e translúcida, com halo de piso úmido
 *   piso-molhado-risco.png   a mesma poça com o contorno vermelho do destaque de risco
 *   piso-molhado-normal.png  ondulação leve e a borda da água (menisco)
 *
 * A cor sai PRÉ-MULTIPLICADA pelo alfa (r, g, b ≤ a). O material de água (waterMaterial em
 * engine.js) mistura com One/OneMinusSrcAlpha para o reflexo não ser apagado pela transparência;
 * por isso estes PNGs não devem ser editados no GIMP como as outras texturas.
 *
 * O plano de piso-molhado-1.glb usa só a faixa de baixo da imagem (UV v de 0.565 a 1, linhas 289
 * a 511): as colunas vão ao longo do lado de 0,6 m e as linhas ao longo do lado de 0,26 m,
 * ~855 px/m nos dois. Fora dessa faixa tudo fica transparente.
 *
 * Uso: node tools/gerar-poca.js [--semente 42] [--ondulacao 1.0] [--gotas 3] [--saida public/assets/textures]
 * Depois rode `npm run pwa` para o cache offline pegar as texturas novas.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const TAM = 512;
const LINHA0 = 289; // primeira linha da imagem que o plano usa (v = 0.565)
const H = TAM - LINHA0, W = TAM; // a faixa onde a poça é desenhada
const VERMELHO = [245, 65, 39]; // mesmo vermelho do contorno anterior

function erro(msg) { process.stderr.write('gerar-poca: ' + msg + '\n'); process.exit(1); }

function argumentos(argv) {
  const a = { semente: 42, ondulacao: 1.0, gotas: 3, saida: path.join(__dirname, '..', 'public', 'assets', 'textures') };
  for (let i = 0; i < argv.length; i += 2) {
    const nome = argv[i].replace(/^--/, ''), v = argv[i + 1];
    if (!Object.hasOwn(a, nome) || v === undefined || v.trim() === '') erro('argumento desconhecido ou sem valor: ' + argv[i]);
    a[nome] = nome === 'saida' ? v : Number(v);
  }
  if (!Number.isInteger(a.semente)) erro('--semente precisa ser um inteiro');
  if (!Number.isFinite(a.ondulacao) || a.ondulacao < 0) erro('--ondulacao precisa ser um número ≥ 0');
  if (!Number.isInteger(a.gotas) || a.gotas < 0 || a.gotas > 6) erro('--gotas precisa ser um inteiro de 0 a 6');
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
const suave = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Ruído de valor suave na faixa (H x W), entre -1 e 1: grade aleatória a cada `celula` px, interpolada. */
function ruido(rnd, celula) {
  const gw = Math.floor(W / celula) + 2, gh = Math.floor(H / celula) + 2;
  const g = Float32Array.from({ length: gw * gh }, () => rnd());
  const out = new Float32Array(H * W);
  for (let y = 0; y < H; y++) {
    const fy = y / celula, y0 = Math.floor(fy), ty = suave(fy - y0, 0, 1);
    for (let x = 0; x < W; x++) {
      const fx = x / celula, x0 = Math.floor(fx), tx = suave(fx - x0, 0, 1);
      const a = g[y0 * gw + x0] + (g[y0 * gw + x0 + 1] - g[y0 * gw + x0]) * tx;
      const b = g[(y0 + 1) * gw + x0] + (g[(y0 + 1) * gw + x0 + 1] - g[(y0 + 1) * gw + x0]) * tx;
      out[y * W + x] = (a + (b - a) * ty) * 2 - 1;
    }
  }
  return out;
}

/** Desfoque gaussiano separável, com a borda repetida. */
function borrar(a, sigma) {
  const r = Math.ceil(sigma * 3), k = [];
  let soma = 0;
  for (let i = -r; i <= r; i++) { k.push(Math.exp(-(i * i) / (2 * sigma * sigma))); soma += k[k.length - 1]; }
  const passada = (src, horizontal) => {
    const out = new Float32Array(H * W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) {
        const xx = horizontal ? Math.min(W - 1, Math.max(0, x + i)) : x;
        const yy = horizontal ? y : Math.min(H - 1, Math.max(0, y + i));
        acc += src[yy * W + xx] * k[i + r];
      }
      out[y * W + x] = acc / soma;
    }
    return out;
  };
  return passada(passada(a, true), false);
}

/** Dilatação (max) ou erosão (min) de uma máscara 0/1 por janela quadrada de lado `lado`. */
function janela(m, lado, max) {
  const r = (lado - 1) / 2, out = new Uint8Array(H * W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = max ? 0 : 1;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const yy = Math.min(H - 1, Math.max(0, y + dy)), xx = Math.min(W - 1, Math.max(0, x + dx));
      v = max ? Math.max(v, m[yy * W + xx]) : Math.min(v, m[yy * W + xx]);
    }
    out[y * W + x] = v;
  }
  return out;
}

function gerar(semente, ondulacao, gotas) {
  const rnd = sorteio(semente);

  // campo de "metabolas": a poça principal ao longo do lado comprido e algumas gotas soltas em volta
  const campo = new Float32Array(H * W);
  const cy = H * 0.52, cx = W * 0.5;
  const bolas = [];
  for (let i = 0; i < 5; i++) bolas.push({ x: cx + entre(rnd, -110, 110), y: cy + entre(rnd, -22, 22), sx: entre(rnd, 45, 80), sy: entre(rnd, 28, 42), k: 1 });
  for (let i = 0; i < gotas; i++) {
    const ang = entre(rnd, 0, 2 * Math.PI);
    const x = cx + Math.cos(ang) * entre(rnd, 150, 200), y = cy + Math.sin(ang) * entre(rnd, 55, 70), s = entre(rnd, 7, 13);
    bolas.push({ x, y, sx: s, sy: s, k: 1.3 });
  }
  const r40 = ruido(rnd, 40), r12 = ruido(rnd, 12); // contorno irregular, não de desenho
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0.18 * r40[y * W + x] + 0.06 * r12[y * W + x];
    for (const b of bolas) v += b.k * Math.exp(-((x - b.x) ** 2 / b.sx ** 2 + (y - b.y) ** 2 / b.sy ** 2));
    campo[y * W + x] = v;
  }

  const agua = campo.map((v) => suave(v, 0.52, 0.58));
  const halo = campo.map((v, i) => suave(v, 0.30, 0.50) * (1 - agua[i]));

  // altura: o menisco sobe na borda da água e a superfície tem uma ondulação leve
  const menisco = borrar(agua, 3), onda = borrar(ruido(rnd, 18), 2);
  const altura = menisco.map((v, i) => v + ondulacao * 0.35 * onda[i] * agua[i]);

  // contorno do risco: anel em volta da água (gotas incluídas), largura ~6 px
  const dura = agua.map((v) => (v > 0.5 ? 1 : 0));
  const dil = janela(dura, 7, true), ero = janela(dura, 5, false);
  const anel = borrar(Float32Array.from(dil, (v, i) => (v && !ero[i] ? 1 : 0)), 0.6); // antisserrilhado

  const cor = new Uint8Array(TAM * TAM * 4), risco = new Uint8Array(TAM * TAM * 4), normal = new Uint8Array(TAM * TAM * 3);
  for (let i = 0; i < TAM * TAM; i++) normal.set([128, 128, 255], i * 3);
  const COR_AGUA = [34, 42, 48], COR_HALO = [22, 22, 22];
  const grava = (img, o, rgb, a) => { // cor pré-multiplicada pelo alfa
    const a8 = Math.round(Math.min(1, Math.max(0, a)) * 255);
    for (let c = 0; c < 3; c++) img[o + c] = Math.min(a8, Math.round(Math.min(255, Math.max(0, rgb[c])) * a8 / 255));
    img[o + 3] = a8;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, o = (LINHA0 + y) * TAM + x;
    // a água escurece e esfria o piso; o halo é piso úmido, só um pouco mais escuro.
    // O alfa também é a máscara do reflexo (waterMaterial em engine.js): ~0.4 na água e ~0.15 no halo;
    // o envMapIntensity 3 de scenes.js compensa. Subir o alfa escurece o piso, não aumenta só o reflexo.
    const aA = 0.40 * agua[i], aH = 0.15 * halo[i];
    const alfa = aA + aH * (1 - aA);
    const rgb = [0, 1, 2].map((c) => (COR_AGUA[c] * aA + COR_HALO[c] * aH * (1 - aA)) / Math.max(alfa, 1e-4));
    grava(cor, o * 4, rgb, alfa);
    const n = anel[i];
    grava(risco, o * 4, rgb.map((v, c) => v * (1 - n) + VERMELHO[c] * n), Math.max(alfa, n));

    const gx = (altura[y * W + Math.min(W - 1, x + 1)] - altura[y * W + Math.max(0, x - 1)]) / (x > 0 && x < W - 1 ? 2 : 1);
    const gy = (altura[Math.min(H - 1, y + 1) * W + x] - altura[Math.max(0, y - 1) * W + x]) / (y > 0 && y < H - 1 ? 2 : 1);
    const nx = -gx * 6, ny = -gy * 6, len = Math.hypot(nx, ny, 1);
    normal.set([nx / len, ny / len, 1 / len].map((v) => Math.round((v * 0.5 + 0.5) * 255)), o * 3);
  }
  return { cor, risco, normal };
}

function conferir({ cor, risco, normal }) {
  const alfa = (img, y, x) => img[(y * TAM + x) * 4 + 3];
  const contar = (img) => { let n = 0; for (let i = 3; i < img.length; i += 4) if (img[i] > 250) n++; return n; };
  for (const img of [cor, risco]) {
    let maximo = 0;
    for (let y = 0; y < TAM; y++) for (let x = 0; x < TAM; x++) {
      const a = alfa(img, y, x), o = (y * TAM + x) * 4;
      if (y < LINHA0 && a) erro('conferir: nada pode ficar fora da faixa que o plano usa');
      if ((x < 2 || x >= TAM - 2 || y >= TAM - 2) && a) erro('conferir: a poça encosta na borda da imagem (o RepeatWrapping vazaria do outro lado)');
      if (img[o] > a || img[o + 1] > a || img[o + 2] > a) erro('conferir: a cor precisa estar pré-multiplicada (r, g, b ≤ a)');
      maximo = Math.max(maximo, a);
    }
    if (maximo <= 100) erro('conferir: poça vazia');
  }
  if (contar(risco) <= contar(cor)) erro('conferir: contorno do risco não apareceu');
  for (let i = 0; i < normal.length; i += 3) {
    const len = Math.hypot(normal[i] / 127.5 - 1, normal[i + 1] / 127.5 - 1, normal[i + 2] / 127.5 - 1);
    if (Math.abs(len - 1) > 0.03) erro('conferir: normal map fora do comprimento 1');
  }
}

// CRC32 do PNG feito aqui: zlib.crc32 só existe a partir do Node 22.2, e o projeto aceita Node 18+
const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABELA_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** PNG de 8 bits (canais 3 = RGB, 4 = RGBA), sem filtro por linha. */
function escreverPng(caminho, largura, altura, canais, dados) {
  const bloco = (tipo, conteudo) => {
    const tam = Buffer.alloc(4), crc = Buffer.alloc(4), corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), conteudo]);
    tam.writeUInt32BE(conteudo.length);
    crc.writeUInt32BE(crc32(corpo));
    return Buffer.concat([tam, corpo, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; ihdr[9] = canais === 4 ? 6 : 2; // profundidade 8, RGBA ou RGB
  const linha = largura * canais, cru = Buffer.alloc((linha + 1) * altura);
  for (let y = 0; y < altura; y++) Buffer.from(dados.buffer, dados.byteOffset + y * linha, linha).copy(cru, y * (linha + 1) + 1);
  fs.writeFileSync(caminho, Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', ihdr), bloco('IDAT', zlib.deflateSync(cru, { level: 9 })), bloco('IEND', Buffer.alloc(0))
  ]));
}

function main() {
  const a = argumentos(process.argv.slice(2));
  const t = gerar(a.semente, a.ondulacao, a.gotas);
  conferir(t);
  fs.mkdirSync(a.saida, { recursive: true });
  escreverPng(path.join(a.saida, 'piso-molhado.png'), TAM, TAM, 4, t.cor);
  escreverPng(path.join(a.saida, 'piso-molhado-risco.png'), TAM, TAM, 4, t.risco);
  escreverPng(path.join(a.saida, 'piso-molhado-normal.png'), TAM, TAM, 3, t.normal);
  console.log('texturas geradas em', path.resolve(a.saida));
}

main();
