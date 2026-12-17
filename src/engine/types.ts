export type OptionId = 'keep' | 'replace' | 'build' | 'hybrid';
export const OPTION_IDS: OptionId[] = ['keep', 'replace', 'build', 'hybrid'];

export type CostCase = 'low' | 'base' | 'high';
export const COST_CASES: CostCase[] = ['low', 'base', 'high'];

export type AnswerValue = string | number | string[] | null;
export type Answers = Record<string, AnswerValue>;

export type Cond =
  | { always: true }
  | { never: true }
  | { all: Cond[] }
  | { any: Cond[] }
  | { not: Cond }
  | ({ q: string } & Test)
  | ({ ref: string } & Test);

export interface Test {
  is?: unknown;
  in?: unknown[];
  notIn?: unknown[];
  gte?: number;
  gt?: number;
  lte?: number;
  lt?: number;
  includesAny?: string[];
  countGte?: number;
}

export type Range = { low: number; base: number; high: number };

export interface Assessment {
  basis: string;
  assessedOn: string;
  capabilities: Record<string, number>;
  controls: number;
  integration: number;
  roadmap: number;
  talent: number;
  implementationMonths: Range;
  erpAffinity: string[];
  rationale: Record<string, string>;
}

export interface Fact {
  id: string;
  claim: string;
  source: { title: string; publisher: string; url: string; published: string | null };
  retrieved: string;
  verification: 'read' | 'headline';
  caveat?: string;
}

export interface VendorProfile {
  id: string;
  name: string;
  vendor: string;
  tier: 'in_depth' | 'light' | 'current_only';
  lastReviewed: string;
  summary: string;
  facts: Fact[];
  assessment: Assessment;
  strengths: string[];
  watchouts: string[];
}

export interface Weights {
  [criterionId: string]: number;
}

/** One adjustment applied while scoring, kept for traceability. */
export interface Step {
  reason: string;
  delta: number;
}

export interface CriterionScore {
  criterionId: string;
  base: number;
  baseReason: string;
  steps: Step[];
  score: number;
}

export interface TcoLine {
  id: string;
  label: string;
  kind: 'one_time' | 'recurring';
  basis: string;
  monthly: number[];
  total: number;
}

export interface TcoResult {
  option: OptionId;
  costCase: CostCase;
  lines: TcoLine[];
  byYear: number[];
  total: number;
  presentValue: number;
  timeline: { label: string; month: number }[];
  notes: string[];
}

export type Timing = 'go_now' | 'fix_first' | 'defer';
export type Confidence = 'high' | 'medium' | 'low';

export interface OptionStatus {
  option: OptionId;
  eligible: boolean;
  ruledOutBy: { id: string; message: string }[];
  timing: Timing;
  timingReasons: string[];
}

export interface CheckResult {
  id: string;
  name: string;
  status: 'pass' | 'partial' | 'fail';
  prerequisite?: string;
}
