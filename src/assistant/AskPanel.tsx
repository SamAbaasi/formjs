/**
 * "Ask": a panel at the right edge that stays open while the reader works (it does not block
 * the page). Everything runs here; no question leaves the browser. Only the local program (local/) can add the reader's
 * own ChatGPT, for what the guide cannot answer.
 */
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useRouter } from '../router';
import { renderMarkdown, routeLinks } from '../markdown';
import { USES, buildPrompt } from '../feel/playground';
import { reply, type Answer, type Link as PageLink, type Said } from './ask';
import { plain } from './about';
import type { CheckStart } from './askCheck';
import { addRules, openedForm, showInCheck, undoLast } from './work';
import { formText, rulesIn, type OpenForm } from './formFile';
import type { AnswerRule } from './roundTrip';
import type { Report } from './reports';
import type { Talk } from './talk';
import { TEXT } from './persian';
import { looksLikeRule } from './rules';
import { formAtHand, sendToPlayground } from './bridge';
import { starterFa, startersFor } from './hints';
import { Mic, readsPersian } from './Mic';
import { Copy } from './Copy';
import { COPY_TEXT, CopyFeel, KEY_OF_USE } from '../feel/CopyFeel';
import FormRules from './FormRules';
import { askChatGPT, localKey, useChatGPT, type Told } from '../local/chatgpt';
import './ask.css';

type Turn = { q: string; a: Answer | null; /** what the next message may refer to */ talk?: Talk; fa?: true; /** the answer of the reader's own ChatGPT (only with the local program) */ gpt?: Told };
// kept while the site is open, so moving between pages does not lose the conversation
let history: Turn[] = [];
let lastTab: 'ask' | 'form' = 'ask';
let lastBig = false;

