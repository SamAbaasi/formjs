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

type Said = [number, string][];
/**
 * Two recognizers on one microphone: `says` holds, by language, what each writes and when (ms). "|" parts sentences, "." ends one.
 * A list of such lists: what the first pair writes, then the next one. `voice`: from when to when (ms) the microphone hears a voice.
 */
const speaksBoth = (page: any, says: Record<string, Said | Said[]>, voice: [number, number][] = []) => page.addInitScript(([says, voice]: any) => {
  const w = window as any;
  if (!localStorage.getItem('fg-speech')) localStorage.setItem('fg-speech', JSON.stringify({ service: true }));
  w.__speech = [];
  const track = () => ({ stop() { w.__speech.push(['track off']); }, clone: track });
  Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getAudioTracks: () => [track()] }) } });
  if (voice.length) {
    w.MediaStream = class {};
    w.AudioContext = class { state = 'running'; from = Date.now(); createMediaStreamSource() { return { connect() {} }; } createAnalyser() { return { getFloatTimeDomainData: (a: Float32Array) => a.fill(voice.some(([x, y]: number[]) => Date.now() - this.from > x && Date.now() - this.from < y) ? .05 : .004) }; } async resume() {} async close() {} };
  }
  const used: Record<string, number> = {};
  class Fake {
    static available = async () => 'available';
    lang = ''; ended = false; onstart: any; onresult: any; onend: any; onerror: any; onspeechstart: any;
    end() { if (!this.ended) { this.ended = true; this.onend(); } }
    start(t: any) {
      setTimeout(() => this.onstart?.(), w.__slow || 5);
      const l = this.lang.slice(0, 2);
      (w.__ears ||= {})[l] = this;
      w.__speech.push(['start', this.lang, !!t]);
      const n = used[l] = (used[l] ?? -1) + 1;
      const list = says[l] || [];
      for (const [at, text] of Array.isArray(list[0]?.[0]) ? list[n] || [] : n ? [] : list) setTimeout(() => !this.ended && this.onresult({ resultIndex: 0, results: text.split('|').map((t: string, i: number, all: string[]) => Object.assign([{ transcript: t.replace('.', '') }], { isFinal: i < all.length - 1 || t.endsWith('.') })) }), at);
    }
    // the last words come after the end of the sound
    stop() { setTimeout(() => this.end(), w.__lag || (voice.length ? 900 : 10)); }
    abort() { this.ended = true; }
  }
  Object.defineProperty(Fake.prototype, 'processLocally', { value: false, writable: true });
  w.SpeechRecognition = Fake;
}, [says, voice]);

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
  await speaksBoth(page, { fa: [[[60, 'تلفن']], [[1500, 'خالی']]], en: [] });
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

test('speaking in "Add a rule": both buttons stay where they are, and nothing is offered while the microphone is on @mobile', async ({ page }) => {
  await speaksBoth(page, { en: [[300, 'hide'], [700, 'hide the hotel'], [1100, 'hide the hotel when the status is closed and the status is not new and the hotel is not empty']], fa: [] });
  await toRules(page);
  const mic = page.getByTestId('ask-mic');
  const send = page.getByTestId('form-read');
  const box = page.getByTestId('form-typed');
  // from the corner of the box, measured at once: the panel may still be sliding in
  const at = () => page.locator('.fr-say').evaluate((say) => { const [b, m, s] = [say, say.querySelector('[data-testid=ask-mic]')!, say.querySelector('[data-testid=form-read]')!].map((e) => e.getBoundingClientRect()); return [b.right - m.x, m.y - b.y, b.right - s.x, s.y - b.y].map(Math.round); });
  await expect(send, 'nothing to send yet').toBeDisabled();
  const before = await at();
  // the list is open, as after a click into the box
  await box.click();
  await expect(page.getByTestId('form-next')).toBeVisible();
  await mic.click();
  await expect(page.getByTestId('form-next'), 'the note of the microphone has the place').toHaveCount(0);
  // long enough for a second line
  await expect(box).toHaveValue(/is not empty$/);
  await expect(page.getByTestId('form-next')).toHaveCount(0);
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(send).toBeEnabled();
  expect(await at(), 'a click meant for the microphone does not send').toEqual(before);
  await mic.click();
  await expect(mic).toHaveAttribute('aria-pressed', 'false');
  expect(await at()).toEqual(before);
  // typing gets the list as before
  await expect(page.getByTestId('form-next')).toBeVisible();
  await box.fill('hide the ');
  await expect(page.getByTestId('form-next').getByRole('option')).toHaveText(['Hotel', 'Status']);
});

