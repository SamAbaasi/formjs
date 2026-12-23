// @vitest-environment jsdom
/** Numbers with a check digit, tried on known examples; and the whole forms, as they are given away. */
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { describe, expect, it } from 'vitest';
import { READY, readyComponent } from '../../src/own/ready';
import { WHOLE, schemaOf, typesOf, wholeItem } from '../../src/own/forms';

/** types into the first box and gives what the component reports */
async function typed(name: string, text: string, more: object = {}) {
  const Component = await readyComponent(name), box = document.createElement('div'), root = createRoot(box);
  let now: unknown = '';
  flushSync(() => root.render(createElement(Component, { value: '', onChange: (v: unknown) => { now = v; }, ...more })));
  const input = box.querySelector('input')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
  document.body.append(box);
  flushSync(() => input.dispatchEvent(new Event('input', { bubbles: true })));
  root.unmount(); box.remove();
  return now;
}
// public examples, or made up and worked out with the public rule
const NUMBERS: Record<string, { right: string[]; wrong: string[] }> = {
  'iban-input': { right: ['DE89370400440532013000', 'FR1420041010050500013M02606', 'GB82WEST12345698765432'], wrong: ['DE89370400440532013001', 'DE8937040044053201300', 'XX89370400440532013000'] },
  'bic-input': { right: ['ABCDDEFF', 'ABCDGB2L', 'ABCDFRPPXXX'], wrong: ['ABCDDEF', 'AB1DDEFF', 'ABCDDEFFXX'] },
  'vat-number': { right: ['DE123456789', 'NL123456789B01', 'FR12345678901'], wrong: ['DE12345678', 'NL123456789A01', 'XX123456789'] },
  'imei-input': { right: ['490154203237518', '356938035643809', '860123456789014'], wrong: ['490154203237517', '49015420323751'] },
  'iccid-input': { right: ['8999000000000000013', '8999001234567890123', '89990012345678901233'], wrong: ['8999000000000000014', '7999000000000000013', '899900000000000001'] },
  'creditor-reference': { right: ['RF18539007547034', 'RF712348231', 'RF27INV2026A001'], wrong: ['RF19539007547034', 'RF18', 'XX18539007547034'] },
  'vin-input': { right: ['1M8GDM9AXKP042788', '11111111111111111', 'WA1ABCDE9FG123456'], wrong: ['1M8GDM9AXKP04278', '1M8GDM9AXKPO42788'] },
  'gtin-input': { right: ['9521234543213', '95212340', '09521234567899'], wrong: ['9521234543214', '952123454321', '95212341'] },
  'container-number': { right: ['CSQU3054383', 'ABCU1234560', 'XYZU0000017'], wrong: ['CSQU3054384', 'CSQU305438', 'CSQ13054383'] }
};
describe('numbers with a rule', () => {
  it.each(Object.entries(NUMBERS))('%s', async (name, { right, wrong }) => {
    for (const n of right) { expect(await typed(name, n), n).toBe(n); expect(await typed(name, n.toLowerCase().replace(/(.{4})/g, '$1 ')), `${n} with spaces`).toBe(n); }
    for (const n of wrong) expect(await typed(name, n), n).toBe('');
  });
  it('loan-terms: the payment of a month', async () => {
    const Component = await readyComponent('loan-terms');
    for (const [amount, months, rate, payment] of [[12000, 48, 6.5, 284.58], [10000, 12, 0, 833.33], [5000, 24, 12, 235.37]]) {
      const box = document.createElement('div'), root = createRoot(box); document.body.append(box);
      let now: any = null;
      flushSync(() => root.render(createElement(Component, { value: { amount, months: 0, rate, payment: 0 }, onChange: (v: any) => { now = v; }, rate })));
      flushSync(() => [...box.querySelectorAll('button')].find((b) => b.textContent === String(months))!.click());
      expect(now).toEqual({ amount, months, rate, payment });
      root.unmount(); box.remove();
    }
  });
});

describe('the whole forms', () => {
  it.each(WHOLE.map((w) => [w.name, w] as const))('%s: keys, rules and files fit together', (_, w) => {
    const { components } = schemaOf(w) as { components: any[] }, keys = components.flatMap((c) => c.key ?? []);
    expect(new Set(keys).size).toBe(keys.length);
    for (const t of typesOf(w)) expect(READY.map((r) => r.name)).toContain(t);
    // a rule speaks only about answers of this form
    for (const c of components.filter((c) => c.conditional)) expect(keys.some((k) => new RegExp(`\\b${k}\\b`).test(c.conditional.hide)), c.conditional.hide).toBe(true);
    // a list of options is there when the component takes one
    for (const c of components) if (READY.find((r) => r.name === c.type)?.options) expect(c.values.length, c.label).toBeGreaterThan(1);
    const item = JSON.parse(wholeItem(w));
    expect(item.registryDependencies).toHaveLength(typesOf(w).length);
    expect(item.files.map((f: any) => f.target)).toEqual([`~/src/formjs/forms/${w.slug}.json`, `~/src/formjs/forms/${w.slug}.ts`]);
    expect(JSON.parse(item.files[0].content).components).toEqual(components);
  });
});
