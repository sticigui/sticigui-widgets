/**
 * Probability Calculator Widget
 *
 * The chance that a random variable X lies in a range, for the binomial,
 * geometric, negative binomial, hypergeometric, normal, Student t,
 * chi-square, exponential and Poisson distributions, with X's expected value
 * and standard error. Follows SticiGui's distCalc, as one sentence: "If X has
 * a Binomial distribution with n = 10, p = 50%, the chance that X >= 3 and
 * X <= 5 is 56.83594% E(X) = 5.0000; SE(X) = 1.5811".
 *
 * Model state (the original's name, where it differs, in parentheses):
 * - distributions: the distributions to offer, in order: a list of names, or
 *   the original's [name, [parameter names]] pairs (default all nine)
 * - distribution: the one chosen at first (default the first offered)
 * - params: parameter values at first, by parameter name: n, p, r, N, G,
 *   mean, SD and df ("degrees of freedom"); probabilities may be given as
 *   percentages, "50%" (default none: the reader enters them)
 * - use_lo, lo; use_hi, hi: the limits, and whether each applies (default
 *   unchecked, 0)
 * - show_expect (showExpect): show E(X) and SE(X) (default true)
 * - digits: the chance shows digits - 3 decimal places of a percent
 *   (default 8)
 * - param_digits (paramDigits): decimal places of E(X) and SE(X) (default 4)
 * - title
 */

import binomialPmf from '@stdlib/stats-base-dists-binomial-pmf';
import binomialCdf from '@stdlib/stats-base-dists-binomial-cdf';
import hypergeometricPmf from '@stdlib/stats-base-dists-hypergeometric-pmf';
import poissonCdf from '@stdlib/stats-base-dists-poisson-cdf';
import { normalCDF, tCDF, chiSquareCDF } from '../../src/math/stats-math.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { linkLabels, announceChanges } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting, findChoice, saveChanges } from '../../src/utils/settings.mjs';
import styles from '../../css/sticigui-tailwind.css';

function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

const INPUT_CLASS = 'sg-px-2 sg-py-1 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';

const isWhole = (x) => Number.isInteger(x);
const isProb = (p) => p >= 0 && p <= 1;

/**
 * The distributions. Each has its parameters (key, the original's label),
 * whether its values are whole numbers, P(X <= x) for parameters that pass
 * `valid`, and E(X) and SE(X) (NaN where undefined, Infinity where
 * infinite). Geometric and negative binomial X count draws up to the first
 * and the rth success, as in the textbook.
 */
