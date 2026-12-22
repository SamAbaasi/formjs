/**
 * Conditional options for Dropdown+, radio and checklist: each rule has a FEEL `condition`
 * and the option values it shows (`visible_options`).
 *
 * Source: utils/conditionalRules.js (applyConditionalRules) and
 * components/FormStaticSelectDropdown/FormStaticSelectDropdown.tsx.
 *
 * Kept: rules are checked in order; priority mode (the default) uses the first rule that
 * matches; merge mode shows the union of every matching rule; a rule with an empty
 * condition is skipped; a condition that fails to evaluate counts as "does not match".
 *
 * Changed on purpose (blueprint §9, "same no-rule-matches behaviour"): the source showed ALL
 * options in radio and checklist when no rule matched, but NONE in the dropdown. Here all
 * three show none and say why. To show something by default, add a last rule with the
 * condition `true`. Radio and checklist now really apply priority mode (the source read the
 * flag but its pre-evaluated path ignored it).
 */
export type OptionRule = { condition?: string; visible_options?: unknown[] };

export type RuleOutcome<T> = {
  options: T[];
  /** index of each rule that matched (priority mode: at most one) */
  matched: number[];
  /** rules exist but none matched: nothing is shown */
  noMatch: boolean;
};

export function applyOptionRules<T extends { value: unknown }>(
  options: T[],
  rules: OptionRule[] | undefined,
  matches: (condition: string) => boolean,
  priorityMode = true
): RuleOutcome<T> {
  const active = (rules || []).map((r, i) => ({ r, i })).filter(({ r }) => r && typeof r.condition === 'string' && r.condition.trim());
  if (!active.length) return { options, matched: [], noMatch: false };
  const matched: number[] = [];
  for (const { r, i } of active) {
    let ok = false;
    try { ok = matches(r.condition!); } catch { ok = false; }
    if (!ok) continue;
    matched.push(i);
    if (priorityMode) break;
  }
  if (!matched.length) return { options: [], matched, noMatch: true };
  const visible = new Set(matched.flatMap((i) => (rules![i].visible_options || []).map((v) => String(v))));
  return { options: options.filter((o) => visible.has(String(o.value))), matched, noMatch: false };
}
