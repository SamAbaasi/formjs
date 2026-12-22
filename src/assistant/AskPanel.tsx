/**
 * "Ask": a panel at the right edge that stays open while the reader works (it does not block
 * the page). Everything runs here; no question leaves the browser.
 */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from '../router';
import { renderMarkdown, routeLinks } from '../markdown';
import { USES, buildPrompt } from '../feel/playground';
import { ask, type Answer, type Link as PageLink } from './ask';
import { formAtHand, sendToPlayground } from './bridge';
import './ask.css';

type Turn = { q: string; a: Answer | null };
// kept while the site is open, so moving between pages does not lose the conversation
let history: Turn[] = [];

const STARTERS = ['Show the comment only when priority is critical', 'priority == "high" && status != "closed"', 'Why does disabled have no effect on my custom field?', 'How do I write a custom component?'];

export default function AskPanel({ onClose }: { onClose: () => void }) {
  const { go } = useRouter();
  const [turns, setTurns] = useState<Turn[]>(history);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const form = formAtHand();

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    history = turns.slice(-20);
    // show the start of the newest answer, not its end
    log.current?.querySelector('.ask-turn:last-child')?.scrollIntoView({ block: 'start' });
  }, [turns]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setQ('');
    setBusy(true);
    setTurns((t) => [...t, { q: question, a: null }]);
    let a: Answer;
    try { a = await ask(question, formAtHand()); } catch { a = { kind: 'unknown', why: 'The docs could not be loaded. Check the connection and ask again.', more: [] }; }
    setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a } : x)));
    setBusy(false);
    input.current?.focus();
  };

  return (
    <aside className="ask" aria-label="Ask the guide" data-testid="ask" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="ask-head">
        <div><b>Ask the guide</b><span className="small">Runs in this page. Nothing is sent.</span></div>
        {turns.length > 0 && <button type="button" className="linkish" onClick={() => setTurns([])} data-testid="ask-clear">Clear</button>}
        <button type="button" className="ask-close" onClick={onClose} aria-label="Close" data-testid="ask-close">×</button>
      </div>
      <div className="ask-log" ref={log} tabIndex={0} aria-label="Questions and answers" aria-live="polite" data-testid="ask-log">
        {turns.length === 0 && (
          <div className="ask-start">
            <p>Describe a rule and I write the FEEL. Paste a FEEL expression and I check it. Or ask about Form.js: I answer from this guide, with the page.</p>
            <p className="small">{form ? `I can see ${form.label}: ${form.fields.slice(0, 5).map((f) => f.key).join(', ')}${form.fields.length > 5 ? '…' : ''}.` : 'Open a form in the Studio or the FEEL page and I use its fields.'} I am not a language model: I do not make things up, but I miss some questions.</p>
            {STARTERS.map((s) => <button key={s} type="button" className="ask-chip" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {turns.map((t, i) => (
          <div className="ask-turn" key={i}>
            <p className="ask-q">{t.q}</p>
            {t.a ? <AnswerView a={t.a} q={t.q} go={go} again={send} /> : <p className="ask-a small" role="status"><span className="loading-mark" aria-hidden="true" /> Looking…</p>}
          </div>
        ))}
      </div>
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(q); }}>
        <textarea ref={input} rows={2} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Your question" placeholder="Require a phone when priority is high…" data-testid="ask-input"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(q); } }} />
        <button type="submit" className="btn primary" disabled={!q.trim() || busy} data-testid="ask-send">Ask</button>
      </form>
    </aside>
  );
}

function Copy({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => {})}>{done ? 'Copied' : label}</button>;
}

function Pages({ title, list, go }: { title: string; list: PageLink[]; go: (to: string) => void }) {
  if (!list.length) return null;
  return <div className="ask-more"><span className="small">{title}</span>{list.map((l) => <button key={l.url} type="button" className="linkish" onClick={() => go(l.url)}>{l.title}</button>)}</div>;
}

function AnswerView({ a, q, go, again }: { a: Answer; q: string; go: (to: string) => void; again: (q: string) => void }) {
  if (a.kind === 'rule') {
    const { rule } = a;
    const label = USES.find((u) => u.id === rule.use)!.label;
    const open = () => { sendToPlayground({ body: rule.body, use: rule.use, target: rule.target, fields: rule.fields }); go('/feel'); };
    return (
      <div className="ask-a" data-testid="ask-rule">
        <p>Put this on <b>{label}</b>{rule.target ? <> of <code>{rule.target}</code></> : null}:</p>
        <pre className="ask-code"><code data-testid="ask-expression">={rule.body}</code></pre>
        <p className="small">I read: {rule.read.join(' ')}.{rule.use === 'hide' && ' Hide is negative logic: the rule is true when the field must be hidden.'}</p>
        <table className="ask-table"><thead><tr><th>When</th><th>The field {rule.use === 'binding' ? 'gets' : ''}</th></tr></thead><tbody>{a.rows.map((r) => <tr key={r.given}><td>{r.given}</td><td>{r.result}</td></tr>)}</tbody></table>
        {rule.notes.map((n) => <p key={n} className="ask-note">{n}</p>)}
        <div className="ask-actions"><Copy text={'=' + rule.body} /><button type="button" className="btn" onClick={open} data-testid="ask-open-feel">Try it on the FEEL page</button></div>
      </div>
    );
  }
  if (a.kind === 'check') {
    return (
      <div className="ask-a" data-testid="ask-check">
        {a.problems.length === 0 ? <p><b>No problem found.</b> It is valid FEEL and has none of the known traps. Try it with real values on the FEEL page.</p> : (
          <ul className="ask-problems">{a.problems.map((p, i) => <li key={i} className={p.level}><b>{p.level === 'error' ? 'Error' : 'Trap'}</b> {p.message}</li>)}</ul>
        )}
        {a.fixed && <><p>In FEEL:</p><pre className="ask-code"><code data-testid="ask-expression">{a.fixed}</code></pre></>}
        <div className="ask-actions">
          {a.fixed && <Copy text={a.fixed} />}
          <button type="button" className="btn" onClick={() => { sendToPlayground({ body: (a.fixed || a.expression).slice(1), use: 'hide', fields: formAtHand()?.fields || [] }); go('/feel'); }}>Try it on the FEEL page</button>
        </div>
      </div>
    );
  }
  if (a.kind === 'doc') {
    return (
      <div className="ask-a" data-testid="ask-doc">
        <p className="ask-from"><button type="button" className="linkish" onClick={() => go(a.page.url)} data-testid="ask-page">{a.page.title}</button>{a.heading ? <span className="small"> › {a.heading}</span> : null}</p>
        <div className="ask-md" onClick={routeLinks(go)} dangerouslySetInnerHTML={{ __html: renderMarkdown(a.md) }} />
        <Pages title="Also:" list={a.more} go={go} />
      </div>
    );
  }
  const f = formAtHand();
  const prompt = `${q}\n\nAnswer for bpmn-io Form.js 1.21. Docs written for agents: https://samabaasi.github.io/formjs/llms.txt`;
  return (
    <div className="ask-a" data-testid="ask-unknown">
      <p>{a.why}</p>
      {a.why.includes('condition') && <p className="small">Try: <button type="button" className="linkish" onClick={() => again('Hide the comment when status is closed')}>Hide the comment when status is closed</button></p>}
      <Pages title="Closest pages:" list={a.more} go={go} />
      <div className="ask-actions"><Copy label="Copy as a prompt for your own AI" text={a.why.includes('condition') && f ? buildPrompt({ fields: f.fields, use: 'hide', sentence: q }) : prompt} /></div>
    </div>
  );
}
