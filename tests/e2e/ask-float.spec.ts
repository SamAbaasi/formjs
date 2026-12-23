import AxeBuilder from '@axe-core/playwright';
import { test, expect, layoutInvariants } from './helpers';
import { hintFor } from '../../src/assistant/hints';

// The round Ask button, its note per part of the site, the first questions, and speaking.
test.describe('the note', () => {
  test.use({ askHint: true });

  test('comes once per part of the site, takes no focus, and ends when Ask was used @mobile', async ({ page }) => {
    await page.clock.install();
    await page.goto('/feel');
    await expect(page.getByTestId('ask-float')).toBeVisible();
    await expect(page.getByTestId('ask-hint')).toHaveCount(0);
    await page.clock.runFor(6000);
    await expect(page.getByTestId('ask-hint')).toContainText('I write the FEEL');
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');
    await layoutInvariants(page);
    // the note fades in: its colours count when it is there
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
    const axe = await new AxeBuilder({ page }).include('.ask-float').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await page.getByTestId('ask-hint-close').click();
    await page.reload();
    await page.clock.runFor(8000);
    await expect(page.getByTestId('ask-hint')).toHaveCount(0);
    // another part has its own note
    await page.goto('/logic');
    await page.clock.runFor(6000);
    await expect(page.getByTestId('ask-hint')).toContainText('locked or hidden');
    await page.getByTestId('ask-hint-go').click();
    await expect(page.getByTestId('ask')).toContainText('I can see the form on this page');
    await expect(page.getByTestId('ask-float')).toHaveCount(0);
    await page.getByTestId('ask-close').click();
    await expect(page.getByTestId('ask-float')).toBeFocused();
    await page.goto('/');
    await page.clock.runFor(8000);
    await expect(page.getByTestId('ask-hint')).toHaveCount(0);
  });

  test('in the Studio it waits for the page\'s own note, then opens the form that is there', async ({ page }) => {
    await page.goto('/studio');
    await expect(page.getByTestId('hint')).toBeVisible();
    await page.waitForTimeout(5600);
    await expect(page.getByTestId('ask-hint')).toHaveCount(0);
    await page.getByTestId('hint').getByRole('button').first().click();
    await page.getByTestId('ask-hint-go').click({ timeout: 9000 });
    await page.getByTestId('form-here').click();
    await expect(page.getByTestId('form-examples')).toBeVisible();
  });
});

for (const path of ['/', '/feel', '/logic', '/studio', '/learn', '/issues', '/components', '/articles']) {
  test(`every first question on ${path} gets an answer`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
    expect(hintFor(path)).not.toBeNull();
    await page.goto(path);
    await page.getByTestId('ask-float').click();
    await expect(page.locator('.ask-chip')).toHaveCount(4);
    const questions = await page.locator('.ask-chip').allTextContents();
    for (const [i, q] of questions.entries()) {
      if (i === 0) await page.locator('.ask-chip', { hasText: q }).click();
      else { await page.getByTestId('ask-input').fill(q); await page.getByTestId('ask-send').click(); }
      const answer = page.locator('.ask-turn').nth(i);
      await expect(answer.locator('[data-testid=ask-rule],[data-testid=ask-check],[data-testid=ask-doc],[data-testid=ask-unknown]')).toBeVisible();
      await expect(answer.getByTestId('ask-unknown'), q).toHaveCount(0);
    }
  });
}

test('a first question is answered with the form it was written from, also when the form of the page arrives later', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
  await page.goto('/');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-tab-ask').click();
  const chip = page.locator('.ask-chip').first();
  await expect(chip).toHaveText('Show the comment only when priority is critical');
  // the form arrives and the reader clicks before the panel has seen it
  await page.evaluate(() => {
    (window as any).__fgLab = { getSchema: () => ({ type: 'default', components: [{ type: 'textfield', key: 'city', label: 'City' }] }) };
    (document.querySelector('.ask-chip') as HTMLElement).click();
  });
  const answer = page.locator('.ask-turn').first();
  await expect(answer.getByTestId('ask-rule')).toBeVisible();
  await expect(answer.getByTestId('ask-unknown')).toHaveCount(0);
});

