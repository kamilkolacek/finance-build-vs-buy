import { assumptions, criteria, gaps, samples, sections, timingLabels, weights as defaultWeights } from './engine/data';
import { defaultAnswers, resolveAnswers } from './engine/answers';
import { optionName, recommend, type Recommendation } from './engine/recommend';
import { buildMemo } from './engine/memo';
import { markdownToHtml } from './engine/markdown';
import { normalizeWeights } from './engine/scoring';
import { fmt } from './engine/tco';
import { OPTION_IDS, type Answers, type CostCase, type OptionId, type Weights } from './engine/types';

// ---------- state (kept only in this browser's localStorage) ----------
const STORE = 'finance-build-vs-buy:v1';
type Step = 'intake' | 'checks' | 'scores' | 'tco' | 'memo';
interface State { answers: Answers; weights: Weights; step: Step; tcoCase: CostCase; tcoOption: OptionId | null }

function load(): State {
  try {
    const raw = localStorage.getItem(STORE);
    if (raw) {
      const s = JSON.parse(raw);
      return { answers: resolveAnswers(s.answers ?? {}), weights: { ...defaultWeights, ...(s.weights ?? {}) }, step: s.step ?? 'intake', tcoCase: 'base', tcoOption: null };
    }
  } catch { /* ignore corrupt storage */ }
  return { answers: defaultAnswers(), weights: { ...defaultWeights }, step: 'intake', tcoCase: 'base', tcoOption: null };
}
const state = load();
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify({ answers: state.answers, weights: state.weights, step: state.step }));
  } catch { /* storage unavailable: keep working in memory */ }
};
// In a sandboxed frame (an embedded preview), downloads and printing are blocked; offer Copy instead.
const embedded = (() => { try { return window.self !== window.top; } catch { return true; } })();

let result: Recommendation = recommend(state.answers, state.weights);
const recompute = () => { result = recommend(state.answers, state.weights); save(); renderSummary(); };

// ---------- helpers ----------
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;
const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (n: number) => `$${(n / 1_000_000).toFixed(2)}M`;
const timingLabel = (t: string) => timingLabels.find((x) => x.id === t)?.label ?? t;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const STEPS: { id: Step; label: string }[] = [
  { id: 'intake', label: 'Intake' },
  { id: 'checks', label: 'Readiness and gates' },
  { id: 'scores', label: 'Scoring' },
  { id: 'tco', label: '5-year TCO' },
  { id: 'memo', label: 'CFO memo' },
];

function go(step: Step) { state.step = step; save(); render(); window.scrollTo({ top: 0 }); }

// ---------- summary bar ----------
function renderSummary() {
  const r = result;
  $('#summary').innerHTML = `
    <span class="verdict">${esc(r.verdict)}</span>
    <span class="pill ${r.timing}">${timingLabel(r.timing)}</span>
    <span class="pill ${r.confidence}">${cap(r.confidence)} confidence</span>
    ${r.noViableOption ? '<span class="pill out">No option passed every gate</span>' : ''}`;
}

function renderSteps() {
  $('#steps').innerHTML = STEPS.map((s, i) => `<button data-step="${s.id}" ${state.step === s.id ? 'aria-current="step"' : ''}><span class="num">${i + 1}</span>${s.label}</button>`).join('');
  $('#steps').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => go(b.dataset.step as Step)));
}

