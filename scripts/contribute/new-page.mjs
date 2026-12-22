// Writes the skeleton of a new page, with the next number and a correct header:
//   npm run new:issue -- "Title"        -> content/issue/42-title.md
//   npm run new:article -- "Title"      -> content/article/24-title.md
// --slug my-name sets the address when the title has no Latin letters.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { articlePage, issuePage, nextNumber, oneLine, slugify } from '../../src/docs/contribute.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAKE = { issue: issuePage, article: articlePage };

/**
 * @param {{ kind: string, title: string, slug?: string, root?: string }} page
 * @returns {string} the path of the new file. Throws an Error with a plain message when it cannot write one.
 */
export function newPage({ kind, title, slug, root = ROOT }) {
  if (!MAKE[kind]) throw new Error(`Say what to write: issue or article, not "${kind}".`);
  title = oneLine(title);
  if (!title) throw new Error(`Give the page a title: npm run new:${kind} -- "What goes wrong"`);
  slug = slugify(slug || title);
  if (!slug) throw new Error(`The address of a page needs Latin letters. Add one: npm run new:${kind} -- "${title}" --slug my-page`);
  const dir = join(root, 'content', kind);
  const pages = readdirSync(dir).filter((f) => f.endsWith('.md')).map((file) => ({ file, text: readFileSync(join(dir, file), 'utf8') }));
  const same = pages.find((p) => p.file.replace(/^\d+-|\.md$/g, '') === slug);
  if (same) throw new Error(`There is already a page with this address: content/${kind}/${same.file}. Improve that one, or choose another title.`);
  const page = MAKE[kind]({ title, slug, order: nextNumber(pages) });
  const file = join(dir, page.file);
  if (existsSync(file)) throw new Error(`${relative(root, file)} exists already.`);
  writeFileSync(file, page.text);
  return file;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [kind, ...rest] = process.argv.slice(2);
  const at = rest.indexOf('--slug');
  const slug = at < 0 ? undefined : rest.splice(at, 2)[1];
  try {
    const file = relative(process.cwd(), newPage({ kind, title: rest.join(' '), slug }));
    console.log(`New page: ${file}
1. Open it and replace every TODO.
2. npm run content     checks it and says what is missing
3. npm run dev         shows it at http://localhost:5173/${kind}s
4. Commit only this file and open a pull request. CONTRIBUTING.md has the details.`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