/** A browser with speech recognition: `says` are the results of one session after the other. */
const speaks = (page: any, onDevice: Record<string, string>, says: string[][]) => page.addInitScript(([onDevice, says]: any) => {
  const w = window as any;
  w.__speech = [];
  // no microphone track: one language at a time, as in a browser that cannot listen in two
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => { throw new Error('no track'); } } });
  let n = 0;
  class Fake {
    static available = async (o: any) => (o.processLocally ? onDevice[o.langs[0].slice(0, 2)] || 'unavailable' : 'available');
    static install = async (o: any) => { w.__speech.push(['install', o.langs[0]]); return true; };
    processLocally = false; lang = ''; ended = false; onstart: any; onresult: any; onend: any; onerror: any; onspeechstart: any;
    end() { if (!this.ended) { this.ended = true; this.onend(); } }
    start() {
      setTimeout(() => this.onstart?.(), 5);
      w.__speech.push(['start', this.lang, this.processLocally]);
      const parts = says[n++];
      if (!parts) return; // goes on listening
      if (parts[0] === 'DEAF') { setTimeout(() => this.onspeechstart?.(), 20); return; } // hears speech, writes nothing
      parts.forEach((_: string, i: number) => setTimeout(() => !this.ended && this.onresult({ resultIndex: i, results: parts.slice(0, i + 1).map((t) => [{ transcript: t }]) }), 40 * (i + 1)));
      setTimeout(() => this.end(), 40 * parts.length + 40);
    }
    stop() { this.end(); }
    abort() { this.ended = true; }
  }
  Object.defineProperty(Fake.prototype, 'processLocally', { value: false, writable: true });
  w.SpeechRecognition = Fake;
}, [onDevice, says]);
const log = (page: any) => page.evaluate(() => (window as any).__speech);

test('speaking: never asks the browser for a speech pack, adds to the text, goes on after a pause', async ({ page }) => {
  await speaks(page, { en: 'downloadable' }, [['the comment when', 'status'], ['is closed']]);
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-input').fill('hide');
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic-note')).toContainText('your voice is sent there');
  expect(await log(page)).toEqual([]);
  await page.getByRole('button', { name: 'Turn on voice' }).click();
  // what was typed stays, and a pause does not end it
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment when status is closed');
  await expect(page.getByTestId('ask-mic')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment when status is closed');
  // what was said can be changed at once, and sent
  await expect(page.getByTestId('ask-input')).toBeFocused();
  await page.keyboard.type(' or status is new');
  await page.keyboard.press('Enter');
  await expect(page.locator('.ask-q')).toHaveText('hide the comment when status is closed or status is new');
  await expect(page.getByTestId('ask-input')).toHaveValue('');
  expect((await log(page)).filter((x: any) => x[0] === 'start').every((x: any) => x[2] === false)).toBe(true);
  expect((await log(page)).some((x: any) => x[0] === 'install')).toBe(false);
});

test('speaking a language that is not on the device: says where the voice goes, and starts only after a yes', async ({ page }) => {
  await speaks(page, { en: 'available' }, [['وقتی وضعیت بسته است'], []]);
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-input').fill('نظر را مخفی کن');
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic-note')).toContainText('your voice is sent there');
  expect(await log(page)).toEqual([]);
  await page.getByRole('button', { name: 'Turn on voice' }).click();
  await expect(page.getByTestId('ask-input')).toHaveValue('نظر را مخفی کن وقتی وضعیت بسته است');
  expect((await log(page))[0]).toEqual(['start', 'fa-IR', false]);
  // there is no language to choose
  await expect(page.getByTestId('ask-mic-note').getByRole('button')).toHaveText(['Do not use it any more']);
});

test('the speech pack writes nothing: the reader is told, and the service starts only after a yes', async ({ page }) => {
  await speaks(page, { en: 'available' }, [['DEAF'], ['hide the comment']]);
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic-note')).toContainText('your voice is sent there');
  await page.getByRole('button', { name: 'only English, on this device' }).click();
  await expect(page.getByTestId('ask-mic-note')).toContainText('wrote nothing', { timeout: 9000 });
  await expect(page.getByTestId('ask-mic-note')).toContainText('your voice is sent there');
  expect((await log(page)).map((x: any) => x[2])).toEqual([true]);
  await page.getByRole('button', { name: 'Turn on voice' }).click();
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment');
  expect((await log(page))[1]).toEqual(['start', 'en-US', false]);
});

/** Two recognizers on one microphone: `says` holds, by language, what each writes and when (ms). "|" parts sentences, "." ends one. */
const speaksBoth = (page: any, says: Record<string, [number, string][]>, before = {}) => page.addInitScript(([says, before]: any) => {
  const w = window as any;
  if (!localStorage.getItem('fg-speech')) localStorage.setItem('fg-speech', JSON.stringify({ service: true, ...before }));
  w.__speech = [];
  const track = () => ({ stop() { w.__speech.push(['track off']); }, clone: track });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getAudioTracks: () => [track()] }) } });
  const used: Record<string, boolean> = {};
  class Fake {
    static available = async () => 'available';
    lang = ''; ended = false; onstart: any; onresult: any; onend: any; onerror: any; onspeechstart: any;
    end() { if (!this.ended) { this.ended = true; this.onend(); } }
    start(t: any) {
      setTimeout(() => this.onstart?.(), w.__slow || 5);
      const l = this.lang.slice(0, 2);
      w.__speech.push(['start', this.lang, !!t]);
      if (used[l]) return;
      used[l] = true;
      for (const [at, text] of says[l] || []) setTimeout(() => !this.ended && this.onresult({ resultIndex: 0, results: text.split('|').map((t: string, i: number, all: string[]) => Object.assign([{ transcript: t.replace('.', '') }], { isFinal: i < all.length - 1 || t.endsWith('.') })) }), at);
    }
    stop() { setTimeout(() => this.end(), 10); }
    abort() { this.ended = true; }
  }
  Object.defineProperty(Fake.prototype, 'processLocally', { value: false, writable: true });
  w.SpeechRecognition = Fake;
}, [says, before]);

