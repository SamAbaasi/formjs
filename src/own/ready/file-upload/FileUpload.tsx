import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './file-upload.css';

/** `ref` is what your address answers, or the file itself as text when there is no address */
type Kept = { name: string; size: number; type: string; ref: string };
type Item = Kept & { id: number; done: number; error?: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Kept[];
  onChange: (value: Kept[]) => void;
  uploadTo?: string;
  accept?: string;
  most?: number;
  maxKb?: number;
  disabled?: boolean;
};

const say = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} kB` : `${(n / 1048576).toFixed(1)} MB`);
const keep = ({ name, size, type, ref }: Kept): Kept => ({ name, size, type, ref });
const fits = (file: File, accept: string) => !accept.trim() || accept.split(',').map((a) => a.trim().toLowerCase()).some((a) => (a.startsWith('.') ? file.name.toLowerCase().endsWith(a) : a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1)) : file.type === a));
/** sends the file to your address, which answers {"id": "…"} or {"url": "…"} */
const send = (file: File, to: string, step: (part: number) => void, stop: AbortSignal) => new Promise<string>((done, fail) => {
  const call = new XMLHttpRequest(), body = new FormData();
  body.append('file', file);
  call.open('POST', to);
  call.upload.onprogress = (e) => step(e.loaded / e.total);
  call.onload = () => { try { const a = JSON.parse(call.responseText); if (call.status < 300 && (a.id || a.url)) done(String(a.id ?? a.url)); else fail(); } catch { fail(); } };
  call.onerror = () => fail();
  stop.addEventListener('abort', () => call.abort());
  call.send(body);
});
const text = (file: File) => new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(); r.readAsDataURL(file); });

/** Drop files or choose them. With `uploadTo` they go to your address and the form keeps only the reference; without it the files themselves are kept, so raise `maxKb` only together with an address. */
export function FileUpload({ value, onChange, uploadTo = '', accept = '', most = 5, maxKb = 200, disabled, ...rest }: Props) {
  const [items, setItems] = useState<Item[]>(() => value.map((k, i) => ({ ...k, id: i, done: 1 }))), [over, setOver] = useState(false), [error, setError] = useState('');
  const all = useRef(items), sent = useRef(value), next = useRef(value.length), stop = useRef(new AbortController());
  // the field is gone, hidden by a rule for example: what is still on its way does not count any more
  useEffect(() => { if (stop.current.signal.aborted) stop.current = new AbortController(); return () => stop.current.abort(); }, []);
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; all.current = value.map((k) => ({ ...k, id: next.current++, done: 1 })); setItems(all.current); } }, [value]);
  const put = (list: Item[]) => {
    if (stop.current.signal.aborted) return;
    all.current = list;
    setItems(list);
    const ready = list.filter((i) => i.ref).map(keep);
    if (JSON.stringify(ready) !== JSON.stringify(sent.current)) { sent.current = ready; onChange(ready); }
  };
  const change = (id: number, part: Partial<Item>) => put(all.current.map((i) => (i.id === id ? { ...i, ...part } : i)));
  const add = (files: File[]) => {
    const wrong: string[] = [];
    for (const file of files) {
      if (all.current.length >= most) { wrong.push(`${most} files at most.`); break; }
      if (!fits(file, accept)) { wrong.push(`${file.name}: only ${accept}.`); continue; }
      if (file.size > maxKb * 1024) { wrong.push(`${file.name} is larger than ${say(maxKb * 1024)}.`); continue; }
      const id = next.current++;
      put([...all.current, { id, name: file.name, size: file.size, type: file.type, ref: '', done: 0 }]);
      (uploadTo ? send(file, uploadTo, (done) => change(id, { done }), stop.current.signal) : text(file)).then((ref) => change(id, { ref, done: 1 }), () => change(id, { error: 'did not arrive' }));
    }
    setError(wrong.join(' '));
  };
  return (
    <div {...rest} role="group" className="file-upload">
      <label className={over ? 'drop over' : 'drop'} onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (!disabled) add([...e.dataTransfer.files]); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0L7.5 9.5M12 5l4.5 4.5M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>
        <span><b>Drop files here</b> or press to choose</span>
        <small>{accept || 'Any kind'}, up to {say(maxKb * 1024)} each</small>
        <input type="file" aria-label="Choose files" multiple={most > 1} accept={accept || undefined} disabled={disabled || items.length >= most} onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ''; }} />
      </label>
      {error && <p role="alert">{error}</p>}
      {items.length > 0 && (
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              {/^image\//.test(i.type) && /^(data|https?):/.test(i.ref) ? <img src={i.ref} alt="" /> : <i aria-hidden="true">{(i.name.split('.').pop() ?? '').slice(0, 4)}</i>}
              <span><b>{i.name}</b><small className={i.error ? 'wrong' : ''}>{i.error ?? (i.done < 1 ? `${Math.round(i.done * 100)} % of ${say(i.size)}` : say(i.size))}</small>{!i.error && i.done < 1 && <progress aria-label={i.name} value={i.done} />}</span>
              <button type="button" aria-label={`Remove ${i.name}`} disabled={disabled} onClick={() => put(all.current.filter((x) => x.id !== i.id))}>×</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
