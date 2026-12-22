// Lesson samples of writing group e (Phase 6). Same shape as LESSON_SAMPLES in index.ts.
import type { Sample } from '../index';
import hostContext from './64-host-context.form.json';
import taskForm from './65-task-form.form.json';
import recordLookup from './69-record-lookup.form.json';

export const GROUP_SAMPLES: Sample[] = [
  { id: '64-host-context', title: 'Lesson 64 · Host context', schema: hostContext },
  {
    id: '65-task-form', title: 'Lesson 65 · A user task form', schema: taskForm,
    data: { visit_id: 'V-2041', site: 'North-03', estimated_cost: 1800, requested_by: 'team_b' }
  },
  { id: '69-record-lookup', title: 'Lesson 69 · Record lookup', schema: recordLookup }
];
