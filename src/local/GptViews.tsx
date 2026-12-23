/** What the chat shows when the local program runs: the sign-in, the plan in use, and the answers of ChatGPT. */
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import DOMPurify from 'dompurify';
import { renderMarkdown, routeLinks } from '../markdown';
import { useRouter } from '../router';
import { addStep, openedForm, useWork } from '../assistant/work';
import { formText, type OpenForm } from '../assistant/formFile';
import { readAnswer, type AnswerRule } from '../assistant/roundTrip';
import { askChatGPT, chooseModel, chosenModel, connect, disconnect, look, useChatGPT, welcomed, type Told } from './chatgpt';
import './chatgpt.css';

const RuleCard = lazy(() => import('../assistant/RuleCard').then((m) => ({ default: m.RuleCard })));
const USAGE = 'https://chatgpt.com/settings/usage';
const Usage = ({ children = 'Manage usage', primary }: { children?: string; primary?: boolean }) => <a className={primary ? 'btn primary' : undefined} href={USAGE} target="_blank" rel="noreferrer">{children}</a>;
/** The button as OpenAI gives it: https://developers.openai.com/siwc/website */
const Connect = () => (
  <button type="button" className="gpt-button" data-oai-siwc-button="" onClick={() => connect()} data-testid="gpt-connect">
    <svg viewBox="0 0 21 21" width="21" height="21" aria-hidden="true"><path fill="#fff" d="M11.8102 19.1625C11.2327 19.1625 10.6841 19.0528 10.1643 18.8334C9.64459 18.6139 9.18259 18.3078 8.77834 17.9151C8.33944 18.0653 7.88322 18.1404 7.40967 18.1404C6.63582 18.1404 5.91972 17.9498 5.26137 17.5686C4.60302 17.1875 4.07172 16.6677 3.66747 16.0094C3.27477 15.351 3.07842 14.6176 3.07842 13.8091C3.07842 13.4742 3.12462 13.1103 3.21702 12.7176C2.75502 12.2903 2.39697 11.7994 2.14287 11.245C1.88877 10.679 1.76172 10.09 1.76172 9.47785C1.76172 8.85415 1.89454 8.25355 2.16019 7.67605C2.42584 7.09855 2.79544 6.6019 3.26899 6.1861C3.75409 5.75875 4.31427 5.46422 4.94952 5.30252C5.07657 4.64417 5.34222 4.05512 5.74647 3.53537C6.16227 3.00407 6.67047 2.58827 7.27107 2.28797C7.87167 1.98767 8.51269 1.83752 9.19414 1.83752C9.77164 1.83752 10.3203 1.94725 10.84 2.1667C11.3598 2.38615 11.8218 2.69222 12.226 3.08492C12.6649 2.93477 13.1211 2.8597 13.5947 2.8597C14.3685 2.8597 15.0846 3.05027 15.743 3.43142C16.4013 3.81257 16.9269 4.33232 17.3196 4.99067C17.7238 5.64902 17.9259 6.38245 17.9259 7.19095C17.9259 7.5259 17.8797 7.88973 17.7873 8.28242C18.2493 8.70977 18.6074 9.20643 18.8615 9.77238C19.1156 10.3268 19.2426 10.91 19.2426 11.5222C19.2426 12.1459 19.1098 12.7465 18.8442 13.324C18.5785 13.9015 18.2031 14.4039 17.718 14.8313C17.2445 15.2471 16.6901 15.5358 16.0548 15.6975C15.9278 16.3559 15.6564 16.9449 15.2406 17.4647C14.8363 17.996 14.3339 18.4118 13.7333 18.7121C13.1327 19.0124 12.4917 19.1625 11.8102 19.1625ZM7.53094 16.9969C8.10844 16.9969 8.61087 16.8756 9.03822 16.6331L12.2953 14.762C12.4108 14.6811 12.4686 14.5714 12.4686 14.4328V12.9429L8.27592 15.351C8.02182 15.5012 7.76772 15.5012 7.51362 15.351L4.23919 13.4626C4.23919 13.4973 4.23342 13.5377 4.22187 13.5839C4.22187 13.6301 4.22187 13.6994 4.22187 13.7918C4.22187 14.3808 4.36047 14.9237 4.63767 15.4203C4.92642 15.9054 5.32489 16.2866 5.83309 16.5638C6.34129 16.8525 6.90724 16.9969 7.53094 16.9969ZM7.70419 14.1729C7.77349 14.2076 7.83702 14.2249 7.89477 14.2249C7.95252 14.2249 8.01027 14.2076 8.06802 14.1729L9.36739 13.4279L5.19207 11.0024C4.93797 10.8523 4.81092 10.6271 4.81092 10.3268V6.56725C4.23342 6.82135 3.77142 7.21405 3.42492 7.74535C3.07842 8.2651 2.90517 8.8426 2.90517 9.47785C2.90517 10.0438 3.04954 10.5866 3.33829 11.1064C3.62704 11.6261 4.00242 12.0189 4.46442 12.2845L7.70419 14.1729ZM11.8102 18.0191C12.4224 18.0191 12.9768 17.8805 13.4734 17.6033C13.9701 17.3261 14.3628 16.9449 14.6515 16.4598C14.9403 15.9747 15.0846 15.4319 15.0846 14.8313V11.0891C15.0846 10.9505 15.0269 10.8465 14.9114 10.7772L13.5947 10.0149V14.8486C13.5947 15.1489 13.4676 15.3741 13.2135 15.5243L9.93912 17.4127C10.5051 17.817 11.1288 18.0191 11.8102 18.0191ZM12.4686 11.6781V9.32192L10.5108 8.21312L8.53579 9.32192V11.6781L10.5108 12.7869L12.4686 11.6781ZM7.40967 6.15145C7.40967 5.85115 7.53672 5.62592 7.79082 5.47577L11.0652 3.58735C10.4993 3.1831 9.87559 2.98097 9.19414 2.98097C8.58199 2.98097 8.02759 3.11957 7.53094 3.39677C7.03429 3.67397 6.64159 4.05512 6.35284 4.54022C6.07564 5.02532 5.93704 5.56817 5.93704 6.16878V9.89365C5.93704 10.0323 5.99479 10.142 6.11029 10.2228L7.40967 10.9851V6.15145ZM16.2108 14.4328C16.7883 14.1787 17.2445 13.786 17.5794 13.2547C17.9259 12.7234 18.0992 12.1459 18.0992 11.5222C18.0992 10.9562 17.9548 10.4134 17.6661 9.89365C17.3773 9.3739 17.0019 8.9812 16.5399 8.71555L13.3002 6.84445C13.2309 6.79825 13.1673 6.78092 13.1096 6.79248C13.0518 6.79248 12.9941 6.8098 12.9363 6.84445L11.637 7.5721L15.8296 10.0149C15.9567 10.0842 16.0491 10.1766 16.1068 10.2921C16.1761 10.3961 16.2108 10.5231 16.2108 10.6733V14.4328ZM12.7284 5.6317C12.9825 5.47 13.2366 5.47 13.4907 5.6317L16.7825 7.55477C16.7825 7.47393 16.7825 7.36997 16.7825 7.24292C16.7825 6.68852 16.6439 6.163 16.3667 5.66635C16.101 5.15815 15.7141 4.7539 15.2059 4.4536C14.7093 4.1533 14.1318 4.00315 13.4734 4.00315C12.8959 4.00315 12.3935 4.12442 11.9661 4.36697L8.70904 6.23808C8.59354 6.31892 8.53579 6.42865 8.53579 6.56725V8.0572L12.7284 5.6317Z" /></svg>Continue with ChatGPT</button>
);
function WhatIsSent() {
  const { go } = useRouter();
  return <button type="button" className="linkish" onClick={() => go('/docs/chatgpt')}>What is sent</button>;
}
/** The sign-in happens in another tab: look again when the reader comes back. */
const useLook = () => useEffect(() => { look(); const again = () => { if (!document.hidden) look(); }; window.addEventListener('focus', again); document.addEventListener('visibilitychange', again); return () => { window.removeEventListener('focus', again); document.removeEventListener('visibilitychange', again); }; }, []);

