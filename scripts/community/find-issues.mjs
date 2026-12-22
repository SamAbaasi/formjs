// Looks for form-js problems in public issue lists that the guide does not cover, and keeps ONE issue in
// our own repository up to date with a short list of them. It never writes a page and never writes to
// another repository.
//   node scripts/community/find-issues.mjs --dry-run    prints the list, writes nothing, needs no login
//   node scripts/community/find-issues.mjs              used by .github/workflows/find-issues.yml
// Settings: scripts/community/config.json. It needs no npm packages, so the workflow installs none.
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { REPO } from '../../src/docs/sourceLinks.mjs';
import { nextNumber } from '../../src/docs/contribute.mjs';
import { READERS, sourceName } from './readers.mjs';
import { MARK, choose, coveredBy, digest, pageOf, readState } from './digest.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = (process.env.SITE_URL || 'https://samabaasi.github.io/formjs').replace(/\/$/, '');
const BOT = 'github-actions[bot]';

export function readContent(root = ROOT) {
  const dir = join(root, 'content');
  return readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.md')).sort().map((file) => ({ file: file.replace(/\\/g, '/'), text: readFileSync(join(dir, file), 'utf8') }));
}

/**
 * @param {{ config: any, content: { file: string, text: string }[], fetch: typeof fetch, repo: string, token?: string, dryRun: boolean, now: number, log: (s: string) => void }} o
 * @returns {Promise<{ did: 'nothing' | 'printed' | 'created' | 'updated', why?: string, body?: string, chosen?: any, warnings: string[] }>}
 */
export async function run({ config, content, fetch, repo, token, dryRun, now, log }) {
  const warnings = [];
  const sources = config.sources.filter((s) => s.on);
  if (sources.some((s) => s.repo?.toLowerCase() === repo.toLowerCase())) throw new Error(`${repo} is where the list is written, it cannot be a source`);
  if (!dryRun && !token) throw new Error('writing the list needs GITHUB_TOKEN. To only look, add --dry-run');

  const api = async (method, path, data) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method, signal: AbortSignal.timeout(20_000), ...(data ? { body: JSON.stringify(data) } : {}),
      headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'form-js-field-guide', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { 'Content-Type': 'application/json' } : {}) }
    });
    if (!res.ok) throw new Error(`${repo}: HTTP ${res.status} for ${method} ${path.replace(/\?.*/, '')}`);
    return res.json();
  };

  // 1. our own list, with the boxes that people ticked. Anybody can open an issue with the same text, so its writer counts.
  let list = null;
  try {
    const mine = await api('GET', `/issues?${new URLSearchParams({ state: 'all', creator: BOT, sort: 'created', direction: 'asc', per_page: '100' })}`);
    list = mine.find((i) => i.user?.login === BOT && !i.pull_request && String(i.body || '').startsWith(MARK)) || null;
  } catch (e) {
    if (!dryRun) throw e; // without this answer we could open a second list
    warnings.push(`${e.message} (the ticked boxes are not used in this dry run)`);
  }
  if (list?.state === 'closed' && !dryRun) return { did: 'nothing', why: `the list (issue ${list.number}) is closed. Open it again to go on`, warnings };
  const { done, listed } = readState(list?.body);

  // 2. read the public reports
  const since = new Date(now - config.days * 86_400_000).toISOString();
  const reports = [];
  const failed = [];
  for (const s of sources) {
    try {
      if (!READERS[s.type]) throw new Error(`"type" must be one of ${Object.keys(READERS).join(', ')}`);
      const found = await READERS[s.type](s, { fetch, since, pages: config.pagesPerSource, token });
      log(`${sourceName(s)}: ${found.length} read`);
      reports.push(...found);
    } catch (e) {
      failed.push({ name: sourceName(s), why: e.message });
      warnings.push(`${sourceName(s)} could not be read: ${e.message}`);
    }
  }
  if (failed.length === sources.length) return { did: 'nothing', why: 'no source could be read. The list stays as it is', warnings };

  // 3. choose and write
  const chosen = choose(reports, { covered: coveredBy(content.map((c) => c.text)), done, config, pages: content.map((c) => pageOf(c.text)).filter((p) => ['issue', 'lesson', 'reference', 'article'].includes(p.kind)), now });
  const { title, body, shown } = digest(chosen, { site: SITE, nextNumber: nextNumber(content.filter((c) => c.file.startsWith('issue/'))), today: new Date(now).toISOString().slice(0, 10), failed, done, listed });
  if (dryRun) return { did: 'printed', body, chosen, warnings };
  if (list) { await api('PATCH', `/issues/${list.number}`, { body }); return { did: 'updated', why: `issue ${list.number}, ${shown} entries`, body, chosen, warnings }; } // an edit sends no mail
  if (!shown) return { did: 'nothing', why: 'nothing to show yet, so no list was opened', warnings };
  const made = await api('POST', '/issues', { title, body });
  return { did: 'created', why: `issue ${made.number}, ${shown} entries`, body, chosen, warnings };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dryRun = process.argv.includes('--dry-run');
  const inActions = !!process.env.GITHUB_ACTIONS;
  const say = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n\n`); };
  const warn = (s) => { const line = s.replace(/\s+/g, ' '); if (inActions) console.log(`::warning::${line.replace(/%/g, '%25')}`); say(`Note: ${line}`); };
  try {
    const config = JSON.parse(readFileSync(join(ROOT, 'scripts/community/config.json'), 'utf8'));
    const r = await run({ config, content: readContent(), fetch: globalThis.fetch, repo: process.env.GITHUB_REPOSITORY || REPO.replace('https://github.com/', ''), token: process.env.GITHUB_TOKEN, dryRun, now: Date.now(), log: (s) => console.log(s) });
    r.warnings.forEach(warn);
    if (r.chosen) say(`Read ${r.chosen.read}. Left out: ${Object.entries(r.chosen.left).map(([why, n]) => `${why} ${n}`).join(', ') || 'none'}, low score ${r.chosen.low}. In the list: ${r.chosen.items.length}, waiting: ${r.chosen.more}.`);
    if (r.did === 'printed') console.log(`\n${r.body}`);
    else say(`The list: ${r.did}${r.why ? ` (${r.why})` : ''}.`);
  } catch (e) {
    // A failed scheduled run sends a mail every week, also when nobody is there to repair it.
    // So the run ends well with a warning, and "Last run" in the list shows that it is old.
    warn(`the list was not written: ${e.message}`);
    if (!inActions) process.exitCode = 1;
  }
}
