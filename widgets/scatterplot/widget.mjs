/**
 * Scatterplot Widget
 *
 * A scatterplot with SD lines, the SD line, the graph of averages, the
 * regression line and a residual plot. Follows SticiGui's Stici_Scatterplot,
 * which plots one of three kinds of data:
 *
 * - data from files or a table: `files` (a list of URLs of JSON or CSV
 *   files, offered in a menu) or `data` (rows, a URL, or named datasets),
 *   with menus for the x and y variables;
 * - given points: `x` and `y`, lists of numbers of the same length;
 * - generated points: `n` points whose correlation is exactly `r`, with
 *   controls for r and n.
 *
 * Model state (the original's name, where it had one, in parentheses):
 * - title
 * - x_var (Xinit), y_var (Yinit): the variables to plot first; by default
 *   the fourth and third fields, as in the original
 * - show_sd_lines (showSDs), show_sd_line (showSdLine), show_graph_of_averages
 *   (showGraphOfAve), show_regression (showRegress), show_residuals
 *   (showResiduals): what to show at first (default false)
 * - sd_lines_control (sdButton), sd_line_control (sdLineButton),
 *   graph_of_averages_control (graphAveButton), regression_control
 *   (regressButton), residuals_control (residualsButton): show the control
 *   (default true)
 * - add_points (addPoints): let the reader add points (default true)
 * - include_added_points: use added points in the statistics (default false)
 * - show_r (showR): show the correlation coefficient (default true)
 * - r_controls (showRBar): for generated points, show the r and n controls
 *   (default true; the r control only if show_r)
 * - graph_of_averages_bins (graphOfAvePoints): default 9
 * - show_point_of_averages: default true
 * - seed: for generated points (default 42)
 *
 * Numbers and booleans may be given as strings. The original's addPointsButton,
 * sdButtons, residualButton and urlBox did nothing there and are ignored.
 */

import { scaleLinear } from 'd3-scale';
import { fetchData, tableToRows } from '../../src/utils/fetchData.mjs';
import { mean, sd } from '../../src/math/stats-math.mjs';
import { PRNG } from '../../src/sim/prng.mjs';
import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar } from '../../src/utils/theme.mjs';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';
import { createAddPointForm } from '../../src/utils/add-point.mjs';
import { firstSet, numberSetting, booleanSetting } from '../../src/utils/settings.mjs';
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
const N_MIN = 3;
const N_MAX = 200;

/** Parse numbers from a list or a comma/space-separated string. */
function parseNumbers(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/[,\s]+/).filter(Boolean);
  return raw.map(Number);
}