/** The offer, or what is wrong with the connection. `quiet`: no offer now, the guide has an answer itself. */
export function Offer({ quiet }: { quiet?: boolean }) {
  const s = useChatGPT();
  useLook();
  if (!s) return null;
  if (!s.signedIn) return quiet ? null : (
    <section className="gpt-card" data-testid="gpt-offer"><b>Use your ChatGPT plan</b>
      <p className="small">When this guide has no answer, your own ChatGPT gives one here. Only then your question goes to OpenAI and, when the answer needs it, what is in the opened form: labels, keys, options, rules and the texts in it.</p>
      <div className="ask-actions"><Connect /><WhatIsSent />{s.email && <button type="button" className="linkish" onClick={() => connect(true)} data-testid="gpt-other">Use another account</button>}</div></section>
  );
  if (!s.plan) return <section className="gpt-card" data-testid="gpt-no-plan"><b>ChatGPT is not connected yet</b><p className="small">You signed in, but did not allow this guide to use your plan. The guide answers by itself until you do.</p><div className="ask-actions"><Connect /><button type="button" className="linkish" onClick={() => connect(true)}>Use another account</button></div></section>;
  if (s.problem) return <section className="gpt-card" role="alert" data-testid="gpt-problem"><b>{s.problem.message}</b><p className="small">Until then the guide answers by itself.</p>{s.problem.code === 'signed_out' ? <Connect /> : <Usage primary />}</section>;
  if (s.welcomed) return null;
  return (
    <section className="gpt-card" role="status" data-testid="gpt-welcome"><b>You're using your ChatGPT plan</b>
      <p className="small">Answers in this chat count toward your ChatGPT plan. You can see and limit it in the ChatGPT settings.</p>
      <div className="ask-actions"><button type="button" className="btn primary" onClick={() => { welcomed(); }}>Got it</button><Usage /></div></section>
  );
}

