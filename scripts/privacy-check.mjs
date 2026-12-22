// Privacy gate: no company, product, operator or person name from the original project may
// appear in the public site, its samples or its docs.
// The private names are NEVER stored here: scripts/privacy-hashes.json holds only SHA-256
// hashes of normalised terms. We hash every 1–10 word n-gram of each file and compare.
// To refresh the hashes locally:  node scripts/privacy-check.mjs --hash <private-terms.json>
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const hashFile = join(root, 'scripts', 'privacy-hashes.json');
const norm = (s) => s.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const sha = (s) => createHash('sha256').update(s).digest('hex');

if (process.argv[2] === '--hash') {
  const src = JSON.parse(readFileSync(process.argv[3], 'utf8'));
  const terms = new Set();
  // single common English words (from the system word list) are never private on their own
  const dict = existsSync('/usr/share/dict/words') ? new Set(readFileSync('/usr/share/dict/words', 'utf8').toLowerCase().split('\n')) : new Set();
  const COMMON = new Set(['lab', 'keys', 'groups', 'search', 'emails', 'users', 'team', 'teams', 'group', 'form', 'forms', 'field', 'fields', 'request', 'requests', 'status', 'service']);
  const isCommon = (w) => w.length === 1 && (COMMON.has(w[0]) || dict.has(w[0]) || dict.has(w[0].replace(/e?s$/, '')));
  const addOne = (t, force = false) => { const w = norm(String(t)); if (w.length && w.length <= 10 && w.join(' ').length >= 3 && (force || !isCommon(w))) terms.add(w.join(' ')); };
  // long entries often list several names ("A / B (C)"): hash each piece separately
  const add = (t) => { addOne(t); String(t).split(/[\/,;|()\[\]]|\s+(?:or|and|و)\s+/u).forEach((piece) => addOne(piece)); };
  const visit = (v) => {
    if (typeof v === 'string') add(v);
    else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === 'object') {
      if ('sensitive' in v && !v.sensitive) return;
      for (const k of ['original', 'from', 'term', 'name']) if (typeof v[k] === 'string') add(v[k]);
      if (v.terms) visit(v.terms);
    }
  };
  visit(Array.isArray(src) ? src : (src.entries || src.terms || src));
  // ordinary phrases and public source keys that must never be blocked
  const allow = new Set(['option values', 'phone numbers', 'updated by', 'auth', 'predefined api id', 'hierarchical category id', ...(process.env.PRIVACY_ALLOW || '').split(',').map((s) => norm(s).join(' ')).filter(Boolean)]);
  const extra = (process.env.PRIVACY_EXTRA || '').split(',').map((s) => s.trim()).filter(Boolean);
  extra.forEach((t) => addOne(t, true));
  for (const a of allow) terms.delete(a);
  writeFileSync(hashFile, JSON.stringify({ note: 'SHA-256 of normalised private terms; plain terms are kept outside the repo.', hashes: [...terms].map(sha).sort() }, null, 1));
  console.log(`privacy: wrote ${terms.size} hashes`);
  process.exit(0);
}

if (!existsSync(hashFile)) { console.error('privacy: scripts/privacy-hashes.json missing'); process.exit(1); }
const hashes = new Set(JSON.parse(readFileSync(hashFile, 'utf8')).hashes);
const SCAN = ['content', 'original', 'src', 'public', 'mcp/src', 'mcp/test', 'mcp/README.md', 'mcp/build.mjs', ...readdirSync(join(root, 'local')).filter((n) => !['dist', 'out'].includes(n)).map((n) => `local/${n}`), 'tests', 'index.html', 'README.md', 'CONTRIBUTING.md', '.github', 'scripts/community', 'scripts/contribute'];
const EXT = new Set(['.md', '.json', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.css', '.html', '.txt', '.yml', '']);
const files = [];
const walk = (p) => {
  if (!existsSync(p)) return;
  const st = statSync(p);
  if (st.isDirectory()) readdirSync(p).forEach((n) => walk(join(p, n)));
  else if (EXT.has(extname(p))) files.push(p);
};
SCAN.forEach((s) => walk(join(root, s)));

let hits = 0;
const checked = new Set();
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  // twice: as written, and with camelCase split ("FooBarBaz" -> "foo bar baz"), so a private
  // word inside an identifier is found too
  for (const words of [norm(text), norm(text.replace(/([a-z0-9])([A-Z])/g, '$1 $2'))]) {
    for (let i = 0; i < words.length; i++) {
      // the same ten words in another file (or in the second pass) were checked already
      const ahead = words.slice(i, i + 10).join(' ');
      if (checked.has(ahead)) continue;
      let clean = true;
      for (let n = 1; n <= 10 && i + n <= words.length; n++) {
        if (hashes.has(sha(words.slice(i, i + n).join(' ')))) {
          hits++;
          clean = false;
          if (hits <= 10) console.error(`privacy: private term in ${relative(root, f)} (word ${i + 1}, ${n}-gram)`);
        }
      }
      if (clean) checked.add(ahead);
    }
  }
}
if (hits) console.error('privacy: these words belong to the private project behind this guide and must not appear here.\n  Your text used one by chance? Choose a neutral word (record, request, team, site) and run it again.\n  The word number counts from the start of the file, header included.');
console.log(hits ? `privacy: FAIL — ${hits} hit(s) in ${files.length} files` : `privacy: ok — ${files.length} files, 0 hits`);
process.exit(hits ? 1 : 0);
