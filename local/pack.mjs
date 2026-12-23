// node local/pack.mjs <folder with Node's archives> → local/out: what people download.
//   formjs-field-guide-local.tgz        for "npx -y <address>"; needs Node on the computer
//   formjs-field-guide-<system>.zip     with Node inside; opened with a double click
//   node local/pack.mjs --trial        a ZIP for this computer, with the Node that is installed here; only to try it out
// Node's files come from https://nodejs.org/dist and are used only when their SHA-256 is the one written here.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const NODE = 'v24.24.0';
export const SYSTEMS = {
  'mac-apple-silicon': { archive: `node-${NODE}-darwin-arm64.tar.gz`, sha256: 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14' },
  'mac-intel': { archive: `node-${NODE}-darwin-x64.tar.gz`, sha256: '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272' },
  windows: { archive: `node-${NODE}-win-x64.zip`, sha256: '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc' }
};

const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, 'dist');
const out = join(here, 'out');
const own = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] });

const MAC = `#!/bin/sh
# Starts the Form.js Field Guide on this computer. Close this window to stop it.
# This file only runs start.mjs with the Node that lies beside it.
cd "$(dirname "$0")" || exit 1
exec ./node start.mjs "$@"
`;
const WINDOWS = `@echo off
rem Starts the Form.js Field Guide on this computer. Close this window to stop it.
rem This file only runs start.mjs with the Node that lies beside it.
title Form.js Field Guide
cd /d "%~dp0"
if not exist node.exe (
  echo.
  echo   Take the whole folder out of the ZIP file first. Then start this file again.
  echo.
  pause
  exit /b 1
)
node.exe start.mjs %*
if errorlevel 1 pause
`;
const readMe = (windows) => `Form.js Field Guide ${own.version}, on your own computer

START
${windows
  ? `Double-click "Start Field Guide.cmd". When Windows warns that it does not know the publisher:
"More info", then "Run anyway".`
  : `Double-click "Start Field Guide.command". macOS stops it the first time, because this small
project has no paid signature from Apple. Close that message. Then
  macOS 15 or newer:  open System Settings, "Privacy & Security", scroll down, "Open Anyway".
                      macOS asks once more: confirm it.
  macOS 14 or older:  hold Control and click the file, "Open", and "Open" in the next message.`}
A window opens that shows the address, and the guide opens in your browser.

STOP       Close that window.
REMOVE     Delete this folder, and the folder .config/formjs-field-guide in your user folder.

WHAT IS IN HERE
  ${windows ? 'Start Field Guide.cmd    ' : 'Start Field Guide.command'}  a few lines; open it with a text editor and look
  ${windows ? 'node.exe                 ' : 'node                     '}  Node ${NODE} as it comes from nodejs.org
  start.mjs                  the program
  site                       the pages of the guide
  licenses.txt, node-license.txt

WHAT IT DOES
It shows the guide at 127.0.0.1, an address that only this computer can reach. When you choose
"Continue with ChatGPT", you sign in on the page of OpenAI, and your questions go to OpenAI from
this computer. Nothing goes to the people who made this guide.

The source, what is sent, and how to check that these files were built from it:
https://samabaasi.github.io/formjs/docs/chatgpt
`;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const trial = process.argv[2] === '--trial';
  const archives = resolve(process.argv[2] || join(here, 'node'));
  for (const f of ['start.mjs', 'site/index.html', 'licenses.txt']) if (!existsSync(join(dist, f))) throw new Error(`local/dist/${f} is missing: node local/build.mjs`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'fg-pack-'));
  const tell = (name) => console.log(`${name}  ${(statSync(join(out, name)).size / 1e6).toFixed(1)} MB`);

  const pack = join(work, 'package');
  cpSync(dist, pack, { recursive: true });
  cpSync(join(here, 'README.md'), join(pack, 'README.md'));
  const { private: _, ...about } = own;
  writeFileSync(join(pack, 'package.json'), JSON.stringify({ ...about, homepage: 'https://samabaasi.github.io/formjs/docs/chatgpt', repository: { type: 'git', url: 'https://github.com/SamAbaasi/formjs', directory: 'local' }, bin: { [own.name]: 'start.mjs' } }, null, 2) + '\n');
  run('npm', ['pack', '--silent', '--pack-destination', work], pack);
  renameSync(join(work, `${own.name}-${own.version}.tgz`), join(out, `${own.name}.tgz`));
  tell(`${own.name}.tgz`);

  for (const [system, { archive, sha256 }] of trial ? [['trial', {}]] : Object.entries(SYSTEMS)) {
    const windows = trial ? process.platform === 'win32' : system === 'windows';
    const top = `Form.js Field Guide ${own.version}`;
    const dir = join(work, system, top);
    cpSync(dist, dir, { recursive: true });
    if (trial) cpSync(process.execPath, join(dir, windows ? 'node.exe' : 'node'), { dereference: true });
    else {
      const from = join(archives, archive);
      const got = createHash('sha256').update(readFileSync(from)).digest('hex');
      if (got !== sha256) throw new Error(`${archive} is not the file it should be (SHA-256 ${got})`);
      const base = archive.replace(/\.(tar\.gz|zip)$/, ''), taken = join(work, `${system}-node`);
      mkdirSync(taken);
      if (windows) run('unzip', ['-q', from, `${base}/node.exe`, `${base}/LICENSE`, '-d', taken]);
      else run('tar', ['-xzf', from, '-C', taken, `${base}/bin/node`, `${base}/LICENSE`]);
      cpSync(join(taken, base, windows ? 'node.exe' : 'bin/node'), join(dir, windows ? 'node.exe' : 'node'));
      cpSync(join(taken, base, 'LICENSE'), join(dir, 'node-license.txt'));
    }
    const start = join(dir, windows ? 'Start Field Guide.cmd' : 'Start Field Guide.command');
    writeFileSync(start, windows ? WINDOWS.replace(/\n/g, '\r\n') : MAC);
    writeFileSync(join(dir, 'READ ME.txt'), windows ? readMe(true).replace(/\n/g, '\r\n') : readMe(false));
    if (!windows) { chmodSync(start, 0o755); chmodSync(join(dir, 'node'), 0o755); }
    const name = `formjs-field-guide-${system}.zip`;
    run('zip', ['-q', '-r', '-X', join(out, name), top], join(work, system));
    tell(name);
  }
  rmSync(work, { recursive: true, force: true });
}
