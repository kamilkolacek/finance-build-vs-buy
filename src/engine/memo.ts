// Builds the CFO memo as Markdown from the recommendation. Deterministic text only.
import { allQuestions, criteria, gaps as gapCatalog, timingLabels } from './data';
import { list, num, str } from './answers';
import { optionName, type Recommendation } from './recommend';
import { normalizeWeights } from './scoring';
import { fmt } from './tco';
import { OPTION_IDS, type OptionId } from './types';

const label = (qid: string, value: string) => allQuestions.find((q) => q.id === qid)?.options?.find((o) => o.value === value)?.label ?? value;
const m = (n: number) => `$${(n / 1_000_000).toFixed(1)}M`;
const lowerFirst = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function buildMemo(r: Recommendation, today = new Date()): string {
  const ev = r.evaluation;
  const a = r.answers;
  const date = today.toISOString().slice(0, 10);
  const timing = timingLabels.find((t) => t.id === r.timing)!;
  const shown: OptionId[] = OPTION_IDS;
  const w = normalizeWeights(r.weights);
  const win = ev.scores[r.winner];
  const runner = r.runnerUp;
  const out: string[] = [];

  out.push(`# EPM platform decision: ${r.verdict}`);
  out.push(`*Prepared ${date} with finance-build-vs-buy. Every number below traces to an input or a labeled default; none is AI-generated.*`);

  out.push(`## Recommendation`);
  out.push(`**${r.verdict}.** Timing: **${timing.label}** (${timing.meaning.replace(/\.$/, '').toLowerCase()}). Confidence: **${cap(r.confidence)}**.`);
  if (r.noViableOption) out.push(`> No option passed every gate. The ranking below is shown for discussion only; resolve the blockers first.`);
  const drivers = criteria
    .filter((c) => runner && win[c.id].score > ev.scores[runner][c.id].score)
    .sort((x, y) => w[y.id] * (win[y.id].score - ev.scores[runner!][y.id].score) - w[x.id] * (win[x.id].score - ev.scores[runner!][x.id].score))
    .slice(0, 3);
  if (runner && drivers.length) {
    out.push(`It ranks first mainly on ${drivers.map((d) => lowerFirst(d.name)).join(', ')}, against ${optionName(runner, ev)} in second place.`);
  }
  out.push(r.confidenceReasons.map((x) => `- ${x}`).join('\n'));

  out.push(`## Situation`);
  out.push(
    `${label('profile.revenue', str(a, 'profile.revenue'))} revenue, ${lowerFirst(label('profile.industry', str(a, 'profile.industry')))}; ${lowerFirst(label('profile.public', str(a, 'profile.public')))}. ` +
      `${num(a, 'profile.planners')} planners and ${num(a, 'profile.viewers')} viewers across ${num(a, 'profile.entities')} entities, on ${ev.ctx.current.name} with ${label('profile.erp', str(a, 'profile.erp'))} as the ERP.`,
  );
  const named = list(a, 'gaps.selected').map((g) => gapCatalog.find((x) => x.id === g)?.label ?? g);
  out.push(named.length ? `Named gaps (${label('gaps.critical', str(a, 'gaps.critical')).toLowerCase()} business-critical):\n${named.map((g) => `- ${g}`).join('\n')}` : 'No gaps were named.');

  out.push(`## Options compared`);
  const optRows = [`| Option | Status | Timing | Score (of 100) | 5-year TCO, base | Low–high range |\n|---|---|---|---:|---:|---:|`];
  for (const o of shown) {
    const st = ev.checks.status[o];
    const t = ev.tco[o];
    optRows.push(`| ${optionName(o, ev)} | ${st.eligible ? 'Viable' : 'Ruled out'} | ${timingLabels.find((x) => x.id === st.timing)!.label} | ${ev.points[o].toFixed(1)} | ${m(t.base.total)} | ${m(t.low.total)}–${m(t.high.total)} |`);
  }
  out.push(optRows.join('\n'));
  const ruled = shown.filter((o) => !ev.checks.status[o].eligible);
  if (ruled.length) out.push(ruled.map((o) => `- **${optionName(o, ev)}** ruled out: ${ev.checks.status[o].ruledOutBy.map((x) => x.message).join(' ')}`).join('\n'));
  if (r.targets.length > 1) {
    out.push(`Replacement candidates compared (Replace score of 100 and base 5-year TCO): ${r.targets.map((t) => `${t.name} ${t.replacePoints.toFixed(1)}, ${m(t.replaceTco)}${t.replaceEligible ? '' : ' (ruled out)'}`).join('; ')}.`);
  }

  out.push(`## Scores by criterion`);
  const critRows = [`| Criterion | Weight | ${shown.map((o) => optionName(o)).join(' | ')} |\n|---|---:|${shown.map(() => '---:').join('|')}|`];
  for (const c of criteria) critRows.push(`| ${c.name} | ${Math.round(w[c.id])} | ${shown.map((o) => ev.scores[o][c.id].score.toFixed(1)).join(' | ')} |`);
  out.push(critRows.join('\n'));
  out.push(`Scores run from 1 to 5. Platform ratings are practitioner judgment, not sourced facts.`);

  out.push(`## Five-year TCO for ${optionName(r.winner, ev)}`);
  const t = ev.tco[r.winner].base;
  const costRows = [`| Cost line | Type | 5-year total |\n|---|---|---:|`];
  for (const l of t.lines) costRows.push(`| ${l.label} | ${l.kind === 'one_time' ? 'One-time' : 'Recurring'} | ${fmt(l.total)} |`);
  costRows.push(`| **Total** | | **${fmt(t.total)}** |`);
  out.push(costRows.join('\n'));
  out.push(`By year: ${t.byYear.map((v, i) => `Y${i + 1} ${m(v)}`).join(', ')}. Present value at 8%: ${m(t.presentValue)}.`);
  const internal = t.lines.find((l) => l.id === 'internal_finance');
  if (internal) out.push(`Internal finance time is ${fmt(internal.total)} of this total. It is real capacity, even though it is not in any SOW.`);
  if (t.notes.length) out.push(t.notes.map((n) => `- ${n}`).join('\n'));

  out.push(`## Readiness and gates`);
  out.push(ev.checks.readiness.map((c) => `- ${c.status === 'pass' ? 'Pass' : c.status === 'partial' ? 'Partial' : 'Fail'}: ${c.name}`).join('\n'));
  for (const o of ev.checks.overrides) out.push(`- Override: ${o.message}`);
  for (const g of ev.checks.firedGates) out.push(`- Gate: ${g.message}`);

  if (ev.checks.prerequisites.length) out.push(`## Prerequisites\n${ev.checks.prerequisites.map((p) => `- ${p}`).join('\n')}`);
  if (ev.checks.risks.length) out.push(`## Risks to manage\n${ev.checks.risks.map((p) => `- ${p}`).join('\n')}`);
  if (r.whatWouldChange.length) out.push(`## What would change this recommendation\n${r.whatWouldChange.map((p) => `- ${p}`).join('\n')}`);

  out.push(`## Assumptions`);
  const defaults = r.labeledDefaults.map((id) => allQuestions.find((q) => q.id === id)!.label);
  out.push(
    defaults.length
      ? `These inputs still use the tool's labeled defaults and should be replaced with your own figures:\n${defaults.map((d) => `- ${d}`).join('\n')}`
      : 'All labeled default inputs were replaced with your own figures.',
  );
  if (a['current.annualCost'] === null) out.push(`The current subscription is a labeled estimate because no cost was entered.`);
  out.push(`Vendor pricing, implementation hours, and build costs are labeled estimates from the tool's data files, not quotes.`);

  const platforms = [ev.ctx.current, ev.ctx.target];
  const facts = platforms.flatMap((p) => p.facts.map((f) => ({ p, f })));
  if (facts.length) {
    out.push(`## Sources`);
    out.push(facts.map(({ p, f }) => `- ${p.name}: ${f.claim} [${f.source.publisher}, ${f.source.published ?? 'undated'}](${f.source.url}), retrieved ${f.retrieved}.`).join('\n'));
  }

  out.push(`---\n*This memo supports a decision but doesn't replace professional advice. Product names are trademarks of their respective owners. The tool is not affiliated with or endorsed by any vendor.*`);
  return out.join('\n\n') + '\n';
}
