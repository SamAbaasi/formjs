// Sample forms. The four real-world samples are rebuilt from production forms with every
// company, product and person name replaced (see docs: samples/*). The starter is synthetic.
import starter from './starter-service-request.form.json';
import fieldVisit from './field-visit-accept.form.json';
import incidentWork from './incident-work-step.form.json';
import changeScoping from './change-request-scoping.form.json';
import recipients from './notification-recipients.form.json';

import type { RatingChoices } from '../book/build/rating';

/** `built`: the field type a lesson built, which the form uses */
export type Sample = { id: string; title: string; schema: any; data?: Record<string, unknown>; built?: RatingChoices };

export const SAMPLES: Sample[] = [
  { id: 'starter-service-request', title: 'Starter · Service request', schema: starter },
  { id: 'field-visit-accept', title: 'Field visit · Accept assignment', schema: fieldVisit },
  { id: 'incident-work-step', title: 'Incident · Work step', schema: incidentWork },
  { id: 'change-request-scoping', title: 'Change request · Scoping', schema: changeScoping },
  { id: 'notification-recipients', title: 'Notification · Recipients', schema: recipients }
];

import { LESSON_SAMPLES } from './lessons';

const HANDOFF_KEY = 'fg-handoff-v1';

/** Hand a form to the Studio ("Open in Studio" from the FEEL playground or a lesson lab). */
export function saveHandoff(sample: Omit<Sample, 'id'>) {
  sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(sample));
}

/** The form handed to the Studio, as the sample "handoff". */
export function readHandoff(): Sample | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) || 'null');
    return s && s.schema ? { ...s, id: 'handoff' } : null;
  } catch {
    return null;
  }
}

/** A Studio sample, a lesson sample or the handed-off form; the starter when the id is unknown. */
export const sampleById = (id: string | null): Sample =>
  (id === 'handoff' ? readHandoff() : null) || [...SAMPLES, ...LESSON_SAMPLES].find((s) => s.id === id) || SAMPLES[0];