/** Under the box to write in. */
export function InUse() {
  const s = useChatGPT();
  const [model, setModel] = useState(chosenModel);
  const [left, setLeft] = useState(false);
  useWork();
  const form = openedForm();
  if (!s?.plan) return left ? <p className="gpt-use small" role="status">Signed out here. OpenAI did not confirm it: you can also disconnect the guide in the ChatGPT settings.</p> : null;
  return (
    <p className="gpt-use small" data-testid="gpt-use"><span>Using ChatGPT plan{s.email ? <> · <bdi>{s.email}</bdi></> : null}</span>
      {s.models.length > 1 && <select aria-label="Model" value={s.models.some((m) => m.id === model) ? model : s.models[0].id} onChange={(e) => { chooseModel(e.target.value); setModel(e.target.value); }}>{s.models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>}
      <Usage /><WhatIsSent /><button type="button" className="linkish" onClick={async () => setLeft(!(await disconnect()))} data-testid="gpt-out">Sign out</button>
      {form && <span data-testid="gpt-reads">It can read <bdi>{form.name}</bdi> when it answers.</span>}</p>
  );
}

// The text comes from a model that read forms and pages: no pictures (an address can carry data away), no own styles, no frames.
const clean = (md: string) => DOMPurify.sanitize(renderMarkdown(md), { FORBID_TAGS: ['img', 'picture', 'source', 'video', 'audio', 'svg', 'math', 'style', 'form', 'input', 'textarea', 'select', 'iframe'], FORBID_ATTR: ['style', 'id', 'name', 'srcset', 'ping'], ADD_ATTR: ['target'] });
/** A link that leaves the guide shows where it goes, and opens in its own tab. */
function linked(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const a of doc.querySelectorAll('a[href]')) {
    let to: URL; try { to = new URL(a.getAttribute('href')!, window.location.href); } catch { continue; }
    if (to.origin === window.location.origin) continue;
    a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noreferrer');
    if (!a.textContent!.includes(to.host)) a.append(` (${to.host || to.protocol})`);
  }
  return doc.body.innerHTML;
}
const RULES = /```json\s*(\{\s*"rules"[\s\S]*?\})\s*```/;
const DOING: Record<string, string> = { search_docs: 'Searching the guide', read_doc: 'Reading a page of the guide', list_fields: 'Looking at the fields of your form', check_expression: 'Checking the rule', add_rule: 'Trying the rule in your form' };

/** The rules of a finished answer, checked on the form that is open. */
const rulesOf = (told: Told, form: OpenForm | null) => { const found = told.done && form ? RULES.exec(told.text) : null; return found ? readAnswer(found[1], form!).rules : []; };

