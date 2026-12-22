/** At most `max` rows, with every result among them: a table that shows only the hidden cases does not explain a Hide rule. */
export function bothSides<T>(rows: T[], result: (row: T) => unknown, max: number): T[] {
  if (rows.length <= max) return rows;
  const groups = new Map<unknown, T[]>();
  for (const r of rows) { const k = result(r); groups.set(k, [...(groups.get(k) || []), r]); }
  const chosen = new Set<T>();
  for (let i = 0; chosen.size < max; i++) for (const g of groups.values()) if (g[i] !== undefined && chosen.size < max) chosen.add(g[i]);
  return rows.filter((r) => chosen.has(r));
}
