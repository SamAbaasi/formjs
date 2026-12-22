/**
 * HTML with content from the form data (override of the built-in `html` type).
 *
 * If the field has a `key` and the form data has a text under it, that text is the content.
 * The built-in Html still renders it: it fills {{ templates }}, escapes values and sanitises
 * the result, so a value from data cannot inject a script.
 *
 * Source: fieldTypes/html/render/index.js. The built-in config (keyed: false) is kept, so
 * form-js neither binds nor submits this key; only the wrapper reads it.
 */
import { Html } from '@bpmn-io/form-js-viewer';
import { html, useFormData } from './core';

export function HtmlFromData(props: any) {
  const { field } = props;
  const data = useFormData();
  const fromData = field.key ? data[field.key] : undefined;
  const shown = typeof fromData === 'string' && fromData.trim() ? { ...field, content: fromData } : field;
  return html`<${Html} ...${props} field=${shown} />`;
}
HtmlFromData.config = Html.config;
