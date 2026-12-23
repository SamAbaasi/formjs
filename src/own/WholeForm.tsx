/** One whole form, running in Form.js, with the command that brings all of it. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
import { renderMarkdown } from '../markdown';
import { useCopy } from '../feel/CopyFeel';
import { SITE } from './write';
import { fieldsOf, schemaOf, typesOf, useWhole, type Whole } from './forms';

export default function WholeForm({ whole }: { whole: Whole }) {
  const host = useRef<HTMLDivElement>(null), [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading'), [sent, setSent] = useState('');
  const { label, copy } = useCopy();
  const command = `npx shadcn@latest add ${SITE}/r/forms/${whole.slug}.json`, schema = useMemo(() => schemaOf(whole), [whole]), use = useMemo(() => renderMarkdown('```js\n' + useWhole(whole).trimEnd() + '\n```'), [whole]);
  const asked = schema.components.filter((c: any) => c.conditional).length, needed = schema.components.filter((c: any) => c.validate).length;
  const form = useRef<any>(null);
  useEffect(() => {
    let on = true;
    fieldsOf(typesOf(whole)).then(async (fields) => {
      if (!on) return;
      form.current = new Form({ container: host.current!, additionalModules: fields } as any);
      await form.current.importSchema(schema, {});
      if (on) setState('ready');
    }).catch(() => on && setState('failed'));
    return () => { on = false; form.current?.destroy(); form.current = null; };
  }, [whole, schema]);
  const submit = () => {
    const { data, errors } = form.current.submit(), wrong = Object.keys(errors).length;
    setSent(wrong ? `${wrong} answer${wrong > 1 ? 's are' : ' is'} missing.` : JSON.stringify(data, (_, v) => (typeof v === 'string' && v.length > 80 ? v.slice(0, 40) + '…' : v), 2));
  };
  return (
    <div className="ow-whole" data-testid="own-whole">
      <section className="ow-card ow-try" aria-label={whole.name}>
        <h3>{whole.name}</h3>
        {state !== 'ready' && <p className="ow-wait" role="status">{state === 'loading' ? 'Putting the form together…' : 'A part of this form did not load. Load the page again.'}</p>}
        <div ref={host} />
        {state === 'ready' && <button type="button" className="btn primary" onClick={submit} data-testid="whole-send">Send it, to see the data</button>}
        {sent && <pre role="status" data-testid="whole-sent">{sent}</pre>}
      </section>
      <section className="ow-card" aria-labelledby="ow-w">
        <h3 id="ow-w">Take the whole form</h3>
        <p>{whole.say}</p>
        <p className="small">{typesOf(whole).length} components, {needed} required answer{needed !== 1 && 's'}{asked > 0 && `, ${asked} question${asked > 1 ? 's that come only when they fit' : ' that comes only when it fits'}`}. The options and the texts are examples: change them in your editor.</p>
        <div className="ow-cmd"><code data-testid="whole-command">{command}</code><button type="button" className="btn" onClick={() => copy('command', command)}>{label('command', 'Copy')}</button></div>
        <p>It adds the form, its components and what they need. Then:</p>
        <div className="ow-code" dangerouslySetInnerHTML={{ __html: use }} />
      </section>
    </div>
  );
}
