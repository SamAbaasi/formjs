/** Open a form: a file, a drop, pasted JSON, or an example. It is read in this tab and goes nowhere. */
import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { openForm, type OpenForm } from './formFile';
import './ask.css';

export function OpenFile({ onOpen, example, here, children }: { onOpen: (f: OpenForm) => void; example: { label: string; name: string; schema: unknown }; /** offer the form that runs on this page */ here?: boolean; children?: ReactNode }) {
  const [why, setWhy] = useState('');
  const [over, setOver] = useState(false);
  const [pasted, setPasted] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const take = (text: string, name: string) => { const r = openForm(text, name); if (r.ok) onOpen(r.form); else setWhy(r.why); };
  const read = async (f?: File | null) => {
    if (!f) return;
    setWhy('');
    try { take(await f.text(), f.name); } catch { setWhy('The browser could not read this file.'); }
  };
  const onPage = here ? (() => { try { return (window as any).__fgLab?.getSchema?.() ?? null; } catch { return null; } })() : null;
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); read(e.dataTransfer.files[0]); };
  return (
    <div className="fr" data-testid="form-open">
      {children}
      <div className={`fr-drop ${over ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        <button type="button" className="btn primary" onClick={() => file.current?.click()}>Open a form file</button>
        <span className="small">.form or .json, or drop it here</span>
        <input ref={file} type="file" accept=".form,.json,application/json" hidden onChange={(e) => { read(e.target.files?.[0]); e.target.value = ''; }} data-testid="form-file" />
      </div>
      {why && <p className="ask-note" role="alert" data-testid="form-why">{why}</p>}
      <p className="small">The file is read in this tab. It is not stored and not sent anywhere.</p>
      {onPage && <button type="button" className="ask-chip" onClick={() => take(JSON.stringify(onPage, null, 2), 'form-on-this-page.form')} data-testid="form-here">Use the form on this page</button>}
      <button type="button" className="ask-chip" onClick={() => take(JSON.stringify(example.schema, null, 2), example.name)} data-testid="form-sample">{example.label}</button>
      <details className="fr-paste">
        <summary>Paste the form's JSON instead</summary>
        <textarea rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} aria-label="The JSON of your form" spellCheck={false} data-testid="form-paste" />
        <button type="button" className="btn" disabled={!pasted.trim()} onClick={() => take(pasted, 'pasted.form')} data-testid="form-paste-open">Open</button>
      </details>
    </div>
  );
}
