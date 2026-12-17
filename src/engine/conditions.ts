import type { Answers, Cond, Test } from './types';

export interface CondContext {
  answers: Answers;
  /** Values reachable through { ref: "a.b.c" }. */
  refs: Record<string, unknown>;
}

function lookup(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[key] : undefined), obj);
}

function test(value: unknown, t: Test): boolean {
  if ('is' in t && value !== t.is) return false;
  if (t.in && !t.in.includes(value)) return false;
  if (t.notIn && t.notIn.includes(value)) return false;
  const n = typeof value === 'number' ? value : NaN;
  if (t.gte !== undefined && !(n >= t.gte)) return false;
  if (t.gt !== undefined && !(n > t.gt)) return false;
  if (t.lte !== undefined && !(n <= t.lte)) return false;
  if (t.lt !== undefined && !(n < t.lt)) return false;
  const list = Array.isArray(value) ? value : [];
  if (t.includesAny && !t.includesAny.some((v) => list.includes(v))) return false;
  if (t.countGte !== undefined && !(list.length >= t.countGte)) return false;
  return true;
}

/** Evaluates the condition language used in data/scoring/*.json (see docs/data-model.md). */
export function evalCond(cond: Cond, ctx: CondContext): boolean {
  if ('always' in cond) return true;
  if ('never' in cond) return false;
  if ('all' in cond) return cond.all.every((c) => evalCond(c, ctx));
  if ('any' in cond) return cond.any.some((c) => evalCond(c, ctx));
  if ('not' in cond) return !evalCond(cond.not, ctx);
  if ('q' in cond) return test(ctx.answers[cond.q], cond);
  if ('ref' in cond) return test(lookup(ctx.refs, cond.ref), cond);
  throw new Error(`Unknown condition: ${JSON.stringify(cond)}`);
}
