// node build.mjs [folder]. Needs `npm ci` here and in the folder above. Writes the same server in three wrappings:
//   formjs-field-guide.mjs   one file that runs with Node alone
//   formjs-field-guide.tgz   a package for `npx -y <address of the file>`
//   formjs-field-guide.mcpb  an extension for Claude Desktop (a zip with a manifest)
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

const server = join(out, 'formjs-field-guide.mjs');
const own = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'fg-mcp-'));
const folder = (name) => { const dir = join(work, name); mkdirSync(dir, { recursive: true }); return dir; };
const json = (value) => JSON.stringify(value, null, 2) + '\n';
const about = { name: 'formjs-field-guide', version: own.version, description: own.description, license: own.license, homepage: 'https://samabaasi.github.io/formjs/agents' };
const repository = { type: 'git', url: 'https://github.com/SamAbaasi/formjs' };

// the package
const pack = folder('package');
copyFileSync(server, join(pack, 'formjs-field-guide.mjs'));
copyFileSync(join(out, 'licenses.txt'), join(pack, 'licenses.txt'));
copyFileSync(join(here, 'README.md'), join(pack, 'README.md'));
writeFileSync(join(pack, 'package.json'), json({ ...about, repository, type: 'module', engines: own.engines, bin: { 'formjs-field-guide': 'formjs-field-guide.mjs' } }));
execFileSync('npm', ['pack', '--silent', '--pack-destination', work], { cwd: pack, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' });
rmSync(join(out, 'formjs-field-guide.tgz'), { force: true });
renameSync(join(work, `${about.name}-${about.version}.tgz`), join(out, 'formjs-field-guide.tgz'));

// the extension: its manifest names the tools the server really has
const tools = await toolsOf(server);
const ext = folder('extension');
mkdirSync(join(ext, 'server'));
copyFileSync(server, join(ext, 'server', 'index.mjs'));
copyFileSync(join(out, 'licenses.txt'), join(ext, 'licenses.txt'));
copyFileSync(join(here, 'icon.png'), join(ext, 'icon.png'));
writeFileSync(join(ext, 'manifest.json'), json({
  manifest_version: '0.3', ...about, display_name: 'Form.js Field Guide', repository, documentation: about.homepage, support: `${repository.url}/issues`,
  long_description: 'Checks Form.js forms and FEEL rules, explains why a field is hidden or locked, and searches the Form.js Field Guide. It runs on your computer: the forms you give it are not sent to the site and not stored. Only the pages of the guide are read from the web.',
  author: { name: 'Sami', url: 'https://github.com/SamAbaasi' }, icon: 'icon.png',
  server: { type: 'node', entry_point: 'server/index.mjs', mcp_config: { command: 'node', args: ['${__dirname}/server/index.mjs'] } },
  tools: tools.map((t) => ({ name: t.name, description: t.title || t.name })), keywords: ['form-js', 'bpmn-io', 'camunda', 'feel'],
  compatibility: { platforms: ['darwin', 'win32', 'linux'], runtimes: { node: own.engines.node } }
}));
const bundle = join(out, 'formjs-field-guide.mcpb');
rmSync(bundle, { force: true });
execFileSync('zip', ['-q', '-X', '-r', bundle, 'manifest.json', 'icon.png', 'licenses.txt', 'server'], { cwd: ext, stdio: 'inherit' });
rmSync(work, { recursive: true, force: true });

const kB = (name) => `${name} ${Math.round(statSync(join(out, name)).size / 1024)} kB`;
console.log(`mcp ${own.version}: ${['formjs-field-guide.mjs', 'formjs-field-guide.tgz', 'formjs-field-guide.mcpb'].map(kB).join(', ')}, ${tools.length} tools, ${packages.size} packages`);

/** Starts the server, asks for its tools and stops it. */
function toolsOf(file) {
  return new Promise((done, failed) => {
    const child = spawn(process.execPath, [file], { stdio: ['pipe', 'pipe', 'inherit'] });
    const late = setTimeout(() => { child.kill(); failed(new Error('The server did not answer in 20 seconds.')); }, 20_000);
    const send = (m) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
    let seen = '';
    child.stdout.on('data', (d) => {
      seen += d;
      for (let end = seen.indexOf('\n'); end >= 0; end = seen.indexOf('\n')) {
        const m = JSON.parse(seen.slice(0, end));
        seen = seen.slice(end + 1);
        if (m.id === 1) { send({ method: 'notifications/initialized' }); send({ id: 2, method: 'tools/list' }); }
        if (m.id === 2) { clearTimeout(late); child.kill(); done(m.result.tools); }
      }
    });
    child.on('error', failed);
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'build', version: '1' } } });
  });
}
