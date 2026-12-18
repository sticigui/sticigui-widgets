/**
 * Confidence Intervals Widget
 *
 * Draws repeated samples, computes an interval for the population mean
 * from each, and shows which intervals cover it. Follows SticiGui's
 * Stici_Ci: each interval is the sample mean ± (number of SEs) × SE, with
 * the SE chosen by the reader.
 *
 * Model state (the original's name, where it differs, in parentheses):
 * - population: "normal" (mean 0, SD 1), "uniform" (on [0, 1]), "box" or
 *   "0-1 box" (default "box", or the first source offered)
 * - box (boxContents): the box's tickets, as a list or a comma/space-
 *   separated string (default "0,1,2,3,4"); in a 0-1 box, tickets are
 *   rounded to 0 or 1
 * - replace: sample from a box with replacement (default true)
 * - replace_control (replaceControl): let the reader change `replace`
 *   (default false)
 * - se (useSe): "true", "estimated" (sample SD, dividing by n−1, over √n)
 *   or "bound" (0.5/√n, for a box of 0s and 1s) (default the first offered);
 *   the textbook's useTrueSE: true or false chooses the true SE or not
 * - factor: the number of SEs on each side of the sample mean (default 1);
 *   if absent, `confidence` (e.g. 0.95) sets it from the normal curve
 * - sources, se_choices (seChoices): "all", a list, or the original's
 *   comma-separated string of the populations / SE choices to offer, by
 *   value or label (default "all")
 * - edit_box (editBox): let the reader edit the box (default true)
 * - show_truth (showTruth): show the box, its average and SD, the true mean
 *   and the coverage (default true)
 * - toggle_truth (toggleTruth): show the Hide Box / Show Box button
 *   (default true)
 * - n (sampleSize): sample size, 2 to 250 (default 2); samples_per_click
 *   (default 1), as in the original; seed
 *
 * Sampling without replacement applies the finite population correction
 * to the SE.
 */

import { PRNG } from '../../src/sim/prng.mjs';
import { normalQuantile } from '../../src/math/stats-math.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar } from '../../src/utils/theme.mjs';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting, findChoice } from '../../src/utils/settings.mjs';
import styles from '../../css/sticigui-tailwind.css';

function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

const MAX_SAMPLES = 1000;      // as in the original
const MAX_SAMPLE_SIZE = 250;   // as in the original
const HIDDEN_BOX_SIZE = 10;    // tickets in a box made by Hide Box

const SOURCES = [
  { value: 'normal', label: 'Normal' },
  { value: 'uniform', label: 'Uniform' },
  { value: 'box', label: 'Box' },
  { value: '0-1 box', label: '0-1 Box' },
];
const SE_CHOICES = [
  { value: 'true', label: 'True SE' },
  { value: 'estimated', label: 'Estimated SE' },
  { value: 'bound', label: 'Bound on SE (0-1 box only)' },
];

const isBox = (p) => p === 'box' || p === '0-1 box';

/**
 * The choices a setting offers: "all" or nothing offers every one; a list,
 * or a comma-separated string as the original took, offers those it names
 * by value or label. Whole items are matched, so "0-1 box" doesn't also
 * offer "box", as the original's substring test did.
 */
export function offered(setting, all) {
  if (setting === undefined || setting === null || setting === '' || setting === 'all') return all;
  const items = Array.isArray(setting) ? setting : String(setting).split(',');
  const picked = all.filter((c) => items.some((item) => findChoice(item, [c])));
  return picked.length ? picked : all;
}

/** Parse tickets from a list or a comma/space-separated string. */
function parseBox(value, zeroOne) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/[,\s]+/);
  const nums = raw.map(Number).filter((x, i) => raw[i] !== '' && Number.isFinite(x));
  return zeroOne ? nums.map((x) => (Math.abs(x) <= 0.5 ? 0 : 1)) : nums;
}

const average = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const popSD = (xs) => { const m = average(xs); return Math.sqrt(average(xs.map((x) => (x - m) ** 2))); };
const fmt = (x) => String(Number(x.toFixed(4)));

