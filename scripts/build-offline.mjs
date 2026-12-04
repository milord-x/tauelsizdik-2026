import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const output = resolve(root, 'docs/index.html');
const types = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const assetCache = new Map();

async function inlineAssets(source) {
  const paths = [...new Set(source.match(/\.\/assets\/[\w.-]+/g) || [])];
  for (const path of paths) {
    if (!assetCache.has(path)) {
      const type = types[extname(path)];
      if (!type) throw new Error(`Unsupported embedded asset: ${path}`);
      assetCache.set(path, `data:${type};base64,${(await readFile(resolve(dist, path))).toString('base64')}`);
    }
    source = source.split(path).join(assetCache.get(path));
  }
  return source;
}

function classicSource(source) {
  return source
    .replace(/^import\s+[^\n]+;\s*\n/gm, '')
    .replace(/^export\s+(?=(?:const|let|var|function|class)\b)/gm, '');
}

let html = await readFile(resolve(dist, 'index.html'), 'utf8');
const css = await inlineAssets(await readFile(resolve(dist, 'styles.css'), 'utf8'));
const modules = await Promise.all(['questions.js', 'state.js', 'app.js'].map(async file => {
  const source = await readFile(resolve(dist, file), 'utf8');
  return `\n// ${file}\n${classicSource(source)}`;
}));
const script = `(() => {\n'use strict';\n${await inlineAssets(modules.join('\n'))}\n})();`;
new Script(script, { filename: 'tauelsizdik-offline.js' });

if (!html.includes('<link rel="stylesheet" href="./styles.css">') || !html.includes('<script type="module" src="./app.js"></script>')) {
  throw new Error('The source entry tags changed; update the offline builder.');
}
html = html
  .replace('<link rel="stylesheet" href="./styles.css">', () => `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="./app.js"></script>', () => `<script>\n${script.replace(/<\/script/gi, '<\\/script')}\n</script>`);
html = await inlineAssets(html);
const fontLicence = await readFile(resolve(dist, 'assets/golostext-OFL.txt'), 'utf8');
html = html.replace('</head>', () => `<!--\nGolos Text font licence (SIL OFL 1.1):\n${fontLicence.replace(/--/g, '—')}\n-->\n</head>`);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, html);
console.log(`Built docs/index.html: ${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MiB, ${assetCache.size} embedded assets.`);
