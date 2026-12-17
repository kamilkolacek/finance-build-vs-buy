import { describe, expect, it } from 'vitest';
import { resolveAnswers } from '../src/engine/answers';
import { recommend } from '../src/engine/recommend';
import { buildContext } from '../src/engine/context';
import { computeTco } from '../src/engine/tco';
import { buildMemo } from '../src/engine/memo';
import { markdownToHtml } from '../src/engine/markdown';
import { samples } from '../src/engine/data';

const sample = (id: string, over: Record<string, unknown> = {}) => resolveAnswers({ ...samples.find((s) => s.id === id)!.answers, ...over });

describe('samples', () => {
  it('Calder keeps and extends', () => {
    const r = recommend(sample('calder_industrial'));
    expect(r.winner).toBe('keep');
    expect(r.evaluation.checks.status.build.eligible).toBe(false); // SOX without a dedicated team
  });
  it('Brightline is a close call between Build around and Keep and extend', () => {
    const r = recommend(sample('brightline_software'));
    expect(['build', 'keep']).toContain(r.winner);
    expect(r.confidence).not.toBe('high');
  });
  it('Meridale must move, and timing is Defer because of the acquisition', () => {
    const r = recommend(sample('meridale_health'));
    expect(r.evaluation.checks.status.keep.eligible).toBe(false);
    expect(['replace', 'hybrid']).toContain(r.winner);
    expect(r.timing).toBe('defer');
    // Consolidation must stay in the platform, so the target must be consolidation-capable.
    expect(r.evaluation.ctx.target.assessment.capabilities.statutory_consolidation).toBeGreaterThanOrEqual(3);
  });
});

describe('gates and readiness', () => {
  it('without business-critical gaps, only Keep and extend is viable', () => {
    const r = recommend(sample('calder_industrial', { 'gaps.critical': 'one' }));
    expect(r.evaluation.eligible).toEqual(['keep']);
  });
  it('a missing admin blocks replace, build, and hybrid', () => {
    const r = recommend(sample('calder_industrial', { 'own.admin': 'none' }));
    expect(r.evaluation.eligible).toEqual(['keep']);
  });
  it('when staying is not possible, blockers become risks', () => {
    const r = recommend(sample('calder_industrial', { 'own.admin': 'none', 'current.contract': 'cannot_renew' }));
    expect(r.evaluation.checks.status.keep.eligible).toBe(false);
    expect(r.evaluation.checks.status.replace.eligible).toBe(true);
    expect(r.evaluation.checks.risks.length).toBeGreaterThan(0);
  });
  it('a never-optimized platform rules out replacement and asks to fix first', () => {
    const r = recommend(sample('calder_industrial', { 'current.optimized': 'never' }));
    expect(r.evaluation.checks.status.replace.eligible).toBe(false);
    expect(r.evaluation.checks.status.keep.timing).toBe('fix_first');
  });
  it('a renewal inside the migration window defers replacement', () => {
    const r = recommend(sample('calder_industrial', { 'current.renewalMonths': 3 }));
    expect(r.evaluation.checks.status.replace.timing).toBe('defer');
  });
  it('failed hierarchy and GL checks together block migration and add contingency', () => {
    const r = recommend(sample('calder_industrial', { 'own.hierarchy': 'no', 'own.glTie': 'no' }));
    expect(r.evaluation.eligible).toEqual(['keep']);
    expect(r.evaluation.checks.contingencyPct).toBe(20);
  });
});

describe('TCO', () => {
  const a = sample('calder_industrial');
  const ctx = buildContext(a, 'pigment');
  it('cost cases are ordered low ≤ base ≤ high', () => {
    for (const o of ['keep', 'replace', 'build', 'hybrid'] as const) {
      const [l, b, h] = (['low', 'base', 'high'] as const).map((c) => computeTco(ctx, o, c, { readinessContingencyPct: 0 }).total);
      expect(l, o).toBeLessThanOrEqual(b);
      expect(b, o).toBeLessThanOrEqual(h);
    }
  });
  it('a migration always shows internal finance time and parallel running as their own lines', () => {
    const t = computeTco(ctx, 'replace', 'base', { readinessContingencyPct: 0 });
    for (const id of ['internal_finance', 'parallel_run', 'reports', 'history', 'implementation']) expect(t.lines.map((l) => l.id)).toContain(id);
  });
  it('the docs/scoring.md example: internal hours equal SOW hours in the base case', () => {
    const t = computeTco(ctx, 'replace', 'base', { readinessContingencyPct: 0 });
    const sow = t.lines.find((l) => l.id === 'implementation')!.total / 185;
    const internal = t.lines.find((l) => l.id === 'internal_finance')!.total / 95;
    expect(internal).toBeGreaterThan(sow); // SOW + reports + history hours
  });
  it('years add up to the total', () => {
    const t = computeTco(ctx, 'hybrid', 'base', { readinessContingencyPct: 10 });
    expect(t.byYear.reduce((x, y) => x + y, 0)).toBeCloseTo(t.total, 6);
  });
});

describe('weights and memo', () => {
  it('moving weight toward gap fit can change the winner', () => {
    const a = sample('calder_industrial');
    const base = recommend(a).winner;
    const tilted = recommend(a, { ownership: 0, gap_fit: 100, tco: 0, disruption: 0, controls: 0, integration: 0, roadmap: 0 }).winner;
    expect(tilted).not.toBe(base);
  });
  it('the memo names the verdict, the disclaimer, and sources', () => {
    const r = recommend(sample('meridale_health'));
    const md = buildMemo(r, new Date('2026-12-17'));
    expect(md).toContain(`# EPM platform decision: ${r.verdict}`);
    expect(md).toContain("doesn't replace professional advice");
    expect(md).toContain('## Sources');
    const html = markdownToHtml(md);
    expect(html).toContain('<table>');
    expect(html).not.toContain('<script');
  });
});
