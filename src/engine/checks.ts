// Readiness checks and gates (data/scoring/readiness.json, data/scoring/gates.json).
import { gates, readiness } from './data';
import { evalCond } from './conditions';
import { optionCondContext, type EvalContext } from './context';
import { OPTION_IDS, type CheckResult, type OptionId, type OptionStatus, type Timing } from './types';

export interface ChecksResult {
  readiness: CheckResult[];
  overrides: { id: string; name: string; message: string }[];
  firedGates: { id: string; name: string; message: string; options?: OptionId[] }[];
  status: Record<OptionId, OptionStatus>;
  prerequisites: string[];
  risks: string[];
  contingencyPct: number;
  confidenceDrop: number;
}

const TIMING_RANK: Record<Timing, number> = { go_now: 0, fix_first: 1, defer: 2 };

export function runChecks(ctx: EvalContext): ChecksResult {
  const status = Object.fromEntries(
    OPTION_IDS.map((o) => [o, { option: o, eligible: true, ruledOutBy: [], timing: 'go_now', timingReasons: [] } as OptionStatus]),
  ) as Record<OptionId, OptionStatus>;
  const prerequisites: string[] = [];
  const risks: string[] = [];
  let contingencyPct = 0;
  let confidenceDrop = 0;

  const overrides = gates.overrides.filter((o) => evalCond(o.when, ctx));
  const blockersBecomeRisks = overrides.some((o) => o.convertBlockersToRisks);

  const ruleOut = (opts: string[], id: string, message: string, overridable: boolean) => {
    for (const o of opts as OptionId[]) {
      if (overridable && blockersBecomeRisks) {
        if (o !== 'keep' && o !== 'build') risks.push(`${message} (blocker turned into a risk because staying put isn't available)`);
        continue;
      }
      status[o].eligible = false;
      status[o].ruledOutBy.push({ id, message });
    }
  };
  const setTiming = (o: OptionId, t: Timing, reason: string) => {
    if (TIMING_RANK[t] > TIMING_RANK[status[o].timing]) status[o].timing = t;
    if (t !== 'go_now') status[o].timingReasons.push(reason);
  };

  // 1. Readiness
  const readinessResults: CheckResult[] = [];
  for (const chk of readiness.checks) {
    const st = evalCond(chk.pass, ctx) ? 'pass' : evalCond(chk.partial, ctx) ? 'partial' : 'fail';
    const effect = st === 'fail' ? chk.onFail : st === 'partial' ? chk.onPartial : undefined;
    readinessResults.push({ id: chk.id, name: chk.name, status: st, prerequisite: effect?.prerequisite });
    if (!effect) continue;
    prerequisites.push(effect.prerequisite);
    contingencyPct += effect.contingencyPct ?? 0;
    confidenceDrop += effect.confidenceDrop ?? 0;
    if ('blocks' in effect && Array.isArray(effect.blocks)) ruleOut(effect.blocks as string[], `readiness:${chk.id}`, `Readiness check failed: ${chk.name}`, true);
    for (const o of ['replace', 'build', 'hybrid'] as OptionId[]) setTiming(o, 'fix_first', effect.prerequisite);
  }
  for (const comb of readiness.combined) {
    if (!evalCond(comb.when, ctx)) continue;
    prerequisites.push(comb.prerequisite);
    ruleOut(comb.blocks, `readiness:${comb.id}`, `Readiness: ${comb.name}`, true);
  }

  // 2. Gates
  const firedGates: ChecksResult['firedGates'] = [];
  for (const g of gates.gates) {
    if (!evalCond(g.when, ctx)) continue;
    if (g.perOption) {
      const hit = OPTION_IDS.filter((o) => evalCond(g.perOption!.ruleOutIf, optionCondContext(ctx, o)));
      if (hit.length === 0) continue;
      ruleOut(hit, g.id, g.message, !!g.overridable);
      firedGates.push({ id: g.id, name: g.name, message: g.message, options: hit });
      continue;
    }
    firedGates.push({ id: g.id, name: g.name, message: g.message, options: g.ruleOut as OptionId[] | undefined });
    if (g.ruleOut) ruleOut(g.ruleOut, g.id, g.message, !!g.overridable);
    if (g.prerequisite) prerequisites.push(g.prerequisite);
    for (const [o, t] of Object.entries(g.timing ?? {})) setTiming(o as OptionId, t, g.message);
  }

  // 3. Overrides remove the options that rely on staying put.
  for (const o of overrides) ruleOut(o.ruleOut, o.id, o.message, false);

  return {
    readiness: readinessResults,
    overrides: overrides.map((o) => ({ id: o.id, name: o.name, message: o.message })),
    firedGates,
    status,
    prerequisites: [...new Set(prerequisites)],
    risks: [...new Set(risks)],
    contingencyPct,
    confidenceDrop,
  };
}