/** A field that is a comment, not a variable (such as "//state"). */
const isComment = (field) => String(field).includes('//');
const uncomment = (v) => String(v ?? '').replace(/\//g, '');

/** The correlation coefficient of paired lists (NaN if either is constant). */
export function correlation(x, y) {
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/**
 * `n` points whose correlation coefficient is exactly `r`, from normal
 * draws, scaled to run from 1 to 9.5 on each axis, as the original's
 * cNormPoints. One point sits at (5.5, 5.5); two points can only have r of
 * -1, 0 or 1, so r is rounded to the nearest of those.
 */
export function correlatedPoints(n, r, prng) {
  r = Math.max(-1, Math.min(1, r));
  if (n < 1) return { x: [], y: [] };
  if (n === 1) return { x: [5.5], y: [5.5] };
  if (n === 2) {
    const s = Math.round(r);
    return { x: [-10, 10], y: [-10 * s, 10 * s] };
  }
  let x;
  let e;
  // The residual is zero only if the draws are collinear: draw again
  do {
    x = Array.from({ length: n }, () => prng.nextNormal(0, 1));
    const y = Array.from({ length: n }, () => prng.nextNormal(0, 1));
    const mx = mean(x);
    const sx = sd(x);
    x = x.map((v) => (v - mx) / sx);
    // y less its least-squares fit on x: mean 0 and uncorrelated with x.
    // (The original subtracted a fit that missed the mean when r and the
    // draws' correlation had opposite signs, which made r come out small.)
    const my = mean(y);
    const b = mean(x.map((xi, i) => xi * (y[i] - my)));
    e = y.map((yi, i) => yi - my - b * x[i]);
  } while (sd(e) === 0);
  const se = sd(e);
  const y = x.map((xi, i) => r * xi + Math.sqrt(1 - r * r) * e[i] / se);
  const scale = (v) => {
    const lo = Math.min(...v);
    const hi = Math.max(...v);
    return v.map((t) => (hi > lo ? (t - lo) * 8.5 / (hi - lo) + 1 : 5.5));
  };
  return { x: scale(x), y: scale(y) };
}

/** A tick label: as few digits as show the value. */
const tickLabel = (t) => String(Number(t.toPrecision(10)));

let scatterplotInstanceCount = 0;

export async function render({ model, el }) {
  const clipId = `scatterplot${++scatterplotInstanceCount}-plot-area`;
  injectStyles(el);

  const num = (names, fallback) => numberSetting(model, names, fallback);
  const bool = (names, fallback) => booleanSetting(model, names, fallback);

  const title = firstSet(model, ['title']);
  const sdLinesControl = bool(['sd_lines_control', 'sdButton'], true);
  const sdLineControl = bool(['sd_line_control', 'sdLineButton'], true);
  const goaControl = bool(['graph_of_averages_control', 'graphAveButton'], true);
  const regressionControl = bool(['regression_control', 'regressButton'], true);
  const residualsControl = bool(['residuals_control', 'residualsButton'], true);
  const addPoints = bool(['add_points', 'addPoints'], true);
  const showR = bool(['show_r', 'showR'], true);
  const rControls = bool(['r_controls', 'showRBar'], true);
  const goaBins = Math.max(1, Math.round(num(['graph_of_averages_bins', 'graphOfAvePoints'], 9)));

  const showPointOfAverages = bool(['show_point_of_averages'], true);
  let showSDLines = bool(['show_sd_lines', 'showSDs'], false);
  let showSDLine = bool(['show_sd_line', 'showSdLine'], false);
  let showGraphOfAverages = bool(['show_graph_of_averages', 'showGraphOfAve'], false);
  let showRegression = bool(['show_regression', 'showRegress'], false);
  let showResiduals = bool(['show_residuals', 'showResiduals'], false);
  let includeAddedPoints = bool(['include_added_points'], false);

  // The kind of data, in the original's order of precedence
  const files = firstSet(model, ['files']);
  const dataSpec = firstSet(model, ['data']);
  const external = files !== undefined || dataSpec !== undefined;
  const generated = !external && (firstSet(model, ['n']) !== undefined || firstSet(model, ['r']) !== undefined);
  const manual = !external && !generated;

  let datasets = {};
  if (external) {
    const spec = files !== undefined
      ? Object.fromEntries([].concat(files).map((url) => [String(url).replace(/^.*[\\/]/, ''), url]))
      : dataSpec;
    // Fetch only when there is something to fetch, so that otherwise the
    // widget is drawn at once
    const remote = typeof spec === 'string'
      || (spec && !Array.isArray(spec) && Object.values(spec).some((v) => typeof v === 'string'));
    try {
      datasets = remote ? await fetchData(spec)
        : Array.isArray(spec) ? { default: tableToRows(spec) }
          : Object.fromEntries(Object.entries(spec ?? {}).map(([k, v]) => [k, tableToRows(v)]));
    } catch (error) {
      console.error('[scatterplot] Error loading data:', error);
      el.textContent = `Error loading data: ${error.message}`;
      return () => {};
    }
  }
  const datasetNames = Object.keys(datasets);
  let currentDataset = datasetNames[0] ?? 'default';
  let data = [];
  let variables = [];
  let fields = [];
  let xVar = null;
  let yVar = null;

  let manualX = [];
  let manualY = [];
  if (manual) {
    manualX = parseNumbers(firstSet(model, ['x']) ?? []);
    manualY = parseNumbers(firstSet(model, ['y']) ?? []);
    if (manualX.length !== manualY.length) {
      el.textContent = 'Invalid data: x and y have different numbers of values.';
      return () => {};
    }
  }

  let n = Math.max(1, Math.min(N_MAX, Math.round(num(['n'], 50))));
  let r = Math.max(-1, Math.min(1, num(['r'], 0)));
  const seed = num(['seed'], 42);
  let generatedPoints = { x: [], y: [] };
  function generate() {
    generatedPoints = correlatedPoints(n, r, new PRNG(seed));
  }

  let addedPoints = [];

  // ---- Layout ----

  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  const cleanupDarkMode = syncDarkMode(el, () => renderChart());

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }

  const labelled = (text, control) => {
    const group = document.createElement('div');
    group.className = 'sg-flex sg-items-center sg-gap-2.5';
    const label = document.createElement('label');
    label.textContent = text;
    label.className = LABEL_CLASS;
    group.append(label, control);
    return group;
  };

  const topControls = document.createElement('div');
  topControls.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-4 sg-items-center';

  // Data: a menu of datasets, and of the variables to plot
  let datasetSelect = null;
  let xVarSelect = null;
  let yVarSelect = null;
  if (external) {
    if (datasetNames.length > 1) {
      datasetSelect = document.createElement('select');
      datasetSelect.className = INPUT_CLASS;
      datasetSelect.setAttribute('data-testid', 'dataset-select');
      for (const name of datasetNames) datasetSelect.add(new Option(name, name));
      topControls.appendChild(labelled('Data:', datasetSelect));
    }
    yVarSelect = document.createElement('select');
    yVarSelect.className = INPUT_CLASS;
    yVarSelect.setAttribute('data-testid', 'y-var-select');
    xVarSelect = document.createElement('select');
    xVarSelect.className = INPUT_CLASS;
    xVarSelect.setAttribute('data-testid', 'x-var-select');
    topControls.append(labelled('Y Variable:', yVarSelect), labelled('vs. X Variable:', xVarSelect));
  }

  // Generated points: r and n, each a box and a slider
  function sliderPair(name, label, testId, min, max, step, value, onChange) {
    const box = document.createElement('input');
    box.type = 'number';
    Object.assign(box, { min, max, step });
    box.value = value;
    box.className = INPUT_CLASS;
    box.style.width = '6rem';
    box.setAttribute('data-testid', `${testId}-input`);
    const slider = document.createElement('input');
    slider.type = 'range';
    Object.assign(slider, { min, max, step });
    slider.value = value;
    slider.style.width = '150px';
    slider.setAttribute('data-testid', `${testId}-slider`);
    slider.setAttribute('aria-label', name);
    const group = labelled(label, box);
    group.appendChild(slider);
    topControls.appendChild(group);
    slider.addEventListener('input', () => {
      box.value = slider.value;
      onChange(Number(slider.value));
    });
    box.addEventListener('change', () => {
      const v = Number(box.value);
      if (box.value.trim() === '' || !Number.isFinite(v)) { box.value = slider.value; return; }
      const clamped = Math.max(min, Math.min(max, v));
      box.value = clamped;
      slider.value = clamped;
      onChange(clamped);
    });
  }
  if (generated && rControls) {
    if (showR) {
      sliderPair('Correlation coefficient', 'r:', 'r', -1, 1, 0.001, r, (v) => {
        r = v;
        model.set('r', r);
        regenerate();
      });
    }
    sliderPair('Number of points', 'n:', 'n', N_MIN, N_MAX, 1, n, (v) => {
      n = Math.round(v);
      model.set('n', n);
      regenerate();
    });
  }
  if (topControls.childElementCount) el.appendChild(topControls);

  // Overlay toggles, each shown unless the page turns it off
  const toggles = document.createElement('div');
  toggles.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-4 sg-items-center';
  function toggle(show, label, checked, testId, key, onChange) {
    if (!show) return null;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = checked;
    checkbox.className = 'sg-w-4 sg-h-4 sg-accent-blue-600 sg-cursor-pointer';
    checkbox.setAttribute('data-testid', testId);
    // The label holds its checkbox, which names it
    const labelEl = document.createElement('label');
    labelEl.className = `${LABEL_CLASS} sg-cursor-pointer sg-flex sg-items-center sg-gap-2.5`;
    labelEl.append(checkbox, label);
    toggles.appendChild(labelEl);
    checkbox.addEventListener('change', () => {
      onChange(checkbox.checked);
      model.set(key, checkbox.checked);
      renderChart();
      updateStats();
    });
    return checkbox;
  }
  toggle(sdLinesControl, 'SDs', showSDLines, 'show-sd-lines-checkbox', 'show_sd_lines', (v) => { showSDLines = v; });
  toggle(sdLineControl, 'SD Line', showSDLine, 'show-sd-line-checkbox', 'show_sd_line', (v) => { showSDLine = v; });
  toggle(goaControl, 'Graph of Averages', showGraphOfAverages, 'show-goa-checkbox', 'show_graph_of_averages', (v) => { showGraphOfAverages = v; });
  toggle(regressionControl, 'Regression Line', showRegression, 'show-regression-checkbox', 'show_regression', (v) => { showRegression = v; });
  toggle(residualsControl, 'Plot Residuals', showResiduals, 'show-residuals-checkbox', 'show_residuals', (v) => { showResiduals = v; });
  toggle(addPoints, 'Use Added Points', includeAddedPoints, 'include-added-checkbox', 'include_added_points', (v) => { includeAddedPoints = v; });

  let clearButton = null;
  if (addPoints) {
    clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.textContent = 'Clear Added Points';
    clearButton.className = BUTTON_CLASS;
    clearButton.setAttribute('data-testid', 'clear-button');
    toggles.appendChild(clearButton);
  }

  // List Data and Univariate Stats, for data from files, as in the original
  let listDataBtn = null;
  let statsBtn = null;
  if (external) {
    listDataBtn = document.createElement('button');
    listDataBtn.type = 'button';
    listDataBtn.textContent = 'List Data';
    listDataBtn.className = BUTTON_CLASS;
    listDataBtn.setAttribute('data-testid', 'list-data-button');
    statsBtn = document.createElement('button');
    statsBtn.type = 'button';
    statsBtn.textContent = 'Univariate Stats';
    statsBtn.className = BUTTON_CLASS;
    statsBtn.setAttribute('data-testid', 'univariate-stats-button');
    toggles.append(listDataBtn, statsBtn);
  }
  if (toggles.childElementCount) el.appendChild(toggles);

  // Keyboard alternative to clicking the chart, in data units
  if (addPoints) {
    el.appendChild(createAddPointForm((x, y) => {
      addedPoints.push({ x, y });
      renderChart();
      updateStats();
    }));
  }

  // The correlation coefficient
  const stats = document.createElement('div');
  stats.className = 'sg-mb-4 sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  stats.setAttribute('data-testid', 'stats-display');
  announceChanges(stats);
  el.appendChild(stats);

  const chartContainer = document.createElement('div');
  chartContainer.style.width = '100%';
  chartContainer.style.height = '500px';
  chartContainer.style.border = '1px solid var(--widget-border-light)';
  chartContainer.style.borderRadius = '4px';
  chartContainer.style.background = 'var(--widget-bg-primary)';
  chartContainer.setAttribute('data-testid', 'chart-container');
  el.appendChild(chartContainer);

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  if (addPoints) svg.style.cursor = 'crosshair';
  chartContainer.appendChild(svg);

  // The data coordinates under the pointer, as in the original
  const cursorPos = document.createElement('div');
  cursorPos.className = 'sg-mt-1 sg-text-sm sg-text-slate-700 dark:sg-text-stone-300 sg-font-mono';
  cursorPos.style.minHeight = '1.25rem';
  cursorPos.setAttribute('data-testid', 'cursor-position');
  el.appendChild(cursorPos);

  // ---- List Data: a table below the chart whose rows select points ----

  // Rows selected in List Data, and the row whose point is highlighted while
  // the pointer is over it or its checkbox has focus
  const selectedRows = new Set();
  let activeRow = null;
  let pointByRow = new Map();
  let pointGroup = null;

  function stylePoint(row) {
    const circle = pointByRow.get(row);
    if (!circle) return;
    const active = row === activeRow;
    const selected = selectedRows.has(row);
    circle.setAttribute('r', active ? '6' : selected ? '4.5' : '3');
    circle.setAttribute('fill', active ? '#fff799' : selected ? '#e0ffff' : getCSSVar('--widget-data-point', el));
    circle.setAttribute('stroke', active || selected ? getCSSVar('--widget-text-primary', el) : getCSSVar('--widget-border-light', el));
    circle.setAttribute('stroke-width', active ? '2' : selected ? '1' : '0.5');
    circle.dataset.selected = String(selected);
    circle.dataset.active = String(active);
  }

  function raisePoint(row) {
    const circle = pointByRow.get(row);
    if (circle && pointGroup) pointGroup.appendChild(circle);
  }

  function setActiveRow(row) {
    const previous = activeRow;
    activeRow = row;
    if (previous !== null) stylePoint(previous);
    if (row !== null) { stylePoint(row); raisePoint(row); }
  }

  function toggleRow(row, tr, checkbox) {
    if (selectedRows.has(row)) selectedRows.delete(row); else selectedRows.add(row);
    const on = selectedRows.has(row);
    checkbox.checked = on;
    tr.classList.toggle('sg-bg-cyan-50', on);
    tr.classList.toggle('dark:sg-bg-cyan-950', on);
    stylePoint(row);
    if (on) raisePoint(row);
  }

  const listPanel = document.createElement('div');
  listPanel.id = `sg-list-data-${Math.random().toString(36).slice(2, 9)}`;
  listPanel.className = 'sg-mt-4 sg-border sg-border-slate-200 dark:sg-border-stone-700 sg-rounded-md';
  listPanel.style.maxHeight = '320px';
  listPanel.style.overflow = 'auto';
  listPanel.hidden = true;
  listPanel.setAttribute('data-testid', 'list-data-panel');
  if (listDataBtn) {
    listDataBtn.setAttribute('aria-expanded', 'false');
    listDataBtn.setAttribute('aria-controls', listPanel.id);
  }

  function buildListPanel() {
    listPanel.replaceChildren();
    if (!data || data.length === 0) return;
    const table = document.createElement('table');
    table.className = 'sg-w-full sg-text-left sg-border-collapse sg-text-sm sg-text-slate-900 dark:sg-text-stone-100';
    const caption = document.createElement('caption');
    caption.className = 'sg-text-left sg-p-2 sg-text-slate-700 dark:sg-text-stone-300';
    caption.textContent = `Data: ${currentDataset}. Select rows to highlight their points.`;
    table.appendChild(caption);

    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const col of ['Select', ...fields.map(uncomment)]) {
      const th = document.createElement('th');
      // Headings stay in view while the rows scroll
      th.className = 'sg-px-2 sg-py-1 sg-border-b sg-border-slate-200 dark:sg-border-stone-700 sg-bg-white dark:sg-bg-stone-900';
      th.style.position = 'sticky';
      th.style.top = '0';
      th.textContent = col;
      headerRow.appendChild(th);
    }
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    data.forEach((row, i) => {
      const tr = document.createElement('tr');
      tr.className = 'sg-cursor-pointer hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800';
      tr.dataset.row = i;
      tr.setAttribute('data-testid', 'list-data-row');
      const selectCell = document.createElement('td');
      selectCell.className = 'sg-px-2 sg-py-1';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'sg-w-4 sg-h-4 sg-accent-blue-600 sg-cursor-pointer';
      checkbox.setAttribute('aria-label', `Select row ${i + 1}`);
      checkbox.checked = selectedRows.has(i);
      selectCell.appendChild(checkbox);
      tr.appendChild(selectCell);
      for (const col of fields) {
        const td = document.createElement('td');
        td.className = 'sg-px-2 sg-py-1';
        td.textContent = isComment(col) ? uncomment(row[col]) : row[col];
        tr.appendChild(td);
      }
      if (selectedRows.has(i)) tr.classList.add('sg-bg-cyan-50', 'dark:sg-bg-cyan-950');

      // A click anywhere in the row toggles it; the checkbox toggles itself
      checkbox.addEventListener('change', () => {
        checkbox.checked = !checkbox.checked;
        toggleRow(i, tr, checkbox);
      });
      tr.addEventListener('click', (e) => {
        if (e.target !== checkbox) toggleRow(i, tr, checkbox);
      });
      tr.addEventListener('mouseenter', () => setActiveRow(i));
      tr.addEventListener('mouseleave', () => { if (activeRow === i) setActiveRow(null); });
      checkbox.addEventListener('focus', () => setActiveRow(i));
      checkbox.addEventListener('blur', () => { if (activeRow === i) setActiveRow(null); });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    listPanel.appendChild(table);
  }

  function toggleListPanel() {
    const open = listPanel.hidden;
    if (open) buildListPanel();
    listPanel.hidden = !open;
    listDataBtn.setAttribute('aria-expanded', String(open));
    if (!open) setActiveRow(null);
  }

  function getPercentile(arr, p) {
    if (arr.length === 0) return 0;
    if (p <= 0) return arr[0];
    if (p >= 100) return arr[arr.length - 1];
    const index = (arr.length - 1) * p / 100;
    const lower = Math.floor(index);
    const upper = lower + 1;
    const weight = index % 1;
    if (upper >= arr.length) return arr[lower];
    return arr[lower] * (1 - weight) + arr[upper] * weight;
  }

  function showStatsModal() {
    if (!data || data.length === 0) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'sg-widget-root';
    const overlay = document.createElement('div');
    overlay.className = 'sg-fixed sg-inset-0 sg-bg-black/50 sg-flex sg-items-center sg-justify-center sg-z-50';
    overlay.setAttribute('data-testid', 'univariate-stats-modal');
    const modalContent = document.createElement('div');
    modalContent.className = 'sg-bg-white dark:sg-bg-stone-900 sg-p-6 sg-rounded-xl sg-shadow-xl sg-max-w-2xl sg-w-full sg-max-h-[90vh] sg-flex sg-flex-col';

    const header = document.createElement('div');
    header.className = 'sg-flex sg-justify-between sg-items-center sg-mb-4';
    const heading = document.createElement('h3');
    heading.className = 'sg-m-0 sg-text-xl sg-font-semibold sg-text-slate-900 dark:sg-text-stone-100';
    heading.textContent = `Univariate Statistics: ${currentDataset}`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sg-text-2xl sg-cursor-pointer sg-bg-transparent sg-border-none sg-text-slate-500 hover:sg-text-slate-700 dark:sg-text-stone-400 dark:hover:sg-text-stone-200';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.setAttribute('data-testid', 'modal-close-button');
    closeBtn.onclick = () => el.removeChild(wrapper);
    header.append(heading, closeBtn);
    modalContent.appendChild(header);

    const tableContainer = document.createElement('div');
    tableContainer.style.overflowX = 'auto';
    const table = document.createElement('table');
    table.className = 'sg-w-full sg-text-left sg-border-collapse sg-text-sm sg-text-slate-900 dark:sg-text-stone-100';
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const col of ['Variable', 'Cases', 'Mean', 'SD', 'Min', 'LQ', 'Median', 'UQ', 'Max']) {
      const th = document.createElement('th');
      th.textContent = col;
      headerRow.appendChild(th);
    }
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const variable of variables) {
      const values = data.map((row) => parseFloat(row[variable])).filter((v) => !isNaN(v));
      if (values.length === 0) continue;
      const sorted = [...values].sort((a, b) => a - b);
      const tr = document.createElement('tr');
      const tdVar = document.createElement('td');
      tdVar.textContent = variable;
      const tdN = document.createElement('td');
      tdN.textContent = values.length;
      tr.append(tdVar, tdN);
      for (const val of [mean(values), sd(values), sorted[0], getPercentile(sorted, 25),
        getPercentile(sorted, 50), getPercentile(sorted, 75), sorted[sorted.length - 1]]) {
        const td = document.createElement('td');
        td.textContent = Number.isInteger(val) ? val : val.toFixed(2);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    tableContainer.appendChild(table);
    modalContent.appendChild(tableContainer);
    overlay.appendChild(modalContent);
    overlay.onclick = (e) => {
      if (e.target === overlay) el.removeChild(wrapper);
    };
    wrapper.appendChild(overlay);
    el.appendChild(wrapper);
  }

  // ---- Data ----

  function loadDataset(name) {
    data = datasets[name] || [];
    currentDataset = name;
    fields = data.length ? Object.keys(data[0]) : [];
    variables = fields.filter((v) => !isComment(v) && data.some((row) => Number.isFinite(parseFloat(row[v]))));

    // The current variable if the data has it, else the page's choice, else
    // the fourth and third fields, as in the original
    const pick = (current, initial, index, fallback) => {
      for (const v of [current, initial, fields[index]]) if (v != null && variables.includes(v)) return v;
      return variables[fallback] ?? variables[0] ?? null;
    };
    xVar = pick(xVar, firstSet(model, ['x_var', 'Xinit']), 3, 0);
    yVar = pick(yVar, firstSet(model, ['y_var', 'Yinit']), 2, 1);

    for (const select of [xVarSelect, yVarSelect]) {
      select.replaceChildren(...variables.map((v) => new Option(v, v)));
    }
    xVarSelect.value = xVar ?? '';
    yVarSelect.value = yVar ?? '';
  }

  /** The plotted points (not the added ones), each with its row. */
  function basePoints() {
    if (external) {
      const points = [];
      data.forEach((row, i) => {
        const x = parseFloat(row[xVar]);
        const y = parseFloat(row[yVar]);
        if (Number.isFinite(x) && Number.isFinite(y)) points.push({ x, y, row: i });
      });
      return points;
    }
    const { x, y } = generated ? generatedPoints : { x: manualX, y: manualY };
    return x.map((xi, i) => ({ x: xi, y: y[i], row: i })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  }

  /** The points the statistics use: added points only if asked. */
  const usedPoints = () => (includeAddedPoints ? [...basePoints(), ...addedPoints] : basePoints());

  /** Means, SDs (dividing by n), r and the regression slope. */
  function summary(points) {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const mx = mean(xs);
    const my = mean(ys);
    const sx = sd(xs);
    const sy = sd(ys);
    const rr = correlation(xs, ys);
    const slope = sx > 0 && Number.isFinite(rr) ? rr * sy / sx : 0;
    return { xs, ys, mx, my, sx, sy, r: rr, slope };
  }

  // r is shown unless the page hides it. For generated points it shows
  // beside the r control, and a page that hides the controls hides it too,
  // as in the original.
  const rShown = () => showR && (!generated || rControls);

  function updateStats() {
    const points = usedPoints();
    if (!rShown() || points.length === 0) {
      stats.textContent = '';
      stats.hidden = true;
      return;
    }
    stats.hidden = false;
    const rr = summary(points).r;
    stats.textContent = `r = ${Number.isFinite(rr) ? rr.toFixed(2) : 'undefined'}`;
  }

  function regenerate() {
    // New points replace the old, added ones too, as in the original
    addedPoints = [];
    generate();
    renderChart();
    updateStats();
  }

  // ---- Drawing ----

  let view = null;

  function line(parent, x1, y1, x2, y2, stroke, width, testId, dash) {
    const l = document.createElementNS(SVG_NS, 'line');
    l.setAttribute('x1', view.xScale(x1));
    l.setAttribute('y1', view.yScale(y1));
    l.setAttribute('x2', view.xScale(x2));
    l.setAttribute('y2', view.yScale(y2));
    l.setAttribute('stroke', stroke);
    l.setAttribute('stroke-width', width);
    if (dash) l.setAttribute('stroke-dasharray', dash);
    l.setAttribute('data-testid', testId);
    // The line's ends in data units
    Object.assign(l.dataset, { x1, y1, x2, y2 });
    parent.appendChild(l);
    return l;
  }

  function renderChart() {
    svg.replaceChildren();
    view = null;

    const base = basePoints();
    const all = [...base, ...addedPoints];
    const used = usedPoints();
    const s = summary(used);
    const residual = (p) => p.y - (s.my + s.slope * (p.x - s.mx));
    const plotY = (p) => (showResiduals ? residual(p) : p.y);

    const overlays = [
      showPointOfAverages && 'point of averages',
      !showResiduals && showSDLines && 'SDs',
      !showResiduals && showSDLine && 'SD line',
      showGraphOfAverages && 'graph of averages',
      !showResiduals && showRegression && 'regression line',
    ].filter(Boolean);
    const xName = xVar ?? 'x';
    const yName = yVar ?? 'y';
    describeChart(svg, all.length === 0
      ? 'Scatterplot with no points.'
      : (showResiduals
        ? `Residual plot of ${yName} against ${xName}, ${all.length} points`
        : `Scatterplot of ${yName} against ${xName}, ${all.length} points` +
          (rShown() && Number.isFinite(s.r) ? `, correlation r = ${s.r.toFixed(2)}` : '')) +
        (overlays.length ? `, showing the ${overlays.join(', ')}.` : '.'));
    if (all.length === 0) return;

    const rect = chartContainer.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 500;

    // Scales: the points' range rounded out to nice values, as in the original
    const domain = (values) => {
      let lo = Math.min(...values);
      let hi = Math.max(...values);
      if (lo === hi) { lo -= 4.5; hi += 4.5; }
      return [lo, hi];
    };
    const xd = domain(all.map((p) => p.x));
    let yd = domain(all.map(plotY));
    if (yd[1] < 0.001 && yd[0] > -0.001) yd = [-1, 1];
    const xScale = scaleLinear().domain(xd).nice();
    const yScale = scaleLinear().domain(yd).nice();
    const yTicks = yScale.ticks(8);
    const margin = { top: 20, right: 20, bottom: 50, left: 60 };
    // Room for the widest y tick label (0.75rem digits are about 7px wide)
    // and the axis title
    margin.left = Math.max(60, 44 + Math.max(...yTicks.map((t) => tickLabel(t).length)) * 7);
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;
    xScale.range([margin.left, margin.left + chartWidth]);
    yScale.range([margin.top + chartHeight, margin.top]);
    view = { xScale, yScale, margin, width, height };

    const text = getCSSVar('--widget-text-primary', el);
    const axisColor = getCSSVar('--widget-border-dark', el);
    const g = document.createElementNS(SVG_NS, 'g');

    // Lines are clipped to the plot area so they stop at the axes
    const defs = document.createElementNS(SVG_NS, 'defs');
    const clipPath = document.createElementNS(SVG_NS, 'clipPath');
    clipPath.setAttribute('id', clipId);
    const clipRect = document.createElementNS(SVG_NS, 'rect');
    clipRect.setAttribute('x', margin.left);
    clipRect.setAttribute('y', margin.top);
    clipRect.setAttribute('width', chartWidth);
    clipRect.setAttribute('height', chartHeight);
    clipPath.appendChild(clipRect);
    defs.appendChild(clipPath);
    g.appendChild(defs);
    const lines = document.createElementNS(SVG_NS, 'g');
    lines.setAttribute('clip-path', `url(#${clipId})`);
    g.appendChild(lines);

    const [x0, x1] = xScale.domain();
    const [y0, y1] = yScale.domain();
    const xMin = Math.min(...s.xs);
    const xMax = Math.max(...s.xs);

    // The SDs, SD line and regression line belong to the scatterplot, not
    // the residual plot, as in the original
    if (!showResiduals && used.length > 0) {
      if (showSDLines) {
        const color = getCSSVar('--widget-sd-lines', el);
        for (const xv of [s.mx - s.sx, s.mx + s.sx]) line(lines, xv, y0, xv, y1, color, 1, 'sd-line-vertical', '4');
        for (const yv of [s.my - s.sy, s.my + s.sy]) line(lines, x0, yv, x1, yv, color, 1, 'sd-line-horizontal', '4');
      }
      if (showSDLine && s.sx > 0 && s.sy > 0) {
        // Through the point of averages, sloping with the sign of r, across
        // the points' range of x but not past their range of y
        const slope = (s.r >= 0 ? 1 : -1) * s.sy / s.sx;
        const yMin = Math.min(...s.ys);
        const yMax = Math.max(...s.ys);
        const at = (xv) => s.my + slope * (xv - s.mx);
        const within = (xv) => {
          const yv = at(xv);
          if (yv < yMin) return s.mx + (yMin - s.my) / slope;
          if (yv > yMax) return s.mx + (yMax - s.my) / slope;
          return xv;
        };
        const a = within(xMin);
        const b = within(xMax);
        line(lines, a, at(a), b, at(b), getCSSVar('--widget-sd-line', el), 2, 'sd-line');
      }
      if (showRegression) {
        const at = (xv) => s.my + s.slope * (xv - s.mx);
        line(lines, xMin, at(xMin), xMax, at(xMax), getCSSVar('--widget-regression-line', el), 2, 'regression-line');
      }
    }
    // The residual plot's horizontal axis is at zero
    if (showResiduals) line(lines, x0, 0, x1, 0, axisColor, 1, 'zero-line');

    // Data points, each remembering its row for List Data
    pointGroup = g;
    pointByRow = new Map();
    for (const p of base) {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', xScale(p.x));
      circle.setAttribute('cy', yScale(plotY(p)));
      circle.setAttribute('data-testid', 'data-point');
      circle.dataset.row = p.row;
      circle.dataset.x = p.x;
      circle.dataset.y = plotY(p);
      pointByRow.set(p.row, circle);
      g.appendChild(circle);
      stylePoint(p.row);
    }
    for (const row of selectedRows) raisePoint(row);
    if (activeRow !== null) raisePoint(activeRow);

    for (const p of addedPoints) {
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', xScale(p.x));
      circle.setAttribute('cy', yScale(plotY(p)));
      circle.setAttribute('r', '4');
      circle.setAttribute('fill', getCSSVar('--widget-added-point', el));
      circle.setAttribute('stroke', text);
      circle.setAttribute('stroke-width', '1');
      circle.setAttribute('data-testid', 'added-point');
      circle.dataset.x = p.x;
      circle.dataset.y = plotY(p);
      g.appendChild(circle);
    }

    // The graph of averages: the average of y in each of equal strips of x,
    // at the strip's middle (in the residual plot, the average residual)
    if (showGraphOfAverages && used.length > 0) {
      const strip = (xMax - xMin) / goaBins;
      for (let i = 0; i < goaBins; i++) {
        const lo = xMin + i * strip;
        const hi = xMin + (i + 1) * strip;
        const inStrip = used.filter((p) => p.x >= lo && (i === goaBins - 1 ? p.x <= xMax : p.x < hi));
        if (inStrip.length === 0) continue;
        const mid = (lo + hi) / 2;
        let avg = mean(inStrip.map((p) => p.y));
        if (showResiduals) avg -= s.my + s.slope * (mid - s.mx);
        const sq = document.createElementNS(SVG_NS, 'rect');
        sq.setAttribute('x', xScale(mid) - 4);
        sq.setAttribute('y', yScale(avg) - 4);
        sq.setAttribute('width', '8');
        sq.setAttribute('height', '8');
        sq.setAttribute('fill', getCSSVar('--widget-bar-highlight', el));
        sq.setAttribute('stroke', axisColor);
        sq.setAttribute('stroke-width', '1');
        sq.setAttribute('data-testid', 'goa-point');
        sq.dataset.x = mid;
        sq.dataset.y = avg;
        sq.dataset.count = inStrip.length;
        g.appendChild(sq);
      }
    }

    if (showPointOfAverages && used.length > 0) {
      const py = showResiduals ? 0 : s.my;
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', xScale(s.mx));
      circle.setAttribute('cy', yScale(py));
      circle.setAttribute('r', '5');
      circle.setAttribute('fill', getCSSVar('--widget-point-of-averages', el));
      circle.setAttribute('stroke', text);
      circle.setAttribute('stroke-width', '1');
      circle.setAttribute('data-testid', 'point-of-averages');
      circle.dataset.x = s.mx;
      circle.dataset.y = py;
      g.appendChild(circle);
    }

    // Axes, ticks and titles
    const axis = (ax1, ay1, ax2, ay2) => {
      const l = document.createElementNS(SVG_NS, 'line');
      for (const [k, v] of Object.entries({ x1: ax1, y1: ay1, x2: ax2, y2: ay2, stroke: axisColor, 'stroke-width': 1 })) {
        l.setAttribute(k, v);
      }
      g.appendChild(l);
    };
    axis(margin.left, margin.top + chartHeight, margin.left + chartWidth, margin.top + chartHeight);
    axis(margin.left, margin.top, margin.left, margin.top + chartHeight);
    const label = (lx, ly, content, attrs) => {
      const t = document.createElementNS(SVG_NS, 'text');
      t.setAttribute('x', lx);
      t.setAttribute('y', ly);
      t.setAttribute('fill', text);
      t.setAttribute('font-size', '0.75rem');
      for (const [k, v] of Object.entries(attrs)) t.setAttribute(k, v);
      t.textContent = content;
      g.appendChild(t);
    };
    for (const t of xScale.ticks(8)) {
      axis(xScale(t), margin.top + chartHeight, xScale(t), margin.top + chartHeight + 5);
      label(xScale(t), margin.top + chartHeight + 18, tickLabel(t), { 'text-anchor': 'middle', 'data-testid': 'x-tick' });
    }
    for (const t of yTicks) {
      axis(margin.left - 5, yScale(t), margin.left, yScale(t));
      label(margin.left - 8, yScale(t), tickLabel(t), { 'text-anchor': 'end', 'dominant-baseline': 'middle', 'data-testid': 'y-tick' });
    }
    if (xVar) {
      label(margin.left + chartWidth / 2, margin.top + chartHeight + 40, xVar,
        { 'text-anchor': 'middle', 'font-size': '0.875rem', 'data-testid': 'x-title' });
    }
    if (yVar || showResiduals) {
      const yc = margin.top + chartHeight / 2;
      label(16, yc, showResiduals ? `${yVar ? `${yVar} ` : ''}residuals` : yVar,
        { 'text-anchor': 'middle', 'font-size': '0.875rem', transform: `rotate(-90, 16, ${yc})`, 'data-testid': 'y-title' });
    }

    svg.appendChild(g);
  }

  /** The data coordinates of a pointer event, or null outside the plot. */
  function dataCoordinates(event) {
    if (!view) return null;
    const rect = svg.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    const { margin, width, height } = view;
    if (px < margin.left || px > width - margin.right || py < margin.top || py > height - margin.bottom) return null;
    return { x: view.xScale.invert(px), y: view.yScale.invert(py) };
  }

  // A click adds a point, to two decimal places, in the scatterplot (not
  // the residual plot), as in the original
  function handleClick(event) {
    if (!addPoints || showResiduals) return;
    const at = dataCoordinates(event);
    if (!at) return;
    addedPoints.push({ x: Number(at.x.toFixed(2)), y: Number(at.y.toFixed(2)) });
    renderChart();
    updateStats();
  }

  function handlePointerMove(event) {
    const at = dataCoordinates(event);
    cursorPos.textContent = at ? `x = ${at.x.toFixed(2)}  y = ${at.y.toFixed(2)}` : '';
  }
  const clearCursorPos = () => { cursorPos.textContent = ''; };

  // ---- Events ----

  datasetSelect?.addEventListener('change', () => {
    selectedRows.clear();
    activeRow = null;
    loadDataset(datasetSelect.value);
    if (!listPanel.hidden) buildListPanel();
    renderChart();
    updateStats();
  });
  xVarSelect?.addEventListener('change', () => {
    xVar = xVarSelect.value;
    model.set('x_var', xVar);
    renderChart();
    updateStats();
  });
  yVarSelect?.addEventListener('change', () => {
    yVar = yVarSelect.value;
    model.set('y_var', yVar);
    renderChart();
    updateStats();
  });
  clearButton?.addEventListener('click', () => {
    addedPoints = [];
    renderChart();
    updateStats();
  });
  listDataBtn?.addEventListener('click', toggleListPanel);
  statsBtn?.addEventListener('click', showStatsModal);

  el.appendChild(listPanel);
  linkLabels(el);
  svg.addEventListener('click', handleClick);
  svg.addEventListener('pointermove', handlePointerMove);
  svg.addEventListener('pointerleave', clearCursorPos);

  if (external) loadDataset(currentDataset);
  if (generated) generate();
  renderChart();
  updateStats();

  return () => {
    cleanupDarkMode();
    svg.removeEventListener('click', handleClick);
    svg.removeEventListener('pointermove', handlePointerMove);
    svg.removeEventListener('pointerleave', clearCursorPos);
  };
}

export default { render };
