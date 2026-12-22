/**
 * Radio and checklist with conditional options (overrides of the built-in types).
 *
 * The built-in component still renders, validates and submits the field; the wrapper only
 * passes it a filtered `values` list. `radio_config` / `checklist_config` hold the rules:
 *   { conditional_rules: [{ condition: "=FEEL", visible_options: [values] }], priority_mode }
 * A selection that a rule hides is cleared by form-js itself (its cleanup hooks drop values
 * that are not among the options).
 *
 * Source: fieldTypes/radio/render/index.js and fieldTypes/checklist/render/index.js (wrapper
 * service), utils/conditionalRules.js. Pattern 2 of reference/components, with one change:
 * the built-in is rendered as a child component, not called as a plain function, so its hooks
 * keep their own slots. Rules apply to static options (values set in the panel); options
 * from a data key or an expression are shown as form-js gives them.
 */
import { useMemo } from 'preact/hooks';
import { Checklist, Radio } from '@bpmn-io/form-js-viewer';
import { feelTrue, html, useFeel, useFormData } from './core';
import { applyOptionRules } from './optionRules';

export const CHOICE_CONFIG_KEY: Record<string, string> = { radio: 'radio_config', checklist: 'checklist_config' };

function withOptionRules(Builtin: any, type: 'radio' | 'checklist') {
  const configKey = CHOICE_CONFIG_KEY[type];
  function WithRules(props: any) {
    const { field } = props;
    const cfg = field[configKey] || {};
    const data = useFormData();
    const feel = useFeel();
    const hasRules = Array.isArray(field.values) && (cfg.conditional_rules || []).some((r: any) => r?.condition?.trim());
    const outcome = hasRules
      ? applyOptionRules(field.values, cfg.conditional_rules, (c) => feelTrue(feel, c, data), cfg.priority_mode !== false)
      : null;
    const key = outcome ? outcome.options.map((o: any) => String(o.value)).join('|') : '';
    // A stable field object while the visible options stay the same (form-js memoizes on it).
    const shown = useMemo(() => (outcome ? { ...field, values: outcome.options } : field), [field, key]);
    return html`<${Builtin} ...${props} field=${shown} />${outcome?.noMatch ? html`<div class="fg-options-note" data-testid="options-note">No options for the current answers.</div>` : null}`;
  }
  WithRules.config = Builtin.config;
  return WithRules;
}

export const RadioWithRules = withOptionRules(Radio, 'radio');
export const ChecklistWithRules = withOptionRules(Checklist, 'checklist');
