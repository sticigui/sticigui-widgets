/**
 * Scatterplot Widget
 * 
 * Real dataset scatterplot with full annotation suite and residual plot toggle.
 * 
 * Model state:
 * - data: array of data objects OR string URL to JSON/CSV file
 * - x_var: name of X variable
 * - y_var: name of Y variable
 * - show_point_of_averages: show point at (mean_x, mean_y)
 * - show_sd_lines: show horizontal/vertical lines at mean ± 1 SD
 * - show_sd_line: show SD line (slope = SD_y/SD_x through point of averages)
 * - show_graph_of_averages: bin X, plot mean Y for each bin
 * - show_regression: show regression line
 * - show_residuals: toggle residual plot view
 * - include_added_points: include user-added points in calculations
 */

import { fetchData } from '../../src/utils/fetchData.mjs';
import { mean, sd, linearRegression } from '../../src/math/stats-math.mjs';

import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';
import { createAddPointForm } from '../../src/utils/add-point.mjs';
import styles from '../../css/sticigui-tailwind.css';

// Inject styles into document
function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

// Helper to get CSS variable value
function getCSSVar(name, rootElement) {
  const root = rootElement || document.querySelector('.sg-widget-root') || document.documentElement;
  const val = getComputedStyle(root).getPropertyValue(name).trim();
  if (val) return val;
  const fallbacks = {
    '--widget-text-primary': '#000000',
    '--widget-text-secondary': '#57534e',
    '--widget-bg-primary': '#ffffff',
    '--widget-bg-secondary': '#f5f5f4',
    '--widget-border-light': '#d6d3d1',
    '--widget-border-dark': '#44403c',
    '--widget-accent': '#ea580c',
    '--widget-primary': '#0ea5e9',
    '--widget-primary-highlight': '#f97316',
    '--widget-chart-line': '#dc2626',
    '--widget-data-point': '#0284c7',
    '--widget-added-point': '#15803d',
    '--widget-regression-line': '#15803d',
    '--widget-sd-line': '#c026d3',
    '--widget-sd-lines': '#44403c',
    '--widget-point-of-averages': '#dc2626'
  };
  return fallbacks[name] || '#000000';
}


/**
 * Main render function
 */
let scatterplotInstanceCount = 0;

