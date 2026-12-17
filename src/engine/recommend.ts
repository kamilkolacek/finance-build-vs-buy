// The full pipeline: readiness → gates → TCO → scoring → verdict, confidence, and what would change it.
import { criteria, options as optionDefs, vendors, weights as defaultWeights } from './data';
import { labeledDefaultsInUse, str } from './answers';
import { buildContext, replacementCandidates, type EvalContext } from './context';
import { runChecks, type ChecksResult } from './checks';
import { computeTco } from './tco';
import { normalizeWeights, scoreAll, weightedPoints } from './scoring';
import { COST_CASES, OPTION_IDS, type Answers, type Confidence, type CostCase, type CriterionScore, type OptionId, type TcoResult, type Weights } from './types';

export interface Evaluation {
  targetId: string;
  ctx: EvalContext;
  checks: ChecksResult;
  tco: Record<OptionId, Record<CostCase, TcoResult>>;
  scores: Record<OptionId, Record<string, CriterionScore>>;
  points: Record<OptionId, number>;
  eligible: OptionId[];
}

export interface TargetSummary {
  targetId: string;
  name: string;
  replacePoints: number;
  hybridPoints: number;
  replaceEligible: boolean;
  hybridEligible: boolean;
  replaceTco: number;
  ruledOutBy: string[];
}

export interface Recommendation {
  answers: Answers;
  weights: Weights;
  evaluation: Evaluation;
  targets: TargetSummary[];
  ranking: OptionId[];
  winner: OptionId;
  runnerUp: OptionId | null;
  verdict: string;
  timing: 'go_now' | 'fix_first' | 'defer';
  confidence: Confidence;
  confidenceReasons: string[];
  whatWouldChange: string[];
  noViableOption: boolean;
  labeledDefaults: string[];
}

const LEVELS: Confidence[] = ['high', 'medium', 'low'];
const drop = (c: Confidence, n: number): Confidence => LEVELS[Math.min(2, LEVELS.indexOf(c) + n)];

export function optionName(o: OptionId, ev?: Evaluation): string {
  const v = optionDefs.find((x) => x.id === o)!.verdict;
  if (ev && (o === 'replace' || o === 'hybrid')) return `${v} (${ev.ctx.target.name})`;
  return v;
}

function tcoTotals(tco: Evaluation['tco'], c: CostCase): Record<OptionId, number> {
  return Object.fromEntries(OPTION_IDS.map((o) => [o, tco[o][c].total])) as Record<OptionId, number>;
}

export function evaluateTarget(answers: Answers, targetId: string, w: Weights): Evaluation {
  const ctx = buildContext(answers, targetId);
  const checks = runChecks(ctx);
  const tco = Object.fromEntries(
    OPTION_IDS.map((o) => [o, Object.fromEntries(COST_CASES.map((c) => [c, computeTco(ctx, o, c, { readinessContingencyPct: checks.contingencyPct })]))]),
  ) as Evaluation['tco'];
  const eligible = OPTION_IDS.filter((o) => checks.status[o].eligible);
  const scores = scoreAll(ctx, { tcoTotals: tcoTotals(tco, 'base'), eligible });
  const points = Object.fromEntries(OPTION_IDS.map((o) => [o, weightedPoints(scores[o], w)])) as Record<OptionId, number>;
  return { targetId, ctx, checks, tco, scores, points, eligible };
}

function rank(ev: Evaluation, pointsOverride?: Record<OptionId, number>): OptionId[] {
  const pts = pointsOverride ?? ev.points;
  const pool = ev.eligible.length ? ev.eligible : OPTION_IDS;
  return [...pool].sort((a, b) => pts[b] - pts[a]);
}

/** Points with the TCO criterion rescored from another cost case. */
function pointsForCase(ev: Evaluation, c: CostCase, w: Weights): Record<OptionId, number> {
  const s = scoreAll(ev.ctx, { tcoTotals: tcoTotals(ev.tco, c), eligible: ev.eligible });
  return Object.fromEntries(OPTION_IDS.map((o) => [o, weightedPoints(s[o], w)])) as Record<OptionId, number>;
}

