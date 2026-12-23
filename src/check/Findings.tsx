/** The right side of the Check page: one list at a time. First what to fix; the rules, the test cases and plain Form.js behind a link. */
import { useEffect, useMemo, useState } from 'react';
import { applyFix, makeTests, needsOf, testFile, type Finding, type FormCheck, type Need, type Repair, type TestCase } from '../assistant/formCheck';
import { nameOf, rulesIn, saveFile, type OpenForm } from '../assistant/formFile';
import { useCopy } from '../feel/CopyFeel';

export type View = 'mistakes' | 'rules' | 'tests' | 'plain';
const pageUrl = (id: string) => (id.startsWith('issue/') ? `/issues/${id.slice(6)}` : `/docs/${id}`);
export const RULE_NAMES: Record<string, string> = { 'conditional.hide': 'Hide', readonly: 'Read only', readonlyExpression: 'Read only', disabledExpression: 'Disabled', requiredExpression: 'Required', valuesExpression: 'Options', expression: 'Value', feelExpression: 'Value', persistentExpression: 'Persistent', showLatestValueExpression: 'Show latest value' };

/** Large forms take up to a second: the panel says so first, and then calculates. */
export function useLater<T>(make: () => T, on: unknown[]): T | null {
  const [value, setValue] = useState<{ of: unknown[]; is: T } | null>(null);
  useEffect(() => { const t = window.setTimeout(() => setValue({ of: on, is: make() }), 30); return () => window.clearTimeout(t); }, on);
  return value && value.of.every((x, i) => x === on[i]) ? value.is : null;
}
export const Wait = () => <p className="small" role="status">Checking…</p>;

/** Two findings about the same key of the same field are one thing to fix. */
interface Thing { id: string; list: Finding[] }
export function thingsOf(findings: Finding[]): Thing[] {
  const by = new Map<string, Finding[]>();
  findings.forEach((x, i) => { const id = x.at === undefined ? `form ${i}` : `${x.at} ${x.where}`; by.set(id, [...(by.get(id) || []), x]); });
  return [...by].map(([id, list]) => ({ id, list }));
}

/** What was done, in one line: "Fixed: Hide on Room, now with “High”", or "Done on Days: “Swap them”". */
export const didOf = (x: Finding, repair?: Repair): string =>
  repair && x.kind !== 'rule' ? `Done${x.field ? ` on ${x.field}` : ''}: “${repair.label}”`
    : `Fixed: ${RULE_NAMES[x.where!] || x.where} on ${x.field}${repair ? `, now with “${repair.label}”` : ''}`;

interface Shared { form: OpenForm; go: (to: string) => void; onShow: (at: string) => void }

function ThingItem({ form, thing, go, onShow, onFix }: Shared & { thing: Thing; onFix: (f: OpenForm, did: string) => void }) {
  const [first] = thing.list;
  const fixes: { x: Finding; repair?: Repair; label: string }[] = thing.list.flatMap((x) => [...(x.fix ? [{ x, label: 'Fix it' }] : []), ...(x.repairs || []).map((repair) => ({ x, repair, label: repair.label }))]);
  const page = thing.list.find((x) => x.page)?.page;
  const rule = thing.list.find((x) => x.fix)?.fix;
  const choice = fixes.length > 1;
  return (
    <li data-testid="check-thing">
      {thing.list.map((x, i) => {
        const text = x.message.replace(/^[A-Z][a-z ]* rule: /, '');
        const named = i === 0 && x.field && !text.startsWith(x.field);
        return <p key={i}>{named ? <><b>{x.field}</b>: {text}</> : x.field && text.startsWith(x.field) ? <><b>{x.field}</b>{text.slice(x.field.length)}</> : text}</p>;
      })}
      {first.value && !thing.list.some((x) => x.message.includes(first.value!)) && <code>{first.value}</code>}
      {rule && <code className="ck-new">{rule}</code>}
      <div className="ck-do">
        {choice && rule === undefined && fixes.every((f) => f.x.kind === 'rule') && <span>Use instead:</span>}
        {fixes.map((f) => <button key={f.label} type="button" className={`btn ${choice ? '' : 'primary'}`} onClick={() => onFix(applyFix(form, f.x, f.repair), didOf(f.x, f.repair))}>{f.label}</button>)}
        {first.at !== undefined && <button type="button" className="linkish" aria-label={`Show ${first.field} in the form`} onClick={() => onShow(first.at!)}>Show it</button>}
        {page && <button type="button" className="linkish" aria-label={`Read more about ${first.field || 'this'}`} onClick={() => go(pageUrl(page))}>Read more</button>}
      </div>
    </li>
  );
}

const SHOWN = 8;
export function Mistakes({ check, onFix, ...p }: Shared & { check: FormCheck | null; onFix: (f: OpenForm, did: string) => void }) {
  const [all, setAll] = useState(false);
  if (!check) return <Wait />;
  const things = thingsOf(check.findings.filter((x) => x.level !== 'note'));
  const notes = thingsOf(check.findings.filter((x) => x.level === 'note'));
  return (
    <div data-testid="check-findings">
      <h2>{things.length ? `${things.length} ${things.length === 1 ? 'thing' : 'things'} to fix` : 'Nothing to fix'}</h2>
      <p className="ck-hint">{check.rules ? `${check.rules === 1 ? 'Its rule was' : `Its ${check.rules} rules were`} tried in ${check.situations} situations${check.skipped ? `; the time was up before ${check.skipped} more fields` : ''}.` : 'It has no rule that hides or locks a field.'}</p>
      {things.length > 0 && <ul className="ck-list">{(all ? things : things.slice(0, SHOWN)).map((t) => <ThingItem key={t.id} thing={t} onFix={onFix} {...p} />)}</ul>}
      {things.length > SHOWN && !all && <button type="button" className="linkish" onClick={() => setAll(true)}>Show all {things.length}</button>}
      {notes.length > 0 && <details className="ck-notes" data-testid="check-notes"><summary>{notes.length === 1 ? '1 note' : `${notes.length} notes`}, nothing to do</summary><ul className="ck-list">{notes.map((t) => <ThingItem key={t.id} thing={t} onFix={onFix} {...p} />)}</ul></details>}
    </div>
  );
}

