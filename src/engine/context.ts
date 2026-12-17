import { assumptions, vendors } from './data';
import { str, num } from './answers';
import type { Answers, OptionId, VendorProfile } from './types';
import type { CondContext } from './conditions';

export interface EvalContext extends CondContext {
  current: VendorProfile;
  target: VendorProfile;
  derived: {
    currentErpAffinity: boolean;
    targetErpAffinity: boolean;
    /** Months from today to a safe cutover on the target (selection + implementation + parallel run), base case. */
    migrationLeadMonths: number;
    renewalTooClose: boolean;
  };
}

/** Profiles that can be evaluated as a replacement for the current platform. */
export function replacementCandidates(currentId: string): string[] {
  return Object.values(vendors)
    .filter((v) => v.tier !== 'current_only' && v.id !== currentId)
    .map((v) => v.id);
}

export function buildContext(answers: Answers, targetId: string): EvalContext {
  const current = vendors[str(answers, 'current.vendor')];
  const target = vendors[targetId];
  if (!current) throw new Error(`Unknown current platform: ${answers['current.vendor']}`);
  if (!target) throw new Error(`Unknown target platform: ${targetId}`);
  const erp = str(answers, 'profile.erp');
  const p = assumptions.params;
  const migrationLeadMonths = p.selectionMonths.base + target.assessment.implementationMonths.base + p.parallelMonths.base;
  const derived = {
    currentErpAffinity: current.assessment.erpAffinity.includes(erp),
    targetErpAffinity: target.assessment.erpAffinity.includes(erp),
    migrationLeadMonths,
    renewalTooClose: num(answers, 'current.renewalMonths') < migrationLeadMonths,
  };
  return {
    answers,
    current,
    target,
    derived,
    refs: { current: current.assessment, target: target.assessment, derived },
  };
}

/** The platform an option runs its core on. */
export function platformFor(ctx: EvalContext, option: OptionId): VendorProfile {
  return option === 'keep' || option === 'build' ? ctx.current : ctx.target;
}

/** Condition context with option-specific refs (used by per-option gates). */
export function optionCondContext(ctx: EvalContext, option: OptionId): CondContext {
  return { answers: ctx.answers, refs: { ...ctx.refs, option: platformFor(ctx, option).assessment.capabilities } };
}
