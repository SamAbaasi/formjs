// Reads public problem reports and gives them all the same shape. Read-only: only GET requests.
// The body is used in memory to see if a report has an error text or steps. It is never written down:
// the list shows only title, number, labels, dates and link.

/**
 * @typedef {{ source: string, number: number, title: string, url: string, open: boolean, reason: string, labels: string[],
 *   created: string, updated: string, comments: number, reactions: number, body: string, team: boolean, skip: string }} Report
 */

async function getJson(fetch, url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': 'form-js-field-guide', ...headers }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) {
    const limited = (res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0';
    throw new Error(limited ? 'the limit of requests is used up, try again in an hour' : `HTTP ${res.status}`);
  }
  return res.json();
}

const GITHUB = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };

/** @returns {Promise<Report[]>} issues that changed after `since`, the last changed first */
export async function readGithub(source, { fetch, since, pages, token }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(source.repo)) throw new Error('"repo" must look like owner/name');
  const out = [];
  for (let page = 1; page <= pages; page++) {
    const query = new URLSearchParams({ state: 'all', sort: 'updated', direction: 'desc', since, per_page: '100', page: String(page), ...(source.labels ? { labels: source.labels } : {}) });
    const list = await getJson(fetch, `https://api.github.com/repos/${source.repo}/issues?${query}`, { ...GITHUB, ...(token ? { Authorization: `Bearer ${token}` } : {}) });
    if (!Array.isArray(list)) throw new Error('the answer is not a list');
    out.push(...list.map((x) => fromGithub(source.repo, x)));
    if (list.length < 100) break;
  }
  return out;
}

export const fromGithub = (repo, x) => ({
  source: repo, number: Number(x.number), title: String(x.title ?? ''), url: `https://github.com/${repo}/issues/${Number(x.number)}`,
  open: x.state === 'open', reason: x.state_reason || '', labels: (x.labels || []).map((l) => String(l?.name ?? l)),
  created: String(x.created_at || ''), updated: String(x.updated_at || ''), comments: Number(x.comments) || 0, reactions: Number(x.reactions?.total_count) || 0,
  body: String(x.body ?? ''), team: ['OWNER', 'MEMBER', 'COLLABORATOR', 'CONTRIBUTOR'].includes(x.author_association),
  skip: x.pull_request ? 'pull request' : x.user?.type === 'Bot' || /\[bot\]$/.test(x.user?.login || '') ? 'written by a bot' : x.active_lock_reason === 'spam' ? 'spam' : ''
});

/** A Discourse forum (forum.bpmn.io, forum.camunda.io): topics from its public search. */
export async function readDiscourse(source, { fetch, since, pages }) {
  const base = new URL(source.url);
  if (base.protocol !== 'https:') throw new Error('"url" must start with https://');
  const topics = new Map();
  const blurbs = new Map();
  for (let page = 1; page <= Math.min(pages, 3); page++) {
    const query = new URLSearchParams({ q: `${source.search} after:${since.slice(0, 10)} order:latest`, page: String(page) });
    const found = await getJson(fetch, `${base.origin}/search.json?${query}`, { Accept: 'application/json' });
    for (const p of found.posts || []) if (!blurbs.has(p.topic_id)) blurbs.set(p.topic_id, String(p.blurb ?? ''));
    for (const t of found.topics || []) topics.set(t.id, t);
    if (!found.grouped_search_result?.more_full_page_results) break;
  }
  return [...topics.values()].map((t) => ({
    source: base.host, number: Number(t.id), title: String(t.title ?? ''), url: `${base.origin}/t/${encodeURIComponent(t.slug || 'topic')}/${Number(t.id)}`,
    open: !t.closed, reason: t.has_accepted_answer ? 'answered' : '', labels: (t.tags || []).map((x) => String(x?.name ?? x)),
    created: String(t.created_at || ''), updated: String(t.last_posted_at || t.bumped_at || t.created_at || ''), comments: Math.max(0, (Number(t.posts_count) || 1) - 1), reactions: Number(t.like_count) || 0,
    body: blurbs.get(t.id) || '', team: false, skip: t.pinned ? 'pinned topic' : ''
  }));
}

export const READERS = { github: readGithub, discourse: readDiscourse };
export const sourceName = (s) => s.repo || s.url || s.type;