// ---------- 1. intake ----------
function renderIntake(): string {
  const a = state.answers;
  const cards = sections.map((sec) => {
    const qs = sec.questions.map((q) => {
      const tag = q.labeledDefault && JSON.stringify(a[q.id]) === JSON.stringify(q.default) ? '<span class="tag" title="Synthetic default. Replace it with your own figure.">Default</span>' : '';
      const help = q.help ? `<span class="help">${esc(q.help)}</span>` : '';
      let control = '';
      if (q.type === 'single') {
        control = `<select id="${q.id}" data-q="${q.id}">${(q.options ?? []).map((o) => `<option value="${o.value}" ${a[q.id] === o.value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
      } else if (q.type === 'multi') {
        const opts = q.optionsFrom === 'gaps' ? gaps.map((g) => ({ value: g.id, label: g.label, ex: g.example })) : (q.options ?? []).map((o) => ({ ...o, ex: '' }));
        const sel = (a[q.id] as string[]) ?? [];
        control = `<div class="checks" role="group" aria-labelledby="l-${q.id}">${opts
          .map((o) => `<label><input type="checkbox" data-multi="${q.id}" value="${o.value}" ${sel.includes(o.value) ? 'checked' : ''}><span>${esc(o.label)}${o.ex ? `<span class="gap-ex">${esc(o.ex)}</span>` : ''}</span></label>`)
          .join('')}</div>`;
      } else {
        const v = a[q.id];
        control = `<input type="number" id="${q.id}" data-q="${q.id}" data-num="1" ${q.min !== undefined ? `min="${q.min}"` : ''} ${q.max !== undefined ? `max="${q.max}"` : ''} step="${q.step ?? (q.type === 'currency' ? 1000 : 1)}" value="${v === null || v === undefined ? '' : v}" placeholder="${q.id === 'current.annualCost' ? 'Leave blank to estimate' : ''}">`;
      }
      return `<div class="q"><label class="ql" id="l-${q.id}" for="${q.id}">${esc(q.label)}${tag}${help}</label><div>${control}</div></div>`;
    });
    return `<section class="card"><h2>${esc(sec.title)}</h2><p class="intro">${esc(sec.intro)}</p>${qs.join('')}</section>`;
  });
  return `
    <div class="toolbar">
      <label class="small muted" for="sample">Try a synthetic sample company:</label>
      <select id="sample" class="btn"><option value="">Choose…</option>${samples.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>
      <button class="btn" id="reset">Reset to defaults</button>
      <button class="btn primary" id="next">See the result</button>
    </div>
    <p class="small muted">Fields tagged <span class="tag" style="margin:0">Default</span> use synthetic, labeled defaults. Replace them with your own figures. Your answers are saved only in this browser.</p>
    ${cards.join('')}
    <div class="toolbar"><button class="btn primary" id="next2">See the result</button></div>`;
}

function bindIntake() {
  const view = $('#view');
  view.querySelectorAll<HTMLSelectElement | HTMLInputElement>('[data-q]').forEach((el) =>
    el.addEventListener('change', () => {
      const id = el.dataset.q!;
      state.answers[id] = el.dataset.num ? (el.value === '' ? null : Number(el.value)) : el.value;
      if (el.dataset.num && el.value === '' && id !== 'current.annualCost') state.answers[id] = resolveAnswers({})[id];
      recompute();
      const tag = el.closest('.q')?.querySelector('.tag');
      if (tag) tag.remove();
    }),
  );
  view.querySelectorAll<HTMLInputElement>('[data-multi]').forEach((el) =>
    el.addEventListener('change', () => {
      const id = el.dataset.multi!;
      state.answers[id] = [...view.querySelectorAll<HTMLInputElement>(`[data-multi="${id}"]:checked`)].map((x) => x.value);
      recompute();
    }),
  );
  $('#sample').addEventListener('change', (e) => {
    const s = samples.find((x) => x.id === (e.target as HTMLSelectElement).value);
    if (!s) return;
    state.answers = resolveAnswers(s.answers);
    recompute();
    render();
  });
  $('#reset').addEventListener('click', () => { state.answers = defaultAnswers(); state.weights = { ...defaultWeights }; recompute(); render(); });
  ['#next', '#next2'].forEach((s) => $(s).addEventListener('click', () => go('checks')));
}

// ---------- 2. readiness and gates ----------
function renderChecks(): string {
  const ev = result.evaluation;
  const c = ev.checks;
  const rows = OPTION_IDS.map((o) => {
    const st = c.status[o];
    return `<tr><td>${esc(optionName(o, ev))}</td><td>${st.eligible ? '<span class="pill pass">Viable</span>' : '<span class="pill out">Ruled out</span>'}</td><td><span class="pill ${st.timing}">${timingLabel(st.timing)}</span></td><td class="small">${esc([...st.ruledOutBy.map((r) => r.message), ...new Set(st.timingReasons)].join(' ') || '—')}</td></tr>`;
  }).join('');
  const targets = result.targets.map((t) => `<tr ${t.targetId === ev.targetId ? 'class="winner"' : ''}><td>${esc(t.name)}</td><td class="num">${t.replacePoints.toFixed(1)}</td><td class="num">${t.hybridPoints.toFixed(1)}</td><td class="num">${money(t.replaceTco)}</td><td class="small">${t.replaceEligible ? 'Viable' : esc(t.ruledOutBy.join(' '))}</td></tr>`).join('');
  return `
    <section class="card"><h2>Readiness</h2><p class="intro">These describe your company, not the options, so they're checked before scoring.</p>
      <table><tbody>${c.readiness.map((r) => `<tr><td><span class="pill ${r.status}">${cap(r.status)}</span></td><td>${esc(r.name)}${r.prerequisite ? `<div class="small muted">Prerequisite: ${esc(r.prerequisite)}</div>` : ''}</td></tr>`).join('')}</tbody></table>
      ${c.contingencyPct ? `<p class="small muted">Readiness gaps add ${c.contingencyPct}% contingency to one-time costs.</p>` : ''}
    </section>
    <section class="card"><h2>Gates</h2><p class="intro">Gates rule out options that aren't viable, or change when to act.</p>
      ${c.overrides.length ? `<ul class="list">${c.overrides.map((o) => `<li><strong>Override:</strong> ${esc(o.message)}</li>`).join('')}</ul>` : ''}
      ${c.firedGates.length ? `<ul class="list">${c.firedGates.map((g) => `<li><strong>${esc(g.name)}.</strong> ${esc(g.message)}</li>`).join('')}</ul>` : '<p class="muted small">No gates fired.</p>'}
      ${c.risks.length ? `<h3 class="small">Risks to manage</h3><ul class="list small">${c.risks.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    </section>
    <section class="card"><h2>Options after gates</h2>
      <table><thead><tr><th>Option</th><th>Status</th><th>Timing</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table>
    </section>
    <section class="card"><h2>Replacement candidates</h2><p class="intro">Every profiled platform is evaluated as a replacement; the strongest is carried into Replace and Hybrid.</p>
      <table><thead><tr><th>Platform</th><th class="num">Replace score</th><th class="num">Hybrid score</th><th class="num">5-yr TCO (base)</th><th>Status</th></tr></thead><tbody>${targets}</tbody></table>
    </section>`;
}

// ---------- 3. scoring ----------
function renderScores(): string {
  const ev = result.evaluation;
  const w = normalizeWeights(state.weights);
  const head = OPTION_IDS.map((o) => `<th class="num">${esc(optionName(o, ev))}${ev.checks.status[o].eligible ? '' : '<div class="small">(ruled out)</div>'}</th>`).join('');
  const rows = criteria.map((c) => `<tr><td>${esc(c.name)}<div class="small muted">${esc(c.question)}</div></td><td class="num">${Math.round(w[c.id])}</td>${OPTION_IDS.map((o) => `<td class="num">${ev.scores[o][c.id].score.toFixed(1)}</td>`).join('')}</tr>`).join('');
  const total = `<tr class="winner"><td><strong>Weighted score (of 100)</strong></td><td class="num">100</td>${OPTION_IDS.map((o) => `<td class="num"><strong>${ev.points[o].toFixed(1)}</strong></td>`).join('')}</tr>`;
  const sliders = criteria.map((c) => `<label for="w-${c.id}">${esc(c.name)}</label><input type="range" id="w-${c.id}" data-w="${c.id}" min="0" max="50" step="1" value="${state.weights[c.id]}"><span class="num" id="wv-${c.id}">${state.weights[c.id]}</span>`).join('');
  const traces = criteria.map((c) => `<details><summary>${esc(c.name)}</summary>
      <p class="small muted">${esc(c.description)}</p>
      ${OPTION_IDS.map((o) => {
        const s = ev.scores[o][c.id];
        return `<div class="trace"><strong>${esc(optionName(o, ev))}: ${s.score.toFixed(2)}</strong><br>Base ${s.base}: ${esc(s.baseReason)}${s.steps.map((st) => `<br><span class="delta ${st.delta >= 0 ? 'pos' : 'neg'}">${st.delta >= 0 ? '+' : ''}${st.delta}</span> ${esc(st.reason)}`).join('')}</div>`;
      }).join('')}
      <p class="small muted">Rubric: ${Object.entries(c.rubric).map(([k, v]) => `${k} = ${esc(v)}`).join(' · ')}</p>
    </details>`).join('');
  return `
    <section class="card"><h2>Scores</h2><p class="intro">Each option is scored 1–5 on each criterion by rules in data/scoring/criteria.json. Platform ratings are practitioner judgment, labeled as such.</p>
      <table><thead><tr><th>Criterion</th><th class="num">Weight</th>${head}</tr></thead><tbody>${rows}${total}</tbody></table>
    </section>
    <section class="card"><h2>Weights</h2><p class="intro">Adjust any weight. Weights are rescaled to total 100.</p>
      <div class="weights">${sliders}</div>
      <div class="toolbar" style="margin-top:14px"><button class="btn" id="resetw">Restore default weights</button></div>
    </section>
    <section class="card"><h2>How each score was reached</h2>${traces}</section>`;
}

function bindScores() {
  $('#view').querySelectorAll<HTMLInputElement>('[data-w]').forEach((el) => {
    el.addEventListener('input', () => { $(`#wv-${el.dataset.w}`).textContent = el.value; });
    el.addEventListener('change', () => { state.weights[el.dataset.w!] = Number(el.value); recompute(); render(); });
  });
  $('#resetw').addEventListener('click', () => { state.weights = { ...defaultWeights }; recompute(); render(); });
}

