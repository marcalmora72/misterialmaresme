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
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await readFile(src('styles.css'), 'utf8');
const template = await readFile(src('index.html'), 'utf8');

const html = template
  .replace('/*__STYLES__*/', () => css)
  .replace('/*__SCRIPT__*/', () => js);

await mkdir(path.join(root, 'dist'), { recursive: true });
await writeFile(path.join(root, 'dist', 'index.html'), html);
console.log(`dist/index.html — ${(html.length / 1024).toFixed(0)} KB`);
