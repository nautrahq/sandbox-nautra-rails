import { copyFile } from 'node:fs/promises';
import { defineConfig } from 'vite';
import { name } from './package.json';
import words from './page.json';

export default defineConfig({
  // The application in the image is mounted under this path too: see image/.
  base: `/${name}/`,
  worker: { format: 'es' },
  build: { target: 'es2022' },
  // GitHub Pages answers unknown paths with 404.html: a link into the application starts it.
  plugins: [{ name: 'words', transformIndexHtml: { order: 'pre', handler: html => html.replace(/%([A-Z]+)%/g, (_, key) => words[key]) } }, { name: 'deep-links', apply: 'build', closeBundle: () => copyFile('dist/index.html', 'dist/404.html') }]
});
