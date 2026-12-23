import { readFileSync } from 'node:fs';
import { test as base, expect, type Page, type Locator } from '@playwright/test';

/* ------------------------------------------------------------------ errors
 * Every test fails on console errors, uncaught exceptions and failed requests. */
type Fixtures = { errors: string[]; askHint: boolean };

export const test = base.extend<Fixtures>({
  /** the note beside the round Ask button comes after a few seconds: only its own tests want it */
  askHint: [false, { option: true }],
  errors: [async ({ page, askHint }, use) => {
    if (!askHint) await page.addInitScript(() => localStorage.setItem('fg-ask-hint-v1', '["*"]'));
    const errors: string[] = [];
    // 'Failed to load resource' is reported with its URL by the response handler below
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push('console: ' + m.text().slice(0, 200)); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).slice(0, 160) + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).map((l) => l.trim().replace(/https?:\/\/[^/]+/, '').replace(/\?v=[a-z0-9]+/, '')).join(' < ')));
    page.on('requestfailed', (r) => {
      const url = r.url();
      if (/favicon|\/@vite\/|hot-update|__vite_ping/.test(url)) return;
      if (r.failure()?.errorText?.includes('ERR_ABORTED')) return; // navigation away
      errors.push('requestfailed: ' + url.replace(/^https?:\/\/[^/]+/, '') + ' ' + (r.failure()?.errorText || ''));
    });
    page.on('response', (r) => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(`http ${r.status()}: ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
    await use(errors);
    expect(errors, 'browser errors: ' + (errors[0] || '') + (errors.length > 1 ? ` (+${errors.length - 1} more)` : '')).toEqual([]);
  }, { auto: true }]
});
export { expect };

/* ---------------------------------------------------------------- regions
 * "Nothing else breaks": every page names its regions with data-region. We fingerprint
 * each region (visible text + element count + size) before and after an action and fail
 * if a region changed that the test did not expect to change. */
export type Fingerprints = Record<string, string>;

export async function fingerprints(page: Page): Promise<Fingerprints> {
  return page.evaluate(() => {
    const out: Record<string, string> = {};
    const hash = (s: string) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    document.querySelectorAll<HTMLElement>('[data-region]').forEach((el) => {
      if (el.querySelector('[data-region]')) return; // containers: their child regions are checked instead
      const r = el.getBoundingClientRect();
      const values = Array.from(el.querySelectorAll<HTMLInputElement>('input,select,textarea')).map((i) => (i.type === 'checkbox' || i.type === 'radio') ? String(i.checked) : i.value).join('|');
      out[el.dataset.region!] = hash(el.innerText + '#' + el.querySelectorAll('*').length + '#' + values + '#' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    return out;
  });
}

export async function settle(page: Page, ms = 250) {
  await page.waitForTimeout(ms);
}

/** Runs `action` and asserts that only regions in `allowed` changed. Returns the changed ones. */
export async function expectOnlyChanged(page: Page, allowed: string[], action: () => Promise<unknown>) {
  const before = await fingerprints(page);
  await action();
  await settle(page);
  const after = await fingerprints(page);
  const changed = Object.keys({ ...before, ...after }).filter((k) => before[k] !== after[k]);
  const unexpected = changed.filter((k) => !allowed.includes(k));
  expect(unexpected, `regions changed that should not have (changed: ${changed.join(', ') || 'none'})`).toEqual([]);
  return changed;
}

/* --------------------------------------------------------------- layout
 * Design invariants that hold on every page and every viewport. */
export async function layoutInvariants(page: Page) {
  // on a phone window.innerWidth grows with a page that is too wide, so the size comes from outside
  const issues = await page.evaluate((width) => {
    const out: string[] = [];
    const de = document.documentElement;
    if (de.scrollWidth > width + 1) {
      // name the element that sticks out: wider than the window while its parent is not
      const vw = width + 1;
      const name = (el: Element) => {
        const h = el as HTMLElement;
        const tid = h.closest('[data-testid]')?.getAttribute('data-testid');
        return `${el.tagName.toLowerCase()}${h.className && typeof h.className === 'string' ? '.' + h.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}${tid ? ` in [${tid}]` : ''}`;
      };
      const culprits = Array.from(document.body.querySelectorAll('*')).filter((el) => {
        const r = el.getBoundingClientRect();
        const pr = el.parentElement?.getBoundingClientRect();
        return r.right > vw && r.width > 0 && pr && pr.right <= vw;
      }).slice(0, 2).map(name);
      out.push(`horizontal overflow: page is ${de.scrollWidth}px wide in a ${width}px window (${culprits.join(', ') || 'unknown element'})`);
    }
    const regions = Array.from(document.querySelectorAll<HTMLElement>('[data-region]')).filter((el) => getComputedStyle(el).display !== 'none' && el.offsetParent !== null);
    const boxes = regions.map((el) => ({ name: el.dataset.region!, r: el.getBoundingClientRect() }));
    for (const b of boxes) if (b.r.width < 2 || b.r.height < 2) out.push(`region "${b.name}" is collapsed (${Math.round(b.r.width)}x${Math.round(b.r.height)})`);
    // side-by-side Studio regions must not overlap
    const side = boxes.filter((b) => ['palette', 'canvas', 'panel', 'preview'].includes(b.name));
    for (let i = 0; i < side.length; i++) for (let j = i + 1; j < side.length; j++) {
      const a = side[i].r, c = side[j].r;
      const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
      const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
      if (ox > 2 && oy > 2) out.push(`regions "${side[i].name}" and "${side[j].name}" overlap`);
    }
    // tables and code must not be cut off by a parent that hides overflow
    document.querySelectorAll<HTMLElement>('main table, main pre').forEach((t) => {
      if (!t.offsetParent) return;
      const tr = t.getBoundingClientRect();
      for (let p = t.parentElement; p && p !== document.body; p = p.parentElement) {
        const ox = getComputedStyle(p).overflowX;
        if (ox === 'hidden' || ox === 'clip') {
          if (tr.right > p.getBoundingClientRect().right + 2) out.push(`${t.tagName.toLowerCase()} is cut off on the right by .${(p.className || p.tagName).toString().split(' ')[0]}`);
          break;
        }
        if (ox === 'auto' || ox === 'scroll') break;
      }
    });
    // text must not be clipped by its own button (form-js's own palette buttons are 72px wide
    // with 78px of padding and text box, and nothing visible is cut)
    document.querySelectorAll<HTMLElement>('button:not(.fjs-palette-field), .btn').forEach((b) => {
      if (b.offsetParent && b.scrollWidth > b.clientWidth + 2 && getComputedStyle(b).overflow !== 'visible') out.push(`button text clipped: "${b.innerText.slice(0, 30)}"`);
    });
    return out;
  }, page.viewportSize()!.width);
  expect(issues, 'layout: ' + (issues[0] || '')).toEqual([]);
}

/* ----------------------------------------------------------- Studio state */
export async function studioReady(page: Page) {
  await expect(page.getByTestId('canvas').locator('.fjs-form-field').first()).toBeVisible();
  await expect(page.getByTestId('preview').locator('.fjs-form-field').first()).toBeVisible();
  await page.waitForFunction(() => !!(window as any).__fgLab?.editor);
}

export async function labSchema(page: Page): Promise<any> {
  return page.evaluate(() => (window as any).__fgLab.getSchema());
}

export async function dismissHint(page: Page) {
  const hint = page.getByTestId('hint-dismiss');
  if (await hint.isVisible().catch(() => false)) await hint.click();
}

export async function canvasField(page: Page, label: string): Promise<Locator> {
  return page.getByTestId('canvas').locator('.fjs-editor-form-field, .fjs-form-field').filter({ hasText: label }).last();
}

/* ------------------------------------------------------------ seeded rng */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* --------------------------------------------------------- lesson fixtures
 * Four fixture lessons (one per lab type) served in place of the docs index, so the lesson
 * page is tested on its own, whatever lessons are written. */
const lessonFixtures = JSON.parse(readFileSync(new URL('./fixtures/lessons.json', import.meta.url), 'utf8'));

export async function useLessonFixtures(page: Page) {
  await page.route('**/docs/index.json', (r) => r.fulfill({ json: { docs: lessonFixtures.entries } }));
  await page.route(/\/docs\/lesson\/9[0-5]-fixture-[a-z]+\.md$/, (r) => {
    const id = new URL(r.request().url()).pathname.replace(/^.*\/docs\//, '').replace(/\.md$/, '');
    return r.fulfill({ body: lessonFixtures.md[id], contentType: 'text/markdown' });
  });
}
