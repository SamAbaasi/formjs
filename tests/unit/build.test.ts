// @vitest-environment jsdom
// The build lab kits: the zip writer and the evaluator kit's pure parts.
import { describe, expect, it } from 'vitest';

import { crc32, zip } from '../../src/book/build/zip';
import { EVALUATOR_DEFAULTS, computePass, evaluatorFiles, evaluatorSchema, cleanProperty } from '../../src/book/build/evaluator';

describe('zip', () => {
  it('crc32 matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789')).toString(16)).toBe('cbf43926');
  });
  it('writes local headers, a central directory and the end record', () => {
    const z = zip([{ name: 'a.txt', text: 'hi' }, { name: 'é.md', text: '# x' }]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    const end = z.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    const cdOffset = v.getUint32(end + 16, true);
    expect(v.getUint32(cdOffset, true)).toBe(0x02014b50);
  });
});

describe('evaluator kit', () => {
  const key = 'compute_expression';
  const fields = evaluatorSchema(EVALUATOR_DEFAULTS).components;
  it('one pass in schema order leaves VAT stale; a second pass fixes it', () => {
    const one = computePass(fields, key, { quantity: 2, price: 3.5 }, 'keep');
    expect(one.next).toMatchObject({ total: 7, vat: null });
    expect(computePass(fields, key, one.next, 'keep').next).toMatchObject({ total: 7, vat: 1.4 });
  });
  it('a broken rule keeps or clears the value', () => {
    const broken = evaluatorSchema({ ...EVALUATOR_DEFAULTS, expression: 'quantity *' }).components;
    expect(computePass(broken, key, { quantity: 2, price: 1, total: 5 }, 'keep')).toMatchObject({ next: { total: 5 }, error: expect.stringContaining('total') });
    expect(computePass(broken, key, { quantity: 2, price: 1, total: 5 }, 'clear').next.total).toBeNull();
  });
  it('the files follow the choices', () => {
    const files = (c: Partial<typeof EVALUATOR_DEFAULTS>) => evaluatorFiles({ ...EVALUATOR_DEFAULTS, ...c });
    const guarded = files({})[0].text;
    expect(guarded).toContain('if (sameValues(fields, next, data)) return;');
    expect(files({ guard: 'none' })[0].text).toContain('NO GUARD');
    expect(files({ trigger: 'import' })[0].text).not.toContain("eventBus.on('changed'");
    expect(files({ passes: 'one' })[0].text).toContain('one pass in schema order');
    expect(files({ onError: 'clear' })[0].text).toContain('next[field.key] = null');
    expect(files({ property: 'price-calc' }).map((f) => f.name)).toEqual(['price_calc-evaluator.js', 'index.js', 'example.form.json', 'README.md']);
    expect(files({ property: 'price-calc' })[1].text).toContain("priceCalcEvaluator: ['type', PriceCalcEvaluator]");
    expect(cleanProperty('9x')).toBe('_9x');
  });
});
