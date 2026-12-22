/**
 * The round trip with the reader's own assistant: a prompt to copy, a box for the answer, and every rule in that
 * answer checked and tried on the opened form. This page sends nothing; the reader carries the text.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { fieldAt, nameOf, type OpenForm } from './formFile';
import { applyRule, makePrompt, readAnswer, type AnswerRule } from './roundTrip';
import { Copy } from './Copy';

const NAMES: Record<string, string> = { hide: 'Hide', readonly: 'Read only', required: 'Required', disabled: 'Disabled', options: 'Options', value: 'Value' };
const STATUS = { ok: 'Can be added', check: 'Look at the note first', stop: 'Cannot be added' };
// kept while the site is open: the reader is away in another tab in between
let kept = { question: '', answer: '' };

export default function OwnAssistant({ form, ask, onAdd, live }: {
  form: OpenForm;
  /** a question that comes from the other tab */
  ask?: string;
  onAdd: (next: OpenForm, did: string) => void;
  /** the rule in a running form; `next` is the form with the rule in it */
  live: (next: OpenForm, rule: AnswerRule) => ReactNode;
}) {
  const [question, setQuestion] = useState(ask || kept.question);
  const [answer, setAnswer] = useState(kept.answer);
  const [trying, setTrying] = useState('');
  const type = (q: string) => { kept = { ...kept, question: q }; setQuestion(q); };
  const paste = (a: string) => { kept = { ...kept, answer: a }; setAnswer(a); setTrying(''); };
  const prompt = useMemo(() => makePrompt(form, question), [form, question]);
  const result = useMemo(() => (answer.trim() ? readAnswer(answer, form) : null), [answer, form]);
  const idOf = (r: AnswerRule) => `${r.target}|${r.key}`;
  const nameFor = (r: AnswerRule) => { const f = fieldAt(form, r.target); return f ? nameOf(form, f) : r.name; };
  const isIn = (r: AnswerRule) => r.existing === r.expression;

  return (
    <div className="own" data-testid="own">
      <ol className="own-steps">
        <li>
          <label htmlFor="own-q"><b>Write what you want.</b></label>
          <textarea id="own-q" rows={2} value={question} onChange={(e) => type(e.target.value)} placeholder="Require the phone when the request is urgent, and offer only two options when…" data-testid="own-question" />
          <div className="ask-actions"><Copy label="Copy the prompt" text={prompt} disabled={!question.trim()} primary /></div>
          <details className="own-what"><summary>What is in it</summary>
            <p className="small">Your sentence, the keys, types and option values of the fields, the rules that are in the form now, and how to write FEEL for Form.js. A label is added only where a key says nothing. No data of a filled in form.</p>
            <pre tabIndex={0} aria-label="The prompt" data-testid="own-prompt">{prompt}</pre>
          </details>
        </li>
        <li>
          <p><b>Give it to your assistant.</b> <span className="small">Any chat works, for example <a href="https://chatgpt.com/" target="_blank" rel="noreferrer">ChatGPT</a>, <a href="https://claude.ai/new" target="_blank" rel="noreferrer">Claude</a> or <a href="https://gemini.google.com/app" target="_blank" rel="noreferrer">Gemini</a>. This page sends nothing there: you paste the prompt yourself.</span></p>
        </li>
        <li>
          <label htmlFor="own-a"><b>Paste the whole answer here.</b> <span className="small">Every rule in it is checked and tried on your form before you add it.</span></label>
          <textarea id="own-a" rows={3} value={answer} onChange={(e) => paste(e.target.value)} spellCheck={false} data-testid="own-answer" />
        </li>
      </ol>
      {result && (
        <div className="own-result" data-testid="own-result" aria-live="polite">
          {result.messages.map((m, i) => <p key={i} className="ask-note">{m}</p>)}
          {result.rules.map((r) => (
            <section key={idOf(r)} className={`own-rule ${r.status}`} data-testid="own-rule" aria-label={`${NAMES[r.property]} on ${r.label || r.name}`}>
              <p className="own-head"><b>{NAMES[r.property]}</b> on {nameFor(r)} <span className="own-status">{isIn(r) ? 'In your form' : STATUS[r.status]}</span></p>
              <code>{r.expression}</code>
              {r.why && <p className="small">The assistant says: {r.why}</p>}
              {(isIn(r) ? [] : r.problems).map((p, i) => <p key={i} className={`fr-problem ${p.level}`}>{p.message}</p>)}
              {r.existing && !isIn(r) && <p className="small">It replaces: <code className="own-old">{r.existing}</code></p>}
              {r.rows.length > 0 && r.status !== 'stop' && !isIn(r) && (
                <table className="ask-table"><thead><tr><th>When</th><th>The field</th></tr></thead>
                  <tbody>{r.rows.slice(0, 8).map((row, i) => <tr key={i}><td>{row.given}</td><td>{row.result}</td></tr>)}</tbody></table>
              )}
              {r.status !== 'stop' && !isIn(r) && (
                <div className="ask-actions">
                  <button type="button" className="btn primary" onClick={() => onAdd(applyRule(form, r), `${NAMES[r.property]} on ${nameFor(r)}, from your assistant`)} data-testid="own-add">Add it</button>
                  <button type="button" className="btn" aria-expanded={trying === idOf(r)} onClick={() => setTrying(trying === idOf(r) ? '' : idOf(r))} data-testid="own-try">{trying === idOf(r) ? 'Close the form' : 'Try it in the form'}</button>
                </div>
              )}
              {trying === idOf(r) && r.status !== 'stop' && live(applyRule(form, r), r)}
            </section>
          ))}
          {result.loose.map((e) => <pre key={e} className="ask-code"><code>{e}</code></pre>)}
          {result.repair && <div className="own-repair"><p>Something has to be corrected. Send this back to your assistant and paste its new answer above.</p><Copy label="Copy the correction" text={result.repair} /></div>}
        </div>
      )}
    </div>
  );
}
