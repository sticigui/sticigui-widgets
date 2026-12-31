# Handoff: using the widgets in a MyST SticiGui textbook

This note is for the session that converts Philip Stark's [SticiGui](https://www.stat.berkeley.edu/~stark/SticiGui/)
textbook to MyST. It says what the widget work produced, how to use it, and what is left for the conversion.

## What exists

- **The widgets:** [sticigui/sticigui-widgets](https://github.com/sticigui/sticigui-widgets), local clone
  `~/proj/sticigui-widgets`. Thirteen anywidget widgets, ported from the original `Java/sticigui.js` (not the older Java
  applets) and checked against how the textbook calls each tool. BSD 3-Clause.
- **A release:** [v0.1.0](https://github.com/sticigui/sticigui-widgets/releases/tag/v0.1.0). Its zip,
  `sticigui-widgets-v0.1.0.zip`, has one `<widget>/widget.mjs` per widget. Each bundle includes its CSS and follows the
  MyST site's light and dark themes; nothing else is needed.
- **The data:** [sticigui/sticigui-data](https://github.com/sticigui/sticigui-data), local clone
  `~/proj/sticigui/sticigui-data`. The original `Java/Data/*.json` files the textbook uses, unchanged, served at
  `https://sticigui.github.io/sticigui-data/<name>.json` with cross-origin access allowed. CC BY-NC-SA 4.0.
- **The original site:** a local clone at `~/proj/pbstark/SticiGui`: chapters in `SticiGui/Text` (order in
  `Text/toc.htm`), problem sets in `SticiGui/Problems`, review pages in `SticiGui/Review`, an exam in `SticiGui/Misc`,
  tool pages in `Java/Html`.
- **The usage survey:** [docs/textbook-usage.md](textbook-usage.md) lists every tool call in the site (231), the
  parameters each passes, the pages that call it, calls inside script-built HTML, and bugs in the pages.
  `node scripts/survey-textbook.mjs ~/proj/pbstark/SticiGui` regenerates it, and `tests/widgets/textbook-calls.test.mjs`
  mounts every call.

## Getting the widgets

Download a fixed version and copy the bundles into the textbook's repo:

```bash
gh release download v0.1.0 -R sticigui/sticigui-widgets
```

Then embed one with MyST's `anywidget` directive. The body is the widget's settings as JSON:

````markdown
```{anywidget} ../widgets/histogram/widget.mjs
{"n": 30, "p": 0.5, "hiLiteLo": 10.5, "hiLiteHi": 19.5, "showNormalButton": false}
```
````

## Which widget stands in for which tool

| Original call | Widget |
|---|---|
| `new Stici_Scatterplot(...)` | `scatterplot` |
| `new Stici_HistHiLite(...)` | `histogram` (it does data, binomial and given-count histograms, as the original did) |
| `new Stici_NormHiLite(...)` | `distribution-viewer` |
| `new Stici_SampleDist(...)` | `sampling-dist` |
| `new Stici_Ci(...)` | `confidence-intervals` |
| `new Stici_Venn(...)` | `venn` |
| `new Stici_Venn3(...)` | `venn3` |
| `new Stici_Lln(...)` | `lln` |
| `distCalc(...)` | `prob-calc` |
| `statCalc(...)` | `stats-calc` |

The other widgets (`binhist`, `norm-approx`, `correlation`) are presets of these for the widget docs; the textbook's
calls don't need them.

## Converting a call

- **Pass the original's settings unchanged.** Every widget reads the original's parameter names (`hiLiteLo`,
  `boxContents`, `showNormalButton`, ...) and spellings (`'chi-squared'`, `"sum mean"`), so a call's options object
  becomes the directive's JSON as it is. The widgets also accept their own snake_case names; each widget's page in
  `docs/widgets/` lists both.
- **Data files:** change `../../Java/Data/<name>.json` to `https://sticigui.github.io/sticigui-data/<name>.json`.
- **The element id** (the call's first argument) is not needed: the directive places the widget.
- **Where the port differs from the original:** each widget's page in `docs/widgets/` ends with its differences. They are
  fixes of the original's bugs (wrong formulas, off-by-one counts, controls that did nothing), so the textbook's text
  should now match what the widgets show; a page whose text described a bug's result would need its text checked.

## What the conversion has to decide or fix

- **Values the pages compute.** 60 of the 231 calls pass values that a page's script computes, often randomly on each
  load: data arrays (`x: data6[0]`), correlations, sample sizes, limits. MyST passes fixed JSON, so each needs a
  decision: fix representative values, or keep the randomness some other way. The survey shows them as expressions.
  They are on these pages:
  - Chapters: association, chiSquare, clt, computeR, confidenceIntervals, correlation, estimation, prob_percentile,
    regression, regressionDiagnostics, regressionErrors, testing, zTest.
  - Problem sets: correlationi, regressionErrorsi, regressioni, scatterplotsi.
  - Review: final1, mt4, selfFinal3, selfFinal4, selfFinal5, selfMt1.
  - Exam: Misc/final14.
- **Calls inside script-built HTML.** 11 calls sit in HTML that a script writes as a string, such as worked solutions
  shown on request (`testing.htm` has 8). The widgets need taking out of the strings; the survey's "Calls in built HTML"
  section lists them.
- **Bugs in the pages.** Two pages pass wrong settings; the survey's "Bugs in the pages" section gives the fixes
  (`prob_percentile.htm` and `percentageTests.htm`).
- **The textbook's own license.** The widgets are BSD 3-Clause and the data CC BY-NC-SA 4.0, both approved by Philip
  Stark. CC BY-NC-SA was his first choice and suits text, but the textbook's license hasn't been decided.

## Data notes

- **Published:** aveGmat, baseball98, ccv, cities, cities47, gmat, gravity, housing-1990, p6-1990, p60-1990: the ten
  the site uses. The data repo's README gives each one's contents, pages and source.
- **Not published:** cty, keladm, lomaPrieta, outlier_1, outlier_2 and p5-1990, which nothing uses. `keladm` looks like
  individual-level records (birth dates, race, court and offense codes); check with Philip Stark before ever
  publishing it.
- **A gap in Philip's data:** the fifth school in `aveGmat.json` has no undergraduate GPA; the widgets treat it as
  missing, as the original did.

## Working conventions

These held for the widget work and are the user's stated preferences:

- Short commit messages, and no Claude attribution in commits or pull requests.
- Work on a branch and commit locally; the user pushes, opens the pull request, merges and deletes the branch. Give
  copy-paste `gh` commands for those steps when asked.
- New repositories go in the [sticigui](https://github.com/sticigui) GitHub organization, with working copies in
  `~/proj/sticigui/`.
- Follow the original `sticigui.js`, fixing its bugs, and the way the textbook uses each tool; ignore the Java applets.
- A widget bug found during the conversion belongs in sticigui-widgets: fix it there, add a test, and cut a new release
  (bump `version` in `package.json`, merge, then tag `main` with `vX.Y.Z`; a workflow builds and attaches the zip).
