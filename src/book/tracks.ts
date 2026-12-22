// Learning paths (blueprint §5 flow B). Lessons join a path with `tracks: [<id>]` in their frontmatter.
export interface Track { id: string; title: string; summary: string; lessons: string }

export const TRACKS: Track[] = [
  {
    id: 'fx',
    title: 'Add an fx property',
    summary: 'Take a property from a static switch to a FEEL rule: the toggle in the Properties Panel, the schema it writes, and the runtime that reads it.',
    lessons: '32–37'
  },
  {
    id: 'feel',
    title: 'FEEL at runtime',
    summary: 'What a rule sees when the form runs: the context, the types, the traps, and how to test a rule before it ships.',
    lessons: '26–31'
  },
  {
    id: 'component',
    title: 'Build a component',
    summary: 'Your own field, end to end: its config, a Preact renderer, a Palette entry, its own group in the Properties Panel, and how to wrap or replace a built-in.',
    lessons: '7–14'
  },
  {
    id: 'evaluator',
    title: 'Build an evaluator',
    summary: 'From the FEEL context to your own rule: read a schema key, evaluate it at the right time and change the running form.',
    lessons: '38, 40, 41, 45, 48, 66'
  },
  {
    id: 'panel',
    title: 'Properties Panel',
    summary: 'Add, replace, order and group entries: the provider contract and the priority rules the docs leave out.',
    lessons: '15–18, 21'
  },
  {
    id: 'data',
    title: 'Data & AutoFill',
    summary: 'Mock APIs, mapping a response into fields, races and stale answers, and files from selection to upload.',
    lessons: '53, 55–57, 69'
  }
];

export const trackById = (id: string | null | undefined) => TRACKS.find((t) => t.id === id);
