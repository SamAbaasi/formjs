/**
 * Dynamic list with a minimum and a maximum number of rows (`minimumRepetitions`,
 * `maximumRepetitions`; defaults 1 and 100, invalid values fall back to them).
 *
 * form-js renders the rows and the "Add new" footer through the `repeatRenderManager`
 * service; both read `field.allowAddRemove`. This module wraps those two renderers and passes
 * a field with `allowAddRemove: false` when the list is at its maximum (no Add) or at its
 * minimum (no Remove). No DOM is touched.
 *
 * Source: fieldTypes/dynamicList/render/index.js. Changed: the source disabled the built-in
 * buttons in the DOM and cancelled their clicks in the capture phase; that needed a guard for
 * nested lists. Passing the field is enough and nests by itself. Locked lists (the form or the
 * list read-only or disabled) get `allowAddRemove: false` too: form-js disables its Add button
 * then, but its Remove buttons stayed active.
 */
import { DynamicList } from '@bpmn-io/form-js-viewer';
import { html } from './core';

export const LIST_DEFAULTS = { min: 1, max: 100 };

export function listLimits(field: any) {
  const int = (v: unknown, d: number) => (Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : d);
  const min = int(field?.minimumRepetitions, LIST_DEFAULTS.min);
  const max = Math.max(min, int(field?.maximumRepetitions, LIST_DEFAULTS.max));
  return { min, max };
}

const getIn = (obj: any, path: (string | number)[]) => path.reduce((o, k) => (o == null ? o : o[k]), obj);

export class DynamicListLimits {
  static $inject = ['repeatRenderManager', 'pathRegistry', 'form'];

  constructor(manager: any, pathRegistry: any, form: any) {
    if (!manager?.Repeater || !manager?.RepeatFooter) return;
    const Rows = manager.Repeater;
    const Footer = manager.RepeatFooter;
    const count = (props: any) => {
      const path = pathRegistry.getValuePath(props.field, { indexes: props.indexes });
      const value = getIn(form._getState().data, path);
      return Array.isArray(value) ? value.length : 0;
    };
    // a locked list (the form, or the list itself, read-only or disabled) adds and removes nothing:
    // form-js disables its Add button then, but not the Remove buttons (viewer dist L7816-L7824)
    const locked = (props: any) => {
      const p = form._getState().properties || {};
      return !!(props.readonly || props.disabled || p.readOnly || p.disabled || props.field?.readonly === true || props.field?.disabled === true);
    };
    const limited = (props: any, allowed: boolean) => (allowed && !locked(props) ? props : { ...props, field: { ...props.field, allowAddRemove: false } });
    manager.Repeater = function LimitedRows(props: any) {
      if (!props.field?.allowAddRemove) return html`<${Rows} ...${props} />`;
      return html`<${Rows} ...${limited(props, count(props) > listLimits(props.field).min)} />`;
    };
    manager.RepeatFooter = function LimitedFooter(props: any) {
      if (!props.field?.allowAddRemove) return html`<${Footer} ...${props} />`;
      const n = count(props);
      const { min, max } = listLimits(props.field);
      const atMax = n >= max;
      return html`<${Footer} ...${limited(props, !atMax)} /><div class="fg-list-limit" data-testid="list-limit">${n} of ${max} rows${min ? ` · at least ${min}` : ''}${atMax ? ' · maximum reached' : ''}</div>`;
    };
  }
}

/** The built-in component with a `create` that adds the two limits (the config object is our own). */
export function DynamicListWithLimits(props: any) {
  return html`<${DynamicList} ...${props} />`;
}
DynamicListWithLimits.config = {
  ...DynamicList.config,
  // The editor calls create() on import too, with the field's own attributes: they must win.
  create: (options: any = {}) => ({
    minimumRepetitions: LIST_DEFAULTS.min,
    maximumRepetitions: 5,
    ...(DynamicList.config.create ? DynamicList.config.create(options) : options)
  })
};
