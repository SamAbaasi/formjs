import type { ComponentProps } from 'react';
import './duration-input.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: number | null;
  onChange: (value: number | null) => void;
  minuteStep?: number;
  disabled?: boolean;
};

/** Hours and minutes. The value is the whole time in minutes, so a rule can count with it. */
export function DurationInput({ value, onChange, minuteStep = 5, disabled, ...rest }: Props) {
  const hours = value === null ? '' : String(Math.floor(value / 60)), minutes = value === null ? '' : String(value % 60);
  const set = (h: string, m: string) => onChange(h === '' && m === '' ? null : Math.max(0, Number(h)) * 60 + Math.max(0, Number(m)));
  return (
    <div {...rest} role="group" className="duration-input">
      <label><input type="number" min={0} disabled={disabled} value={hours} onChange={(e) => set(e.target.value, minutes)} /> hours</label>
      <label><input type="number" min={0} max={59} step={minuteStep} disabled={disabled} value={minutes} onChange={(e) => set(hours, e.target.value)} /> minutes</label>
    </div>
  );
}
