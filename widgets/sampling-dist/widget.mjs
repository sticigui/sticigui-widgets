/**
 * Sampling Distribution Widget
 *
 * Draws repeated samples from a population and plots the histogram of a
 * statistic of each sample. Follows SticiGui's Stici_SampleDist.
 *
 * Model state:
 * - statistic: "sum", "mean", "t", "variance" (S², dividing by n−1) or
 *   "chi_square" (default "sum")
 * - population: "box", "uniform" (on [0, 1]) or "normal" (mean 0, SD 1)
 *   (default "box"; `population_type` is accepted too)
 * - box: the box's tickets, as a list or a comma/space-separated string
 *   (default "0,1,2,3,4"; `population_values` is accepted too). For the
 *   chi-square statistic they are category probabilities, normalized to sum
 *   to 1.
 * - replace: sample from a box with replacement (default true;
 *   `with_replacement` is accepted too)
 * - curve: "none", "normal", "t" (Student t) or "chi_squared" (default "none")
 * - show_population: draw the population histogram (default true)
 * - lo, hi: the range to highlight (default none)
 * - sample_size (default 5), samples_per_click (default 1), bins (default
 *   100), seed
 * - statistics, sources, curves: "all" or a list of the choices to offer
 *   (default "all")
 * - replace_control: let the reader change `replace` (default false)
 * - population_control: show the button that hides the population histogram
 *   (default false)
 * - edit_box (default true), bin_controls (default true), curve_controls
 *   (default true), stat_labels: show the mean and SD of the sample values
 *   (default true)
 *
 * Each setting can also be given under the original's name, as a textbook
 * page passed it: variables, startWith (or startsWith), boxContents,
 * sampleSize, samplesToTake, hiLiteLo, hiLiteHi, showCurve, showBoxHist (or
 * showPopHist), boxHistControl, replaceControl, boxEditable, binControls,
 * curveControls, statLabels, toggleVar (show the statistic menu). Values take
 * the original's spellings too ("s-squared", "chi-squared", "sum mean").
 *
 * Changing the statistic keeps the samples (each sample's mean, S² and t are
 * kept), except to or from chi-square, whose samples are category counts.
 */

import { PRNG } from '../../src/sim/prng.mjs';
import { ticks } from 'd3-array';
import {
  normalPDF, normalCDF, normalCDFRange, tPDF, tCDFRange, chiSquarePDF, chiSquareCDFRange,
} from '../../src/math/stats-math.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar, addCasing } from '../../src/utils/theme.mjs';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting, findChoice, allowedChoices } from '../../src/utils/settings.mjs';
import styles from '../../css/sticigui-tailwind.css';

function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

// As in the original
const MAX_BINS = 100;
const MAX_SAMPLES = 10000;
const MAX_SAMPLE_SIZE = 500;

const STATISTICS = [
  { value: 'sum', label: 'Sample Sum' },
  { value: 'mean', label: 'Sample Mean' },
  { value: 't', label: 'Sample t' },
  { value: 'variance', label: 'Sample S-Squared', aliases: ['s-squared'] },
  { value: 'chi_square', label: 'Sample Chi-Squared', aliases: ['chi-squared', 'chi-square'] },
];
const SOURCES = [
  { value: 'box', label: 'Box' },
  { value: 'uniform', label: 'Uniform' },
  { value: 'normal', label: 'Normal' },
];
const CURVES = [
  { value: 'none', label: 'No Curve' },
  { value: 'normal', label: 'Normal Curve' },
  { value: 't', label: 'Student t Curve' },
  { value: 'chi_squared', label: 'Chi-Squared Curve', aliases: ['chi-squared', 'chi-square'] },
];
const CURVE_AREA_LABEL = { normal: 'Normal approx', t: 'Student t approx', chi_squared: 'Chi-squared approx' };
const STAT_NAME = { sum: 'sum', mean: 'mean', t: 't', variance: 'S-squared', chi_square: 'Chi-Squared' };
const STAT_DESCRIPTION = {
  sum: 'sample sum', mean: 'sample mean', t: 'sample t', variance: 'sample S-squared', chi_square: 'chi-squared statistic',
};

/**
 * The largest step d such that all the numbers differ by whole multiples of d,
 * or null if they're all equal or have more than six decimals.
 */
export function spacing(xs) {
  const scale = [1, 10, 100, 1e3, 1e4, 1e5, 1e6].find((m) => xs.every((x) => Math.abs(x * m - Math.round(x * m)) < 1e-6));
  if (!scale) return null;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const first = Math.round(xs[0] * scale);
  return xs.reduce((d, x) => gcd(d, Math.abs(Math.round(x * scale) - first)), 0) / scale || null;
}

/** Parse numbers from a list or a comma/space-separated string. */
function parseNumbers(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/[,\s]+/);
  return raw.map(Number).filter((x, i) => raw[i] !== '' && Number.isFinite(x));
}

