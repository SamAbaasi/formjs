// Learning paths (blueprint §5 flow B). Lessons join a path with `tracks: [<id>]` in their frontmatter.
export interface Track { id: string; title: string; summary: string; lessons: string }

export const TRACKS: Track[] = [
  {
    id: 'fx',
    title: 'Add an fx property',
    summary: 'Take a property from a static switch to a FEEL rule: the toggle in the Properties Panel, the schema it writes, and the runtime that reads it.',
    lessons: '32–36'
  },
  {
    id: 'feel',
    title: 'FEEL at runtime',
    summary: 'What a rule sees when the form runs: the context, the types, the traps, and how to test a rule before it ships.',
    lessons: '26–30'
  }
];

export const trackById = (id: string | null | undefined) => TRACKS.find((t) => t.id === id);
