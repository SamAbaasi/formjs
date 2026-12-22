/**
 * A FEEL rule the reader can take away with one click, and the place in the form editor it belongs to.
 * The rule is copied without its "=": every FEEL box of the editor shows one already, and a second one breaks the rule.
 */
import { useRef, useState, type RefObject } from 'react';
import type { UseId } from './playground';
import './copyFeel.css';

type Place = { path: string; fx?: boolean };
/** Schema key -> where that key is in the properties panel. "Form Logics" is the group the extension adds. */
const PLACES: Record<string, Place> = {
  'conditional.hide': { path: 'Condition → Hide if' },
  readonly: { path: 'General → Read only', fx: true },
  readonlyExpression: { path: 'Form Logics → Read only', fx: true },
  requiredExpression: { path: 'Form Logics → Required', fx: true },
  disabledExpression: { path: 'Form Logics → Disabled', fx: true },
  feelExpression: { path: 'Form Logics → Binding' },
  valuesExpression: { path: 'Options source → Expression' }
};
export const KEY_OF_USE: Record<UseId, string> = { hide: 'conditional.hide', readonly: 'readonly', required: 'requiredExpression', disabled: 'disabledExpression', binding: 'feelExpression' };

export const COPY_TEXT = {
  en: { copy: 'Copy', done: 'Copied', manual: 'Select and copy', where: 'In the form editor:', fx: 'Click fx first.', equals: 'The = is already there.', json: 'Copy as JSON' },
  fa: { copy: 'کپی', done: 'کپی شد', manual: 'انتخاب و کپی کنید', where: 'در ویرایشگر فرم:', fx: 'اول روی fx بزنید.', equals: 'علامت = از قبل آنجاست.', json: 'کپی به شکل JSON' }
};
type Words = typeof COPY_TEXT.en;

/** The property as it stands in the schema, ready to paste into a field. */
export function asJson(at: string, body: string) {
  const rule = JSON.stringify('=' + body);
  return at === 'conditional.hide' ? `"conditional": { "hide": ${rule} }` : `"${at}": ${rule}`;
}

/** What was copied last, for two seconds; "failed" when the browser refuses the clipboard. */
export function useCopy() {
  const [state, setState] = useState<{ what: string; ok: boolean } | null>(null);
  const timer = useRef(0);
  const copy = async (what: string, text: string, shown?: RefObject<HTMLElement | null>) => {
    let ok = true;
    try { await navigator.clipboard.writeText(text); } catch {
      ok = false;
      if (shown?.current) window.getSelection()?.selectAllChildren(shown.current);
    }
    setState({ what, ok });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState(null), 2000);
  };
  const label = (what: string, idle: string, t: Words = COPY_TEXT.en) => (state?.what !== what ? idle : state.ok ? t.done : t.manual);
  return { copy, label };
}

/** Where the rule goes, and the same rule as JSON for a reader who edits the schema by hand. */
export function PasteHint({ body, at, t = COPY_TEXT.en }: { body: string; at?: string; t?: Words }) {
  const { copy, label } = useCopy();
  const place = at ? PLACES[at] : undefined;
  return (
    <p className="feel-paste" data-testid="feel-paste">
      {t.where} {place && <><b><bdi dir="ltr">{place.path}</bdi></b>. {place.fx && `${t.fx} `}</>}{t.equals}
      {at && <> <button type="button" className="linkish" disabled={!body.trim()} onClick={() => copy('json', asJson(at, body))} data-testid="feel-copy-json">{label('json', t.json, t)}</button></>}
    </p>
  );
}

export function CopyFeel({ body, at, testid, t = COPY_TEXT.en }: { body: string; at?: string; testid?: string; t?: Words }) {
  const shown = useRef<HTMLSpanElement>(null);
  const { copy, label } = useCopy();
  const take = () => { if (body.trim()) copy('rule', body, shown); };
  return (
    <div className="feel-copy">
      {/* a click anywhere copies; a drag still selects a part of the rule. The button does the same for the keyboard. */}
      <div className="feel-copy-box" dir="ltr" onClick={() => { if (!String(window.getSelection())) take(); }}>
        <code data-testid={testid}><span className="eq">=</span><span ref={shown}>{body}</span></code>
        <button type="button" disabled={!body.trim()} onClick={(e) => { e.stopPropagation(); take(); }} aria-live="polite" data-testid="feel-copy">{label('rule', t.copy, t)}</button>
      </div>
      <PasteHint body={body} at={at} t={t} />
    </div>
  );
}
