import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './bulk-values.css';

type Props = Omit<ComponentProps<'div'>, 'value' | 'onChange'> & {
  value: string[];
  onChange: (value: string[]) => void;
  pattern?: string;
  most?: number;
  capitals?: boolean;
  disabled?: boolean;
};

/** a pattern that cannot be read asks for nothing */
const shape = (pattern: string) => { try { return pattern ? new RegExp(`^(?:${pattern})$`) : null; } catch { return null; } };
const cut = (text: string) => text.split(/[\n,;\t]+/).map((t) => t.trim()).filter(Boolean);

/** Paste a list: from a table, a mail or a file. Doubles go out, and what does not fit the pattern is named. */
export function BulkValues({ value, onChange, pattern = '', most = 200, capitals = false, disabled, ...rest }: Props) {
  const [text, setText] = useState(value.join('\n')), sent = useRef(value);
  // a value from outside; Form.js gives the component's own value back as a copy
  useEffect(() => { if (JSON.stringify(value) !== JSON.stringify(sent.current)) { sent.current = value; setText(value.join('\n')); } }, [value]);
  const sort = (typed: string) => {
    const all = cut(capitals ? typed.toUpperCase() : typed), once = [...new Set(all)], rule = shape(pattern), fits = (t: string) => !rule || rule.test(t);
    return { good: once.filter(fits).slice(0, most), wrong: once.filter((t) => !fits(t)), doubles: all.length - once.length };
  };
  const { good, wrong, doubles } = sort(text);
  const set = (typed: string) => { setText(typed); sent.current = sort(typed).good; onChange(sent.current); };
  return (
    <div {...rest} role="group" className="bulk-values">
      <textarea rows={4} aria-label="Values, one on each line" placeholder="One on each line, or with commas" spellCheck={false} disabled={disabled} value={text} onChange={(e) => set(e.target.value)} />
      {text.trim() && <p role="status"><b>{good.length}</b> {good.length === 1 ? 'value' : 'values'}{doubles > 0 && `, ${doubles} double left out`}</p>}
      {wrong.length > 0 && <p className="wrong">Not in the right shape: {wrong.slice(0, 5).join(', ')}{wrong.length > 5 && ` and ${wrong.length - 5} more`}</p>}
    </div>
  );
}
