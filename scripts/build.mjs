// a11y-denetci.html (claude.ai artifact kaynağı) → public/index.html (Cloudflare Pages için tam HTML belgesi)
// Kullanım: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'a11y-denetci.html'), 'utf8');

const styleEnd = src.indexOf('</style>');
if (styleEnd < 0) throw new Error('a11y-denetci.html içinde <style> bloğu bulunamadı');
const headPart = src.slice(0, styleEnd + '</style>'.length)
  .replace(/<meta name="claude:[^>]*>\s*/g, '');
const bodyPart = src.slice(styleEnd + '</style>'.length).trim();

const description = 'Web sayfalarındaki WCAG 2.1 AA erişilebilirlik ihlallerini (kontrast, alt metin, etiket) tespit eden, düzelten ve yeniden tarayarak doğrulayan denetçi.';

const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="${description}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
${headPart}
</head>
<body>
${bodyPart}
</body>
</html>
`;

mkdirSync(join(root, 'public'), { recursive: true });
writeFileSync(join(root, 'public', 'index.html'), html);
console.log(`public/index.html yazıldı (${Math.round(html.length / 1024)} KB)`);
