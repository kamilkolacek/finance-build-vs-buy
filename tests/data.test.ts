import { describe, expect, it } from 'vitest';
import { allQuestions, buildability, build, criteria, gaps, pricing, samples, vendors, weights } from '../src/engine/data';
import { OPTION_IDS } from '../src/engine/types';

const gapIds = gaps.map((g) => g.id);
const qIds = new Set(allQuestions.map((q) => q.id));

describe('scoring data', () => {
  it('default weights total 100', () => {
    expect(Object.values(weights).reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('every weighted criterion is defined, with a rule for every option and a full rubric', () => {
    for (const id of Object.keys(weights)) {
      const c = criteria.find((x) => x.id === id);
      expect(c, id).toBeDefined();
      for (const o of OPTION_IDS) expect(c!.rules[o], `${id}.${o}`).toBeDefined();
      expect(Object.keys(c!.rubric)).toEqual(['1', '2', '3', '4', '5']);
    }
  });
  it('every condition refers to a real question', () => {
    const json = JSON.stringify([criteria]);
    for (const m of json.matchAll(/"q":"([^"]+)"/g)) expect(qIds.has(m[1]), m[1]).toBe(true);
  });
  it('buildability and build hours cover every gap', () => {
    for (const g of gapIds) {
      expect(buildability.gaps[g], g).toBeDefined();
      expect(build.gapBuildHours[g], g).toBeGreaterThan(0);
    }
  });
});

describe('vendor profiles', () => {
  for (const v of Object.values(vendors)) {
    it(`${v.id} rates every gap and has sourced, dated facts`, () => {
      for (const g of gapIds) {
        const s = v.assessment.capabilities[g];
        expect(s, `${v.id}.${g}`).toBeGreaterThanOrEqual(1);
        expect(s, `${v.id}.${g}`).toBeLessThanOrEqual(5);
      }
      expect(v.assessment.basis).toBe('judgment');
      for (const f of v.facts) {
        expect(f.source.url, f.id).toMatch(/^https:\/\//);
        expect(f.retrieved, f.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        if (f.source.published !== null) expect(f.source.published, f.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(['read', 'headline']).toContain(f.verification);
      }
      expect(pricing[v.id], `pricing for ${v.id}`).toBeDefined();
    });
  }
  it('in-depth and light profiles carry at least one fact', () => {
    for (const v of Object.values(vendors).filter((x) => x.tier !== 'current_only')) expect(v.facts.length, v.id).toBeGreaterThan(0);
  });
  it('pricing ranges run low ≤ base ≤ high', () => {
    for (const [id, p] of Object.entries(pricing))
      for (const k of ['plannerPerYear', 'viewerPerYear', 'platformFeePerYear'] as const) {
        expect(p[k].low, `${id}.${k}`).toBeLessThanOrEqual(p[k].base);
        expect(p[k].base, `${id}.${k}`).toBeLessThanOrEqual(p[k].high);
      }
  });
});

describe('intake', () => {
  it('sample answers only use known question ids', () => {
    for (const s of samples) for (const k of Object.keys(s.answers)) expect(qIds.has(k), `${s.id}: ${k}`).toBe(true);
  });
  it('the gap multi-select draws from the gap catalog', () => {
    expect(allQuestions.find((q) => q.id === 'gaps.selected')!.optionsFrom).toBe('gaps');
  });
});
