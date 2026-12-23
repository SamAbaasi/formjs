import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './date-time.css';

const two = (n: number) => String(n).padStart(2, '0');
const day = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** the shortcuts, counted from today */
const shortcuts = (allow: string) => { const at = (days: number, time: string) => { const d = new Date(); d.setDate(d.getDate() + days); return { date: day(d), time }; }, monday = ((8 - new Date().getDay()) % 7) || 7, d = new Date(); return allow === 'earlier' ? [{ say: 'Now', ...at(0, `${two(d.getHours())}:${two(d.getMinutes())}`) }, { say: 'Yesterday 9:00', ...at(-1, '09:00') }, { say: 'Yesterday 18:00', ...at(-1, '18:00') }] : [{ say: 'Tomorrow 9:00', ...at(1, '09:00') }, { say: 'Tomorrow 14:00', ...at(1, '14:00') }, { say: 'Next Monday 9:00', ...at(monday, '09:00') }]; };
const away = (date: string) => { const n = Math.round((Date.parse(date) - Date.parse(day(new Date()))) / 86400000); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`; };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  step?: number;
  allow?: 'any' | 'later' | 'earlier';
  disabled?: boolean;
};

/** A day and a time together, with shortcuts. The value is the local time, such as 2026-12-24T09:30. */
export function DateTime({ value, onChange, step = 15, allow = 'any', disabled, ...rest }: Props) {
  const [now, setNow] = useState(() => ({ date: value.slice(0, 10), time: value.slice(11, 16) })), [wrong, setWrong] = useState(false), sent = useRef(value);
  useEffect(() => { if (value !== sent.current) { sent.current = value; setNow({ date: value.slice(0, 10), time: value.slice(11, 16) }); } }, [value]);
  const set = (part: Partial<typeof now>) => {
    const next = { ...now, ...part }, whole = next.date && next.time ? `${next.date}T${next.time}` : '', bad = !!whole && (allow === 'later' ? new Date(whole) < new Date() : allow === 'earlier' && new Date(whole) > new Date());
    setNow(next); setWrong(bad);
    sent.current = bad ? '' : whole;
    onChange(sent.current);
  };
  return (
    <div {...rest} role="group" className="date-time">
      <div>
        <input type="date" aria-label="Day" disabled={disabled} value={now.date} onChange={(e) => set({ date: e.target.value })} />
        <input type="time" aria-label="Time" step={step * 60} disabled={disabled} value={now.time} onChange={(e) => set({ time: e.target.value })} />
      </div>
      <div className="soon">{shortcuts(allow).map((s) => <button key={s.say} type="button" aria-pressed={now.date === s.date && now.time === s.time} disabled={disabled} onClick={() => set({ date: s.date, time: s.time })}>{s.say}</button>)}</div>
      {wrong ? <p role="alert">{allow === 'later' ? 'This is in the past.' : 'This is still to come.'}</p> : now.date && <p role="status">{new Date(`${now.date}T00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, {away(now.date)}{!now.time && '. At what time?'}</p>}
    </div>
  );
}
