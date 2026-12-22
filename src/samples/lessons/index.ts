// Small forms made for one lesson's lab. Synthetic, neutral names. Not listed in the Studio
// sample menu, but "Open in Studio" from a lesson can load them.
import type { Sample } from '../index';
import { GROUP_SAMPLES as groupA1 } from './group-a1';
import { GROUP_SAMPLES as groupA2 } from './group-a2';
import { GROUP_SAMPLES as groupB } from './group-b';
import { GROUP_SAMPLES as groupC } from './group-c';
import { GROUP_SAMPLES as groupD } from './group-d';
import { GROUP_SAMPLES as groupE } from './group-e';
import fieldConfig from './07-field-config.form.json';
import valuesShape from './10-values-and-shape.form.json';
import wrapRadio from './12-wrap-radio-rules.form.json';
import replaceDatetime from './13-replace-datetime.form.json';
import disabledVsReadOnly from './34-disabled-vs-read-only.form.json';
import hideNativeVsRule from './35-hide-native-vs-custom-rule.form.json';

export const LESSON_SAMPLES: Sample[] = [
  { id: '07-field-config', title: 'Lesson 7 · Anatomy of a field config', schema: fieldConfig },
  { id: '10-values-and-shape', title: 'Lesson 10 · Values and their shape', schema: valuesShape },
  { id: '12-wrap-radio-rules', title: 'Lesson 12 · Wrap a built-in: radio with rules', schema: wrapRadio, data: { category: 'hardware' } },
  { id: '13-replace-datetime', title: 'Lesson 13 · Replace a built-in: date & time', schema: replaceDatetime, data: { visit_day: '2026-03-14', shift: '07:45' } },
  { id: '34-disabled-vs-read-only', title: 'Lesson 34 · Disabled vs read-only', schema: disabledVsReadOnly },
  { id: '35-hide-native-vs-custom-rule', title: 'Lesson 35 · Hide: native condition vs custom rule', schema: hideNativeVsRule },
  ...groupA1, ...groupA2, ...groupB, ...groupC, ...groupD, ...groupE
];
