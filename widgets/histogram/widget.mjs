/**
 * Histogram Widget
 *
 * A histogram on a density scale, with a highlighted range whose area is
 * reported, and an optional normal curve. Follows SticiGui's
 * Stici_HistHiLite, which draws one of three kinds of histogram:
 *
 * - data from files or a table: `data` (a list of URLs of the original's
 *   JSON files, rows, a list of numbers, a URL, or named datasets) or `files`, with menus of
 *   datasets and variables, equal bins spanning the data, and, with
 *   `restrict`, a second histogram of the cases within limits on another
 *   variable;
 * - the binomial distribution: `n` and `p`, with controls for both;
 * - a given histogram: bin `counts` and bin `ends` (the bins may differ in
 *   width), with the normal curve's `mu` and `sd` if wanted.
 *
 * Model state (the original's name, where it had one, in parentheses):
 * - title
 * - variable: the variable to plot first (default the third field, as in
 *   the original)
 * - bins (bins): number of bins for data (default 10)
 * - bin_control (changeNumBins): let the reader change the number of bins
 *   (default true; never for the binomial or a given histogram)
 * - lo, hi (hiLiteLo, hiLiteHi): the range to highlight (default none)
 * - show_normal (showNormal): show the normal curve (default false)
 * - normal_control (showNormalButton): show its button (default true, but
 *   false for a given histogram unless set)
 * - list_data (listData), show_univariate_stats (showUnivariateStats): show
 *   the List Data and Univariate Stats buttons, for data (default true)
 * - restrict (restrict; `advanced` too): offer a restriction on another
 *   variable (default false); `restrictions`, a list whose first item
 *   ({variable, use_min, min, use_max, max}) sets it at first
 * - show_full, show_restricted: show the histograms of all the data and of
 *   the restricted data (default true)
 * - binomial_controls (binomialBars): show the n and p controls (default true)
 * - mu, sd (mu, sd): the normal curve for a given histogram (default the
 *   histogram's own mean and SD)
 *
 * Numbers and booleans may be given as strings.
 */

import { scaleLinear } from 'd3-scale';
import { fetchData, tableToRows } from '../../src/utils/fetchData.mjs';
import { mean, sd, normalPDF, normalCDF, binomialPMF, percentile } from '../../src/math/stats-math.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar, addCasing } from '../../src/utils/theme.mjs';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting } from '../../src/utils/settings.mjs';
import { createTextBar } from '../../src/utils/text-bar.mjs';
import styles from '../../css/sticigui-tailwind.css';

function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const LABEL_CLASS = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
const INPUT_CLASS = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
const BUTTON_CLASS = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-700 dark:sg-text-stone-200 sg-shadow-sm sg-cursor-pointer sg-transition-colors hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:ring-offset-2 dark:sg-focus:ring-offset-stone-950';

// As in the original
const MAX_N = 500;

/** Parse numbers from a list or a comma/space-separated string. */
function parseNumbers(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/[,\s]+/).filter(Boolean);
  return raw.map(Number);
}