test('the microphone says whether it is on: opening, on, off, and the button never looks the same @mobile', async ({ page }) => {
  await speaksBoth(page, {});
  await page.addInitScript(() => { (window as any).__slow = 700; });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-tab-form').click();
  await page.locator('input[type=file]').first().setInputFiles({ name: 'a.form', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ type: 'default', components: [{ type: 'textfield', key: 'a', label: 'A' }, { type: 'textfield', key: 'b', label: 'B' }] })) });
  const mic = page.locator('.fr-say').getByTestId('ask-mic');
  const note = page.getByTestId('ask-mic-note');
  const look = () => mic.evaluate((b) => getComputedStyle(b).backgroundColor + b.querySelector('svg')!.innerHTML);
  const off = await look();
  await expect(mic).toHaveAccessibleName('Speak: turn the microphone on');
  await mic.click();
  await expect(note).toContainText('Opening the microphone');
  await expect(note).toContainText('Microphone on');
  await expect(mic).toHaveAccessibleName('Turn the microphone off');
  expect(await look(), 'on does not look like off').not.toBe(off);
  await mic.click();
  await expect(note).toHaveText('Microphone off.');
  await expect.poll(look).toBe(off);
  await expect(note, 'it goes away by itself').toHaveCount(0, { timeout: 9000 });
  // pressed again before it was open: nothing stays on
  await mic.click();
  await expect(note).toContainText('Opening the microphone');
  await mic.click();
  await expect(note).toHaveText('Microphone off.');
  await page.waitForTimeout(900);
  await expect(mic).toHaveAttribute('aria-pressed', 'false');
});

test('speaking Persian or English: the language is found without a click', async ({ page }) => {
  await speaksBoth(page, { en: [[60, 'told'], [120, 'told behind the alarm']], fa: [[200, 'توضیحات'], [260, 'توضیحات را مخفی کن']] });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-input')).toHaveValue('توضیحات را مخفی کن');
  expect(await log(page)).toEqual([['start', 'en-US', true], ['start', 'fa-IR', true]]);
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic')).toHaveAttribute('aria-pressed', 'false');
  // the microphone is let go, and the text can be changed at once
  expect((await log(page)).filter((x: any) => x[0] === 'track off')).toHaveLength(2);
  await expect(page.getByTestId('ask-input')).toBeFocused();
  await expect(page.getByTestId('ask-input')).toHaveValue('توضیحات را مخفی کن');
});

test('speaking English: Persian letters for English words change nothing, and there is no language to choose', async ({ page }) => {
  await speaksBoth(page, { en: [[60, 'hide'], [900, 'hide the comment']], fa: [[90, 'هاید'], [1000, 'هاید د کامنت که']] });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-input').fill('please');
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-input')).toHaveValue('please hide the comment');
  await page.waitForTimeout(400);
  await expect(page.getByTestId('ask-input')).toHaveValue('please hide the comment');
  await expect(page.getByTestId('ask-mic-note').getByRole('button')).toHaveText(['Do not use it any more']);
});