export const DISTRIBUTIONS = [
  {
    value: 'binomial', label: 'Binomial',
    params: [['n', 'n'], ['p', 'p']],
    discrete: true,
    valid: ({ n, p }) => isWhole(n) && n >= 0 && isProb(p),
    cdf: ({ n, p }, k) => (k < 0 ? 0 : binomialCdf(k, n, p)),
    ev: ({ n, p }) => n * p,
    se: ({ n, p }) => Math.sqrt(n * p * (1 - p)),
  },
  {
    value: 'geometric', label: 'Geometric',
    params: [['p', 'p']],
    discrete: true,
    valid: ({ p }) => p > 0 && p <= 1,
    cdf: ({ p }, k) => (k < 1 ? 0 : 1 - (1 - p) ** k),
    ev: ({ p }) => 1 / p,
    se: ({ p }) => Math.sqrt(1 - p) / p,
  },
  {
    value: 'negative_binomial', label: 'Negative Binomial', aliases: ['negative binomial', 'negbinomial', 'negativebinomial'],
    params: [['p', 'p'], ['r', 'r']],
    discrete: true,
    valid: ({ p, r }) => p > 0 && p <= 1 && isWhole(r) && r >= 1,
    // The rth success comes by draw k if k draws hold at least r successes
    cdf: ({ p, r }, k) => (k < r ? 0 : 1 - binomialCdf(r - 1, k, p)),
    ev: ({ p, r }) => r / p,
    se: ({ p, r }) => Math.sqrt(r * (1 - p)) / p,
  },
  {
    value: 'hypergeometric', label: 'Hypergeometric',
    params: [['N', 'N'], ['G', 'G'], ['n', 'n']],
    discrete: true,
    valid: ({ N, G, n }) => [N, G, n].every(isWhole) && N >= 1 && G >= 0 && G <= N && n >= 0 && n <= N,
    cdf: ({ N, G, n }, k) => {
      let sum = 0;
      for (let i = Math.max(0, n - (N - G)); i <= Math.min(k, G, n); i++) sum += hypergeometricPmf(i, N, G, n);
      return Math.min(1, sum);
    },
    ev: ({ N, G, n }) => n * G / N,
    se: ({ N, G, n }) => (N === 1 ? 0 : Math.sqrt(n * (G / N) * (1 - G / N) * (N - n) / (N - 1))),
  },
  {
    value: 'normal', label: 'Normal',
    params: [['mean', 'mean'], ['SD', 'SD']],
    discrete: false,
    valid: ({ mean, SD }) => Number.isFinite(mean) && SD > 0,
    cdf: ({ mean, SD }, x) => normalCDF(x, mean, SD),
    ev: ({ mean }) => mean,
    se: ({ SD }) => SD,
  },
  {
    value: 't', label: 'Student t', aliases: ['student-t', "student's t", 'student'],
    params: [['df', 'degrees of freedom']],
    discrete: false,
    valid: ({ df }) => df > 0,
    cdf: ({ df }, x) => tCDF(x, df),
    ev: ({ df }) => (df > 1 ? 0 : NaN),
    se: ({ df }) => (df > 2 ? Math.sqrt(df / (df - 2)) : df > 1 ? Infinity : NaN),
  },
  {
    value: 'chi_square', label: 'Chi-square', aliases: ['chi-square', 'chisquare', 'chi-squared'],
    params: [['df', 'degrees of freedom']],
    discrete: false,
    valid: ({ df }) => df > 0,
    cdf: ({ df }, x) => (x <= 0 ? 0 : chiSquareCDF(x, df)),
    ev: ({ df }) => df,
    se: ({ df }) => Math.sqrt(2 * df),
  },
  {
    value: 'exponential', label: 'Exponential',
    params: [['mean', 'mean']],
    discrete: false,
    valid: ({ mean }) => mean > 0,
    cdf: ({ mean }, x) => (x <= 0 ? 0 : 1 - Math.exp(-x / mean)),
    ev: ({ mean }) => mean,
    se: ({ mean }) => mean,
  },
  {
    value: 'poisson', label: 'Poisson',
    params: [['mean', 'mean']],
    discrete: true,
    valid: ({ mean }) => mean > 0,
    cdf: ({ mean }, k) => (k < 0 ? 0 : poissonCdf(k, mean)),
    ev: ({ mean }) => mean,
    se: ({ mean }) => Math.sqrt(mean),
  },
];

// Other names for parameters in `params`
const PARAM_ALIASES = { sd: 'SD', K: 'G', 'degrees of freedom': 'df', degrees_of_freedom: 'df', lambda: 'mean' };
const PROBABILITIES = new Set(['p']);

/**
 * A number as the original read it: commas ignored, and a percentage, "50%",
 * as a fraction. NaN if it isn't one.
 */
