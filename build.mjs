// Dosyalar değişince çalıştır: sw.js içindeki dosya listesini ve sürümü günceller.  node build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
const files = ['index.html', 'app.js', 'parse.js', 'store.js', 'sync.js', 'stats.js', 'text.js', 'defter.js', 'gonder.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  ...['lib', 'fonts'].flatMap(d => readdirSync(d).filter(f => /\.(js|css|woff2)$/.test(f)).sort().map(f => `${d}/${f}`))];
const h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(f));
let sw = readFileSync('sw.js', 'utf8'); h.update(sw.split('const HASH = ')[1].split('\n').slice(1).join('\n'));
const HASH = Object.fromEntries(['./', ...files].map(f => [f, createHash('sha256').update(readFileSync(f === './' ? 'index.html' : f)).digest('hex').slice(0, 12)]));
const v = 'okuyucu-' + h.digest('hex').slice(0, 10);
const out = sw.replace(/const VERSION = .*/, `const VERSION = '${v}';`).replace(/const FILES = .*/, `const FILES = ${JSON.stringify(['./', ...files])};`).replace(/const HASH = .*/, `const HASH = ${JSON.stringify(HASH)};`);
if (process.argv.includes('--check')) { if (out !== sw) { console.error('sw.js güncel değil: node build.mjs çalıştır'); process.exit(1); } console.log('sw.js güncel'); }
else { writeFileSync('sw.js', out); console.log(v, files.length, 'dosya'); }