export default function AskPanel({ onClose, start }: { onClose: () => void; start?: 'ask' | 'form' }) {
  const { go, path } = useRouter();
  const [turns, setTurns] = useState<Turn[]>(history);
  const [q, setQ] = useState('');
  const [persianToo] = useState(readsPersian);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState(start || lastTab);
  const [big, setBig] = useState(lastBig);
  const grow = (b: boolean) => { lastBig = b; setBig(b); };
  const [sentence, setSentence] = useState<string>();
  const [own, setOwn] = useState<string>();
  const show = (t: 'ask' | 'form') => { lastTab = t; setTab(t); };
  /** The Check page shows it; the panel would lie over it. */
  const toCheck = (c: CheckStart) => { showInCheck(c); go('/check'); onClose(); };
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [form, setForm] = useState(formAtHand);
  const chatgpt = useChatGPT()?.plan;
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
    const before = turns.at(-1)?.talk || { rules: [] };
    let r: Said;
    try { r = await reply(question, from, before, openedForm(), turns.at(-1)?.fa); } catch { r = { a: { kind: 'unknown', why: 'The docs could not be loaded. Check the connection and ask again.', more: [] }, talk: before }; }
    const next = await act(r, before);
    setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, ...next } : x)));
    // the guide first; the reader's ChatGPT only for what the guide cannot answer
    if (chatgpt && next.a.kind === 'unknown') await askOwn(question);
    setBusy(false);
    input.current?.focus();
  };
  /** The newest question, answered by the reader's own ChatGPT. */
  const askOwn = async (question: string) => {
    const opened = openedForm();
    const show = (gpt: Told) => setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, gpt } : x)));
    show({ text: '', tools: [] });
    await askChatGPT({ question, page: path, form: opened ? formText(opened) : null, history: turns.filter((t) => t.gpt?.done && t.q !== question).slice(-4).map((t) => ({ q: t.q, a: t.gpt!.text })) }, show);
  };
  const newest = turns.at(-1);
  const stuck = newest?.a?.kind === 'unknown' || newest?.a?.kind === 'maybe';

  return (
    <aside className={`ask ${tab === 'form' ? 'wide' : ''} ${big ? 'big' : ''}`} aria-label="Ask the guide" data-testid="ask" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="ask-head">
        <div><b>Ask the guide</b><span className="small">{chatgpt ? (tab === 'form' ? 'Runs in this page. ChatGPT is asked only when you press its button.' : 'Runs in this page. What it cannot answer goes to your ChatGPT.') : 'Runs in this page. What you type is not sent.'}</span></div>
        {tab === 'ask' && turns.length > 0 && <button type="button" className="linkish" onClick={() => setTurns([])} data-testid="ask-clear">Clear</button>}
        <button type="button" className="ask-close ask-size" onClick={() => grow(!big)} aria-label={big ? 'Make the panel smaller' : 'Make the panel larger'} title={big ? 'Smaller' : 'Larger'} data-testid="ask-size">
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d={big ? 'M16.5 3.5 11.5 8.5M11.5 4v4.5H16M3.5 16.5l5-5M8.5 16v-4.5H4' : 'M11.5 8.5l5-5M12 3.5h4.5V8M8.5 11.5l-5 5M8 16.5H3.5V12'} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="ask-close" onClick={onClose} aria-label="Close" data-testid="ask-close">×</button>
      </div>
      <div className="ask-tabs" role="tablist" aria-label="What to do" onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { show(tab === 'ask' ? 'form' : 'ask'); (e.currentTarget.querySelector('[aria-selected=false]') as HTMLElement)?.focus(); } }}>
        <button type="button" role="tab" id="ask-tab-ask" aria-selected={tab === 'ask'} aria-controls="ask-body" tabIndex={tab === 'ask' ? 0 : -1} onClick={() => show('ask')} data-testid="ask-tab-ask">Ask a question</button>
        <button type="button" role="tab" id="ask-tab-form" aria-selected={tab === 'form'} aria-controls="ask-body" tabIndex={tab === 'form' ? 0 : -1} onClick={() => { setOwn(undefined); show('form'); }} data-testid="ask-tab-form">Add a rule</button>
      </div>
      {tab === 'form' && <div className="ask-log" id="ask-body" role="tabpanel" aria-labelledby="ask-tab-form" tabIndex={0}><FormRules go={go} sentence={sentence} own={own} onCheck={() => toCheck({ tab: 'mistakes' })} onSentenceUsed={() => setSentence(undefined)} onOpened={() => grow(true)} /></div>}
      {tab === 'ask' && <><div className="ask-log" id="ask-body" ref={log} role="tabpanel" aria-labelledby="ask-tab-ask" tabIndex={0} aria-live="polite" data-testid="ask-log">
        {localKey() && turns.length === 0 && <Suspense fallback={null}><Local.Offer /></Suspense>}
        {turns.length === 0 && (
          <div className="ask-start">
            <p>Tell me what a field should do, and go on from there: “also when …”, “the same for the phone”, “undo”. Paste a FEEL expression and I check it. Or ask about Form.js: I answer from this guide, with the page.</p>
            <p className="small">{form ? `I can see ${form.label}: ${form.fields.slice(0, 5).map((f) => f.key).join(', ')}${form.fields.length > 5 ? '…' : ''}.` : 'Open a form in the Studio or the FEEL page and I use its fields.'} I am not a language model: I do not make things up, but I miss some questions.</p>
            {!localKey() && <p className="small"><button type="button" className="linkish" onClick={() => go('/docs/chatgpt')} data-testid="ask-own-plan">Use your own ChatGPT or Claude</button></p>}
            {startersFor(path, form).map((s) => <button key={s} type="button" className="ask-chip" onClick={() => send(s, form)}>{s}</button>)}
            {persianToo && starterFa(form) && <button type="button" className="ask-chip" dir="rtl" lang="fa" onClick={() => send(starterFa(form)!, form)}>{starterFa(form)}</button>}
          </div>
        )}
        {turns.map((t, i) => (
          <div className="ask-turn" key={i}>
            <p className="ask-q" dir="auto">{t.q}</p>
            {t.gpt && <Suspense fallback={null}><Local.Reply told={t.gpt} /></Suspense>}
            {t.gpt && !t.gpt.failure ? null : t.a ? <AnswerView a={t.a} fa={t.fa} q={t.q} go={go} again={send} toForm={openedForm() ? (say) => { setSentence(say); show('form'); } : undefined} seeForm={(question) => { setOwn(question); show('form'); }} seeCheck={toCheck} last={i === turns.length - 1} /> : <p className="ask-a small" role="status"><span className="loading-mark" aria-hidden="true" /> Looking…</p>}
          </div>
        ))}
        {chatgpt && newest?.a && !newest.gpt && !busy && !['added', 'undo'].includes(newest.a.kind) && <p className="gpt-instead"><button type="button" className="linkish" onClick={async () => { setBusy(true); await askOwn(newest.q); setBusy(false); }} data-testid="gpt-instead">Ask ChatGPT instead</button></p>}
        {localKey() && turns.length > 0 && <Suspense fallback={null}><Local.Offer quiet={!stuck} /></Suspense>}
      </div>
      <form className="ask-form" onSubmit={(e) => { e.preventDefault(); send(q); }}>
        <textarea ref={input} rows={2} dir="auto" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Your question" placeholder="Require a phone when priority is high…" data-testid="ask-input"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(q); } }} />
        <Mic text={q} onText={setQ} />
        <button type="submit" className="btn primary" disabled={!q.trim() || busy} data-testid="ask-send">Ask</button>
      </form>{localKey() && <Suspense fallback={null}><Local.InUse /></Suspense>}</>}
    </aside>
  );
}

