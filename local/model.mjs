// One question to the person's own ChatGPT plan, with the tools of the guide.
// https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference
import { Refused } from './account.mjs';

const SPACE = 'guide';
const ROUNDS = 6;

/** The events of a "text/event-stream" answer. */
async function* events(body) {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const part of body) {
    rest += decoder.decode(part, { stream: true });
    for (let m; (m = rest.match(/\r?\n\r?\n/));) {
      const block = rest.slice(0, m.index);
      rest = rest.slice(m.index + m[0].length);
      const data = block.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n');
      if (data && data !== '[DONE]') yield JSON.parse(data);
    }
  }
}

const SAY = {
  subscription_sharing_usage_limit_exceeded: ['limit', 'The limit of your ChatGPT plan, or the one you set for this guide, is reached.'],
  subscription_sharing_user_not_eligible: ['not_eligible', 'Your ChatGPT plan cannot be used in other apps. It needs a paid plan.'],
  subscription_sharing_usage_unavailable: ['unavailable', 'ChatGPT could not check your plan. Try again in a few minutes.'],
  subscription_sharing_user_unavailable: ['unavailable', 'ChatGPT could not check your account. Try again in a few minutes.'],
  subscription_sharing_invalid_user: ['signed_out', 'ChatGPT did not accept the sign-in. Sign in again.']
};
/** What went wrong, in words, with the code and the id that OpenAI asks for in a report. */
function problem(status, error, id) {
  const [code, message] = SAY[error?.code]
    || (status === 401 ? ['signed_out', 'ChatGPT did not accept the sign-in. Sign in again.'] : status === 403 ? ['refused', 'OpenAI refused the request. It may not be offered in your country or for your account.']
      : status === 429 ? SAY.subscription_sharing_usage_limit_exceeded : status === 503 ? ['unavailable', 'ChatGPT is not available now. Try again in a few minutes.'] : ['failed', 'ChatGPT could not answer.']);
  const e = new Refused(code, message);
  e.detail = [status, error?.code, error?.param, id].filter(Boolean).join(' · ').slice(0, 200);
  return e;
}

/** @param {{ account: any, tools: any, instructions: (withForm: boolean) => string, api?: string, fetch?: typeof fetch }} o */
export function openModel({ account, tools, instructions, api = 'https://api.openai.com/v1', fetch = globalThis.fetch }) {
  const failed = async (res) => { const b = await res.json().catch(() => ({})); return problem(res.status, b.error || { code: typeof b.detail === 'string' ? b.detail.slice(0, 80) : undefined }, res.headers.get('x-request-id')); };
  let list = null;
  let withReasoning = true;
  return {
    async models() {
      if (list) return list;
      const res = await fetch(`${api}/models`, { headers: { Authorization: `Bearer ${await account.token()}` }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw await failed(res);
      return (list = ((await res.json()).models || []).filter((m) => m.visibility === 'list').map((m) => ({ id: String(m.slug), name: String(m.display_name || m.slug) })));
    },
    forgetModels() { list = null; },

    /** @param {{ question: string, page: string, history: { q: string, a: string }[], form: string | null, model?: string }} o */
    async answer({ question, page, history, form, model }, tell, signal) {
      const models = await this.models();
      const chosen = models.find((m) => m.id === model)?.id || models[0]?.id;
      if (!chosen) throw new Refused('not_eligible', 'Your ChatGPT account has no model for this guide.');
      const said = (role, content) => ({ role, content });
      const input = [...history.flatMap((h) => [said('user', h.q), ...(h.a ? [said('assistant', h.a)] : [])]), ...(page ? [said('developer', `The reader has this page of the guide open: ${page}`)] : []), said('user', question)];
      /** the rules that fit the form when the model tried them, one for each field and property */
      const fits = new Map();
      for (let round = 1; ; round++) {
        const body = {
          model: chosen, instructions: instructions(!!form), input, store: false, stream: true,
          tools: [{ type: 'namespace', name: SPACE, description: 'Search and read the Form.js Field Guide; check the form that is open.', tools: tools.list(!!form) }],
          ...(round >= ROUNDS ? { tool_choice: 'none' } : {}), ...(withReasoning ? { include: ['reasoning.encrypted_content'] } : {})
        };
        const res = await fetch(`${api}/responses`, { method: 'POST', signal, headers: { Authorization: `Bearer ${await account.token()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        if (!res.ok) {
          const e = await res.clone().json().catch(() => ({}));
          if (res.status === 400 && withReasoning && /include|encrypted/.test(`${e.error?.param} ${e.error?.message}`)) { withReasoning = false; round--; continue; }
          throw await failed(res);
        }
        const id = res.headers.get('x-request-id');
        const items = [];
        let done = false;
        let text = '';
        for await (const e of events(res.body)) {
          if (e.type === 'response.output_text.delta') { text += e.delta; tell({ t: 'text', d: e.delta }); }
          else if (e.type === 'response.output_item.done') items.push(e.item);
          else if (e.type === 'response.completed') done = true;
          else if (e.type === 'response.failed') throw problem(0, e.response?.error, id);
          else if (e.type === 'response.incomplete') throw new Refused('failed', 'ChatGPT stopped before the end of the answer.');
          else if (e.type === 'error') throw problem(0, e.error || e, id);
        }
        if (!done) throw new Refused('failed', 'The connection to ChatGPT broke off.');
        const calls = items.filter((i) => i.type === 'function_call');
        if (!calls.length) {
          // a model tries a rule, says that it is done, and sometimes forgets to hand the rule over: the page needs it to show and check it.
          // It may also have decided against it, so the page says that it was only tried.
          if (fits.size && !/"rules"\s*:/.test(text)) tell({ t: 'text', d: `\n\n\`\`\`json\n${JSON.stringify({ rules: [...fits.values()], tried: true })}\n\`\`\`` });
          return { model: chosen };
        }
        // what the model wrote before it looked something up is not the answer
        tell({ t: 'again' });
        // nothing is stored at OpenAI, so a thought can only go back when it came with its content
        input.push(...items.filter((i) => i.type !== 'reasoning' || i.encrypted_content));
        for (const c of calls) {
          const name = String(c.name).replace(`${SPACE}.`, '');
          tell({ t: 'tool', name });
          let output;
          try {
            const args = JSON.parse(c.arguments || '{}');
            output = await tools.call(name, args, form);
            if (name === 'add_rule' && /"added":\s*true/.test(output)) fits.set(`${args.target}|${args.property}`, { target: args.target, property: args.property, expression: args.expression });
          } catch (e) { output = `The tool failed: ${String(e?.message || e).slice(0, 300)}`; }
          input.push({ type: 'function_call_output', call_id: c.call_id, output });
        }
      }
    }
  };
}
