import { useState } from 'react';
import type { ComponentProps } from 'react';
import './tag-input.css';

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
};

/** The reader's own words, not a fixed list. Enter or a comma adds one, Backspace takes the last one away. */
export function TagInput({ value, onChange, placeholder = 'Add one and press Enter', disabled, ...rest }: Props) {
  const [text, setText] = useState('');
  const add = () => { const tag = text.trim(); setText(''); if (tag && !value.includes(tag)) onChange([...value, tag]); };
  return (
    <div className="tag-input">
      {value.map((tag) => (
        <span key={tag}>{tag}<button type="button" aria-label={'Remove ' + tag} disabled={disabled} onClick={() => onChange(value.filter((t) => t !== tag))}>×</button></span>
      ))}
      <input {...rest} type="text" disabled={disabled} value={text} placeholder={value.length ? '' : placeholder} onChange={(e) => setText(e.target.value)} onBlur={add}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
          if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }} />
    </div>
  );
}
