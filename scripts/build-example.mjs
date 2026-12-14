// Bundles examples/pipeline-console into examples/pipeline-console/dist, a static page.
import { build } from 'esbuild';
import { cpSync, mkdirSync } from 'fs';

const dir = 'examples/pipeline-console';
mkdirSync(`${dir}/dist`, { recursive: true });
await build({
  entryPoints: [`${dir}/main.tsx`],
  bundle: true,
  outfile: `${dir}/dist/main.js`,
  jsx: 'automatic',
  // The package ships ds-* classes as global CSS; keep esbuild from scoping them.
  loader: { '.module.css': 'global-css' },
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
});
cpSync(`${dir}/index.html`, `${dir}/dist/index.html`);
cpSync('src/styles', `${dir}/dist/styles`, { recursive: true });
console.log(`Example built: ${dir}/dist/index.html`);
