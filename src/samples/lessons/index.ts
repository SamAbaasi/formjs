// Small forms made for one lesson's lab. Synthetic, neutral names. Not listed in the Studio
// sample menu, but "Open in Studio" from a lesson can load them.
import type { Sample } from '../index';
import disabledVsReadOnly from './34-disabled-vs-read-only.form.json';
import hideNativeVsRule from './35-hide-native-vs-custom-rule.form.json';

export const LESSON_SAMPLES: Sample[] = [
  { id: '34-disabled-vs-read-only', title: 'Lesson 34 · Disabled vs read-only', schema: disabledVsReadOnly },
  { id: '35-hide-native-vs-custom-rule', title: 'Lesson 35 · Hide: native condition vs custom rule', schema: hideNativeVsRule }
];
