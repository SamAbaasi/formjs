/**
 * The chat answered by the reader's own ChatGPT. Only the local program (local/start.mjs) turns this on: it writes a key into the page.
 * On the public site there is no key, and nothing here runs.
 */
import { useSyncExternalStore } from 'react';

export interface Model { id: string; name: string }
export interface State { signedIn: boolean; plan: boolean; /** also of the account that was used before */ email?: string; /** the message after the first sign-in was read */ welcomed?: boolean; models: Model[]; problem?: { code: string; message: string } }
export interface Failure { code: string; message: string; detail?: string }
export interface Told { text: string; tools: string[]; failure?: Failure; done?: boolean; model?: string }

/** Null on the website, and while the pages are written out at build time, where there is no document. */
export const localKey = () => typeof document === 'undefined' ? null : document.querySelector('meta[name="fg-local"]')?.getAttribute('content') || null;
const post = (what: string, body?: unknown, signal?: AbortSignal) => fetch(`/local/${what}`, { method: 'POST', signal, headers: { 'X-Field-Guide': localKey()!, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });

let state: State | null = null;
const listeners = new Set<() => void>();
const set = (s: State) => { state = s; listeners.forEach((l) => l()); };
export const useChatGPT = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
export async function look() {
  if (!localKey()) return;
  try { const r = await fetch('/local/state', { headers: { 'X-Field-Guide': localKey()! } }); if (r.ok) set(await r.json()); } catch { /* the program was closed */ }
}
/** Opens the sign-in of ChatGPT in a new tab. The tab has to be opened by the click itself, or the browser stops it. */
export async function connect(other = false) {
  const tab = window.open('about:blank', '_blank');
  try {
    const { url } = await (await post(other ? 'other-account' : 'signin')).json();
    if (tab) { tab.opener = null; tab.location.href = url; } else window.location.href = url;
  } catch { tab?.close(); }
}
export async function disconnect(): Promise<boolean> {
  const r = await post('signout').then((x) => x.json()).catch(() => ({ confirmed: false }));
  await look();
  return !!r.confirmed;
}

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
export const chosenModel = () => read('fg-chatgpt-model') || '';
export const chooseModel = (id: string) => write('fg-chatgpt-model', id);
export const welcomed = async () => { await post('welcome').catch(() => {}); await look(); };

/** Asks, and tells after every piece what there is so far. */
export async function askChatGPT(body: { question: string; page: string; form: string | null; history: { q: string; a: string }[] }, tell: (t: Told) => void): Promise<Told> {
  let now: Told = { text: '', tools: [] };
  const next = (t: Partial<Told>) => { now = { ...now, ...t }; tell(now); };
  try {
    const r = await post('answer', { ...body, model: chosenModel() });
    if (!r.ok || !r.body) { const e = await r.json().catch(() => null); next({ failure: e?.error || { code: 'failed', message: 'The local program did not answer.' } }); return now; }
    const reader = r.body.getReader(), decoder = new TextDecoder();
    let rest = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      rest += decoder.decode(value, { stream: true });
      const blocks = rest.split('\n\n');
      rest = blocks.pop()!;
      for (const b of blocks) {
        const e = JSON.parse(b.slice(6));
        if (e.t === 'text') next({ text: now.text + e.d });
        else if (e.t === 'again') next({ text: '' });
        else if (e.t === 'tool') next({ tools: [...now.tools, e.name] });
        else if (e.t === 'done') next({ done: true, model: e.model });
        else if (e.t === 'error') next({ failure: e });
      }
    }
    if (!now.done && !now.failure) next({ failure: { code: 'failed', message: 'The answer broke off.' } });
  } catch { next({ failure: { code: 'offline', message: 'The local program does not run any more. Start it again and load this page.' } }); }
  if (now.failure?.code === 'signed_out' || now.failure?.code === 'no_plan') await look();
  return now;
}