export async function render({ model, el }) {
  const clipId = `scatterplot${++scatterplotInstanceCount}-plot-area`;
  // Follow the page's light/dark theme; redraw so SVG colors update.
  const cleanupDarkMode = syncDarkMode(el, () => renderChart());

  injectStyles(el);
  // Get model state
  let title = model.get('title');
  const dataSpec = model.get('data');
  let xVar = model.get('x_var') ?? null;
  let yVar = model.get('y_var') ?? null;
  let showPointOfAverages = model.get('show_point_of_averages') ?? false;
  let showSDLines = model.get('show_sd_lines') ?? false;
  let showSDLine = model.get('show_sd_line') ?? false;
  let showGraphOfAverages = model.get('show_graph_of_averages') ?? false;
  let showRegression = model.get('show_regression') ?? false;
  let showResiduals = model.get('show_residuals') ?? false;
  let includeAddedPoints = model.get('include_added_points') ?? true;
  
  // Load data from URL, inline array, or object with named datasets
  let datasets = {};
  let datasetNames = [];
  let currentDataset = 'default';
  
  try {
    if (dataSpec) {
      datasets = await fetchData(dataSpec);
      datasetNames = Object.keys(datasets);
      currentDataset = datasetNames[0] || 'default';
    }
  } catch (error) {
    console.error('[scatterplot] Error loading data:', error);
    el.textContent = `Error loading data: ${error.message}`;
    return;
  }
  
  // Current state
  let data = datasets[currentDataset] || [];
  let addedPoints = [];
  let variables = [];
  
  // Container setup
  // classList.add, not className =, so the 'dark' class set above survives.
  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  
  // Title (optional)
  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }
  
  // Controls row 1: Dataset and variable selectors
  const controls1 = document.createElement('div');
  controls1.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-4 sg-items-center';
  
  // Dataset selector (only show if multiple datasets)
  let datasetSelect;
  if (datasetNames.length > 1) {
    const datasetGroup = document.createElement('div');
    const datasetLabel = document.createElement('label');
    datasetLabel.textContent = 'Dataset:';
    datasetLabel.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
    datasetSelect = document.createElement('select');
    datasetSelect.className = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
        datasetSelect.setAttribute('data-testid', 'dataset-select');
    datasetNames.forEach(ds => {
      const option = document.createElement('option');
      option.value = ds;
      option.textContent = ds.toUpperCase();
      if (ds === currentDataset) option.selected = true;
      datasetSelect.appendChild(option);
    });
    datasetGroup.appendChild(datasetLabel);
    datasetGroup.appendChild(datasetSelect);
    controls1.appendChild(datasetGroup);
  }
  
  // X variable selector
  const xVarGroup = document.createElement('div');
  const xVarLabel = document.createElement('label');
  xVarLabel.textContent = 'X Variable:';
  xVarLabel.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  const xVarSelect = document.createElement('select');
  xVarSelect.className = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
    xVarSelect.setAttribute('data-testid', 'x-var-select');
  xVarGroup.appendChild(xVarLabel);
  xVarGroup.appendChild(xVarSelect);
  controls1.appendChild(xVarGroup);
  
  // Y variable selector
  const yVarGroup = document.createElement('div');
  const yVarLabel = document.createElement('label');
  yVarLabel.textContent = 'Y Variable:';
  yVarLabel.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  const yVarSelect = document.createElement('select');
  yVarSelect.className = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
    yVarSelect.setAttribute('data-testid', 'y-var-select');
  yVarGroup.appendChild(yVarLabel);
  yVarGroup.appendChild(yVarSelect);
  controls1.appendChild(yVarGroup);
  
  el.appendChild(controls1);
  
  // Controls row 2: Overlay toggles
  const controls2 = document.createElement('div');
  controls2.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-4 sg-items-center';
  
  // Helper to create checkbox
  function createCheckbox(id, label, checked, testId) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = checked;
    checkbox.id = id;
    checkbox.setAttribute('data-testid', testId);
    const labelEl = document.createElement('label');
    labelEl.htmlFor = id;
    labelEl.textContent = label;
    labelEl.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300 sg-cursor-pointer';
    const group = document.createElement('div');
    group.className = 'sg-flex sg-items-center sg-gap-2.5';
    group.appendChild(checkbox);
    group.appendChild(labelEl);
    return { group, checkbox };
  }
  
  const { group: poaGroup, checkbox: poaCheckbox } = 
    createCheckbox('show-poa', 'Point of Averages', showPointOfAverages, 'show-poa-checkbox');
  const { group: sdLinesGroup, checkbox: sdLinesCheckbox } = 
    createCheckbox('show-sd-lines', 'SD Lines', showSDLines, 'show-sd-lines-checkbox');
  const { group: sdLineGroup, checkbox: sdLineCheckbox } = 
    createCheckbox('show-sd-line', 'SD Line', showSDLine, 'show-sd-line-checkbox');
  const { group: goaGroup, checkbox: goaCheckbox } = 
    createCheckbox('show-goa', 'Graph of Averages', showGraphOfAverages, 'show-goa-checkbox');
  const { group: regGroup, checkbox: regCheckbox } = 
    createCheckbox('show-reg', 'Regression', showRegression, 'show-regression-checkbox');
  const { group: resGroup, checkbox: resCheckbox } = 
    createCheckbox('show-res', 'Show Residuals', showResiduals, 'show-residuals-checkbox');
  const { group: incGroup, checkbox: incCheckbox } = 
    createCheckbox('inc-added', 'Include Added Points', includeAddedPoints, 'include-added-checkbox');
  
  controls2.appendChild(poaGroup);
  controls2.appendChild(sdLinesGroup);
  controls2.appendChild(sdLineGroup);
  controls2.appendChild(goaGroup);
  controls2.appendChild(regGroup);
  controls2.appendChild(resGroup);
  controls2.appendChild(incGroup);
  
  // Clear button
  const clearButton = document.createElement('button');
  clearButton.textContent = 'Clear Added';
clearButton.className = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-700 dark:sg-text-stone-200 sg-shadow-sm sg-cursor-pointer sg-transition-colors hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:ring-offset-2 dark:sg-focus:ring-offset-stone-950';
  clearButton.setAttribute('data-testid', 'clear-button');
  controls2.appendChild(clearButton);
  
  // List Data button
  const listDataBtn = document.createElement('button');
  listDataBtn.textContent = 'List Data';
listDataBtn.className = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-700 dark:sg-text-stone-200 sg-shadow-sm sg-cursor-pointer sg-transition-colors hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:ring-offset-2 dark:sg-focus:ring-offset-stone-950';
  listDataBtn.setAttribute('data-testid', 'list-data-button');
  controls2.appendChild(listDataBtn);

  // Univariate Stats button
  const statsBtn = document.createElement('button');
  statsBtn.textContent = 'Univariate Stats';
