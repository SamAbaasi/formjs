import { expect, test } from 'vitest';
import { mend } from '../../src/assistant/Mic';

test('"hide" is put right where the browser heard something else, and only there', () => {
  expect(mend('hi the comment when status is closed')).toBe('hide the comment when status is closed');
  expect(mend('show the phone and high the reason')).toBe('show the phone and hide the reason');
  for (const fine of ['hide the reason when priority is high', 'hi there', 'lock the price when the risk is high the first time']) expect(mend(fine)).toBe(fine);
});
