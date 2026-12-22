// Turns a source reference ("src/formjs/extention/FieldLock/FieldLock.ts#L35-L44") into its page on GitHub.
// Used by the site and by scripts/build-content.mjs, which checks that every link has a file and the lines.
export const REPO = 'https://github.com/SamAbaasi/formjs';

/** files of the original that are described in the docs, named here as published */
const RENAMED = [
  [/[([]record auto-fill evaluator[)\]]\.js/, 'RecordAutoFillEvaluator.js'],
  [/[([]record auto-fill evaluator module[)\]]\.js/, 'RecordAutoFillEvaluatorModule.js'],
  [/[([]record auto-fill provider[)\]]\.js/, 'RecordAutoFillPropertiesProvider.js'],
  [/[([]record auto-fill module[)\]]\.js/, 'RecordAutoFillModule.js']
];

/** originals that are not published, and the rebuilt file that does the same */
const REBUILT = [
  [/^src\/formjs\/components\/FormImageUploader\//, 'src/formjs/fields/annotate.ts'],
  [/^src\/formjs\/components\/FileUpload\//, 'src/formjs/fields/attachment.ts'],
  [/^src\/formjs\/extention\/FieldLock\/FieldLock\.test\.ts$/, 'tests/unit/fieldLock.test.ts'],
  [/^src\/formjs\/extention\/FeelContextProvider\.test\.ts$/, 'tests/unit/feelContext.test.ts'],
  [/^src\/formjs\/extention\/(Latest)?BindingEvaluator(\.date)?\.test\.ts$/, 'tests/unit/bindingEvaluators.test.ts'],
  [/^src\/utils\/latestBinding\.ts$/, 'src/formjs/runtime/latestBinding.ts']
];
/** originals that are not published and have no rebuilt file (shared/ only exists in an article) */
const PRIVATE = /\.(md|s?css)$|^src\/formjs\/(shared\/.*|propertiesPanel\.js|logics\/Useformlogicengine1\.ts)$/;

const ORIGINAL = /^src\/formjs\/(extention|fieldTypes|components|logics|utils)\/./;
const SITE = /^(src\/(formjs|book|lab|samples|docs|feel|search|assistant)\/.|src\/(pages|components)\/\w+\.tsx?$|tests\/.|scripts\/.|content\/.|(vite\.config\.ts|package\.json)$)/;
/** src/formjs/index.ts exists twice: 16 lines here, 264 in the original */
const SITE_INDEX_LINES = 16;

/**
 * @param {string} ref
 * @returns {{ url: string, path: string, from: number, to: number, kind: 'original' | 'site' | 'rebuilt' } | null}
 */
export function sourceLink(ref) {
  let text = String(ref).trim();
  for (const [re, name] of RENAMED) text = text.replace(re, name);
  const m = text.match(/^((?:src|tests|scripts|content)\/[\w./-]*|vite\.config\.ts|package\.json)(?:#L(\d+)(?:-L(\d+))?)?(?=$|[\s,])/);
  if (!m || m[1].includes('..')) return null;
  const path = m[1];
  const from = +(m[2] || 0);
  const to = +(m[3] || from);
  const here = /\(Field Guide/.test(text);
  const link = (file, kind, lines = true) => ({
    url: `${REPO}/${/\.\w+$/.test(file) ? 'blob' : 'tree'}/main/${file.replace(/\/$/, '')}${lines && from ? `#L${from}${to > from ? `-L${to}` : ''}` : ''}`,
    path: file, from: lines ? from : 0, to: lines ? to : 0, kind
  });
  if (!here) {
    for (const [re, file] of REBUILT) if (re.test(path)) return link(file, 'rebuilt', false);
    if (path === 'src/formjs/index.ts') return !from ? null : to > SITE_INDEX_LINES ? link(`original/${path}`, 'original') : link(path, 'site');
    if (ORIGINAL.test(path)) return PRIVATE.test(path) ? null : link(`original/${path}`, 'original');
    if (PRIVATE.test(path)) return null;
  }
  return SITE.test(path) ? link(path, 'site') : null;
}
