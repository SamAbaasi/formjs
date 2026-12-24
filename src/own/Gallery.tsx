/** The ready components, all of them running: press, type and drag here, then take one. */
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { EVERY, FIRST, READY, TRADES, readyComponent, type Ready } from './ready';
import { WHOLE, typesOf, wholeOf } from './forms';
import WholeForm from './WholeForm';
import { place } from './place';

const LIVE: Record<string, ComponentType<any>> = Object.fromEntries(READY.map((r) => [r.name, lazy(async () => ({ default: await readyComponent(r.name) }))]));
const optionsOf = (r: Ready) => (r.options || []).map((o) => { const [, value, label] = /^([^:]+):\s*(.+)$/.exec(o) || [o, o, o]; return { value: value.toLowerCase(), label }; });

function Live({ r }: { r: Ready }) {
  const [value, setValue] = useState<unknown>(r.demo);
  const Component = LIVE[r.name];
  return <Component value={value} onChange={setValue} aria-label={r.label} {...(r.options && { options: optionsOf(r) })} />;
}

/** what the address asks for */
const asked = () => { const q = new URLSearchParams(location.search), form = WHOLE.find((w) => w.slug === q.get('form')), show = q.get('show'); return form?.name ?? [...EVERY, ...TRADES, `All ${READY.length}`].find((g) => g === show || (show === 'All' && g.startsWith('All '))) ?? 'A selection'; };

export default function Gallery({ onTake, more }: { onTake: (name: string) => void; more?: ReactNode }) {
  const [pick, keep] = useState(asked);
  useEffect(() => { place.gallery = location.search; const back = () => keep(asked()); addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  // the address keeps the choice, so it can be shared and "Back" from a component leads to it
  const setPick = (g: string) => { const form = wholeOf(g)?.slug, group = g.startsWith('All ') ? 'All' : [...EVERY, ...TRADES].find((x) => x === g); keep(g); history.replaceState({}, '', location.pathname + (form ? `?form=${form}` : group ? `?show=${encodeURIComponent(group)}` : '')); place.gallery = location.search; };
  // on a phone a row moves sideways: the choice that is on is in sight
  const box = useRef<HTMLElement>(null);
  useEffect(() => { const on = box.current?.querySelector<HTMLElement>('.ow-groups [aria-pressed=true]'), row = on?.parentElement; if (on && row && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - row.offsetLeft - 90; }, [pick]);
  const whole = wholeOf(pick), some = pick === 'A selection' ? FIRST : whole && typesOf(whole), list = some ? some.map((name) => READY.find((r) => r.name === name)!) : READY.filter((r) => pick.startsWith('All ') || r.group === pick);
  return (
    <section ref={box} className="ow-ready" aria-labelledby="ow-r" data-testid="own-gallery">
      <h2 id="ow-r" className="sr-only">Ready components</h2>
      {([['', ['A selection', `All ${READY.length}`]], ['Every form', EVERY], ['For one trade', TRADES], ['A whole form', WHOLE.map((w) => w.name)]] as [string, readonly string[]][]).map(([name, list]) => (
        <div key={name} className="ow-groups" role="group" aria-label={name || 'Which ones'}>
          {name && <span aria-hidden="true">{name}</span>}
          {list.map((g) => <button key={g} type="button" aria-pressed={g === pick} onClick={() => setPick(g)}>{g}</button>)}
          {!name && more}
        </div>
      ))}
      {whole && <><WholeForm key={whole.slug} whole={whole} /><h3>Made of these {list.length}</h3></>}
      <ul>
        {list.map((r) => (
          <li key={r.name} data-testid={`ready-${r.name}`}>
            <Suspense fallback={<div className="ow-wait" />}><div className="ow-live"><Live r={r} /></div></Suspense>
            <div className="ow-take"><span><b>{r.label}</b> {r.say}</span><button type="button" className="btn" aria-label={`Take it: ${r.label}`} onClick={() => onTake(r.name)} data-testid={`take-${r.name}`}>Take it</button></div>
          </li>
        ))}
      </ul>
      <div className="ow-know">
        <p><b>Where they run.</b> In your own application and your own editor, where you load Form.js yourself. Camunda’s own Modeler <a href="https://docs.camunda.io/docs/apis-tools/frontend-development/forms/customize-and-extend/custom-components/" target="_blank" rel="noreferrer">does not take custom components</a>.</p>
        <p><b>Photos and files.</b> They are made small, but a process in Camunda 8 holds <a href="https://docs.camunda.io/docs/components/concepts/variables/#variable-size-limitation" target="_blank" rel="noreferrer">4 MB in all, and 1 MB is a good aim</a>. For large or private files, give the file upload an address of yours: the form then keeps only a reference. Without an address it keeps the file itself, so it takes small ones only.</p>
      </div>
    </section>
  );
}
