import { test, expect, expectOnlyChanged, layoutInvariants, studioReady, labSchema, dismissHint, canvasField } from './helpers';

// Scenario checks for the Studio, run on the official modules only (Standard) so they test
// the wiring. Form Logics behaviour has its own spec.
const STD = '/studio?sample=starter-service-request&mode=standard';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fg-hint-studio-v1', '1'));
});

test('loads the real editor, panel and preview', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await expect(page.getByTestId('palette').locator('.fjs-palette-field').first()).toBeVisible();
  await expect(page.getByTestId('panel').locator('.bio-properties-panel-header')).toBeVisible();
  await expect(page.getByTestId('preview')).toContainText('Resolution details');
  await expect(page.locator('.fjs-powered-by').first()).toBeAttached(); // bpmn.io watermark stays
  await layoutInvariants(page);
});

test('selecting a field fills the panel and the wire strip, nothing else', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  const field = await canvasField(page, 'Resolution details');
  await expectOnlyChanged(page, ['canvas', 'panel', 'wire'], () => field.click());
  await expect(page.getByTestId('panel').locator('.bio-properties-panel-header')).toContainText('Resolution details');
  await expect(page.getByTestId('wire-selected')).toHaveText('resolution');
});

test('a panel edit reaches the schema, the diff and the preview; undo reverts it', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await (await canvasField(page, 'Resolution details')).click();
  const panel = page.getByTestId('panel');
  await panel.locator('.bio-properties-panel-group-header', { hasText: 'Validation' }).click();
  const required = panel.locator('#bio-properties-panel-required');
  await expectOnlyChanged(page, ['canvas', 'panel', 'preview', 'drawer', 'wire', 'toolbar'], () => required.check({ force: true }));
  await expect.poll(async () => (await labSchema(page)).components.find((c: any) => c.key === 'resolution').validate?.required).toBe(true);
  await expect(page.getByTestId('tab-diff')).toContainText('(');
  await page.getByTestId('tab-diff').click();
  await expect(page.getByTestId('diff-view')).toContainText('"required": true');
  await expect(page.getByTestId('preview').locator('.fjs-form-field', { hasText: 'Resolution details' }).locator('.fjs-asterix')).toBeVisible();
  await page.getByTestId('undo').click();
  await expect.poll(async () => (await labSchema(page)).components.find((c: any) => c.key === 'resolution').validate?.required ?? false).toBe(false);
});

test('key edit renames the data key in the output', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await (await canvasField(page, 'Minutes spent')).click();
  const key = page.getByTestId('panel').locator('#bio-properties-panel-key');
  if (!(await key.isVisible())) await page.getByTestId('panel').locator('.bio-properties-panel-group-header', { hasText: 'General' }).click();
  await key.fill('minutes_total');
  await key.blur();
  await expect.poll(async () => (await labSchema(page)).components.some((c: any) => c.key === 'minutes_total')).toBe(true);
  await page.getByTestId('tab-output').click();
  // the preview re-imports the schema a moment after the edit; wait for the new key
  await expect(page.getByTestId('output-json')).toContainText('"minutes_total"');
  await page.getByTestId('preview').getByLabel('Minutes spent').fill('12');
  await expect(page.getByTestId('output-json')).toContainText('"minutes_total": 12');
});

test('drawer tabs only change the drawer', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  for (const id of ['diff', 'input', 'output', 'events', 'code', 'schema']) {
    await expectOnlyChanged(page, ['drawer'], () => page.getByTestId('tab-' + id).click());
    await expect(page.getByTestId('tab-' + id)).toHaveAttribute('aria-selected', 'true');
  }
  await expectOnlyChanged(page, ['drawer', 'canvas', 'panel', 'preview', 'palette'], () => page.getByTestId('drawer-toggle').click());
  await expect(page.getByTestId('drawer-panel')).toHaveCount(0);
});

test('input data reaches the preview; bad JSON shows an error and changes nothing else', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await page.getByTestId('tab-input').click();
  await page.getByTestId('input-json').fill('{ "resolution": "Rebooted the router" }');
  await page.getByTestId('apply-input').click();
  await expect(page.getByTestId('preview').getByLabel('Resolution details')).toHaveValue('Rebooted the router');
  await page.getByTestId('input-json').fill('{ broken');
  await expectOnlyChanged(page, ['drawer'], () => page.getByTestId('apply-input').click());
  await expect(page.getByTestId('input-error')).toBeVisible();
});

test('submit shows form.submit() in Output', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await page.getByTestId('submit').click();
  await expect(page.getByTestId('tab-output')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('output-json')).toContainText('// form.submit()');
  await expect(page.getByTestId('output-json')).toContainText('"errors"');
});