statsBtn.className = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-700 dark:sg-text-stone-200 sg-shadow-sm sg-cursor-pointer sg-transition-colors hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:ring-offset-2 dark:sg-focus:ring-offset-stone-950';
  statsBtn.setAttribute('data-testid', 'univariate-stats-button');
  controls2.appendChild(statsBtn);
  
  el.appendChild(controls2);

  // Keyboard alternative to clicking the chart (in data units, even in
  // the residual view)
  el.appendChild(createAddPointForm((x, y) => {
    addedPoints.push({ x, y });
    renderChart();
    updateStats();
  }));
  
  // Stats display
  const stats = document.createElement('div');
  stats.className = 'sg-bg-slate-50 dark:sg-bg-stone-800/50 sg-rounded-lg sg-border sg-border-slate-200 dark:sg-border-stone-700 sg-p-4 sg-mb-6';
  stats.setAttribute('data-testid', 'stats-display');
  announceChanges(stats);
  el.appendChild(stats);
  
  // Chart container
  const chartContainer = document.createElement('div');
  chartContainer.style.width = '100%';
  chartContainer.style.height = '500px';
  chartContainer.style.border = '1px solid var(--widget-border-light)';
  chartContainer.style.borderRadius = '4px';
  chartContainer.style.background = 'var(--widget-bg-primary)';
  chartContainer.setAttribute('data-testid', 'chart-container');
  el.appendChild(chartContainer);
  
  // SVG for chart
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  svg.style.cursor = 'crosshair';
  chartContainer.appendChild(svg);

  // The data coordinates under the pointer, as in the original
  const cursorPos = document.createElement('div');
  cursorPos.className = 'sg-mt-1 sg-text-sm sg-text-slate-700 dark:sg-text-stone-300 sg-font-mono';
  cursorPos.style.minHeight = '1.25rem';
  cursorPos.setAttribute('data-testid', 'cursor-position');
  el.appendChild(cursorPos);
  
  /**
   * Load a dataset by name
   */

  // ---- List Data: a table below the chart whose rows select points ----

  // Rows selected in List Data (data row indices), and the row whose point
  // is highlighted while the pointer is over it or its checkbox has focus.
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
  listDataBtn.setAttribute('aria-expanded', 'false');
  listDataBtn.setAttribute('aria-controls', listPanel.id);

  function buildListPanel() {
    listPanel.replaceChildren();
    if (!data || data.length === 0) return;
    const table = document.createElement('table');
    table.className = 'sg-w-full sg-text-left sg-border-collapse sg-text-sm sg-text-slate-900 dark:sg-text-stone-100';
    const caption = document.createElement('caption');
    caption.className = 'sg-text-left sg-p-2 sg-text-slate-700 dark:sg-text-stone-300';
    caption.textContent = `Data: ${currentDataset}. Select rows to highlight their points.`;
    table.appendChild(caption);

    const columns = Object.keys(data[0]);
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    for (const col of ['Select', ...columns]) {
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
      for (const col of columns) {
        const td = document.createElement('td');
        td.className = 'sg-px-2 sg-py-1';
        td.textContent = row[col];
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

    // Create modal overlay
    const overlay = document.createElement('div');
    overlay.className = 'sg-fixed sg-inset-0 sg-bg-black/50 sg-flex sg-items-center sg-justify-center sg-z-50';
    
    // Create modal content
    const modalContent = document.createElement('div');
    modalContent.className = 'sg-bg-white dark:sg-bg-stone-900 sg-p-6 sg-rounded-xl sg-shadow-xl sg-max-w-2xl sg-w-full sg-max-h-[90vh] sg-flex sg-flex-col';

    // Header
    const header = document.createElement('div');
    header.className = 'sg-flex sg-justify-between sg-items-center sg-mb-4';
    
    const title = document.createElement('h3');
    title.className = 'sg-m-0 sg-text-xl sg-font-semibold sg-text-slate-900 dark:sg-text-stone-100';
    title.textContent = `Univariate Statistics: ${currentDataset}`;
    overlay.setAttribute('data-testid', 'univariate-stats-modal');
    
    const closeBtn = document.createElement('button');
    closeBtn.className = 'sg-text-2xl sg-cursor-pointer sg-bg-transparent sg-border-none sg-text-slate-500 hover:sg-text-slate-700 dark:sg-text-stone-400 dark:hover:sg-text-stone-200';
    closeBtn.innerHTML = '&times;';
    closeBtn.setAttribute('data-testid', 'modal-close-button');
    closeBtn.onclick = () => el.removeChild(wrapper);
    
    header.appendChild(title);
    header.appendChild(closeBtn);
    modalContent.appendChild(header);

    // Table container
    const tableContainer = document.createElement('div');
    tableContainer.style.overflowX = 'auto';

    // Table
    const table = document.createElement('table');
    table.className = 'sg-w-full sg-text-left sg-border-collapse sg-text-sm sg-text-slate-900 dark:sg-text-stone-100';
    
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    // Columns
    const statCols = ['Variable', 'Cases', 'Mean', 'SD', 'Min', 'LQ', 'Median', 'UQ', 'Max'];
    statCols.forEach(col => {
      const th = document.createElement('th');
      th.textContent = col;
      headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');

    // Calculate stats for all numeric variables
    variables.forEach(variable => {
      const varData = data.map(row => parseFloat(row[variable])).filter(v => !isNaN(v));
      if (varData.length === 0) return;

      const sortedData = [...varData].sort((a, b) => a - b);
      const n = varData.length;
      const mean = varData.reduce((a, b) => a + b, 0) / n;
      const sd = Math.sqrt(varData.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n);
      const min = sortedData[0];
      const max = sortedData[n - 1];
      const lq = getPercentile(sortedData, 25);
      const median = getPercentile(sortedData, 50);
      const uq = getPercentile(sortedData, 75);

      const tr = document.createElement('tr');
      
      const tdVar = document.createElement('td');
      tdVar.textContent = variable;
      tr.appendChild(tdVar);

      const tdN = document.createElement('td');
      tdN.textContent = n;
      tr.appendChild(tdN);

      [mean, sd, min, lq, median, uq, max].forEach(val => {
        const td = document.createElement('td');
        td.textContent = Number.isInteger(val) ? val : val.toFixed(2);
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    table.appendChild(tbody);
    tableContainer.appendChild(table);

    modalContent.appendChild(tableContainer);
    overlay.appendChild(modalContent);
    
    // Close on overlay click
    overlay.onclick = (e) => {
      if (e.target === overlay) {
        el.removeChild(wrapper);
      }
    };

    wrapper.appendChild(overlay);
    el.appendChild(wrapper);
  }
  function loadDataset(name) {
    data = datasets[name] || [];
    currentDataset = name;
    
    // Filter to only numeric variables
    if (data.length > 0) {
      const allVars = Object.keys(data[0]);
      variables = allVars.filter(v => {
        const val = data[0][v];
        return typeof val === 'number' || !isNaN(parseFloat(val));
      });
    } else {
      variables = [];
    }
    
    // Set default variables if not set or if current variables don't exist in new dataset
    if ((!xVar || !variables.includes(xVar)) && variables.length > 0) {
      const initialXVar = model.get('x_var');
      // Use model's initial if valid, else fallback
      if (initialXVar && variables.includes(initialXVar)) {
        xVar = initialXVar;
      } else {
        xVar = variables[0];
      }
    }
    if ((!yVar || !variables.includes(yVar)) && variables.length > 1) {
      const initialYVar = model.get('y_var');
      if (initialYVar && variables.includes(initialYVar)) {
        yVar = initialYVar;
      } else {
        yVar = variables[1];
      }
    }
    
    updateVariableSelectors();
  }
  
  /**
   * Update variable selector options
   */
  function updateVariableSelectors() {
    // Clear existing options
    xVarSelect.innerHTML = '';
    yVarSelect.innerHTML = '';
    
    variables.forEach(v => {
      const xOption = document.createElement('option');
      xOption.value = v;
      xOption.textContent = v;
      if (v === xVar) xOption.selected = true;
      xVarSelect.appendChild(xOption);
      
      const yOption = document.createElement('option');
      yOption.value = v;
      yOption.textContent = v;
      if (v === yVar) yOption.selected = true;
      yVarSelect.appendChild(yOption);
    });
  }
  
  /**
   * Get combined data (original + added points)
   */
  function getCombinedData() {
    if (includeAddedPoints && addedPoints.length > 0) {
      // Convert added points to dataset format
      const addedAsObjects = addedPoints.map(p => {
        const obj = {};
        obj[xVar] = p.x;
        obj[yVar] = p.y;
        return obj;
      });
      return [...data, ...addedAsObjects];
    }
    return data;
  }
  
  /**
   * Extract X and Y arrays
   */
  function getXY(dataset) {
    // `rows` holds each point's index in `dataset`: rows with a missing
    // value are skipped, so the i-th point isn't always the i-th row.
    const x = [];
    const y = [];
    const rows = [];
    dataset.forEach((row, i) => {
      const xVal = parseFloat(row[xVar]);
      const yVal = parseFloat(row[yVar]);
      if (!isNaN(xVal) && !isNaN(yVal)) {
        x.push(xVal);
        y.push(yVal);
        rows.push(i);
      }
    });
    return { x, y, rows };
  }
  
  /**
   * Update stats display
   */
  function updateStats() {
    const combined = getCombinedData();
    const { x, y } = getXY(combined);
    
    if (x.length === 0 || y.length === 0) {
      stats.textContent = 'No data';
      return;
    }
    
    const mx = mean(x);
    const my = mean(y);
    const sx = sd(x);
    const sy = sd(y);
    
    // Compute correlation
    const n = Math.min(x.length, y.length);
    let sumXY = 0;
    for (let i = 0; i < n; i++) {
      sumXY += (x[i] - mx) * (y[i] - my);
    }
    const r = sumXY / (n * sx * sy);
    
    const regression = linearRegression(x, y);
    
    stats.textContent = `n = ${n} | r = ${r.toFixed(3)} | ` +
      `Mean: (${mx.toFixed(2)}, ${my.toFixed(2)}) | ` +
      `SD: (${sx.toFixed(2)}, ${sy.toFixed(2)}) | ` +
      `Regression: y = ${regression.slope.toFixed(3)}x + ${regression.intercept.toFixed(3)}`;
  }
  
  /**
   * Render scatterplot
   */
  function renderChart() {
    // Clear SVG
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }
    
    const combined = getCombinedData();
    let { x, y, rows } = getXY(combined);
    
    const overlays = [
      showPointOfAverages && 'point of averages',
      showSDLines && 'SD lines',
      showSDLine && 'SD line',
      showGraphOfAverages && 'graph of averages',
      showRegression && (showResiduals ? 'zero line' : 'regression line'),
    ].filter(Boolean);
    describeChart(svg, x.length === 0
      ? 'Scatterplot with no points.'
      : (showResiduals
          ? `Residual plot of ${yVar} against ${xVar}, ${x.length} points`
          : `Scatterplot of ${yVar} against ${xVar}, ${x.length} points, ` +
            `correlation r = ${linearRegression(x, y).r.toFixed(3)}`) +
        (overlays.length ? `, showing the ${overlays.join(', ')}.` : '.'));

    if (x.length === 0 || y.length === 0) {
      return;
    }
    
    // If showing residuals, transform Y values
    if (showResiduals) {
      const regression = linearRegression(x, y);
      y = y.map((yi, i) => yi - (regression.slope * x[i] + regression.intercept));
    }
    
    // Get dimensions
    const containerRect = chartContainer.getBoundingClientRect();
    const width = containerRect.width;
    const height = containerRect.height;
    const margin = { top: 20, right: 20, bottom: 50, left: 60 };
    
    // Compute stats
    const mx = mean(x);
    const my = mean(y);
    const sx = sd(x);
    const sy = sd(y);
    
    // Find data range
    const xMin = Math.min(...x);
    const xMax = Math.max(...x);
    const yMin = Math.min(...y);
    const yMax = Math.max(...y);
    
    // Add padding
    const xPad = (xMax - xMin) * 0.1 || 1;
    const yPad = (yMax - yMin) * 0.1 || 1;
    const xDomain = [xMin - xPad, xMax + xPad];
    const yDomain = [yMin - yPad, yMax + yPad];

    // Widen the left margin so the y tick labels clear the axis title
    // (0.75rem digits are about 7px wide; the title sits at x = 16).
    const yTicks = [yDomain[0], (yDomain[0] + yDomain[1]) / 2, yDomain[1]];
    const yTickChars = Math.max(...yTicks.map(t => t.toFixed(1).length));
    margin.left = Math.max(60, 10 + yTickChars * 7 + 34);
    svg._margin = margin;
    const chartWidth = width - margin.left - margin.right;
    const chartHeight = height - margin.top - margin.bottom;
    
    // Scales
    const xScale = (value) => margin.left + ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * chartWidth;
    const yScale = (value) => margin.top + chartHeight - ((value - yDomain[0]) / (yDomain[1] - yDomain[0])) * chartHeight;
    const xScaleInverse = (pixel) => xDomain[0] + ((pixel - margin.left) / chartWidth) * (xDomain[1] - xDomain[0]);
    const yScaleInverse = (pixel) => yDomain[0] + ((margin.top + chartHeight - pixel) / chartHeight) * (yDomain[1] - yDomain[0]);
    
    // Chart group
    const chartGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');

    // Lines are clipped to the plot area so they stop at the axes
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
    clipPath.setAttribute('id', clipId);
    const clipRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    clipRect.setAttribute('x', margin.left);
    clipRect.setAttribute('y', margin.top);
    clipRect.setAttribute('width', chartWidth);
    clipRect.setAttribute('height', chartHeight);
    clipPath.appendChild(clipRect);
    defs.appendChild(clipPath);
    chartGroup.appendChild(defs);
    const lineGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    lineGroup.setAttribute('clip-path', `url(#${clipId})`);
    chartGroup.appendChild(lineGroup);
    
    // Draw SD Lines
    if (showSDLines) {
      [mx - sx, mx, mx + sx].forEach(xVal => {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', xScale(xVal));
        line.setAttribute('y1', margin.top);
        line.setAttribute('x2', xScale(xVal));
        line.setAttribute('y2', margin.top + chartHeight);
        line.setAttribute('stroke', getCSSVar('--widget-sd-lines', el));
        line.setAttribute('stroke-width', '1');
        line.setAttribute('stroke-dasharray', '4');
        line.setAttribute('data-testid', 'sd-line-vertical');
        lineGroup.appendChild(line);
      });
      
      [my - sy, my, my + sy].forEach(yVal => {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', margin.left);
        line.setAttribute('y1', yScale(yVal));
        line.setAttribute('x2', margin.left + chartWidth);
        line.setAttribute('y2', yScale(yVal));
        line.setAttribute('stroke', getCSSVar('--widget-sd-lines', el));
        line.setAttribute('stroke-width', '1');
        line.setAttribute('stroke-dasharray', '4');
        line.setAttribute('data-testid', 'sd-line-horizontal');
        lineGroup.appendChild(line);
      });
    }
    
    // Draw SD Line (meaningless in residual plot since r=0)
    if (showSDLine && !showResiduals) {
      // The SD line slopes with the sign of r.
      let sxy = 0;
      for (let i = 0; i < x.length; i++) sxy += (x[i] - mx) * (y[i] - my);
      const slope = (sxy >= 0 ? 1 : -1) * sy / sx;
      const x1 = xDomain[0];
      const y1 = my + slope * (x1 - mx);
      const x2 = xDomain[1];
      const y2 = my + slope * (x2 - mx);
      
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', xScale(x1));
      line.setAttribute('y1', yScale(y1));
      line.setAttribute('x2', xScale(x2));
      line.setAttribute('y2', yScale(y2));
      line.setAttribute('stroke', getCSSVar('--widget-sd-line', el));
      line.setAttribute('stroke-width', '2');
      line.setAttribute('data-testid', 'sd-line');
      lineGroup.appendChild(line);
    }
    
    // Draw regression line (or y=0 line in residual view)
    if (showRegression) {
      if (showResiduals) {
        // In residual view, regression line is y = 0
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', margin.left);
        line.setAttribute('y1', yScale(0));
        line.setAttribute('x2', margin.left + chartWidth);
        line.setAttribute('y2', yScale(0));
        line.setAttribute('stroke', getCSSVar('--widget-regression-line', el));
        line.setAttribute('stroke-width', '2');
        line.setAttribute('data-testid', 'regression-line');
        lineGroup.appendChild(line);
      } else {
        const { x: origX, y: origY } = getXY(combined);
        const regression = linearRegression(origX, origY);
        const x1 = xDomain[0];
        const y1 = regression.slope * x1 + regression.intercept;
        const x2 = xDomain[1];
        const y2 = regression.slope * x2 + regression.intercept;
        
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', xScale(x1));
        line.setAttribute('y1', yScale(y1));
        line.setAttribute('x2', xScale(x2));
        line.setAttribute('y2', yScale(y2));
        line.setAttribute('stroke', getCSSVar('--widget-regression-line', el));
        line.setAttribute('stroke-width', '2');
        line.setAttribute('data-testid', 'regression-line');
        lineGroup.appendChild(line);
      }
    }
    
    // Draw data points, remembering each one's row for List Data
    pointGroup = chartGroup;
    pointByRow = new Map();
    for (let i = 0; i < x.length && rows[i] < data.length; i++) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', xScale(x[i]));
      circle.setAttribute('cy', yScale(y[i]));
      circle.setAttribute('data-testid', 'data-point');
      circle.dataset.row = rows[i];
      pointByRow.set(rows[i], circle);
      chartGroup.appendChild(circle);
      stylePoint(rows[i]);
    }
    // Selected points, then the highlighted one, are drawn on top
    for (const row of selectedRows) raisePoint(row);
    if (activeRow !== null) raisePoint(activeRow);

    // Draw added points
    const firstAdded = rows.findIndex(r => r >= data.length);
    const numOriginal = firstAdded === -1 ? x.length : firstAdded;
    for (let i = numOriginal; i < x.length; i++) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', xScale(x[i]));
      circle.setAttribute('cy', yScale(y[i]));
      circle.setAttribute('r', '4');
      circle.setAttribute('fill', getCSSVar('--widget-added-point', el));
      circle.setAttribute('stroke', getCSSVar('--widget-text-primary', el));
      circle.setAttribute('stroke-width', '1');
      circle.setAttribute('data-testid', 'added-point');
      chartGroup.appendChild(circle);
    }

    // Draw graph of averages (drawn after data points to appear on top)
    if (showGraphOfAverages) {
      // Use the actual data bounds rather than the padded domain for binning
      const numBins = 10;
      const binWidth = (xMax - xMin) / numBins;
      
      for (let i = 0; i < numBins; i++) {
        const binStart = xMin + i * binWidth;
        const binEnd = i === numBins - 1 ? xMax + 1e-9 : binStart + binWidth; // ensure last bin includes max point
        
        // Find all points in this bin
        let sumY = 0;
        let count = 0;
        let sumX = 0;
        
        for (let j = 0; j < x.length; j++) {
          if (x[j] >= binStart && x[j] < binEnd) {
            sumY += y[j];
            sumX += x[j];
            count++;
          }
        }
        
        if (count > 0) {
          const binMeanX = sumX / count;
          const binMeanY = sumY / count;
          
          const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          // Center the square at the mean X and mean Y of the points in the bin
          rect.setAttribute('x', xScale(binMeanX) - 4);
          rect.setAttribute('y', yScale(binMeanY) - 4);
          rect.setAttribute('width', '8');
          rect.setAttribute('height', '8');
          rect.setAttribute('fill', 'yellow');
          rect.setAttribute('stroke', getCSSVar('--widget-border-dark', el));
          rect.setAttribute('stroke-width', '1');
          rect.setAttribute('data-testid', 'goa-point');
          chartGroup.appendChild(rect);
        }
      }
    }
    
    // Draw point of averages
    if (showPointOfAverages) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', xScale(mx));
      circle.setAttribute('cy', yScale(my));
      circle.setAttribute('r', '5');
      circle.setAttribute('fill', getCSSVar('--widget-point-of-averages', el));
      circle.setAttribute('stroke', getCSSVar('--widget-text-primary', el));
      circle.setAttribute('stroke-width', '1');
      circle.setAttribute('data-testid', 'point-of-averages');
      chartGroup.appendChild(circle);
    }
    
    // Draw axes
    const xAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    xAxis.setAttribute('x1', margin.left);
    xAxis.setAttribute('y1', margin.top + chartHeight);
    xAxis.setAttribute('x2', margin.left + chartWidth);
    xAxis.setAttribute('y2', margin.top + chartHeight);
    xAxis.setAttribute('stroke', getCSSVar('--widget-border-dark', el));
    xAxis.setAttribute('stroke-width', '1');
    chartGroup.appendChild(xAxis);
    
    const yAxis = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    yAxis.setAttribute('x1', margin.left);
    yAxis.setAttribute('y1', margin.top);
    yAxis.setAttribute('x2', margin.left);
    yAxis.setAttribute('y2', margin.top + chartHeight);
    yAxis.setAttribute('stroke', getCSSVar('--widget-border-dark', el));
    yAxis.setAttribute('stroke-width', '1');
    chartGroup.appendChild(yAxis);
    
    // Axis labels
    const xTicks = [xDomain[0], (xDomain[0] + xDomain[1]) / 2, xDomain[1]];
    xTicks.forEach(tick => {
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', xScale(tick));
      label.setAttribute('y', margin.top + chartHeight + 20);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', getCSSVar('--widget-text-primary', el));
      label.setAttribute('font-size', '0.75rem');
      label.textContent = tick.toFixed(1);
      chartGroup.appendChild(label);
    });
    
    yTicks.forEach(tick => {
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', margin.left - 10);
      label.setAttribute('y', yScale(tick));
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('dominant-baseline', 'middle');
      label.setAttribute('fill', getCSSVar('--widget-text-primary', el));
      label.setAttribute('font-size', '0.75rem');
      label.textContent = tick.toFixed(1);
      chartGroup.appendChild(label);
    });
    
    // Axis titles
    const xLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    xLabel.setAttribute('x', margin.left + chartWidth / 2);
    xLabel.setAttribute('y', margin.top + chartHeight + 40);
    xLabel.setAttribute('text-anchor', 'middle');
    xLabel.setAttribute('fill', getCSSVar('--widget-text-primary', el));
    xLabel.setAttribute('font-size', '0.875rem');
    xLabel.textContent = showResiduals ? xVar : xVar;
    chartGroup.appendChild(xLabel);
    
    const yLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    yLabel.setAttribute('x', 16);
    yLabel.setAttribute('y', margin.top + chartHeight / 2);
    yLabel.setAttribute('text-anchor', 'middle');
    yLabel.setAttribute('fill', getCSSVar('--widget-text-primary', el));
    yLabel.setAttribute('font-size', '0.875rem');
    yLabel.setAttribute('transform', `rotate(-90, 16, ${margin.top + chartHeight / 2})`);
    yLabel.textContent = showResiduals ? `${yVar} (residuals)` : yVar;
    chartGroup.appendChild(yLabel);
    
    svg.appendChild(chartGroup);
    
    // Store scales for click handling
    svg._xScaleInverse = xScaleInverse;
    svg._yScaleInverse = yScaleInverse;
  }
  
  /**
   * Handle click to add point
   */
  function handleClick(event) {
    const rect = svg.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    if (svg._xScaleInverse && svg._yScaleInverse) {
      const dataX = svg._xScaleInverse(x);
      const dataY = svg._yScaleInverse(y);
      
      const containerRect = chartContainer.getBoundingClientRect();
      const margin = svg._margin;
      if (x >= margin.left && x <= containerRect.width - margin.right &&
          y >= margin.top && y <= containerRect.height - margin.bottom) {
        // In the residual view the vertical position is a residual; add
        // the point whose residual from the current line is that value.
        let pointY = dataY;
        if (showResiduals) {
          const xy = getXY(getCombinedData());
          const fit = linearRegression(xy.x, xy.y);
          pointY = dataY + fit.slope * dataX + fit.intercept;
        }
        addedPoints.push({ x: dataX, y: pointY });
        renderChart();
        updateStats();
      }
    }
  }
  
  // Event handlers
  if (datasetSelect) {
    datasetSelect.addEventListener('change', () => {
      const selectedDataset = datasetSelect.value;
      selectedRows.clear();
      activeRow = null;
      loadDataset(selectedDataset);
      if (!listPanel.hidden) buildListPanel();
      renderChart();
      updateStats();
    });
  }
  
  xVarSelect.addEventListener('change', () => {
    xVar = xVarSelect.value;
    model.set('x_var', xVar);
    renderChart();
    updateStats();
  });
  
  yVarSelect.addEventListener('change', () => {
    yVar = yVarSelect.value;
    model.set('y_var', yVar);
    renderChart();
    updateStats();
  });
  
  poaCheckbox.addEventListener('change', () => {
    showPointOfAverages = poaCheckbox.checked;
    model.set('show_point_of_averages', showPointOfAverages);
    renderChart();
  });
  
  sdLinesCheckbox.addEventListener('change', () => {
    showSDLines = sdLinesCheckbox.checked;
    model.set('show_sd_lines', showSDLines);
    renderChart();
  });
  
  sdLineCheckbox.addEventListener('change', () => {
    showSDLine = sdLineCheckbox.checked;
    model.set('show_sd_line', showSDLine);
    renderChart();
  });
  
  goaCheckbox.addEventListener('change', () => {
    showGraphOfAverages = goaCheckbox.checked;
    model.set('show_graph_of_averages', showGraphOfAverages);
    renderChart();
  });
  
  regCheckbox.addEventListener('change', () => {
    showRegression = regCheckbox.checked;
    model.set('show_regression', showRegression);
    renderChart();
  });
  
  resCheckbox.addEventListener('change', () => {
    showResiduals = resCheckbox.checked;
    model.set('show_residuals', showResiduals);
    renderChart();
    updateStats();
  });
  
  incCheckbox.addEventListener('change', () => {
    includeAddedPoints = incCheckbox.checked;
    model.set('include_added_points', includeAddedPoints);
    renderChart();
    updateStats();
  });
  
  clearButton.addEventListener('click', () => {
    addedPoints = [];
    renderChart();
    updateStats();
  });
  
  function handlePointerMove(event) {
    const margin = svg._margin;
    if (!margin || !svg._xScaleInverse) return;
    const rect = svg.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    if (px < margin.left || px > rect.width - margin.right ||
        py < margin.top || py > rect.height - margin.bottom) {
      cursorPos.textContent = '';
      return;
    }
    cursorPos.textContent = `x = ${svg._xScaleInverse(px).toFixed(2)}  y = ${svg._yScaleInverse(py).toFixed(2)}`;
  }
  const clearCursorPos = () => { cursorPos.textContent = ''; };

  el.appendChild(listPanel);
  linkLabels(el);
  svg.addEventListener('click', handleClick);
  svg.addEventListener('pointermove', handlePointerMove);
  svg.addEventListener('pointerleave', clearCursorPos);

  listDataBtn.addEventListener('click', toggleListPanel);
  statsBtn.addEventListener('click', showStatsModal);

  
  // Initial load
  loadDataset(currentDataset);
  renderChart();
  updateStats();
  
  // Cleanup
  return () => {
    cleanupDarkMode();
    svg.removeEventListener('click', handleClick);
    svg.removeEventListener('pointermove', handlePointerMove);
    svg.removeEventListener('pointerleave', clearCursorPos);
  };
}

export default { render };
