import type { ComponentProps } from 'react';
import './seat-picker.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  rows?: number;
  seats?: number;
  most?: number;
  taken?: string;
  disabled?: boolean;
};

/** Seats of a room, such as "B4". "taken" has the ones that are gone, with commas between. */
export function SeatPicker({ value, onChange, rows = 4, seats = 8, most = 2, taken = 'A3, A4, C6', disabled, ...rest }: Props) {
  const gone = taken.split(',').map((t) => t.trim());
  const press = (seat: string) => onChange(value.includes(seat) ? value.filter((s) => s !== seat) : [...value, seat].slice(-Math.max(1, most)));
  return (
    <div {...rest} role="group" className="seat-picker">
      <p aria-hidden="true">Front</p>
      {Array.from({ length: rows }, (_, r) => String.fromCharCode(65 + r)).map((row) => (
        <div key={row}>
          <span aria-hidden="true">{row}</span>
          {Array.from({ length: seats }, (_, i) => row + (i + 1)).map((seat) => <button key={seat} type="button" aria-label={'Seat ' + seat} aria-pressed={value.includes(seat)} disabled={disabled || gone.includes(seat)} onClick={() => press(seat)} />)}
        </div>
      ))}
    </div>
  );
}
