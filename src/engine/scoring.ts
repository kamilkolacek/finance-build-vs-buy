// Weighted scoring (data/scoring/criteria.json). Every score keeps its base and each adjustment.
import { buildability, criteria, gaps as gapCatalog, type Rule } from './data';
import { evalCond } from './conditions';
import { platformFor, type EvalContext } from './context';
import { list, str } from './answers';
import type { CriterionScore, OptionId, Weights } from './types';

const clamp = (v: number) => Math.min(5, Math.max(1, v));
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface ScoreInputs {
  /** Base-case 5-year TCO per option, for the tcoRank method. */
  tcoTotals: Record<OptionId, number>;
  /** Options still eligible after gates; the cheapest of these anchors tcoRank. */
  eligible: OptionId[];
}

function gapFit(ctx: EvalContext, option: OptionId, withBuild: boolean): { value: number; reason: string } {
  const named = list(ctx.answers, 'gaps.selected');
  const platform = platformFor(ctx, option);
  if (named.length === 0) return { value: 3, reason: 'No gaps named; neutral score' };
  const noWh = str(ctx.answers, 'own.warehouse') === 'none' ? buildability.noWarehousePenalty : 0;
  const parts = named.map((g) => {
    const plat = platform.assessment.capabilities[g] ?? 1;
    const b = withBuild ? Math.max(1, (buildability.gaps[g]?.score ?? 1) - noWh) : 0;
    return { g, v: Math.max(plat, b), plat, b };
  });
  const value = parts.reduce((a, p) => a + p.v, 0) / parts.length;
  const detail = parts
    .map((p) => `${gapCatalog.find((x) => x.id === p.g)?.label ?? p.g} ${p.v}${withBuild ? ` (${platform.name} ${p.plat}, build ${p.b})` : ''}`)
    .join('; ');
  return { value, reason: `Average fit across ${parts.length} gaps on ${platform.name}${withBuild ? ' plus a warehouse layer' : ''}: ${detail}` };
}

function methodValue(rule: Rule, ctx: EvalContext, option: OptionId, criterionId: string, inputs: ScoreInputs, done: Partial<Record<OptionId, CriterionScore>>): { value: number; reason: string } {
  const m = rule.method;
  switch (m.type) {
    case 'fixed':
      return { value: m.value, reason: `Starting point for this option: ${m.value}` };
    case 'lookup': {
      const ans = str(ctx.answers, m.q);
      return { value: m.map[ans] ?? 1, reason: `From your answer "${ans}": ${m.map[ans] ?? 1}` };
    }
    case 'platformRating': {
      const p = m.platform === 'current' ? ctx.current : ctx.target;
      const v = p.assessment[m.rating];
      return { value: v, reason: `${p.name} ${m.rating} rating (judgment): ${v}` };
    }
    case 'gapFit':
      return gapFit(ctx, option, m.withBuild);
    case 'tcoRank': {
      const pool = inputs.eligible.length ? inputs.eligible : (Object.keys(inputs.tcoTotals) as OptionId[]);
      const min = Math.min(...pool.map((o) => inputs.tcoTotals[o]));
      const ratio = inputs.tcoTotals[option] / min;
      const v = clamp(5 - (ratio - 1) / 0.125);
      return { value: v, reason: `5-year TCO is ${Math.round((ratio - 1) * 100)}% above the cheapest viable option` };
    }
    case 'mean': {
      const vals = m.of.map((o) => done[o as OptionId]?.score ?? scoreOne(ctx, criterionId, o as OptionId, inputs, done).score);
      const v = vals.reduce((a, b) => a + b, 0) / vals.length;
      return { value: v, reason: `Average of ${m.of.join(' and ')} (${vals.map(r2).join(', ')})` };
    }
  }
}

function scoreOne(ctx: EvalContext, criterionId: string, option: OptionId, inputs: ScoreInputs, done: Partial<Record<OptionId, CriterionScore>>): CriterionScore {
  const crit = criteria.find((c) => c.id === criterionId)!;
  const rule = crit.rules[option];
  const base = methodValue(rule, ctx, option, criterionId, inputs, done);
  const steps = rule.adjustments.filter((a) => evalCond(a.when, ctx)).map((a) => ({ reason: a.reason, delta: a.delta }));
  const score = r2(clamp(base.value + steps.reduce((a, s) => a + s.delta, 0)));
  return { criterionId, base: r2(base.value), baseReason: base.reason, steps, score };
}

/** Scores every option on every criterion. */
export function scoreAll(ctx: EvalContext, inputs: ScoreInputs): Record<OptionId, Record<string, CriterionScore>> {
  const out = { keep: {}, replace: {}, build: {}, hybrid: {} } as Record<OptionId, Record<string, CriterionScore>>;
  for (const crit of criteria) {
    const done: Partial<Record<OptionId, CriterionScore>> = {};
    for (const o of ['keep', 'replace', 'build', 'hybrid'] as OptionId[]) {
      done[o] = scoreOne(ctx, crit.id, o, inputs, done);
      out[o][crit.id] = done[o]!;
    }
  }
  return out;
}

/** Renormalizes weights to 100. */
export function normalizeWeights(w: Weights): Weights {
  const total = Object.values(w).reduce((a, b) => a + Math.max(0, b), 0) || 1;
  return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, (Math.max(0, v) * 100) / total]));
}

/** Weighted points out of 100: sum of weight × score / 5. */
export function weightedPoints(scores: Record<string, CriterionScore>, w: Weights): number {
  const n = normalizeWeights(w);
  return Object.entries(n).reduce((acc, [k, wt]) => acc + (wt * (scores[k]?.score ?? 0)) / 5, 0);
}