export function Rules({ form, onShow }: Shared) {
  const rules = useMemo(() => rulesIn(form), [form]);
  const [text, setText] = useState('');
  const { copy, label } = useCopy();
  const outside = [...new Set(rules.flatMap((r) => r.outside))];
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const list = rules.filter((r) => words.every((w) => `${r.field.label} ${r.field.key} ${RULE_NAMES[r.key]} ${r.expression}`.toLowerCase().includes(w)));
  return (
    <div data-testid="check-rules-list">
      <h2>{rules.length === 1 ? '1 rule' : `${rules.length} rules`}</h2>
      {rules.length > 6 && <input className="ck-find" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a rule by field or value" aria-label="Find a rule by field or value" data-testid="check-filter" />}
      {outside.length > 0 && <p className="ck-hint">Read from outside the form: {outside.slice(0, 8).map((n, i) => <span key={n}>{i ? ', ' : ''}<code>{n}</code></span>)}{outside.length > 8 ? ` and ${outside.length - 8} more` : ''}. Fine if your process sets them, otherwise they are always empty.</p>}
      <ul className="ck-list">{list.map((r) => { const id = r.field.at + r.key; return (
        <li key={id}>
          <p><b>{RULE_NAMES[r.key]}</b> on {nameOf(form, r.field)}</p>
          <code>{r.expression}</code>
          <div className="ck-do"><button type="button" className="linkish" aria-label={`Show ${r.field.label} in the form`} onClick={() => onShow(r.field.at)}>Show it</button><button type="button" className="linkish" aria-label={`Copy ${RULE_NAMES[r.key]} of ${r.field.label}`} onClick={() => copy(id, r.expression.replace(/^=\s*/, ''))}>{label(id, 'Copy')}</button></div>
        </li>
      ); })}</ul>
    </div>
  );
}

export function Tests({ form, onRun }: Shared & { onRun: (t: TestCase) => void }) {
  const made = useLater(() => { const m = makeTests(form, { ms: 1500 }); return { ...m, file: testFile(form, m.tests) }; }, [form]);
  const [all, setAll] = useState(false);
  if (!made) return <Wait />;
  const { tests, file } = made;
  const base = form.name.replace(/\.(form|json)$/i, '');
  return (
    <div data-testid="check-cases">
      <h2>{tests.length === 1 ? '1 test case' : `${tests.length} test cases`}</h2>
      <p className="ck-hint">{tests.length ? 'For each rule: when it applies, and when it does not. Run one to see it in your form.' : 'This form has no rule that hides, locks or requires a field, so there is nothing to test.'}</p>
      <ul className="ck-list">{(all ? tests : tests.slice(0, SHOWN)).map((t, i) => <li key={i} className="ck-case"><p>{t.name}</p>{!t.host && <button type="button" className="linkish" aria-label={`Run: ${t.name}`} onClick={() => onRun(t)}>Run</button>}</li>)}</ul>
      {tests.length > SHOWN && !all && <button type="button" className="linkish" onClick={() => setAll(true)}>Show all {tests.length}</button>}
      {tests.length > 0 && <>
        <div className="ck-do">
          {file.cases > 0 && <button type="button" className="btn primary" onClick={() => saveFile(`${base}.test.mjs`, file.text, 'text/plain')} data-testid="check-vitest">Download as a test file</button>}
          <button type="button" className="btn" onClick={() => saveFile(`${base}.cases.json`, JSON.stringify(tests.map(({ at, ...t }) => t), null, 2) + '\n')} data-testid="check-json">Download as JSON</button>
        </div>
        <p className="ck-hint">{file.cases > 0 && <>The test file is for Vitest. It has {file.cases} {file.cases === 1 ? 'case' : 'cases'} and opens your real form with form-js. Put it next to <code>{form.name}</code>.</>}{file.left > 0 && ` ${file.left} ${file.left === 1 ? 'case needs' : 'cases need'} the Form Logics extension and ${file.left === 1 ? 'is' : 'are'} only in the JSON.`}</p>
      </>}
    </div>
  );
}

export function Plain({ form, go }: Shared) {
  const groups = useMemo(() => { const g = new Map<string, Need[]>(); for (const n of needsOf(form)) g.set(n.what, [...(g.get(n.what) || []), n]); return [...g.values()]; }, [form]);
  return (
    <div data-testid="check-plain-text">
      <h2>{groups.length ? 'Not everything runs in plain Form.js' : 'Runs in plain Form.js'}</h2>
      <p className="ck-hint">{groups.length ? 'Plain Form.js 2.3.0, for example in Camunda, does not know this:' : 'This form needs no extension: everything in it is known to Form.js 2.3.0.'}</p>
      <ul className="ck-list">{groups.map((g) => (
        <li key={g[0].what}>
          <p><b>{g[0].what}</b>, on {g.slice(0, 5).map((n) => n.field).join(', ')}{g.length > 5 ? ` and ${g.length - 5} more` : ''}</p>
          <p>{g[0].plain}{g[0].instead && ` Without the extension: ${g[0].instead}`}</p>
          <div className="ck-do"><button type="button" className="linkish" aria-label={`Read more about ${g[0].what}`} onClick={() => go(pageUrl(g[0].page))}>Read more</button></div>
        </li>
      ))}</ul>
    </div>
  );
}
