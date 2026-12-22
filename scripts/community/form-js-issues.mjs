// The titles of all form-js issues, for Ask: when the guide has no page about a problem, Ask can still show
// that somebody reported it, and in which version it was fixed. Only number, title, state and version are
// kept; the texts of the reports and the names of their writers are not.
//   node scripts/community/form-js-issues.mjs           writes public/form-js-issues.json
// deploy.yml runs it every week before the build. Without an answer from GitHub the file stays as it is.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { oneLine } from '../../src/docs/contribute.mjs';
import { readGithub } from './readers.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPO = 'bpmn-io/form-js';
const CHANGELOG = `https://raw.githubusercontent.com/${REPO}/HEAD/packages/form-js/CHANGELOG.md`;
/** work inside the project, nothing a reader would look for */
const DROP = new Set(['invalid', 'spam', 'dependencies', 'release', 'infrastructure', 'technical debt', 'refactoring', 'developer productivity', 'experiment']);

/** Issue number → "2.2.2" for a fix, "+2.2.0" for a feature. The newest entry counts. */
export function versionsOf(changelog) {
  const out = new Map();
  let version = '';
  for (const line of String(changelog).split('\n')) {
    const head = line.match(/^## (\d+\.\d+\.\d+\S*)\s*$/);
    if (/^## /.test(line)) { version = head ? head[1] : ''; continue; }
    const kind = line.match(/^\s*[*-] `(FIX|FEAT)`/)?.[1];
    if (!version || !kind) continue;
    for (const m of line.matchAll(/form-js\/(?:issues|pull)\/(\d+)/g)) if (!out.has(Number(m[1]))) out.set(Number(m[1]), (kind === 'FEAT' ? '+' : '') + version);
  }
  return out;
}

/** The privacy gate refuses some words in this repository. A title that has one by chance is left out. */
export function gate(hashes) {
  const words = (s) => s.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const known = (w) => hashes.has(createHash('sha256').update(w).digest('hex'));
  return (title) => [title, title.replace(/([a-z0-9])([A-Z])/g, '$1 $2')].map(words).some((w) => w.some((_, i) => w.slice(i, i + 10).some((__, n) => known(w.slice(i, i + n + 1).join(' ')))));
}

/**
 * One row for each issue: number, title, "open" | "closed" | "declined", version.
 * @param {import('./readers.mjs').Report[]} reports
 * @param {{ versions: Map<number, string>, refused?: (title: string) => boolean, ignore?: Set<number> }} o
 */
export function rowsOf(reports, { versions, refused = () => false, ignore = new Set() }) {
  return reports
    .filter((r) => !r.skip && !ignore.has(r.number) && !r.labels.some((l) => DROP.has(l.toLowerCase())))
    .map((r) => {
      const title = oneLine(r.title).replace(/^\[[\w ]+\]:?\s*/, '').slice(0, 160).trim();
      const state = r.open ? 'open' : r.reason === 'not_planned' ? 'declined' : 'closed';
      const version = r.open ? undefined : versions.get(r.number);
      return version ? [r.number, title, state, version] : [r.number, title, state];
    })
    .filter(([, title]) => (title.match(/\p{L}/gu) || []).length >= 8 && !refused(title))
    .sort((a, b) => b[0] - a[0]);
}

export async function build({ fetch, token, hashes, ignore, now }) {
  const reports = await readGithub({ repo: REPO }, { fetch, since: '2000-01-01T00:00:00Z', pages: 60, token });
  const res = await fetch(CHANGELOG, { headers: { 'User-Agent': 'form-js-field-guide' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`the changelog: HTTP ${res.status}`);
  const versions = versionsOf(await res.text());
  const issues = rowsOf(reports, { versions, refused: gate(hashes), ignore });
  // half an answer must not replace a whole list
  if (issues.length < 300 || !versions.size) throw new Error(`only ${issues.length} issues and ${versions.size} versions were found`);
  return { about: `Titles of the issues of https://github.com/${REPO}, read by scripts/community/form-js-issues.mjs`, updated: new Date(now).toISOString().slice(0, 10), issues };
}

/** One issue in a line: a change is easy to see. */
export const print = (d) => `${JSON.stringify({ about: d.about, updated: d.updated }).slice(0, -1)},"issues":[\n${d.issues.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const json = (f) => JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
    const ignore = new Set(json('scripts/community/config.json').ignore.map((x) => x.id.split(' ')).filter(([repo]) => repo === REPO).map(([, n]) => Number(n)));
    const data = await build({ fetch: globalThis.fetch, token: process.env.GITHUB_TOKEN, hashes: new Set(json('scripts/privacy-hashes.json').hashes), ignore, now: Date.now() });
    writeFileSync(join(ROOT, 'public/form-js-issues.json'), print(data));
    console.log(`form-js issues: ${data.issues.length} titles, ${data.issues.filter((r) => r[3]).length} with a version`);
  } catch (e) {
    // the last list is still good: the site is published with it
    const why = String(e.message).replace(/\s+/g, ' ');
    console.log(process.env.GITHUB_ACTIONS ? `::warning::form-js issues: the list stays as it is (${why.replace(/%/g, '%25')})` : `form-js issues: the list stays as it is (${why})`);
    if (!process.env.GITHUB_ACTIONS) process.exitCode = 1;
  }
}
