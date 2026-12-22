/**
 * "Ask": a panel at the right edge that stays open while the reader works (it does not block
 * the page). Everything runs here; no question leaves the browser.
 */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from '../router';
import { renderMarkdown, routeLinks } from '../markdown';
import { USES, buildPrompt } from '../feel/playground';
import { ask, type Answer, type Link as PageLink } from './ask';
import { looksLikeRule } from './rules';
import { formAtHand, sendToPlayground } from './bridge';
import { startersFor } from './hints';
import { Mic } from './Mic';
import { Copy } from './Copy';
import FormRules, { openedForm } from './FormRules';
import './ask.css';

type Turn = { q: string; a: Answer | null };
// kept while the site is open, so moving between pages does not lose the conversation
let history: Turn[] = [];
let lastTab: 'ask' | 'form' = 'ask';
let lastBig = false;

export default function AskPanel({ onClose, start }: { onClose: () => void; start?: 'ask' | 'form' }) {
  const { go, path } = useRouter();
  const [turns, setTurns] = useState<Turn[]>(history);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(start || lastTab);
  const [big, setBig] = useState(lastBig);
  const grow = (b: boolean) => { lastBig = b; setBig(b); };
  const [sentence, setSentence] = useState<string>();
  const show = (t: 'ask' | 'form') => { lastTab = t; setTab(t); };
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState(formAtHand);
  // the page may still be loading its form, or the reader may go to another page
  useEffect(() => {
    const look = () => setForm((old) => { const f = formAtHand(); return JSON.stringify(f) === JSON.stringify(old) ? old : f; });
    look();
    const t = window.setInterval(look, 600);
    return () => window.clearInterval(t);
  }, [path, tab]);

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => {
    history = turns.slice(-20);
    // show the start of the newest answer, not its end
    log.current?.querySelector('.ask-turn:last-child')?.scrollIntoView({ block: 'start' });
  }, [turns]);

  /** A ready question is answered with the form it was written from: the page's form may arrive in between. */
  const send = async (text: string, from = formAtHand()) => {
    const question = text.trim();
    if (!question || busy) return;
    setQ('');
    setBusy(true);
    setTurns((t) => [...t, { q: question, a: null }]);
    let a: Answer;
    try { a = await ask(question, from); } catch { a = { kind: 'unknown', why: 'The docs could not be loaded. Check the connection and ask again.', more: [] }; }
    setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a } : x)));
    setBusy(false);
    input.current?.focus();
  };

  return (
    <aside className={`ask ${tab === 'form' ? 'wide' : ''} ${big ? 'big' : ''}`} aria-label="Ask the guide" data-testid="ask" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="ask-head">
        <div><b>Ask the guide</b><span className="small">Runs in this page. Nothing is sent.</span></div>
        {tab === 'ask' && turns.length > 0 && <button type="button" className="linkish" onClick={() => setTurns([])} data-testid="ask-clear">Clear</button>}
        <button type="button" className="ask-close ask-size" onClick={() => grow(!big)} aria-label={big ? 'Make the panel smaller' : 'Make the panel larger'} title={big ? 'Smaller' : 'Larger'} data-testid="ask-size">
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d={big ? 'M16.5 3.5 11.5 8.5M11.5 4v4.5H16M3.5 16.5l5-5M8.5 16v-4.5H4' : 'M11.5 8.5l5-5M12 3.5h4.5V8M8.5 11.5l-5 5M8 16.5H3.5V12'} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="ask-close" onClick={onClose} aria-label="Close" data-testid="ask-close">×</button>
      </div>
      <div className="ask-tabs" role="tablist" aria-label="What to do" onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { show(tab === 'ask' ? 'form' : 'ask'); (e.currentTarget.querySelector('[aria-selected=false]') as HTMLElement)?.focus(); } }}>
        <button type="button" role="tab" id="ask-tab-ask" aria-selected={tab === 'ask'} aria-controls="ask-body" tabIndex={tab === 'ask' ? 0 : -1} onClick={() => show('ask')} data-testid="ask-tab-ask">Ask a question</button>
        <button type="button" role="tab" id="ask-tab-form" aria-selected={tab === 'form'} aria-controls="ask-body" tabIndex={tab === 'form' ? 0 : -1} onClick={() => show('form')} data-testid="ask-tab-form">Rules for my form</button>
      </div>
      {tab === 'form' && <div className="ask-log" id="ask-body" role="tabpanel" aria-labelledby="ask-tab-form" tabIndex={0}><FormRules go={go} sentence={sentence} onSentenceUsed={() => setSentence(undefined)} onOpened={() => grow(true)} /></div>}
      {tab === 'ask' && <><div className="ask-log" id="ask-body" ref={log} role="tabpanel" aria-labelledby="ask-tab-ask" tabIndex={0} aria-live="polite" data-testid="ask-log">
        {turns.length === 0 && (
          <div className="ask-start">
            <p>Describe a rule and I write the FEEL. Paste a FEEL expression and I check it. Or ask about Form.js: I answer from this guide, with the page.</p>
            <p className="small">{form ? `I can see ${form.label}: ${form.fields.slice(0, 5).map((f) => f.key).join(', ')}${form.fields.length > 5 ? '…' : ''}.` : 'Open a form in the Studio or the FEEL page and I use its fields.'} I am not a language model: I do not make things up, but I miss some questions.</p>
            {startersFor(path, form).map((s) => <button key={s} type="button" className="ask-chip" onClick={() => send(s, form)}>{s}</button>)}
          </div>
        )}
        {turns.map((t, i) => (
          <div className="ask-turn" key={i}>
            <p className="ask-q">{t.q}</p>
            {t.a ? <AnswerView a={t.a} q={t.q} go={go} again={send} toForm={openedForm() ? () => { setSentence(t.q); show('form'); } : undefined} /> : <p className="ask-a small" role="status"><span className="loading-mark" aria-hidden="true" /> Looking…</p>}
          </div>
        ))}
      </div>
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(q); }}>
        <textarea ref={input} rows={2} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Your question" placeholder="Require a phone when priority is high…" data-testid="ask-input"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(q); } }} />
        <Mic onText={setQ} />
        <button type="submit" className="btn primary" disabled={!q.trim() || busy} data-testid="ask-send">Ask</button>
      </form></>}
    </aside>
  );
}

