/**
 * Tests for the Scatterplot widget, against SticiGui's Stici_Scatterplot
 * (Java/sticigui.js). Lines and marks carry their positions in data units
 * (data-x, data-y, data-x1, ...), so these tests check the statistics
 * without the chart's pixel geometry.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, correlatedPoints, correlation } from '../../widgets/scatterplot/widget.mjs';
import { tableToRows } from '../../src/utils/fetchData.mjs';
import { PRNG } from '../../src/sim/prng.mjs';
import { CITIES, CCV, GMAT } from '../../src/data/datasets.mjs';

const WIDTH = 800;
const HEIGHT = 500;

// Independent statistics, with SDs dividing by n as in the original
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
  return { mx, my, sx: sdPop(x), sy: sdPop(y), r, slope: sxy / sxx };
}
const column = (rows, key) => rows.map((row) => Number(row[key]));
const num = (node, key) => Number(node.dataset[key]);

// A dataset in the original's file format: a header row, then rows of
// strings, with a comment field
const TABLE = [
  ['a', 'b', 'c', 'd', '//name'],
  ['1', '10', '5', '2', '//first'],
  ['2', '11', '3', '4', '//second'],
  ['3', '15', '8', '3', '//third'],
  ['4', '12', '6', '7', '//fourth'],
  ['5', '18', '9', '8', '//fifth'],
];

describe('Scatterplot widget', () => {
  let container;
  let state;
  let cleanup;

  const q = (testid) => container.querySelector(`[data-testid="${testid}"]`);
  const qa = (testid) => [...container.querySelectorAll(`[data-testid="${testid}"]`)];
  const rShown = () => q('stats-display').textContent.match(/^r = (-?[\d.]+)$/)?.[1];
  const point = (row) => container.querySelector(`[data-testid="data-point"][data-row="${row}"]`);
  const row = (i) => container.querySelector(`[data-testid="list-data-row"][data-row="${i}"]`);
  const model = () => ({
    get: (k) => state[k],
    set: (k, v) => { state[k] = v; },
    save_changes() {},
  });

  async function mount(settings) {
    state = { ...settings };
    cleanup = await render({ model: model(), el: container });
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
  const clickChart = (px, py) => container.querySelector('svg').dispatchEvent(
    new MouseEvent('click', { clientX: px, clientY: py, bubbles: true }));
  const pixel = (node) => [Number(node.getAttribute('cx')), Number(node.getAttribute('cy'))];

  beforeEach(() => {
    // jsdom has no layout; give every element the chart's size
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
      x: 0, y: 0, left: 0, top: 0, width: WIDTH, height: HEIGHT, right: WIDTH, bottom: HEIGHT, toJSON() {},
    });
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('fetch disabled in tests'))));
    container = document.createElement('div');
    document.body.appendChild(container);
    cleanup = null;
  });

  afterEach(() => {
    if (typeof cleanup === 'function') cleanup();
    document.documentElement.classList.remove('dark');
    document.body.removeChild(container);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const DATA = { cities: CITIES, ccv: CCV, gmat: GMAT };

  // ---------------------------------------------------------------------------
  // Data from files or tables
  // ---------------------------------------------------------------------------

  describe('data from files', () => {
    it('renders the menus, toggles, buttons, r and the chart', async () => {
      await mount({ data: DATA });
      for (const id of ['dataset-select', 'x-var-select', 'y-var-select', 'show-sd-lines-checkbox',
        'show-sd-line-checkbox', 'show-goa-checkbox', 'show-regression-checkbox', 'show-residuals-checkbox',
        'include-added-checkbox', 'clear-button', 'list-data-button', 'univariate-stats-button',
        'add-point-form', 'stats-display', 'chart-container']) {
        expect(q(id), id).not.toBeNull();
      }
      // No point-of-averages control: the original always shows it
      expect(q('show-poa-checkbox')).toBeNull();
    });

    it('shows a title only when given', async () => {
      await mount({ data: DATA });
      expect(container.querySelector('h3')).toBeNull();
      container.replaceChildren();
      await mount({ data: DATA, title: 'GMAT' });
      expect(container.querySelector('h3').textContent).toBe('GMAT');
    });

    it('offers a menu of datasets only when there are several', async () => {
      await mount({ data: { cities: CITIES } });
      expect(q('dataset-select')).toBeNull();
      container.replaceChildren();
      await mount({ data: DATA });
      expect([...q('dataset-select').options].map((o) => o.value)).toEqual(['cities', 'ccv', 'gmat']);
    });

    it('reads files in the original format, leaving out comment fields', async () => {
      await mount({ data: TABLE });
      expect([...q('x-var-select').options].map((o) => o.value)).toEqual(['a', 'b', 'c', 'd']);
      expect(qa('data-point').length).toBe(5);
    });

    it('plots the fourth field against the third by default, as the original', async () => {
      await mount({ data: TABLE });
      expect(q('x-var-select').value).toBe('d');
      expect(q('y-var-select').value).toBe('c');
      expect(qa('data-point').map((p) => [num(p, 'x'), num(p, 'y')]))
        .toEqual([[2, 5], [4, 3], [3, 8], [7, 6], [8, 9]]);
    });

    it('plots the variables the page names, under either name', async () => {
      await mount({ data: DATA, Xinit: 'population', Yinit: 'vacancy_rate' });
      expect(q('x-var-select').value).toBe('population');
      expect(q('y-var-select').value).toBe('vacancy_rate');
      container.replaceChildren();
      await mount({ data: DATA, x_var: 'homeless_rate', y_var: 'population' });
      expect(q('x-var-select').value).toBe('homeless_rate');
    });

    it('fetches the files a page lists, named by their file names', async () => {
      const files = { 'a.json': TABLE, 'b.json': [['p', 'q'], ['1', '2'], ['2', '1'], ['3', '5']] };
      fetch.mockImplementation((url) => Promise.resolve({
        ok: true,
        headers: { get: () => 'application/json' },
        json: () => Promise.resolve(files[url.replace(/^.*\//, '')]),
      }));
      await mount({ files: ['../../Java/Data/a.json', '../../Java/Data/b.json'] });
      expect([...q('dataset-select').options].map((o) => o.value)).toEqual(['a.json', 'b.json']);
      expect(qa('data-point').length).toBe(5);
      select('dataset-select', 'b.json');
      expect(qa('data-point').length).toBe(3);
    });

    it('reports a file that cannot be loaded', async () => {
      await mount({ files: ['missing.json'] });
      expect(container.textContent).toContain('Error loading data');
    });

    it('skips rows with a missing value, keeping points matched to rows', async () => {
      const rows = [{ a: 1, b: 2 }, { a: 2, b: NaN }, { a: 3, b: 5 }, { a: 4, b: 1 }];
      await mount({ data: { test: rows }, x_var: 'a', y_var: 'b' });
      expect(qa('data-point').length).toBe(3);
      expect(point(1)).toBeNull();
      expect([num(point(2), 'x'), num(point(2), 'y')]).toEqual([3, 5]);
    });

    it('changes variables and datasets, updating the model', async () => {
      await mount({ data: DATA, x_var: 'homeless_rate', y_var: 'homeless_count' });
      select('x-var-select', 'population');
      expect(state.x_var).toBe('population');
      const { r } = bivariate(column(CITIES, 'population'), column(CITIES, 'homeless_count'));
      expect(Number(rShown())).toBeCloseTo(r, 2);
      select('dataset-select', 'ccv');
      expect(qa('data-point').length).toBe(96);
    });
  });

  // ---------------------------------------------------------------------------
  // The correlation coefficient
  // ---------------------------------------------------------------------------

  describe('r', () => {
    it('shows r to two places, and nothing else', async () => {
      await mount({ data: DATA, x_var: 'homeless_rate', y_var: 'homeless_count' });
      const { r } = bivariate(column(CITIES, 'homeless_rate'), column(CITIES, 'homeless_count'));
      expect(q('stats-display').textContent).toBe(`r = ${r.toFixed(2)}`);
    });

    it('hides r when the page asks (showR: false), as problems that ask for it do', async () => {
      await mount({ data: DATA, showR: false });
      expect(q('stats-display').hidden).toBe(true);
      expect(q('stats-display').textContent).toBe('');
      expect(container.querySelector('svg desc, svg title')?.textContent ?? '').not.toMatch(/r =/);
    });
  });

  // ---------------------------------------------------------------------------
  // Overlays
  // ---------------------------------------------------------------------------

  describe('overlays', () => {
    const X = 'homeless_rate';
    const Y = 'homeless_count';
    let s;
    let xs;
    let ys;
    beforeEach(async () => {
      xs = column(CITIES, X);
      ys = column(CITIES, Y);
      s = bivariate(xs, ys);
      await mount({ data: { cities: CITIES }, x_var: X, y_var: Y });
    });

    it('always shows the point of averages', () => {
      const poa = q('point-of-averages');
      expect(num(poa, 'x')).toBeCloseTo(s.mx, 9);
      expect(num(poa, 'y')).toBeCloseTo(s.my, 9);
    });

    it('draws the SDs: lines one SD either side of the averages', () => {
      toggle('show-sd-lines-checkbox', true);
      expect(state.show_sd_lines).toBe(true);
      const v = qa('sd-line-vertical').map((l) => num(l, 'x1')).sort((a, b) => a - b);
      const h = qa('sd-line-horizontal').map((l) => num(l, 'y1')).sort((a, b) => a - b);
      expect(v[0]).toBeCloseTo(s.mx - s.sx, 9);
      expect(v[1]).toBeCloseTo(s.mx + s.sx, 9);
      expect(h[0]).toBeCloseTo(s.my - s.sy, 9);
      expect(h[1]).toBeCloseTo(s.my + s.sy, 9);
      toggle('show-sd-lines-checkbox', false);
      expect(qa('sd-line-vertical').length).toBe(0);
    });

    it('draws the SD line through the averages, within the points\' ranges', () => {
      toggle('show-sd-line-checkbox', true);
      const l = q('sd-line');
      const slope = (num(l, 'y2') - num(l, 'y1')) / (num(l, 'x2') - num(l, 'x1'));
      expect(slope).toBeCloseTo(Math.sign(s.r) * s.sy / s.sx, 9);
      expect(num(l, 'y1') + slope * (s.mx - num(l, 'x1'))).toBeCloseTo(s.my, 9);
      for (const k of ['x1', 'x2']) {
        expect(num(l, k)).toBeGreaterThanOrEqual(Math.min(...xs) - 1e-9);
        expect(num(l, k)).toBeLessThanOrEqual(Math.max(...xs) + 1e-9);
      }
      for (const k of ['y1', 'y2']) {
        expect(num(l, k)).toBeGreaterThanOrEqual(Math.min(...ys) - 1e-9);
        expect(num(l, k)).toBeLessThanOrEqual(Math.max(...ys) + 1e-9);
      }
    });

    it('draws the regression line across the points\' range of x', () => {
      toggle('show-regression-checkbox', true);
      const l = q('regression-line');
      expect(num(l, 'x1')).toBe(Math.min(...xs));
      expect(num(l, 'x2')).toBe(Math.max(...xs));
      for (const [xk, yk] of [['x1', 'y1'], ['x2', 'y2']]) {
        expect(num(l, yk)).toBeCloseTo(s.my + s.slope * (num(l, xk) - s.mx), 6);
      }
    });

    it('draws the graph of averages: the average y in 9 equal strips, at their middles', () => {
      toggle('show-goa-checkbox', true);
      const squares = qa('goa-point');
      const lo = Math.min(...xs);
      const width = (Math.max(...xs) - lo) / 9;
      let total = 0;
      for (const sq of squares) {
        const i = Math.round((num(sq, 'x') - lo) / width - 0.5);
        expect(num(sq, 'x')).toBeCloseTo(lo + (i + 0.5) * width, 9);
        const inStrip = ys.filter((_, j) => xs[j] >= lo + i * width && (i === 8 ? true : xs[j] < lo + (i + 1) * width));
        expect(num(sq, 'y')).toBeCloseTo(avg(inStrip), 9);
        expect(num(sq, 'count')).toBe(inStrip.length);
        total += inStrip.length;
      }
      expect(total).toBe(50);
    });

    it('plots residuals, without the SDs, SD line or regression line', () => {
      toggle('show-sd-lines-checkbox', true);
      toggle('show-sd-line-checkbox', true);
      toggle('show-regression-checkbox', true);
      toggle('show-residuals-checkbox', true);
      const res = qa('data-point').map((p) => num(p, 'y'));
      res.forEach((e, i) => expect(e).toBeCloseTo(ys[i] - (s.my + s.slope * (xs[i] - s.mx)), 6));
      expect(avg(res)).toBeCloseTo(0, 6);
      expect(q('sd-line')).toBeNull();
      expect(q('regression-line')).toBeNull();
      expect(qa('sd-line-vertical').length).toBe(0);
      expect(num(q('zero-line'), 'y1')).toBe(0);
      expect(num(q('point-of-averages'), 'y')).toBe(0);
      toggle('show-residuals-checkbox', false);
      expect(q('regression-line')).not.toBeNull();
      expect(q('sd-line')).not.toBeNull();
    });

    it('plots the graph of averages of the residuals in the residual plot', () => {
      toggle('show-goa-checkbox', true);
      const before = qa('goa-point').map((sq) => [num(sq, 'x'), num(sq, 'y')]);
      toggle('show-residuals-checkbox', true);
      const after = qa('goa-point').map((sq) => [num(sq, 'x'), num(sq, 'y')]);
      after.forEach(([x, y], i) => {
        expect(x).toBe(before[i][0]);
        expect(y).toBeCloseTo(before[i][1] - (s.my + s.slope * (x - s.mx)), 6);
      });
    });

    it('takes the axes from the points\' range, rounded out, with ticks', () => {
      const xt = qa('x-tick').map((t) => Number(t.textContent));
      const yt = qa('y-tick').map((t) => Number(t.textContent));
      expect(xt.length).toBeGreaterThan(2);
      expect(yt.length).toBeGreaterThan(2);
      // The ticks span the data, and the outer ticks are the ends of the axes
      expect(Math.min(...xt)).toBeLessThanOrEqual(Math.min(...xs));
      expect(Math.max(...xt)).toBeGreaterThanOrEqual(Math.max(...xs));
      expect(q('x-title').textContent).toBe(X);
      expect(q('y-title').textContent).toBe(Y);
    });
  });

  it('labels fewer years on a phone, so that they don\'t overlap', async () => {
    Element.prototype.getBoundingClientRect.mockReturnValue({
      x: 0, y: 0, left: 0, top: 0, width: 300, height: HEIGHT, right: 300, bottom: HEIGHT, toJSON() {},
    });
    const years = Array.from({ length: 20 }, (_, i) => 1975 + i);
    await mount({ x: years, y: years.map((_, i) => i) });
    expect(qa('x-tick').map((t) => t.textContent)).toEqual(['1975', '1980', '1985', '1990']);
  });

  describe('what the page shows at first', () => {
    it('starts with the overlays the page asks for, under either name', async () => {
      await mount({ data: DATA, showSDs: true, showSdLine: true, showGraphOfAve: true, showRegress: true });
      for (const id of ['sd-line', 'regression-line', 'goa-point', 'sd-line-vertical']) expect(q(id), id).not.toBeNull();
      expect(q('show-sd-line-checkbox').checked).toBe(true);
      container.replaceChildren();
      await mount({ data: DATA, show_residuals: true });
      expect(q('zero-line')).not.toBeNull();
      expect(q('show-residuals-checkbox').checked).toBe(true);
    });

    it('shows only the controls the page asks for', async () => {
      await mount({
        data: DATA, sdButton: false, sdLineButton: false, graphAveButton: true,
        regressButton: false, residualsButton: true, addPoints: false,
      });
      expect(q('show-sd-lines-checkbox')).toBeNull();
      expect(q('show-sd-line-checkbox')).toBeNull();
      expect(q('show-regression-checkbox')).toBeNull();
      expect(q('show-goa-checkbox')).not.toBeNull();
      expect(q('show-residuals-checkbox')).not.toBeNull();
      expect(q('include-added-checkbox')).toBeNull();
      expect(q('clear-button')).toBeNull();
      expect(q('add-point-form')).toBeNull();
    });

    it('shows what the page asks for even without its control', async () => {
      await mount({ data: DATA, regressButton: false, showRegress: true });
      expect(q('regression-line')).not.toBeNull();
    });

    it('reads settings given as strings', async () => {
      await mount({ data: DATA, showR: 'false', sdButton: 'false', graphOfAvePoints: '4', showGraphOfAve: 'true' });
      expect(q('stats-display').hidden).toBe(true);
      expect(q('show-sd-lines-checkbox')).toBeNull();
      expect(qa('goa-point').length).toBeLessThanOrEqual(4);
    });
  });

  // ---------------------------------------------------------------------------
  // Added points
  // ---------------------------------------------------------------------------

  describe('added points', () => {
    const settings = { data: { cities: CITIES }, x_var: 'homeless_rate', y_var: 'homeless_count' };

    it('adds a point where the chart is clicked, to two places', async () => {
      await mount(settings);
      const target = point(4);
      clickChart(...pixel(target));
      const added = q('added-point');
      expect(num(added, 'x')).toBe(Number(num(target, 'x').toFixed(2)));
      expect(Math.abs(num(added, 'y') - num(target, 'y'))).toBeLessThan(0.006);
    });

    it('leaves added points out of r until asked, as the original', async () => {
      await mount(settings);
      const r0 = rShown();
      clickChart(700, 40);
      expect(qa('added-point').length).toBe(1);
      expect(rShown()).toBe(r0);
      toggle('include-added-checkbox', true);
      expect(state.include_added_points).toBe(true);
      expect(rShown()).not.toBe(r0);
      const xs = [...column(CITIES, 'homeless_rate'), num(q('added-point'), 'x')];
      const ys = [...column(CITIES, 'homeless_count'), num(q('added-point'), 'y')];
      expect(Number(rShown())).toBeCloseTo(bivariate(xs, ys).r, 2);
    });

    it('adds a point typed into the Add point form', async () => {
      await mount(settings);
      const form = q('add-point-form');
      const [xIn, yIn] = form.querySelectorAll('input');
      xIn.value = '12.5';
      yIn.value = '3000';
      form.dispatchEvent(new Event('submit', { cancelable: true }));
      expect([num(q('added-point'), 'x'), num(q('added-point'), 'y')]).toEqual([12.5, 3000]);
    });

    it('ignores clicks outside the plot and in the residual plot', async () => {
      await mount(settings);
      clickChart(5, 5);
      expect(qa('added-point').length).toBe(0);
      toggle('show-residuals-checkbox', true);
      clickChart(400, 250);
      expect(qa('added-point').length).toBe(0);
    });

    it('ignores clicks when the page does not allow adding points', async () => {
      await mount({ ...settings, addPoints: false });
      clickChart(400, 250);
      expect(qa('added-point').length).toBe(0);
    });

    it('clears added points', async () => {
      await mount(settings);
      clickChart(400, 250);
      clickChart(300, 200);
      expect(qa('added-point').length).toBe(2);
      q('clear-button').click();
      expect(qa('added-point').length).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------
  // Given points and generated points
  // ---------------------------------------------------------------------------

  describe('points given as x and y', () => {
    it('plots them, without menus, List Data or Univariate Stats', async () => {
      const x = [1, 2, 3, 4, 5];
      const y = [2, 1, 4, 3, 6];
      await mount({ x, y, title: 'Faux Data' });
      expect(qa('data-point').map((p) => [num(p, 'x'), num(p, 'y')])).toEqual(x.map((v, i) => [v, y[i]]));
      for (const id of ['x-var-select', 'dataset-select', 'list-data-button', 'univariate-stats-button']) {
        expect(q(id), id).toBeNull();
      }
      expect(Number(rShown())).toBeCloseTo(bivariate(x, y).r, 2);
    });

    it('accepts numbers as strings', async () => {
      await mount({ x: '1, 2, 3', y: ['3', '1', '2'] });
      expect(qa('data-point').map((p) => num(p, 'y'))).toEqual([3, 1, 2]);
    });

    it('refuses x and y of different lengths, as the original', async () => {
      await mount({ x: [1, 2, 3], y: [1, 2] });
      expect(container.textContent).toContain('Invalid data');
    });
  });

  describe('generated points', () => {
    it('plots n points with correlation exactly r, with r and n controls', async () => {
      await mount({ n: 50, r: 0.5 });
      const pts = qa('data-point');
      expect(pts.length).toBe(50);
      expect(correlation(pts.map((p) => num(p, 'x')), pts.map((p) => num(p, 'y')))).toBeCloseTo(0.5, 10);
      expect(q('r-input').value).toBe('0.5');
      expect(q('n-input').value).toBe('50');
      expect(rShown()).toBe('0.50');
      expect(q('x-var-select')).toBeNull();
    });

    it('draws new points when r or n changes', async () => {
      await mount({ n: 50, r: 0.5 });
      const slider = q('r-slider');
      slider.value = '-0.8';
      slider.dispatchEvent(new Event('input'));
      expect(state.r).toBe(-0.8);
      expect(q('r-input').value).toBe('-0.8');
      expect(rShown()).toBe('-0.80');
      const box = q('n-input');
      box.value = '500';
      box.dispatchEvent(new Event('change'));
      expect(box.value).toBe('200');
      expect(qa('data-point').length).toBe(200);
    });

    it('drops added points when new points are drawn, as the original', async () => {
      await mount({ n: 20, r: 0 });
      clickChart(400, 250);
      expect(qa('added-point').length).toBe(1);
      const slider = q('r-slider');
      slider.value = '0.3';
      slider.dispatchEvent(new Event('input'));
      expect(qa('added-point').length).toBe(0);
    });

    it('hides r, but not n, when the page hides r (the original showed it)', async () => {
      await mount({ n: 100, r: 0.6, showR: false });
      expect(q('r-input')).toBeNull();
      expect(q('r-slider')).toBeNull();
      expect(q('n-input')).not.toBeNull();
      expect(q('stats-display').hidden).toBe(true);
    });

    it('hides the controls, and r with them, when the page asks (showRBar: false)', async () => {
      await mount({ n: 100, r: 0.8, showRBar: false });
      expect(q('r-input')).toBeNull();
      expect(q('n-input')).toBeNull();
      expect(q('stats-display').hidden).toBe(true);
    });

    it('reads r and n given as strings', async () => {
      await mount({ n: '30', r: '-0.25' });
      const pts = qa('data-point');
      expect(pts.length).toBe(30);
      expect(correlation(pts.map((p) => num(p, 'x')), pts.map((p) => num(p, 'y')))).toBeCloseTo(-0.25, 10);
    });
  });

  describe('correlatedPoints', () => {
    it.each([-1, -0.9, -0.3, 0, 0.2, 0.75, 1])('gives r = %s exactly', (r) => {
      for (const seed of [1, 2, 3]) {
        const { x, y } = correlatedPoints(40, r, new PRNG(seed));
        expect(correlation(x, y)).toBeCloseTo(r, 10);
        // Scaled to run from 1 to 9.5, as the original
        expect(Math.min(...x)).toBeCloseTo(1, 10);
        expect(Math.max(...y)).toBeCloseTo(9.5, 10);
      }
    });

    it('handles one and two points as the original', () => {
      expect(correlatedPoints(1, 0.5, new PRNG(1))).toEqual({ x: [5.5], y: [5.5] });
      expect(correlation(...Object.values(correlatedPoints(2, 0.9, new PRNG(1))))).toBeCloseTo(1, 10);
      expect(correlation(...Object.values(correlatedPoints(2, -0.8, new PRNG(1))))).toBeCloseTo(-1, 10);
    });
  });

  describe('tableToRows', () => {
    it('makes objects from a header row and string values', () => {
      expect(tableToRows([['a', 'b', '//c'], ['1', '000229', '//x'], ['2.5', '', '//y']])).toEqual([
        { a: 1, b: 229, '//c': '//x' },
        { a: 2.5, b: '', '//c': '//y' },
      ]);
    });

    it('puts a long row\'s extra cells in the last field, as the original', () => {
      expect(tableToRows([['a', '//c'], ['1', '//New', 'York']])).toEqual([{ a: 1, '//c': '//New York' }]);
    });

    it('leaves rows that are objects alone', () => {
      expect(tableToRows(CITIES)).toBe(CITIES);
    });
  });

  // ---------------------------------------------------------------------------
  // List Data and Univariate Stats
  // ---------------------------------------------------------------------------

  describe('List Data', () => {
    it('toggles a table of the data below the chart', async () => {
      await mount({ data: DATA });
      const panel = q('list-data-panel');
      expect(panel.hidden).toBe(true);
      q('list-data-button').click();
      expect(panel.hidden).toBe(false);
      expect(q('list-data-button').getAttribute('aria-expanded')).toBe('true');
      expect(panel.querySelector('caption').textContent).toContain('Data: cities');
      expect([...panel.querySelectorAll('th')].map((th) => th.textContent)).toEqual(['Select', ...Object.keys(CITIES[0])]);
      expect(qa('list-data-row').length).toBe(50);
      expect(row(0).querySelector('input').getAttribute('aria-label')).toBe('Select row 1');
      q('list-data-button').click();
      expect(panel.hidden).toBe(true);
    });

    it('shows comment fields without their slashes', async () => {
      await mount({ data: TABLE });
      q('list-data-button').click();
      expect([...q('list-data-panel').querySelectorAll('th')].pop().textContent).toBe('name');
      expect([...row(1).querySelectorAll('td')].pop().textContent).toBe('second');
    });

    it('selects points by their rows, and highlights a row\'s point on hover', async () => {
      await mount({ data: DATA });
      q('list-data-button').click();
      row(3).click();
      row(7).querySelector('input').click();
      expect(point(3).dataset.selected).toBe('true');
      expect(point(7).dataset.selected).toBe('true');
      expect(point(4).dataset.selected).toBe('false');
      row(3).click();
      expect(point(3).dataset.selected).toBe('false');
      row(5).dispatchEvent(new MouseEvent('mouseenter'));
      expect(point(5).dataset.active).toBe('true');
      expect(point(5).parentNode.lastElementChild).toBe(point(5));
      row(5).dispatchEvent(new MouseEvent('mouseleave'));
      expect(point(5).dataset.active).toBe('false');
    });

    it('keeps selections when the variables change, but not the dataset', async () => {
      await mount({ data: DATA });
      q('list-data-button').click();
      row(2).click();
      select('x-var-select', 'population');
      expect(point(2).dataset.selected).toBe('true');
      select('dataset-select', 'ccv');
      expect(point(2).dataset.selected).toBe('false');
      expect(qa('list-data-row').length).toBe(96);
    });
  });

  it('shows each variable\'s statistics in Univariate Stats', async () => {
    await mount({ data: DATA });
    q('univariate-stats-button').click();
    const modal = q('univariate-stats-modal');
    expect(modal.textContent).toContain('Univariate Statistics: cities');
    const rows = Object.fromEntries([...modal.querySelectorAll('tbody tr')].map((tr) => {
      const cells = [...tr.querySelectorAll('td')].map((td) => td.textContent);
      return [cells[0], cells.slice(1).map(Number)];
    }));
    expect(Object.keys(rows)).toEqual(['homeless_rate', 'homeless_count', 'unemployment_rate', 'population', 'vacancy_rate']);
    for (const [v, [cases, mean, sd, min, , , , max]] of Object.entries(rows)) {
      const values = column(CITIES, v);
      expect(cases).toBe(50);
      expect(mean).toBeCloseTo(avg(values), 2);
      expect(sd).toBeCloseTo(sdPop(values), 2);
      expect(min).toBe(Math.min(...values));
      expect(max).toBe(Math.max(...values));
    }
    modal.querySelector('[data-testid="modal-close-button"]').click();
    expect(q('univariate-stats-modal')).toBeNull();
  });

  it('shows the coordinates under the pointer', async () => {
    await mount({ data: DATA });
    const svg = container.querySelector('svg');
    const [px, py] = pixel(point(0));
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: px, clientY: py }));
    const [, cx, cy] = q('cursor-position').textContent.match(/^x = (\S+) {2}y = (\S+)$/);
    expect(Number(cx)).toBeCloseTo(num(point(0), 'x'), 2);
    expect(Number(cy)).toBeCloseTo(num(point(0), 'y'), 2);
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 5, clientY: 200 }));
    expect(q('cursor-position').textContent).toBe('');
    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: px, clientY: py }));
    svg.dispatchEvent(new MouseEvent('pointerleave'));
    expect(q('cursor-position').textContent).toBe('');
  });

  // ---------------------------------------------------------------------------
  // Dark mode and lifecycle
  // ---------------------------------------------------------------------------

  it('follows dark mode changes on the document', async () => {
    await mount({ data: DATA });
    document.documentElement.classList.add('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.classList.contains('dark')).toBe(true);
    // The chart is drawn again, not twice
    expect(qa('data-point').length).toBe(50);
  });

  it('returns a cleanup function that detaches listeners', async () => {
    const result = await mount({ data: DATA });
    result();
    cleanup = null;
    clickChart(300, 200);
    expect(qa('added-point').length).toBe(0);
    document.documentElement.classList.add('dark');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.classList.contains('dark')).toBe(false);
  });
});
