/**
 * Tests for Scatterplot Widget
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render } from '../../widgets/scatterplot/widget.mjs';
import { CITIES, CCV, GMAT } from '../../src/data/datasets.mjs';

// Chart geometry used by the widget (chart container is 500px tall).
const WIDTH = 800;
const HEIGHT = 500;
const MARGIN = { top: 20, right: 20, bottom: 50, left: 60 };
const CHART_H = HEIGHT - MARGIN.top - MARGIN.bottom;

// ---------------------------------------------------------------------------
// Independent statistics (SD with an n denominator, as in the original
// SticiGui scatterplot)
// ---------------------------------------------------------------------------
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sdPop = (a) => {
  const m = avg(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
};
function bivariate(x, y) {
  const mx = avg(x);
  const my = avg(y);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < x.length; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  const r = sxy / Math.sqrt(sxx * syy);
  const slope = sxy / sxx;
  return {
    n: x.length,
    mx,
    my,
    sx: sdPop(x),
    sy: sdPop(y),
    r,
    slope,
    intercept: my - slope * mx,
  };
}
const column = (rows, key) => rows.map((r) => Number(r[key]));

// Plot domain the widget uses: data range padded by 10% on each side.
function domain(values) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = (hi - lo) * 0.1 || 1;
  return [lo - pad, hi + pad];
}
// The left margin grows with the widest y tick label (about 7px a character)
// so the labels clear the axis title.
function leftMargin(yd) {
  const ticks = [yd[0], (yd[0] + yd[1]) / 2, yd[1]];
  const chars = Math.max(...ticks.map((t) => t.toFixed(1).length));
  return Math.max(MARGIN.left, 10 + chars * 7 + 34);
}
function scales(x, y) {
  const xd = domain(x);
  const yd = domain(y);
  const left = leftMargin(yd);
  const chartW = WIDTH - left - MARGIN.right;
  return {
    xd,
    yd,
    toPx: (v) => left + ((v - xd[0]) / (xd[1] - xd[0])) * chartW,
    toPy: (v) => MARGIN.top + CHART_H - ((v - yd[0]) / (yd[1] - yd[0])) * CHART_H,
    fromPx: (p) => xd[0] + ((p - left) / chartW) * (xd[1] - xd[0]),
    fromPy: (p) => yd[0] + ((MARGIN.top + CHART_H - p) / CHART_H) * (yd[1] - yd[0]),
  };
}
const attr = (node, name) => parseFloat(node.getAttribute(name));

function parseStats(text) {
  const num = '(-?[\\d.]+|NaN)';
  const re = new RegExp(
    `n = (\\d+) \\| r = ${num} \\| Mean: \\(${num}, ${num}\\) \\| ` +
      `SD: \\(${num}, ${num}\\) \\| Regression: y = ${num}x \\+ ${num}`
  );
  const m = text.match(re);
  if (!m) throw new Error(`Unparseable stats: ${text}`);
  const [, n, r, mx, my, sx, sy, slope, intercept] = m;
  return {
    n: Number(n),
    r: Number(r),
    mx: Number(mx),
    my: Number(my),
    sx: Number(sx),
    sy: Number(sy),
    slope: Number(slope),
    intercept: Number(intercept),
  };
}

describe('Scatterplot Widget', () => {
  let container;
  let mockModel;
  let cleanup;

  const q = (testid) => container.querySelector(`[data-testid="${testid}"]`);
  const qa = (testid) => container.querySelectorAll(`[data-testid="${testid}"]`);
  const stats = () => parseStats(q('stats-display').textContent);

  async function renderWidget(overrides = {}) {
    Object.assign(mockModel.attributes, overrides);
    cleanup = await render({ model: mockModel, el: container });
    return cleanup;
  }

  function toggle(testid, checked) {
    const cb = q(testid);
    cb.checked = checked;
    cb.dispatchEvent(new Event('change'));
  }

  function select(testid, value) {
    const sel = q(testid);
    sel.value = value;
    sel.dispatchEvent(new Event('change'));
  }

  function clickChart(px, py) {
    container.querySelector('svg').dispatchEvent(
      new MouseEvent('click', { clientX: px, clientY: py, bubbles: true })
    );
  }

  beforeEach(() => {
    // jsdom has no layout; give every element the chart container's size.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0, y: 0, left: 0, top: 0,
      width: WIDTH, height: HEIGHT, right: WIDTH, bottom: HEIGHT,
      toJSON() {},
    });
    // No network access in tests.
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('fetch disabled in tests'))));

    container = document.createElement('div');
    document.body.appendChild(container);
    cleanup = null;

    mockModel = {
      attributes: {
        data: { cities: CITIES, ccv: CCV, gmat: GMAT },
        x_var: null,
        y_var: null,
        show_point_of_averages: false,
        show_sd_lines: false,
        show_sd_line: false,
        show_graph_of_averages: false,
        show_regression: false,
        show_residuals: false,
        include_added_points: true,
      },
      get(key) {
        return this.attributes[key];
      },
      set(key, value) {
        this.attributes[key] = value;
      },
      save_changes() {},
    };
  });

  afterEach(() => {
    if (typeof cleanup === 'function') cleanup();
    document.documentElement.classList.remove('dark');
    document.body.removeChild(container);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  // -------------------------------------------------------------------------
  // Structure and controls
  // -------------------------------------------------------------------------

  it('renders all controls, stats display and chart container', async () => {
    await renderWidget();

    for (const id of [
      'dataset-select',
      'x-var-select',
      'y-var-select',
      'show-poa-checkbox',
      'show-sd-lines-checkbox',
      'show-sd-line-checkbox',
      'show-goa-checkbox',
      'show-regression-checkbox',
      'show-residuals-checkbox',
      'include-added-checkbox',
      'clear-button',
      'list-data-button',
      'univariate-stats-button',
      'stats-display',
      'chart-container',
    ]) {
      expect(q(id), id).toBeTruthy();
    }
    expect(container.classList.contains('sg-widget-root')).toBe(true);
  });

  it('omits the title by default and renders it when set', async () => {
    await renderWidget();
    expect(container.querySelector('h3')).toBeNull();

    container.innerHTML = '';
    cleanup();
    await renderWidget({ title: 'Scatterplot' });
    expect(container.querySelector('h3').textContent).toBe('Scatterplot');
  });

  it('shows the dataset selector only when there are multiple datasets', async () => {
    await renderWidget({ data: CCV, x_var: 'HC', y_var: 'CO' });
    expect(q('dataset-select')).toBeNull();
    expect(qa('data-point').length).toBe(96);
  });

  it('initializes with the first dataset and lists all datasets', async () => {
    await renderWidget();
    const datasetSelect = q('dataset-select');
    expect(datasetSelect.value).toBe('cities');
    expect(Array.from(datasetSelect.options).map((o) => o.value)).toEqual([
      'cities',
      'ccv',
      'gmat',
    ]);
  });

  it('populates both variable selectors with the numeric variables only', async () => {
    await renderWidget();
    const xOptions = Array.from(q('x-var-select').options).map((o) => o.value);
    const yOptions = Array.from(q('y-var-select').options).map((o) => o.value);

    expect(xOptions).toEqual([
      'homeless_rate',
      'homeless_count',
      'unemployment_rate',
      'population',
      'vacancy_rate',
    ]);
    expect(xOptions).not.toContain('city');
    expect(yOptions).toEqual(xOptions);
  });

  it('defaults x and y to the first two numeric variables', async () => {
    await renderWidget();
    expect(q('x-var-select').value).toBe('homeless_rate');
    expect(q('y-var-select').value).toBe('homeless_count');
  });

  it('uses x_var and y_var from the model', async () => {
    await renderWidget({ data: { ccv: CCV, gmat: GMAT }, x_var: 'HC', y_var: 'CO' });
    expect(q('dataset-select').value).toBe('ccv');
    expect(q('x-var-select').value).toBe('HC');
    expect(q('y-var-select').value).toBe('CO');

    const expected = bivariate(column(CCV, 'HC'), column(CCV, 'CO'));
    expect(stats().r).toBeCloseTo(expected.r, 3);
  });

  it('gives every control a label', async () => {
    await renderWidget();
    const labels = Array.from(container.querySelectorAll('label'));
    expect(labels.map((l) => l.textContent)).toEqual(
      expect.arrayContaining(['Dataset:', 'X Variable:', 'Y Variable:'])
    );
    container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      const label = container.querySelector(`label[for="${cb.id}"]`);
      expect(label, cb.id).toBeTruthy();
      expect(label.textContent.length).toBeGreaterThan(0);
    });
  });

  it('renders an SVG chart with axes, tick labels and axis titles', async () => {
    await renderWidget();
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
    expect(svg.querySelectorAll('line').length).toBeGreaterThanOrEqual(2);
    const texts = Array.from(svg.querySelectorAll('text')).map((t) => t.textContent);
    expect(texts).toContain('homeless_rate');
    expect(texts).toContain('homeless_count');
    // 3 x ticks + 3 y ticks + 2 axis titles
    expect(texts.length).toBe(8);
  });

  // -------------------------------------------------------------------------
  // Data and statistics
  // -------------------------------------------------------------------------

  it('renders one data point per row of the cities dataset', async () => {
    await renderWidget();
    expect(qa('data-point').length).toBe(50);
    expect(qa('added-point').length).toBe(0);
  });

  it('plots data points at their data coordinates', async () => {
    await renderWidget();
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const s = scales(x, y);
    const points = qa('data-point');
    [0, 17, 49].forEach((i) => {
      expect(attr(points[i], 'cx')).toBeCloseTo(s.toPx(x[i]), 6);
      expect(attr(points[i], 'cy')).toBeCloseTo(s.toPy(y[i]), 6);
    });
  });

  it('displays n, r, means, SDs and regression for the loaded data', async () => {
    await renderWidget();
    const text = q('stats-display').textContent;
    for (const label of ['n =', 'r =', 'Mean:', 'SD:', 'Regression:']) {
      expect(text).toContain(label);
    }

    const e = bivariate(column(CITIES, 'homeless_rate'), column(CITIES, 'homeless_count'));
    const s = stats();
    expect(s.n).toBe(50);
    expect(s.r).toBeCloseTo(e.r, 3);
    expect(s.mx).toBeCloseTo(e.mx, 2);
    expect(s.my).toBeCloseTo(e.my, 2);
    expect(s.sx).toBeCloseTo(e.sx, 2);
    expect(s.sy).toBeCloseTo(e.sy, 2);
    expect(s.slope).toBeCloseTo(e.slope, 3);
    expect(s.intercept).toBeCloseTo(e.intercept, 3);
  });

  it('switches to the ccv dataset and updates points and stats', async () => {
    await renderWidget();
    const before = q('stats-display').textContent;

    select('dataset-select', 'ccv');

    expect(qa('data-point').length).toBe(96);
    expect(q('stats-display').textContent).not.toBe(before);
    expect(q('x-var-select').value).toBe('test');
    expect(q('y-var-select').value).toBe('HC');
    const e = bivariate(column(CCV, 'test'), column(CCV, 'HC'));
    const s = stats();
    expect(s.n).toBe(96);
    expect(s.r).toBeCloseTo(e.r, 3);
    expect(s.slope).toBeCloseTo(e.slope, 3);
  });

  it('switches to the gmat dataset', async () => {
    await renderWidget();
    select('dataset-select', 'gmat');
    expect(qa('data-point').length).toBe(913);
    expect(stats().n).toBe(913);
  });

  it('changes the x variable, updates the model and recomputes stats', async () => {
    await renderWidget();
    const before = q('stats-display').textContent;

    select('x-var-select', 'vacancy_rate');

    expect(mockModel.get('x_var')).toBe('vacancy_rate');
    expect(q('stats-display').textContent).not.toBe(before);
    const e = bivariate(column(CITIES, 'vacancy_rate'), column(CITIES, 'homeless_count'));
    expect(stats().r).toBeCloseTo(e.r, 3);
    expect(stats().mx).toBeCloseTo(e.mx, 2);
  });

  it('changes the y variable, updates the model and recomputes stats', async () => {
    await renderWidget();
    select('y-var-select', 'unemployment_rate');

    expect(mockModel.get('y_var')).toBe('unemployment_rate');
    const e = bivariate(column(CITIES, 'homeless_rate'), column(CITIES, 'unemployment_rate'));
    expect(stats().r).toBeCloseTo(e.r, 3);
    expect(stats().my).toBeCloseTo(e.my, 2);
    const yTitle = Array.from(container.querySelectorAll('svg text')).pop();
    expect(yTitle.textContent).toBe('unemployment_rate');
  });

  // -------------------------------------------------------------------------
  // Overlays
  // -------------------------------------------------------------------------

  it('toggles the point of averages at (mean x, mean y)', async () => {
    await renderWidget();
    expect(q('show-poa-checkbox').checked).toBe(false);
    expect(q('point-of-averages')).toBeNull();

    toggle('show-poa-checkbox', true);
    expect(mockModel.get('show_point_of_averages')).toBe(true);

    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const s = scales(x, y);
    const poa = q('point-of-averages');
    expect(poa).toBeTruthy();
    expect(attr(poa, 'cx')).toBeCloseTo(s.toPx(avg(x)), 6);
    expect(attr(poa, 'cy')).toBeCloseTo(s.toPy(avg(y)), 6);

    toggle('show-poa-checkbox', false);
    expect(q('point-of-averages')).toBeNull();
  });

  it('toggles SD lines at mean - SD, mean, mean + SD on each axis', async () => {
    await renderWidget();
    expect(q('show-sd-lines-checkbox').checked).toBe(false);
    expect(qa('sd-line-vertical').length).toBe(0);
    expect(qa('sd-line-horizontal').length).toBe(0);

    toggle('show-sd-lines-checkbox', true);
    expect(mockModel.get('show_sd_lines')).toBe(true);

    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const e = bivariate(x, y);
    const s = scales(x, y);

    const vertical = Array.from(qa('sd-line-vertical'));
    const horizontal = Array.from(qa('sd-line-horizontal'));
    expect(vertical.length).toBe(3);
    expect(horizontal.length).toBe(3);

    const vx = vertical.map((l) => s.fromPx(attr(l, 'x1'))).sort((a, b) => a - b);
    expect(vx[0]).toBeCloseTo(e.mx - e.sx, 6);
    expect(vx[1]).toBeCloseTo(e.mx, 6);
    expect(vx[2]).toBeCloseTo(e.mx + e.sx, 6);
    vertical.forEach((l) => expect(attr(l, 'x1')).toBe(attr(l, 'x2')));

    const hy = horizontal.map((l) => s.fromPy(attr(l, 'y1'))).sort((a, b) => a - b);
    expect(hy[0]).toBeCloseTo(e.my - e.sy, 6);
    expect(hy[1]).toBeCloseTo(e.my, 6);
    expect(hy[2]).toBeCloseTo(e.my + e.sy, 6);
    horizontal.forEach((l) => expect(attr(l, 'y1')).toBe(attr(l, 'y2')));
  });

  // Endpoints of an SVG line converted back to data coordinates.
  function lineInData(line, s) {
    const x1 = s.fromPx(attr(line, 'x1'));
    const y1 = s.fromPy(attr(line, 'y1'));
    const x2 = s.fromPx(attr(line, 'x2'));
    const y2 = s.fromPy(attr(line, 'y2'));
    const slope = (y2 - y1) / (x2 - x1);
    return { x1, y1, x2, y2, slope, intercept: y1 - slope * x1 };
  }

  it('toggles the SD line through the point of averages with slope SD_y/SD_x', async () => {
    await renderWidget();
    expect(q('show-sd-line-checkbox').checked).toBe(false);
    expect(q('sd-line')).toBeNull();

    toggle('show-sd-line-checkbox', true);
    expect(mockModel.get('show_sd_line')).toBe(true);

    // homeless_rate vs homeless_count: r > 0
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const e = bivariate(x, y);
    expect(e.r).toBeGreaterThan(0);
    const line = lineInData(q('sd-line'), scales(x, y));
    expect(line.slope).toBeCloseTo(e.sy / e.sx, 6);
    expect(line.slope * e.mx + line.intercept).toBeCloseTo(e.my, 6);
  });

  it('draws the SD line with negative slope when r < 0', async () => {
    await renderWidget({ x_var: 'homeless_rate', y_var: 'vacancy_rate' });
    toggle('show-sd-line-checkbox', true);

    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'vacancy_rate');
    const e = bivariate(x, y);
    expect(e.r).toBeLessThan(0);
    const line = lineInData(q('sd-line'), scales(x, y));
    expect(line.slope).toBeCloseTo(-e.sy / e.sx, 6);
    expect(line.slope * e.mx + line.intercept).toBeCloseTo(e.my, 6);
  });

  it('toggles the graph of averages with one square per non-empty x bin', async () => {
    await renderWidget();
    expect(q('show-goa-checkbox').checked).toBe(false);
    expect(qa('goa-point').length).toBe(0);

    toggle('show-goa-checkbox', true);
    expect(mockModel.get('show_graph_of_averages')).toBe(true);

    // Independently bin x into 10 equal-width bins over [min, max] and
    // average x and y within each non-empty bin.
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const lo = Math.min(...x);
    const hi = Math.max(...x);
    const bins = Array.from({ length: 10 }, () => ({ xs: [], ys: [] }));
    x.forEach((xi, i) => {
      const b = Math.min(9, Math.floor(((xi - lo) / (hi - lo)) * 10));
      bins[b].xs.push(xi);
      bins[b].ys.push(y[i]);
    });
    const expected = bins.filter((b) => b.xs.length > 0).map((b) => [avg(b.xs), avg(b.ys)]);

    const s = scales(x, y);
    const squares = Array.from(qa('goa-point'));
    expect(squares.length).toBe(expected.length);
    squares.forEach((sq, i) => {
      const cx = attr(sq, 'x') + attr(sq, 'width') / 2;
      const cy = attr(sq, 'y') + attr(sq, 'height') / 2;
      expect(s.fromPx(cx)).toBeCloseTo(expected[i][0], 6);
      expect(s.fromPy(cy)).toBeCloseTo(expected[i][1], 6);
    });
    // Every data point is in exactly one bin.
    expect(bins.reduce((n, b) => n + b.xs.length, 0)).toBe(50);
  });

  it('toggles the regression line with the least-squares slope and intercept', async () => {
    await renderWidget();
    expect(q('show-regression-checkbox').checked).toBe(false);
    expect(q('regression-line')).toBeNull();

    toggle('show-regression-checkbox', true);
    expect(mockModel.get('show_regression')).toBe(true);

    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const e = bivariate(x, y);
    const line = lineInData(q('regression-line'), scales(x, y));
    expect(line.slope).toBeCloseTo(e.slope, 6);
    expect(line.intercept).toBeCloseTo(e.intercept, 4);
    // Regression line passes through the point of averages
    expect(line.slope * e.mx + line.intercept).toBeCloseTo(e.my, 6);
  });

  it('clips the SD and regression lines to the plot area', async () => {
    await renderWidget({ show_sd_line: true, show_regression: true });
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const sc = scales(x, y);

    for (const id of ['sd-line', 'regression-line']) {
      const group = q(id).closest('[clip-path]');
      expect(group).not.toBeNull();
      const clipId = group.getAttribute('clip-path').match(/url\(#(.+)\)/)[1];
      const rect = container.querySelector(`[id="${clipId}"] rect`);
      expect(attr(rect, 'x')).toBeCloseTo(sc.toPx(sc.xd[0]), 6);
      expect(attr(rect, 'y')).toBeCloseTo(sc.toPy(sc.yd[1]), 6);
      expect(attr(rect, 'x') + attr(rect, 'width')).toBeCloseTo(sc.toPx(sc.xd[1]), 6);
      expect(attr(rect, 'y') + attr(rect, 'height')).toBeCloseTo(sc.toPy(sc.yd[0]), 6);
    }

    // A second widget on the page gets its own clip path id
    const other = document.createElement('div');
    document.body.appendChild(other);
    const cleanupOther = await render({ model: mockModel, el: other });
    const ids = [...document.querySelectorAll('clipPath')].map((c) => c.id);
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(ids.length);
    cleanupOther?.();
    other.remove();
  });

  it('respects overlay settings from the model on initial render', async () => {
    await renderWidget({
      show_point_of_averages: true,
      show_sd_lines: true,
      show_sd_line: true,
      show_graph_of_averages: true,
      show_regression: true,
    });

    expect(q('show-poa-checkbox').checked).toBe(true);
    expect(q('show-sd-lines-checkbox').checked).toBe(true);
    expect(q('show-sd-line-checkbox').checked).toBe(true);
    expect(q('show-goa-checkbox').checked).toBe(true);
    expect(q('show-regression-checkbox').checked).toBe(true);
    expect(q('show-residuals-checkbox').checked).toBe(false);

    expect(q('point-of-averages')).toBeTruthy();
    expect(qa('sd-line-vertical').length).toBe(3);
    expect(q('sd-line')).toBeTruthy();
    expect(qa('goa-point').length).toBeGreaterThan(0);
    expect(q('regression-line')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // Residual plot
  // -------------------------------------------------------------------------

  it('toggles the residual plot view', async () => {
    await renderWidget();
    expect(q('show-residuals-checkbox').checked).toBe(false);
    const statsBefore = q('stats-display').textContent;

    toggle('show-residuals-checkbox', true);
    expect(mockModel.get('show_residuals')).toBe(true);

    const texts = Array.from(container.querySelectorAll('svg text')).map((t) => t.textContent);
    expect(texts).toContain('homeless_count (residuals)');
    expect(texts).toContain('homeless_rate');

    // Points are plotted at (x, residual)
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const e = bivariate(x, y);
    const resid = y.map((yi, i) => yi - (e.slope * x[i] + e.intercept));
    const s = scales(x, resid);
    const points = qa('data-point');
    expect(points.length).toBe(50);
    [0, 25, 49].forEach((i) => {
      expect(s.fromPy(attr(points[i], 'cy'))).toBeCloseTo(resid[i], 4);
    });

    // Summary stats still describe the original data
    expect(q('stats-display').textContent).toBe(statsBefore);
  });

  it('shows the regression line as y = 0 in residual view', async () => {
    await renderWidget();
    toggle('show-residuals-checkbox', true);
    toggle('show-regression-checkbox', true);

    const line = q('regression-line');
    expect(line).toBeTruthy();
    expect(attr(line, 'y1')).toBeCloseTo(attr(line, 'y2'), 6);

    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const e = bivariate(x, y);
    const resid = y.map((yi, i) => yi - (e.slope * x[i] + e.intercept));
    expect(scales(x, resid).fromPy(attr(line, 'y1'))).toBeCloseTo(0, 6);
  });

  it('hides the SD line but keeps the graph of averages in residual view', async () => {
    await renderWidget({ show_sd_line: true, show_graph_of_averages: true });
    expect(q('sd-line')).toBeTruthy();
    const goaCount = qa('goa-point').length;
    expect(goaCount).toBeGreaterThan(0);

    toggle('show-residuals-checkbox', true);
    expect(q('sd-line')).toBeNull();
    expect(qa('goa-point').length).toBe(goaCount);

    toggle('show-residuals-checkbox', false);
    expect(q('sd-line')).toBeTruthy();
  });

  // -------------------------------------------------------------------------
  // Added points
  // -------------------------------------------------------------------------

  it('adds a point typed into the Add point form', async () => {
    await renderWidget();
    q('add-point-x').value = '10';
    q('add-point-y').value = '20000';
    q('add-point-form').requestSubmit();

    expect(qa('added-point').length).toBe(1);
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const e = bivariate([...x, 10], [...y, 20000]);
    expect(stats().n).toBe(51);
    expect(stats().slope).toBeCloseTo(e.slope, 3);
  });

  it('rejects a non-numeric entry in the Add point form', async () => {
    await renderWidget();
    q('add-point-x').value = '10';
    q('add-point-y').value = '';
    q('add-point-form').requestSubmit();

    expect(qa('added-point').length).toBe(0);
    expect(q('add-point-y').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(q('add-point-y'));
  });

  it('adds a residual-view click at the point with that residual', async () => {
    await renderWidget({ show_residuals: true });
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const before = bivariate(x, y);
    const residuals = y.map((yi, i) => yi - (before.slope * x[i] + before.intercept));

    // Click on the zero line: the new point lies on the regression line,
    // which therefore does not move.
    const s = scales(x, residuals);
    clickChart(300, s.toPy(0));
    expect(stats().n).toBe(51);
    expect(stats().slope).toBeCloseTo(before.slope, 3);
    expect(stats().intercept).toBeCloseTo(before.intercept, 2);
  });

  it('adds a point where the chart is clicked and includes it in stats', async () => {
    await renderWidget();
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const s = scales(x, y);

    const px = 300;
    const py = 200;
    clickChart(px, py);

    const added = qa('added-point');
    expect(added.length).toBe(1);
    expect(qa('data-point').length).toBe(50);

    const ax = s.fromPx(px);
    const ay = s.fromPy(py);
    const e = bivariate([...x, ax], [...y, ay]);
    const st = stats();
    expect(st.n).toBe(51);
    expect(st.r).toBeCloseTo(e.r, 3);
    expect(st.mx).toBeCloseTo(e.mx, 2);
    expect(st.my).toBeCloseTo(e.my, 2);
    expect(st.slope).toBeCloseTo(e.slope, 3);

    // The added point is drawn at the clicked location (in the rescaled plot).
    const s2 = scales([...x, ax], [...y, ay]);
    expect(s2.fromPx(attr(added[0], 'cx'))).toBeCloseTo(ax, 6);
    expect(s2.fromPy(attr(added[0], 'cy'))).toBeCloseTo(ay, 6);
  });

  it('ignores clicks outside the plotting area', async () => {
    await renderWidget();
    clickChart(MARGIN.left - 10, 200); // left of y axis
    clickChart(300, HEIGHT - MARGIN.bottom + 10); // below x axis
    expect(qa('added-point').length).toBe(0);
    expect(stats().n).toBe(50);
  });

  it('toggles include added points', async () => {
    await renderWidget();
    expect(q('include-added-checkbox').checked).toBe(true);
    clickChart(300, 200);
    expect(stats().n).toBe(51);

    toggle('include-added-checkbox', false);
    expect(mockModel.get('include_added_points')).toBe(false);
    const e = bivariate(column(CITIES, 'homeless_rate'), column(CITIES, 'homeless_count'));
    expect(stats().n).toBe(50);
    expect(stats().r).toBeCloseTo(e.r, 3);

    toggle('include-added-checkbox', true);
    expect(mockModel.get('include_added_points')).toBe(true);
    expect(stats().n).toBe(51);
  });

  it('respects include_added_points = false from the model', async () => {
    await renderWidget({ include_added_points: false });
    expect(q('include-added-checkbox').checked).toBe(false);
    clickChart(300, 200);
    expect(stats().n).toBe(50);
  });

  it('clears added points when the clear button is clicked', async () => {
    await renderWidget();
    clickChart(300, 200);
    clickChart(400, 300);
    expect(qa('added-point').length).toBe(2);
    expect(stats().n).toBe(52);

    q('clear-button').click();

    expect(qa('added-point').length).toBe(0);
    expect(qa('data-point').length).toBe(50);
    expect(stats().n).toBe(50);

    // Clearing with nothing added is harmless
    q('clear-button').click();
    expect(stats().n).toBe(50);
  });

  // -------------------------------------------------------------------------
  // Popovers
  // -------------------------------------------------------------------------

  // List Data: a panel below the chart whose rows select points
  const row = (i) => container.querySelectorAll('[data-testid="list-data-row"]')[i];
  const point = (i) => container.querySelector(`[data-testid="data-point"][data-row="${i}"]`);

  it('toggles the List Data panel below the chart', async () => {
    await renderWidget();
    const panel = q('list-data-panel');
    expect(panel.hidden).toBe(true);
    expect(q('list-data-button').getAttribute('aria-expanded')).toBe('false');

    q('list-data-button').click();
    expect(panel.hidden).toBe(false);
    expect(q('list-data-button').getAttribute('aria-expanded')).toBe('true');
    expect(panel.querySelector('caption').textContent).toContain('Data: cities');
    const headers = Array.from(panel.querySelectorAll('th')).map((th) => th.textContent);
    expect(headers).toEqual(['Select', ...Object.keys(CITIES[0])]);
    expect(qa('list-data-row').length).toBe(50);
    expect(row(0).querySelectorAll('td')[1].textContent).toBe(CITIES[0].city);
    expect(row(0).querySelector('input').getAttribute('aria-label')).toBe('Select row 1');

    q('list-data-button').click();
    expect(panel.hidden).toBe(true);
  });

  it('lists the current dataset after a change of dataset', async () => {
    await renderWidget();
    q('list-data-button').click();
    select('dataset-select', 'ccv');
    expect(qa('list-data-row').length).toBe(96);
  });

  it('selects points by clicking their rows, as many as wanted', async () => {
    await renderWidget();
    q('list-data-button').click();
    row(3).click();
    row(7).querySelector('input').click();
    expect(point(3).dataset.selected).toBe('true');
    expect(point(7).dataset.selected).toBe('true');
    expect(point(4).dataset.selected).toBe('false');
    expect(row(3).querySelector('input').checked).toBe(true);
    expect(row(7).querySelector('input').checked).toBe(true);
    expect(point(3).getAttribute('r')).toBe('4.5');

    row(3).click();
    expect(point(3).dataset.selected).toBe('false');
    expect(row(3).querySelector('input').checked).toBe(false);
  });

  it('highlights a row\'s point on hover or keyboard focus, on top of the others', async () => {
    await renderWidget();
    q('list-data-button').click();
    row(5).dispatchEvent(new MouseEvent('mouseenter'));
    expect(point(5).dataset.active).toBe('true');
    expect(point(5).getAttribute('r')).toBe('6');
    expect(point(5).parentNode.lastElementChild).toBe(point(5));
    row(5).dispatchEvent(new MouseEvent('mouseleave'));
    expect(point(5).dataset.active).toBe('false');

    row(9).querySelector('input').dispatchEvent(new FocusEvent('focus'));
    expect(point(9).dataset.active).toBe('true');
    row(9).querySelector('input').dispatchEvent(new FocusEvent('blur'));
    expect(point(9).dataset.active).toBe('false');
  });

  it('keeps selections when the variables change, but not the dataset', async () => {
    await renderWidget();
    q('list-data-button').click();
    row(2).click();
    select('x-var-select', Object.keys(CITIES[0]).find((k) => k !== 'city' && k !== mockModel.attributes.x_var && typeof CITIES[0][k] === 'number'));
    expect(point(2).dataset.selected).toBe('true');
    select('dataset-select', 'ccv');
    expect(point(2).dataset.selected).toBe('false');
    expect(row(2).querySelector('input').checked).toBe(false);
  });

  it('matches points to rows when a row has a missing value', async () => {
    const rows = [{ a: 1, b: 2 }, { a: 2, b: NaN }, { a: 3, b: 5 }, { a: 4, b: 1 }];
    await renderWidget({ data: { test: rows }, x_var: 'a', y_var: 'b' });
    expect(qa('data-point').length).toBe(3);
    expect(point(1)).toBeNull();
    const s = scales([1, 3, 4], [2, 5, 1]);
    expect(Number(point(2).getAttribute('cx'))).toBeCloseTo(s.toPx(3), 5);
    expect(Number(point(2).getAttribute('cy'))).toBeCloseTo(s.toPy(5), 5);
  });

  it('shows the coordinates under the pointer', async () => {
    await renderWidget();
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    const s = scales(x, y);
    const svg = container.querySelector('svg');
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 300, clientY: 200 }));
    expect(q('cursor-position').textContent).toBe(
      `x = ${s.fromPx(300).toFixed(2)}  y = ${s.fromPy(200).toFixed(2)}`);
    // Outside the plotting area, and after leaving the chart, nothing
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 5, clientY: 200 }));
    expect(q('cursor-position').textContent).toBe('');
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 300, clientY: 200 }));
    svg.dispatchEvent(new MouseEvent('pointerleave'));
    expect(q('cursor-position').textContent).toBe('');
  });

  // Univariate Stats rows as {variable: {cases, mean, sd, min, lq, median, uq, max}}
  function readUnivariateTable(modal) {
    const out = {};
    modal.querySelectorAll('tbody tr').forEach((tr) => {
      const [name, cases, mean, sd, min, lq, median, uq, max] = Array.from(
        tr.querySelectorAll('td')
      ).map((td) => td.textContent);
      out[name] = {
        cases: Number(cases),
        mean: Number(mean),
        sd: Number(sd),
        min: Number(min),
        lq: Number(lq),
        median: Number(median),
        uq: Number(uq),
        max: Number(max),
      };
    });
    return out;
  }

  it('shows summary statistics for each numeric variable in the Univariate Stats popover', async () => {
    await renderWidget();
    q('univariate-stats-button').click();

    const modal = q('univariate-stats-modal');
    expect(modal).toBeTruthy();
    expect(modal.textContent).toContain('Univariate Statistics: cities');
    const headers = Array.from(modal.querySelectorAll('th')).map((th) => th.textContent);
    expect(headers).toEqual(['Variable', 'Cases', 'Mean', 'SD', 'Min', 'LQ', 'Median', 'UQ', 'Max']);

    const table = readUnivariateTable(modal);
    const numericVars = [
      'homeless_rate',
      'homeless_count',
      'unemployment_rate',
      'population',
      'vacancy_rate',
    ];
    expect(Object.keys(table)).toEqual(numericVars);

    numericVars.forEach((v) => {
      const values = column(CITIES, v).sort((a, b) => a - b);
      const n = values.length;
      const median = (values[n / 2 - 1] + values[n / 2]) / 2; // n = 50
      const row = table[v];
      expect(row.cases, v).toBe(n);
      expect(row.mean, v).toBeCloseTo(avg(values), 2);
      expect(row.min, v).toBe(values[0]);
      expect(row.max, v).toBe(values[n - 1]);
      expect(row.median, v).toBeCloseTo(median, 2);
      expect(row.lq, v).toBeGreaterThanOrEqual(row.min);
      expect(row.lq, v).toBeLessThanOrEqual(row.median);
      expect(row.uq, v).toBeGreaterThanOrEqual(row.median);
      expect(row.uq, v).toBeLessThanOrEqual(row.max);
    });

    modal.querySelector('[data-testid="modal-close-button"]').click();
    expect(q('univariate-stats-modal')).toBeNull();
  });

  it('reports the same SD in the Univariate Stats popover as in the stats display', async () => {
    await renderWidget();
    q('univariate-stats-button').click();
    const table = readUnivariateTable(q('univariate-stats-modal'));
    const x = column(CITIES, 'homeless_rate');
    const y = column(CITIES, 'homeless_count');
    expect(table.homeless_rate.sd).toBeCloseTo(sdPop(x), 2);
    expect(table.homeless_count.sd).toBeCloseTo(sdPop(y), 2);
    expect(table.homeless_rate.sd).toBeCloseTo(stats().sx, 2);
  });

  // -------------------------------------------------------------------------
  // Dark mode and lifecycle
  // -------------------------------------------------------------------------

  it('follows dark mode changes on the document', async () => {
    await renderWidget();
    expect(container.classList.contains('dark')).toBe(false);

    document.documentElement.classList.add('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.classList.contains('dark')).toBe(true);
    // Chart is re-rendered, not duplicated
    expect(qa('data-point').length).toBe(50);

    document.documentElement.classList.remove('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.classList.contains('dark')).toBe(false);
  });

  it('starts in dark mode when the document is already dark', async () => {
    document.documentElement.classList.add('dark');
    await renderWidget();
    expect(container.classList.contains('dark')).toBe(true);
  });

  it('returns a cleanup function that detaches listeners', async () => {
    const result = await renderWidget();
    expect(typeof result).toBe('function');
    expect(() => result()).not.toThrow();
    cleanup = null;

    clickChart(300, 200);
    expect(qa('added-point').length).toBe(0);

    document.documentElement.classList.add('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.classList.contains('dark')).toBe(false);
  });
});
