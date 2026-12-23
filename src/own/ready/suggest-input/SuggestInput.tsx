import { useId, useState } from 'react';
import type { ComponentProps } from 'react';
import './suggest-input.css';

type Option = { value: string; label: string };
type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  onlyFromList?: boolean;
  disabled?: boolean;
};

/** Free text, with the usual answers to pick from. */
export function SuggestInput({ value, onChange, options, onlyFromList = false, disabled, ...rest }: Props) {
  const [other, setOther] = useState(''), id = useId();
  const set = (text: string) => {
    const known = !onlyFromList || !text || options.some((o) => o.label === text);
    setOther(known ? '' : text);
    onChange(known ? text : '');
  };
  return (
    <div className="suggest-input">
      <input {...rest} type="text" list={id} autoComplete="off" disabled={disabled} value={value || other} onChange={(e) => set(e.target.value)} />
      <datalist id={id}>{options.map((o) => <option key={o.value} value={o.label} />)}</datalist>
      {other && <p role="status">Choose one of the suggestions.</p>}
    </div>
  );
}