export function recommend(answers: Answers, w: Weights = defaultWeights): Recommendation {
  const currentId = str(answers, 'current.vendor');
  const requested = str(answers, 'replace.target');
  const candidates = requested && requested !== 'auto' && requested !== currentId && vendors[requested] ? [requested] : replacementCandidates(currentId);
  const evals = candidates.map((t) => evaluateTarget(answers, t, w));
  const key = (ev: Evaluation) => {
    const elig = (['replace', 'hybrid'] as OptionId[]).filter((o) => ev.checks.status[o].eligible);
    const pool = elig.length ? elig : (['replace', 'hybrid'] as OptionId[]);
    return Math.max(...pool.map((o) => ev.points[o])) + (elig.length ? 1000 : 0);
  };
  const ev = evals.reduce((best, e) => (key(e) > key(best) ? e : best));
  const targets: TargetSummary[] = evals
    .map((e) => ({
      targetId: e.targetId,
      name: e.ctx.target.name,
      replacePoints: e.points.replace,
      hybridPoints: e.points.hybrid,
      replaceEligible: e.checks.status.replace.eligible,
      hybridEligible: e.checks.status.hybrid.eligible,
      replaceTco: e.tco.replace.base.total,
      ruledOutBy: e.checks.status.replace.ruledOutBy.map((r) => r.message),
    }))
    .sort((a, b) => b.replacePoints - a.replacePoints);

  const noViableOption = ev.eligible.length === 0;
  const ranking = rank(ev);
  const winner = ranking[0];
  const runnerUp = ranking[1] ?? null;
  const timing = ev.checks.status[winner].timing;

  // Confidence
  const confidenceReasons: string[] = [];
  let confidence: Confidence;
  if (runnerUp) {
    const margin = ev.points[winner] - ev.points[runnerUp];
    confidence = margin >= 8 ? 'high' : margin >= 4 ? 'medium' : 'low';
    confidenceReasons.push(`${optionName(winner, ev)} leads ${optionName(runnerUp, ev)} by ${margin.toFixed(1)} points out of 100.`);
  } else {
    confidence = 'high';
    confidenceReasons.push(noViableOption ? 'No option passed every gate.' : 'It is the only option that passed every gate.');
  }
  if (noViableOption) confidence = 'low';
  if (ev.checks.confidenceDrop > 0) {
    confidence = drop(confidence, Math.min(2, ev.checks.confidenceDrop));
    const weak = ev.checks.readiness.filter((r) => r.status !== 'pass').map((r) => r.name);
    confidenceReasons.push(`Lowered because readiness checks are partial or failed: ${weak.join('; ')}.`);
  }
  const flips: string[] = [];
  for (const c of ['low', 'high'] as CostCase[]) {
    const r = rank(ev, pointsForCase(ev, c, w));
    if (r[0] !== winner) flips.push(`In the ${c}-cost case, ${optionName(r[0], ev)} would rank first.`);
  }
  if (flips.length) {
    confidence = drop(confidence, 1);
    confidenceReasons.push('Lowered because the result changes across the TCO range.');
  }

  // What would change it
  const whatWouldChange: string[] = [...flips];
  if (runnerUp) {
    const n = normalizeWeights(w);
    const candidatesW = criteria
      .filter((c) => ev.scores[runnerUp][c.id].score > ev.scores[winner][c.id].score)
      .map((c) => {
        for (let target = Math.ceil(n[c.id]) + 1; target <= 90; target++) {
          const scale = (100 - target) / (100 - n[c.id]);
          const w2 = Object.fromEntries(Object.entries(n).map(([k, v]) => [k, k === c.id ? target : v * scale]));
          if (weightedPoints(ev.scores[runnerUp], w2) > weightedPoints(ev.scores[winner], w2)) return { c, from: n[c.id], to: target };
        }
        return null;
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => a.to - a.from - (b.to - b.from))
      .slice(0, 2);
    for (const x of candidatesW) whatWouldChange.push(`If "${x.c.name}" weighed ${x.to} instead of ${Math.round(x.from)}, ${optionName(runnerUp, ev)} would win.`);
  }
  for (const o of OPTION_IDS) {
    const st = ev.checks.status[o];
    if (!st.eligible && ev.points[o] > ev.points[winner]) {
      whatWouldChange.push(`${optionName(o, ev)} scores higher (${ev.points[o].toFixed(1)} vs ${ev.points[winner].toFixed(1)}) but is ruled out: ${st.ruledOutBy.map((r) => r.message).join(' ')}`);
    }
  }
  if (timing !== 'go_now') whatWouldChange.push(`Timing moves to Go now once these are resolved: ${[...new Set(ev.checks.status[winner].timingReasons)].join(' ')}`);

  return {
    answers,
    weights: w,
    evaluation: ev,
    targets,
    ranking,
    winner,
    runnerUp,
    verdict: optionName(winner, ev),
    timing,
    confidence,
    confidenceReasons,
    whatWouldChange,
    noViableOption,
    labeledDefaults: labeledDefaultsInUse(answers),
  };
}
