// Compila el joc en UN SOL fitxer HTML autònom (dist/index.html): Three.js + codi + estils.
// Es pot obrir directament al navegador (doble clic) o publicar com a pàgina web.
// Ús: npm run build

import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => path.join(root, 'src', p);

const result = await build({
  entryPoints: [src('main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['es2020'],
  write: false,
  legalComments: 'none',
  logLevel: 'warning',
  loader: { '.webp': 'dataurl', '.png': 'dataurl' },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
// Les imatges referenciades com url(assets/…) als estils s'incrusten en base64 (un sol fitxer).
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
let css = await readFile(src('styles.css'), 'utf8');
for (const [m, file] of [...css.matchAll(/url\(assets\/([\w.-]+)\)/g)]) {
  const data = await readFile(src('assets/' + file));
  css = css.replaceAll(m, `url(data:${MIME[file.split('.').pop()]};base64,${data.toString('base64')})`);
}
const template = await readFile(src('index.html'), 'utf8');

const html = template
  .replace('/*__STYLES__*/', () => css)
  .replace('/*__SCRIPT__*/', () => js);

await mkdir(path.join(root, 'dist'), { recursive: true });
await writeFile(path.join(root, 'dist', 'index.html'), html);
console.log(`dist/index.html — ${(html.length / 1024).toFixed(0)} KB`);
