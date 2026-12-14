#!/usr/bin/env node
/*
 * Marca o build da Vercel como homologacao (issues #25 e #36): faixa "HOMOLOGAÇÃO" no app, manifest com
 * outro nome e cor e icone ambar, para o app instalado nao se confundir com o de producao. Roda so no build da Vercel,
 * antes de tools/pwa.js; o GitHub Pages (producao) nunca roda este script.
 *
 * Uso (so na Vercel): node tools/homolog.js
 */
const fs = require('fs');
const path = require('path');

// Altera arquivos versionados: fora da Vercel, sujaria a arvore e poderia ir para a main.
if (!process.env.VERCEL) throw new Error('tools/homolog.js so roda no build da Vercel (variavel VERCEL ausente)');

const PUBLIC = path.resolve(__dirname, '..', 'public');
const COR = '#ECA400'; // Amber, a cor do icone da homologacao
const TEXTO = '#3d4973'; // Dusk Blue: texto sobre Amber (DESIGN.md, regra Âmbar Grande)

// Busca por regex, nao por texto exato: mudar a cor ou o titulo do app nao quebra este build (ADR 0006)
function trocar(arquivo, de, para) {
  const p = path.join(PUBLIC, arquivo);
  const texto = fs.readFileSync(p, 'utf8');
  if (!de.test(texto)) throw new Error(arquivo + ': trecho nao encontrado: ' + de);
  fs.writeFileSync(p, texto.replace(de, para));
}

const manifestPath = path.join(PUBLIC, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
manifest.name += ' (Homologação)';
manifest.short_name = 'Previne HML';
manifest.theme_color = COR;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');

// Icones ficam fora de public/ para o pre-cache da producao nunca os levar; aqui sobrescrevem os de producao
const ICONES = path.resolve(__dirname, '..', 'docs', 'identidade', 'homologacao');
for (const f of ['icone-192.png', 'icone-512.png', 'icone-maskable-512.png']) {
  fs.copyFileSync(path.join(ICONES, f), path.join(PUBLIC, 'assets', 'marca', f));
}

// pointer-events: none para a faixa nunca roubar toque da cena nem dos botoes
const faixa = '<div style="position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:99999;' +
  'pointer-events:none;background:' + COR + ';color:' + TEXTO + ';font:bold 12px/1 sans-serif;padding:4px 10px;' +
  'border-radius:0 0 6px 6px;letter-spacing:1px">HOMOLOGAÇÃO</div>\n</body>';
trocar('index.html', /<\/body>/, faixa);
trocar('index.html', /<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="' + COR + '">');
trocar('index.html', /<title>([^<]*)<\/title>/, '<title>Homologação · $1</title>');

console.log('homologacao: faixa e icones no index.html e manifest "' + manifest.short_name + '"');
