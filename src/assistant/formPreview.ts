/** The opened form, made ready to run live beside a rule: the whole form, or only the fields a rule touches. */
import { stripEquals } from '../formjs/feel/engine';
import { fieldsRead, type FormField, type OpenForm } from './formFile';

export const idFor = (at: string) => `fg_${at.replace(/\./g, '_')}x`;
const EXTENSION_KEYS = ['requiredExpression', 'disabledExpression', 'readonlyExpression', 'persistentExpression', 'feelExpression', 'latestBindingExpression', 'showLatestValueExpression', 'dropdown_config'];
const NEEDS_OPTIONS = ['select', 'radio', 'checklist', 'taglist', 'dropdown'];

/** The fields of one rule: the one that changes and those it reads. */
export function fieldsAround(form: OpenForm, target: FormField, rule: string): Set<string> {
  return new Set([target.at, ...fieldsRead(form, target, stripEquals(rule))]);
}

export interface Preview { schema: any; /** labels of fields shown as a text box, because their type or their options are not in the file */ swapped: string[]; extended: boolean; /** Hide rules of other fields that are off here */ off: number }

const withoutRemote = (s: string) => s.replace(/<\/?(img|picture|source|video|audio|iframe|object|embed|link)\b[^>]*>/gi, '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/url\([^)]*\)/gi, 'none').replace(/@import[^;]*;?/gi, '');

/** With `only`, the rule is alone: the Hide rules of the other fields are off, so nothing else decides what is seen. */
export function previewSchema(form: OpenForm, only: Set<string> | null, knows: (type: string) => boolean, target?: string): Preview {
  let off = 0;
  const swapped: string[] = [];
  let extended = false;
  const inside = (at: string) => [...only!].some((k) => k === at || k.startsWith(`${at}.`));
  const walk = (list: any[], at: string, all: boolean): any[] => list.flatMap((source, i) => {
    const here = at ? `${at}.${i}` : String(i);
    if (!source || typeof source !== 'object') return [];
    if (only && !all && !inside(here)) return [];
    const { layout, autoFillLogic, ...c } = structuredClone({ ...source, components: undefined });
    delete c.components;
    if (!only && layout) c.layout = layout;
    c.id = idFor(here);
    if (only && here !== target && c.conditional?.hide) { delete c.conditional; off++; }
    const f = form.fields.find((x) => x.at === here);
    const type = String(c.type);
    // the page promises that nothing is sent: a picture or a page from another server is not loaded
    if (type === 'iframe' || type === 'documentPreview' || (type === 'image' && !/^data:/.test(String(c.source || '')))) {
      const { id, conditional } = c;
      return [{ id, type: 'text', text: `*${type === 'image' ? 'Picture' : 'Embedded page'}: not loaded here.*`, ...(conditional ? { conditional } : {}) }];
    }
    for (const k of ['content', 'text']) if (typeof c[k] === 'string') c[k] = withoutRemote(c[k]);
    const value = c.key && !Array.isArray(source.components);
    if (!knows(type) || (NEEDS_OPTIONS.includes(type) && !f?.options?.length && !c.valuesExpression)) {
      if (!value) { if (!Array.isArray(source.components)) return []; c.type = 'group'; } else {
        swapped.push(f?.label || c.key);
        for (const k of ['values', 'valuesKey', 'dropdown_config', 'defaultValue', 'validate']) delete c[k];
        c.type = 'textfield';
      }
    }
    if (EXTENSION_KEYS.some((k) => c[k] !== undefined) || ['dropdown', 'fileupload', 'datatable', 'gridfield', 'imageannotate'].includes(c.type)) extended = true;
    if (Array.isArray(source.components)) c.components = walk(source.components, here, all || !!only?.has(here));
    return [c];
  });
  const { components, id, ...rest } = form.schema;
  return { schema: { ...structuredClone(rest), type: 'default', id: 'Preview', components: walk(components, '', false) }, swapped, extended, off };
}
