/**
 * Distribution Viewer Widget
 *
 * A normal, Student t or chi-square density curve with a highlighted range
 * whose area is reported. Follows SticiGui's Stici_NormHiLite.
 *
 * Model state (the original's name, where it had one, in parentheses):
 * - distribution (distribution): "normal", "t" or "chi_square"; the
 *   original's "Student-t" and "chi-square" too (default "normal")
 * - mean, sd (mean, SD): the normal curve's (default 0 and 1)
 * - df (df): degrees of freedom for t and chi-square (default 2)
 * - lo, hi (hiLiteLo, hiLiteHi): the range to highlight (default 0 and 0)
 * - df_control: show the degrees of freedom control, for t and chi-square
 *   (default true)
 * - distribution_control: show a menu of distributions (default false; the
 *   original had none)
 * - mean_sd_control (`show_mean_sd_sliders` too): show boxes for the normal
 *   curve's mean and SD (default false)
 * - title
 *
 * Numbers may be given as strings.
 */

import { scaleLinear } from 'd3-scale';
import {
  normalPDF, normalCDF, tPDF, tCDF, chiSquarePDF, chiSquareCDF,
} from '../../src/math/stats-math.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar } from '../../src/utils/theme.mjs';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting, findChoice } from '../../src/utils/settings.mjs';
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

export const DISTRIBUTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 't', label: 'Student t', aliases: ['Student-t', 'student t', 'student'] },
  { value: 'chi_square', label: 'Chi-square', aliases: ['chi-square', 'chisquare', 'chi-squared', 'chi_squared'] },
];

// As in the original
const DF_MAX = 350;

/**
 * The distribution's density, cdf and plotted range: the normal over 5 SDs
 * either side of its mean (the original kept -5 to 5 whatever the mean and
 * SD), t from -6 to 6, chi-square from 0 to 6 df.
 */
export function distributionOf(name, { mean, sd, df }) {
  if (name === 't') {
    return { pdf: (x) => tPDF(x, df), cdf: (x) => tCDF(x, df), range: [-6, 6] };
  }
  if (name === 'chi_square') {
    return {
      pdf: (x) => (x < 0 ? 0 : chiSquarePDF(x, df)),
      cdf: (x) => (x <= 0 ? 0 : chiSquareCDF(x, df)),
      range: [0, 6 * df],
    };
  }
  return { pdf: (x) => normalPDF(x, mean, sd), cdf: (x) => normalCDF(x, mean, sd), range: [mean - 5 * sd, mean + 5 * sd] };
}

/** The area from lo to hi, never negative (the original's went negative). */
export function areaBetween(dist, lo, hi) {
  return hi > lo ? Math.max(0, dist.cdf(hi) - dist.cdf(lo)) : 0;
}

const tickLabel = (t) => String(Number(t.toPrecision(10)));

let instanceCount = 0;

