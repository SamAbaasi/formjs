import type { ComponentProps } from 'react';
import './router-lights.css';

type Option = { value: string; label: string };
type Light = 'off' | 'on' | 'blinking' | 'red';
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: Record<string, Light> | null;
  onChange: (value: Record<string, Light> | null) => void;
  options: Option[];
  disabled?: boolean;
};

const NEXT: Record<Light, Light> = { off: 'on', on: 'blinking', blinking: 'red', red: 'off' };
const SAY: Record<Light, string> = { off: 'off', on: 'green', blinking: 'blinking', red: 'red' };

/** The customer sets the lights as they look on the box at home. Each press changes one light. */
export function RouterLights({ value, onChange, options, disabled, ...rest }: Props) {
  const now = (key: string): Light => value?.[key] ?? 'off';
  const press = (key: string) => onChange({ ...Object.fromEntries(options.map((o) => [o.value, now(o.value)])), [key]: NEXT[now(key)] });
  return (
    <div {...rest} role="group" className="router-lights">
      <div className="box">
        <div>
          {options.map((o) => <button key={o.value} type="button" className={now(o.value)} aria-label={`${o.label}: ${SAY[now(o.value)]}`} disabled={disabled} onClick={() => press(o.value)}><i /><span>{o.label}</span></button>)}
        </div>
      </div>
      <p role="status">{value ? options.map((o) => `${o.label} ${SAY[now(o.value)]}`).join(', ') : 'Press each light until it looks like yours.'}</p>
    </div>
  );
}
