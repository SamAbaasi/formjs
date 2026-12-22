// Lesson samples of writing group c (Phase 6). Same shape as LESSON_SAMPLES in index.ts.
import type { Sample } from '../index';
import howFormjsValidates from './49-how-formjs-validates.form.json';
import mergeErrors from './50-merge-errors.form.json';
import datetimeRules from './51-datetime-rules.form.json';
import gridCells from './52-grid-cells.form.json';
import mockApi from './53-mock-api.form.json';
import whatGetsSubmitted from './54-what-gets-submitted.form.json';
import recordAutofill from './55-record-autofill.form.json';
import cacheCancelStale from './56-cache-cancel-stale.form.json';
import files from './57-files.form.json';

export const GROUP_SAMPLES: Sample[] = [
  { id: '49-how-formjs-validates', title: 'Lesson 49 · How Form.js validates', schema: howFormjsValidates, data: { visitors: 4 } },
  { id: '50-merge-errors', title: 'Lesson 50 · The merge-errors pattern', schema: mergeErrors, data: { visit_start: '2026-03-14 09:00:00', visit_end: '2026-03-14 11:00:00' } },
  { id: '51-datetime-rules', title: 'Lesson 51 · Date & time rules in FEEL', schema: datetimeRules, data: { planned_day: '2026-03-14', start_time: '08:00:00', end_time: '10:00:00' } },
  {
    id: '52-grid-cells', title: 'Lesson 52 · Grid cell validation', schema: gridCells,
    data: { readings: [{ asset: 'AS-0001', planned: 5, done: 3 }, { asset: 'AS-0002', planned: 2, done: 2 }] }
  },
  { id: '53-mock-api', title: 'Lesson 53 · Data adapters and a mock API', schema: mockApi },
  {
    id: '54-what-gets-submitted', title: 'Lesson 54 · What actually gets submitted', schema: whatGetsSubmitted,
    data: { visit_type: 'on_site', site_address: 'Main street 1', cost_center: 'CC-10', internal_ref: 'INT-7', courier_note: 'Leave it at the front desk.', legacy_flag: true }
  },
  { id: '55-record-autofill', title: 'Lesson 55 · Record AutoFill: watch, map, fill', schema: recordAutofill },
  { id: '56-cache-cancel-stale', title: 'Lesson 56 · Cache, cancel and stale responses', schema: cacheCancelStale },
  { id: '57-files', title: 'Lesson 57 · Files: from selection to upload', schema: files }
];
