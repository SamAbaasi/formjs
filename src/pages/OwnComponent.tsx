/** /components/your-own: a React component goes in, the folder that makes it a Form.js field comes out. */
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { BASE, Link, useRouter } from '../router';
import { renderMarkdown } from '../markdown';
import { saveFile } from '../assistant/formFile';
import { downloadZip } from '../book/build/zip';
import { useCopy } from '../feel/CopyFeel';
import { planFor, reports, type Kind, type Plan, type ReadFile, type Setting } from '../own/plan';
import { SITE, BUILT_IN, hasOptions, makeFiles, packagesOf, registryItem, useIt, type Choice } from '../own/write';
import { ICONS, drawing, ownIcon } from '../own/icons';
import { SHADCN, firstChoice, shadcnFile } from '../own/shadcn';
import { place } from '../own/place';
import { READY, readyChoice, readyComponent, readyFiles, type Ready } from '../own/ready';
import '../assistant/ask.css';
import '../own/own.css';

const TryIt = lazy(() => import('../own/TryIt'));

interface Chosen { name: string; text: string }
type Start = { files: Chosen[]; ready?: Ready; component?: unknown } | { shadcn: string };
const KINDS: [Kind, string][] = [['text', 'Text'], ['number', 'A number'], ['boolean', 'Yes or no'], ['date', 'A date'], ['list', 'A list'], ['other', 'Something else'], ['show', 'None: it only shows something']];
const base = (path: string) => path.split('/').pop()!;
const isCode = (n: string) => /\.[jt]sx?$/.test(n);
/** the address keeps what was taken, so it can be shared and "Back" leads to the list */
const asked = () => new URLSearchParams(location.search).get('take') || '';

export default function OwnComponent() {
  const [start, setStart] = useState<Start | null>(null);
  const [why, setWhy] = useState('');
  const [take, setTake] = useState(asked);
  useEffect(() => { const back = () => { setTake(asked()); setStart(null); }; addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  const { go: open } = useRouter();
  const go = (name: string) => { history.pushState({}, '', `${BASE}/components/your-own${name && `?take=${name}`}`); setStart(null); setTake(name); scrollTo(0, 0); };
  useEffect(() => {
    let on = true;
    if (take.startsWith('shadcn-') && SHADCN.includes(take.slice(7))) setStart({ shadcn: take.slice(7) });
    const ready = READY.find((r) => r.name === take);
    if (ready) Promise.all([readyFiles(take), readyComponent(take)]).then(([files, component]) => on && setStart({ files, ready, component })).catch(() => on && setWhy('This component did not load. Load the page again.'));
    return () => { on = false; };
  }, [take]);
  const known = READY.some((r) => r.name === take) || SHADCN.some((n) => `shadcn-${n}` === take);

  return (
    <div className="ow" data-testid="own-page">
      <nav className="crumbs" aria-label="Breadcrumb"><Link to="/components">Components</Link> <span aria-hidden="true">/</span> <span>{READY.find((r) => r.name === take)?.label || 'Your own'}</span></nav>
      {start ? <Made key={'shadcn' in start ? start.shadcn : start.files[0].name} start={start} onClose={() => ('ready' in start && start.ready ? open(`/components${place.gallery}`) : go(''))}
        onAdd={(more) => setStart({ files: [...('files' in start ? start.files : []).filter((f) => !more.some((m) => m.name === f.name)), ...more] })} />
        : known && !why ? <p className="lead" role="status">Loading…</p> : (
          <>
            <h1>Use your own React component in a form</h1>
            <p className="lead">Choose its file: an input, or something to show, like a card. You get a folder for your project: your component as it is, and a short field file with its name, its icon and its settings for the Properties Panel.</p>
            <div className="ow-start">
              <Drop onFiles={(files) => { setWhy(''); setStart({ files }); }} onWhy={setWhy} />
              {why && <p className="ask-note" role="alert">{why}</p>}
              <p className="small">The file is read in this tab. It is not run, not stored and not sent anywhere.</p>
            </div>
            <section className="ow-shadcn" aria-labelledby="ow-s">
              <h2 id="ow-s">Your project has shadcn/ui?</h2>
              <p>One command brings the component from shadcn and its field file from here.</p>
              <div className="ow-picks">{SHADCN.map((n) => { const c = firstChoice(shadcnFile(n)); return <button key={n} type="button" onClick={() => go(`shadcn-${n}`)} data-testid={`own-${n}`}><Drawing name={c.icon} />{c.label}</button>; })}</div>
            </section>
            <p className="ow-all">No component yet? <Link to="/components" data-testid="own-all">Take one of the {READY.length} that are ready</Link></p>
          </>
        )}
    </div>
  );
}

const Drawing = ({ name }: { name: string }) => <svg viewBox="8 8 38 38" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: drawing(name) }} />;