test('every sample opens in both modes without errors', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  const ids = await page.getByTestId('sample-select').locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
  expect(ids.length).toBeGreaterThanOrEqual(5);
  for (const mode of ['Standard', 'Extended']) {
    await page.getByRole('button', { name: mode, exact: true }).click();
    for (const id of ids) {
      await page.getByTestId('sample-select').selectOption(id);
      await studioReady(page);
      await expect(page.getByTestId('lab-error')).toHaveCount(0);
      const n = await page.getByTestId('preview').locator('.fjs-form-field').count();
      expect(n, `${id} (${mode}) preview fields`).toBeGreaterThan(1);
    }
  }
  await expect(page.getByTestId('wire-mode')).toContainText('Extended');
});

test('import: a non-schema file is refused, a schema replaces the form; export downloads JSON', async ({ page }) => {
  await page.goto(STD);
  await studioReady(page);
  await page.getByTestId('import-file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(page.getByTestId('lab-error')).toContainText('Import failed');
  const schema = { type: 'default', components: [{ type: 'textfield', key: 'imported_field', label: 'Imported field' }] };
  await page.getByTestId('import-file').setInputFiles({ name: 'ok.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(schema)) });
  await expect(page.getByTestId('preview')).toContainText('Imported field');
  await expect(page.getByTestId('lab-error')).toHaveCount(0);
  const download = page.waitForEvent('download');
  await page.getByTestId('export').click();
  expect((await download).suggestedFilename()).toMatch(/\.form\.json$/);
  await page.getByTestId('reset').click();
  await expect(page.getByTestId('preview')).toContainText('Resolution details');
});

test('first-run hint shows once and stays dismissed', async ({ page, context }) => {
  await context.clearCookies();
  await page.addInitScript(() => { if (!sessionStorage.getItem('fg-hint-seen-once')) { localStorage.removeItem('fg-hint-studio-v1'); sessionStorage.setItem('fg-hint-seen-once', '1'); } });
  await page.goto(STD);
  await expect(page.getByTestId('hint')).toBeVisible();
  await dismissHint(page);
  await page.reload();
  await studioReady(page);
  await expect(page.getByTestId('hint')).toHaveCount(0);
});

test('narrow window: Preview becomes a toggle @mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(STD);
  await studioReady(page).catch(() => {}); // preview is hidden until toggled
  await expect(page.getByTestId('preview-toggle')).toBeVisible();
  await page.getByTestId('preview-toggle').click();
  await expect(page.getByTestId('preview').locator('.fjs-form-field').first()).toBeVisible();
  await layoutInvariants(page);
});

test('Form.js elements pick up no site CSS by accident (class-name collisions)', async ({ page }) => {
  await page.goto('/studio?sample=starter-service-request&mode=extended');
  await studioReady(page);
  await (await canvasField(page, 'Resolution details')).click();
  const clashes = await page.evaluate(() => {
    // class names that the site stylesheet (app.css) defines
    const site = new Set<string>();
    for (const sheet of Array.from(document.styleSheets)) {
      const owner = sheet.ownerNode as HTMLElement | null;
      if (!(owner?.dataset?.viteDevId || sheet.href || '').includes('styles/app.css')) continue;
      for (const rule of Array.from(sheet.cssRules)) {
        const sel = (rule as CSSStyleRule).selectorText || '';
        for (const m of sel.matchAll(/\.([a-zA-Z][\w-]*)/g)) site.add(m[1]);
      }
    }
    // classes we style on purpose
    ['fjs-container', 'fjs-palette-container', 'fjs-properties-container', 'bio-properties-panel'].forEach((c) => site.delete(c));
    const found = new Set<string>();
    document.querySelectorAll('[data-region=palette] *, [data-region=canvas] *, [data-region=panel] *, [data-testid=preview] *').forEach((el) => {
      el.classList.forEach((c) => { if (site.has(c)) found.add(c); });
    });
    return [...found];
  });
  expect(clashes, 'site classes used inside Form.js: ' + clashes.join(', ')).toEqual([]);
});

test('a very long value never widens the page (any drawer tab)', async ({ page }) => {
  // Found by the monkey test (seed 7): a long value in Output made the page 3400px wide.
  await page.goto('/studio?sample=starter-service-request&mode=extended');
  await studioReady(page);
  await page.evaluate(() => (window as any).__fgLab.setData({ customer_ref: 'X'.repeat(4000) }));
  for (const tab of await page.getByRole('tab').all()) {
    await tab.click();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width, `after the ${await tab.textContent()} tab`).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  }
});

test('Reset in Standard mode says that a type is not supported, and does not break the page', async ({ page }) => {
  await page.goto('/components/attachment');
  await page.getByRole('button', { name: 'Open in Studio' }).or(page.getByRole('link', { name: 'Open in Studio' })).click();
  await page.getByRole('button', { name: 'Standard', exact: true }).click();
  await page.getByTestId('reset').click();
  await expect(page.getByText(/fileupload.*not supported/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Extended', exact: true }).click();
  await expect(page.getByText(/not supported/)).toHaveCount(0);
});