export function render({ model, el }) {
  injectStyles(el);

  const num = (names, fallback) => numberSetting(model, names, fallback);
  const bool = (names, fallback) => booleanSetting(model, names, fallback);
  const title = firstSet(model, ['title']);
  const sources = offered(firstSet(model, ['sources']), SOURCES);
  const seChoices = offered(firstSet(model, ['se_choices', 'seChoices']), SE_CHOICES);
  const editBox = bool(['edit_box', 'editBox'], true);
  const replaceControl = bool(['replace_control', 'replaceControl'], false);
  const toggleTruth = bool(['toggle_truth', 'toggleTruth'], true);

  let population = findChoice(firstSet(model, ['population']), sources)?.value
    ?? (sources.some((c) => c.value === 'box') ? 'box' : sources[0].value);
  let box = parseBox(firstSet(model, ['box', 'boxContents']) ?? '0,1,2,3,4', population === '0-1 box');
  if (box.length === 0) box = [0, 1, 2, 3, 4];
  let replace = bool(['replace'], true);
  const useTrueSE = bool(['useTrueSE'], undefined);
  const seSetting = firstSet(model, ['se', 'useSe']) ?? (useTrueSE === true ? 'true' : undefined);
  let seChoice = findChoice(seSetting, seChoices)?.value
    ?? (useTrueSE === false ? seChoices.find((c) => c.value !== 'true')?.value : undefined)
    ?? seChoices[0].value;
  let factor = num(['factor'], NaN);
  if (!(factor >= 0)) {
    const conf = num(['confidence'], NaN);
    factor = conf > 0 && conf < 1 ? Number(normalQuantile((1 + conf) / 2).toFixed(3)) : 1;
  }
  let n = Math.max(2, Math.min(MAX_SAMPLE_SIZE, Math.floor(num(['n', 'sampleSize'], 2))));
  let samplesPerClick = Math.max(1, Math.min(MAX_SAMPLES, Math.floor(num(['samples_per_click', 'samplesToTake'], 1))));
  let seed = num(['seed'], 42);
  let showTruth = bool(['show_truth', 'showTruth'], true);

  // Each sample keeps its mean and estimated SE, so a new SE choice or
  // number of SEs can be applied without sampling again.
  let samples = [];

  // ---- Population ---------------------------------------------------------

  function truth() {
    if (population === 'normal') return { mean: 0, sd: 1, size: Infinity };
    if (population === 'uniform') return { mean: 0.5, sd: Math.sqrt(1 / 12), size: Infinity };
    return { mean: average(box), sd: popSD(box), size: box.length };
  }

  const withoutReplacement = () => isBox(population) && !replace;

  // The bound on the SE, 0.5/√n, holds for any box of 0s and 1s; the
  // original offered it for a "0-1 Box" source only
  const boundApplies = () => population === '0-1 box'
    || (population === 'box' && box.every((t) => t === 0 || t === 1));
  // Off the bound when it no longer applies
  function checkBound() {
    if (seChoice === 'bound' && !boundApplies()) {
      seChoice = seChoices.find((c) => c.value === 'estimated')?.value ?? seChoices[0].value;
      model.set('se', seChoice);
    }
  }

  // Finite population correction
  function fpc() {
    const N = truth().size;
    return withoutReplacement() && N > 1 ? Math.sqrt((N - n) / (N - 1)) : 1;
  }

  function seFor(sample) {
    if (seChoice === 'true') return fpc() * truth().sd / Math.sqrt(n);
    if (seChoice === 'bound') return fpc() * 0.5 / Math.sqrt(n);
    return fpc() * sample.estSE;
  }

  // ---- Layout -------------------------------------------------------------

  const container = document.createElement('div');
  container.className = 'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors';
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
    input.value = value;
    input.min = min;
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

  // Row 1: population
  const row1 = row();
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

  const truthButton = button('', 'truth-button');
  if (!toggleTruth) truthButton.style.display = 'none';
  row1.appendChild(truthButton);

  // Row 2: the box
  const row2 = row();
  const boxInput = document.createElement('textarea');
  boxInput.rows = 2;
  boxInput.style.width = '100%';
  boxInput.style.fontFamily = 'monospace';
  boxInput.setAttribute('data-testid', 'box-input');
  boxInput.setAttribute('aria-label', 'Box tickets, separated by commas or spaces');
  const boxField = field(row2, 'Box:', boxInput);
  boxField.style.flex = '1';
  boxInput.className += ' sg-w-full';

  // Row 3: sampling and the interval
  const row3 = row();
  const nInput = numberInput(n, 2, MAX_SAMPLE_SIZE, 1, 'n-input');
  field(row3, 'Sample size (n):', nInput);
  const spcInput = numberInput(samplesPerClick, 1, MAX_SAMPLES, 1, 'samples-per-click-input');
  field(row3, 'Samples per click:', spcInput);
  const factorInput = numberInput(factor, 0, undefined, 'any', 'factor-input');
  field(row3, 'Number of SEs:', factorInput);
  const seSelect = select(seChoices, seChoice, 'se-select');
  const seField = field(row3, 'SE:', seSelect);
  if (seChoices.length < 2) seField.style.display = 'none';

  const sampleButton = button('Take Sample', 'sample-button', 'Take sample and compute confidence intervals');
  const clearButton = button('Clear', 'clear-button', 'Clear all confidence intervals');
  row3.append(sampleButton, clearButton);

  // Interval description and statistics
  const formula = document.createElement('div');
  formula.className = 'sg-mb-2 sg-text-sm sg-text-slate-700 dark:sg-text-stone-300';
  formula.setAttribute('data-testid', 'interval-formula');
  container.appendChild(formula);

  const summary = document.createElement('div');
  summary.className = 'sg-mb-4 sg-text-sm sg-text-slate-900 dark:sg-text-stone-200';
  summary.setAttribute('data-testid', 'coverage-summary');
  announceChanges(summary);
  container.appendChild(summary);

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
  describeChart(svg, 'Confidence interval chart, empty until a sample is taken.');

  // ---- State shown in the controls ------------------------------------------

  function syncControls() {
    sourceSelect.value = population;
    replaceCheck.checked = isBox(population) ? replace : true;
    replaceCheck.disabled = !replaceControl || !isBox(population);
    boxField.style.display = isBox(population) ? '' : 'none';
    boxInput.readOnly = !editBox || !showTruth;
    boxInput.value = showTruth ? box.map(fmt).join(', ') : 'Contents hidden';
    boxInput.removeAttribute('aria-invalid');
    truthButton.textContent = showTruth ? 'Hide Box' : 'Show Box';
    truthButton.setAttribute('aria-label', showTruth
      ? 'Hide Box: replace the box with a random one and hide its contents'
      : 'Show Box: reveal the box contents and the true mean');
    for (const opt of seSelect.options) opt.disabled = opt.value === 'bound' && !boundApplies();
    seSelect.value = seChoice;
    nInput.value = n;
    nInput.max = withoutReplacement() ? box.length : MAX_SAMPLE_SIZE;
  }

  function seName() {
    return { true: 'true SE', estimated: 'estimated SE', bound: 'bound on the SE' }[seChoice];
  }

  function updateSummary() {
    formula.textContent = `Each interval: sample mean ± ${fmt(factor)} × ${seName()}`;
    const parts = [`Samples: ${samples.length}`];
    if (showTruth) {
      const t = truth();
      parts.push(`Ave(Box): ${t.mean.toFixed(3)}`, `SD(Box): ${t.sd.toFixed(3)}`);
      if (samples.length > 0) {
        const covering = samples.filter((s) => covers(s)).length;
        parts.push(`${covering} of ${samples.length} cover (${(100 * covering / samples.length).toFixed(1)}%)`);
      }
    }
    if (samples.length >= MAX_SAMPLES) parts.push(`limit of ${MAX_SAMPLES} samples reached`);
    summary.textContent = parts.join(' | ');
  }

  const covers = (s) => Math.abs(s.mean - truth().mean) <= factor * seFor(s);

  function refresh() {
    syncControls();
    updateSummary();
    renderChart();
  }

  // Population, box, sample size and replacement change what a sample is,
  // so they clear the samples taken so far.
  function reset() {
    samples = [];
    refresh();
  }

  // ---- Sampling -------------------------------------------------------------

  function drawSample(prng) {
    if (population === 'normal') return Array.from({ length: n }, () => prng.nextNormal(0, 1));
    if (population === 'uniform') return Array.from({ length: n }, () => prng.nextFloat());
    return prng.sample(box, n, replace);
  }

  function takeSamples() {
    const prng = new PRNG(seed);
    const count = Math.min(samplesPerClick, MAX_SAMPLES - samples.length);
    for (let s = 0; s < count; s++) {
      const x = drawSample(prng);
      const m = average(x);
      const sampleSD = Math.sqrt(x.reduce((a, v) => a + (v - m) ** 2, 0) / (x.length - 1));
      samples.push({ mean: m, estSE: sampleSD / Math.sqrt(x.length) });
    }
    seed += 1;
    model.set('seed', seed);
    updateSummary();
    renderChart();
  }

  // Hide Box: a new random box whose contents and mean the reader must not
  // see (as in the original: 10 tickets, or 0s and 1s for a 0-1 box).
  function hideBox() {
    const prng = new PRNG(seed + 7919);
    if (population === '0-1 box') {
      const ones = Math.floor(9 * prng.nextFloat() + 1);
      box = Array.from({ length: HIDDEN_BOX_SIZE }, (_, i) => (i < ones ? 1 : 0));
    } else {
      population = 'box';
      const lim = 50 * prng.nextFloat();
      const ctr = 25 * prng.nextFloat();
      box = Array.from({ length: HIDDEN_BOX_SIZE }, () => Number((lim * prng.nextFloat() - ctr).toFixed(4)));
    }
    checkBound();
    if (withoutReplacement()) n = Math.min(n, box.length);
    seed += 1;
    showTruth = false;
    model.set('population', population);
    model.set('box', box);
    model.set('show_truth', false);
    reset();
  }

  // ---- Chart ----------------------------------------------------------------

  function renderChart() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    if (samples.length === 0) {
      describeChart(svg, 'Confidence interval chart, empty until a sample is taken.');
      return;
    }
    const intervals = samples.map((s) => {
      const half = factor * seFor(s);
      return { lower: s.mean - half, upper: s.mean + half, covers: covers(s) };
    });
    const covering = intervals.filter((ci) => ci.covers).length;
    describeChart(svg, showTruth
      ? `${intervals.length} intervals, each the sample mean ± ${fmt(factor)} ${seName()}s, from samples of size ${n}; ` +
        `${covering} cover the box average and ${intervals.length - covering} miss it.`
      : `${intervals.length} intervals, each the sample mean ± ${fmt(factor)} ${seName()}s, from samples of size ${n} ` +
        'drawn from a hidden box.');

    const rect = chartContainer.getBoundingClientRect();
    const width = rect.width || 600;
    const height = rect.height || 400;
    svg.setAttribute('height', height);
    const margin = { top: 20, right: 20, bottom: 30, left: 20 };
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;

    // Include the true mean in the range only when it is shown, so a
    // hidden box's mean can't be read off the axis.
    const values = intervals.flatMap((ci) => [ci.lower, ci.upper]);
    if (showTruth) values.push(truth().mean);
    let xMin = Math.min(...values);
    let xMax = Math.max(...values);
    if (xMax - xMin < 1e-9) { xMin -= 0.5; xMax += 0.5; }
    const pad = (xMax - xMin) * 0.05;
    xMin -= pad;
    xMax += pad;
    const xScale = (v) => margin.left + ((v - xMin) / (xMax - xMin)) * chartWidth;

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const line = (x1, y1, x2, y2, stroke, widthPx) => {
      const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', x1); l.setAttribute('y1', y1);
      l.setAttribute('x2', x2); l.setAttribute('y2', y2);
      l.setAttribute('stroke-width', widthPx);
      l.style.stroke = stroke;
      g.appendChild(l);
      return l;
    };

    // Every interval fits in the chart: bars get thinner as samples accumulate.
    const step = chartHeight / intervals.length;
    const barHeight = Math.max(0.5, Math.min(8, step * 0.8));
    // Until the truth is shown, intervals are neutral blue; then green ones
    // cover the mean and dark magenta ones miss it (also visible by position:
    // a miss doesn't cross the true-mean line).
    const plainColor = getCSSVar('--widget-bar', container);
    const coverColor = getCSSVar('--widget-ci-cover', container);
    const missColor = getCSSVar('--widget-ci-miss', container);
    intervals.forEach((ci, i) => {
      const y = margin.top + (i + 0.5) * step;
      const bar = line(xScale(ci.lower), y, xScale(ci.upper), y,
        !showTruth ? plainColor : ci.covers ? coverColor : missColor, barHeight);
      bar.setAttribute('data-testid', 'ci-bar');
      Object.assign(bar.dataset, { lo: ci.lower, hi: ci.upper });
      if (showTruth) bar.dataset.covers = String(ci.covers);
    });

    if (showTruth) {
      const tx = xScale(truth().mean);
      const t = line(tx, margin.top, tx, height - margin.bottom, getCSSVar('--widget-border-dark', container), 2);
      t.setAttribute('stroke-dasharray', '4');
      t.setAttribute('data-testid', 'true-mean-line');
    }

    const axisColor = getCSSVar('--widget-border-dark', container);
    line(margin.left, height - margin.bottom, margin.left + chartWidth, height - margin.bottom, axisColor, 1);
    for (const tick of [xMin + pad, (xMin + xMax) / 2, xMax - pad]) {
      line(xScale(tick), height - margin.bottom, xScale(tick), height - margin.bottom + 5, axisColor, 1);
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', xScale(tick));
      label.setAttribute('y', height - margin.bottom + 18);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('font-size', '0.75rem');
      label.style.fill = getCSSVar('--widget-text-primary', container);
      label.textContent = tick.toFixed(2);
      g.appendChild(label);
    }
    svg.appendChild(g);
  }

  // ---- Events ---------------------------------------------------------------

  sourceSelect.addEventListener('change', () => {
    population = sourceSelect.value;
    if (population === '0-1 box') box = box.map((x) => (Math.abs(x) <= 0.5 ? 0 : 1));
    checkBound();
    if (withoutReplacement()) n = Math.min(n, box.length);
    showTruth = true;
    model.set('population', population);
    model.set('show_truth', true);
    reset();
  });

  replaceCheck.addEventListener('change', () => {
    replace = replaceCheck.checked;
    if (withoutReplacement()) n = Math.min(n, box.length);
    model.set('replace', replace);
    reset();
  });

  boxInput.addEventListener('change', () => {
    const tickets = parseBox(boxInput.value, population === '0-1 box');
    if (tickets.length < 1) {
      boxInput.setAttribute('aria-invalid', 'true');
      return;
    }
    box = tickets;
    checkBound();
    if (withoutReplacement()) n = Math.min(n, box.length);
    model.set('box', box);
    reset();
  });

  nInput.addEventListener('change', () => {
    const v = Math.floor(Number(nInput.value));
    const max = withoutReplacement() ? box.length : MAX_SAMPLE_SIZE;
    if (Number.isFinite(v)) n = Math.max(2, Math.min(max, v));
    model.set('n', n);
    reset();
  });

  spcInput.addEventListener('change', () => {
    const v = Math.floor(Number(spcInput.value));
    if (Number.isFinite(v)) samplesPerClick = Math.max(1, Math.min(MAX_SAMPLES, v));
    spcInput.value = samplesPerClick;
    model.set('samples_per_click', samplesPerClick);
  });

  // The number of SEs and the SE choice don't change the samples: the
  // intervals are recomputed and recolored.
  factorInput.addEventListener('input', () => {
    const v = Number(factorInput.value);
    if (factorInput.value === '' || !Number.isFinite(v) || v < 0) return;
    factor = v;
    model.set('factor', factor);
    updateSummary();
    renderChart();
  });

  seSelect.addEventListener('change', () => {
    seChoice = seSelect.value;
    model.set('se', seChoice);
    updateSummary();
    renderChart();
  });

  truthButton.addEventListener('click', () => {
    if (showTruth) {
      hideBox();
    } else {
      showTruth = true;
      model.set('show_truth', true);
      refresh();
    }
  });

  sampleButton.addEventListener('click', takeSamples);
  clearButton.addEventListener('click', reset);

  linkLabels(container);
  el.appendChild(container);
  if (withoutReplacement()) n = Math.min(n, box.length);
  refresh();

  return () => {
    cleanupDarkMode();
    el.innerHTML = '';
  };
}

export default { render };
