/** The tools of the guide's MCP server, for a model that is called from here. The form stays on this computer's side: the model asks about it, it never carries it. */
import { readFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/client';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { docsFromFolder } from '../mcp/src/docs';
import { createServer } from '../mcp/src/server';

const MOST = 24_000;
export interface ToolBox { list: (withForm: boolean) => object[]; call: (name: string, args: Record<string, unknown>, form: string | null) => Promise<string> }

export async function openTools(docsFolder: string): Promise<ToolBox> {
  const [ours, theirs] = InMemoryTransport.createLinkedPair();
  // no address in front of the links: they open in the page
  await createServer(docsFromFolder(docsFolder, readFile as never, '')).connect(theirs);
  const client = new Client({ name: 'field-guide-local', version: '0.1.0' });
  await client.connect(ours as never);
  const { tools } = await client.listTools();
  const known = new Map(tools.map((t) => [t.name, t]));
  const takesForm = (name: string) => 'form' in ((known.get(name)?.inputSchema as any)?.properties || {});
  return {
    list: (withForm) => tools.filter((t) => withForm || !((t.inputSchema as any).required || []).includes('form')).map((t) => {
      const { $schema, ...schema } = structuredClone(t.inputSchema) as any;
      delete schema.properties?.form;
      schema.required = (schema.required || []).filter((r: string) => r !== 'form');
      return { type: 'function', name: t.name, description: `${t.description}${withForm && takesForm(t.name) ? ' It works on the form that is open; you do not pass it.' : ''}`, parameters: schema, strict: false };
    }),
    async call(name, args, form) {
      if (!known.has(name)) return `There is no tool "${name}".`;
      const { form: _never, ...rest } = args;
      const r: any = await client.callTool({ name, arguments: { ...rest, ...(form && takesForm(name) ? { form } : {}) } });
      let text = (r.content || []).map((c: any) => c.text || '').join('\n');
      // add_rule gives the whole form back. The model only needs to know whether the rule fits; the page adds it.
      if (name === 'add_rule') try { const { form: _whole, ...found } = JSON.parse(text); text = JSON.stringify(found); } catch { /* a refusal in words */ }
      return text.length > MOST ? `${text.slice(0, MOST)}\n(cut: the answer was longer)` : text;
    }
  };
}
