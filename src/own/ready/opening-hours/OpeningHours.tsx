import type { ComponentProps } from 'react';
import './opening-hours.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, { from: string; to: string }> | null;
  onChange: (value: Record<string, { from: string; to: string }>) => void;
  from?: string;
  to?: string;
  disabled?: boolean;
};

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** A row per day. The value has only the days that are open: { monday: { from, to } }. */
export function OpeningHours({ value, onChange, from = '09:00', to = '17:00', disabled, ...rest }: Props) {
  const set = (day: string, hours: { from: string; to: string } | null) => {
    const next = { ...value };
    if (hours) next[day] = hours; else delete next[day];
    onChange(next);
  };
  return (
    <div {...rest} role="group" className="opening-hours">
      {DAYS.map((day, i) => {
        const name = new Date(2021, 0, 4 + i).toLocaleDateString(undefined, { weekday: 'long' }), hours = value?.[day];
        return (
          <div key={day}>
            <label><input type="checkbox" disabled={disabled} checked={!!hours} onChange={(e) => set(day, e.target.checked ? { from, to } : null)} /> {name}</label>
            {hours ? <>
              <input type="time" aria-label={name + ' from'} disabled={disabled} value={hours.from} onChange={(e) => set(day, { ...hours, from: e.target.value })} />
              <span aria-hidden="true">–</span>
              <input type="time" aria-label={name + ' to'} disabled={disabled} value={hours.to} onChange={(e) => set(day, { ...hours, to: e.target.value })} />
            </> : <span>closed</span>}
          </div>
        );
      })}
    </div>
  );
}
