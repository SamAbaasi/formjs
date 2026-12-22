// "Sign in with ChatGPT" for a program on the person's own computer, as OpenAI documents it for open-source apps:
// https://developers.openai.com/siwc/token-sharing-open-source/sign-in
// The tokens stay in one file that only this person can read. They are never sent to the page and never logged.
import { createHash, createPublicKey, createVerify, randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ISSUER = 'https://auth.openai.com';
const RESOURCE = 'https://api.openai.com/v1';
const PLAN = 'chatgpt.tokens.use.direct';
const SCOPE = `openid profile email offline_access resource.invoke ${PLAN}`;
const NAME = 'Form.js Field Guide';
/** the sign-in has run out: only the person can start a new one */
const DEAD = ['invalid_grant', 'invalid_refresh_token', 'token_expired', 'refresh_token_expired', 'refresh_token_invalidated', 'refresh_token_reused'];

export class Refused extends Error { constructor(code, message) { super(message); this.code = code; } }
const b64 = (b) => Buffer.from(b).toString('base64url');
const form = (o) => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o), signal: AbortSignal.timeout(20_000) });

/** @param {{ folder: string, base?: string, fetch?: typeof fetch, now?: () => number }} o `base` is another address of the sign-in, for tests */
export function openAccount({ folder, base = ISSUER, fetch = globalThis.fetch, now = Date.now }) {
  const file = join(folder, 'chatgpt.json');
  const read = () => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return {}; } };
  const write = (data) => {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const next = `${file}.${randomBytes(4).toString('hex')}`;
    writeFileSync(next, JSON.stringify(data, null, 2), { mode: 0o600 });
    chmodSync(next, 0o600);
    renameSync(next, file);
  };
  let saved = read();
  if (!saved.host) { saved = { ...saved, host: `urn:uuid:${randomUUID()}` }; write(saved); }
  const pending = new Map();
  let refreshing = null;

  async function checkIdToken(token, clientId, nonce) {
    const [head, body, signature] = String(token).split('.');
    const json = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
    let h, claims;
    try { h = json(head); claims = json(body); } catch { throw new Refused('bad_token', 'The answer of the sign-in could not be read.'); }
    const { keys } = await (await fetch(`${base}/.well-known/jwks.json`, { signal: AbortSignal.timeout(20_000) })).json();
    const jwk = keys.find((k) => k.kid === h.kid);
    const good = h.alg === 'RS256' && jwk && createVerify('RSA-SHA256').update(`${head}.${body}`).verify(createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(signature || '', 'base64url'));
    if (!good || claims.iss !== ISSUER || ![].concat(claims.aud).includes(clientId) || !(claims.exp * 1000 > now() - 60_000) || (nonce && claims.nonce !== nonce)) throw new Refused('bad_token', 'The sign-in could not be verified.');
    return claims;
  }
  const keepTokens = (t, more = {}) => {
    saved = { ...saved, ...more, access_token: t.access_token, refresh_token: t.refresh_token || saved.refresh_token, id_token: t.id_token || saved.id_token, scopes: t.scope ? t.scope.split(' ') : saved.scopes || [], expires: now() + (t.expires_in || 3600) * 1000 };
    write(saved);
  };
  const forget = () => { const { host, client_id, subject, email, welcomed } = saved; saved = { host, client_id, subject, email, welcomed }; write(saved); };

  const end = async ({ token, client }) => (await fetch(`${base}/api/accounts/oauth/revoke`, form({ token, token_type_hint: 'refresh_token', client_id: client }))).ok;

  return {
    state: () => ({ signedIn: !!saved.access_token, plan: !!saved.access_token && !!saved.scopes?.includes(PLAN), ...(saved.email ? { email: saved.email } : {}), ...(saved.welcomed ? { welcomed: true } : {}) }),
    /** The message after the first sign-in was read. */
    welcome() { saved = { ...saved, welcomed: true }; write(saved); },

    /** The address to open in the browser. The person signs in there, not here. `other`: with another account than before. */
    begin(redirect, other = false) {
      const state = b64(randomBytes(24)), nonce = b64(randomBytes(24)), verifier = b64(randomBytes(48));
      const known = other ? undefined : saved.client_id;
      for (const [k, p] of pending) if (now() - p.at > 15 * 60_000) pending.delete(k);
      pending.set(state, { nonce, verifier, redirect, client: known, at: now() });
      return `${base}/api/accounts/authorize?${new URLSearchParams({
        client_id: known || 'dynamic_agent_client', ...(known ? {} : { agent_name_hint: NAME }), ext_agent_host_id: saved.host, ...(known && saved.id_token ? { id_token_hint: saved.id_token } : {}),
        // signed in, but the plan was not allowed: without this ChatGPT would not ask again
        ...(known && saved.access_token && !saved.scopes?.includes(PLAN) ? { prompt: 'consent' } : {}),
        response_type: 'code', redirect_uri: redirect, scope: SCOPE, resource: RESOURCE, state, nonce, code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url')
      })}`;
    },

    async finish(q) {
      const p = pending.get(q.get('state') || '');
      pending.delete(q.get('state') || '');
      if (!p || now() - p.at > 15 * 60_000) throw new Refused('old_attempt', 'This sign-in is too old or was not started here. Start again from the guide.');
      if (q.get('iss') && q.get('iss') !== ISSUER) throw new Refused('bad_token', 'The sign-in could not be verified.');
      if (q.get('error')) throw new Refused(q.get('error') === 'access_denied' ? 'declined' : 'signin_failed', q.get('error') === 'access_denied' ? 'You did not allow it, so nothing was connected.' : 'ChatGPT did not finish the sign-in.');
      const client = p.client || q.get('client_id');
      if (!client || client === 'dynamic_agent_client' || (p.client && q.get('client_id') && q.get('client_id') !== p.client) || !q.get('code')) throw new Refused('signin_failed', 'ChatGPT did not finish the sign-in.');
      const res = await fetch(`${base}/api/accounts/oauth/token`, form({ grant_type: 'authorization_code', client_id: client, code: q.get('code'), code_verifier: p.verifier, redirect_uri: p.redirect, resource: RESOURCE }));
      if (!res.ok) throw new Refused('signin_failed', `ChatGPT did not finish the sign-in (${res.status}).`);
      const t = await res.json();
      const claims = await checkIdToken(t.id_token, client, p.nonce);
      if (p.client && saved.subject && claims.sub !== saved.subject) throw new Refused('other_account', 'This is another ChatGPT account than before. Choose “Use another account” in the guide.');
      const last = { token: saved.refresh_token, client: saved.client_id };
      keepTokens(t, { client_id: client, subject: claims.sub, email: claims.email });
      // the account from before is left, so its session is ended too
      if (last.token && last.client !== client) await end(last).catch(() => {});
    },

    /** A token that works for the next minutes. Two questions at once refresh it only once. */
    async token() {
      if (!saved.access_token) throw new Refused('signed_out', 'Sign in with ChatGPT first.');
      if (!saved.scopes?.includes(PLAN)) throw new Refused('no_plan', 'You signed in, but did not allow the guide to use your ChatGPT plan.');
      if (saved.expires - now() > 120_000) return saved.access_token;
      refreshing ??= (async () => {
        // another copy of this program may have renewed it: a used refresh token would end the sign-in
        const disk = read();
        if (disk.access_token && disk.client_id === saved.client_id && disk.refresh_token !== saved.refresh_token) { saved = disk; if (saved.expires - now() > 120_000) return; }
        const res = await fetch(`${base}/api/accounts/oauth/token`, form({ grant_type: 'refresh_token', client_id: saved.client_id, refresh_token: saved.refresh_token, resource: RESOURCE }));
        if (res.ok) { keepTokens(await res.json()); return; }
        const e = (await res.json().catch(() => ({}))).error;
        if (DEAD.includes(e?.code || e)) { forget(); throw new Refused('signed_out', 'Your sign-in has ended. Sign in again.'); }
        throw new Refused('unavailable', `ChatGPT could not be reached (${res.status}). Try again later.`);
      })().finally(() => { refreshing = null; });
      await refreshing;
      return saved.access_token;
    },

    /** @returns {Promise<boolean>} whether OpenAI confirmed it */
    async signOut() {
      let confirmed = !saved.refresh_token;
      if (saved.refresh_token) try { confirmed = await end({ token: saved.refresh_token, client: saved.client_id }); } catch { /* no connection */ }
      forget();
      return confirmed;
    }
  };
}
