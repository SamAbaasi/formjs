/** The field in a real Form.js form, with what it writes into the form's data. */
import { useEffect, useRef, useState } from 'react';
import { Form } from '@bpmn-io/form-js-viewer';
import '@bpmn-io/form-js-viewer/dist/assets/form-js.css';
// @ts-ignore plain JavaScript: the same file that the visitor gets
import { reactField } from './kit/react-field.js';
import { drawing } from './icons';
import { settingsOf, type Choice } from './write';
import type { Plan } from './plan';

export default function TryIt({ component, plan, choice }: { component: unknown; plan: Plan; choice: Choice }) {
  const host = useRef<HTMLDivElement>(null), form = useRef<any>(null), kept = useRef<Record<string, unknown>>({});
  const [data, setData] = useState<Record<string, unknown>>({});
  const [locked, setLocked] = useState(false);
  const made = JSON.stringify([plan, choice]);
  useEffect(() => {
    const field = reactField({
      type: choice.type, label: choice.label, component, value: plan.value, change: plan.change, kind: plan.kind, disabled: plan.disabled, aria: plan.aria,
      choices: plan.choices, options: choice.options, settings: settingsOf(plan, choice), icon: drawing(choice.icon)
    });
    const f: any = new Form({ container: host.current!, additionalModules: [field] } as any), config = f.get('formFields').get(choice.type).config;
    form.current = f;
    f.on('changed', (e: any) => { kept.current = { ...e.data }; setData(kept.current); });
    f.importSchema({ type: 'default', components: [{ ...config.create({ type: choice.type, id: 'own', key: 'value', label: choice.label }) }] }, structuredClone(kept.current))
      .then(() => { kept.current = { ...f._getState().data }; setData(kept.current); });
    return () => { form.current = null; f.destroy(); if (host.current) host.current.innerHTML = ''; };
  }, [made]);
  useEffect(() => { form.current?.setProperty('readOnly', locked); }, [locked, made]);
  const value = JSON.stringify(data.value ?? null, (_, v) => (typeof v === 'string' && v.length > 80 ? v.slice(0, 40) + '…' : v)); // a photo is a long text
  return (
    <section className="ow-card ow-try" aria-label="Try it" data-testid="own-try">
      <div ref={host} />
      <p><span>In the form’s data</span><code data-testid="own-data">{value}</code></p>
      <label><input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} /> Lock the form</label>
    </section>
  );
}
