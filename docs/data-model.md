# Data model

Everything the tool decides with lives in [`data/`](../data) as plain JSON, so
every number and rule can be read, checked, and changed without touching code.
The app loads these files at build time; nothing is fetched at runtime.

| Folder | What it holds |
|---|---|
| [`data/scoring/`](../data/scoring) | Weights, options and verdicts, criteria with the 1–5 rubric and scoring rules, buildability, readiness checks, gates |
| [`data/intake/`](../data/intake) | The guided questions, the gap catalog, and synthetic sample companies |
| [`data/tco/`](../data/tco) | Labeled TCO defaults, vendor pricing estimates, implementation hours, and build and run costs |
| [`data/vendors/`](../data/vendors) | Vendor profiles: sourced, dated facts kept apart from practitioner assessments |

## Labels

Every value carries a `basis`:

- **`practitioner`**: from [`scoring.md`](scoring.md) and implementation
  experience.
- **`estimate`**: synthetic but grounded in typical market ranges. Replace
  these with your own quotes.
- **`judgment`**: a 1–5 rating that reflects practitioner opinion, such as a
  vendor's controls rating.

Sourced vendor facts carry a URL, a publication date, a retrieval date, and how
they were verified. They are shown in the memo but never feed a score.

## Pipeline

1. **Readiness** (`readiness.json`): checks on ownership, hierarchy, and GL tie-out.
   Failures block options, lower confidence, add contingency, and become prerequisites.
2. **Gates** (`gates.json`): rule options out or set their timing. Overrides run
   first; when staying put isn't available, overridable blockers become risks.
3. **TCO** (`data/tco/*`): a month-by-month, 60-month model per option in low,
   base, and high cost cases.
4. **Scoring** (`criteria.json`, `weights.json`): each option gets 1–5 on each
   criterion; weighted points are out of 100.
5. **Verdict**: the highest-scoring viable option, with timing, confidence, and
   what would change it. Replace and Hybrid are evaluated against every
   profiled platform, and the strongest candidate is carried forward.

## Scoring rules

Each criterion has a rule per option:

```json
{ "method": { "type": "fixed", "value": 3 },
  "adjustments": [ { "when": { "q": "own.admin", "is": "none" }, "delta": -1, "reason": "No named admin" } ] }
```

Methods:

| Type | Meaning |
|---|---|
| `fixed` | A starting value |
| `lookup` | Maps an answer to a value, e.g. `own.engineering` → 1 / 2.5 / 4 |
| `platformRating` | A rating from the current or target platform's assessment (`controls`, `integration`, `roadmap`, `talent`) |
| `gapFit` | Average capability across the named gaps; with `withBuild`, each gap takes the better of the platform and the warehouse build |
| `tcoRank` | 5 for the cheapest viable option, minus 1 for every 12.5% above it |
| `mean` | Average of other options' scores on the same criterion |

Adjustments add their `delta` when the condition holds. The result is clamped
to 1–5, and every step is shown in the app.

## Condition language

| Form | True when |
|---|---|
| `{ "q": "id", "is": v }` | The answer equals `v` |
| `{ "q": "id", "in": [..] }` / `"notIn"` | The answer is (not) in the list |
| `{ "q": "id", "gte": n }` (also `gt`, `lte`, `lt`) | Numeric comparison |
| `{ "q": "id", "includesAny": [..] }` | A multi-select answer includes any listed value |
| `{ "q": "id", "countGte": n }` | A multi-select answer has at least `n` values |
| `{ "ref": "path", ... }` | Same tests against a derived value: `current.*`, `target.*` (assessments), `derived.*`, or `option.*` (the option's platform capabilities, in per-option gates) |
| `all`, `any`, `not`, `always`, `never` | Combinators |

`derived` values: `currentErpAffinity`, `targetErpAffinity`,
`migrationLeadMonths` (selection + implementation + parallel run, base case),
and `renewalTooClose` (renewal comes before that lead time).
