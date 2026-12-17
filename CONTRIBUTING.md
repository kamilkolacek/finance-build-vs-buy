# Contributing

Thanks for helping make EPM decisions more honest. Contributions are welcome,
especially corrections to vendor facts and better-grounded defaults.

## Ground rules

- **No AI-generated numbers.** Every number must trace to a user input, a
  labeled default in `data/`, or a sourced fact.
- **Source every vendor fact.** Add a URL, the source's publication date, the
  date you retrieved it, and whether you read the page or only its headline.
  See [`data/vendors/README.md`](data/vendors/README.md).
- **Label every default.** Use `basis: "practitioner"`, `"estimate"`, or
  `"judgment"`, and say what the number means.
- **Stay vendor-neutral.** No sponsorships, referral links, or marketing copy.
  Vendor employees are welcome to correct facts; please say so in the PR.
- **Keep it private.** The app must keep running fully in the browser, with no
  login, analytics, or network calls with user inputs.

## Working locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # data integrity and engine tests
npm run typecheck
npm run build      # static site in dist/
```

## Changing the model

- Scoring rules and the condition language are documented in
  [`docs/data-model.md`](docs/data-model.md).
- If you change a weight, rule, gate, or default, explain the reasoning in the
  PR and update [`docs/scoring.md`](docs/scoring.md) when the design changes.
- Add or update a test in `tests/` when behavior changes.

## Reporting issues

Open a GitHub issue. For a wrong vendor fact, include the corrected claim and
its source.
