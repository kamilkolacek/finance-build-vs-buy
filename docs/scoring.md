# Scoring design

> **Status: draft.** This describes how v1 is planned to reach a
> recommendation. Weights and defaults will change as the tool is tested.

The tool works in four stages: a readiness check, gates, weighted scoring, and
a 5-year TCO. Each result gets one of four verdicts and a timing label.

## Verdicts and timing

| Verdict | Meaning |
|---|---|
| **Keep and extend** | Get more from the platform you already own |
| **Replace** | Move to a different EPM platform |
| **Build around** | Add AI agents and apps on your data warehouse |
| **Hybrid** | Buy the core platform, build the layer on top |

Each verdict also gets a timing label:

- **Go now:** ready to proceed
- **Fix first:** proceed after named prerequisites are met
- **Defer:** revisit at a better time

Every recommendation includes a confidence level and what would change it.

## 1. Readiness check

Ownership, agreed definitions, and clean data describe the company rather than
the options, so they are checked before scoring instead of being scored.

| Check | If it fails |
|---|---|
| Named admin with protected time, plus a sponsor who settles scope disputes | Replace and build are blocked |
| One signed-off hierarchy and one definition per key metric | Lower confidence, added TCO contingency, listed as a prerequisite |
| Last closed period ties to the GL at the planning level without manual adjustments | Lower confidence, added TCO contingency, listed as a prerequisite |
| Both the hierarchy and GL checks fail | Replace and build are blocked |

## 2. Gates

| Gate | Result |
|---|---|
| Can't name 2–3 business-critical requirements the current tool can't meet | Keep and extend |
| Current platform was never properly optimized | Tune up or rebuild first |
| ERP change, reorg, acquisition, finance leadership turnover, or a go-live in budget season | Defer |
| Too close to renewal to migrate safely | Extend now, revisit next cycle |
| Option can't handle statutory consolidation or meet SOX requirements | That option is ruled out |

**Override:** if the vendor is ending support or the contract can't be
renewed, staying put isn't available. Failed checks then become risks to
manage rather than blockers.

## 3. Weighted criteria

Users can adjust every weight.

| Criterion | Default weight |
|---|---|
| Ownership fit: can your team run this option? | 25 |
| Fit to the named gaps | 20 |
| 5-year TCO | 20 |
| Disruption, adoption, and time to value | 10 |
| Controls and auditability | 10 |
| Integration and data | 10 |
| Vendor roadmap and lock-in | 5 |
| **Total** | **100** |

Ownership carries the most weight because a strong owner can usually fix data
and design problems, but the reverse is rarely true.

## 4. Five-year TCO

Beyond licenses and implementation fees, the model includes costs that
proposals often leave out:

- Rebuilding logic a platform provides out of the box (account logic, time
  and version handling, currency translation, rollups)
- Rebuilding reports and board packages
- Validating history: proving that old versions, restated hierarchies, and
  prior forecasts still tie out
- Parallel running: two licenses and two models maintained at once
- Ongoing model-builder skills the new platform may require
- **Internal finance time**, always shown as its own line

### Defaults

These are practitioner estimates, not benchmarks. Users can change all of
them, and the tool shows how the result moves across the range.

| Default | Low | Base | High |
|---|---|---|---|
| Internal finance hours, as % of SOW hours | 50% | 100% | 150% |
| Reports beyond the initial inventory | 25% | 50% | 100% |
| Parallel running | 1 month | 2 months | 4 months |

**Example:** on a 2,000-hour SOW with 40 known reports, the base case adds
2,000 internal finance hours and plans for 60 reports. At an illustrative
$100 per hour, that is $200,000 of finance time not shown in the SOW.

**Note:** a 2-month parallel run covers one or two monthly forecasts, not an
annual budget. When the parallel run is shorter than a full planning cycle,
the tool flags that the first annual budget on the new platform is untested.

## Sources

Points about platform migrations and implementation risk in this document
come from practitioner experience. They are labeled as judgment, not as
sourced vendor facts.
