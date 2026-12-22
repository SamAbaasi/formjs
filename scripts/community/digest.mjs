// The thinking part of the weekly list: what the guide covers, what to leave out, what comes first,
// which pages are related, and the text of the list. No network and no files here, so it is easy to test.
import { issuePage, newPageUrl, oneLine, slugify } from '../../src/docs/contribute.mjs';

export const MARK = '<!-- form-js problems without a page: written by scripts/community/find-issues.mjs -->';
export const TITLE = 'form-js problems that have no page in the guide yet';
const MAX_BODY = 60_000; // GitHub takes 65,536 characters
const DAY = 86_400_000;

/** "bpmn-io/form-js 760". With a space on purpose: GitHub turns owner/repo#760 into a reference. */
export const key = (r) => `${r.source} ${r.number}`;

/* ---------------------------------------------------------------- what the guide covers */
export function coveredBy(texts) {
  const out = new Set();
  for (const text of texts) {
    for (const m of text.matchAll(/github\.com\/([\w.-]+\/[\w.-]+)\/(?:issues|pull|discussions)\/(\d+)/g)) out.add(`${m[1]} ${m[2]}`);
    for (const m of text.matchAll(/(?<![\w./-])([\w.-]+\/[\w.-]+)#(\d+)\b/g)) out.add(`${m[1]} ${m[2]}`);
    for (const m of text.matchAll(/https:\/\/([\w.-]+)\/t\/(?:[^\s/)"]+\/)?(\d+)/g)) out.add(`${m[1]} ${m[2]}`);
  }
  return out;
}

/* ---------------------------------------------------------------- what to leave out */
const ERROR_TEXT = /cannot read prop|is not (?:a |an )?(?:function|constructor|defined|iterable|exported)|no provider for|(?:could not|cannot) (?:resolve|find module)|\bundefined\b|\bNaN\b|maximum call stack/i;
const ERROR_NAME = /\b[A-Z]\w*(?:Error|Exception)\b/; // TypeError, but not the word "error"
const hasError = (s) => ERROR_TEXT.test(s) || ERROR_NAME.test(s);
const BROKEN = /\b(?:errors?|throws?|crash(?:es|ed)?|fails?|failed|broken|breaks|does(?:n't| not)|not work(?:ing)?|cannot|can't|can not|unable|missing|disappears?|lost|wrong|empty|always|never|stuck|incorrect)\b/i;
const SPAM = /\b(?:casino|crypto|airdrop|bitcoin|betting|seo services?|loan|whats ?app|telegram|customer (?:care|support) number|1[- ]?8\d\d[- ]\d{3})\b/i;
const CHORE = /^(?:chore|build|ci|deps|docs|release|epic|spike|investigate|refactor|bump|update|consider)\b[\s:(]/i;

/** @returns {string} why a report is not in the list; empty when it is a candidate */
export function leaveOut(r, { covered, done, config }) {
  if (r.skip) return r.skip;
  if ((config.ignore || []).some((x) => (x.id ?? x) === key(r))) return 'in the ignore list';
  if (done.has(key(r))) return 'ticked';
  if (covered.has(key(r))) return 'has a page';
  const title = oneLine(r.title);
  const labels = r.labels.map((l) => l.toLowerCase());
  if ((title.match(/\p{L}/gu) || []).length < 8 || SPAM.test(title) || (r.body.match(/https?:\/\//g) || []).length > 40) return 'spam';
  if (r.reason === 'duplicate' || labels.some((l) => config.dropLabels.includes(l))) return 'label';
  const problem = labels.includes('bug') || hasError(title) || BROKEN.test(title);
  if (!problem && (CHORE.test(title) || (r.team && r.comments + r.reactions < 3))) return 'chore';
  return '';
}

/* ---------------------------------------------------------------- what comes first */
const TOPIC = /custom|extend|extension|module|provider|properties panel|palette|inject|renderer|component|feel\b|expression|template|import|schema|validat|submit|preact|react|angular|vue|next\.?js|vite|webpack|typescript|dynamic ?list|read-?only|disabled|hide|conditional|default ?value|event/i;

/** Points for how useful a page would be, with the reasons that a person reads in the list. */
export function rate(r, now, points = 0) {
  const reasons = [];
  let score = 0;
  const add = (points, reason) => { score += points; if (reason) reasons.push(reason); };
  const labels = r.labels.map((l) => l.toLowerCase());
  const code = r.body.replace(/<!--[\s\S]*?-->/g, '').match(/```[\s\S]*?```/g)?.join('\n') || '';

  if (hasError(r.title)) add(3, 'error text in the title');
  else if (/\b[A-Z]\w*(?:Error|Exception): \S|Uncaught /.test(r.body)) add(2, 'has an error text');
  else if (BROKEN.test(r.title)) add(1);
  if (code.length > 80 || /stackblitz\.com|codesandbox\.io|codepen\.io|jsfiddle\.net/i.test(r.body)) add(2, 'can be reproduced (code or a live example)');
  if (labels.includes('bug')) add(2, 'labelled bug');
  if (r.comments) add(Math.min(3, Math.log2(1 + r.comments)), `${r.comments} ${r.comments === 1 ? 'comment' : 'comments'}`);
  if (r.reactions) add(Math.min(3, r.reactions), `${r.reactions} ${r.reactions === 1 ? 'reaction' : 'reactions'}`);
  if (TOPIC.test(r.title)) add(2);
  if (!r.team) add(1); // written by somebody who uses form-js
  const age = (now - Date.parse(r.created)) / DAY;
  if (age <= 90) add(2, 'new');
  else if (age <= 365) add(1);
  else if (age > 3 * 365) add(-1);
  if (!r.open) add(r.reason === 'completed' ? -2 : -1); // fixed: only people on an older version still meet it
  add(points); // from the config, for a source that is only partly about form-js
  return { score: Math.round(score * 10) / 10, reasons };
}

/* ---------------------------------------------------------------- related pages of the guide */
const STOP = new Set('a an and are as at be been but by can cannot could do does doesn for from form forms formjs get has have how i if in into is it its js my no not of on one only or should so some than that the their them then there this to too two use used using via was way we when where which while will with without work working would you your add support allow able field fields bpmn camunda component components error issue feature request make set custom all any other same more new first last after before rather than take available space level time type single multiple long show using value values open close create change update element select'.split(' '));
export const words = (s) => [...new Set(oneLine(s).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(?:ies|es|s)$/, (end) => (end === 'ies' ? 'y' : '')) : w)))];

/** the header of a content file, read with plain text matching: this script needs no packages */
export function pageOf(text) {
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] || '';
  const get = (k) => { const v = head.match(new RegExp(`^${k}:[ \\t]*(.+)$`, 'm'))?.[1].trim() || ''; try { return v.startsWith('"') ? String(JSON.parse(v)) : v; } catch { return v.replace(/^"|"$/g, ''); } };
  const id = get('id');
  const [kind, slug] = id.split('/');
  const path = { issue: `issues/${slug}`, article: `articles/${slug}`, lesson: `book/${slug}` }[kind] || `docs/${id}`;
  return { id, kind, title: get('title'), path, strong: words(get('title')), weak: words(`${get('symptom')} ${get('summary')} ${get('keywords')}`) };
}

/** Simple word matching: rare words count more, words of a title count twice. */
export function related(r, pages, max = 3) {
  const seenIn = new Map();
  for (const p of pages) for (const w of new Set([...p.strong, ...p.weak])) seenIn.set(w, (seenIn.get(w) || 0) + 1);
  const mine = words(`${r.title} ${r.labels.filter((l) => /feel|editor|viewer|i18n|a11y/i.test(l)).join(' ')}`);
  const found = pages.map((p) => {
    const hits = mine.filter((w) => p.strong.includes(w) || p.weak.includes(w));
    const score = hits.reduce((sum, w) => sum + Math.log(pages.length / seenIn.get(w)) * (p.strong.includes(w) ? 2 : 1), 0);
    return { page: p, hits: hits.length, inTitle: hits.some((w) => p.strong.includes(w)), score: score * (p.kind === 'issue' ? 1.2 : 1) };
  }).filter((x) => x.hits >= 2 && x.inTitle && x.score >= 6).sort((a, b) => b.score - a.score);
  return found.filter((x) => x.score >= found[0].score * 0.6).slice(0, max).map((x) => x.page);
}

/* ---------------------------------------------------------------- choose */
export function choose(reports, { covered, done, config, pages, now }) {
  const left = {};
  const candidates = [];
  const seen = new Set();
  for (const r of reports) {
    if (seen.has(key(r))) continue;
    seen.add(key(r));
    const why = leaveOut(r, { covered, done, config });
    if (why) { left[why] = (left[why] || 0) + 1; continue; }
    candidates.push({ ...r, ...rate(r, now, config.sources?.find((s) => s.repo === r.source)?.points) });
  }
  const good = candidates.filter((c) => c.score >= config.minScore).sort((a, b) => b.score - a.score || b.updated.localeCompare(a.updated) || key(a).localeCompare(key(b)));
  const items = good.slice(0, config.items).map((c) => ({ ...c, related: related(c, pages) }));
  return { items, read: seen.size, left, low: candidates.length - good.length, more: good.length - items.length };
}

/* ---------------------------------------------------------------- the text of the list */
/**
 * Text written by strangers, made harmless for a GitHub issue: it shows as plain text and makes no link,
 * no mention and no reference. The invisible character after @ and # is what keeps GitHub from linking.
 */
export function plain(s, max = 160) {
  const text = [...oneLine(s)];
  return (text.length > max ? `${text.slice(0, max - 1).join('')}…` : text.join(''))
    .replace(/[\\`*_{}[\]()#+!|~<>&@$=]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '@': '@&#8203;', '#': '\\#&#8203;' }[c] || `\\${c}`))
    .replace(/:\/\//g, ':&#8203;//').replace(/\bwww\./gi, (w) => `${w.slice(0, 3)}&#8203;.`).replace(/\bgh-(?=\d)/gi, (g) => `${g}&#8203;`);
}

// A normal link to an issue of another repository makes GitHub write "mentioned this issue" into that issue,
// again for each new link. This list must not disturb the people over there. GitHub does not count links
// to redirect.github.com, and the address leads to the same page. For the same reason the list has no
// owner/repo#123 and no names of people.
export const quietUrl = (url) => url.replace(/^https:\/\/(?:www\.)?github\.com\//, 'https://redirect.github.com/');
const link = (text, url) => `[${text}](${url.replace(/[()\s<>]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)})`;

function item(c, { site, nextNumber }) {
  const day = (s) => s.slice(0, 10);
  const year = c.created.slice(0, 4);
  const github = c.source.includes('/');
  const title = oneLine(c.title).slice(0, 120);
  const page = issuePage({
    title, order: nextNumber, slug: slugify(title) || `form-js-${c.number}`,
    seen: `1 ${github ? 'GitHub issue' : 'forum topic'}, opened in ${year}`,
    sources: [{ ref: `${title} (${c.source}${github ? '#' : ' '}${c.number}, ${year}, ${c.open ? 'open' : 'closed'})`, url: c.url }]
  });
  const state = c.open ? 'open' : `closed${c.reason ? ` (${plain(c.reason.replace(/_/g, ' '), 30)})` : ''}`;
  return [
    `- [ ] ${link(plain(c.title), quietUrl(c.url))} <!-- ${key(c)} -->`,
    [plain(`${c.source.split('/').pop()} ${c.number}`), state, `opened ${day(c.created)}, last change ${day(c.updated)}`, ...(c.labels.length ? [c.labels.slice(0, 6).map((l) => plain(l, 30)).join(', ')] : [])].join(' · '),
    `Why: ${c.reasons.join(', ') || 'fits the guide'}`,
    ...(c.related.length ? [`Maybe related: ${c.related.map((p) => link(plain(p.title, 90), `${site}/${p.path}`)).join(' · ')}`] : []),
    link('Start a page', newPageUrl('issue', page))
  ].join('  \n  '); // two spaces at the end of a line: a line break inside the entry
}

/**
 * @param {ReturnType<typeof choose>} chosen
 * @param {{ site: string, nextNumber: number, today: string, failed?: { name: string, why: string }[], done?: Set<string>, listed?: Set<string> }} options
 *   done: ticked before · listed: in the list of the last run
 * @returns {{ title: string, body: string, shown: number }}
 */
export function digest(chosen, { site, nextNumber, today, failed = [], done = new Set(), listed = new Set() }) {
  const fresh = chosen.items.filter((c) => !listed.has(key(c)));
  const old = chosen.items.filter((c) => listed.has(key(c)));
  const write = (items) => items.map((c) => ({ c, text: item(c, { site, nextNumber }) }));
  const parts = [...write(fresh).map((x) => ({ ...x, fresh: true })), ...write(old)];
  const build = (shown) => {
    const group = (title, list) => (list.length ? `### ${title}\n\n${list.map((x) => x.text).join('\n')}\n` : '');
    const state = JSON.stringify({ done: [...done].sort(), listed: shown.map((x) => key(x.c)).sort() });
    return [
      MARK,
      'A script looks once a week for form-js problems that this guide does not cover. It writes no pages: a person decides.',
      '',
      '- **Worth a page?** Click "Start a page". GitHub opens a file with the header filled in. You write the cause and the fix, and GitHub makes the pull request.',
      '- **Not worth a page?** Tick the box. The entry is gone after the next run and does not come back.',
      '- **An entry has its page?** It leaves the list by itself when the page links to the report.',
      '',
      shown.length ? '' : 'Nothing new this time.\n',
      group('New', shown.filter((x) => x.fresh)),
      group('Still here', shown.filter((x) => !x.fresh)),
      '---',
      `Last run: ${today}. Read ${chosen.read} reports; ${chosen.low + chosen.more + (parts.length - shown.length)} more could fit but scored lower.${failed.length ? ` Could not read: ${failed.map((f) => plain(`${f.name} (${f.why})`)).join(', ')}.` : ''}`,
      '',
      'Is that date more than two weeks old? GitHub switches a weekly run off after 60 days without activity in the repository. Open **Actions**, choose **Find form-js problems**, and click **Enable workflow**. To stop this list for good, close this issue.',
      '',
      // read back by the next run; a reader does not see it
      `<!-- state ${state.replace(/--/g, '-\\u002d').replace(/[<>]/g, '')} -->`
    ].join('\n').replace(/\n{3,}/g, '\n\n');
  };
  let shown = parts;
  let body = build(shown);
  while (body.length > MAX_BODY && shown.length) { shown = shown.slice(0, -1); body = build(shown); }
  return { title: TITLE, body, shown: shown.length };
}

/* ---------------------------------------------------------------- what people ticked */
const KEY = /^[\w.-]+(?:\/[\w.-]+)? \d+$/;
/** Only people who may edit this repository can tick a box. Anything that does not look like an entry is dropped. */
export function readState(body) {
  const text = String(body ?? '');
  let saved = {};
  try { saved = JSON.parse(text.match(/<!-- state (\{.*\}) -->/)?.[1] || '{}'); } catch { /* somebody edited it: start again */ }
  const keys = (v) => (Array.isArray(v) ? v.filter((k) => typeof k === 'string' && KEY.test(k)) : []);
  const ticked = [...text.matchAll(/^- \[[xX]\] .*<!-- (\S+ \d+) -->\s*$/gm)].map((m) => m[1]).filter((k) => KEY.test(k));
  return { done: new Set([...keys(saved.done), ...ticked]), listed: new Set(keys(saved.listed)) };
}