function Pages({ title, list, go }: { title: string; list: PageLink[]; go: (to: string) => void }) {
  if (!list.length) return null;
  return <div className="ask-more"><span className="small">{title}</span>{list.map((l) => <button key={l.url} type="button" className="linkish" onClick={() => go(l.url)}>{l.title}</button>)}</div>;
}

function AnswerView({ a, q, go, again, toForm }: { a: Answer; q: string; go: (to: string) => void; again: (q: string) => void; toForm?: () => void }) {
  if (a.kind === 'rule') {
    const { rule } = a;
    const label = USES.find((u) => u.id === rule.use)!.label;
    const open = () => { sendToPlayground({ body: rule.body, use: rule.use, target: rule.target, fields: rule.fields }); go('/feel'); };
    return (
      <div className="ask-a" data-testid="ask-rule">
        <p>Put this on <b>{label}</b>{rule.target ? <> of <code>{rule.target}</code></> : null}:</p>
        <pre className="ask-code"><code data-testid="ask-expression">={rule.body}</code></pre>
        {a.missed && <p className="ask-note" data-testid="ask-missed">The rest I did not understand: {a.missed}</p>}
        <p className="small">I read: {rule.read.join(' ')}.{rule.use === 'hide' && ' Hide is negative logic: the rule is true when the field must be hidden.'}</p>
        <table className="ask-table"><thead><tr><th>When</th><th>The field {rule.use === 'binding' ? 'gets' : ''}</th></tr></thead><tbody>{a.rows.map((r) => <tr key={r.given}><td>{r.given}</td><td>{r.result}</td></tr>)}</tbody></table>
        {rule.notes.map((n) => <p key={n} className="ask-note">{n}</p>)}
        <div className="ask-actions"><Copy text={'=' + rule.body} /><button type="button" className="btn" onClick={open} data-testid="ask-open-feel">Try it on the FEEL page</button>{toForm && <button type="button" className="btn" onClick={toForm} data-testid="ask-to-form">Put it in my form</button>}</div>
        {a.next?.map((n, i) => <AnswerView key={i} a={n} q={q} go={go} again={again} />)}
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
  const example = startersFor('/feel', f)[0];
  const ruleTrouble = looksLikeRule(q);
  const prompt = `${q}\n\nAnswer for bpmn-io Form.js 2.3. Docs written for agents: https://samabaasi.github.io/formjs/llms.txt`;
  return (
    <div className="ask-a" data-testid="ask-unknown">
      <p>{a.why}</p>
      {ruleTrouble && <p className="small">Try: <button type="button" className="linkish" onClick={() => again(example)}>{example}</button></p>}
      <Pages title="Closest pages:" list={a.more} go={go} />
      <div className="ask-actions"><Copy label="Copy as a prompt for your own AI" text={ruleTrouble && f ? buildPrompt({ fields: f.fields, use: 'hide', sentence: q }) : prompt} /></div>
    </div>
  );
}
