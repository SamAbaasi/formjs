// References like `src/formjs/…#L4-L20` open the file on GitHub. That every target exists is checked
// for the whole content by scripts/build-content.mjs; here: which of the three places a reference means.
import { describe, expect, it } from 'vitest';
import { sourceLink } from '../../src/docs/sourceLinks.mjs';
import { renderMarkdown } from '../../src/markdown';
import { COMPONENTS } from '../../src/components/catalog';

const BLOB = 'https://github.com/SamAbaasi/formjs/blob/main/';
const files = Object.keys(import.meta.glob(['../../original/**/*', '../../src/formjs/**/*', '../../tests/unit/*.ts'])).map((f) => f.replace('../../', ''));

describe('source links', () => {
  it.each([
    ['src/formjs/extention/FieldLock/FieldLock.ts#L1-L144', 'original/src/formjs/extention/FieldLock/FieldLock.ts#L1-L144', 'original'],
    ['src/formjs/extention/FieldLock/FieldLock.ts#L4', 'original/src/formjs/extention/FieldLock/FieldLock.ts#L4', 'original'],
    ['src/formjs/extention/FeelRuntimeEvaluator/(record auto-fill evaluator).js#L32-L60', 'original/src/formjs/extention/FeelRuntimeEvaluator/RecordAutoFillEvaluator.js#L32-L60', 'original'],
    ['src/formjs/runtime/FieldLock.ts#L31 (Field Guide)', 'src/formjs/runtime/FieldLock.ts#L31', 'site'],
    ['src/formjs/fields/dropdown.ts#L53-L55, #L116-L131 (Field Guide)', 'src/formjs/fields/dropdown.ts#L53-L55', 'site'],
    ['src/formjs/index.ts#L12-L14 (Field Guide)', 'src/formjs/index.ts#L12-L14', 'site'],
    ['src/formjs/index.ts#L56-L74', 'original/src/formjs/index.ts#L56-L74', 'original'],
    ['src/formjs/components/FileUpload/FileUpload.tsx#L10-L20', 'src/formjs/fields/attachment.ts', 'rebuilt']
  ])('%s', (ref, target, kind) => {
    expect(sourceLink(ref)).toMatchObject({ url: BLOB + target, kind });
  });

  it.each(['src/formjs/propertiesPanel.js#L1-L9', 'src/pages/(record detail)/shared/X.tsx#L1', 'src/utils/formData.ts', 'src/formjs/…#L40-L72', 'formFields.register(type, C)', 'src/../secret.ts'])('no link for %s', (ref) => {
    expect(sourceLink(ref)).toBeNull();
  });

  it('links inline code once, also inside a link', () => {
    const html = renderMarkdown('See `src/formjs/runtime/FieldLock.ts#L31` and [`src/formjs/runtime/FieldLock.ts`](/docs) and `a < b`.');
    expect(html).toContain(`<a class="src-link" href="${BLOB}src/formjs/runtime/FieldLock.ts#L31" target="_blank" rel="noreferrer" title="Open on GitHub"><code>`);
    expect(html.match(/<a /g)).toHaveLength(2);
    expect(html).toContain('<code>a &lt; b</code>');
  });

  it('has a target for every source on the component pages', () => {
    for (const c of COMPONENTS) for (const s of c.source) {
      const link = sourceLink(`src/formjs/${s}`);
      expect(link, `${c.slug}: ${s}`).not.toBeNull();
      expect(files.some((f) => f === link!.path || f.startsWith(link!.path)), `${c.slug}: ${link!.path}`).toBe(true);
    }
  });
});
