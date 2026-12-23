import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import './work-timer.css';

type Work = { minutes: number; started: string; stopped: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Work | null;
  onChange: (value: Work | null) => void;
  disabled?: boolean;
};

const two = (n: number) => String(Math.floor(n)).padStart(2, '0');

/** Start, stop, and correct it if needed. The start is in the value, so a saved form goes on counting. */
export function WorkTimer({ value, onChange, disabled, ...rest }: Props) {
  const running = !!value && !value.stopped, [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  const start = () => { setNow(Date.now()); onChange({ minutes: 0, started: new Date().toISOString(), stopped: '' }); };
  const stop = () => { if (value) onChange({ ...value, stopped: new Date().toISOString(), minutes: Math.round((Date.now() - new Date(value.started).getTime()) / 60000) }); };
  const seconds = value ? Math.max(0, (now - new Date(value.started).getTime()) / 1000) : 0;
  return (
    <div {...rest} role="group" className="work-timer">
      {running ? <>
        <b role="timer">{two(seconds / 3600)}:{two((seconds / 60) % 60)}:{two(seconds % 60)}</b>
        <button type="button" className="press" disabled={disabled} onClick={stop}>Stop</button>
      </> : <>
        {value && <label><input type="number" aria-label="Minutes" min={0} disabled={disabled} value={value.minutes} onChange={(e) => onChange({ ...value, minutes: Math.max(0, Number(e.target.value)) })} /> minutes</label>}
        <button type="button" className={value ? '' : 'press'} disabled={disabled} onClick={start}>{value ? 'Start over' : 'Start'}</button>
      </>}
    </div>
  );
}