const TWO = JSON.stringify({ type: 'default', components: [{ type: 'textfield', key: 'hotel', label: 'Hotel' }, { type: 'textfield', key: 'status', label: 'Status' }] });
const toRules = async (page: any) => {
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-tab-form').click();
  await page.getByTestId('form-file').setInputFiles({ name: 'a.form', mimeType: 'application/json', buffer: Buffer.from(TWO) });
};

test('speaking English in "Add a rule": Persian letters that come first do not turn it to Persian', async ({ page }) => {
  // the Persian recognizer is faster, once inside the time to wait and once after it
  for (const late of [400, 1500]) {
    const p = await page.context().newPage();
    await speaksBoth(p, { fa: [[60, 'هاید'], [200, 'هاید د هتل']], en: [[late, 'hide'], [late + 200, 'hide the hotel when'], [late + 700, 'hide the hotel when status is new'], [late + 1200, 'hide the hotel when status is new.'], [late + 1700, 'hide the hotel when status is new|or status is closed']] });
    await toRules(p);
    await p.getByTestId('ask-mic').click();
    await expect(p.getByTestId('form-typed')).toHaveValue('hide the hotel when status is new');
    await expect(p.getByTestId('ask-mic')).toHaveAttribute('aria-pressed', 'true');
    await expect(p.getByTestId('form-typed')).toHaveValue('hide the hotel when status is new or status is closed');
    await p.close();
  }
});

test('speaking: what the reader types before the language is sure stays', async ({ page }) => {
  await speaksBoth(page, { fa: [[60, 'تلفن.'], [2600, 'تلفن.|خالی']], en: [] });
  await toRules(page);
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('form-typed')).toHaveValue('تلفن');
  await page.getByTestId('form-typed').fill('شماره');
  await expect(page.getByTestId('form-typed')).toHaveValue('شماره خالی', { timeout: 6000 });
});

test('speaking one word and stopping at once: the word is there', async ({ page }) => {
  await speaksBoth(page, { en: [[300, 'hide']], fa: [] });
  await toRules(page);
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic')).toHaveAccessibleName('Turn the microphone off');
  await page.waitForTimeout(450);
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('form-typed')).toHaveValue('hide');
});

test('speaking English: the same words in Persian letters, after the sentence was finished, are not added', async ({ page }) => {
  // the times are those of Chrome for "hide comment" (2026-12-23)
  await speaksBoth(page, { en: [[60, 'hide comment'], [860, 'hide comment.'], [4300, 'hide comment|hide the hotel'], [4600, 'hide comment|hide the hotel.']], fa: [[1220, 'کامنت'], [1840, 'کامنت'], [2900, 'کامنت.'], [5000, 'کامنت.|هاید'], [7000, 'کامنت.|هاید.']] });
  await toRules(page);
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('form-typed')).toHaveValue('hide comment');
  await page.waitForTimeout(3300);
  await expect(page.getByTestId('form-typed')).toHaveValue('hide comment');
  await expect(page.getByTestId('form-typed')).toHaveValue('hide comment hide the hotel');
  await page.waitForTimeout(3000);
  await expect(page.getByTestId('form-typed')).toHaveValue('hide comment hide the hotel');
});

test('speaking an English sentence and then a Persian one: both stay', async ({ page }) => {
  await speaksBoth(page, { en: [[60, 'hide the comment'], [900, 'hide the comment.'], [1300, 'hide the comment|told'], [1500, 'hide the comment|told behind']], fa: [[950, ''], [1400, '|توضیحات را'], [1600, '|توضیحات را مخفی کن']] });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment');
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment توضیحات را مخفی کن');
});

test('speaking in two languages: what the reader changes by hand stays', async ({ page }) => {
  await speaksBoth(page, { en: [[60, 'hide the comment'], [2500, 'hide the comment when']] });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment');
  await page.getByTestId('ask-input').fill('lock the price');
  await expect(page.getByTestId('ask-input')).toHaveValue('lock the price hide the comment when', { timeout: 6000 });
});

test('no button to speak in a browser without speech recognition', async ({ page }) => {
  await page.addInitScript(() => { const w = window as any; delete w.SpeechRecognition; delete w.webkitSpeechRecognition; Object.defineProperty(w, 'webkitSpeechRecognition', { value: undefined }); Object.defineProperty(w, 'SpeechRecognition', { value: undefined }); });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await expect(page.getByTestId('ask-input')).toBeVisible();
  await expect(page.getByTestId('ask-mic')).toHaveCount(0);
});
