/**
 * The running form of the Check page, with two things Form.js does not draw: a place for each hidden field, and a
 * place under the picked field for the reason. Form.js asks its render context what to put there (the editor does
 * the same), so every rule still runs as it does in an app.
 */
import { h } from 'preact';
import { useContext, useEffect, useMemo, useState } from 'preact/hooks';
import { FormRenderContext, LocalExpressionContext } from '@bpmn-io/form-js-viewer';

/** The picked field: its id in the form, and its row (from 0) when it is in a list. */
export interface Mark { id: string; row: string }
export class Marks {
  picked: Mark | null = null;
  labels = new Map<string, string>();
  /** gets the element under the picked field */
  slot: (el: Element | null) => void = () => {};
  private tell = new Set<() => void>();
  pick(m: Mark | null) { if (m?.id === this.picked?.id && m?.row === this.picked?.row) return; this.picked = m; this.tell.forEach((t) => t()); }
  on(t: () => void) { this.tell.add(t); return () => { this.tell.delete(t); }; }
}

/** Never seen in a form, hidden or not. */
const NOTHING = ['expression', 'spacer', 'separator'];

export function marksModule(marks: Marks) {
  const useMark = (id: string) => {
    const row = ((useContext(LocalExpressionContext as any) as any)?.i || []).map((n: number) => n - 1).join('.');
    const is = () => marks.picked?.id === id && marks.picked.row === row;
    const [on, setOn] = useState(is);
    useEffect(() => { setOn(is()); return marks.on(() => setOn(is())); }, [id, row]);
    return { on, attrs: { 'data-ck': id, 'data-row': row } };
  };
  const slot = (el: any) => marks.slot(el);
  const Element = (p: any) => {
    const { on, attrs } = useMark(p.field.id);
    return h('div', { class: `${p.class || ''} ck-field ${on ? 'on' : ''}`, style: p.style, ...attrs } as any, p.children, on ? h('div', { class: 'ck-slot', key: 'slot', ref: slot }) : null);
  };
  const Hidden = ({ field }: any) => {
    const { on, attrs } = useMark(field.id);
    if (NOTHING.includes(field.type)) return null;
    const columns = field.layout?.columns;
    return h('div', { class: `fjs-layout-column ${columns ? `fjs-layout-column-${columns}` : ''}` },
      h('div', { class: `fjs-element ck-field ck-off ${on ? 'on' : ''}`, ...attrs } as any,
        h('button', { type: 'button', class: 'ck-ghost' }, h('span', { class: 'ck-ghost-label' }, marks.labels.get(field.id) || field.type), h('span', { class: 'ck-ghost-tag' }, 'hidden'), h('span', { class: 'ck-ghost-box', 'aria-hidden': 'true' })),
        on ? h('div', { class: 'ck-slot', key: 'slot', ref: slot }) : null));
  };
  function ckMarks(formFields: any) {
    const Root = formFields.get('default');
    const Marked = (props: any) => {
      const outer = useContext(FormRenderContext as any) as any;
      const value = useMemo(() => ({ ...outer, Element, Hidden }), [outer]);
      return h((FormRenderContext as any).Provider, { value }, h(Root, props));
    };
    Marked.config = Root.config;
    formFields.register('default', Marked);
  }
  ckMarks.$inject = ['formFields'];
  return { __init__: ['ckMarks'], ckMarks: ['type', ckMarks] };
}
