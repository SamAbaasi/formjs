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

test('speaking: only with recognition on the device, asks before the download, fills in the text', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__speech = [];
    class Fake {
      static available = async (o: any) => { w.__speech.push(['available', o.processLocally]); return 'downloadable'; };
      static install = async (o: any) => { w.__speech.push(['install', o.processLocally]); return true; };
      processLocally = false; onresult: any; onend: any; onerror: any;
      start() { w.__speech.push(['start', this.processLocally]); setTimeout(() => { this.onresult({ results: [[{ transcript: 'hide the comment when status ' }], [{ transcript: 'is closed' }]] }); this.onend(); }, 50); }
      stop() { this.onend(); }
      abort() { /* nothing runs */ }
    }
    Object.defineProperty(Fake.prototype, 'processLocally', { value: false, writable: true });
    w.SpeechRecognition = Fake;
  });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await page.getByTestId('ask-mic').click();
  await expect(page.getByTestId('ask-mic-note')).toContainText('not sent anywhere');
  expect(await page.evaluate(() => (window as any).__speech.map((x: any) => x[0]))).not.toContain('install');
  await page.getByRole('button', { name: 'Download and speak' }).click();
  await expect(page.getByTestId('ask-input')).toHaveValue('hide the comment when status is closed');
  expect(await page.evaluate(() => (window as any).__speech.filter((x: any) => x[1] !== true))).toEqual([]);
});

test('no button to speak where the browser would send the sound away', async ({ page }) => {
  await page.addInitScript(() => { const w = window as any; w.SpeechRecognition = class { start() { throw new Error('must not start'); } }; w.webkitSpeechRecognition = w.SpeechRecognition; });
  await page.goto('/feel');
  await page.getByTestId('ask-float').click();
  await expect(page.getByTestId('ask-input')).toBeVisible();
  await expect(page.getByTestId('ask-mic')).toHaveCount(0);
});
