#!/usr/bin/env node
/*
 * Copia OrbitControls e TransformControls do three.js (o mesmo usado pelo A-Frame)
 * para public/vendor/three-addons/ e gera um "three.js" que reexporta o THREE global
 * do A-Frame, para os modulos ES funcionarem sem bundler (import map no editor.html).
 * Tambem copia o decodificador Meshopt (modelos .glb comprimidos com EXT_meshopt_compression)
 * para public/vendor/meshopt_decoder.js, como script comum que define window.MeshoptDecoder.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'controls');
const OUT = path.join(ROOT, 'public', 'vendor', 'three-addons');
fs.mkdirSync(OUT, { recursive: true });

const names = new Set();
for (const f of ['OrbitControls.js', 'TransformControls.js']) {
  const txt = fs.readFileSync(path.join(SRC, f), 'utf8');
  const m = txt.match(/import\s*\{([^}]*)\}\s*from\s*'three'/);
  if (m) m[1].split(',').map((s) => s.trim()).filter(Boolean).forEach((n) => names.add(n));
  fs.writeFileSync(path.join(OUT, f), txt);
}
const shim = '/* Gerado por tools/vendor-addons.js: reexporta o THREE do A-Frame */\n' +
  'const T = window.THREE;\nexport default T;\n' +
  [...names].sort().map((n) => `export const ${n} = T.${n};`).join('\n') + '\n';
fs.writeFileSync(path.join(OUT, 'three.js'), shim);
console.log('three-addons: ' + [...names].length + ' simbolos reexportados');

// Meshopt: o modulo ES do three vira script comum (o engine.js e o app nao usam modulos)
const meshopt = fs.readFileSync(path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'meshopt_decoder.module.js'), 'utf8');
if (!/export \{ MeshoptDecoder \};\s*$/.test(meshopt)) throw new Error('meshopt_decoder.module.js mudou: revise a conversao');
fs.writeFileSync(path.join(ROOT, 'public', 'vendor', 'meshopt_decoder.js'),
  '/* Gerado por tools/vendor-addons.js a partir de three/examples/jsm/libs/meshopt_decoder.module.js */\n' +
  meshopt.replace(/export \{ MeshoptDecoder \};\s*$/, 'window.MeshoptDecoder = MeshoptDecoder;\n'));
console.log('meshopt_decoder.js: copiado');
