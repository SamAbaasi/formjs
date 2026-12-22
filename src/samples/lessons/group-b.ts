// Lesson samples of writing group b (Phase 6). Same shape as LESSON_SAMPLES in index.ts.
import type { Sample } from '../index';
// imports: lessons 31, 37
import variableHints from './37-variable-hints.form.json';
// imports: lessons 38–41
import evaluatorAnatomy from './38-evaluator-anatomy.form.json';
import nineEvaluators from './39-nine-evaluators.form.json';
import fieldLockLocks from './40-fieldlock-locks.form.json';
import requiredAtRuntime from './41-required-at-runtime.form.json';
// imports: lessons 42–44
import latestBinding42 from './42-latest-binding.form.json';
import persistentShowLatest43 from './43-persistent-show-latest.form.json';
import optionRules44 from './44-option-rules-priority-merge.form.json';
// imports: lessons 45–48
import crossFieldDateRule from './46-cross-field-date-rule.form.json';
import groupsAndLists from './47-groups-and-lists.form.json';

export const GROUP_SAMPLES: Sample[] = [
  // samples: lessons 31, 37
  { id: '37-variable-hints', title: 'Lesson 37 · Variable hints in fx fields', schema: variableHints },
  // samples: lessons 38–41
  { id: '38-evaluator-anatomy', title: 'Lesson 38 · Anatomy of an evaluator', schema: evaluatorAnatomy },
  { id: '39-nine-evaluators', title: 'Lesson 39 · One pattern, nine evaluators', schema: nineEvaluators },
  { id: '40-fieldlock-locks', title: 'Lesson 40 · FieldLock: form, static and rule locks', schema: fieldLockLocks },
  { id: '41-required-at-runtime', title: 'Lesson 41 · Required at runtime and validation', schema: requiredAtRuntime },
  // samples: lessons 42–44
  { id: '42-latest-binding', title: 'Lesson 42 · Latest Binding: values from history', schema: latestBinding42 },
  { id: '43-persistent-show-latest', title: 'Lesson 43 · Persistent and Show latest value', schema: persistentShowLatest43, data: { visit_type: 'onsite', site_notes: 'Use the side entrance. The badge desk opens at 8.' } },
  { id: '44-option-rules-priority-merge', title: 'Lesson 44 · Conditional options: priority vs merge', schema: optionRules44, data: { site_type: 'office', after_hours: false } },
  // samples: lessons 45–48
  { id: '46-cross-field-date-rule', title: 'Lesson 46 · A date rule that reads another field', schema: crossFieldDateRule, data: { priority: 'high', due_date: '2025-03-14' } },
  { id: '47-groups-and-lists', title: 'Lesson 47 · Groups, dynamic lists and scope', schema: groupsAndLists, data: { site_status: 'open', visits: [{ visit_kind: 'inspection' }, { visit_kind: 'inspection' }] } },
];
