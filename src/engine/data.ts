// Loads every data file at build time. Nothing is fetched at runtime.
import weightsJson from '../../data/scoring/weights.json';
import optionsJson from '../../data/scoring/options.json';
import criteriaJson from '../../data/scoring/criteria.json';
import buildabilityJson from '../../data/scoring/buildability.json';
import readinessJson from '../../data/scoring/readiness.json';
import gatesJson from '../../data/scoring/gates.json';
import questionsJson from '../../data/intake/questions.json';
import gapsJson from '../../data/intake/gaps.json';
import samplesJson from '../../data/intake/sample-profiles.json';
import assumptionsJson from '../../data/tco/assumptions.json';
import pricingJson from '../../data/tco/vendor-pricing.json';
import implementationJson from '../../data/tco/implementation.json';
import buildJson from '../../data/tco/build.json';
import adaptive from '../../data/vendors/adaptive.json';
import anaplan from '../../data/vendors/anaplan.json';
import pigment from '../../data/vendors/pigment.json';
import oracleEpm from '../../data/vendors/oracle-epm.json';
import onestream from '../../data/vendors/onestream.json';
import sac from '../../data/vendors/sac.json';
import hyperion from '../../data/vendors/hyperion-onprem.json';
import spreadsheets from '../../data/vendors/spreadsheets.json';
import type { Cond, Range, VendorProfile } from './types';

export interface Rule {
  method:
    | { type: 'fixed'; value: number }
    | { type: 'lookup'; q: string; map: Record<string, number> }
    | { type: 'platformRating'; platform: 'current' | 'target'; rating: 'controls' | 'integration' | 'roadmap' | 'talent' }
    | { type: 'gapFit'; platform: 'current' | 'target'; withBuild: boolean }
    | { type: 'tcoRank' }
    | { type: 'mean'; of: string[] };
  adjustments: { when: Cond; delta: number; reason: string }[];
}

export interface Criterion {
  id: string;
  name: string;
  question: string;
  description: string;
  rubric: Record<string, string>;
  rules: Record<string, Rule>;
}

export interface Question {
  id: string;
  type: 'single' | 'multi' | 'number' | 'currency';
  label: string;
  help?: string;
  options?: { value: string; label: string }[];
  optionsFrom?: string;
  default: unknown;
  labeledDefault?: boolean;
  min?: number;
  max?: number;
  step?: number;
  feeds: string[];
}

export interface Section {
  id: string;
  title: string;
  intro: string;
  questions: Question[];
}

export interface Gap {
  id: string;
  label: string;
  example: string;
  addsProcess: string | null;
}

export interface Pricing {
  plannerPerYear: Range;
  viewerPerYear: Range;
  platformFeePerYear: Range;
  minimumAnnual: number;
  sowHoursFactor: number;
  plannersPerAdmin: number;
  currentOnly?: boolean;
  note: string;
}

export interface Param extends Range {
  unit: string;
  basis: string;
  note: string;
}

export interface ReadinessCheck {
  id: string;
  name: string;
  pass: Cond;
  partial: Cond;
  onFail: { blocks?: string[]; contingencyPct?: number; confidenceDrop?: number; prerequisite: string };
  onPartial?: { contingencyPct?: number; confidenceDrop?: number; prerequisite: string };
}

export interface Gate {
  id: string;
  name: string;
  when: Cond;
  ruleOut?: string[];
  timing?: Record<string, 'fix_first' | 'defer'>;
  perOption?: { ruleOutIf: Cond };
  overridable?: boolean;
  prerequisite?: string;
  message: string;
}

export const weights = weightsJson.weights as Record<string, number>;
export const options = optionsJson.options;
export const timingLabels = optionsJson.timing;
export const criteria = criteriaJson.criteria as unknown as Criterion[];
export const buildability = buildabilityJson as unknown as {
  noWarehousePenalty: number;
  assessedOn: string;
  gaps: Record<string, { score: number; note: string }>;
};
export const readiness = readinessJson as unknown as {
  checks: ReadinessCheck[];
  combined: { id: string; name: string; when: Cond; blocks: string[]; prerequisite: string }[];
};
export const gates = gatesJson as unknown as {
  overrides: { id: string; name: string; when: Cond; ruleOut: string[]; convertBlockersToRisks: boolean; message: string }[];
  gates: Gate[];
};
export const sections = questionsJson.sections as unknown as Section[];
export const gaps = gapsJson.gaps as Gap[];
export const samples = samplesJson.profiles as { id: string; name: string; story: string; answers: Record<string, unknown> }[];
export const assumptions = assumptionsJson as unknown as {
  horizonMonths: number;
  discountRatePct: number;
  params: Record<string, Param>;
  keepReworkPctOfFullSow: Record<string, number>;
};
export const pricing = pricingJson.platforms as unknown as Record<string, Pricing>;
export const implementation = implementationJson as unknown as {
  foundationHours: number;
  processHours: Record<string, number>;
  integrationHoursPerSource: number;
  hoursPerEntity: number;
  entityHoursCap: number;
  hoursPer100PlannersOver100: number;
};
export const build = buildJson as unknown as {
  gapBuildHours: Record<string, number>;
  foundationHoursByWarehouseFinance: Record<string, number>;
  noWarehouse: { setupOneTime: number; platformAnnual: number; note: string };
  internalShareByEngineering: Record<string, number>;
  engineerHoursPerYear: number;
  deliveryHoursPerMonth: number;
  buildInternalFinanceFactor: number;
  run: Record<string, Param>;
};

export const vendors: Record<string, VendorProfile> = Object.fromEntries(
  [adaptive, anaplan, pigment, oracleEpm, onestream, sac, hyperion, spreadsheets].map((v) => [v.id, v as unknown as VendorProfile]),
);

export const allQuestions: Question[] = sections.flatMap((s) => s.questions);
