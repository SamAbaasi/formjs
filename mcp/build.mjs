// One file that runs with Node alone: node build.mjs [folder]. Needs `npm ci` here and in the folder above.
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const { build } = createRequire(join(root, 'package.json'))('esbuild');
const out = resolve(process.argv[2] || join(here, 'dist'));
mkdirSync(out, { recursive: true });

const { metafile } = await build({
  entryPoints: [join(here, 'src/stdio.ts')],
  outfile: join(out, 'formjs-field-guide.mjs'),
  bundle: true, format: 'esm', platform: 'node', target: 'node20', metafile: true, logLevel: 'warning', legalComments: 'none',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);\n// Form.js Field Guide, MCP server. MIT. The licences of the packages in this file: licenses.txt next to it." }
});

// the licences of everything that went in
const packages = new Map();
for (const file of Object.keys(metafile.inputs)) {
  const m = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  if (m) packages.set(resolve(m[1]), null);
}
const parts = [...packages.keys()].sort().map((dir) => {
  const p = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const file = readdirSync(dir).find((n) => /^licen[cs]e/i.test(n));
  return `${p.name} ${p.version} (${p.license})\n\n${file ? readFileSync(join(dir, file), 'utf8').trim() : 'No licence file in the package.'}\n`;
});
writeFileSync(join(out, 'licenses.txt'), `Form.js Field Guide\n\n${readFileSync(join(root, 'LICENSE'), 'utf8').trim()}\n\n${'-'.repeat(60)}\n\n${parts.join(`\n${'-'.repeat(60)}\n\n`)}`);
if (!existsSync(join(out, 'formjs-field-guide.mjs'))) process.exit(1);
console.log(`mcp: ${Math.round(readFileSync(join(out, 'formjs-field-guide.mjs')).length / 1024)} kB, ${packages.size} packages`);
