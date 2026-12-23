// node local/build.mjs → local/dist: start.mjs (runs with Node alone), site/ (the built guide) and licenses.txt.
// Needs `npm ci` here and in mcp. "program" or "site" as an argument builds only that part.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(here, 'dist');
const { build } = createRequire(join(root, 'package.json'))('esbuild');
const only = process.argv[2];
mkdirSync(out, { recursive: true });
if (only !== 'site') {
  const { metafile } = await build({
    entryPoints: [join(here, 'start.mjs')], outfile: join(out, 'start.mjs'), bundle: true, format: 'esm', platform: 'node', target: 'node20', metafile: true, logLevel: 'warning', legalComments: 'none', absWorkingDir: root,
    nodePaths: [join(root, 'mcp/node_modules')],
    banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);\n// Form.js Field Guide on your computer. MIT. Source: https://github.com/SamAbaasi/formjs/tree/main/local" }
  });
  // the licences of everything that is in the program or in the site
  const packages = new Set(Object.keys(metafile.inputs).map((f) => f.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean).map((d) => realpathSync(join(root, d))));
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')).packages;
  for (const [at, p] of Object.entries(lock)) if (at.startsWith('node_modules/') && !p.dev && !p.devOptional && existsSync(join(root, at, 'package.json'))) packages.add(realpathSync(join(root, at)));
  const parts = [...packages].map((dir) => {
    const p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const file = readdirSync(dir).find((n) => /^(licen[cs]e|copying)/i.test(n));
    return `${p.name} ${p.version} (${typeof p.license === 'string' ? p.license : 'see below'})\n\n${file ? readFileSync(join(dir, file), 'utf8').trim() : 'No licence file in the package.'}\n`;
  }).sort();
  const line = `\n${'-'.repeat(60)}\n\n`;
  writeFileSync(join(out, 'licenses.txt'), `Form.js Field Guide\n\n${[readFileSync(join(root, 'LICENSE'), 'utf8').trim() + '\n', ...new Set(parts)].join(line)}`);
}
if (only !== 'program') {
  rmSync(join(out, 'site'), { recursive: true, force: true });
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', join(out, 'site'), '--logLevel', 'warn'], { cwd: root, stdio: 'inherit', env: { ...process.env, BASE_PATH: '/' } });
  // of the films only the one about Ask comes along; the others would triple the download
  for (const f of readdirSync(join(out, 'site/video'))) if (!f.startsWith('say-the-rule.')) rmSync(join(out, 'site/video', f));
}
