// The guide on this computer, with its chat connected to the person's own ChatGPT. It listens on 127.0.0.1 only.
import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt', '.woff2': 'font/woff2', '.form': 'application/json', '.xml': 'application/xml' };
const MOST = 1_500_000;
// The page talks to this program only. A picture or a script from elsewhere, for example in an answer, is not loaded.
const RULES = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const page = (title, text) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title><body style="font:16px/1.5 system-ui;margin:15vh auto;max-width:26rem;padding:0 1rem;color:#1F2421;background:#FAF8F4"><h1 style="font-size:1.3rem">${escape(title)}</h1><p>${escape(text)}</p></body></html>`;

/** @param {{ site: string, account: any, model: any, log?: (s: string) => void }} o `site` is the folder with the built guide */
export function createLocal({ site, account, model, log = () => {} }) {
  // The page gets this key inside its HTML. Another web page in the same browser cannot read it, so it cannot ask in the person's name.
  const key = randomBytes(24).toString('base64url');
  const index = () => readFileSync(join(site, 'index.html'), 'utf8').replace('<head>', `<head><meta name="fg-local" content="${key}">`);
  const same = (a) => { const x = Buffer.from(String(a || '')), y = Buffer.from(key); return x.length === y.length && timingSafeEqual(x, y); };

  const server = createServer(async (req, res) => {
    const { port } = server.address();
    const own = `127.0.0.1:${port}`;
    const head = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Cache-Control': 'no-store', 'Content-Security-Policy': RULES };
    const send = (status, body, type = 'application/json') => { res.writeHead(status, { ...head, 'Content-Type': type }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };
    try {
      // a foreign name that points to 127.0.0.1 is not us
      if (req.headers.host !== own) return send(421, { error: { code: 'wrong_host', message: `Open http://${own}` } });
      const url = new URL(req.url, `http://${own}`);
      if (url.pathname === '/auth/callback') {
        try { await account.finish(url.searchParams); model.forgetModels(); return send(200, page('Connected', 'You can close this tab and go back to the guide.'), TYPES['.html']); }
        catch (e) { log(`sign-in: ${e.code || 'failed'}`); return send(400, page('Not connected', e.code ? e.message : 'ChatGPT could not be reached. Try again.'), TYPES['.html']); }
      }
      if (url.pathname.startsWith('/local/')) {
        if (!same(req.headers['x-field-guide']) || (req.headers.origin && req.headers.origin !== `http://${own}`)) return send(403, { error: { code: 'not_ours', message: 'Only the guide itself may ask here. Load the page again.' } });
        return await local(url.pathname.slice(7), req, res, send, head, own);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { error: { code: 'method', message: 'Only GET' } });
      return file(decodeURIComponent(url.pathname), req, res, send, head);
    } catch (e) {
      log(`error: ${e.code || e.name}`);
      if (!res.headersSent) send(e instanceof URIError || e instanceof SyntaxError ? 400 : 500, { error: { code: e.code || 'failed', message: e.code ? e.message : 'Something went wrong in the local program.' } }); else res.end();
    }
  });

  function file(path, req, res, send, head) {
    const at = normalize(join(site, path));
    let st = null;
    if (at.startsWith(normalize(site) + sep) && !path.includes('\0')) try { st = statSync(at); } catch { /* a page of the guide */ }
    if (!st?.isFile() || at === normalize(join(site, 'index.html'))) return extname(path) && !path.endsWith('.html') ? send(404, 'Not found', 'text/plain') : send(200, index(), TYPES['.html']);
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    const from = range ? Number(range[1]) : 0, to = range?.[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (range && from > to) return send(416, '', 'text/plain');
    res.writeHead(range ? 206 : 200, { ...head, 'Content-Type': TYPES[extname(at)] || 'application/octet-stream', 'Content-Length': to - from + 1, 'Accept-Ranges': 'bytes', ...(range ? { 'Content-Range': `bytes ${from}-${to}/${st.size}` } : {}) });
    if (req.method === 'HEAD' || !st.size) return res.end();
    createReadStream(at, { start: from, end: to }).on('error', () => res.destroy()).pipe(res);
  }

  async function local(what, req, res, send, head, own) {
    if (what === 'state' && req.method === 'GET') {
      const state = account.state();
      let models = [];
      if (state.plan) try { models = await model.models(); } catch (e) { return send(200, { ...account.state(), models, problem: { code: e.code || 'unavailable', message: e.code ? e.message : 'ChatGPT could not be reached.' } }); }
      return send(200, { ...state, models });
    }
    if (req.method !== 'POST') return send(405, { error: { code: 'method', message: 'Only POST' } });
    if (what === 'signin') return send(200, { url: account.begin(`http://${own}/auth/callback`) });
    if (what === 'other-account') return send(200, { url: account.begin(`http://${own}/auth/callback`, true) });
    if (what === 'welcome') { account.welcome(); return send(200, {}); }
    if (what === 'signout') { const confirmed = await account.signOut(); model.forgetModels(); return send(200, { confirmed }); }
    if (what !== 'answer') return send(404, { error: { code: 'unknown', message: 'Not found' } });

    const parts = [];
    let size = 0;
    // read to the end, or the page never gets to see the answer; what is too much is not kept
    for await (const p of req) { size += p.length; if (size <= MOST) parts.push(p); if (size > 40 * MOST) return req.destroy(); }
    if (size > MOST) return send(413, { error: { code: 'too_big', message: 'The form is too big.' } });
    const b = JSON.parse(Buffer.concat(parts).toString('utf8'));
    const text = (v, most) => (typeof v === 'string' ? v.slice(0, most) : '');
    const question = text(b.question, 6000).trim();
    if (!question) return send(400, { error: { code: 'empty', message: 'Ask something first.' } });
    const history = (Array.isArray(b.history) ? b.history : []).slice(-4).map((h) => ({ q: text(h?.q, 2000), a: text(h?.a, 4000) })).filter((h) => h.q);
    const stop = new AbortController();
    res.on('close', () => stop.abort());
    const late = setTimeout(() => stop.abort(new Error('late')), 180_000);
    res.writeHead(200, { ...head, 'Content-Type': 'text/event-stream' });
    const tell = (e) => { if (!res.destroyed) res.write(`data: ${JSON.stringify(e)}\n\n`); };
    try {
      const { model: used } = await model.answer({ question, page: /^\/[\w/-]{0,150}$/.test(b.page) ? b.page : '', history, form: typeof b.form === 'string' ? b.form : null, model: text(b.model, 100) }, tell, stop.signal);
      tell({ t: 'done', model: used });
    } catch (e) {
      log(`answer: ${e.code || e.name}${e.detail ? ` (${e.detail})` : ''}`);
      const late = stop.signal.aborted;
      tell({ t: 'error', code: late ? 'late' : typeof e.code === 'string' && e.name === 'Error' ? e.code : 'unavailable', message: late ? 'ChatGPT took too long.' : e.name === 'Error' && typeof e.code === 'string' && e.message ? e.message : 'ChatGPT could not be reached. Check the connection.', ...(e.detail ? { detail: e.detail } : {}) });
    } finally { clearTimeout(late); }
    res.end();
  }
  return { server, key };
}
