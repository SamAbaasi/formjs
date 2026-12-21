// The reader's progress: which steps of which lesson are done (localStorage, this browser only).
import type { LessonEntry } from '../docsIndex';

const KEY = 'fg-progress-v1';
type Progress = Record<string, number[]>;

export function readProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
  } catch {
    return {};
  }
}

export function saveSteps(lessonId: string, steps: number[]) {
  const p = readProgress();
  p[lessonId] = [...new Set(steps)].sort((a, b) => a - b);
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage full or blocked: progress is a nicety */ }
}

export function clearLesson(lessonId: string) {
  const p = readProgress();
  delete p[lessonId];
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* see above */ }
}

export function lessonStatus(lesson: LessonEntry, progress: Progress = readProgress()) {
  const total = lesson.steps.length;
  const done = (progress[lesson.id] || []).filter((i) => i < total).length;
  return { done, total, complete: total > 0 && done >= total };
}
