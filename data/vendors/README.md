# Vendor profiles

Each profile has two parts that are kept strictly apart:

- **`facts`**: sourced, dated claims. Every fact has a source URL, the source's
  publication date (or `null` for living documentation), the date it was
  retrieved, and how it was verified (`read` means the page was read;
  `headline` means the claim rests on the source's title or headline). Facts
  are never invented, and none of them feed the scores directly.
- **`assessment`**: practitioner judgment as of `assessedOn`, labeled
  `basis: "judgment"`. These 1–5 ratings drive scoring. They are opinions, and
  the app labels them that way. Disagree? Open an issue or change them locally.

| Profile | Tier | Use |
|---|---|---|
| Workday Adaptive Planning | In depth | Current platform or replacement |
| Anaplan | In depth | Current platform or replacement |
| Pigment | In depth | Current platform or replacement |
| Oracle EPM Cloud | Light, public sources only | Current platform or replacement |
| OneStream | Light, public sources only | Current platform or replacement |
| SAP Analytics Cloud | Light, public sources only | Current platform or replacement |
| Oracle Hyperion (on-premises) | Current only | Current platform |
| Spreadsheets and point tools | Current only | Current platform |

Pricing defaults are not in these profiles. They are labeled estimates in
[`data/tco/vendor-pricing.json`](../tco/vendor-pricing.json).

To add a vendor, copy [`_template.json`](_template.json), keep every fact
sourced and dated, and rate every capability in
[`data/intake/gaps.json`](../intake/gaps.json).
