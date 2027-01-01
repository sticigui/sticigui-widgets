/**
 * Law of Large Numbers Widget
 *
 * Simulates trials that each succeed with the same chance and plots, trial
 * by trial, the number of successes minus the expected number, or the
 * percentage of successes minus the expected percentage. Follows SticiGui's
 * Stici_Lln: the first difference tends to grow as the trials go on, while
 * the second shrinks toward 0.
 *
 * Model state (the original's name, where it differs, in parentheses):
 * - p: the chance of success, from 0 to 1 (default 0.5)
 * - n: the number of trials, 1 to 20000 (default 800)
 * - mode: "number" or "percent" (percent: true is "percent") (default
 *   "number"); "count" and "proportion" are read too
 * - seed: random number seed (default 42)
 * - title
 *
 * As in the original, more trials extend the same run, a new chance of
 * success starts a new one, and switching between number and percent
 * shows the same run.
 */

import { PRNG } from '../../src/sim/prng.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar } from '../../src/utils/theme.mjs';
import { announceChanges, describeChart, linkLabels } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting, saveChanges } from '../../src/utils/settings.mjs';
import { createTextBar } from '../../src/utils/text-bar.mjs';
import { scaleLinear } from 'd3-scale';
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
const MAX_TRIALS = 20000;  // as in the original

/**
 * After each of the trials, the number of successes minus n p, or the
 * percentage of successes minus 100 p. `uniforms` decide the trials: a
 * success when u < p.
 */
export function differences(uniforms, p, percent) {
  let successes = 0;
  return uniforms.map((u, i) => {
    successes += u < p ? 1 : 0;
    const n = i + 1;
    // The original subtracted (n - 1) p, not n p
    return percent ? 100 * (successes / n - p) : successes - n * p;
  });
}

const tickLabel = (t) => String(Number(t.toPrecision(10)));

