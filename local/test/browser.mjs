// The chat in a real browser, with the made-up OpenAI. node local/test/browser.mjs [folder for pictures]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { madeUpOpenAI } from './openai.mjs';

const pics = process.argv[2];
const FORM = JSON.stringify({ type: 'default', components: [
  { type: 'select', id: 'F1', key: 'room', label: 'Room', values: [{ label: 'Small', value: 'small' }, { label: 'Hall', value: 'hall' }] },
  { type: 'textfield', id: 'F3', key: 'catering_note', label: 'Catering note' }] });
const ai = await madeUpOpenAI();
const folder = mkdtempSync(join(tmpdir(), 'fg-local-'));
const p = spawn(process.execPath, [fileURLToPath(new URL('../dist/start.mjs', import.meta.url)), '--no-open'], { env: { ...process.env, FIELD_GUIDE_CONFIG: folder, FIELD_GUIDE_PORT: '4950', FIELD_GUIDE_TEST_AUTH: ai.address, FIELD_GUIDE_TEST_API: `${ai.address}/v1` } });
let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
for (let i = 0; i < 100 && !/127\.0\.0\.1:\d+/.test(out); i++) await new Promise((ok) => setTimeout(ok, 50));
const home = /http:\/\/127\.0\.0\.1:\d+/.exec(out)[0];
const browser = await chromium.launch({ channel: 'chrome' });
let bad = 0;
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [], outside = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  context.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.origin !== home && u.origin !== ai.address) outside.push(r.url()); });
  const id = (t) => page.getByTestId(t);
  const picture = async (name) => { if (pics) await page.screenshot({ path: join(pics, `${name}.png`) }); };
  const step = async (name, run) => { try { await run(); console.log(`ok   ${name}`); } catch (e) { bad++; console.log(`FAIL ${name}\n${String(e.stack).split('\n').slice(0, 9).join('\n')}`); await picture(`fail-${bad}`); } };
  const ask = async (q) => { await id('ask-input').fill(q); await id('ask-send').click(); return page.locator('.ask-turn').last().getByTestId('gpt-answer'); };
  const see = (l, o) => l.waitFor({ state: 'visible', ...o });
  const axe = async () => { const r = await new AxeBuilder({ page }).include('[data-testid=ask]').withTags(['wcag2a', 'wcag2aa']).analyze(); assert.deepEqual(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`), []); };

  await step('the offer, and the guide by itself without it', async () => {
    await page.goto(`${home}/feel`);
    await id('ask-open').first().click();
    await see(id('gpt-offer')); await axe(); await picture('1-offer');
    await id('ask-input').fill('What does not in do?'); await id('ask-send').click();
    await see(page.locator('.ask-turn .ask-a'));
    assert.equal(await id('gpt-answer').count(), 0); assert.equal(ai.seen.responses.length, 0);
  });
  await step('No, then Continue with ChatGPT', async () => {
    let [tab] = await Promise.all([context.waitForEvent('page'), id('gpt-connect').click()]);
    await tab.getByText('No', { exact: true }).click(); await see(tab.getByText('Not connected')); await tab.close();
    [tab] = await Promise.all([context.waitForEvent('page'), id('gpt-connect').click()]);
    await tab.getByText('Allow').click(); await see(tab.getByText('Connected', { exact: true })); await tab.close();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await see(id('gpt-welcome')); await see(id('gpt-use')); await axe(); await picture('2-connected');
    await page.getByRole('button', { name: 'Got it' }).click();
    await see(id('gpt-welcome'), { state: 'detached' });
  });
  await step('the guide answers first; ChatGPT only what it cannot', async () => {
    await id('ask-input').fill('How do I write a custom component?'); await id('ask-send').click();
    await see(id('gpt-instead'));
    assert.equal(ai.seen.responses.length, 0); await picture('3-own-answer');
    const a = await ask('[docs] zzyzx quux');
    await see(a.getByText('From the guide')); await see(a.locator('.gpt-by'));
    assert.ok(ai.seen.responses.length > 0);
    await a.getByRole('link').click();
    assert.ok(page.url().startsWith(home) && !page.url().endsWith('/feel'), page.url());
    await see(id('gpt-answer').last());
  });
  await step('nothing in an answer runs or loads, and a link shows where it goes', async () => {
    const a = await ask('[evil] zzyzx quux');
    await see(a.locator('.gpt-by'));
    assert.equal(await page.evaluate(() => window.bad), undefined);
    assert.equal(await a.locator('img, script, [style], [onerror]').count(), 0);
    assert.equal(await a.locator('a[href^="javascript"]').count(), 0);
    const out = a.getByRole('link', { name: 'more' });
    assert.match(await out.innerText(), /example\.com/); assert.equal(await out.getAttribute('target'), '_blank');
  });
  await step('a sentence the guide cannot read: ChatGPT writes the rule for the same form', async () => {
    await id('ask-tab-form').click();
    await page.locator('input[type=file]').first().setInputFiles({ name: 'rooms.form', mimeType: 'application/json', buffer: Buffer.from(FORM) });
    await see(page.getByText('rooms.form').first());
    const before = ai.seen.responses.length;
    await id('form-typed').fill('[rule] whoever eats in the big one tells us'); await page.keyboard.press('Enter');
    await see(id('form-not-read')); await see(id('gpt-rule')); await picture('4-not-read'); await axe();
    assert.equal(ai.seen.responses.length, before, 'nothing is sent before the click');
    await id('gpt-rule').click();
    const card = id('gpt-for-rule').getByTestId('own-rule');
    await see(card); await picture('5-rule'); await axe();
    await card.getByTestId('own-try').click(); await see(card.locator('.fjs-container').first());
    await card.getByTestId('own-add').click();
    await see(id('gpt-for-rule').getByText('In your form')); await see(id('form-done')); await see(id('form-download')); await picture('6-added');
  });
  await step('a sentence the guide did read has a way to ChatGPT too', async () => {
    await id('form-typed').fill('Hide catering note when room is small'); await page.keyboard.press('Enter');
    await see(id('form-sentence')); await see(page.getByText('Not what you meant?')); await see(id('gpt-rule')); await picture('7-read');
    await id('form-again').click(); assert.equal(await id('gpt-for-rule').count(), 0);
  });
  await step('a rule that ChatGPT only tried is there to add; an answer without a rule says so', async () => {
    const say = async (q) => { await id('form-typed').fill(q); await page.keyboard.press('Enter'); await see(id('gpt-rule')); await id('gpt-rule').click(); };
    await say('[add] zzyzx the small one'); await see(id('gpt-for-rule').getByTestId('own-tried')); assert.equal(await id('gpt-no-rule').count(), 0); await picture('8-tried');
    await say('[claim] zzyzx the small one'); await see(id('gpt-no-rule')); await see(id('gpt-rule')); assert.equal(await id('gpt-for-rule').getByTestId('own-rule').count(), 0); await picture('9-no-rule'); await axe();
    await id('form-typed').fill('');
  });
  await step('a rule in the chat, with a button', async () => {
    await id('ask-tab-ask').click();
    await see(id('gpt-reads'));
    const a = await ask('[rule] zzyzx quux');
    await see(a.getByTestId('own-rule'));
    assert.ok(!(await a.innerText()).includes('"rules"'));
  });
  await step('the limit: said openly, and the answer of the guide stays', async () => {
    await id('ask-input').fill('[limit] How do I write a custom component?'); await id('ask-send').click();
    await id('gpt-instead').click();
    const turn = page.locator('.ask-turn').last();
    await see(turn.getByText('Usage limit reached')); await see(turn.getByRole('link', { name: 'Manage usage' }));
    await see(turn.locator('.ask-a:not(.gpt-a)')); await picture('10-limit'); await axe();
  });
  await step('on a phone', async () => {
    await page.setViewportSize({ width: 390, height: 780 });
    await see(id('gpt-use')); await picture('11-phone');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.setViewportSize({ width: 1280, height: 860 });
  });
  await step('sign out', async () => {
    await id('gpt-out').click(); await id('ask-clear').click(); await see(id('gpt-offer')); await see(id('gpt-other'));
    assert.equal(ai.seen.revoked.length, 1);
    const kept = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    assert.ok(!/at-|rt-|reader@/.test(kept), kept);
  });
  await step('other pages work, and nothing was loaded from outside', async () => {
    for (const [p, l] of [['/', 'h1'], ['/studio', '.fjs-palette'], ['/check', '[data-testid=check-page]'], ['/learn', 'h1'], ['/logic', 'main']]) { await page.goto(home + p); await see(page.locator(l).first()); }
    assert.deepEqual(outside, []); assert.deepEqual(ai.seen.wrong, []); assert.deepEqual(errors, []);
  });
} finally { await browser.close(); p.kill(); ai.close(); rmSync(folder, { recursive: true, force: true }); }
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