// ---------- 4. TCO ----------
function renderTco(): string {
  const ev = result.evaluation;
  const c = state.tcoCase;
  const sel = state.tcoOption ?? result.winner;
  const max = Math.max(...OPTION_IDS.map((o) => ev.tco[o].high.total));
  const bars = OPTION_IDS.map((o) => {
    const t = ev.tco[o];
    const out = !ev.checks.status[o].eligible;
    return `<div class="bar-row"><div>${esc(optionName(o, ev))}${out ? ' <span class="small muted">(ruled out)</span>' : ''}</div>
      <div class="bar-track" title="Low ${money(t.low.total)}, base ${money(t.base.total)}, high ${money(t.high.total)}"><div class="bar-fill ${out ? 'out' : ''}" style="width:${(t[c].total / max) * 100}%"></div><div class="bar-range" style="left:${(t.low.total / max) * 100}%;width:${((t.high.total - t.low.total) / max) * 100}%"></div></div>
      <div class="num"><strong>${money(t[c].total)}</strong></div></div>`;
  }).join('');
  const t = ev.tco[sel][c];
  const lines = t.lines.map((l) => `<tr><td>${esc(l.label)}<div class="small muted">${esc(l.basis)}</div></td><td>${l.kind === 'one_time' ? 'One-time' : 'Recurring'}</td>${[0, 1, 2, 3, 4].map((y) => `<td class="num">${fmt(l.monthly.slice(y * 12, y * 12 + 12).reduce((a, b) => a + b, 0))}</td>`).join('')}<td class="num"><strong>${fmt(l.total)}</strong></td></tr>`).join('');
  const p = assumptions.params;
  return `
    <section class="card"><h2>Five-year TCO by option</h2><p class="intro">Bars show the selected case; the dark line shows the low-to-high range.</p>
      <div class="toolbar"><div class="seg" role="group" aria-label="Cost case">${(['low', 'base', 'high'] as CostCase[]).map((k) => `<button data-case="${k}" aria-pressed="${k === c}">${cap(k)} cost</button>`).join('')}</div></div>
      <div class="bars">${bars}</div>
      <p class="small muted">Low/base/high vary internal finance hours (${p.internalHoursPctOfSow.low}/${p.internalHoursPctOfSow.base}/${p.internalHoursPctOfSow.high}% of SOW hours), reports beyond inventory (${p.reportGrowthPct.low}/${p.reportGrowthPct.base}/${p.reportGrowthPct.high}%), parallel running (${p.parallelMonths.low}/${p.parallelMonths.base}/${p.parallelMonths.high} months), implementation length, pricing, and run costs.</p>
    </section>
    <section class="card"><h2>Cost lines</h2>
      <div class="toolbar"><label class="small muted" for="tcoopt">Option:</label><select id="tcoopt" class="btn">${OPTION_IDS.map((o) => `<option value="${o}" ${o === sel ? 'selected' : ''}>${esc(optionName(o, ev))}</option>`).join('')}</select></div>
      <div style="overflow-x:auto"><table><thead><tr><th>Line</th><th>Type</th>${[1, 2, 3, 4, 5].map((y) => `<th class="num">Year ${y}</th>`).join('')}<th class="num">Total</th></tr></thead>
      <tbody>${lines}<tr class="winner"><td><strong>Total</strong></td><td></td>${t.byYear.map((v) => `<td class="num">${fmt(v)}</td>`).join('')}<td class="num"><strong>${fmt(t.total)}</strong></td></tr></tbody></table></div>
      <p class="small muted">Present value at ${assumptions.discountRatePct}%: ${fmt(t.presentValue)}.</p>
      ${t.timeline.length ? `<p class="small"><strong>Timeline:</strong> ${t.timeline.map((x) => `month ${x.month}: ${esc(x.label)}`).join(' · ')}</p>` : ''}
      ${t.notes.length ? `<ul class="list small">${t.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    </section>`;
}

function bindTco() {
  $('#view').querySelectorAll<HTMLButtonElement>('[data-case]').forEach((b) => b.addEventListener('click', () => { state.tcoCase = b.dataset.case as CostCase; render(); }));
  $('#tcoopt').addEventListener('change', (e) => { state.tcoOption = (e.target as HTMLSelectElement).value as OptionId; render(); });
}

// ---------- 5. memo ----------
function renderMemo(): string {
  const md = buildMemo(result);
  return `
    <div class="toolbar">
      <button class="btn primary" id="copy-md">Copy as Markdown</button>
      ${embedded ? '' : `<button class="btn" id="dl-md">Download Markdown</button>
      <button class="btn" id="dl-html">Download HTML</button>
      <button class="btn" id="print">Print or save as PDF</button>`}
      <span class="small muted" id="copy-status" aria-live="polite"></span>
    </div>
    <section class="card memo">${markdownToHtml(md)}</section>`;
}

function download(name: string, type: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function bindMemo() {
  const md = buildMemo(result);
  const stamp = new Date().toISOString().slice(0, 10);
  $('#copy-md').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(md);
      $('#copy-status').textContent = 'Copied.';
    } catch {
      $('#copy-status').textContent = 'Copy was blocked by the browser.';
    }
  });
  if (embedded) return;
  $('#dl-md').addEventListener('click', () => download(`epm-decision-memo-${stamp}.md`, 'text/markdown', md));
  $('#dl-html').addEventListener('click', () =>
    download(`epm-decision-memo-${stamp}.html`, 'text/html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>EPM decision memo</title><style>body{font-family:system-ui,sans-serif;max-width:860px;margin:40px auto;padding:0 20px;color:#1d2433;line-height:1.45}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border-bottom:1px solid #dde1e8;padding:6px 8px;text-align:left}td.num,th.num{text-align:right}h2{border-bottom:1px solid #dde1e8;padding-bottom:4px}blockquote{margin:0;padding:8px 14px;border-left:3px solid #a15c00;background:#fdf6ea}</style></head><body>${markdownToHtml(md)}</body></html>`),
  );
  $('#print').addEventListener('click', () => window.print());
}

// ---------- render ----------
function render() {
  renderSteps();
  renderSummary();
  const view = $('#view');
  switch (state.step) {
    case 'intake': view.innerHTML = renderIntake(); bindIntake(); break;
    case 'checks': view.innerHTML = renderChecks(); break;
    case 'scores': view.innerHTML = renderScores(); bindScores(); break;
    case 'tco': view.innerHTML = renderTco(); bindTco(); break;
    case 'memo': view.innerHTML = renderMemo(); bindMemo(); break;
  }
  if (state.step !== 'intake' && state.step !== 'memo') {
    const i = STEPS.findIndex((s) => s.id === state.step);
    view.insertAdjacentHTML('beforeend', `<div class="toolbar"><button class="btn primary" id="nextstep">Next: ${STEPS[i + 1].label}</button></div>`);
    $('#nextstep').addEventListener('click', () => go(STEPS[i + 1].id));
  }
}

render();
