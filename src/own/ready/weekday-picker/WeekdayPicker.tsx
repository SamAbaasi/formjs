import type { ComponentProps } from 'react';
import './weekday-picker.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  firstDay?: 'monday' | 'saturday' | 'sunday';
  disabled?: boolean;
};

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** 3 January 2021 was a Sunday */
const name = (i: number, weekday: 'short' | 'long') => new Date(2021, 0, 3 + i).toLocaleDateString(undefined, { weekday });

export function WeekdayPicker({ value, onChange, firstDay = 'monday', disabled, ...rest }: Props) {
  const first = DAYS.indexOf(firstDay);
  return (
    <div {...rest} role="group" className="weekday-picker">
      {DAYS.map((_, i) => (first + i) % 7).map((i) => {
        const day = DAYS[i], on = value.includes(day);
        return <button key={day} type="button" disabled={disabled} title={name(i, 'long')} aria-pressed={on} onClick={() => onChange(DAYS.filter((d) => (d === day ? !on : value.includes(d))))}>{name(i, 'short')}</button>;
      })}
    </div>
  );
}
