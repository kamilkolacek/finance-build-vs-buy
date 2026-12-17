# finance-build-vs-buy

**Should you keep, extend, replace, or build around your EPM platform?**

A free, private decision tool for enterprise finance leaders. Answer a guided
set of questions and get a recommendation, a 5-year TCO, and a CFO-ready memo.

> **Status: in development.** A first working version runs locally. Its data
> is synthetic but realistic and clearly labeled; vendor facts are sourced and
> dated. Expect weights and defaults to change as the tool is tested.

## Why this exists

Most large enterprises already own a planning platform, so the real question is
rarely just "build or buy?" AI has made a first version cheaper to build, but
maintenance, controls, security review, and long-term ownership still cost
money. This tool puts those costs side by side.

## The four verdicts

| Verdict | Meaning |
|---|---|
| **Keep and extend** | Get more from the platform you already own |
| **Replace** | Move to a different EPM platform |
| **Build around** | Add AI agents and apps on your data warehouse |
| **Hybrid** | Buy the core platform, build the layer on top |

Each recommendation will include a confidence level and what would change it.

"Build" here means agents and apps on a warehouse such as Snowflake or
Databricks, not a planning engine from scratch.

## How it will work

1. **Intake:** a guided set of questions about your environment
2. **Gates:** rule out options that aren't viable
3. **Scoring:** weighted criteria that you can adjust
4. **TCO:** a 5-year view, including switching costs
5. **Memo:** a downloadable summary for your CFO

### Default scoring weights

| Criterion | Weight |
|---|---|
| Ownership fit: can your team run this option? | 25 |
| Fit to the named gaps | 20 |
| 5-year TCO | 20 |
| Disruption, adoption, and time to value | 10 |
| Controls and auditability | 10 |
| Integration and data | 10 |
| Vendor roadmap and lock-in | 5 |
| **Total** | **100** |

## Planned v1 coverage

- **In-depth profiles:** Workday Adaptive Planning, Anaplan, Pigment
- **Lighter profiles, from public sources only:** Oracle EPM, OneStream,
  SAP Analytics Cloud

Close and accounting tools, dashboards, and ERP may follow.

## Design principles

- **Private:** calculations run in your browser. No login, and your inputs
  aren't sent anywhere.
- **Traceable:** no AI-generated numbers. Every calculation can be inspected.
- **Sourced:** every vendor fact carries a source and a date.
- **Honest about assumptions:** default costs are labeled, and you can replace
  them with your own quotes.
- **Vendor-neutral:** no sponsorships or referral fees.

Optional Claude skills are planned for vendor research, counterarguments, and
tailored memos. The web tool will work without them. If you use them, the
information you provide is processed by Claude.

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:5173 and try one of the synthetic sample companies.
`npm run build` produces a static site in `dist/` that can be hosted anywhere.

## Repository layout

| Path | Contents |
|---|---|
| [`data/`](data) | Scoring model, intake questions, TCO defaults, and vendor profiles, all as JSON ([data model](docs/data-model.md)) |
| [`docs/`](docs) | Scoring design and data model |
| [`src/engine/`](src/engine) | Readiness, gates, scoring, TCO, and memo logic |
| [`src/main.ts`](src/main.ts) | The in-browser app |
| [`tests/`](tests) | Data integrity and engine tests |

See [CONTRIBUTING.md](CONTRIBUTING.md) to suggest changes.

## Disclaimer

This tool supports a decision but doesn't replace professional advice. Product
names are trademarks of their respective owners. This project is not affiliated
with or endorsed by any vendor listed.

## Author

Kamil Kolacek, with 9+ years of implementing enterprise planning systems.
[LinkedIn](https://www.linkedin.com/in/kamil-kolacek)

## License

[MIT](LICENSE)