export function render({ model, el }) {
  injectStyles(el);
  const clipId = `distribution-viewer${++instanceCount}-area`;
  const num = (names, fallback) => numberSetting(model, names, fallback);
  const bool = (names, fallback) => booleanSetting(model, names, fallback);

  const title = firstSet(model, ['title']);
  const distSetting = firstSet(model, ['distribution']);
  const found = findChoice(distSetting ?? 'normal', DISTRIBUTIONS);
  if (!found) {
    el.textContent = `Unknown distribution: ${distSetting}`;
    return () => {};
  }
  let distribution = found.value;
  let mean = num(['mean'], 0);
  let sd = Math.max(1e-9, num(['sd', 'SD'], 1));
  let df = Math.max(1, Math.min(DF_MAX, Math.round(num(['df'], 2))));
  let lo = num(['lo', 'hiLiteLo'], 0);
  let hi = num(['hi', 'hiLiteHi'], 0);
  const dfControl = bool(['df_control'], true);
  const distributionControl = bool(['distribution_control'], false);
  const meanSdControl = bool(['mean_sd_control', 'show_mean_sd_sliders'], false);

  const dist = () => distributionOf(distribution, { mean, sd, df });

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

  // The port's own controls: a menu of distributions, and the normal's mean
  // and SD
  const top = row();
  let distSelect = null;
  if (distributionControl) {
    distSelect = document.createElement('select');
    distSelect.className = INPUT_CLASS;
    distSelect.setAttribute('data-testid', 'distribution-select');
    for (const d of DISTRIBUTIONS) distSelect.add(new Option(d.label, d.value));
    distSelect.value = distribution;
    top.appendChild(labelled('Distribution:', distSelect));
  }
  const numberBox = (testId, value, attrs) => {
    const box = document.createElement('input');
    box.type = 'number';
    box.className = INPUT_CLASS;
    box.style.width = '7rem';
    box.value = value;
    Object.assign(box, attrs);
    box.setAttribute('data-testid', testId);
    return box;
  };
  const meanSdGroup = document.createElement('div');
  meanSdGroup.className = 'sg-flex sg-flex-wrap sg-gap-4 sg-items-center';
  const meanBox = numberBox('mean-input', mean, { step: 0.1 });
  const sdBox = numberBox('sd-input', sd, { step: 0.1, min: 0.01 });
  if (meanSdControl) {
    meanSdGroup.append(labelled('Mean:', meanBox), labelled('SD:', sdBox));
    top.appendChild(meanSdGroup);
  }
  if (top.childElementCount) el.appendChild(top);

  const chartContainer = document.createElement('div');
  chartContainer.style.width = '100%';
  chartContainer.style.height = '320px';
  chartContainer.setAttribute('data-testid', 'chart-container');
  el.appendChild(chartContainer);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  chartContainer.appendChild(svg);

  const areaDisplay = document.createElement('div');
  areaDisplay.className = 'sg-my-3 sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  areaDisplay.setAttribute('data-testid', 'prob-display');
  announceChanges(areaDisplay);
  el.appendChild(areaDisplay);

  // Lower and upper endpoints, and degrees of freedom, as in the original
  const bottom = row();
  const [r0, r1] = dist().range;
  const loBar = createTextBar({
    label: 'Lower endpoint:', name: 'Lower endpoint', testId: 'lo', min: r0, max: r1, step: 0.001, value: lo,
    onChange: (v) => { lo = v; model.set('lo', v); update(); },
  });
  const hiBar = createTextBar({
    label: 'Upper endpoint:', name: 'Upper endpoint', testId: 'hi', min: r0, max: r1, step: 0.001, value: hi,
    onChange: (v) => { hi = v; model.set('hi', v); update(); },
  });
  const dfBar = createTextBar({
    label: 'Deg. of Freedom:', name: 'Degrees of freedom', testId: 'df', min: 1, max: DF_MAX, step: 1, value: df,
    onChange: (v) => { df = Math.round(v); model.set('df', df); setRange(); update(); },
  });
  bottom.append(loBar.group, hiBar.group, dfBar.group);
  el.appendChild(bottom);

  function setRange() {
    const [a, b] = dist().range;
    loBar.setRange(a, b);
    hiBar.setRange(a, b);
    // The range doesn't move the endpoints the page set
    loBar.set(lo);
    hiBar.set(hi);
  }

  function showControls() {
    // hidden alone loses to the groups' flex display
    const show = (node, on) => { node.hidden = !on; node.style.display = on ? '' : 'none'; };
    show(dfBar.group, dfControl && distribution !== 'normal');
    show(meanSdGroup, distribution === 'normal');
  }

  function renderChart() {
    svg.replaceChildren();
    const d = dist();
    const [x0, x1] = d.range;
    const rect = chartContainer.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 320;
    const margin = { top: 15, right: 20, bottom: 30, left: 20 };
    const xScale = scaleLinear().domain([x0, x1]).range([margin.left, width - margin.right]);
    // The curve, sampled across the axis. Chi-square with 1 df has no
    // highest point, so the scale fits the curve away from 0.
    const xs = Array.from({ length: 401 }, (_, i) => x0 + (i / 400) * (x1 - x0));
    const ys = xs.map((x) => d.pdf(x));
    const top = Math.max(...ys.filter((y, i) => Number.isFinite(y) && !(distribution === 'chi_square' && i < 2))) || 1;
    const yScale = scaleLinear().domain([0, top]).range([height - margin.bottom, margin.top]);
    const py = (y) => Math.max(margin.top - 5, yScale(Number.isFinite(y) ? y : top * 2));
    const pathOf = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${xScale(x)},${py(y)}`).join('');

    const g = document.createElementNS(SVG_NS, 'g');
    const defs = document.createElementNS(SVG_NS, 'defs');
    const clip = document.createElementNS(SVG_NS, 'clipPath');
    clip.setAttribute('id', clipId);
    const clipRect = document.createElementNS(SVG_NS, 'rect');
    clipRect.setAttribute('x', margin.left);
    clipRect.setAttribute('y', 0);
    clipRect.setAttribute('width', width - margin.left - margin.right);
    clipRect.setAttribute('height', height);
    clip.appendChild(clipRect);
    defs.appendChild(clip);
    g.appendChild(defs);

    // The highlighted area under the curve, exactly from lo to hi
    const a = Math.max(lo, x0);
    const b = Math.min(hi, x1);
    if (b > a) {
      const inside = [a, ...xs.filter((x) => x > a && x < b), b].map((x) => [x, d.pdf(x)]);
      const area = document.createElementNS(SVG_NS, 'path');
      area.setAttribute('d', `${pathOf(inside)}L${xScale(b)},${yScale(0)}L${xScale(a)},${yScale(0)}Z`);
      area.setAttribute('fill', getCSSVar('--widget-bar-highlight', el));
      area.setAttribute('stroke', getCSSVar('--widget-border-dark', el));
      area.setAttribute('stroke-width', '1');
      area.setAttribute('clip-path', `url(#${clipId})`);
      area.setAttribute('data-testid', 'highlight-area');
      Object.assign(area.dataset, { lo: a, hi: b });
      g.appendChild(area);
    }

    const curve = document.createElementNS(SVG_NS, 'path');
    curve.setAttribute('d', pathOf(xs.map((x, i) => [x, ys[i]])));
    curve.setAttribute('fill', 'none');
    curve.setAttribute('stroke', getCSSVar('--widget-curve', el));
    curve.setAttribute('stroke-width', '2');
    curve.setAttribute('clip-path', `url(#${clipId})`);
    curve.setAttribute('data-testid', 'density-curve');
    Object.assign(curve.dataset, { lo: x0, hi: x1, distribution });
    g.appendChild(curve);

    // The horizontal axis; no vertical axis, as in the original
    const axisColor = getCSSVar('--widget-border-dark', el);
    const text = getCSSVar('--widget-text-primary', el);
    const base = yScale(0);
    const line = (x1a, y1a, x2a, y2a) => {
      const l = document.createElementNS(SVG_NS, 'line');
      for (const [k, v] of Object.entries({ x1: x1a, y1: y1a, x2: x2a, y2: y2a, stroke: axisColor })) l.setAttribute(k, v);
      g.appendChild(l);
    };
    line(xScale(x0), base, xScale(x1), base);
    for (const t of xScale.ticks(10)) {
      line(xScale(t), base, xScale(t), base + 5);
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
    svg.appendChild(g);
  }

  function describe() {
    const name = distribution === 'normal' ? `normal curve with mean ${mean} and SD ${sd}`
      : distribution === 't' ? `Student t curve with ${df} degrees of freedom`
        : `chi-square curve with ${df} degrees of freedom`;
    return `The ${name}, highlighted from ${lo} to ${hi}`;
  }

  function update() {
    const p = areaBetween(dist(), lo, hi);
    areaDisplay.textContent = `Selected area: ${(100 * p).toFixed(2)}%`;
    renderChart();
    describeChart(svg, `${describe()}. ${areaDisplay.textContent}.`);
  }

  distSelect?.addEventListener('change', () => {
    distribution = distSelect.value;
    model.set('distribution', distribution);
    showControls();
    setRange();
    update();
  });
  meanBox.addEventListener('change', () => {
    const v = Number(meanBox.value);
    if (meanBox.value.trim() === '' || !Number.isFinite(v)) { meanBox.value = mean; return; }
    mean = v;
    model.set('mean', mean);
    setRange();
    update();
  });
  sdBox.addEventListener('change', () => {
    const v = Number(sdBox.value);
    if (!(v > 0)) { sdBox.value = sd; return; }
    sd = v;
    model.set('sd', sd);
    setRange();
    update();
  });

  linkLabels(el);
  showControls();
  update();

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
