import { allQuestions } from './data';
import type { Answers } from './types';

/** Default answers, straight from data/intake/questions.json. */
export function defaultAnswers(): Answers {
  const a: Answers = {};
  for (const q of allQuestions) a[q.id] = clone(q.default) as Answers[string];
  return a;
}

/** Fills any missing answer with its default, and coerces numbers. */
export function resolveAnswers(partial: Record<string, unknown>): Answers {
  const a = defaultAnswers();
  for (const q of allQuestions) {
    if (!(q.id in partial)) continue;
    const v = partial[q.id];
    if (q.type === 'number' || q.type === 'currency') {
      a[q.id] = v === null || v === '' || v === undefined ? (q.default as number | null) : Number(v);
    } else if (q.type === 'multi') {
      a[q.id] = Array.isArray(v) ? (v as string[]) : [];
    } else {
      a[q.id] = v as string;
    }
  }
  return a;
}

/** Ids of questions still at their labeled synthetic default. */
export function labeledDefaultsInUse(a: Answers): string[] {
  return allQuestions.filter((q) => q.labeledDefault && JSON.stringify(a[q.id]) === JSON.stringify(q.default)).map((q) => q.id);
}

export const num = (a: Answers, id: string): number => Number(a[id] ?? 0);
export const str = (a: Answers, id: string): string => String(a[id] ?? '');
export const list = (a: Answers, id: string): string[] => (Array.isArray(a[id]) ? (a[id] as string[]) : []);

function clone<T>(v: T): T {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}
