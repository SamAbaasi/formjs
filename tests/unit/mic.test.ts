import { expect, test } from 'vitest';
import { mend, spokenLang } from '../../src/assistant/Mic';

test('"hide" is put right where the browser heard something else, and only there', () => {
  expect(mend('hi the comment when status is closed')).toBe('hide the comment when status is closed');
  expect(mend('show the phone and high the reason')).toBe('show the phone and hide the reason');
  expect(mend('hide the phone when they startus is closed')).toBe('hide the phone when the status is closed');
  for (const fine of ['hide the reason when priority is high', 'hi there', 'lock the price when the risk is high the first time']) expect(mend(fine)).toBe(fine);
});

test('the language is taken from what the two recognizers wrote', () => {
  // as Chrome wrote them down (2026-12): English speech gives nothing in Persian, Persian speech gives nonsense in English
  expect(spokenLang('hide the comment only when the status is', '')).toBe('en');
  expect(spokenLang('what do you want not Misty is not very much', 'وقتی')).toBe('fa');
  expect(spokenLang('told behind the alarm for', 'توضیحات را مخفی کن')).toBe('fa');
  expect(spokenLang('', 'توضیحات')).toBe('fa');
  // English words in Persian letters are still English
  expect(spokenLang('hide the comment', 'هاید د کامنت')).toBe('en');
  expect(spokenLang('hide the comment', 'هاید که', true)).toBe('en');
  expect(spokenLang('told behind the alarm', 'توضیحات را مخفی کن', true)).toBe('fa');
  expect(spokenLang('', '')).toBe(null);
  // as Chrome wrote them down (2026-12-23): short English rules, also with words that Persian took over
  expect(spokenLang('hide comment', 'کامنت')).toBe('en');
  expect(spokenLang('hide the form', 'هاید د فرم')).toBe('en');
  // English that sounds like small Persian words
  expect(spokenLang('can you hide the form as soon as', 'کن یو هاید د فرم از سون از')).toBe('en');
  expect(spokenLang('told behind the alarm', 'کامنت رو قفل کن', true)).toBe('fa');
  // the sentence before decides only where neither says anything of its own
  expect(spokenLang('telephone', 'تلفن')).toBe('en');
  expect(spokenLang('telephone', 'تلفن', false, 'fa')).toBe('fa');
  expect(spokenLang('lock the status when the phone is not empty', 'لاک تست', false, 'fa')).toBe('en');
});