const average = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const popSD = (xs) => { const m = average(xs); return Math.sqrt(average(xs.map((x) => (x - m) ** 2))); };
const fmt = (x) => (Number.isFinite(x) ? String(Number(x.toFixed(4))) : 'undefined');
const pct = (x) => `${(100 * x).toFixed(2)}%`;

export function render({ model, el }) {
  injectStyles(el);

  // Each setting under the port's name, then the original's (see the table
  // in docs/widgets/sampling-dist.md)
  const num = (names, fallback) => numberSetting(model, names, fallback);
  const bool = (names, fallback) => booleanSetting(model, names, fallback);

  const title = model.get('title');
  const statistics = allowedChoices(firstSet(model, ['statistics', 'variables']), STATISTICS);
  const sources = allowedChoices(firstSet(model, ['sources']), SOURCES);
  const curves = allowedChoices(firstSet(model, ['curves']), CURVES);
  const replaceControl = bool(['replace_control', 'replaceControl'], false);
  const populationControl = bool(['population_control', 'boxHistControl'], false);
  const editBox = bool(['edit_box', 'boxEditable'], true);
  const binControls = bool(['bin_controls', 'binControls'], true);
  const curveControls = bool(['curve_controls', 'curveControls'], true);
  const statLabels = bool(['stat_labels', 'statLabels'], true);
  const statisticControl = bool(['statistic_control', 'toggleVar'], true);

  // Textbook pages wrote startsWith for the original's startWith
  let statistic = (findChoice(firstSet(model, ['statistic', 'startWith', 'startsWith']), statistics) ?? statistics[0]).value;
  const boxSetting = firstSet(model, ['box', 'population_values', 'boxContents']);
  // The original's box could also say "Normal" or "Uniform"
  const namedPopulation = typeof boxSetting === 'string' ? findChoice(boxSetting, SOURCES) : undefined;
  let population = (findChoice(firstSet(model, ['population', 'population_type']), sources)
    ?? (namedPopulation && namedPopulation.value !== 'box' && sources.includes(namedPopulation) ? namedPopulation : sources[0])).value;
  let box = namedPopulation ? [] : parseNumbers(boxSetting ?? '0,1,2,3,4');
  if (box.length === 0) box = [0, 1, 2, 3, 4];
  let replace = bool(['replace', 'with_replacement'], true);
  // showCurve picks the curve that suits the statistic, as in the original
  const suitedCurve = { sum: 'normal', mean: 'normal', t: 't', variance: 'chi_squared', chi_square: 'chi_squared' };
  let curve = findChoice(firstSet(model, ['curve']), curves)?.value
    ?? (bool(['showCurve'], false) ? suitedCurve[statistic]
      : bool(['show_normal_overlay'], false) ? 'normal' : 'none');
  // Offered only some curves, the original selected the first
  if (!curves.some((c) => c.value === curve)) curve = curves[0].value;
  let showPopulation = bool(['show_population', 'showBoxHist', 'showPopHist'], true);
  let n = Math.round(num(['sample_size', 'sampleSize'], 5));
  let samplesPerClick = Math.max(1, Math.min(MAX_SAMPLES, Math.round(num(['samples_per_click', 'samplesToTake'], 1))));
  let numBins = Math.min(MAX_BINS, Math.max(1, Math.round(num(['bins'], MAX_BINS))));
  let lo = num(['lo', 'hiLiteLo'], null);
  let hi = num(['hi', 'hiLiteHi'], null);
  let seed = num(['seed'], 42);

  // The history: for chi-square, one statistic per sample; otherwise each
  // sample's mean, S² and t, from which every other statistic follows.
  let draws = [];
  let chiValues = [];

  // ---- Population and theory ---------------------------------------------

  const isChi = () => statistic === 'chi_square';

  // For chi-square the box holds category probabilities
  function categoryProbs() {
    const positive = box.filter((p) => p > 0);
    const total = positive.reduce((a, b) => a + b, 0);
    return positive.map((p) => p / total);
  }

  function truth() {
    if (population === 'normal') return { mean: 0, sd: 1, mu4: 3, size: Infinity, min: -4, max: 4 };
    if (population === 'uniform') return { mean: 0.5, sd: Math.sqrt(1 / 12), mu4: 1 / 80, size: Infinity, min: 0, max: 1 };
    const m = average(box);
    return {
      mean: m, sd: popSD(box), mu4: average(box.map((x) => (x - m) ** 4)),
      size: box.length, min: Math.min(...box), max: Math.max(...box),
    };
  }

  // Sampling without replacement applies only to a box, and not to chi-square
  const withoutReplacement = () => population === 'box' && !replace && !isChi();

  function sampleSizeLimits() {
    const min = statistic === 't' || statistic === 'variance' ? 2 : 1;
    const max = withoutReplacement() ? box.length : MAX_SAMPLE_SIZE;
    return { min, max: Math.max(min, max) };
  }

  // Expected value and SE of the statistic; null where there is none
  function theory() {
    const { mean, sd, mu4, size } = truth();
    const fpc = withoutReplacement() && size > 1 ? Math.sqrt((size - n) / (size - 1)) : 1;
    const df = n - 1;
    if (statistic === 'sum') return { ex: n * mean, se: fpc * sd * Math.sqrt(n) };
    if (statistic === 'mean') return { ex: mean, se: fpc * sd / Math.sqrt(n) };
    if (statistic === 't') {
      // t = (sample mean − population mean) / (S/√n), with n − 1 degrees of
      // freedom; its SD is √(df/(df − 2)) when df > 2
      return { ex: n > 2 ? 0 : null, se: df > 2 ? Math.sqrt(df / (df - 2)) : null, df };
    }
    if (statistic === 'variance') {
      if (withoutReplacement()) {
        // S² is unbiased for the box variance with divisor N − 1
        return { ex: sd * sd * size / (size - 1), se: null, df };
      }
      // Var(S²) = μ₄/n − σ⁴(n − 3)/(n(n − 1)) for independent draws
      const v = mu4 / n - sd ** 4 * (n - 3) / (n * (n - 1));
      return { ex: sd * sd, se: Math.sqrt(Math.max(0, v)), df };
    }
    const k = categoryProbs().length;
    return { ex: k - 1, se: Math.sqrt(2 * (k - 1)), df: k - 1 };
  }

  // The sample values of the current statistic
  function values() {
    if (isChi()) return chiValues;
    if (statistic === 'sum') return draws.map((d) => n * d.mean);
    if (statistic === 'mean') return draws.map((d) => d.mean);
    if (statistic === 'variance') return draws.map((d) => d.ssq);
    // t is undefined when a sample's S is 0
    return draws.map((d) => d.t).filter(Number.isFinite);
  }
  const sampleCount = () => (isChi() ? chiValues.length : draws.length);

  // The density of the chosen curve on the statistic's scale, or null
  function curveDensity() {
    const th = theory();
    if (curve === 'normal') {
      if (!(th.se > 0) || th.ex === null) return null;
      return (x) => normalPDF(x, th.ex, th.se);
    }
    if (curve === 't') return statistic === 't' ? (x) => tPDF(x, n - 1) : null;
    if (curve === 'chi_squared') {
      if (isChi()) return th.df > 0 ? (x) => (x > 0 ? chiSquarePDF(x, th.df) : 0) : null;
      if (statistic === 'variance') {
        const scale = chiScale();
        return (x) => (x > 0 ? scale * chiSquarePDF(scale * x, n - 1) : 0);
      }
    }
    return null;
  }

  // (n − 1)S²/σ² follows the chi-squared curve with n − 1 degrees of freedom
  // for a normal population
  function chiScale() {
    const { sd, size } = truth();
    const variance = withoutReplacement() ? sd * sd * size / (size - 1) : sd * sd;
    return (n - 1) / variance;
  }

  function curveArea(a, b) {
    const th = theory();
    if (curve === 'normal') return normalCDFRange(a, b, th.ex, th.se);
    if (curve === 't') return tCDFRange(a, b, n - 1);
    if (isChi()) return chiSquareCDFRange(Math.max(0, a), Math.max(0, b), th.df);
    const s = chiScale();
    return chiSquareCDFRange(Math.max(0, s * a), Math.max(0, s * b), n - 1);
  }

  const curveAvailable = (c) => {
    if (c === 'none') return true;
    const saved = curve;
    curve = c;
    const ok = curveDensity() !== null;
    curve = saved;
    return ok;
  };

  // ---- Sampling ------------------------------------------------------------

  function drawOne(prng) {
    if (population === 'normal') return prng.nextNormal(0, 1);
    if (population === 'uniform') return prng.nextFloat();
    return box[prng.nextInt(box.length)];
  }

  function takeSamples() {
    const count = Math.min(samplesPerClick, MAX_SAMPLES - sampleCount());
    const prng = new PRNG(seed);
    const { mean: mu } = truth();
    for (let s = 0; s < count; s++) {
      if (isChi()) {
        const probs = categoryProbs();
        const counts = new Array(probs.length).fill(0);
        for (let i = 0; i < n; i++) {
          const u = prng.nextFloat();
          let cum = 0, k = 0;
          for (; k < probs.length - 1; k++) { cum += probs[k]; if (u < cum) break; }
          counts[k]++;
        }
        chiValues.push(probs.reduce((c, p, k) => c + (counts[k] - n * p) ** 2 / (n * p), 0));
        continue;
      }
      let xs;
      if (withoutReplacement()) {
        const pool = [...box];
        xs = [];
        for (let i = 0; i < n; i++) xs.push(pool.splice(prng.nextInt(pool.length), 1)[0]);
      } else {
        xs = Array.from({ length: n }, () => drawOne(prng));
      }
      const m = average(xs);
      const ssq = n > 1 ? xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) : 0;
      const t = n > 1 && ssq > 0 ? (m - mu) / Math.sqrt(ssq / n) : NaN;
      draws.push({ mean: m, ssq, t });
    }
    seed++;
    model.set('seed', seed);
  }

  function clearSamples() {
    draws = [];
    chiValues = [];
  }

  // ---- Layout --------------------------------------------------------------

  const container = document.createElement('div');
  container.className = 'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors';
  // Follow the page's light/dark theme; redraw so SVG colors update.
  const cleanupDarkMode = syncDarkMode(container, () => renderChart());

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    titleEl.textContent = title;
    container.appendChild(titleEl);
  }

  const LABEL = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  const FIELD = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
  const BUTTON = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-700 dark:sg-text-stone-200 sg-shadow-sm sg-cursor-pointer sg-transition-colors hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:ring-offset-2 dark:sg-focus:ring-offset-stone-950';

  const row = () => {
    const r = document.createElement('div');
    r.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-4 sg-items-end';
    container.appendChild(r);
    return r;
  };

  function field(parent, labelText, control) {
    const wrapper = document.createElement('div');
    wrapper.className = 'sg-flex sg-flex-col sg-gap-1';
    const label = document.createElement('label');
    label.className = LABEL;
    label.textContent = labelText;
    control.className = FIELD;
    wrapper.append(label, control);
    parent.appendChild(wrapper);
    return wrapper;
  }

  function numberInput(value, min, max, step, testId) {
    const input = document.createElement('input');
    input.type = 'number';
    input.value = value ?? '';
    if (min !== undefined) input.min = min;
    if (max !== undefined) input.max = max;
    input.step = step;
    input.style.width = '100px';
    input.setAttribute('data-testid', testId);
    return input;
  }

  function select(options, value, testId) {
    const s = document.createElement('select');
    for (const o of options) {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      s.appendChild(opt);
    }
    s.value = value;
    s.setAttribute('data-testid', testId);
    return s;
  }

  function button(text, testId, ariaLabel) {
    const b = document.createElement('button');
    b.className = BUTTON;
    b.textContent = text;
    b.setAttribute('data-testid', testId);
    if (ariaLabel) b.setAttribute('aria-label', ariaLabel);
    return b;
  }

  // Row 1: what to sample
  const row1 = row();
  const statSelect = select(statistics, statistic, 'statistic-select');
  const statField = field(row1, 'Distribution of:', statSelect);
  if (statistics.length < 2 || !statisticControl) statField.style.display = 'none';
  const sourceSelect = select(sources, population, 'population-select');
  const sourceField = field(row1, 'Sample from:', sourceSelect);
  if (sources.length < 2) sourceField.style.display = 'none';

  const replaceGroup = document.createElement('div');
  replaceGroup.className = 'sg-flex sg-items-center sg-gap-2 sg-pb-2';
  const replaceCheck = document.createElement('input');
  replaceCheck.type = 'checkbox';
  replaceCheck.className = 'sg-w-4 sg-h-4 sg-accent-blue-600 sg-cursor-pointer';
  replaceCheck.setAttribute('data-testid', 'replace-checkbox');
  // The label wraps its checkbox, which keeps them linked
  const replaceLabel = document.createElement('label');
  replaceLabel.className = `${LABEL} sg-flex sg-items-center sg-gap-2`;
  replaceLabel.append(replaceCheck, 'With replacement');
  replaceGroup.append(replaceLabel);
  row1.appendChild(replaceGroup);

  const sampleButton = button('Take Sample', 'sample-button');
  const clearButton = button('Clear', 'clear-button', 'Clear all samples');
  row1.append(sampleButton, clearButton);

  // Row 2: the box
  const row2 = row();
  const boxInput = document.createElement('textarea');
  boxInput.rows = 2;
  boxInput.style.width = '100%';
  boxInput.style.fontFamily = 'monospace';
  boxInput.setAttribute('data-testid', 'box-input');
  const boxField = field(row2, 'Population:', boxInput);
  boxField.style.flex = '1';
  boxInput.className += ' sg-w-full';
  const boxLabel = boxField.querySelector('label');

  // Row 3: sample size, samples per click, bins
  const row3 = row();
  const nInput = numberInput(n, 1, MAX_SAMPLE_SIZE, 1, 'sample-size-input');
  field(row3, 'Sample size:', nInput);
  const spcInput = numberInput(samplesPerClick, 1, MAX_SAMPLES, 1, 'samples-per-click-input');
  field(row3, 'Take samples:', spcInput);
  const binInput = numberInput(numBins, 1, MAX_BINS, 1, 'bins-input');
  const binField = field(row3, 'Bins:', binInput);
  if (!binControls) binField.style.display = 'none';

  // Row 4: highlight range, curve, population histogram
  const row4 = row();
  const loInput = numberInput(lo, undefined, undefined, 'any', 'area-from-input');
  field(row4, 'Area from:', loInput);
  const hiInput = numberInput(hi, undefined, undefined, 'any', 'area-to-input');
  field(row4, 'to:', hiInput);
  const curveSelect = select(curves, curve, 'curve-select');
  const curveField = field(row4, 'Curve:', curveSelect);
  if (!curveControls) curveField.style.display = 'none';
  const populationButton = button('', 'population-histogram-button');
  if (!populationControl) populationButton.style.display = 'none';
  row4.appendChild(populationButton);

  // Statistics, in the original's terms
  const stats = document.createElement('div');
  stats.className = 'sg-mb-4 sg-text-sm sg-p-4 sg-rounded-lg sg-bg-slate-50 dark:sg-bg-stone-900';
  stats.style.display = 'grid';
  stats.style.gridTemplateColumns = 'repeat(auto-fit, minmax(160px, 1fr))';
  stats.style.gap = '0.75rem';
  const panel = (testId) => {
    const p = document.createElement('div');
    p.setAttribute('data-testid', testId);
    stats.appendChild(p);
    return p;
  };
  const populationStats = panel('population-stats');
  const theoryStats = panel('theoretical-stats');
  const valueStats = panel('empirical-stats');
  const areaStats = panel('area-stats');
  announceChanges(valueStats);
  announceChanges(areaStats);
  container.appendChild(stats);

  const chartContainer = document.createElement('div');
  chartContainer.style.width = '100%';
  chartContainer.style.height = '400px';
  chartContainer.style.border = '1px solid var(--widget-border-light)';
  chartContainer.style.borderRadius = '4px';
  chartContainer.style.background = 'var(--widget-bg-primary)';
  chartContainer.setAttribute('data-testid', 'chart-container');
  container.appendChild(chartContainer);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  chartContainer.appendChild(svg);

  linkLabels(container);
  el.appendChild(container);

  // ---- Controls ------------------------------------------------------------

  function showBox() {
    if (isChi()) {
      const probs = categoryProbs();
      return probs.map((p) => String(Number(p.toFixed(4)))).join(', ');
    }
    return box.map((x) => String(Number(x.toFixed(4)))).join(', ');
  }

  function syncControls() {
    statSelect.value = statistic;
    sourceSelect.value = population;
    // Chi-square samples category counts from the box
    for (const opt of sourceSelect.options) opt.disabled = isChi() && opt.value !== 'box';
    const replaceApplies = population === 'box' && !isChi();
    replaceCheck.checked = replaceApplies ? replace : true;
    replaceCheck.disabled = !replaceControl || !replaceApplies;
    boxField.style.display = population === 'box' ? '' : 'none';
    boxLabel.textContent = isChi() ? 'Category probabilities:' : 'Population:';
    boxInput.readOnly = !editBox;
    boxInput.value = showBox();
    boxInput.setAttribute('aria-label', isChi()
      ? 'Category probabilities, separated by commas or spaces'
      : 'Box tickets, separated by commas or spaces');
    boxInput.removeAttribute('aria-invalid');
    const { min, max } = sampleSizeLimits();
    nInput.min = min;
    nInput.max = max;
    nInput.value = n;
    for (const opt of curveSelect.options) opt.disabled = !curveAvailable(opt.value);
    curveSelect.value = curve;
    populationButton.textContent = showPopulation ? 'No Population Histogram' : 'Population Histogram';
    populationButton.setAttribute('aria-pressed', String(showPopulation));
    sampleButton.disabled = sampleCount() >= MAX_SAMPLES;
    sampleButton.setAttribute('aria-label', `Take Sample: ${samplesPerClick} sample${samplesPerClick === 1 ? '' : 's'} of size ${n}`);
  }

  // Keep the sample size, and the curve, valid for the current choices;
  // samples of another size can't share the histogram.
  function settle() {
    if (isChi() && population !== 'box') {
      population = 'box';
      model.set('population', population);
    }
    const { min, max } = sampleSizeLimits();
    const clamped = Math.min(max, Math.max(min, n));
    if (clamped !== n) {
      n = clamped;
      model.set('sample_size', n);
      clearSamples();
    }
    if (!curveAvailable(curve)) {
      curve = 'none';
      model.set('curve', curve);
    }
  }

  // ---- Chart ---------------------------------------------------------------

  // The x range: the statistic's likely range, the population's if it is
  // drawn, and every sample value
  function xLimits(vals, drawPopulation) {
    const th = theory();
    const pop = truth();
    let a, b;
    if (statistic === 'variance') {
      a = 0;
      b = th.se !== null ? th.ex + 4 * th.se : 3 * Math.max(pop.mean - pop.min, pop.max - pop.mean) ** 2 / Math.sqrt(n);
    } else if (isChi()) {
      a = 0;
      b = th.ex + 5 * th.se;
    } else if (statistic === 't') {
      const w = th.se !== null ? 4 * th.se : 5;
      a = -w; b = w;
    } else {
      a = th.ex - 4 * th.se;
      b = th.ex + 4 * th.se;
    }
    if (drawPopulation) { a = Math.min(a, pop.min); b = Math.max(b, pop.max); }
    for (const v of vals) { if (v < a) a = v; if (v > b) b = v; }
    if (!(b > a)) { a -= 1; b += 1; }
    return [a, b];
  }

  // The bins' edges. The sum or mean of draws from a box can only be one of a
  // row of evenly spaced values, so there each bin holds the same number of
  // those values, with its edges halfway between them. Otherwise some bins
  // would hold more of them than others, or none, and the histogram would have
  // gaps and spikes. That can change the number of bins. The original didn't do
  // this: see docs/design.md before changing it back.
  function binEdges(a, b) {
    const step = population === 'box' && (statistic === 'sum' || statistic === 'mean') ? spacing(box) : null;
    if (!step) return Array.from({ length: numBins + 1 }, (_, i) => a + (i * (b - a)) / numBins);
    const s = statistic === 'mean' ? step / n : step;
    const least = (statistic === 'mean' ? 1 : n) * Math.min(...box);
    // The fewest values whose bins cover a to b
    const first = Math.floor((a - least) / s + 0.5 + 1e-9);
    const last = Math.ceil((b - least) / s - 0.5 - 1e-9);
    const each = Math.max(1, Math.round((last - first + 1) / numBins));
    const k = Math.ceil((last - first + 1) / each);
    return Array.from({ length: k + 1 }, (_, i) => least + (first - 0.5 + i * each) * s);
  }

  // Population density on each bin, comparable with the sample histogram
  function populationDensity(edges) {
    const width = edges[1] - edges[0];
    const k = edges.length - 1;
    if (population === 'normal') {
      return Array.from({ length: k }, (_, i) => (normalCDF(edges[i + 1]) - normalCDF(edges[i])) / width);
    }
    if (population === 'uniform') {
      return Array.from({ length: k }, (_, i) =>
        Math.max(0, Math.min(1, edges[i + 1]) - Math.max(0, edges[i])) / width);
    }
    return histogram(box, edges);
  }

  // Density histogram of xs over the bins
  function histogram(xs, edges) {
    const k = edges.length - 1;
    const width = edges[1] - edges[0];
    const counts = new Array(k).fill(0);
    for (const x of xs) {
      const i = Math.min(k - 1, Math.max(0, Math.floor((x - edges[0]) / width)));
      counts[i]++;
    }
    return counts.map((c) => (xs.length ? c / (xs.length * width) : 0));
  }

  // Area of the histogram between a and b, prorating partly covered bins
  function histogramArea(density, edges, a, b) {
    let area = 0;
    for (let i = 0; i < density.length; i++) {
      const overlap = Math.min(b, edges[i + 1]) - Math.max(a, edges[i]);
      if (overlap > 0) area += density[i] * overlap;
    }
    return area;
  }

  const hasRange = () => lo !== null && hi !== null && hi > lo;

  function renderChart() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const width = chartContainer.clientWidth || 800;
    const height = 400;
    const margin = { top: 20, right: 20, bottom: 40, left: 20 };
    const cw = width - margin.left - margin.right;
    const ch = height - margin.top - margin.bottom;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);

    const vals = values();
    const drawPopulation = showPopulation && !isChi();
    const edges = binEdges(...xLimits(vals, drawPopulation));
    const xMin = edges[0];
    const xMax = edges[edges.length - 1];
    const sampleDensity = histogram(vals, edges);
    const popDensity = drawPopulation ? populationDensity(edges) : null;
    const density = curveDensity();
    const curvePoints = [];
    if (density) {
      for (let i = 0; i <= 200; i++) {
        const x = xMin + ((i + 0.5) / 201) * (xMax - xMin);
        curvePoints.push([x, density(x)]);
      }
    }

    let yMax = Math.max(0, ...sampleDensity, ...(popDensity ?? []));
    const curveMax = Math.max(0, ...curvePoints.map((p) => p[1]).filter(Number.isFinite));
    // A curve that shoots up (chi-squared with 1 df) mustn't flatten the histogram
    yMax = yMax > 0 ? Math.max(yMax, Math.min(curveMax, 2 * yMax)) : curveMax;
    if (!(yMax > 0)) yMax = 1;
    yMax *= 1.05;

    const xScale = (v) => margin.left + ((v - xMin) / (xMax - xMin)) * cw;
    const yScale = (d) => margin.top + ch - (Math.min(d, yMax) / yMax) * ch;
    const ns = 'http://www.w3.org/2000/svg';
    const border = getCSSVar('--widget-border-dark', container);

    const bar = (i, d, fill, testId) => {
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', xScale(edges[i]));
      r.setAttribute('y', yScale(d));
      r.setAttribute('width', Math.max(0, xScale(edges[i + 1]) - xScale(edges[i])));
      r.setAttribute('height', Math.max(0, margin.top + ch - yScale(d)));
      r.setAttribute('fill', fill);
      r.setAttribute('stroke', border);
      r.setAttribute('data-testid', testId);
      svg.appendChild(r);
      return r;
    };

    // Population in blue, samples in green over it, as in the original
    if (popDensity) {
      const color = getCSSVar('--widget-bar', container);
      popDensity.forEach((d, i) => { if (d > 0) bar(i, d, color, 'population-bar'); });
    }
    const sampleColor = getCSSVar('--widget-bar-second', container);
    const highlightColor = getCSSVar('--widget-bar-second-highlight', container);
    sampleDensity.forEach((d, i) => {
      if (!(d > 0)) return;
      bar(i, d, sampleColor, 'histogram-bar');
      // The highlighted part of the bin, exactly the range lo to hi
      if (hasRange()) {
        const a = Math.max(lo, edges[i]);
        const b = Math.min(hi, edges[i + 1]);
        if (b > a) {
          const r = document.createElementNS(ns, 'rect');
          r.setAttribute('x', xScale(a));
          r.setAttribute('y', yScale(d));
          r.setAttribute('width', xScale(b) - xScale(a));
          r.setAttribute('height', Math.max(0, margin.top + ch - yScale(d)));
          r.setAttribute('fill', highlightColor);
          r.setAttribute('stroke', border);
          r.setAttribute('data-testid', 'highlight-bar');
          svg.appendChild(r);
        }
      }
    });

    if (curvePoints.length) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', curvePoints
        .filter((p) => Number.isFinite(p[1]))
        .map((p, i) => `${i ? 'L' : 'M'}${xScale(p[0])},${yScale(p[1])}`).join(''));
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', getCSSVar('--widget-chart-line', container));
      path.setAttribute('stroke-width', '2');
      path.setAttribute('data-testid', 'curve');
      path.dataset.curve = curve;
      svg.appendChild(path);
      addCasing(path, container);
    }

    // x axis
    const axis = document.createElementNS(ns, 'line');
    axis.setAttribute('x1', margin.left);
    axis.setAttribute('x2', margin.left + cw);
    axis.setAttribute('y1', margin.top + ch);
    axis.setAttribute('y2', margin.top + ch);
    axis.setAttribute('stroke', border);
    svg.appendChild(axis);
    for (const v of ticks(xMin, xMax, 8)) {
      const tick = document.createElementNS(ns, 'line');
      tick.setAttribute('x1', xScale(v));
      tick.setAttribute('x2', xScale(v));
      tick.setAttribute('y1', margin.top + ch);
      tick.setAttribute('y2', margin.top + ch + 5);
      tick.setAttribute('stroke', border);
      svg.appendChild(tick);
      const label = document.createElementNS(ns, 'text');
      label.setAttribute('x', xScale(v));
      label.setAttribute('y', margin.top + ch + 20);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', '12px');
      label.setAttribute('fill', getCSSVar('--widget-text-primary', container));
      label.textContent = String(Number(v.toPrecision(3)));
      svg.appendChild(label);
    }

    renderStats(vals, hasRange() ? histogramArea(sampleDensity, edges, lo, hi) : 0);
  }

  function renderStats(vals, selectedArea) {
    const th = theory();
    const name = STAT_NAME[statistic];
    const lines = (el, items) => {
      el.replaceChildren();
      items.forEach((text, i) => {
        if (i) el.appendChild(document.createElement('br'));
        el.appendChild(document.createTextNode(text));
      });
    };

    if (isChi()) {
      const k = categoryProbs().length;
      lines(populationStats, [`Categories: ${k}`]);
    } else {
      const pop = truth();
      lines(populationStats, [`Ave(Box): ${fmt(pop.mean)}`, `SD(Box): ${fmt(pop.sd)}`]);
    }

    const theoryLines = [];
    if (th.ex !== null) theoryLines.push(`E(${name}): ${fmt(th.ex)}`);
    if (th.se !== null || statistic === 't') theoryLines.push(`SE(${name}): ${fmt(th.se ?? NaN)}`);
    if (th.df !== undefined) theoryLines.push(`df: ${th.df}`);
    lines(theoryStats, theoryLines);

    const count = sampleCount();
    const valueLines = [];
    if (statLabels) {
      const m = vals.length ? average(vals) : NaN;
      valueLines.push(`Mean(values): ${fmt(m)}`, `SD(values): ${fmt(vals.length ? popSD(vals) : NaN)}`);
    }
    valueLines.push(`Samples: ${count}`);
    if (statistic === 't' && count > vals.length) {
      valueLines.push(`t undefined (S = 0) in ${count - vals.length}`);
    }
    if (count >= MAX_SAMPLES) valueLines.push('Maximum number of samples reached');
    lines(valueStats, valueLines);

    const areaLines = [`Selected area: ${pct(selectedArea)}`];
    if (curve !== 'none') areaLines.push(`${CURVE_AREA_LABEL[curve]}: ${pct(hasRange() ? curveArea(lo, hi) : 0)}`);
    lines(areaStats, areaLines);

    describeChart(svg, count === 0
      ? `Histogram of the ${STAT_DESCRIPTION[statistic]} for samples of size ${n}, empty until samples are taken.`
      : `Histogram of the ${STAT_DESCRIPTION[statistic]} from ${count} samples of size ${n}: ` +
        `mean ${fmt(vals.length ? average(vals) : NaN)}, SD ${fmt(vals.length ? popSD(vals) : NaN)}` +
        (th.ex !== null ? `; expected value ${fmt(th.ex)}` : '') +
        (th.se !== null ? `, SE ${fmt(th.se)}` : '') + '.');
  }

  function refresh() {
    settle();
    syncControls();
    renderChart();
  }

  // ---- Events --------------------------------------------------------------

  sampleButton.addEventListener('click', () => { takeSamples(); refresh(); });
  clearButton.addEventListener('click', () => { clearSamples(); refresh(); });

  statSelect.addEventListener('change', () => {
    const previous = statistic;
    statistic = statSelect.value;
    model.set('statistic', statistic);
    // Chi-square samples category counts, the others the box's tickets
    if ((previous === 'chi_square') !== isChi()) clearSamples();
    // A highlighted range of sums is the same range of means, scaled by n
    const scale = previous === 'sum' && statistic === 'mean' ? 1 / n
      : previous === 'mean' && statistic === 'sum' ? n : null;
    if (scale !== null && lo !== null && hi !== null) {
      lo *= scale; hi *= scale;
      loInput.value = fmt(lo);
      hiInput.value = fmt(hi);
      model.set('lo', lo); model.set('hi', hi);
    }
    refresh();
  });

  sourceSelect.addEventListener('change', () => {
    population = sourceSelect.value;
    model.set('population', population);
    clearSamples();
    refresh();
  });

  boxInput.addEventListener('change', () => {
    const nums = parseNumbers(boxInput.value);
    const usable = isChi() ? nums.filter((p) => p > 0).length >= 2 : nums.length > 0;
    if (!usable) {
      boxInput.setAttribute('aria-invalid', 'true');
      return;
    }
    box = nums;
    model.set('box', box);
    clearSamples();
    refresh();
  });

  replaceCheck.addEventListener('change', () => {
    replace = replaceCheck.checked;
    model.set('replace', replace);
    clearSamples();
    refresh();
  });

  nInput.addEventListener('change', () => {
    const value = parseInt(nInput.value, 10);
    if (Number.isFinite(value) && value !== n) {
      n = value;
      model.set('sample_size', n);
      clearSamples();
    }
    refresh();
  });

  spcInput.addEventListener('change', () => {
    const value = parseInt(spcInput.value, 10);
    if (Number.isFinite(value) && value >= 1) {
      samplesPerClick = Math.min(MAX_SAMPLES, value);
      model.set('samples_per_click', samplesPerClick);
    }
    spcInput.value = samplesPerClick;
    syncControls();
  });

  binInput.addEventListener('change', () => {
    const value = parseInt(binInput.value, 10);
    if (Number.isFinite(value)) {
      numBins = Math.min(MAX_BINS, Math.max(1, value));
      model.set('bins', numBins);
    }
    binInput.value = numBins;
    refresh();
  });

  curveSelect.addEventListener('change', () => {
    curve = curveSelect.value;
    model.set('curve', curve);
    refresh();
  });

  populationButton.addEventListener('click', () => {
    showPopulation = !showPopulation;
    model.set('show_population', showPopulation);
    refresh();
  });

  const updateRange = () => {
    const a = parseFloat(loInput.value);
    const b = parseFloat(hiInput.value);
    lo = Number.isFinite(a) ? a : null;
    hi = Number.isFinite(b) ? b : null;
    model.set('lo', lo);
    model.set('hi', hi);
    renderChart();
  };
  loInput.addEventListener('input', updateRange);
  hiInput.addEventListener('input', updateRange);

  const ro = new ResizeObserver(() => { if (chartContainer.clientWidth > 0) renderChart(); });
  ro.observe(chartContainer);

  refresh();

  return () => {
    cleanupDarkMode();
    ro.disconnect();
    el.innerHTML = '';
  };
}

export default { render };
