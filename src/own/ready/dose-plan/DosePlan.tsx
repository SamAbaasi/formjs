import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './dose-plan.css';

type Dose = { medicine: string; morning: number; noon: number; evening: number; night: number; meal: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Dose[];
  onChange: (value: Dose[]) => void;
  most?: number;
  disabled?: boolean;
};

const TIMES = ['morning', 'noon', 'evening', 'night'] as const;
const SKY = { morning: <path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 8V5M5.6 10.6 4 9M18.4 10.6 20 9" />, noon: <><circle cx="12" cy="12" r="4.2" /><path d="M12 4V2.6M12 21.4V20M4 12H2.6M21.4 12H20M6.3 6.3l-1-1M18.7 18.7l-1-1M6.3 17.7l-1 1M18.7 5.3l-1 1" /></>, evening: <path d="M4 17h16M7 17a5 5 0 0 1 10 0M12 4v5m-2.4-2.2L12 9l2.4-2.2" />, night: <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" /> };
const EMPTY: Dose = { medicine: '', morning: 0, noon: 0, evening: 0, night: 0, meal: '' };
/** each press gives a half more, up to three */
const more = (n: number) => (n >= 3 ? 0 : n + (n < 1 ? 0.5 : 1)), half = (n: number) => (n === 0.5 ? '½' : String(n));

/** Which medicine, how much and when. Press the times of the day; the short form, 1-0-1-0, is written below. */
export function DosePlan({ value, onChange, most = 6, disabled, ...rest }: Props) {
  const [now, setNow] = useState(value), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setNow(value); } }, [value]);
  const rows = now.length ? now : [EMPTY];
  const send = (next: Dose[]) => { setNow(next); sent.current = next.filter((d) => d.medicine.trim()); onChange(sent.current); };
  const set = (i: number, part: Partial<Dose>) => send(rows.map((d, k) => (k === i ? { ...d, ...part } : d)));
  return (
    <div {...rest} role="group" className="dose-plan">
      {rows.map((d, i) => (
        <div key={i}>
          <input type="text" aria-label={`Medicine ${i + 1}`} placeholder="Medicine, such as Example 20 mg" disabled={disabled} value={d.medicine} onChange={(e) => set(i, { medicine: e.target.value })} />
          <button type="button" className="drop" aria-label={`Remove medicine ${i + 1}`} disabled={disabled} onClick={() => send(rows.filter((_, k) => k !== i))}>×</button>
          <span className="day">
            {TIMES.map((t) => <button key={t} type="button" className={`${t}${d[t] ? ' on' : ''}`} disabled={disabled} onClick={() => set(i, { [t]: more(d[t]) })}><svg viewBox="0 0 24 24" aria-hidden="true">{SKY[t]}</svg><small>{t} </small><b>{half(d[t])}</b></button>)}
          </span>
          <select aria-label={`Meal ${i + 1}`} disabled={disabled} value={d.meal} onChange={(e) => set(i, { meal: e.target.value })}><option value="">with or without food</option><option value="before">before the meal</option><option value="with">with the meal</option><option value="after">after the meal</option></select>
          <code>{TIMES.map((t) => half(d[t])).join('-')}</code>
        </div>
      ))}
      {rows.length < most && <button type="button" className="add" disabled={disabled} onClick={() => setNow([...rows, EMPTY])}>Add a medicine</button>}
    </div>
  );
}
