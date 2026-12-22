/** What the assistant knows about the page the reader is on, and how it hands a rule to the FEEL playground. */
import type { PlaygroundField, UseId } from '../feel/playground';
import { getFormFields } from '../formjs/tools';

export interface FormContext { label: string; fields: PlaygroundField[] }
let current: (() => FormContext | null) | null = null;
let opened: (() => FormContext | null) | null = null;
/** The form the reader opened in Ask comes first, on every page. */
export const provideOpened = (read: () => FormContext | null) => { opened = read; };
/** The FEEL playground registers its fields; returns the function that takes them back. */
export function provideForm(read: () => FormContext | null) {
  current = read;
  return () => { if (current === read) current = null; };
}

const NOT_INPUT = ['text', 'html', 'image', 'spacer', 'separator', 'group', 'dynamiclist', 'iframe', 'table', 'documentPreview', 'button', 'default'];
/** The form at hand: the playground's fields, or the form open in the Studio or in a lesson lab. */
export function formAtHand(): FormContext | null {
  const mine = opened?.();
  if (mine?.fields.length) return mine;
  const own = current?.();
  if (own?.fields.length) return own;
  try {
    const schema = (window as any).__fgLab?.getSchema?.();
    const fields = schema ? (getFormFields(schema) as PlaygroundField[]).filter((f) => !NOT_INPUT.includes(f.type)) : [];
    return fields.length ? { label: 'the form on this page', fields } : null;
  } catch { return null; }
}

export interface FeelHandoff { body: string; use: UseId; target?: string; fields: PlaygroundField[] }
let waiting: FeelHandoff | null = null;
export function sendToPlayground(h: FeelHandoff) {
  waiting = h;
  window.dispatchEvent(new Event('fg-feel-handoff'));
}
export function takeFromAssistant(): FeelHandoff | null {
  const h = waiting;
  waiting = null;
  return h;
}
