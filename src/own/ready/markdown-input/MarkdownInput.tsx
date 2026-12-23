import { useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import './markdown-input.css';

type Props = Omit<ComponentProps<'textarea'>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  disabled?: boolean;
};

const BUTTONS = [['Bold', 'B', '**', '**'], ['Italic', 'I', '*', '*'], ['List', '•', '\n- ', ''], ['Link', '↗', '[', '](https://)']];
/** bold, italic and links inside a line */
const inline = (text: string) => text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)\s]+\))/).map((part, i) => {
  const link = /^\[([^\]]+)\]\((.+)\)$/.exec(part);
  if (link) return <a key={i} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
  if (/^\*\*.+\*\*$/.test(part)) return <b key={i}>{part.slice(2, -2)}</b>;
  return /^\*.+\*$/.test(part) ? <i key={i}>{part.slice(1, -1)}</i> : part;
});

/** Text with bold, italic, lists and links. The value is Markdown. */
export function MarkdownInput({ value, onChange, rows = 4, disabled, ...rest }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const wrap = (before: string, after: string) => {
    const { selectionStart: a, selectionEnd: b } = area.current!;
    onChange(value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b));
    requestAnimationFrame(() => { area.current?.focus(); area.current?.setSelectionRange(a + before.length, b + before.length); });
  };
  return (
    <div className="markdown-input">
      <div>
        {BUTTONS.map(([name, sign, before, after]) => <button key={name} type="button" aria-label={name} title={name} disabled={disabled || preview} onClick={() => wrap(before, after)}>{sign}</button>)}
        <button type="button" className="look" aria-pressed={preview} onClick={() => setPreview(!preview)}>Preview</button>
      </div>
      {preview ? <div className="page">{value.split('\n').map((line, i) => <p key={i} className={line.startsWith('- ') ? 'item' : ''}>{inline(line.replace(/^- /, ''))}</p>)}</div>
        : <textarea {...rest} ref={area} rows={rows} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}
