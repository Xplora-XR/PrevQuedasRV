#!/usr/bin/env node
/*
 * Atualiza a lista de pre-cache e a versao do service worker (public/sw.js).
 * Entra tudo de public/ que o App do visitante usa; ficam de fora os ambientes e o editor.
 * Rode depois de mexer em qualquer arquivo do app ou de assets/ (o workflow do Pages roda sozinho).
 *
 * Uso: node tools/pwa.js
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUBLIC = path.resolve(__dirname, '..', 'public');
const SW = path.join(PUBLIC, 'sw.js');
const FORA = ['ambientes/', 'editor.html', 'js/editor.js', 'css/editor.css', 'vendor/three-addons/', 'sw.js'];

function listar(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? listar(p) : [path.relative(PUBLIC, p).split(path.sep).join('/')];
  });
}

const arquivos = listar(PUBLIC).filter((f) => !FORA.some((x) => f === x || f.startsWith(x))).sort();
const hash = crypto.createHash('sha256');
for (const f of arquivos) hash.update(f + '\0').update(fs.readFileSync(path.join(PUBLIC, f)));
const versao = hash.digest('hex').slice(0, 12);

const bloco = '// pwa:inicio (gerado, nao edite a mao)\n' +
  'const VERSAO = ' + JSON.stringify(versao) + ';\n' +
  'const ARQUIVOS = ' + JSON.stringify(arquivos, null, 1) + ';\n' +
  '// pwa:fim';
const sw = fs.readFileSync(SW, 'utf8');
const novo = sw.replace(/\/\/ pwa:inicio[\s\S]*?\/\/ pwa:fim/, bloco);
if (novo === sw && !sw.includes(versao)) throw new Error('marcadores pwa:inicio/pwa:fim nao encontrados em sw.js');
fs.writeFileSync(SW, novo);
console.log('sw.js: versao ' + versao + ', ' + arquivos.length + ' arquivos');
