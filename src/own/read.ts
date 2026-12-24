/**
 * Reads a React component file: what it exports, what it imports, and the properties of its component.
 * The file is only parsed, never run. The parser is loaded when a file is chosen.
 */
import { parse } from '@babel/parser';
import type { Prop, ReadFile } from './plan';

type Node = any;

const pascal = (s: string) => s.replace(/(^|[-_ ])(\w)/g, (_, __, c) => c.toUpperCase());

/** `want`: the component to take when the file has several. Throws when the file is not JavaScript. */
export function readComponent(name: string, text: string, want = ''): ReadFile {
  const program: Node = parse(text, { sourceType: 'module', plugins: ['jsx', 'typescript', 'decorators-legacy'], errorRecovery: true }).program;
  const src = (n: Node) => text.slice(n.start, n.end).replace(/\s+/g, ' ');
  const from: Record<string, { mod: string; name: string }> = {}, mods: string[] = [], exported: string[] = [], types: Record<string, Node> = {};
  const fns: Record<string, { fn: Node; type?: Node }> = {}, looks: Record<string, Node> = {};
  let main = '';

  /** `forwardRef<Ref, Props>((props, ref) => …)`, `memo(…)`: the function inside, and the type written beside it */
  const unwrap = (n: Node, type?: Node): { fn: Node; type?: Node } | null => {
    if (!n) return null;
    if (/^(ArrowFunction|Function)Expression$|^FunctionDeclaration$/.test(n.type)) return { fn: n, type };
    if (n.type === 'CallExpression') { const t = (n.typeParameters || n.typeArguments)?.params; return unwrap(n.arguments[0], t ? t[t.length - 1] : type); }
    if (n.type === 'Identifier') return fns[n.name] || null;
    return /^TS(As|Satisfies)Expression$/.test(n.type) ? unwrap(n.expression, type) : null;
  };
  const declare = (d: Node): string[] => {
    if (!d) return [];
    if (d.type === 'FunctionDeclaration' && d.id) { fns[d.id.name] = { fn: d }; return [d.id.name]; }
    if (d.type === 'TSTypeAliasDeclaration') types[d.id.name] = d.typeAnnotation;
    if (d.type === 'TSInterfaceDeclaration') types[d.id.name] = d;
    if (d.type !== 'VariableDeclaration') return [];
    return d.declarations.filter((v: Node) => v.id.type === 'Identifier').map((v: Node) => {
      const note = v.id.typeAnnotation?.typeAnnotation, f = unwrap(v.init, (note?.typeParameters || note?.typeArguments)?.params?.[0]);
      if (f) fns[v.id.name] = f;
      if (v.init?.callee?.name === 'cva') looks[v.id.name] = v.init.arguments[1];
      return v.id.name;
    });
  };
  for (const s of program.body as Node[]) {
    if (s.type === 'ImportDeclaration') {
      if (s.importKind !== 'type') mods.push(s.source.value);
      for (const x of s.specifiers) from[x.local.name] = { mod: s.source.value, name: x.type === 'ImportSpecifier' ? x.imported.name ?? x.imported.value : x.type === 'ImportDefaultSpecifier' ? 'default' : '*' };
    } else if (s.type === 'ExportNamedDeclaration') {
      exported.push(...declare(s.declaration));
      for (const x of s.specifiers) if (x.exported?.name === 'default') main = x.local.name; else if (x.exported) exported.push(x.exported.name);
    } else if (s.type === 'ExportDefaultDeclaration') {
      const d = s.declaration;
      if (d.type === 'Identifier') main = d.name;
      else { const f = unwrap(d); main = d.id?.name || pascal(name.replace(/\.\w+$/, '')); if (f) fns[main] = f; }
    } else declare(s);
  }

  const components = [...new Set([main, ...exported])].filter((n) => /^[A-Z]/.test(n) && fns[n]);
  const wanted = pascal(name.replace(/\.\w+$/, '')).toLowerCase();
  const pick = components.find((n) => n === want) || components.find((n) => n.toLowerCase() === wanted) || components[0] || '';
  const file: ReadFile = {
    name, components, main: pick, isDefault: !!pick && pick === main, exports: exported,
    npm: [...new Set(mods.filter((m) => !/^[.@~#]?\//.test(m) && !m.startsWith('.')).map((m) => m.split('/').slice(0, m[0] === '@' ? 2 : 1).join('/')))],
    near: [...new Set(mods.filter((m) => m.startsWith('.')))], alias: [...new Set(mods.filter((m) => /^[@~#]\//.test(m)))],
    props: {}, rest: false, base: '', written: {}
  };
  if (!pick) return file;

  const { fn, type } = fns[pick], props = file.props;
  const literal = (n: Node) => (n && /^(Numeric|String|Boolean)Literal$/.test(n.type) ? n.value : n?.type === 'UnaryExpression' && n.operator === '-' ? -n.argument.value : undefined);
  const fromPattern = (p: Node) => {
    for (const x of p.properties) {
      if (x.type === 'RestElement') { file.rest = true; continue; }
      props[x.key.name ?? x.key.value] = { default: x.value.type === 'AssignmentPattern' ? literal(x.value.right) : undefined };
    }
  };
  const first = fn.params[0]?.type === 'AssignmentPattern' ? fn.params[0].left : fn.params[0];
  if (first?.type === 'ObjectPattern') fromPattern(first);
  else if (first?.type === 'Identifier') {
    // function Stars(props) { const { value } = props; … props.onChange(…) }
    const walk = (n: Node): void => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach(walk);
      if (n.type === 'VariableDeclarator' && n.id.type === 'ObjectPattern' && n.init?.name === first.name) fromPattern(n.id);
      if (n.type === 'MemberExpression' && n.object.name === first.name && !n.computed) props[n.property.name] ??= {};
      if (n.type === 'JSXSpreadAttribute' && n.argument.name === first.name) file.rest = true;
      for (const k in n) if (k !== 'loc' && typeof n[k] === 'object') walk(n[k]);
    };
    walk(fn.body);
  }

  const others = first?.type === 'Identifier' ? first.name : first?.properties?.find((x: Node) => x.type === 'RestElement')?.argument.name;
  // `update(3)`, `props.update(3)`, `onClick={update}`: a property that is a function
  const known: Record<string, string> = {}; // `const fire = emit;`, `const fire = props.emit;`
  const nameOf = (n: Node): string => (n?.type === 'Identifier' ? known[n.name] || n.name : /^(Optional)?MemberExpression$/.test(n?.type) && n.object.name === first?.name && !n.computed ? n.property.name : '');
  const calls = (n: Node, handler = false): void => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach((x) => calls(x));
    const f = /^(Optional)?CallExpression$/.test(n.type) ? n.callee : handler ? n : null;
    const called = nameOf(f);
    if (Object.hasOwn(props, called)) props[called].called = true;
    if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier' && Object.hasOwn(props, nameOf(n.init))) known[n.id.name] = nameOf(n.init);
    if (n.type === 'JSXOpeningElement') {
      const at = n.attributes.findIndex((a: Node) => a.type === 'JSXSpreadAttribute' && a.argument.name === others);
      if (at >= 0) n.attributes.forEach((a: Node, i: number) => { if (a.type === 'JSXAttribute' && a.name.name !== 'className') file.written[a.name.name] = i > at ? null : literal(a.value?.expression || a.value); });
      // a slider or a checkbox has no placeholder
      if (at >= 0 && n.attributes.some((a: Node) => a.name?.name === 'type' && /^(range|checkbox|radio|date|time|month|week|color|file)$/.test(a.value?.value))) file.written.placeholder = null;
    }
    if (n.type === 'JSXAttribute') return calls(n.value?.expression, /^on[A-Z]/.test(n.name.name));
    for (const k in n) if (k !== 'loc' && typeof n[k] === 'object') calls(n[k]);
  };
  calls(fn.body);

  /** a list of { value, label }: what a select takes as its options */
  const isOptions = (t: Node): boolean => {
    if (t?.type !== 'TSArrayType') return false;
    let e = t.elementType; if (e.type === 'TSTypeReference') e = types[e.typeName.name];
    const names = (e?.members || e?.body?.body || []).map((m: Node) => m.key?.name);
    return names.includes('value') && names.includes('label');
  };
  const readType = (t: Node, depth = 0): void => {
    if (!t || depth > 6) return;
    if (t.type === 'TSIntersectionType') return t.types.forEach((x: Node) => readType(x, depth + 1));
    if (t.type === 'TSParenthesizedType') return readType(t.typeAnnotation, depth + 1);
    if (t.type === 'TSInterfaceDeclaration') (t.extends || []).forEach((x: Node) => readType({ type: 'TSTypeReference', typeName: x.expression, typeParameters: x.typeParameters || x.typeArguments }, depth + 1));
    const members = t.type === 'TSTypeLiteral' ? t.members : t.type === 'TSInterfaceDeclaration' ? t.body.body : null;
    for (const m of members || []) {
      const key = m.key?.name ?? m.key?.value; if (!key) continue;
      const of = m.typeAnnotation?.typeAnnotation;
      props[key] = { ...props[key], type: isOptions(of) ? 'Option[]' : m.type === 'TSMethodSignature' ? src(m) : of && src(of.type === 'TSTypeReference' && types[of.typeName.name] && !/^TS(Interface|TypeLiteral)/.test(types[of.typeName.name].type) ? types[of.typeName.name] : of) };
    }
    if (t.type !== 'TSTypeReference') return;
    const named = src(t.typeName), args = (t.typeParameters || t.typeArguments)?.params || [];
    if (types[named]) return readType(types[named], depth + 1);
    if (/^(Omit|Partial|Required|Readonly|Pick|(React\.)?PropsWithChildren)$/.test(named)) return readType(args[0], depth + 1);
    // class-variance-authority: `variants: { size: { sm, lg } }, defaultVariants: { size: 'sm' }`
    if (named === 'VariantProps' && args[0]?.type === 'TSTypeQuery') {
      const at = (o: Node, n: string) => o?.properties?.find((x: Node) => (x.key?.name ?? x.key?.value) === n)?.value, look = looks[src(args[0].exprName)], first = at(look, 'defaultVariants');
      for (const x of at(look, 'variants')?.properties || []) {
        const key = x.key?.name ?? x.key?.value, names = (x.value?.properties || []).map((o: Node) => o.key?.name ?? String(o.key?.value));
        if (key && names.length) props[key] = { default: props[key]?.default ?? literal(at(first, key)), type: names.every((n: string) => /^(true|false)$/.test(n)) ? 'boolean' : names.map((n: string) => `'${n}'`).join(' | ') };
      }
      return;
    }
    // Base UI: `SwitchPrimitive.Root.Props`
    const [head] = named.split('.'), ui = from[head];
    if (/\.Props$/.test(named) && ui && /^@base-ui(-components)?\/react/.test(ui.mod)) { file.base = `base:${/^(\*|default)$/.test(ui.name) ? pascal(ui.mod.split('/').pop()!) : ui.name}`; return; }
    const html = /(Input|Textarea|Select)HTMLAttributes$/.exec(named);
    if (html) { file.base = `native:${html[1].toLowerCase()}`; return; }
    if (!/ComponentProps(WithoutRef|WithRef)?$/.test(named) || !args[0]) return;
    if (args[0].type === 'TSLiteralType') file.base = `native:${args[0].literal.value}`;
    else if (args[0].type === 'TSTypeQuery') {
      const [head, member] = src(args[0].exprName).split('.'), at = from[head]; if (!at) return;
      const single = /^@radix-ui\/react-(.+)$/.exec(at.mod);
      file.base = at.mod === 'radix-ui' ? `radix:${at.name}` : single ? `radix:${pascal(single[1])}` : `${at.mod}:${at.name === '*' ? member : at.name}`;
    }
  };
  readType(type);
  readType(first?.typeAnnotation?.typeAnnotation);
  return file;
}
