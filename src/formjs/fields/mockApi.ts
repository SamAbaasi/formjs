/**
 * The in-browser mock API the components talk to (blueprint §3, §9): no server, no service
 * worker. It keeps the request and response contract of the source's option endpoints:
 *
 *   request  { endpoint, search?, page?, size?, filters?, ids? }
 *   response { items: [{ id, label, ...extra }], total, page, size }
 *
 * The reader controls it from the component pages: a delay, "fail the next request", and a
 * log of every request (with the answer or the error). Data is neutral: teams, regions and
 * sites (for cascading), assets (a large list) and categories.
 */
export type Item = { id: string; label: string; [k: string]: unknown };
export type Query = { search?: string; page?: number; size?: number; filters?: Record<string, unknown>; ids?: unknown[] };
export type Page = { items: Item[]; total: number; page: number; size: number };
export type LogEntry = { id: number; endpoint: string; query: Query; at: number; ms: number; status: 'pending' | 'ok' | 'error' | 'stale'; total?: number; error?: string };

type Endpoint = { path: string; label: string; filters: { param: string; label: string }[]; items: () => Item[] };

const REGIONS: Item[] = [
  { id: 'north', label: 'North' }, { id: 'south', label: 'South' }, { id: 'east', label: 'East' }, { id: 'west', label: 'West' }
];
const SITES: Item[] = REGIONS.flatMap((r, ri) => Array.from({ length: 6 }, (_, i) => ({
  id: `${r.id}-${String(i + 1).padStart(2, '0')}`,
  label: `${r.label}-${String(i + 1).padStart(2, '0')}${i === 0 ? ' (main office)' : ''}`,
  region: r.id,
  floor: (ri + i) % 5
})));
const TEAMS: Item[] = ['Service desk', 'Network', 'Field support', 'Facilities', 'Security', 'Change board', 'Database', 'Applications', 'Procurement', 'Logistics', 'Quality', 'Training']
  .map((label, i) => ({ id: `team-${i + 1}`, label, size: 3 + (i * 7) % 11 }));
const KINDS = ['Laptop', 'Printer', 'Router', 'Switch', 'Phone', 'Monitor', 'Scanner', 'Server'];
const ASSETS: Item[] = Array.from({ length: 480 }, (_, i) => {
  const kind = KINDS[i % KINDS.length];
  const site = SITES[i % SITES.length];
  return { id: `AS-${String(i + 1).padStart(4, '0')}`, label: `${kind} AS-${String(i + 1).padStart(4, '0')}`, kind: kind.toLowerCase(), site: site.id, region: site.region };
});
const CATEGORIES: Item[] = [
  { id: 'hardware', label: 'Hardware' }, { id: 'software', label: 'Software' }, { id: 'access', label: 'Access' },
  { id: 'hardware-laptop', label: 'Laptop', parent: 'hardware' }, { id: 'hardware-printer', label: 'Printer', parent: 'hardware' },
  { id: 'software-install', label: 'Install', parent: 'software' }, { id: 'software-licence', label: 'Licence', parent: 'software' },
  { id: 'access-account', label: 'New account', parent: 'access' }, { id: 'access-reset', label: 'Password reset', parent: 'access' }
];

export const ENDPOINTS: Endpoint[] = [
  { path: '/teams', label: 'Teams (12)', filters: [], items: () => TEAMS },
  { path: '/regions', label: 'Regions (4)', filters: [], items: () => REGIONS },
  { path: '/sites', label: 'Sites (24), filter by region', filters: [{ param: 'region', label: 'Region' }], items: () => SITES },
  { path: '/assets', label: 'Assets (480), filter by site or kind', filters: [{ param: 'site', label: 'Site' }, { param: 'region', label: 'Region' }, { param: 'kind', label: 'Kind' }], items: () => ASSETS },
  { path: '/categories', label: 'Categories, filter by parent', filters: [{ param: 'parent', label: 'Parent category' }], items: () => CATEGORIES }
];
export const endpointByPath = (path?: string) => ENDPOINTS.find((e) => e.path === path);

type Settings = { delay: number; failNext: boolean };
const settings: Settings = { delay: 350, failNext: false };
const log: LogEntry[] = [];
const listeners = new Set<() => void>();
let nextId = 1;
const notify = () => listeners.forEach((fn) => fn());

export const mockApi = {
  settings: () => ({ ...settings }),
  configure(next: Partial<Settings>) { Object.assign(settings, next); notify(); },
  log: () => log.slice(-40),
  clearLog() { log.length = 0; notify(); },
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  /** Marks an answer the caller dropped because a newer request was sent (shown in the log). */
  markStale(id: number) { const e = log.find((x) => x.id === id); if (e && e.status === 'ok') { e.status = 'stale'; notify(); } },

  /** Sends a request. Resolves with { id, page } so callers can drop stale answers. */
  query(path: string, query: Query = {}): { id: number; done: Promise<Page> } {
    const id = nextId++;
    const entry: LogEntry = { id, endpoint: path, query, at: Date.now(), ms: 0, status: 'pending' };
    log.push(entry);
    if (log.length > 200) log.splice(0, log.length - 200);
    notify();
    const fail = settings.failNext;
    if (fail) settings.failNext = false;
    const delay = settings.delay;
    const done = new Promise<Page>((resolve, reject) => {
      setTimeout(() => {
        entry.ms = Date.now() - entry.at;
        const endpoint = endpointByPath(path);
        if (fail || !endpoint) {
          entry.status = 'error';
          entry.error = endpoint ? 'Mock API: request failed (you asked for it)' : `Mock API: no endpoint ${path}`;
          notify();
          reject(new Error(entry.error));
          return;
        }
        const result = run(endpoint, query);
        entry.status = 'ok';
        entry.total = result.total;
        notify();
        resolve(result);
      }, delay);
    });
    return { id, done };
  }
};

function run(endpoint: Endpoint, q: Query): Page {
  let items = endpoint.items();
  if (q.ids?.length) {
    const want = new Set(q.ids.map(String));
    items = items.filter((i) => want.has(i.id));
  }
  for (const [param, value] of Object.entries(q.filters || {})) {
    if (value === undefined || value === null || value === '') continue;
    const values = (Array.isArray(value) ? value : [value]).map(String);
    items = items.filter((i) => values.includes(String(i[param] ?? '')));
  }
  if (endpoint.path === '/categories' && !(q.filters && 'parent' in q.filters) && !q.ids?.length) items = items.filter((i) => !i.parent);
  const needle = (q.search || '').trim().toLowerCase();
  if (needle) items = items.filter((i) => i.label.toLowerCase().includes(needle) || i.id.toLowerCase().includes(needle));
  const size = Math.max(1, Math.min(100, q.size || 25));
  const page = Math.max(0, q.page || 0);
  return { items: items.slice(page * size, page * size + size), total: items.length, page, size };
}

/**
 * The host's upload adapter for Attachment (blueprint §9: "upload goes through a mock host
 * adapter"). Files stay pending in the form until submit; the host then uploads them and
 * stores references. Here "upload" waits a moment and returns a reference per file.
 */
export const mockUploads = {
  async upload(files: { name: string; size: number; type: string }[], delay = settings.delay): Promise<{ ref: string; name: string; size: number; type: string }[]> {
    await new Promise((r) => setTimeout(r, delay));
    return files.map((f, i) => ({ ref: `file-${Date.now().toString(36)}-${i}`, name: f.name, size: f.size, type: f.type }));
  }
};
