'use strict';
/*
 * Ler e gravar PNG de 8 bits em Node puro, sem dependências (usado por gerar-poca.js e gerar-tapete.js).
 */
const fs = require('fs');
const zlib = require('zlib');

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

/** Lê PNG de 8 bits RGB ou RGBA, sem entrelaçamento. Devolve { largura, altura, rgba } (sempre RGBA). */
function lerPng(caminho) {
  const b = fs.readFileSync(caminho);
  let pos = 8, ihdr = null;
  const idat = [];
  while (pos < b.length) {
    const tam = b.readUInt32BE(pos), tipo = b.toString('ascii', pos + 4, pos + 8), dados = b.subarray(pos + 8, pos + 8 + tam);
    if (tipo === 'IHDR') ihdr = dados;
    else if (tipo === 'IDAT') idat.push(dados);
    pos += 12 + tam;
  }
  const largura = ihdr.readUInt32BE(0), altura = ihdr.readUInt32BE(4), prof = ihdr[8], tipoCor = ihdr[9];
  if (prof !== 8 || (tipoCor !== 2 && tipoCor !== 6) || ihdr[12] !== 0) throw new Error(caminho + ': só PNG de 8 bits RGB/RGBA sem entrelaçamento');
  const canais = tipoCor === 6 ? 4 : 3, linha = largura * canais;
  const cru = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(linha * altura);
  for (let y = 0; y < altura; y++) {
    const filtro = cru[y * (linha + 1)], src = y * (linha + 1) + 1, dst = y * linha;
    for (let x = 0; x < linha; x++) {
      const a = x >= canais ? px[dst + x - canais] : 0, c = y && x >= canais ? px[dst - linha + x - canais] : 0;
      const up = y ? px[dst - linha + x] : 0;
      let p = 0;
      if (filtro === 1) p = a;
      else if (filtro === 2) p = up;
      else if (filtro === 3) p = (a + up) >> 1;
      else if (filtro === 4) { const e = a + up - c, pa = Math.abs(e - a), pb = Math.abs(e - up), pc = Math.abs(e - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[dst + x] = (cru[src + x] + p) & 0xff;
    }
  }
  const rgba = new Uint8Array(largura * altura * 4);
  for (let i = 0; i < largura * altura; i++) {
    for (let k = 0; k < 3; k++) rgba[i * 4 + k] = px[i * canais + k];
    rgba[i * 4 + 3] = canais === 4 ? px[i * canais + 3] : 255;
  }
  return { largura, altura, rgba };
}

module.exports = { escreverPng, lerPng };