test('speaking: a pause ends a sentence, the next one may be in the other language, and none is lost', async ({ page }) => {
  // what Chrome wrote for a real voice (2026-12-23), a little faster: the Persian side goes on writing late, and rarely finishes a sentence
  await speaksBoth(page, {
    en: [[[300, 'hide the'], [700, 'hide the comment'], [1700, 'hide the comment when they startus is closed.']], [[200, 'required the'], [600, 'require the phone.']], [[300, 'vastavazi'], [600, 'vatibase yet passed to the.']], [[300, 'lock'], [600, 'lock the hotel']]],
    fa: [[[300, 'هاید'], [900, 'کامنت'], [2300, 'هاید د کامنت که']], [[900, 'ریکوایر']], [[900, 'وقتی وضعیت بسته است'], [1900, 'وقتی وضعیت بسته است تلفن را مخفی کن']], [[400, 'لاک']]]
  }, [[100, 700], [2000, 2700], [4000, 4700], [6000, 6700]]);
  await toRules(page);
  await page.getByTestId('ask-mic').click();
  const box = page.getByTestId('form-typed');
  await expect(box).toHaveValue('hide the comment when the status is closed');
  await expect(box).toHaveValue('hide the comment when the status is closed require the phone');
  await expect(box).toHaveValue('hide the comment when the status is closed require the phone وقتی وضعیت بسته است تلفن را مخفی کن');
  await expect(box).toHaveValue('hide the comment when the status is closed require the phone وقتی وضعیت بسته است تلفن را مخفی کن lock the hotel');
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic')).toHaveAttribute('aria-pressed', 'false');
  await expect(box).toHaveValue(/closed require .* lock the hotel$/);
});

test('speaking in two languages: what the reader changes by hand stays', async ({ page }) => {
  await speaksBoth(page, { en: [[[60, 'hide the comment'], [2500, 'hide the comment when']], [[1500, 'when the price is empty']]] });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment');
  await page.getByTestId('ask-input').fill('lock the price');
  await expect(page.getByTestId('ask-input')).toHaveValue('lock the price when the price is empty', { timeout: 6000 });
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('ask-input')).toHaveValue('lock the price when the price is empty');
});

test('speaking with a slow connection: words that come long after the pause, or after the button, are not lost', async ({ page }) => {
  // as with Chrome during a big download (2026-12-23)
  await page.addInitScript(() => { (window as any).__lag = 30_000; });
  await speaksBoth(page, { en: [[[300, 'hide'], [7500, 'hide the hotel.']], [[600, 'require'], [10_500, 'require the status.']]], fa: [] }, [[100, 700], [2000, 2700]]);
  await toRules(page);
  const mic = page.getByTestId('ask-mic');
  await mic.click();
  const box = page.getByTestId('form-typed');
  await expect(box).toHaveValue('hide the hotel require', { timeout: 12_000 });
  await mic.click();
  await expect(page.getByTestId('ask-mic-note')).toContainText('The last words are still being written');
  await expect(box).toHaveValue('hide the hotel require the status', { timeout: 8000 });
  // nobody has to wait for the rest
  await mic.click();
  await expect(mic).toHaveAttribute('aria-pressed', 'false', { timeout: 1000 });
  await expect(box).toHaveValue('hide the hotel require the status');
});

test('speaking: many words that arrive at once are not taken for a change by hand', async ({ page }) => {
  await speaksBoth(page, { en: [[300, 'hide'], [2500, 'hide the hotel when the status is new']], fa: [] });
  await toRules(page);
  // with a slow connection (2026-12-23) six results came between the moment a text is drawn and the moment the page looks at it
  await page.getByTestId('form-typed').evaluate((box) => {
    const says = (l: string, t: string) => (window as any).__ears[l].onresult({ resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: false })] });
    new MutationObserver((_, all) => { all.disconnect(); says('en', 'hide the hotel'); for (let i = 0; i < 5; i++) says('fa', 'هاید'); }).observe(box, { childList: true, characterData: true, subtree: true });
  });
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('form-typed')).toHaveValue('hide the hotel');
  await expect(page.getByTestId('form-typed')).toHaveValue('hide the hotel when the status is new');
  expect((await log(page)).filter((x: any) => x[0] === 'start'), 'no new pair of recognizers').toHaveLength(2);
});

test('speaking, a pause, a change by hand, speaking on: nothing comes twice', async ({ page }) => {
  await speaksBoth(page, { en: [[[300, 'hide the hotel'], [2600, 'hide the hotels.']], [[2500, 'when status is new']]], fa: [] }, [[100, 700], [4000, 4600]]);
  await toRules(page);
  await page.getByTestId('ask-mic').click();
  const box = page.getByTestId('form-typed');
  await expect(box).toHaveValue('hide the hotel');
  // the pause: two more recognizers have started
  await expect.poll(async () => (await log(page)).filter((x: any) => x[0] === 'start').length).toBe(4);
  await box.fill('lock the hotel');
  await expect(box).toHaveValue('lock the hotel when status is new', { timeout: 6000 });
  await page.waitForTimeout(1200);
  await expect(box).toHaveValue('lock the hotel when status is new');
});

test('no button to speak in a browser without speech recognition', async ({ page }) => {
  await page.addInitScript(() => { const w = window as any; delete w.SpeechRecognition; delete w.webkitSpeechRecognition; Object.defineProperty(w, 'webkitSpeechRecognition', { value: undefined }); Object.defineProperty(w, 'SpeechRecognition', { value: undefined }); });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await expect(page.getByTestId('ask-input')).toBeVisible();
  await expect(page.getByTestId('ask-mic')).toHaveCount(0);
});
