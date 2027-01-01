# Design notes

The widgets port the interactive applets from Philip Stark's
[SticiGui](https://www.stat.berkeley.edu/~stark/SticiGui/) textbook to
[anywidget](https://anywidget.dev) ES modules for MyST Markdown sites. These notes
record how the repository works and the decisions behind it. Each widget's model
state and behavior are documented on its page in `docs/widgets/`.

The project began from a phased implementation plan, written for a coding agent, in
March 2026. That plan is in git history as `docs/plan.md`.

## Architecture

- Each widget is one ES module, `widgets/<name>/widget.mjs`, whose default export has
  `render({ model, el })`, which returns a cleanup function. esbuild bundles it, with its
  dependencies and CSS, into `widgets/<name>/dist/widget.mjs` (gitignored).
- MyST pages embed a bundle with the `{anywidget}` directive, passing the initial model
  state as JSON. There is no Python kernel: the widgets run entirely in the browser.
- The docs site, including the bundles, is built and deployed to
  GitHub Pages by `.github/workflows/deploy-docs.yml` on every push to `main`.
- Datasets come from [sticigui-data](https://github.com/sticigui/sticigui-data), the original
  `Java/Data` files served at `https://sticigui.github.io/sticigui-data/<name>.json`.
- D3 is imported by subpackage (`d3-scale`, `d3-selection`, ...). Distribution
  functions come from stdlib's per-function packages (`@stdlib/stats-base-dists-*`),
  wrapped by `src/math/stats-math.mjs`; summary statistics are plain JavaScript.
  stdlib's packages are CommonJS, so `scripts/build-all.mjs` marks them
  side-effect free; otherwise every widget would bundle every imported package.

### Model state

The widgets read their initial state with `model.get()`, and most record changes
with `model.set()`, but none calls `model.save_changes()` or listens with
`model.on()`, because in MyST nothing on the other side would receive or send
changes. Using the widgets from Python in Jupyter
would need both, and a decision about which values sync.

## Repository layout

```
css/input.css               Tailwind input and --widget-* theme colors
css/sticigui-tailwind.css   built, scoped CSS (committed; imported by widgets)
scripts/build-all.mjs       builds every widget with esbuild
scripts/scope-css.mjs       post-processes the Tailwind output (see Styling)
src/math/stats-math.mjs     distributions, mean/SD, correlation, regression
src/sim/prng.mjs            seeded PRNG (xoshiro128**)
src/data/datasets.mjs       built-in datasets (gravity, cities, CCV, GMAT)
src/utils/a11y.mjs          label linking, live regions, chart descriptions
src/utils/add-point.mjs     the Add point form (scatterplot, correlation)
src/utils/dark-mode.mjs     shared dark-mode sync
src/utils/fetchData.mjs     loads datasets from a URL
widgets/<name>/widget.mjs   one directory per widget
tests/                      vitest (jsdom) unit and widget tests
tests/html/                 standalone pages for checking widgets in a browser
docs/                       the MyST site
```

## Styling

Widgets are injected into pages that have their own CSS, so the widget CSS must not
leak out and the page's CSS should not leak in.

- Tailwind runs with `prefix: 'sg-'` (no collisions with the host's Tailwind),
  `preflight: false` (no global reset), and `important: '.sg-widget-root'`.
- Every widget's root element has the class `sg-widget-root`. Tailwind's `important`
  option produces `.sg-widget-root .sg-x`, which misses the root itself, so
  `scripts/scope-css.mjs` rewrites those selectors to
  `.sg-x:is(.sg-widget-root, .sg-widget-root *)`.
- `tailwind.config.js` excludes `widgets/*/dist/`: the bundles contain the previous
  CSS build, and scanning them would keep unused classes alive.
- SVG colors come from `--widget-*` CSS variables defined in `css/input.css`, read
  at draw time with `getCSSVar` from `src/utils/theme.mjs`. Its fallbacks (used when
  the stylesheet isn't loaded, as in the unit tests) mirror the light theme;
  `tests/utils/theme.test.mjs` keeps them in step.
- Bars, curves and intervals follow the original's hues: blue bars with a yellow
  highlight; green bars with a magenta highlight for a second histogram (restricted
  data, or samples drawn over a population); navy curves; green and magenta for
  intervals that cover or miss. Bars keep a dark outline, so a pale fill such as the
  yellow highlight still stands out on white; colors that sit side by side differ in
  lightness, not only hue. Faint shaded areas get an outline, and the Venn highlight
  is hatched.
- Scatterplot and correlation overlays use the original's hues (red point of averages,
  green regression line and added points, magenta SD line, gray SD lines, yellow graph
  of averages), in shades with at least 3:1 contrast against the background in both
  themes, as WCAG 1.4.11 asks for chart marks. `tests/utils/contrast.test.mjs` checks
  them; the original's own bright green line was 1.3:1 on white.

### Dark mode

MyST puts a `dark` or `light` class on `<html>`, from the reader's saved choice or
otherwise their system setting. `syncDarkMode()` in `src/utils/dark-mode.mjs` mirrors
it as a `dark` class on the widget root, falling back to the system setting on pages
with neither class, and calls the widget's redraw function when the theme changes so
SVG colors update. The Tailwind `dark:` variant is defined as an attribute selector
(`[class~="dark"]`) so that the `sg-` prefix isn't applied to it.

Other hosts mark themes differently (JupyterLab, for one, uses
`data-jp-theme-light` on `<body>`). They aren't supported, since the widgets target
MyST. A host-independent approach would be to check the background color behind the
widget.

## Accessibility

Every widget must work from the keyboard and with a screen reader. The helpers in
`src/utils/a11y.mjs` cover the common cases:

- `linkLabels(root)` connects each `<label>` to its control, with ids unique on the
  page, so two copies of a widget don't share them. Call it after building or
  rebuilding controls. Controls without a visible label (calculator keys, the
  histogram's restriction rows) get an `aria-label` instead.
- `announceChanges(el)` makes the element that shows results a polite live region,
  so a screen reader reads new results without moving focus.
- `describeChart(svg, text)` gives a chart `role="img"` and a text description,
  updated whenever the chart is redrawn.

Anything done with the mouse needs a keyboard way too. In venn, Tab reaches each
circle and the arrow keys move it (Shift for larger steps). In scatterplot and
correlation, the Add point form takes x and y in data units; in scatterplot's List
Data panel, each row has a checkbox that selects its point, and focusing it highlights
the point as hovering the row does. Venn's circles can also
be dragged on touch screens: they use pointer events, and a touch that starts on a
circle doesn't scroll the page.

## The textbook's parameters

The widgets are meant for a MyST version of the SticiGui textbook, whose pages call the original
`Java/sticigui.js` with parameter objects, such as `new Stici_SampleDist('id', { sampleSize: 5 })`.
`scripts/survey-textbook.mjs` lists every such call in a clone of pbstark/SticiGui (chapters, problem sets,
review pages and tool pages) in `docs/textbook-usage.md`, and writes their literal parameters to
`tests/fixtures/textbook-calls.json`.

- Each widget reads its settings under its own snake_case names and under the original's names, through
  `src/utils/settings.mjs`, so a page's parameters can be copied unchanged. Values take the original's
  spellings too, numbers and booleans may be strings, and choice lists match as the original did (a choice
  is offered when the string contains its name or label, so `"sum mean"` offers both).
- `tests/widgets/textbook-calls.test.mjs` mounts widgets with the real calls and checks what the original
  would have shown.

## Statistical conventions

Where the port had to choose, it follows the original SticiGui JavaScript, which is in
[pbstark/SticiGui](https://github.com/pbstark/SticiGui) at `Java/sticigui.js`.

- **SD divides by n** (`sd()` in the original) wherever a widget reports or uses the SD
  of a list: histogram and scatterplot statistics, the SD line and SD lines, the normal
  curves fitted to data, and the SD of sampled values in sampling-dist. So
  r = Σ(x−x̄)(y−ȳ) / (n·SDx·SDy). The one n−1 SD is the estimated standard error in
  confidence-intervals, as in the original.
- **The SD line** passes through the point of averages with slope ±SDy/SDx, its sign
  that of r.
- **Scatterplot** follows the original's Stici_Scatterplot: data from files, given x and y, or
  n generated points with correlation exactly r (the correlation widget is the scatterplot
  with r and n). It shows only r, as the original did, and hides it when a page says so;
  the point of averages is always shown; the graph of averages averages y in nine equal
  strips of x, plotted at their middles; the SD line and regression line span the points'
  range of x; the residual plot shows no SDs, SD line or regression line; added points are
  left out of r and the lines until the reader asks for them.
- **Histogram** follows the original's Stici_HistHiLite: data (equal bins spanning it,
  with an optional restriction on another variable), the binomial, or given counts and
  bin ends. Bars are on a density scale; the restricted histogram is the subset's own
  density on the same bins; the selected area prorates bins the range cuts; there is no
  vertical axis, as in the original. Binhist and norm-approx are the histogram with
  their tool pages' settings.
- **Distribution viewer** follows the original's Stici_NormHiLite: lower and upper
  endpoints, degrees of freedom for t and chi-square, the original's plotted ranges, and
  no vertical axis. A menu of distributions and the normal's mean and SD are the port's,
  off by default.
- **Calculators** follow the original's distCalc and statCalc: one sentence with the
  distributions a page lists, and a keypad laid out by the page's `keys`. Geometric and
  negative binomial X count draws, as in the textbook.
- **Confidence intervals** follow the original's Stici_Ci and its defaults (samples of
  2, one per click); the bound on the SE applies to any box of 0s and 1s.
- **Venn diagrams** follow the original's Stici_Venn and Stici_Venn3: events are
  rectangles with S's proportions and areas equal to their probabilities, and overlaps come
  only from dragging. Every event's probability is measured exactly by cutting S into cells
  at the rectangles' edges. `venn3` is the three-event widget.
- **Law of large numbers** follows the original's Stici_Lln.
- **Percentiles** are the textbook's (the original's `percentile()`): the smallest value
  with at least p% of the list at or below it.
- **Sampling-dist** follows the original's Stici_SampleDist: sum, mean, t, S² and
  chi-squared, with normal, Student t and chi-squared curves; the population and
  sample histograms share bins; the selected area prorates partly covered bins.
  **One deliberate difference, not to be undone for the sake of following the original:**
  the original splits the axis into equal bins whatever the statistic, which leaves gaps
  and spikes in the sum and mean of draws from a box, whose possible values are evenly
  spaced. Here each of those bins holds the same number of possible values. Nothing in the
  textbook describes the original's gaps for the sum or mean, and Chapter 19 compares this
  histogram with one whose bins are centered on whole numbers. Chi-squared keeps the
  original's bins: the chi-square chapter and SampleChi page tell readers to expect its
  gaps and spikes.
  The widget fixes the original's bugs: t is (M − μ)/(S/√n), centered at 0 (the original
  left out μ), with SE √(df/(df−2)); the normal-approximation area applies the
  finite population correction once (the original applied it twice); SE(S²) is
  √(μ₄/n − σ⁴(n−3)/(n(n−1))) for any population with independent draws (the
  original's √(2/(n−1))σ² holds only for a normal one). Without replacement E(S²)
  is σ²N/(N−1) and no SE(S²) or normal curve is offered.
- **Chi-square in sampling-dist**: the box values are category probabilities
  (normalized to sum to 1, non-positive values dropped), draws are made with
  replacement by those probabilities, only from the box, and the theoretical E and
  SE are k−1 and √(2(k−1)) for k categories.
- **Sampling without replacement** from a box applies the finite population
  correction √((N−n)/(N−1)) to the SE of the sample sum and mean.
- **Confidence intervals** are the sample mean ± a number of SEs, with the true,
  estimated or bounded SE, as in the original's Stici_Ci, not a confidence level with a
  t multiplier. Two of the original's bugs are not carried over: its true SE for the
  uniform population used the variance 1/12 in place of the SD √(1/12), and its bound
  on the SE could never be selected.

## Known limitations

- **Venn, 3 sets**: the circles are placed from the three pairwise intersections, so
  P(A∩B∩C) follows from the geometry. It shows the model's value until the first slider
  move or drag recomputes it, unless the starting values are impossible (see below).
- **Venn universe**: probabilities are scaled to the area πC², where C is the radius
  for probability 1, and S is drawn as the whole canvas, which is larger. The original
  SticiGui used rectangles whose areas were fractions of S; circles can't fill S that
  way. Instead, circles are kept close enough that each pair overlaps by at least
  P(X) + P(Y) − 1, and with three sets that A∪B∪C has area at most πC²: a dragged
  circle stops at that limit, and a circle grown with its slider draws all three in
  toward their center until they fit. Starting values that no sets could have (some
  region of the diagram below 0) are replaced by values from the picture.

## Development

```bash
npm install
npm test          # vitest
npm run build     # CSS, then every widget
```

GitHub Actions runs the tests and the build on every push and pull request
(`.github/workflows/test.yml`), and again before deploying the docs.
`tests/widgets/a11y.test.mjs` checks every widget for control names, chart
descriptions, live regions and unique ids.

`tests/widgets/screen-reader.test.mjs` reads each widget with Guidepup's
[Virtual Screen Reader](https://github.com/guidepup/virtual-screen-reader), which
derives speech from the accessibility tree: it checks that every control is announced
with a name, that charts are described, and that changes are announced. It is not a
real screen reader, so check with VoiceOver (Cmd-F5 on a Mac) after larger changes.

To check widgets in a browser, build, serve the repository root (for example
`python3 -m http.server`), and open the pages in `tests/html/`.

## References

- Original SticiGui: https://www.stat.berkeley.edu/~stark/SticiGui/
- SticiGui source: https://github.com/pbstark/SticiGui
- MyST anywidget example: https://github.com/jupyter-book/example-js-anywidget
- stdlib: https://stdlib.io
- xoshiro128**: https://prng.di.unimi.it/xoshiro128starstar.c