const isComment = (field) => String(field).includes('//');
const uncomment = (v) => String(v ?? '').replace(/\//g, '');
const fix = (x, d) => (Number.isFinite(x) ? x.toFixed(d) : 'undefined');

/** Equal bins spanning the data, as the original's histMakeBins. */
export function equalBins(nBins, values) {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  // All values alike: a bin of width 1 around them
  if (lo === hi) { lo -= 0.5; hi += 0.5; }
  return Array.from({ length: nBins + 1 }, (_, i) => lo + i * (hi - lo) / nBins);
}

/**
 * Bar heights on a density scale: the fraction of the values in each bin,
 * per unit. Bins hold their left end; the last holds both ends.
 */
export function densities(ends, values) {
  const nBins = ends.length - 1;
  const counts = new Array(nBins).fill(0);
  for (const v of values) {
    if (v < ends[0] || v > ends[nBins]) continue;
    let k = 0;
    while (k < nBins - 1 && v >= ends[k + 1]) k++;
    counts[k]++;
  }
  return counts.map((c, k) => c / (values.length * (ends[k + 1] - ends[k])));
}

/** The area of the bars from lo to hi, prorating the bins they cut. */
export function areaBetween(lo, hi, ends, heights) {
  if (!(lo < hi)) return 0;
  let area = 0;
  for (let k = 0; k < heights.length; k++) {
    const overlap = Math.min(hi, ends[k + 1]) - Math.max(lo, ends[k]);
    if (overlap > 0) area += heights[k] * overlap;
  }
  return area;
}

/** The normal curve's area from lo to hi (never negative). */
const normalArea = (lo, hi, mu, sigma) =>
  (sigma > 0 ? Math.max(0, normalCDF((hi - mu) / sigma) - normalCDF((lo - mu) / sigma)) : 0);

/** A tick label: as few digits as show the value. */
const tickLabel = (t) => String(Number(t.toPrecision(10)));

export async function render({ model, el }) {
  injectStyles(el);

  const num = (names, fallback) => numberSetting(model, names, fallback);
  const bool = (names, fallback) => booleanSetting(model, names, fallback);

  // The kind of histogram, in the original's order of precedence
  const binomial = firstSet(model, ['n']) !== undefined || firstSet(model, ['p']) !== undefined;
  const given = !binomial && (firstSet(model, ['counts']) !== undefined || firstSet(model, ['ends']) !== undefined);
  const external = !binomial && !given;

  const title = firstSet(model, ['title']);
  const restrict = external && bool(['restrict', 'advanced'], false);
  const binControl = external && bool(['bin_control', 'changeNumBins'], true);
  const listData = external && bool(['list_data', 'listData'], true);
  const univariateStats = external && bool(['show_univariate_stats', 'showUnivariateStats'], true);
  const binomialControls = binomial && bool(['binomial_controls', 'binomialBars'], true);
  // For a given histogram the curve and its button are off unless asked for
  const normalControl = bool(['normal_control', 'showNormalButton'], !given);
  let showNormal = bool(['show_normal', 'showNormal'], false);
  let showFull = bool(['show_full'], true);
  let showRestricted = bool(['show_restricted'], true);
  let nBins = Math.max(1, Math.round(num(['bins'], 10)));
  const initialLo = num(['lo', 'hiLiteLo'], null);
  const initialHi = num(['hi', 'hiLiteHi'], null);

  // ---- Data ----

  let datasets = {};
  if (external) {
    let spec = firstSet(model, ['files', 'data']);
    // The original's `data` was a list of file URLs
    if (Array.isArray(spec) && spec.length > 0 && spec.every((s) => typeof s === 'string')) {
      spec = Object.fromEntries(spec.map((url) => [url.replace(/^.*[\\/]/, ''), url]));
    }
    const remote = typeof spec === 'string'
      || (spec && !Array.isArray(spec) && Object.values(spec).some((v) => typeof v === 'string'));
    try {
      datasets = remote ? await fetchData(spec)
        : Array.isArray(spec) ? { default: tableToRows(spec) }
          : Object.fromEntries(Object.entries(spec ?? {}).map(([k, v]) => [k, tableToRows(v)]));
    } catch (error) {
      console.error('[histogram] Error loading data:', error);
      el.textContent = `Error loading data: ${error.message}`;
      return () => {};
    }
  }
  // A plain list of numbers is one variable
  for (const [k, v] of Object.entries(datasets)) {
    if (Array.isArray(v) && v.length && v.every((x) => typeof x === 'number')) datasets[k] = v.map((x) => ({ value: x }));
  }
  const datasetNames = Object.keys(datasets);
  let currentDataset = datasetNames[0] ?? 'default';
  let rows = [];
  let fields = [];
  let variables = [];
  let variable = null;
  let values = [];

  let n = Math.max(1, Math.min(MAX_N, Math.round(num(['n'], 10))));
  let p = Math.max(0, Math.min(1, num(['p'], 0.5)));

  let givenCounts = [];
  let givenEnds = [];
  if (given) {
    givenCounts = parseNumbers(firstSet(model, ['counts']) ?? []);
    givenEnds = parseNumbers(firstSet(model, ['ends']) ?? []);
    if (givenEnds.length !== givenCounts.length + 1 || givenCounts.length === 0
      || givenEnds.some((e, i) => i > 0 && !(e > givenEnds[i - 1])) || givenCounts.some((c) => !(c >= 0))) {
      el.textContent = 'Invalid histogram: give one count per bin, and bin ends in increasing order (one more than the counts).';
      return () => {};
    }
  }

  // The histogram: bin ends, heights (density), and the normal curve's
  // mean and SD; and the same for the restricted data, if any
  let ends = [];
  let heights = [];
  let mu = 0;
  let sigma = 0;
  let restricted = null;

  // Restrictions, one state per variable, as in the original
  let restrictVariable = null;
  let restrictStates = {};

  // ---- Layout ----

  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  const cleanupDarkMode = syncDarkMode(el, () => renderChart());

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }

  const row = () => {
    const r = document.createElement('div');
    r.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-4 sg-items-center';
    return r;
  };
  const labelled = (text, control) => {
    const group = document.createElement('div');
    group.className = 'sg-flex sg-items-center sg-gap-2.5';
    const label = document.createElement('label');
    label.textContent = text;
    label.className = LABEL_CLASS;
    group.append(label, control);
    return group;
  };
  const selectEl = (testId) => {
    const s = document.createElement('select');
    s.className = INPUT_CLASS;
    s.setAttribute('data-testid', testId);
    return s;
  };
  const checkbox = (text, checked, testId, onChange) => {
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = checked;
    cb.className = 'sg-w-4 sg-h-4 sg-accent-blue-600 sg-cursor-pointer';
    cb.setAttribute('data-testid', testId);
    const label = document.createElement('label');
    label.className = `${LABEL_CLASS} sg-cursor-pointer sg-flex sg-items-center sg-gap-2.5`;
    label.append(cb, text);
    cb.addEventListener('change', () => onChange(cb.checked));
    return { label, cb };
  };
  const numberBox = (testId, name) => {
    const input = document.createElement('input');
    input.type = 'number';
    input.className = INPUT_CLASS;
    input.style.width = '7rem';
    input.setAttribute('data-testid', testId);
    input.setAttribute('aria-label', name);
    return input;
  };
  const button = (text, testId) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.className = BUTTON_CLASS;
    b.setAttribute('data-testid', testId);
    return b;
  };

  // Data and variable
  let datasetSelect = null;
  let variableSelect = null;
  if (external) {
    const top = row();
    if (datasetNames.length > 1) {
      datasetSelect = selectEl('dataset-select');
      for (const name of datasetNames) datasetSelect.add(new Option(name, name));
      top.appendChild(labelled('Data:', datasetSelect));
    }
    variableSelect = selectEl('variable-select');
    top.appendChild(labelled('Variable:', variableSelect));
    if (restrict) {
      top.appendChild(checkbox('Show original data', showFull, 'show-original-checkbox', (v) => {
        showFull = v;
        model.set('show_full', v);
        renderChart();
      }).label);
      top.appendChild(checkbox('Show restricted data', showRestricted, 'show-restricted-checkbox', (v) => {
        showRestricted = v;
        model.set('show_restricted', v);
        renderChart();
      }).label);
    }
    el.appendChild(top);
  }

  const chartContainer = document.createElement('div');
  chartContainer.style.width = '100%';
  chartContainer.style.height = '400px';
  chartContainer.setAttribute('data-testid', 'chart-container');
  el.appendChild(chartContainer);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  chartContainer.appendChild(svg);

  // The highlighted area, and the normal approximation to it
  const areaStats = document.createElement('div');
  areaStats.className = 'sg-my-3 sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  areaStats.setAttribute('data-testid', 'area-stats');
  // Keep the spaces between figures, as the original's non-breaking spaces did
  areaStats.style.whiteSpace = 'pre-wrap';
  announceChanges(areaStats);
  el.appendChild(areaStats);

  // Area from, to, and bins. For the binomial, the range moves between
  // half-integers, the bars' edges.
  const areaRow = row();
  const step = binomial ? 1 : 0.001;
  let lo = 0;
  let hi = 0;
  const fromBar = createTextBar({
    label: 'Area from:', name: 'Area from', testId: 'area-from', min: 0, max: 1, step, value: 0,
    onChange: (v) => { lo = v; model.set('lo', v); renderChart(); },
  });
  const toBar = createTextBar({
    label: 'to:', name: 'Area to', testId: 'area-to', min: 0, max: 1, step, value: 0,
    onChange: (v) => { hi = v; model.set('hi', v); renderChart(); },
  });
  areaRow.append(fromBar.group, toBar.group);
  let binsInput = null;
  if (binControl) {
    binsInput = numberBox('bins-input', 'Bins');
    binsInput.min = 1;
    binsInput.step = 1;
    binsInput.value = nBins;
    areaRow.appendChild(labelled('Bins:', binsInput));
  } else if (!binomial) {
    const binsText = document.createElement('span');
    binsText.className = LABEL_CLASS;
    binsText.textContent = `Bins: ${given ? givenCounts.length : nBins}`;
    binsText.setAttribute('data-testid', 'bins-text');
    areaRow.appendChild(binsText);
  }
  el.appendChild(areaRow);

  // Restriction to a range of another variable
  let restrictSelect = null;
  let lowerOn = null;
  let lowerBox = null;
  let upperOn = null;
  let upperBox = null;
  if (restrict) {
    const r = row();
    restrictSelect = selectEl('restrict-variable-select');
    r.appendChild(labelled('Restrict to', restrictSelect));
    lowerOn = checkbox('≥', false, 'restrict-lower-checkbox', () => updateRestriction());
    lowerBox = numberBox('restrict-lower-input', 'Lower limit');
    upperOn = checkbox('and ≤', false, 'restrict-upper-checkbox', () => updateRestriction());
    upperBox = numberBox('restrict-upper-input', 'Upper limit');
    const clear = button('Clear Restrictions', 'clear-restrictions-button');
    r.append(lowerOn.label, lowerBox, upperOn.label, upperBox, clear);
    lowerBox.addEventListener('change', () => updateRestriction());
    upperBox.addEventListener('change', () => updateRestriction());
    restrictSelect.addEventListener('change', () => {
      restrictVariable = restrictSelect.value;
      showRestrictionState();
      updateRestriction();
    });
    clear.addEventListener('click', () => {
      const range = columnRange(restrictVariable);
      restrictStates[restrictVariable] = { lowerOn: false, lower: range[0], upperOn: false, upper: range[1] };
      showRestrictionState();
      updateRestriction();
    });
    el.appendChild(r);
  }

  // n and p
  if (binomialControls) {
    const r = row();
    r.appendChild(createTextBar({
      label: 'n:', name: 'Number of trials', testId: 'n', min: 1, max: MAX_N, step: 1, value: n,
      onChange: (v) => { n = Math.round(v); model.set('n', n); computeBinomial(); setAreaBounds(); renderChart(); },
    }).group);
    r.appendChild(createTextBar({
      label: 'p:', name: 'Probability of success', testId: 'p', min: 0, max: 1, step: 0.001, value: p,
      onChange: (v) => { p = v; model.set('p', p); computeBinomial(); setAreaBounds(); renderChart(); },
    }).group);
    el.appendChild(r);
  }

  // List Data, Univariate Stats and the normal curve
  const extras = row();
  let listButton = null;
  if (listData) {
    listButton = button('List Data', 'list-data-button');
    extras.appendChild(listButton);
  }
  let statsButton = null;
  if (univariateStats) {
    statsButton = button('Univariate Stats', 'univariate-stats-button');
    extras.appendChild(statsButton);
  }
  let normalButton = null;
  if (normalControl) {
    normalButton = button('', 'normal-button');
    extras.appendChild(normalButton);
    normalButton.addEventListener('click', () => {
      showNormal = !showNormal;
      model.set('show_normal', showNormal);
      renderChart();
    });
  } else {
    // Without its button, the curve shows only if the page asks for it
  }
  if (extras.childElementCount) el.appendChild(extras);

  // n, mean and SD of the data (and of the restricted data)
  const info = document.createElement('div');
  info.className = 'sg-text-sm sg-text-slate-700 dark:sg-text-stone-300';
  info.setAttribute('data-testid', 'info');
  info.style.whiteSpace = 'pre-wrap';
  el.appendChild(info);

  const listPanel = document.createElement('div');
  listPanel.id = `sg-hist-list-${Math.random().toString(36).slice(2, 9)}`;
  listPanel.className = 'sg-mt-4 sg-border sg-border-slate-200 dark:sg-border-stone-700 sg-rounded-md';
  listPanel.style.maxHeight = '320px';
  listPanel.style.overflow = 'auto';
  listPanel.hidden = true;
  listPanel.setAttribute('data-testid', 'list-data-panel');
  el.appendChild(listPanel);
  if (listButton) {
    listButton.setAttribute('aria-expanded', 'false');
    listButton.setAttribute('aria-controls', listPanel.id);
  }

  // ---- Computing the histogram ----

  function column(field) {
    return rows.map((r) => parseFloat(r[field]));
  }
  function columnRange(field) {
    const v = column(field).filter(Number.isFinite);
    return v.length ? [Math.min(...v), Math.max(...v)] : [0, 0];
  }

  function loadDataset(name) {
    rows = datasets[name] || [];
    currentDataset = name;
    fields = rows.length ? Object.keys(rows[0]) : [];
    variables = fields.filter((f) => !isComment(f) && rows.some((r) => Number.isFinite(parseFloat(r[f]))));
    // The page's variable, else the current one, else the third field, as
    // in the original
    const initial = firstSet(model, ['variable']);
    variable = [variable, initial, fields[2]].find((v) => v != null && variables.includes(v)) ?? variables[0] ?? null;
    variableSelect.replaceChildren(...variables.map((v) => new Option(v, v)));
    variableSelect.value = variable ?? '';
    if (restrict) {
      // Each variable starts unrestricted, between its least and greatest
      // values; the restricting variable is the one after the plotted one
      restrictStates = {};
      for (const v of variables) {
        const [a, b] = columnRange(v);
        restrictStates[v] = { lowerOn: false, lower: a, upperOn: false, upper: b };
      }
      const first = [].concat(firstSet(model, ['restrictions']) ?? [])[0];
      if (first && variables.includes(first.variable)) {
        restrictVariable = first.variable;
        const st = restrictStates[restrictVariable];
        if (first.use_min && Number.isFinite(Number(first.min))) Object.assign(st, { lowerOn: true, lower: Number(first.min) });
        if (first.use_max && Number.isFinite(Number(first.max))) Object.assign(st, { upperOn: true, upper: Number(first.max) });
      } else {
        restrictVariable = variables[(variables.indexOf(variable) + 1) % variables.length] ?? null;
      }
      restrictSelect.replaceChildren(...variables.map((v) => new Option(v, v)));
      restrictSelect.value = restrictVariable ?? '';
      showRestrictionState();
    }
  }

  function showRestrictionState() {
    const st = restrictStates[restrictVariable];
    if (!st) return;
    lowerOn.cb.checked = st.lowerOn;
    lowerBox.value = st.lower;
    upperOn.cb.checked = st.upperOn;
    upperBox.value = st.upper;
  }

  function computeData() {
    values = column(variable).filter(Number.isFinite);
    if (values.length === 0) {
      ends = [];
      heights = [];
      return;
    }
    ends = equalBins(nBins, values);
    heights = densities(ends, values);
    mu = mean(values);
    sigma = sd(values);
    computeRestricted();
  }

  function computeRestricted() {
    restricted = null;
    if (!restrict || !restrictVariable) return;
    const st = restrictStates[restrictVariable];
    if (!st || (!st.lowerOn && !st.upperOn)) return;
    const subset = rows
      .filter((r) => {
        const v = parseFloat(r[restrictVariable]);
        return (!st.lowerOn || v >= st.lower) && (!st.upperOn || v <= st.upper);
      })
      .map((r) => parseFloat(r[variable]))
      .filter(Number.isFinite);
    if (subset.length === 0) return;
    restricted = { values: subset, heights: densities(ends, subset), mu: mean(subset), sigma: sd(subset) };
  }

  function updateRestriction() {
    const st = restrictStates[restrictVariable];
    st.lowerOn = lowerOn.cb.checked;
    st.upperOn = upperOn.cb.checked;
    const lower = Number(lowerBox.value);
    const upper = Number(upperBox.value);
    if (lowerBox.value.trim() !== '' && Number.isFinite(lower)) st.lower = lower;
    if (upperBox.value.trim() !== '' && Number.isFinite(upper)) st.upper = upper;
    computeRestricted();
    renderChart();
  }

  function computeBinomial() {
    ends = Array.from({ length: n + 2 }, (_, k) => k - 0.5);
    heights = Array.from({ length: n + 1 }, (_, k) => binomialPMF(k, n, p));
    mu = n * p;
    sigma = Math.sqrt(n * p * (1 - p));
  }

  function computeGiven() {
    ends = givenEnds;
    const total = givenCounts.reduce((a, b) => a + b, 0);
    heights = givenCounts.map((c, k) => (total > 0 ? c / (total * (ends[k + 1] - ends[k])) : 0));
    // The normal curve: the page's, else the histogram's own mean and SD,
    // taking each bin's cases at its middle. (The original used the mean
    // and SD of the two outer ends.)
    const mids = ends.slice(0, -1).map((e, k) => (e + ends[k + 1]) / 2);
    const fractions = givenCounts.map((c) => (total > 0 ? c / total : 0));
    const m = mids.reduce((s, x, k) => s + x * fractions[k], 0);
    const v = mids.reduce((s, x, k) => s + (x - m) ** 2 * fractions[k], 0);
    mu = num(['mu'], m);
    sigma = num(['sd'], Math.sqrt(v));
  }

  /** The area controls' range is the histogram's; set the page's range. */
  function setAreaBounds(reset) {
    if (ends.length === 0) return;
    const a = ends[0];
    const b = ends[ends.length - 1];
    fromBar.setRange(a, b);
    toBar.setRange(a, b);
    if (reset) {
      // Nothing highlighted unless the page says, as in the original
      lo = initialLo ?? a;
      hi = initialHi ?? a;
      fromBar.set(lo);
      toBar.set(hi);
    }
  }

  // ---- Drawing ----

  function renderChart() {
    svg.replaceChildren();
    updateText();
    if (ends.length === 0) {
      describeChart(svg, 'Histogram with no data.');
      return;
    }
    const rect = chartContainer.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 400;
    const margin = { top: 20, right: 20, bottom: 50, left: 20 };
    const x0 = ends[0];
    const x1 = ends[ends.length - 1];
    const xScale = scaleLinear().domain([x0, x1]).range([margin.left, width - margin.right]);

    const sets = [];
    if (showFull || !restricted) sets.push({ name: 'full', heights, mu, sigma });
    if (restricted && showRestricted) sets.push({ name: 'restricted', heights: restricted.heights, mu: restricted.mu, sigma: restricted.sigma });

    // The curves, sampled across the axis; the vertical scale fits them
    // whether or not they show, as in the original, so the bars stay put
    const curvePoints = (m, s) => Array.from({ length: 201 }, (_, i) => {
      const x = x0 + (i / 200) * (x1 - x0);
      return [x, s > 0 ? normalPDF(x, m, s) : 0];
    });
    const curves = sets.map((st) => ({ ...st, points: curvePoints(st.mu, st.sigma) }));
    const top = Math.max(
      ...sets.flatMap((st) => st.heights),
      ...curves.flatMap((c) => c.points.map(([, y]) => y)).filter(Number.isFinite),
    ) || 1;
    const yScale = scaleLinear().domain([0, top]).range([height - margin.bottom, margin.top]);

    const g = document.createElementNS(SVG_NS, 'g');
    const colors = {
      full: [getCSSVar('--widget-bar', el), getCSSVar('--widget-bar-highlight', el)],
      restricted: [getCSSVar('--widget-bar-second', el), getCSSVar('--widget-bar-second-highlight', el)],
    };
    const outline = getCSSVar('--widget-border-dark', el);
    const rectAt = (a, b, h, fill, testId, set) => {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', xScale(a));
      r.setAttribute('y', yScale(h));
      r.setAttribute('width', Math.max(0, xScale(b) - xScale(a)));
      r.setAttribute('height', Math.max(0, yScale(0) - yScale(h)));
      r.setAttribute('fill', fill);
      r.setAttribute('stroke', outline);
      r.setAttribute('stroke-width', '1');
      r.setAttribute('data-testid', testId);
      Object.assign(r.dataset, { lo: a, hi: b, height: h, set });
      g.appendChild(r);
    };
    // In each bin the taller bar goes behind, as in the original; the
    // highlight covers exactly the chosen range
    for (let k = 0; k < ends.length - 1; k++) {
      const a = ends[k];
      const b = ends[k + 1];
      const inBin = sets.map((st) => ({ name: st.name, h: st.heights[k] })).sort((u, v) => v.h - u.h);
      for (const { name, h } of inBin) {
        if (!(h > 0)) continue;
        rectAt(a, b, h, colors[name][0], 'bar', name);
        const ha = Math.max(a, lo);
        const hb = Math.min(b, hi);
        if (hb > ha) rectAt(ha, hb, h, colors[name][1], 'highlight-bar', name);
      }
    }

    if (showNormal) {
      const stroke = getCSSVar('--widget-curve', el);
      for (const c of curves) {
        if (!(c.sigma > 0)) continue;
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', c.points.map(([x, y], i) => `${i ? 'L' : 'M'}${xScale(x)},${yScale(y)}`).join(''));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', stroke);
        path.setAttribute('stroke-width', '2');
        if (c.name === 'restricted') path.setAttribute('stroke-dasharray', '6 3');
        path.setAttribute('data-testid', 'normal-curve');
        Object.assign(path.dataset, { set: c.name, mu: c.mu, sd: c.sigma });
        g.appendChild(path);
        addCasing(path, el);
      }
    }

    // The horizontal axis, from the first bin end to the last, as in the
    // original; there is no vertical axis
    const axisColor = outline;
    const text = getCSSVar('--widget-text-primary', el);
    const base = yScale(0);
    const axis = document.createElementNS(SVG_NS, 'line');
    for (const [k, v] of Object.entries({ x1: xScale(x0), x2: xScale(x1), y1: base, y2: base, stroke: axisColor })) {
      axis.setAttribute(k, v);
    }
    g.appendChild(axis);
    for (const t of xScale.ticks(10)) {
      const tick = document.createElementNS(SVG_NS, 'line');
      for (const [k, v] of Object.entries({ x1: xScale(t), x2: xScale(t), y1: base, y2: base + 5, stroke: axisColor })) {
        tick.setAttribute(k, v);
      }
      g.appendChild(tick);
      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', xScale(t));
      label.setAttribute('y', base + 18);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', text);
      label.setAttribute('font-size', '0.75rem');
      label.setAttribute('data-testid', 'x-tick');
      label.textContent = tickLabel(t);
      g.appendChild(label);
    }
    if (external && variable) {
      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', (xScale(x0) + xScale(x1)) / 2);
      label.setAttribute('y', base + 40);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', text);
      label.setAttribute('font-size', '0.875rem');
      label.setAttribute('data-testid', 'x-title');
      label.textContent = variable;
      g.appendChild(label);
    }
    svg.appendChild(g);
  }

  function updateText() {
    if (normalButton) {
      normalButton.textContent = showNormal ? 'Hide Normal Curve' : 'Show Normal Curve';
      normalButton.setAttribute('aria-pressed', String(showNormal));
    }
    if (ends.length === 0) {
      areaStats.textContent = '';
      info.textContent = external ? 'No data' : '';
      return;
    }
    const parts = [`Selected area: ${fix(100 * areaBetween(lo, hi, ends, heights), 2)}%`];
    if (showNormal) parts.push(`Normal approx: ${fix(100 * normalArea(lo, hi, mu, sigma), 2)}%`);
    if (restricted) {
      parts.push(`Subset data: ${fix(100 * areaBetween(lo, hi, ends, restricted.heights), 2)}%`);
      if (showNormal) parts.push(`Normal approx: ${fix(100 * normalArea(lo, hi, restricted.mu, restricted.sigma), 2)}%`);
    }
    areaStats.textContent = parts.join('   ');

    if (external) {
      let t = `n=${values.length}   Mean=${fix(mu, 3)}   SD=${fix(sigma, 3)}`;
      if (restricted) {
        t += `   Subset: n=${restricted.values.length}   Mean=${fix(restricted.mu, 3)}   SD=${fix(restricted.sigma, 3)}`;
      }
      info.textContent = t;
    } else if (binomial && !binomialControls) {
      info.textContent = `n=${n}   p=${p}`;
    } else {
      info.textContent = '';
    }
    info.hidden = info.textContent === '';

    const what = external ? `Histogram of ${values.length} values of ${variable} in ${ends.length - 1} bins`
      : binomial ? `Histogram of the binomial distribution with n = ${n} and p = ${p}`
        : `Histogram with ${ends.length - 1} bins from ${ends[0]} to ${ends[ends.length - 1]}`;
    describeChart(svg, `${what}${restricted ? ', with the restricted data' : ''}${showNormal ? ', and the normal curve' : ''}. ${areaStats.textContent}.`);
  }

  // ---- List Data and Univariate Stats ----

  function buildListPanel() {
    listPanel.replaceChildren();
    const table = document.createElement('table');
    table.className = 'sg-w-full sg-text-left sg-border-collapse sg-text-sm sg-text-slate-900 dark:sg-text-stone-100';
    const caption = document.createElement('caption');
    caption.className = 'sg-text-left sg-p-2 sg-text-slate-700 dark:sg-text-stone-300';
    caption.textContent = `Data: ${currentDataset}`;
    table.appendChild(caption);
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    for (const f of fields) {
      const th = document.createElement('th');
      th.className = 'sg-px-2 sg-py-1 sg-border-b sg-border-slate-200 dark:sg-border-stone-700 sg-bg-white dark:sg-bg-stone-900';
      th.style.position = 'sticky';
      th.style.top = '0';
      th.textContent = uncomment(f);
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.setAttribute('data-testid', 'list-data-row');
      for (const f of fields) {
        const td = document.createElement('td');
        td.className = 'sg-px-2 sg-py-1';
        td.textContent = isComment(f) ? uncomment(r[f]) : r[f];
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    listPanel.appendChild(table);
  }

  function toggleListPanel() {
    const open = listPanel.hidden;
    if (open) buildListPanel();
    listPanel.hidden = !open;
    listButton.setAttribute('aria-expanded', String(open));
  }

  function showStatsModal() {
    const wrapper = document.createElement('div');
    wrapper.className = 'sg-widget-root';
    const overlay = document.createElement('div');
    overlay.className = 'sg-fixed sg-inset-0 sg-bg-black/50 sg-flex sg-items-center sg-justify-center sg-z-50';
    overlay.setAttribute('data-testid', 'univariate-stats-modal');
    const content = document.createElement('div');
    content.className = 'sg-bg-white dark:sg-bg-stone-900 sg-p-6 sg-rounded-xl sg-shadow-xl sg-max-w-2xl sg-w-full sg-max-h-[90vh] sg-flex sg-flex-col';
    content.setAttribute('role', 'dialog');
    content.setAttribute('aria-label', `Univariate Statistics: ${currentDataset}`);
    const header = document.createElement('div');
    header.className = 'sg-flex sg-justify-between sg-items-center sg-mb-4';
    const heading = document.createElement('h3');
    heading.className = 'sg-m-0 sg-text-xl sg-font-semibold sg-text-slate-900 dark:sg-text-stone-100';
    heading.textContent = `Univariate Statistics: ${currentDataset}`;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'sg-text-2xl sg-cursor-pointer sg-bg-transparent sg-border-none sg-text-slate-500 hover:sg-text-slate-700 dark:sg-text-stone-400 dark:hover:sg-text-stone-200';
    close.innerHTML = '&times;';
    close.setAttribute('aria-label', 'Close');
    close.setAttribute('data-testid', 'modal-close-button');
    close.onclick = () => wrapper.remove();
    header.append(heading, close);
    content.appendChild(header);

    const scroller = document.createElement('div');
    scroller.style.overflowX = 'auto';
    const table = document.createElement('table');
    table.className = 'sg-w-full sg-text-left sg-border-collapse sg-text-sm sg-text-slate-900 dark:sg-text-stone-100';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    for (const c of ['Variable', 'Cases', 'Mean', 'SD', 'Min', 'LQ', 'Median', 'UQ', 'Max']) {
      const th = document.createElement('th');
      th.textContent = c;
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    for (const v of variables) {
      const vals = column(v).filter(Number.isFinite);
      if (!vals.length) continue;
      const tr = document.createElement('tr');
      const cells = [v, vals.length, ...[mean(vals), sd(vals), Math.min(...vals), percentile(vals, 25),
        percentile(vals, 50), percentile(vals, 75), Math.max(...vals)].map((x) => x.toFixed(2))];
      for (const c of cells) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    scroller.appendChild(table);
    content.appendChild(scroller);
    overlay.appendChild(content);
    overlay.onclick = (e) => { if (e.target === overlay) wrapper.remove(); };
    wrapper.appendChild(overlay);
    el.appendChild(wrapper);
  }

  // ---- Events ----

  function reloadData() {
    computeData();
    setAreaBounds(true);
    renderChart();
  }
  datasetSelect?.addEventListener('change', () => {
    loadDataset(datasetSelect.value);
    if (!listPanel.hidden) buildListPanel();
    reloadData();
  });
  variableSelect?.addEventListener('change', () => {
    variable = variableSelect.value;
    model.set('variable', variable);
    reloadData();
  });
  binsInput?.addEventListener('change', () => {
    const v = Math.round(Number(binsInput.value));
    if (!(v >= 1)) { binsInput.value = nBins; return; }
    nBins = v;
    model.set('bins', nBins);
    computeData();
    setAreaBounds(false);
    renderChart();
  });
  listButton?.addEventListener('click', toggleListPanel);
  statsButton?.addEventListener('click', showStatsModal);

  linkLabels(el);

  if (external) {
    loadDataset(currentDataset);
    computeData();
  } else if (binomial) {
    computeBinomial();
  } else {
    computeGiven();
  }
  // The binomial's area starts at -0.5 (nothing) unless the page says
  setAreaBounds(true);
  renderChart();

  // Redraw when the chart's width changes
  let lastWidth = chartContainer.clientWidth;
  const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    if (chartContainer.clientWidth !== lastWidth) {
      lastWidth = chartContainer.clientWidth;
      renderChart();
    }
  });
  resizeObserver?.observe(chartContainer);

  return () => {
    cleanupDarkMode();
    resizeObserver?.disconnect();
  };
}

export default { render };
