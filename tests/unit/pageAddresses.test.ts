// Every page of the guide that the code links to must be there: Check, Ask and the pages name them by id or by address.
import { describe, expect, it } from 'vitest';
import index from '../../public/docs/index.json';

const ids = new Set((index as { docs: { id: string }[] }).docs.map((d) => d.id));
const code = import.meta.glob(['../../src/**/*.ts', '../../src/**/*.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ID = /['"`](?:\/docs\/)?((?:issue|article|lesson|reference|guide|decision|sample)\/[A-Za-z0-9_-]+)['"`#]/g;
const PATH = /['"`]\/(issues|articles)\/([A-Za-z0-9_-]+)['"`#]/g;

describe('addresses of pages in the code', () => {
  it('all lead to a page', () => {
    const found: string[] = [], missing: string[] = [];
    for (const [file, text] of Object.entries(code)) {
      for (const [, id] of text.matchAll(ID)) { found.push(id); if (!ids.has(id)) missing.push(`${file}: ${id}`); }
      for (const [, kind, slug] of text.matchAll(PATH)) { found.push(slug); if (!ids.has(`${kind.slice(0, -1)}/${slug}`)) missing.push(`${file}: /${kind}/${slug}`); }
    }
    expect(found.length).toBeGreaterThan(40);
    expect(missing).toEqual([]);
  });

  // the router takes the number away from an old address like /issues/52-name
  it('no issue has a name that begins with a number', () => expect([...ids].filter((id) => /^issue\/\d+-/.test(id))).toEqual([]));
});