export function render({ model, el }) {
  injectStyles(el);
  const save = () => saveChanges(model);
  const title = firstSet(model, ['title']);
  let p = Math.max(0, Math.min(1, numberSetting(model, ['p'], 0.5)));
  let n = Math.max(1, Math.min(MAX_TRIALS, Math.round(numberSetting(model, ['n'], 800))));
  const modeSetting = String(firstSet(model, ['mode']) ?? '');
  let percent = ['percent', 'proportion'].includes(modeSetting) || booleanSetting(model, ['percent'], false);
  let seed = numberSetting(model, ['seed'], 42);

  // The run: one uniform number per trial, drawn as needed
  let prng = new PRNG(seed);
  let uniforms = [];
  const extendTo = (k) => { while (uniforms.length < k) uniforms.push(prng.nextFloat()); };

  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  const cleanupDarkMode = syncDarkMode(el, () => draw());

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }

  // The original's title line, which says what is plotted
  const heading = document.createElement('div');
  heading.className = 'sg-mb-2 sg-text-base sg-font-semibold sg-text-slate-800 dark:sg-text-stone-200';
  heading.setAttribute('data-testid', 'lln-heading');
  el.appendChild(heading);

  const chart = document.createElement('div');
  chart.style.width = '100%';
  chart.style.height = '320px';
  chart.setAttribute('data-testid', 'chart-container');
  el.appendChild(chart);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  chart.appendChild(svg);

  // The result, for screen readers and at a glance
  const status = document.createElement('div');
  status.className = 'sg-mt-2 sg-text-sm sg-text-slate-700 dark:sg-text-stone-300';
  status.setAttribute('data-testid', 'lln-status');
  announceChanges(status);
  el.appendChild(status);

  const controls = document.createElement('div');
  controls.className = 'sg-mt-4 sg-flex sg-flex-wrap sg-gap-x-6 sg-gap-y-3 sg-items-center';
  el.appendChild(controls);
  const chanceBar = createTextBar({
    label: 'Chance of success (%):', name: 'Chance of success in percent', testId: 'p',
    min: 0, max: 100, step: 1, value: Number((100 * p).toPrecision(10)),
    onChange: (v) => {
      p = v / 100;
      model.set('p', p);
      // A new chance of success, a new run, as in the original
      seed += 1;
      prng = new PRNG(seed);
      uniforms = [];
      save();
      update();
    },
  });
  const trialsBar = createTextBar({
    label: '# Trials:', name: 'Number of trials', testId: 'n',
    min: 1, max: MAX_TRIALS, step: 1, value: n,
    onChange: (v) => {
      n = Math.round(v);
      model.set('n', n);
      save();
      update();
    },
  });
  const modeButton = document.createElement('button');
  modeButton.type = 'button';
  modeButton.setAttribute('data-testid', 'mode-button');
  modeButton.className = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-rounded-md sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-bg-white dark:sg-bg-stone-900 hover:sg-bg-slate-100 dark:hover:sg-bg-stone-800 sg-cursor-pointer';
  modeButton.addEventListener('click', () => {
    percent = !percent;
    model.set('mode', percent ? 'percent' : 'number');
    save();
    update();
  });
  controls.append(chanceBar.group, trialsBar.group, modeButton);

  let data = [];

  function draw() {
    svg.replaceChildren();
    const box = chart.getBoundingClientRect();
    const width = box.width || 800;
    const height = box.height || 320;
    const margin = { top: 12, right: 16, bottom: 38, left: 56 };
    const xScale = scaleLinear().domain([0, n]).range([margin.left, width - margin.right]).nice();
    const lo = Math.min(0, ...data);
    const hi = Math.max(0, ...data);
    const yScale = scaleLinear().domain(lo === hi ? [lo - 1, hi + 1] : [lo, hi])
      .range([height - margin.bottom, margin.top]).nice();
    const axis = getCSSVar('--widget-border-dark', el);
    const text = getCSSVar('--widget-text-primary', el);
    const add = (tag, attrs, content) => {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      if (content !== undefined) node.textContent = content;
      svg.appendChild(node);
      return node;
    };
    const [y0, y1] = yScale.range();
    const [x0, x1] = xScale.range();
    add('line', { x1: x0, y1: y0, x2: x1, y2: y0, stroke: axis });
    add('line', { x1: x0, y1: y0, x2: x0, y2: y1, stroke: axis });
    // The expected value: a difference of 0
    add('line', { x1: x0, y1: yScale(0), x2: x1, y2: yScale(0), stroke: axis, 'stroke-dasharray': '4 3', 'data-testid': 'zero-line' });
    for (const t of xScale.ticks(8)) {
      add('line', { x1: xScale(t), y1: y0, x2: xScale(t), y2: y0 + 5, stroke: axis });
      add('text', { x: xScale(t), y: y0 + 18, 'text-anchor': 'middle', fill: text, 'font-size': '0.75rem', 'data-testid': 'x-tick' }, tickLabel(t));
    }
    for (const t of yScale.ticks(6)) {
      add('line', { x1: x0 - 5, y1: yScale(t), x2: x0, y2: yScale(t), stroke: axis });
      add('text', { x: x0 - 8, y: yScale(t), 'text-anchor': 'end', 'dominant-baseline': 'middle', fill: text, 'font-size': '0.75rem', 'data-testid': 'y-tick' }, tickLabel(t));
    }
    add('text', { x: (x0 + x1) / 2, y: height - 4, 'text-anchor': 'middle', fill: text, 'font-size': '0.8rem' }, 'Trials');
    if (data.length) {
      const d = data.map((v, i) => `${i ? 'L' : 'M'}${xScale(i + 1)},${yScale(v)}`).join('');
      add('path', { d, fill: 'none', stroke: getCSSVar('--widget-curve', el), 'stroke-width': 1.5, 'data-testid': 'difference-line' });
    }
  }

  function update() {
    extendTo(n);
    data = differences(uniforms.slice(0, n), p, percent);
    heading.textContent = percent
      ? 'Law of Large Numbers: %Successes - %Expected'
      : 'Law of Large Numbers: #Successes - #Expected';
    modeButton.textContent = percent ? 'Number' : 'Percent';
    modeButton.setAttribute('aria-label', percent ? 'Number: show the number of successes minus the expected number' : 'Percent: show the percentage of successes minus the expected percentage');
    const last = data[data.length - 1];
    status.textContent = percent
      ? `After ${n} trials: ${last >= 0 ? '+' : ''}${last.toFixed(2)} percentage points from ${tickLabel(100 * p)}%.`
      : `After ${n} trials: ${last >= 0 ? '+' : ''}${tickLabel(Number(last.toFixed(2)))} successes from the expected ${tickLabel(n * p)}.`;
    draw();
    describeChart(svg, `Line chart of the ${percent ? 'percentage of successes minus the expected percentage' : 'number of successes minus the expected number'} over ${n} trials, with chance of success ${tickLabel(100 * p)}%. ${status.textContent}`);
  }

  linkLabels(el);
  update();

  let lastWidth = chart.clientWidth;
  const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    if (chart.clientWidth !== lastWidth) {
      lastWidth = chart.clientWidth;
      draw();
    }
  });
  resizeObserver?.observe(chart);

  return () => {
    cleanupDarkMode();
    resizeObserver?.disconnect();
  };
}

export default { render };
