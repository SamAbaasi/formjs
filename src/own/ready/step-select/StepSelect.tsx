import { useState } from 'react';
import type { ComponentProps } from 'react';
import './step-select.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  separator?: string;
  disabled?: boolean;
};

/** One list after the other. An option is a path: "hardware/printer: Hardware / Printer". */
export function StepSelect({ value, onChange, options, separator = '/', disabled, ...rest }: Props) {
  const [picked, setPicked] = useState<string[]>([]);
  const path = value ? value.split(separator) : picked, paths = options.map((o) => ({ value: o.value, ids: o.value.split(separator), names: o.label.split(separator).map((n) => n.trim()) }));
  const steps = Array.from({ length: path.length + 1 }, (_, i) => [...new Map(paths.filter((p) => p.ids.length > i && path.slice(0, i).every((id, k) => p.ids[k] === id)).map((p) => [p.ids[i], p.names[i]]))]).filter((s) => s.length);
  const set = (i: number, id: string) => { const next = [...path.slice(0, i), ...(id ? [id] : [])]; setPicked(next); onChange(paths.find((p) => p.value === next.join(separator))?.value ?? ''); };
  return (
    <div {...rest} role="group" className="step-select">
      {steps.map((step, i) => (
        <select key={i} aria-label={`Step ${i + 1}`} disabled={disabled} value={path[i] ?? ''} onChange={(e) => set(i, e.target.value)}>
          <option value="">{i ? 'and more exactly' : 'Choose'}</option>
          {step.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      ))}
    </div>
  );
}
