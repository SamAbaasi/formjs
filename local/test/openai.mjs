// A made-up OpenAI for the tests: sign-in, tokens, models and answers, as strict as the documentation. Nothing leaves this computer.
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { createServer } from 'node:http';

const PLAN = 'chatgpt.tokens.use.direct';
const FORBIDDEN = ['background', 'conversation', 'max_output_tokens', 'max_tool_calls', 'metadata', 'moderation', 'multi_agent', 'prompt', 'prompt_cache_retention', 'safety_identifier', 'temperature', 'top_logprobs', 'top_p', 'truncation', 'user', 'previous_response_id'];
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

export async function madeUpOpenAI() {
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
  const seen = { authorize: [], token: [], responses: [], revoked: [], wrong: [] };
  /** what the next requests should do */
  const does = { scope: null, expires: 3600, sub: 'user-1', nonce: null, key: null, refresh: null, models: null };
  const codes = new Map(), access = new Set(), refresh = new Map();
  let clients = 0;
  const tokens = (client, nonce, scope) => {
    const h = { alg: 'RS256', kid: 'k1' }, now = Math.floor(Date.now() / 1000);
    const body = `${b64(h)}.${b64({ iss: 'https://auth.openai.com', aud: client, sub: does.sub, email: 'reader@example.com', exp: now + 3600, iat: now, nonce: does.nonce ?? nonce })}`;
    const a = `at-${randomBytes(8).toString('hex')}`, r = `rt-${randomBytes(8).toString('hex')}`;
    access.add(a); refresh.set(r, { client, scope });
    return { access_token: a, refresh_token: r, id_token: `${body}.${sign('RSA-SHA256', Buffer.from(body), does.key || pair.privateKey).toString('base64url')}`, token_type: 'Bearer', expires_in: does.expires, scope };
  };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    let raw = ''; for await (const c of req) raw += c;
    const json = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'x-request-id': 'req_test' }); res.end(JSON.stringify(body)); };
    const wrong = (why) => { seen.wrong.push(why); json(400, { error: { code: 'invalid_request', message: why } }); };
    if (url.pathname === '/.well-known/jwks.json') return json(200, { keys: [jwk] });
    if (url.pathname === '/api/accounts/authorize') {
      const p = Object.fromEntries(url.searchParams);
      seen.authorize.push(p);
      for (const k of ['client_id', 'ext_agent_host_id', 'redirect_uri', 'state', 'nonce', 'code_challenge', 'scope']) if (!p[k]) return wrong(`authorize: no ${k}`);
      if (!/^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/.test(p.redirect_uri) || p.response_type !== 'code' || p.code_challenge_method !== 'S256' || p.resource !== 'https://api.openai.com/v1' || !/^urn:uuid:[0-9a-f-]{36}$/.test(p.ext_agent_host_id)) return wrong('authorize: a parameter');
      if ((p.client_id === 'dynamic_agent_client') !== !!p.agent_name_hint) return wrong('authorize: agent_name_hint');
      const client = p.client_id === 'dynamic_agent_client' ? `oaiapp_${++clients}` : p.client_id;
      const code = randomBytes(8).toString('hex'), scope = does.scope ?? p.scope;
      codes.set(code, { client, p, scope });
      const back = (o) => `${p.redirect_uri}?${new URLSearchParams({ state: p.state, iss: 'https://auth.openai.com', ...o })}`.replace(/&/g, '&amp;');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(`<title>Pretend sign-in</title><h1>Pretend sign-in</h1><a id="allow" href="${back({ code, client_id: client, scope })}">Allow</a> <a id="no" href="${back({ error: 'access_denied' })}">No</a>`);
    }
    if (url.pathname === '/api/accounts/oauth/token') {
      const p = Object.fromEntries(new URLSearchParams(raw));
      seen.token.push(p);
      if (p.resource !== 'https://api.openai.com/v1') return wrong('token: resource');
      if (p.grant_type === 'authorization_code') {
        const c = codes.get(p.code);
        codes.delete(p.code);
        if (!c || p.client_id !== c.client || p.redirect_uri !== c.p.redirect_uri || createHash('sha256').update(p.code_verifier).digest('base64url') !== c.p.code_challenge) return wrong('token: code');
        return json(200, tokens(c.client, c.p.nonce, c.scope));
      }
      if (does.refresh) return json(...does.refresh);
      const r = refresh.get(p.refresh_token);
      if (!r || r.client !== p.client_id) return json(400, { error: 'refresh_token_reused' });
      refresh.delete(p.refresh_token);
      await new Promise((ok) => setTimeout(ok, 60));
      return json(200, tokens(r.client, undefined, r.scope));
    }
    if (url.pathname === '/api/accounts/oauth/revoke') { const p = Object.fromEntries(new URLSearchParams(raw)); seen.revoked.push(p); refresh.delete(p.token); res.writeHead(200); return res.end(); }
    if (!access.has((req.headers.authorization || '').replace('Bearer ', ''))) return json(401, { detail: 'no token' });
    if (url.pathname === '/v1/models') return does.models ? json(...does.models) : json(200, { models: [{ slug: 'hidden', display_name: 'Hidden', visibility: 'hide' }, { slug: 'model-a', display_name: 'Model A', visibility: 'list' }, { slug: 'model-b', display_name: 'Model B', visibility: 'list' }] });
    if (url.pathname !== '/v1/responses') return json(404, {});
    const b = JSON.parse(raw);
    seen.responses.push(b);
    if (b.store !== false || b.stream !== true || !Array.isArray(b.input)) return wrong('responses: store, stream or input');
    for (const k of FORBIDDEN) if (k in b) return wrong(`responses: ${k}`);
    if (b.input.some((i) => i.role === 'system')) return wrong('responses: system message');
    if (b.input.some((i) => i.role && typeof i.content !== 'string') || b.input.some((i) => i.type === 'reasoning' && !i.encrypted_content)) return wrong('responses: input');
    if (b.tools.some((t) => t.type !== 'namespace' || !t.name || !t.description || !t.tools.length || t.tools.some((f) => f.type !== 'function' || f.parameters.type !== 'object'))) return wrong('responses: tools');
    const calls = b.input.filter((i) => i.type === 'function_call'), outs = b.input.filter((i) => i.type === 'function_call_output');
    if (calls.length !== outs.length || calls.some((c, i) => c.call_id !== outs[i].call_id || typeof outs[i].output !== 'string')) return wrong('responses: a call without its result');
    const said = b.input.filter((i) => i.role === 'user').at(-1).content;
    const name = /^\[(\w+)\]/.exec(said)?.[1];
    const fail = { limit: [429, { error: { code: 'subscription_sharing_usage_limit_exceeded', message: 'x' } }], free: [403, { error: { code: 'subscription_sharing_user_not_eligible', message: 'x' } }], region: [403, { detail: 'region' }] }[name];
    if (fail) return json(...fail);
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'x-request-id': 'req_test' });
    const send = (e) => res.write(`event: ${e.type}\r\ndata: ${JSON.stringify(e)}\r\n\r\n`);
    const end = (type = 'response.completed', more = {}) => { send({ type, response: { id: 'r', ...more } }); res.end(); };
    const call = (tool, args) => { send({ type: 'response.output_item.done', item: { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'x' } }); send({ type: 'response.output_item.done', item: { type: 'function_call', id: `fc_${calls.length}`, call_id: `call_${calls.length}`, namespace: 'guide', name: tool, arguments: JSON.stringify(args) } }); end(); };
    const text = async (t) => { for (const part of t.match(/[\s\S]{1,17}/g)) { send({ type: 'response.output_text.delta', delta: part }); await new Promise((ok) => setTimeout(ok, 4)); } send({ type: 'response.output_item.done', item: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: t }] } }); end(); };
    if (name === 'broken') { send({ type: 'response.output_text.delta', delta: 'Half an' }); return res.end(); }
    if (name === 'cut') { send({ type: 'response.output_text.delta', delta: 'Half an' }); return end('response.incomplete'); }
    if (name === 'failed') return end('response.failed', { error: { code: 'subscription_sharing_usage_limit_exceeded', message: 'x' } });
    if (name === 'slow') { send({ type: 'response.output_text.delta', delta: 'Wait' }); req.on('close', () => {}); res.on('close', () => { seen.closed = true; }); return; }
    if (name === 'loop') return b.tool_choice === 'none' ? text('Enough looked up.') : call('search_docs', { query: 'evaluator' });
    if (name === 'evil') return text('# Hello\n\n<img src=x onerror="window.bad=1"><script>window.bad=1</script><a href="javascript:window.bad=1">click</a> ![p](https://example.com/p.png?data=secret)\n\n<b style="position:fixed">bold</b> [a page](/reference/feel-traps) [more](https://example.com/?a=1) `<i>`');
    if (name === 'docs') return calls.length ? text(`From the guide: [${JSON.parse(outs[0].output).results[0].title}](${JSON.parse(outs[0].output).results[0].url})`) : call('search_docs', { query: 'x not in always false' });
    if (name === 'rule') return !calls.length ? call('list_fields', {}) : calls.length === 1 ? call('check_expression', { expression: '=not(room = "hall")', target: 'catering_note', property: 'hide' }) : text('The note is only needed in the hall.\n\n```json\n{"rules": [{"target": "catering_note", "property": "hide", "expression": "=not(room = \\"hall\\")", "why": "Only the hall has a kitchen."}]}\n```');
    if (name === 'add') return calls.length ? text('Tried it.') : call('add_rule', { target: 'catering_note', property: 'hide', expression: '=room = "small"' });
    return text(`You asked: ${said}`);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const address = `http://127.0.0.1:${server.address().port}`;
  return { address, seen, does, forgetTokens: () => access.clear(), close: () => { server.closeAllConnections(); server.close(); } };
}