type Turned = { a: Answer; talk?: Talk; fa?: true };
/** "Add it" and "undo" change the opened form; every other answer is shown as it is. */
async function act({ a, talk, fa }: Said, before: Talk): Promise<Turned> {
  if (fa) return (await import('./actFa')).actFa({ a, talk }, before);
  if (a.kind === 'undo') {
    const did = undoLast();
    if (did) return { a: { kind: 'say', md: `Taken back: ${plain(did)}` }, talk };
    return { a: { kind: 'say', md: before.rules.length || before.value ? 'Forgotten. Tell me the next rule.' : 'There is nothing to take back.' }, talk: { rules: [] } };
  }
  if (a.kind !== 'add') return { a, talk };
  if (before.value) {
    const done = (await import('./valueRule')).addValue(before.value);
    if ('no' in done) return { a: { kind: 'say', md: { form: 'Open your form first. Then I can put the rule in it, and you can download it.', fit: 'This rule does not fit the form any more. Say it again.', new: 'This rule is in your form already.' }[done.no] }, talk };
    return { a: { kind: 'added', did: [before.value.say], ...done }, talk };
  }
  const done = addRules(before.rules, a.existing);
  if (done.ok) return { a: { kind: 'added', did: done.did, form: done.form, steps: done.steps }, talk };
  if ('why' in done) return { a: { kind: 'say', md: plain(done.why) }, talk };
  return { a: { kind: 'choose', message: `${done.field} already has a rule for this: ${done.existing}`, picks: [{ label: 'Keep both', say: 'keep both' }, { label: 'Replace the old rule', say: 'replace the old rule' }] }, talk };
}

function Pages({ title, list, go }: { title: string; list: PageLink[]; go: (to: string) => void }) {
  if (!list.length) return null;
  return <div className="ask-more"><span className="small">{title}</span>{list.map((l) => <button key={l.url} type="button" className="linkish" onClick={() => go(l.url)}>{l.title}</button>)}</div>;
}

/** Issues of the form-js project. Their titles were written by other people: shown as text, never as Markdown. */
function Reported({ list, T }: { list?: Report[]; T: (typeof TEXT)['en'] }) {
  if (!list?.length) return null;
  return (
    <div className="ask-more" data-testid="ask-reports"><span className="small">{T.reported}</span>
      {list.map((r) => <span key={r.number} className="ask-report"><a href={r.url} target="_blank" rel="noreferrer"><bdi>{r.title}</bdi></a> <span className="small">{r.version ? <>{r.feature ? T.since : T.fixed} <bdi>{r.version}</bdi></> : T[r.state]}</span></span>)}
    </div>
  );
}

