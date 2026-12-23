/**
 * The round trip with the reader's own assistant, without a download: one button copies the prompt and opens the chat,
 * one takes the answer from the clipboard, and every rule in that answer is checked and tried on the opened form.
 * This page sends nothing; the reader carries the text.
 */
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { OpenForm } from './formFile';
import { makePrompt, readAnswer, type AnswerRule } from './roundTrip';
import { RuleCard } from './RuleCard';
import { Copy, copyNow } from './Copy';

// kept while the site is open: the reader is away in another tab in between
let kept = { question: '', answer: '', copied: '' };

const CHATGPT = 'https://chatgpt.com/';
const OTHERS = [['Claude', 'https://claude.ai/new'], ['Gemini', 'https://gemini.google.com/app']] as const;
const same = (a: string, b: string) => !!a.trim() && a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();

const OURS = 'This is the text from this page, not the answer. Send it in the chat, copy what your assistant writes, and paste that.';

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
  /** the last prompt that went to the clipboard */
  const [copied, setCopied] = useState(kept.copied);
  const [noCopy, setNoCopy] = useState(false);
  const [noPaste, setNoPaste] = useState('');
  /** the answer came with the button: go to what was found in it */
  const [pasted, setPasted] = useState(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const found = useRef<HTMLDivElement>(null);
  const type = (q: string) => { kept = { ...kept, question: q }; setQuestion(q); };
  const take = (a: string) => { kept = { ...kept, answer: a }; setAnswer(a); setNoPaste(''); };
  const prompt = useMemo(() => makePrompt(form, question), [form, question]);
  const isPrompt = same(answer, prompt) || same(answer, copied);
  const result = useMemo(() => (answer.trim() && !isPrompt ? readAnswer(answer, form) : null), [answer, form, isPrompt]);
  const idOf = (r: AnswerRule) => `${r.target}|${r.key}`;
  const ready = !!question.trim();
  const away = ready && copied === prompt;

  useEffect(() => { if (pasted) found.current?.scrollIntoView({ block: 'nearest' }); }, [pasted]);

  const note = () => { kept = { ...kept, copied: prompt }; setCopied(prompt); setNoCopy(false); };
  /** The link opens the chat by itself; it stays here when nothing could be copied. */
  const carry = (e: MouseEvent) => { if (copyNow(prompt)) note(); else { e.preventDefault(); setNoCopy(true); } };
  const paste = async () => {
    let text: string;
    try { text = await navigator.clipboard.readText(); } catch { setNoPaste('Your browser did not let this page read the clipboard. Paste the answer into the box yourself.'); box.current?.focus(); return; }
    if (!text.trim()) { setNoPaste('There is no text in the clipboard. Copy the answer in the chat first.'); return; }
    // the reader comes back without the answer: what is in the box stays
    if ([prompt, copied, result?.repair || ''].some((x) => same(text, x))) { setNoPaste(OURS); return; }
    take(text); setPasted((n) => n + 1);
  };

  return (
    <div className="own" data-testid="own">
      <ol className="own-steps">
        <li>
          <label htmlFor="own-q"><b>Write what you want.</b></label>
          <textarea id="own-q" rows={2} value={question} onChange={(e) => type(e.target.value)} placeholder="Require the phone when the request is urgent, and offer only two options when…" data-testid="own-question" />
          <div className="ask-actions">
            {ready ? <a className={away ? 'btn' : 'btn primary'} href={CHATGPT} target="_blank" rel="noreferrer" onClick={carry} data-testid="own-open">Copy and open ChatGPT</a>
              : <button type="button" className="btn primary" disabled data-testid="own-open">Copy and open ChatGPT</button>}
          </div>
          {ready && <p className="small own-other">Or use {OTHERS.map(([name, url], i) => <span key={name}>{i ? ', ' : ''}<a href={url} target="_blank" rel="noreferrer" aria-label={`Copy and open ${name}`} onClick={carry}>{name}</a></span>)}, or <button type="button" className="linkish" onClick={() => (copyNow(prompt) ? note() : setNoCopy(true))} data-testid="own-copy">only copy the prompt</button>.</p>}
          <p className={noCopy ? 'ask-note' : 'small own-said'} role="status" data-testid="own-said">{noCopy ? 'Your browser did not let this page copy. Open “What is in it”, copy the text there, and paste it into your chat.' : away ? 'The prompt is copied.' : ''}</p>
          <details className="own-what"><summary>What is in it</summary>
            <p className="small">Your sentence, the keys, types and option values of the fields, the rules that are in the form now, and how to write FEEL for Form.js. A label is added only where a key says nothing. Parts without a value, such as a text, a picture or a group, go with their id and their name or first words. No data of a filled in form.</p>
            <pre tabIndex={0} aria-label="The prompt" data-testid="own-prompt">{prompt}</pre>
          </details>
        </li>
        <li>
          <p><b>Paste it into the chat and send it.</b> <span className="small">This page sends nothing: you paste it yourself. Then copy the whole answer there and come back.</span></p>
        </li>
        <li>
          <p id="own-back"><b>Bring the answer back.</b> <span className="small">Every rule in it is checked and tried on your form before you add it.</span></p>
          <div className="ask-actions"><button type="button" className={away && !answer.trim() ? 'btn primary' : 'btn'} onClick={paste} data-testid="own-paste">Paste the answer</button></div>
          {noPaste && <p className="ask-note" role="alert" data-testid="own-no-paste">{noPaste}</p>}
          <textarea ref={box} rows={3} value={answer} onChange={(e) => take(e.target.value)} placeholder="Or paste it here yourself" aria-labelledby="own-back" spellCheck={false} data-testid="own-answer" />
        </li>
      </ol>
      <div ref={found} aria-live="polite">
        {isPrompt && <p className="ask-note" data-testid="own-is-prompt">{OURS}</p>}
        {result && (
          <div className="own-result" data-testid="own-result">
            {result.messages.map((m, i) => <p key={i} className="ask-note">{m}</p>)}
            {result.rules.map((r) => (
              <RuleCard key={idOf(r)} form={form} rule={r} onAdd={onAdd} live={live} by="from your assistant" />
            ))}
            {result.loose.map((e) => <pre key={e} className="ask-code"><code>{e}</code></pre>)}
            {result.repair && <div className="own-repair"><p>Something has to be corrected. Send this in the same chat, copy the new answer, and press <b>Paste the answer</b> again.</p><Copy label="Copy the correction" text={result.repair} /></div>}
          </div>
        )}
      </div>
    </div>
  );
}
