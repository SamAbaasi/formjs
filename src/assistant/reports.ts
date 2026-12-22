/**
 * What was reported to form-js: number, title, state and version of its issues (public/form-js-issues.json, written by
 * scripts/community/form-js-issues.mjs). Ask searches the titles when the guide has no page, or is not sure of one.
 */
import { BASE } from '../router';
import { buildIndex, tokens } from './answer';

export type Row = [number: number, title: string, state: 'open' | 'closed' | 'declined', version?: string];
export interface Report { number: number; title: string; url: string; state: Row[2]; /** the version with the fix, or with the feature */ version?: string; feature?: true; /** the question says nearly all of the title */ close?: true }
export interface Reports { find: (question: string) => Report[]; get: (number: number) => Report | null }

const URL_ = 'https://github.com/bpmn-io/form-js/issues/';
const report = ([number, title, state, version]: Row): Report => ({ number, title: title.replace(/`/g, ''), url: URL_ + number, state, ...(version ? { version: version.replace('+', ''), ...(version[0] === '+' ? { feature: true as const } : {}) } : {}) });
const LITTLE = new Set('a an the i my we our you your it its is are was be been am do does did how can could should would will to of in on at for with and or but so if then than that this these those what which who whom where when why from by as into about there here not no any some use using used get make want need when field form forms js formjs bpmn allow support add while during'.split(' ').flatMap(tokens));

export function buildReports(rows: Row[]): Reports {
  const by = new Map(rows.map((r) => [r[0], r]));
  const index = buildIndex(rows.map(([n, title]) => ({ id: String(n), title, kind: 'issue', url: '' })), []);
  const own = (text: string) => new Set(tokens(text).filter((w) => !LITTLE.has(w)));
  const often = new Map<string, number>();
  const words = new Map(rows.map(([n, title]) => { const w = own(title); w.forEach((x) => often.set(x, (often.get(x) || 0) + 1)); return [n, w]; }));
  const rare = (w: string) => Math.log(1 + rows.length / (often.get(w) || 1));
  return {
    get: (n) => { const r = by.get(n); return r ? report(r) : null; },
    /** Reports whose title and the question say the same, for the most part of one of the two: a pasted report is long, a typed question is short. */
    find: (question) => {
      const asked = own(question);
      const sum = (l: Iterable<string>) => [...l].reduce((n, w) => n + rare(w), 0);
      return index.find(question, 6).map((p) => {
        const title = words.get(Number(p.doc.id))!;
        const same = [...title].filter((w) => asked.has(w));
        return { n: Number(p.doc.id), same: same.length, title: sum(same) / (sum(title) || 1), asked: sum(same) / (sum(asked) || 1) };
      }).filter((x) => x.same >= 2 && (x.title >= COVER || x.asked >= ASKED)).slice(0, 3).map((x) => ({ ...report(by.get(x.n)!), ...(x.title >= CLOSE ? { close: true as const } : {}) }));
    }
  };
}
/** the share of a title that has to be in the question, or the share of the question in a title */
const COVER = 0.5;
const ASKED = 0.5;
const CLOSE = 0.8;

let cache: Promise<Reports> | null = null;
/** Loaded with the first question that needs it. Without it Ask still answers from its pages. */
export const loadReports = () => (cache ??= fetch(`${BASE}/form-js-issues.json`).then((r) => (r.ok ? r.json() : { issues: [] })).then((d) => buildReports(d.issues)).catch(() => { cache = null; return buildReports([]); }));