export function parseValue(text, { percent = false } = {}) {
  let s = String(text ?? '').replace(/,/g, '').trim();
  const isPercent = percent && s.includes('%');
  s = s.replace(/%/g, '').trim();
  if (s === '' || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN;
  return isPercent ? Number(s) / 100 : Number(s);
}

/**
 * P(lo <= X <= hi), where a limit that is null or undefined doesn't apply;
 * NaN if the parameters aren't valid. For whole-number X, a limit between
 * whole numbers counts the whole numbers within it.
 */
export function chance(dist, params, lo, hi) {
  if (!dist.valid(params)) return NaN;
  const useLo = lo !== null && lo !== undefined;
  const useHi = hi !== null && hi !== undefined;
  if (useLo && useHi && lo > hi) return 0;
  const top = useHi ? dist.cdf(params, dist.discrete ? Math.floor(hi) : hi) : 1;
  const bottom = useLo ? dist.cdf(params, dist.discrete ? Math.ceil(lo) - 1 : lo) : 0;
  return Math.min(1, Math.max(0, top - bottom));
}

/** The distribution an entry of `distributions` names: a name, or [name, params]. */
function distributionNamed(entry) {
  const name = Array.isArray(entry) ? entry[0] : entry;
  return findChoice(name, DISTRIBUTIONS);
}

function formatFixed(x, digits) {
  if (x === Infinity) return '∞';
  return Number.isFinite(x) ? x.toFixed(digits) : 'undefined';
}

export function render({ model, el }) {
  injectStyles(el);
  const save = () => saveChanges(model);

  const title = firstSet(model, ['title']);
  const listSetting = firstSet(model, ['distributions']);
  let offered = Array.isArray(listSetting) ? listSetting.map(distributionNamed).filter(Boolean) : [];
  offered = [...new Set(offered)];
  if (!offered.length) offered = DISTRIBUTIONS;
  let current = findChoice(firstSet(model, ['distribution']), offered) ?? offered[0];
  const showExpect = booleanSetting(model, ['show_expect', 'showExpect'], true);
  const digits = Math.max(3, Math.round(numberSetting(model, ['digits'], 8)));
  const paramDigits = Math.max(0, Math.round(numberSetting(model, ['param_digits', 'paramDigits'], 4)));

  // Parameter text by key, shared among the distributions, as typed
  const paramText = {};
  const initial = firstSet(model, ['params']);
  if (initial && typeof initial === 'object') {
    for (const [k, v] of Object.entries(initial)) paramText[PARAM_ALIASES[k] ?? k] = String(v);
  }
  const limit = (use, names) => ({
    use: booleanSetting(model, [use], false),
    text: String(firstSet(model, names) ?? 0),
  });
  const lower = limit('use_lo', ['lo']);
  const upper = limit('use_hi', ['hi']);

  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  const cleanupDarkMode = syncDarkMode(el, () => {});

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }

  // One sentence, as in the original
  const sentence = document.createElement('div');
  sentence.className = 'sg-flex sg-flex-wrap sg-items-center sg-gap-x-1.5 sg-gap-y-2 sg-text-sm sg-text-slate-800 dark:sg-text-stone-200';
  el.appendChild(sentence);
  const words = (text) => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  };
  const box = (testId, value, width = '6rem') => {
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    input.className = INPUT_CLASS;
    input.style.width = width;
    input.value = value;
    input.setAttribute('data-testid', testId);
    return input;
  };
  const wrapped = (text, control, after = false) => {
    const label = document.createElement('label');
    label.className = 'sg-inline-flex sg-items-center sg-gap-1.5';
    if (after) label.append(control, words(text));
    else label.append(words(text), control);
    return label;
  };

  // Keeps a limit's check, words and box on one line
  const together = (...parts) => {
    const span = document.createElement('span');
    span.className = 'sg-inline-flex sg-items-center sg-gap-1.5';
    span.append(...parts);
    return span;
  };

  const distSelect = document.createElement('select');
  distSelect.className = INPUT_CLASS;
  distSelect.setAttribute('aria-label', 'Distribution');
  distSelect.setAttribute('data-testid', 'distribution-select');
  for (const d of offered) distSelect.add(new Option(d.label, d.value));
  distSelect.value = current.value;
  const paramSpan = document.createElement('span');
  paramSpan.className = 'sg-inline-flex sg-flex-wrap sg-items-center sg-gap-x-1.5 sg-gap-y-2';
  paramSpan.setAttribute('data-testid', 'params-container');

  const check = (testId, checked) => {
    const c = document.createElement('input');
    c.type = 'checkbox';
    c.checked = checked;
    c.className = 'sg-w-4 sg-h-4 sg-cursor-pointer sg-accent-blue-600';
    c.setAttribute('data-testid', testId);
    return c;
  };
  const loCheck = check('use-lo-checkbox', lower.use);
  const loBox = box('lo-input', lower.text);
  loBox.setAttribute('aria-label', 'Lower limit');
  const hiCheck = check('use-hi-checkbox', upper.use);
  const hiBox = box('hi-input', upper.text);
  hiBox.setAttribute('aria-label', 'Upper limit');

  const result = document.createElement('span');
  result.className = 'sg-inline-block sg-min-w-[7rem] sg-px-2 sg-py-1 sg-text-sm sg-font-semibold sg-border sg-border-slate-200 dark:sg-border-stone-700 sg-rounded-md sg-bg-slate-50 dark:sg-bg-stone-900';
  result.setAttribute('data-testid', 'prob-result');
  announceChanges(result);
  const expect = document.createElement('span');
  expect.setAttribute('data-testid', 'expect-result');
  expect.hidden = !showExpect;

  sentence.append(
    words('If X has a'), distSelect, words('distribution with'), paramSpan,
    words('the chance that'), together(wrapped('X ≥', loCheck, true), loBox),
    together(wrapped('and X ≤', hiCheck, true), hiBox), together(words('is'), result), expect,
  );

  function showParams() {
    paramSpan.replaceChildren();
    current.params.forEach(([key, label]) => {
      const input = box(`param-${key}`, paramText[key] ?? '', '5rem');
      input.addEventListener('change', () => {
        paramText[key] = input.value;
        model.set('params', { ...paramText });
        save();
        calculate();
      });
      // Each parameter is followed by a comma, as in the original
      const group = document.createElement('span');
      group.className = 'sg-inline-flex sg-items-center';
      group.append(wrapped(`${label} =`, input), words(','));
      paramSpan.appendChild(group);
    });
    linkLabels(el);
  }

  function values() {
    const v = {};
    for (const [key] of current.params) v[key] = parseValue(paramText[key], { percent: PROBABILITIES.has(key) });
    return v;
  }

  function calculate() {
    const lo = loCheck.checked ? parseValue(loBox.value) : null;
    const hi = hiCheck.checked ? parseValue(hiBox.value) : null;
    const params = values();
    // Nothing to report until a limit is checked and the parameters make sense
    const p = (lo === null && hi === null) || Number.isNaN(lo) || Number.isNaN(hi)
      ? NaN : chance(current, params, lo, hi);
    result.textContent = Number.isNaN(p) ? '' : `${(100 * p).toFixed(digits - 3)}%`;
    const known = current.valid(params);
    expect.textContent = known
      ? `E(X) = ${formatFixed(current.ev(params), paramDigits)}; SE(X) = ${formatFixed(current.se(params), paramDigits)}`
      : '';
  }

  distSelect.addEventListener('change', () => {
    current = offered.find((d) => d.value === distSelect.value);
    model.set('distribution', current.value);
    save();
    showParams();
    calculate();
  });
  for (const [c, b, useKey, key] of [[loCheck, loBox, 'use_lo', 'lo'], [hiCheck, hiBox, 'use_hi', 'hi']]) {
    c.addEventListener('change', () => { model.set(useKey, c.checked); save(); calculate(); });
    b.addEventListener('change', () => {
      const v = parseValue(b.value);
      if (!Number.isNaN(v)) { model.set(key, v); save(); }
      calculate();
    });
  }

  showParams();
  calculate();

  return () => cleanupDarkMode();
}

export default { render };
