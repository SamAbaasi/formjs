import type { ComponentProps } from 'react';
import './inspection-list.css';

type Option = { value: string; label: string };
type Point = { state: 'ok' | 'fault' | 'none'; note: string };
type Points = Record<string, Point>;
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Points | null;
  onChange: (value: Points | null) => void;
  options: Option[];
  disabled?: boolean;
};

const STATES = { ok: 'OK', fault: 'Fault', none: 'Not here' } as const;

/** Each point is OK, faulty or not there. A fault asks for a note. */
export function InspectionList({ value, onChange, options, disabled, ...rest }: Props) {
  const done = options.filter((o) => value?.[o.value]), faults = done.filter((o) => value![o.value].state === 'fault').length;
  return (
    <div {...rest} role="group" className="inspection-list">
      {options.map((o) => {
        const now = value?.[o.value], set = (part: Partial<Point>) => onChange({ ...value, [o.value]: { state: 'ok', note: '', ...now, ...part } });
        return (
          <div key={o.value} role="group" aria-label={o.label}>
            <span>{o.label}</span>
            {(['ok', 'fault', 'none'] as const).map((state) => <button key={state} type="button" className={state} aria-label={`${o.label}: ${STATES[state]}`} aria-pressed={now?.state === state} disabled={disabled} onClick={() => set({ state, ...(state !== 'fault' && { note: '' }) })}>{STATES[state]}</button>)}
            {now?.state === 'fault' && <input type="text" aria-label={`What is wrong: ${o.label}`} placeholder="What is wrong?" disabled={disabled} value={now.note} onChange={(e) => set({ note: e.target.value })} />}
          </div>
        );
      })}
      <p role="status">{done.length} of {options.length} checked{faults > 0 && <>, <b>{faults === 1 ? '1 fault' : `${faults} faults`}</b></>}</p>
    </div>
  );
}