function Drop({ onFiles, onWhy, small }: { onFiles: (f: Chosen[]) => void; onWhy: (why: string) => void; small?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const read = async (list?: FileList | null) => {
    const files = [...(list || [])]; if (!files.length) return;
    if (files.some((f) => f.size > 400_000)) return onWhy('That is more than one component file should have. Choose only the component and the files next to it.');
    try {
      const chosen = await Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })));
      if (!small && !chosen.some((f) => isCode(f.name))) return onWhy('Choose a component file: .tsx, .jsx, .ts or .js.');
      onFiles(chosen);
    } catch { onWhy('The browser could not read this file.'); }
  };
  const field = <input ref={input} type="file" multiple accept=".tsx,.jsx,.ts,.js,.css,.json" hidden onChange={(e) => { read(e.target.files); e.target.value = ''; }} data-testid={small ? 'own-more' : 'own-file'} />;
  if (small) return <><button type="button" className="btn" onClick={() => input.current?.click()}>{small}</button>{field}</>;
  return (
    <div className={`fr-drop ${over ? 'over' : ''}`} onDragOver={(e: DragEvent) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e: DragEvent) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files); }}>
      <button type="button" className="btn primary" onClick={() => input.current?.click()}>Choose your component file</button>
      <span className="small">.tsx or .jsx, and its .css file too. Or drop them here</span>
      {field}
    </div>
  );
}

type Reader = typeof import('../own/read');
interface Read { file: ReadFile; files: Chosen[]; components: string[]; main: Chosen; npm: string[]; alias: string[]; missing: string[]; away: string[] }

/** The component file, and what the files need together: packages, files that are not here yet, places in the project. */
function readAll(files: Chosen[], want: string, { readComponent }: Reader): Read {
  const near = (path: string) => files.find((f) => f.name === base(path) || f.name.replace(/\.\w+$/, '') === base(path));
  const every = files.filter((f) => isCode(f.name)).map((f) => ({ f, r: readComponent(f.name, f.text, want) }));
  const used = new Set(every.flatMap(({ r }) => r.near.map(near)).filter(Boolean));
  const own = every.filter(({ f, r }) => r.main && !used.has(f));
  const first = own.find(({ r }) => r.main === want) || own[0] || every.find(({ r }) => r.main) || every[0];
  // several components were chosen: one folder is for one of them, with the files that it uses
  const mine = new Set([first.f]);
  for (const f of mine) for (const p of every.find((x) => x.f === f)?.r.near || []) { const n = near(p); if (n) mine.add(n); }
  const kept = files.filter((f) => mine.has(f) || (!isCode(f.name) && !used.has(f))), read = every.filter(({ f }) => mine.has(f));
  const all = (k: 'npm' | 'alias' | 'near') => [...new Set(read.flatMap(({ r }) => r[k]))];
  const beside = (p: string) => /^\.\/[^/]+$/.test(p);
  return { file: first.r, main: first.f, files: kept, components: [...new Set([first, ...own].flatMap(({ r }) => r.components))], npm: all('npm'), alias: all('alias'), missing: all('near').filter((p) => beside(p) && !near(p)), away: all('near').filter((p) => !beside(p)) };
}