/** The local program adds this to a rule that the model tried and did not list in its answer. */
const ONLY_TRIED = /"tried":true\}\s*```/;

export function Reply({ told, onAdd = addStep, live }: { told: Told; onAdd?: (next: OpenForm, did: string) => void; /** the rule in a running form */ live?: (next: OpenForm, rule: AnswerRule) => ReactNode }) {
  const { go } = useRouter();
  const route = useMemo(() => routeLinks(go), [go]);
  const text = told.text.replace(RULES, '').replace(/```json\s*\{\s*"rules"[\s\S]*$/, '').trim();
  const html = useMemo(() => linked(clean(text)), [text]);
  useWork(); // an added rule changes the form
  const form = openedForm();
  const rules = useMemo(() => rulesOf(told, form), [told.done, told.text, form]);
  const working = !told.done && !told.failure;
  return (
    <div className="ask-a gpt-a" data-testid="gpt-answer" aria-busy={working}>
      {text && <div className="ask-md" dir="auto" onClick={(e) => { if ((e.target as HTMLElement).closest('a')?.target !== '_blank') route(e); }} dangerouslySetInnerHTML={{ __html: html }} />}
      {working && !text && <p className="small" role="status">{DOING[told.tools.at(-1) || ''] || (told.tools.length ? 'Looking at your form' : 'ChatGPT is thinking')}…</p>}
      {rules.length > 0 && form && <Suspense fallback={null}>{rules.map((r) => <RuleCard key={`${r.target}|${r.key}`} form={form} rule={r} onAdd={onAdd} live={live} by="from ChatGPT" tried={ONLY_TRIED.test(told.text)} />)}</Suspense>}
      {told.done && <p className="small gpt-by">Written by ChatGPT{rules.length ? '. The rules were checked here' : ''}. It can be wrong.</p>}
      {told.failure && <div className="gpt-fail" role="alert" data-testid="gpt-fail"><p><b>{told.failure.code === 'limit' ? 'Usage limit reached' : 'No answer from ChatGPT'}</b> {told.failure.message}</p>
        {told.failure.detail && <p className="small">{told.failure.detail}</p>}
        <div className="ask-actions">{told.failure.code === 'limit' && <Usage primary />}{['signed_out', 'no_plan'].includes(told.failure.code) && <Connect />}</div></div>}
    </div>
  );
}

/** Under a sentence in "Add a rule": the same sentence and the same form, for ChatGPT. Nothing is sent before the click. */
export function ForRule({ say, read, form, onAdd, live }: { say: string; /** the guide made a rule of it */ read: boolean; form: OpenForm; onAdd: (next: OpenForm, did: string) => void; live: (next: OpenForm, rule: AnswerRule) => ReactNode }) {
  const s = useChatGPT();
  const { path } = useRouter();
  const [told, setTold] = useState<Told | null>(null);
  useLook();
  if (!s || (!s.plan && read)) return null;
  if (!s.plan) return <Offer />;
  const ask = () => { setTold({ text: '', tools: [] }); askChatGPT({ question: say, page: path, form: formText(form), history: [] }, setTold); };
  const button = <><div className="ask-actions"><button type="button" className={read ? 'btn' : 'btn primary'} onClick={ask} data-testid="gpt-rule">{told ? 'Ask ChatGPT again' : 'Ask ChatGPT'}</button><WhatIsSent /></div>
    <p className="small">Sends this sentence to OpenAI. ChatGPT can then look at what is in <bdi>{form.name}</bdi>: labels, keys, options, rules and texts.</p></>;
  const none = !!told?.done && !rulesOf(told, form).length;
  if (!told) return <section className="gpt-card gpt-rule" data-testid="gpt-for-rule"><b>{read ? 'Not what you meant?' : 'Your ChatGPT can try it'}</b>{button}</section>;
  return <section className="gpt-card gpt-rule" data-testid="gpt-for-rule"><p className="ask-q" dir="auto">{say}</p><Reply told={told} onAdd={onAdd} live={live} />{none && <p className="small" role="status" data-testid="gpt-no-rule"><b>No rule came with this answer.</b> It changed nothing in your form, whatever it says.</p>}{(told.failure || none) && button}</section>;
}
