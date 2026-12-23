/** /r/<name>.json of a ready component: the same files that the page shows, for one command. */
import { readComponent } from './read';
import { planFor } from './plan';
import { makeFiles, registryItem } from './write';
import { readyChoice, readyFiles, type Ready } from './ready';

export async function readyItem(r: Ready): Promise<string> {
  const files = await readyFiles(r.name), file = readComponent(files[0].name, files[0].text), plan = planFor(file), choice = readyChoice(r, Object.keys(plan.settings));
  return registryItem(choice, makeFiles(file, plan, choice, { files }), file.npm);
}
