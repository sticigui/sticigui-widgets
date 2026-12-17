/**
 * Tests for histogram widget (simple and advanced/"controlling for variables" modes)
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { GRAVITY, CITIES, CCV, GMAT } from '../../src/data/datasets.mjs';
import widget from '../../widgets/histogram/widget.mjs';
const { render } = widget;

// Mock anywidget model backed by a plain object
function createMockModel(state = {}) {
  return {
    state,
    get(key) {
      return state[key];
    },
    set(key, value) {
      state[key] = value;
    }
  };
}

const DATA = { cities: CITIES, ccv: CCV, gmat: GMAT };

const q = (el, id) => el.querySelector(`[data-testid="${id}"]`);
const qa = (el, id) => el.querySelectorAll(`[data-testid="${id}"]`);

function fire(input, value, type = 'input') {
  input.value = String(value);
  input.dispatchEvent(new Event(type));
}

function check(checkbox, checked) {
  checkbox.checked = checked;
  checkbox.dispatchEvent(new Event('change'));
}

describe('histogram widget (simple mode)', () => {
  let container;
  let cleanup;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    cleanup = null;
  });

  afterEach(() => {
    if (cleanup) cleanup();
    container.remove();
  });

  test('renders core controls and chart', async () => {
    const model = createMockModel({ data: DATA, bins: 10, title: 'Histogram' });
    cleanup = await render({ model, el: container });

    expect(container.querySelector('h3').textContent).toBe('Histogram');
    expect(q(container, 'dataset-select')).toBeTruthy();
    expect(q(container, 'variable-select')).toBeTruthy();
    expect(q(container, 'bins-input').value).toBe('10');
    expect(container.querySelector('input[aria-label="Area from"]')).toBeTruthy();
    expect(container.querySelector('input[aria-label="Area to"]')).toBeTruthy();
    expect(q(container, 'list-data-button')).toBeTruthy();
    expect(q(container, 'stats-button')).toBeTruthy();
    expect(container.querySelector('svg')).toBeTruthy();
    expect(qa(container, 'full-bar').length).toBe(10);
  });

  test('omits title when none is given', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });
    expect(container.querySelector('h3')).toBeNull();
  });

  test('hides advanced controls in simple mode', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    expect(q(container, 'show-full-checkbox')).toBeNull();
    expect(q(container, 'restrictions-container')).toBeNull();
    expect(q(container, 'stats-display').style.display).toBe('none');
    expect(qa(container, 'restricted-bar').length).toBe(0);
  });

  test('defaults bins to 20 and enforces bins range', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    const binsInput = q(container, 'bins-input');
    expect(binsInput.value).toBe('20');
    expect(binsInput.min).toBe('5');
    expect(binsInput.max).toBe('100');

    fire(binsInput, 2);
    expect(binsInput.value).toBe('5');
    expect(model.get('bins')).toBe(5);

    fire(binsInput, 500);
    expect(binsInput.value).toBe('100');
    expect(model.get('bins')).toBe(100);
  });

  test('re-renders bars when bins change', async () => {
    const model = createMockModel({ data: DATA, bins: 10 });
    cleanup = await render({ model, el: container });

    expect(qa(container, 'full-bar').length).toBe(10);
    fire(q(container, 'bins-input'), 25);
    expect(qa(container, 'full-bar').length).toBe(25);
    expect(model.get('bins')).toBe(25);
  });

  test('lists datasets and numeric variables', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    const datasetSelect = q(container, 'dataset-select');
    expect(Array.from(datasetSelect.options).map(o => o.value)).toEqual(['cities', 'ccv', 'gmat']);
    expect(datasetSelect.value).toBe('cities');

    const vars = Array.from(q(container, 'variable-select').options).map(o => o.value);
    expect(vars).toEqual(['homeless_rate', 'homeless_count', 'unemployment_rate', 'population', 'vacancy_rate']);
  });

  test('does not show dataset selector for a single dataset', async () => {
    const model = createMockModel({ data: CITIES });
    cleanup = await render({ model, el: container });

    expect(q(container, 'dataset-select')).toBeNull();
    expect(qa(container, 'full-bar').length).toBeGreaterThan(0);
  });

  test('shows selected-area proportion and count', async () => {
    const model = createMockModel({ data: DATA, lo: 5, hi: 10 });
    cleanup = await render({ model, el: container });

    const values = CITIES.map(r => r.homeless_rate);
    const k = values.filter(v => v >= 5 && v <= 10).length;
    const pct = (100 * k / values.length).toFixed(2);

    const text = q(container, 'prop-display').textContent;
    expect(text).toBe(`Selected area: ${pct}% (${k}/${values.length} values)`);
  });

  test('defaults lo/hi to the middle half of the first variable', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    const values = CITIES.map(r => r.homeless_rate);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;

    const lo = parseFloat(container.querySelector('input[aria-label="Area from"]').value);
    const hi = parseFloat(container.querySelector('input[aria-label="Area to"]').value);
    expect(lo).toBeCloseTo(min + range * 0.25, 4);
    expect(hi).toBeCloseTo(max - range * 0.25, 4);
  });

  test('updates proportion and model when bounds change', async () => {
    const model = createMockModel({ data: DATA, lo: 5, hi: 10 });
    cleanup = await render({ model, el: container });

    const propDisplay = q(container, 'prop-display');
    const before = propDisplay.textContent;

    fire(container.querySelector('input[aria-label="Area from"]'), 0);
    expect(model.get('lo')).toBe(0);
    expect(propDisplay.textContent).not.toBe(before);

    fire(container.querySelector('input[aria-label="Area to"]'), 1000);
    expect(model.get('hi')).toBe(1000);
    expect(propDisplay.textContent).toBe(
      `Selected area: 100.00% (${CITIES.length}/${CITIES.length} values)`
    );
  });

  test('keeps lo <= hi', async () => {
    const model = createMockModel({ data: DATA, lo: 5, hi: 10 });
    cleanup = await render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Area from"]');
    const hiInput = container.querySelector('input[aria-label="Area to"]');

    fire(loInput, 20);
    expect(parseFloat(hiInput.value)).toBe(20);
    expect(model.get('hi')).toBe(20);

    fire(hiInput, 3);
    expect(parseFloat(loInput.value)).toBe(3);
    expect(model.get('lo')).toBe(3);
  });

  test('highlights bars whose midpoint is inside [lo, hi]', async () => {
    const model = createMockModel({ data: DATA, bins: 10, lo: 5, hi: 10 });
    cleanup = await render({ model, el: container });

    const bars = Array.from(qa(container, 'full-bar'));
    const fills = new Set(bars.map(b => b.getAttribute('fill')));
    expect(fills.size).toBe(2);

    // Moving the range off the data leaves every bar unhighlighted
    fire(container.querySelector('input[aria-label="Area to"]'), 1000);
    fire(container.querySelector('input[aria-label="Area from"]'), 999);
    const after = new Set(Array.from(qa(container, 'full-bar')).map(b => b.getAttribute('fill')));
    expect(after.size).toBe(1);
  });

  test('switching dataset repopulates variables and redraws', async () => {
    const model = createMockModel({ data: DATA, bins: 12 });
    cleanup = await render({ model, el: container });

    fire(q(container, 'dataset-select'), 'ccv', 'change');

    const vars = Array.from(q(container, 'variable-select').options).map(o => o.value);
    expect(vars).toEqual(['test', 'HC', 'CO', 'NOx']);
    expect(qa(container, 'full-bar').length).toBe(12);
    expect(q(container, 'prop-display').textContent).toMatch(new RegExp(`/${CCV.length} values\\)$`));
  });

  test('switching variable updates model and axis label', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    fire(q(container, 'variable-select'), 'population', 'change');

    expect(model.get('variable')).toBe('population');
    const texts = Array.from(container.querySelectorAll('svg text')).map(t => t.textContent);
    expect(texts).toContain('population');
  });

  test('honors initial variable from model', async () => {
    const model = createMockModel({ data: DATA, variable: 'population' });
    cleanup = await render({ model, el: container });

    expect(q(container, 'variable-select').value).toBe('population');
  });

  test('defaults lo/hi from the selected variable, not the first one', async () => {
    const model = createMockModel({ data: DATA, variable: 'population' });
    cleanup = await render({ model, el: container });

    const values = CITIES.map(r => r.population);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min;

    const lo = parseFloat(container.querySelector('input[aria-label="Area from"]').value);
    const hi = parseFloat(container.querySelector('input[aria-label="Area to"]').value);
    expect(lo).toBeCloseTo(min + range * 0.25, 4);
    expect(hi).toBeCloseTo(max - range * 0.25, 4);
  });

  test('renders a plain numeric array', async () => {
    const model = createMockModel({ data: GRAVITY, bins: 10 });
    cleanup = await render({ model, el: container });

    expect(qa(container, 'full-bar').length).toBe(10);
    expect(q(container, 'prop-display').textContent).toMatch(new RegExp(`/${GRAVITY.length} values\\)$`));
  });

  test('List Data opens a table of the current dataset and closes', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    q(container, 'list-data-button').click();
    const table = container.querySelector('table');
    expect(table).toBeTruthy();
    expect(table.querySelectorAll('tbody tr').length).toBe(CITIES.length);
    expect(Array.from(table.querySelectorAll('th')).map(th => th.textContent))
      .toEqual(['homeless_rate', 'homeless_count', 'unemployment_rate', 'population', 'vacancy_rate']);

    const closeBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === '×');
    closeBtn.click();
    expect(container.querySelector('table')).toBeNull();
  });

  test('Univariate Stats shows one row per variable', async () => {
    const model = createMockModel({ data: DATA });
    cleanup = await render({ model, el: container });

    q(container, 'stats-button').click();
    const table = container.querySelector('table');
    expect(table).toBeTruthy();
    expect(Array.from(table.querySelectorAll('th')).map(th => th.textContent))
      .toEqual(['Variable', 'Cases', 'Mean', 'SD', 'Min', 'LQ', 'Median', 'UQ', 'Max']);

    const rows = Array.from(table.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(5);
    const first = Array.from(rows[0].children).map(td => td.textContent);
    expect(first[0]).toBe('homeless_rate');
    expect(first[1]).toBe(String(CITIES.length));
  });

  test('shows an error when data fails to load', async () => {
    const realFetch = global.fetch;
    global.fetch = async () => ({ ok: false, statusText: 'Not Found' });
    try {
      const model = createMockModel({ data: 'https://example.invalid/missing.json' });
      const result = await render({ model, el: container });
      expect(result).toBeUndefined();
      expect(container.textContent).toMatch(/Error loading data/);
    } finally {
      global.fetch = realFetch;
    }
  });

  test('returns a cleanup function', async () => {
    const model = createMockModel({ data: DATA });
    const fn = await render({ model, el: container });
    expect(typeof fn).toBe('function');
    expect(() => fn()).not.toThrow();
  });
});

// Ported from the former hist-control widget tests (merged into histogram in c68d632)
describe('histogram widget (advanced mode)', () => {
  let container;
  let model;
  let cleanup;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    cleanup = null;
    model = createMockModel({
      advanced: true,
      title: 'Histogram Control',
      data: DATA,
      bins: 20,
      show_normal: false,
      show_full: true,
      show_restricted: true,
      restrictions: []
    });
  });

  afterEach(() => {
    if (cleanup) cleanup();
    container.remove();
  });

  test('renders title and all controls', async () => {
    cleanup = await render({ model, el: container });

    expect(container.querySelector('h3').textContent).toBe('Histogram Control');
    for (const id of [
      'dataset-select', 'variable-select', 'bins-input',
      'show-full-checkbox', 'show-restricted-checkbox', 'show-normal-checkbox',
      'clear-restrictions-button', 'restrictions-container', 'add-restriction-button',
      'stats-display', 'prop-display', 'chart-container'
    ]) {
      expect(q(container, id), id).toBeTruthy();
    }
    // lo/hi highlight inputs are available in advanced mode too (c427568)
    expect(container.querySelector('input[aria-label="Area from"]')).toBeTruthy();
    expect(container.querySelector('input[aria-label="Area to"]')).toBeTruthy();
  });

  test('show_restricted defaults to true in advanced mode', async () => {
    delete model.state.show_restricted;
    cleanup = await render({ model, el: container });
    expect(q(container, 'show-restricted-checkbox').checked).toBe(true);
  });

  test('displays stats for loaded dataset', async () => {
    cleanup = await render({ model, el: container });

    const stats = q(container, 'stats-display');
    expect(stats.style.display).toBe('block');
    expect(stats.textContent).toMatch(new RegExp(`^Full: n=${CITIES.length}, mean=-?\\d+\\.\\d{2}, SD=\\d+\\.\\d{2}$`));
  });

  test('reports the SD that divides by n, as SticiGui does', async () => {
    model.state.data = [2, 4, 4, 4, 5, 5, 7, 9];
    cleanup = await render({ model, el: container });
    expect(q(container, 'stats-display').textContent).toBe('Full: n=8, mean=5.00, SD=2.00');
  });

  test('labels selected area as Full in advanced mode', async () => {
    model.state.lo = 5;
    model.state.hi = 10;
    cleanup = await render({ model, el: container });

    expect(q(container, 'prop-display').textContent).toMatch(/^Selected area \(Full\): \d+\.\d{2}% \(\d+\/\d+ values\)$/);
  });

  test('changes variable when selector changes', async () => {
    cleanup = await render({ model, el: container });

    const varSelect = q(container, 'variable-select');
    fire(varSelect, varSelect.options[1].value, 'change');
    expect(model.get('variable')).toBe(varSelect.options[1].value);
  });

  test('toggles full histogram', async () => {
    cleanup = await render({ model, el: container });

    const checkbox = q(container, 'show-full-checkbox');
    expect(checkbox.checked).toBe(true);
    expect(qa(container, 'full-bar').length).toBeGreaterThan(0);

    check(checkbox, false);
    expect(model.get('show_full')).toBe(false);
    expect(qa(container, 'full-bar').length).toBe(0);
  });

  test('toggles restricted histogram', async () => {
    model.state.restrictions = [
      { variable: 'unemployment_rate', use_min: true, min: 5, use_max: false, max: 15 }
    ];
    cleanup = await render({ model, el: container });

    const checkbox = q(container, 'show-restricted-checkbox');
    expect(qa(container, 'restricted-bar').length).toBeGreaterThan(0);

    check(checkbox, false);
    expect(model.get('show_restricted')).toBe(false);
    expect(qa(container, 'restricted-bar').length).toBe(0);
  });

  test('toggles normal curve overlay', async () => {
    cleanup = await render({ model, el: container });

    const checkbox = q(container, 'show-normal-checkbox');
    expect(checkbox.checked).toBe(false);
    expect(q(container, 'normal-curve')).toBeNull();

    check(checkbox, true);
    expect(model.get('show_normal')).toBe(true);
    expect(q(container, 'normal-curve')).toBeTruthy();
  });

  test('adds a restriction row with all controls', async () => {
    cleanup = await render({ model, el: container });

    const rows = q(container, 'restrictions-rows');
    expect(rows.children.length).toBe(0);

    q(container, 'add-restriction-button').click();

    expect(model.get('restrictions').length).toBe(1);
    expect(rows.children.length).toBe(1);
    for (const id of ['row', 'var', 'use-min', 'min', 'use-max', 'max', 'remove']) {
      expect(q(container, `restriction-${id}-0`), id).toBeTruthy();
    }
  });

  test('removes a restriction', async () => {
    cleanup = await render({ model, el: container });

    q(container, 'add-restriction-button').click();
    expect(model.get('restrictions').length).toBe(1);

    q(container, 'restriction-remove-0').click();
    expect(model.get('restrictions').length).toBe(0);
    expect(q(container, 'restrictions-rows').children.length).toBe(0);
  });

  test('clears all restrictions', async () => {
    cleanup = await render({ model, el: container });

    const add = q(container, 'add-restriction-button');
    add.click();
    add.click();
    expect(model.get('restrictions').length).toBe(2);

    q(container, 'clear-restrictions-button').click();
    expect(model.get('restrictions').length).toBe(0);
    expect(q(container, 'restrictions-rows').children.length).toBe(0);
  });

  test('active restriction filters data and updates stats', async () => {
    cleanup = await render({ model, el: container });

    q(container, 'add-restriction-button').click();
    const minInput = q(container, 'restriction-min-0');
    fire(minInput, parseFloat(minInput.value) + 5);
    check(q(container, 'restriction-use-min-0'), true);

    expect(qa(container, 'restricted-bar').length).toBeGreaterThan(0);
    expect(q(container, 'stats-display').textContent).toContain('Restricted:');
    expect(q(container, 'prop-display').textContent).toContain('Selected area (Restricted):');
  });

  test('restriction on another variable counts matching rows', async () => {
    model.state.restrictions = [
      { variable: 'unemployment_rate', use_min: true, min: 5, use_max: true, max: 8 }
    ];
    cleanup = await render({ model, el: container });

    const n = CITIES.filter(r => r.unemployment_rate >= 5 && r.unemployment_rate <= 8).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(CITIES.length);
    expect(q(container, 'stats-display').textContent).toContain(`Restricted: n=${n},`);
  });

  test('changing restriction variable updates the model', async () => {
    cleanup = await render({ model, el: container });

    q(container, 'add-restriction-button').click();
    fire(q(container, 'restriction-var-0'), 'population', 'change');
    expect(model.get('restrictions')[0].variable).toBe('population');
  });

  test('persists variable and bins from model', async () => {
    model.state.variable = 'population';
    model.state.bins = 15;
    cleanup = await render({ model, el: container });

    expect(q(container, 'variable-select').value).toBe('population');
    expect(q(container, 'bins-input').value).toBe('15');
    expect(qa(container, 'full-bar').length).toBe(15);
  });

  test('persists checkboxes from model', async () => {
    model.state.show_full = false;
    model.state.show_restricted = false;
    model.state.show_normal = true;
    cleanup = await render({ model, el: container });

    expect(q(container, 'show-full-checkbox').checked).toBe(false);
    expect(q(container, 'show-restricted-checkbox').checked).toBe(false);
    expect(q(container, 'show-normal-checkbox').checked).toBe(true);
    expect(q(container, 'normal-curve')).toBeTruthy();
  });

  test('persists restrictions from model', async () => {
    model.state.restrictions = [
      { variable: 'population', use_min: true, min: 100, use_max: false, max: 1000 }
    ];
    cleanup = await render({ model, el: container });

    expect(q(container, 'restrictions-rows').children.length).toBe(1);
    expect(q(container, 'restriction-var-0').value).toBe('population');
    expect(q(container, 'restriction-use-min-0').checked).toBe(true);
    expect(q(container, 'restriction-min-0').value).toBe('100');
    expect(q(container, 'restriction-use-max-0').checked).toBe(false);
  });

  test('switching to gmat dataset redraws', async () => {
    cleanup = await render({ model, el: container });

    fire(q(container, 'dataset-select'), 'gmat', 'change');
    expect(qa(container, 'full-bar').length).toBe(20);
    expect(q(container, 'stats-display').textContent).toContain(`Full: n=${GMAT.length},`);
  });

  test('renders SVG axes and labels', async () => {
    cleanup = await render({ model, el: container });

    const svg = container.querySelector('svg');
    expect(svg.querySelectorAll('line').length).toBeGreaterThanOrEqual(2);
    const texts = Array.from(svg.querySelectorAll('text')).map(t => t.textContent);
    expect(texts).toContain('Count');
    expect(texts).toContain('homeless_rate');
  });
});