const Local = { Offer: lazy(() => import('../local/GptViews').then((m) => ({ default: m.Offer }))), InUse: lazy(() => import('../local/GptViews').then((m) => ({ default: m.InUse }))), Reply: lazy(() => import('../local/GptViews').then((m) => ({ default: m.Reply }))) };
const RuleCard = lazy(() => import('./RuleCard').then((m) => ({ default: m.RuleCard })));
/** Is this rule in the form now? It may have been added, or taken back, since the answer was given. */
const inForm = (form: OpenForm, r: AnswerRule) => rulesIn(form).some((x) => x.field.at === r.target && x.key === r.key && x.expression === r.expression);

interface ViewProps { a: Answer; fa?: true; q: string; go: (to: string) => void; again: (q: string) => void; toForm?: (sentence: string) => void; /** with a question: to be asked of the reader's own assistant */ seeForm: (question?: string) => void; seeCheck?: (c: CheckStart) => void; last?: boolean }
function AnswerView({ a, fa, q, go, again, toForm, seeForm, seeCheck, last }: ViewProps) {
  const T = TEXT[fa ? 'fa' : 'en'];
  const own = fa ? { dir: 'rtl' as const, lang: 'fa' } : {};
  if (a.kind === 'say') return <div className="ask-a" {...own} data-testid="ask-say"><div className="ask-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.md) }} />{a.check && seeCheck && <div className="ask-actions"><button type="button" className="btn primary" onClick={() => seeCheck(a.check!)} data-testid="ask-see-check">{openedForm() && !a.check.clean ? T.check[a.check.tab] : T.toCheck}</button></div>}</div>;
  if (a.kind === 'card') {
    const form = openedForm();
    return <div className="ask-a" data-testid="ask-card"><p>I read: <b>{a.say}</b></p>{form && <Suspense fallback={null}><RuleCard form={form} rule={a.card.existing !== a.card.expression && inForm(form, a.card) ? { ...a.card, existing: a.card.expression } : a.card} onAdd={() => again('add it')} /></Suspense>}</div>;
  }
  if (a.kind === 'choose') {
    return (
      <div className="ask-a" {...own} data-testid="ask-choose"><p>{a.message}</p>
        <div className="ask-actions">{a.picks.map((p) => <button key={p.say} type="button" className="btn" disabled={!last} onClick={() => again(p.say)} dir="auto">{p.label}</button>)}</div>
      </div>
    );
  }
  if (a.kind === 'added') {
    return (
      <div className="ask-a" {...own} data-testid="ask-added"><p><b>{T.added} <bdi>{a.form}</bdi>.</b> {a.did.join('. ')}. {T.changes(a.steps)}</p>
        <div className="ask-actions"><button type="button" className="btn primary" onClick={() => seeForm()} data-testid="ask-see-form">{T.see}</button><button type="button" className="btn" disabled={!last} onClick={() => again(T.undoSay)}>{T.undo}</button></div>
      </div>
    );
  }
  if (a.kind === 'rule') {
    const { rule } = a;
    const label = USES.find((u) => u.id === rule.use)!.label;
    const open = () => { sendToPlayground({ body: rule.body, use: rule.use, target: rule.target, fields: rule.fields }); go('/feel'); };
    return (
      <div className="ask-a" {...own} data-testid="ask-rule">
        {a.lead && <p data-testid="ask-lead">{a.lead} <b>{a.say}</b></p>}
        <p>{T.put} <b>{label}</b>{rule.target ? <> {T.of} <code dir="ltr">{rule.target}</code></> : null}:</p>
        <CopyFeel body={rule.body} at={KEY_OF_USE[rule.use]} testid="ask-expression" t={COPY_TEXT[fa ? 'fa' : 'en']} />
        <p className="small">{T.read} {rule.read.join(' ')}.{rule.use === 'hide' && T.negative}</p>
        <table className="ask-table"><thead><tr><th>{T.when}</th><th>{rule.use === 'binding' ? T.gets : T.field}</th></tr></thead><tbody>{a.rows.map((r) => <tr key={r.given}><td><bdi>{r.given}</bdi></td><td>{r.result}</td></tr>)}</tbody></table>
        {rule.notes.map((n) => <p key={n} className="ask-note">{n}</p>)}
        <div className="ask-actions"><button type="button" className="btn" onClick={open} data-testid="ask-open-feel">{T.feel}</button>{toForm && <button type="button" className="btn" onClick={() => toForm([a, ...(a.next || [])].map((r) => r.say || q).join('. '))} data-testid="ask-to-form">{T.toForm}</button>}</div>
        {a.next?.map((n, i) => <AnswerView key={i} a={n} fa={fa} q={q} go={go} again={again} seeForm={seeForm} />)}
      </div>
    );
  }
  if (a.kind === 'check') {
    return (
      <div className="ask-a" data-testid="ask-check">
        {a.problems.length === 0 ? <p><b>No problem found.</b> It is valid FEEL and has none of the known traps. Try it with real values on the FEEL page.</p> : (
          <ul className="ask-problems">{a.problems.map((p, i) => <li key={i} className={p.level}><b>{p.level === 'error' ? 'Error' : 'Trap'}</b> {p.message}</li>)}</ul>
        )}
        {a.fixed && <><p>In FEEL:</p><CopyFeel body={a.fixed.replace(/^=\s*/, '')} testid="ask-expression" /></>}
        <div className="ask-actions">
          <button type="button" className="btn" onClick={() => { sendToPlayground({ body: (a.fixed || a.expression).slice(1), use: 'hide', fields: formAtHand()?.fields || [] }); go('/feel'); }}>Try it on the FEEL page</button>
        </div>
      </div>
    );
  }
  if (a.kind === 'doc') {
    return (
      <div className="ask-a" data-testid="ask-doc">
        {fa && <p {...own}>{T.docs}</p>}
        <p className="ask-from"><button type="button" className="linkish" onClick={() => go(a.page.url)} data-testid="ask-page">{a.page.title}</button>{a.heading ? <span className="small"> › {a.heading}</span> : null}</p>
        <div className="ask-md" onClick={routeLinks(go)} dangerouslySetInnerHTML={{ __html: renderMarkdown(a.md) }} />
        {a.unchecked && <p className="ask-note">{T.unchecked}</p>}
        <Pages title={T.also} list={a.more} go={go} />
        <Reported list={a.reports} T={T} />
      </div>
    );
  }
  const prompt = `${q}\n\nAnswer for bpmn-io Form.js 2.3. Docs written for agents: https://samabaasi.github.io/formjs/llms.txt`;
  if (a.kind === 'maybe') {
    return (
      <div className="ask-a" {...own} data-testid="ask-maybe">
        {a.reports[0]?.close && <Reported list={a.reports} T={T} />}
        <p>{T.maybe}</p>
        <ul className="ask-maybe">{a.pages.map((l) => <li key={l.url} dir="ltr" lang="en"><button type="button" className="linkish" onClick={() => go(l.url)}>{l.title}</button>{l.about && <span className="small">{l.about}</span>}</li>)}</ul>
        {!a.reports[0]?.close && <Reported list={a.reports} T={T} />}
        <div className="ask-actions"><Copy label={T.prompt} text={prompt} /></div>
      </div>
    );
  }
  const f = formAtHand();
  const example = startersFor('/feel', f)[0];
  const ruleTrouble = looksLikeRule(q);
  return (
    <div className="ask-a" {...own} data-testid="ask-unknown">
      <p>{a.why}</p>
      {ruleTrouble && !fa && <p className="small">{T.attempt} <button type="button" className="linkish" onClick={() => again(example)}>{example}</button></p>}
      <Pages title={T.closest} list={a.more} go={go} />
      <Reported list={a.reports} T={T} />
      <div className="ask-actions">{(ruleTrouble || fa) && toForm && <button type="button" className="btn" onClick={() => seeForm(q)} data-testid="ask-own">{T.own}</button>}<Copy label={T.prompt} text={(ruleTrouble || fa) && f ? buildPrompt({ fields: f.fields, use: 'hide', sentence: q }) : prompt} /></div>
    </div>
  );
}
