/**
 * The round trip with the reader's own assistant: a prompt to copy, a box for the answer, and every rule in that
 * answer checked and tried on the opened form. This page sends nothing; the reader carries the text.
 */
import { useMemo, useState, type ReactNode } from 'react';
import type { OpenForm } from './formFile';
import { makePrompt, readAnswer, type AnswerRule } from './roundTrip';
import { RuleCard } from './RuleCard';
import { Copy } from './Copy';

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
  const type = (q: string) => { kept = { ...kept, question: q }; setQuestion(q); };
  const paste = (a: string) => { kept = { ...kept, answer: a }; setAnswer(a); };
  const prompt = useMemo(() => makePrompt(form, question), [form, question]);
  const result = useMemo(() => (answer.trim() ? readAnswer(answer, form) : null), [answer, form]);
  const idOf = (r: AnswerRule) => `${r.target}|${r.key}`;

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
            <RuleCard key={idOf(r)} form={form} rule={r} onAdd={onAdd} live={live} by="from your assistant" />
          ))}
          {result.loose.map((e) => <pre key={e} className="ask-code"><code>{e}</code></pre>)}
          {result.repair && <div className="own-repair"><p>Something has to be corrected. Send this back to your assistant and paste its new answer above.</p><Copy label="Copy the correction" text={result.repair} /></div>}
        </div>
      )}
    </div>
  );
}