function Made({ start, onAdd, onClose }: { start: Start; onAdd: (f: Chosen[]) => void; onClose: () => void }) {
  const [reader, setReader] = useState<Reader | null>(null);
  const [want, setWant] = useState('');
  const [said, setSaid] = useState<{ value?: string; change?: string; kind?: Kind }>({});
  const [mine, setMine] = useState<Partial<Choice>>({});
  const [why, setWhy] = useState(''), [note, setNote] = useState('');
  useEffect(() => { let on = true; import('../own/read').then((m) => on && setReader(m)).catch(() => on && setWhy('A part of this page did not load. Load it again.')); return () => { on = false; }; }, []);
  const read = useMemo<Read | string | null>(() => {
    if ('shadcn' in start) { const file = shadcnFile(start.shadcn); return { file, files: [], components: [file.main], main: { name: file.name, text: '' }, npm: [], alias: [], missing: [], away: [] }; }
    if (!reader) return null;
    try { return readAll(start.files, want, reader); } catch (e: any) { return `This file could not be read as JavaScript: ${String(e?.message || e)}`; }
  }, [start, reader, want]);

  const page = (title: string, inside: ReactNode) => <><button type="button" className="linkish ow-close" onClick={onClose} data-testid="own-close">{'ready' in start && start.ready ? '← All components' : '← Back'}</button><h1 className="ow-title">{title}</h1>{inside}</>;
  const stop = (text: ReactNode) => page('Your component', <p className="ask-note" role="alert" data-testid="own-why">{text}</p>);
  if (why || typeof read === 'string') return stop(why || (read as string));
  if (!read) return <p className="lead" role="status">Reading the file…</p>;
  const { file } = read, ready = 'files' in start ? start.ready : undefined;
  if (!file.main) return stop(`No component found in ${read.main.name}. A component is a function with a capital first letter, and the file exports it.`);

  const plan = planFor(file, said), own = Object.keys(plan.settings), first = ready ? readyChoice(ready, own) : firstChoice(file);
  const names = Object.keys(file.props);
  if (!names.length && plan.open.includes('value')) return stop(<>{file.main} takes no properties, so a form has no way to give it a value. A field needs one property for the value and one that reports a change, like <code>value</code> and <code>onChange</code>.</>);
  const label = (mine.label ?? first.label).trim() || first.label;
  const type = (mine.type ?? first.type).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^[^a-z]+|-+$/g, '') || first.type;
  const choice: Choice = { ...first, ...mine, settings: mine.settings || own, options: mine.options?.length ? mine.options : first.options, label, type };
  const taken = BUILT_IN.includes(type), show = plan.kind === 'show', complete = (show || !!(plan.value && plan.change && plan.kind)) && !read.missing.length && !plan.missing.length && !taken;
  const ask = (k: 'value' | 'change' | 'kind', text: string, list: [string, string][]) => (
    <label className="ow-row">{text}
      <select value={plan[k]} onChange={(e) => setSaid({ ...said, [k]: e.target.value || undefined })} data-testid={`own-${k}`}>
        {!plan[k] && <option value="">Choose…</option>}{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const events = names.filter((n) => /^on[A-Z]|^set[A-Z]/.test(n) || reports(n, file.props[n])), values = names.filter((n) => !events.includes(n));
  const withKnown = (l: string[], v: string) => (v && !l.includes(v) ? [v, ...l] : l).map((n) => [n, n] as [string, string]);
  const questions = { value: ask('value', 'Which property holds the value?', withKnown(values, plan.value)), change: ask('change', 'Which property reports a change?', withKnown(events, plan.change)), kind: ask('kind', 'What kind of value is it?', KINDS) };
  // more than one file with a component of its own: the choice is seen at once
  const several = read.components.length > file.components.length;
  const which = <label className="ow-row">Which component?<select value={file.main} onChange={(e) => { setWant(e.target.value); setSaid({}); setMine({}); }} data-testid="own-main">{read.components.map((n) => <option key={n}>{n}</option>)}</select></label>;
  const open = plan.open, kindText = KINDS.find(([k]) => k === plan.kind)?.[1].toLowerCase();

  return page(ready ? ready.label : 'shadcn' in start ? first.label : file.main, (
    <div className="ow-cols">
      <section className="ow-card" aria-label="Your field" data-testid="own-field">
        {ready ? <p className="ow-found">{ready.say}</p>
          : open.length > 0 ? <><p className="small">The file does not say everything. {open.length === 1 ? 'One question:' : 'Please help:'}</p>{open.map((k) => <div key={k}>{questions[k]}</div>)}</>
            : show ? <p className="ow-found" data-testid="own-found">{file.main} shows something and takes no answer, so nothing from it goes into the form’s data.</p>
            : <p className="ow-found" data-testid="own-found"><code>{plan.value}</code> holds {plan.kind === 'text' ? 'text' : kindText}, <code>{plan.change}</code> reports a change.</p>}
        {several && which}
        {open.length < 3 && 'files' in start && !ready && (
          <details className="ow-more"><summary>{open.length ? 'What was found' : 'Not right?'}</summary>
            {!several && read.components.length > 1 && which}
            {(show ? ['kind'] as const : ['value', 'change', 'kind'] as const).filter((k) => !open.includes(k)).map((k) => <div key={k}>{questions[k]}</div>)}
          </details>
        )}
        <h2>In the palette</h2>
        <div className="ow-name">
          <div className="ow-tile" aria-hidden="true"><Drawing name={choice.icon} /><span>{choice.label}</span></div>
          <div>
            <label className="ow-row">Name<input value={mine.label ?? first.label} maxLength={40} onChange={(e) => setMine({ ...mine, label: e.target.value })} data-testid="own-label" /></label>
            <label className="ow-row">Type in the JSON<input value={mine.type ?? first.type} maxLength={40} spellCheck={false} onChange={(e) => setMine({ ...mine, type: e.target.value })} data-testid="own-type" /></label>
          </div>
        </div>
        {taken && <p className="ask-note" role="alert">Form.js has a field “{type}” already. Another name keeps both.</p>}
        <Icons icon={choice.icon} onPick={(icon) => setMine({ ...mine, icon })} />
        {(own.length > 0 || hasOptions(plan)) && (
          <fieldset className="ow-settings" data-testid="own-settings"><legend>In the Properties Panel</legend>
            {hasOptions(plan) && <label className="ow-row">Options, one per line<textarea rows={4} spellCheck={false} defaultValue={(choice.options || ['One', 'Two', 'Three']).join('\n')} onChange={(e) => setMine({ ...mine, options: e.target.value.split('\n').map((l) => l.trim()).filter(Boolean) })} data-testid="own-options" /></label>}
            {own.length > 0 && <p className="small">Tick what an author may change. The value beside it is the first one.</p>}
            {own.map((n) => (
              <div key={n}>
                <label><input type="checkbox" checked={choice.settings.includes(n)} onChange={(e) => setMine({ ...mine, settings: own.filter((x) => (x === n ? e.target.checked : choice.settings.includes(x))) })} />{n}</label>
                <First name={n} setting={plan.settings[n]} value={mine.first?.[n]} disabled={!choice.settings.includes(n)} onChange={(v) => { const f = { ...mine.first }; if (v === undefined) delete f[n]; else f[n] = v; setMine({ ...mine, first: f }); }} />
              </div>
            ))}
          </fieldset>
        )}
      </section>
      <div className="ow-out">
        {read.missing.length > 0 && <div className="ow-card" role="alert" data-testid="own-missing"><p>{file.main} also uses {read.missing.map((m, i) => <span key={m}>{i ? ', ' : ''}<code>{m}</code></span>)}. Choose {read.missing.length > 1 ? 'these files' : 'this file'} too.</p><Drop small="Choose the file" onFiles={onAdd} onWhy={setNote} />{note && <p className="ask-note">{note}</p>}</div>}
        {plan.missing.length > 0 && <p className="ask-note" role="alert">This file should also export {plan.missing.join(', ')}: a {plan.parts} is put together from them.</p>}
        {complete && ready && 'component' in start && <Suspense fallback={<div className="ow-card ow-try" />}><TryIt component={start.component} plan={plan} choice={choice} /></Suspense>}
        {complete ? <Folder read={read} start={start} plan={plan} choice={choice} plain={!Object.keys(mine).length} /> : open.length > 0 && !read.missing.length && <p className="ow-wait">Answer the question{open.length > 1 ? 's' : ''}, and the folder is here.</p>}
      </div>
    </div>
  ));
}

/** the first value of a setting */
function First({ name, setting, value, disabled, onChange }: { name: string; setting: Setting; value?: string | number | boolean; disabled: boolean; onChange: (v?: string | number | boolean) => void }) {
  const now = value ?? setting.default, same = { 'aria-label': `First value of ${name}`, disabled };
  if (setting.options) return <select {...same} value={String(now ?? '')} onChange={(e) => onChange(e.target.value)}>{now === undefined && <option value="" />}{setting.options.map((o) => <option key={o}>{o}</option>)}</select>;
  if (setting.kind === 'boolean') return <select {...same} value={String(now ?? false)} onChange={(e) => onChange(e.target.value === 'true')}><option value="true">yes</option><option value="false">no</option></select>;
  if (setting.kind === 'number') return <input {...same} type="number" step="any" value={typeof now === 'number' ? now : ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />;
  return <input {...same} type="text" value={String(now ?? '')} onChange={(e) => onChange(e.target.value)} />;
}

function Icons({ icon, onPick }: { icon: string; onPick: (icon: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const read = async (f?: File) => {
    if (!f) return;
    const drawn = f.size < 60_000 ? ownIcon(await f.text()) : null;
    setNote(drawn ? '' : 'No drawing found in this file. It has to be a small .svg file made of shapes.');
    if (drawn) onPick(drawn);
  };
  return (
    <>
      <div className="ow-icons" role="group" aria-label="Icon">{Object.keys(ICONS).map((n) => <button key={n} type="button" aria-label={n} title={n} aria-pressed={n === icon} onClick={() => onPick(n)}><Drawing name={n} /></button>)}</div>
      <p className="ow-svg"><button type="button" className="linkish" onClick={() => input.current?.click()}>Use your own .svg file</button></p>
      <input ref={input} type="file" accept=".svg,image/svg+xml" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} data-testid="own-svg" />
      {note && <p className="ask-note" role="alert">{note}</p>}
    </>
  );
}

function Folder({ read, start, plan, choice, plain }: { read: Read; start: Start; plan: Plan; choice: Choice; plain: boolean }) {
  const { label, copy } = useCopy();
  const shadcn = 'shadcn' in start ? start.shadcn : undefined, ready = 'files' in start ? start.ready : undefined;
  const files = makeFiles(read.file, plan, choice, 'files' in start ? { files: read.files } : start);
  const [at, setAt] = useState(0);
  const shown = files[at] || files[0], lang = shown.path.split('.').pop()!;
  const html = useMemo(() => renderMarkdown('```' + lang + '\n' + shown.text.trimEnd() + '\n```'), [shown.text, lang]);
  const hosted = plain && (shadcn ? `shadcn/${shadcn}` : ready?.name), json = `${choice.type}.json`;
  const command = `npx shadcn@latest add ${hosted ? `${SITE}/r/${hosted}.json` : `./${json}`}`;
  return (
    <section className="ow-card" aria-labelledby="ow-f" data-testid="own-folder">
      <h2 id="ow-f">Put it into your project</h2>
      <ol className="ow-steps">
        {!hosted && <li><p>Download this file into the folder of your project.</p><button type="button" className="btn primary" onClick={() => saveFile(json, registryItem(choice, files, read.npm, shadcn))} data-testid="own-json">Download {json}</button></li>}
        <li><p>Run this in the folder of your project. It adds the files and installs what they need.</p><div className="ow-cmd"><code data-testid="own-command">{command}</code><button type="button" className="btn" onClick={() => copy('command', command)}>{label('command', 'Copy')}</button></div></li>
        <li><p>Load it in your form and in your editor.</p><div className="ow-code" dangerouslySetInnerHTML={{ __html: renderMarkdown('```js\n' + useIt(choice.type).trimEnd() + '\n```') }} /></li>
      </ol>
      <p className="ow-zip">No command? <button type="button" className="linkish" onClick={() => downloadZip(`${choice.type}.zip`, files.map((f) => ({ name: f.path, text: f.text })))} data-testid="own-zip">Download the folder as a zip</button> and install <code>{packagesOf(read.npm).join(' ')}</code>.</p>
      {(read.alias.length > 0 || read.away.length > 0) && <p className="ow-note" data-testid="own-alias">Your component also uses {[...read.alias, ...read.away].map((m, i) => <span key={m}>{i ? ', ' : ''}<code>{m}</code></span>)}. {read.away.length ? 'Correct the path if the folder is another one now.' : 'Your project must have it.'}</p>}
      {shadcn && <p className="ow-note">For a project that uses shadcn/ui already, with its Radix components.</p>}
      <h3>What is in the folder</h3>
      <div className="ow-files" role="tablist" aria-label="Files">{files.map((f, i) => <button key={f.path} type="button" role="tab" aria-selected={f === shown} onClick={() => setAt(i)}>{base(f.path)}</button>)}</div>
      <p className="small">{shown.own ? (ready ? 'The component. It is yours now: change it as you like.' : 'Your file, as it came.') : at === 0 ? 'The name, the icon and the settings of your field. Change them here at any time.' : /panel/.test(shown.path) ? 'Shows the settings in the Properties Panel. The same for all your components.' : 'Shows a React component as a Form.js field. The same for all your components.'} <code>{shown.path}</code></p>
      <div className="ow-code ow-file" data-testid="own-code" dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}
