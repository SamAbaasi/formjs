/**
 * What Ask shows for a question: one page when it is sure, a few pages when it is not, or none.
 * A wrong page that looks like an answer costs the reader more than "I am not sure".
 */
import { MAYBE, SURE, type AnswerIndex, type Passage } from './answer';
import type { Report, Reports } from './reports';

/** Below this share of known words the question is about something else. */
export const KNOWN = 0.6;
/** In a short question every word counts. In a long text some page always shares a few words. */
const SHORT = 60;

export interface Picked { how: 'page' | 'maybe' | 'none'; pages: Passage[]; reports: Report[] }

export function pick(question: string, index: AnswerIndex, reports: Reports): Picked {
  let pages = index.find(question, 4);
  const found = reports.find(question);
  // somebody reported the same, and a page of the guide is about that report
  const same = found[0] && pages.find((p) => p.doc.reports?.includes(found[0].number));
  if (same) pages = [same, ...pages.filter((p) => p !== same)];
  const sure = index.sure(question, pages);
  const how = !pages.length ? 'none'
    : same || sure >= SURE ? 'page'
      : index.knows(question) >= KNOWN && (question.length <= SHORT || sure >= MAYBE) ? 'maybe' : 'none';
  const shown = how === 'none' ? [] : pages.slice(0, 3);
  // a report that a shown page is about is on that page already
  return { how, pages: shown, reports: found.filter((r) => !shown.some((p) => p.doc.reports?.includes(r.number))) };
}
