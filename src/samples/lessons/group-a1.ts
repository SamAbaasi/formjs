// Lesson samples of writing group a1 (Phase 6). Same shape as LESSON_SAMPLES in index.ts.
import type { Sample } from '../index';
import visitReport from './02-visit-report.form.json';
import roundTrip from './03-round-trip.form.json';
import startUpOrder from './05-start-up-order.form.json';
import twoDateFields from './14-two-date-fields.form.json';

export const GROUP_SAMPLES: Sample[] = [
  // lessons 2 and 6: the host passes data the form shows, a key that is not a field, and a disabled field
  { id: '02-visit-report', title: 'Lesson 2 · Embed a form: a site visit report', schema: visitReport, data: { site: 'North yard', team_ref: 'T-07', visit_id: 'V-1042' } },
  { id: '03-round-trip', title: 'Lesson 3 · What the editor writes: one schema, two viewers', schema: roundTrip },
  { id: '05-start-up-order', title: 'Lesson 5 · Start-up order: types registered before FieldLock', schema: startUpOrder },
  { id: '14-two-date-fields', title: 'Lesson 14 · Two date fields, hide and show', schema: twoDateFields }
];
