/**
 * Tests for the histogram widget, against SticiGui's Stici_HistHiLite
 * (Java/sticigui.js). Bars carry their bin and height in data units
 * (data-lo, data-hi, data-height), so these tests check the histogram without
 * the chart's pixel geometry.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, equalBins, densities, areaBetween } from '../../widgets/histogram/widget.mjs';
import { render as renderBinhist } from '../../widgets/binhist/widget.mjs';
import { render as renderNormApprox } from '../../widgets/norm-approx/widget.mjs';
import { CITIES, CCV, GMAT } from '../../src/data/datasets.mjs';
import { percentile } from '../../src/math/stats-math.mjs';

const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sdPop = (a) => { const m = avg(a); return Math.sqrt(avg(a.map((v) => (v - m) ** 2))); };
const Phi = (z) => {
  // Abramowitz and Stegun 26.2.17, independent of the widget's normalCDF
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const q = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - q : q;
};
const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; };
const column = (rows, key) => rows.map((r) => Number(r[key]));
const pct = (text, label) => Number(text.match(new RegExp(`${label}: (-?[\\d.]+)%`))?.[1]);

// A dataset in the original's file format
const TABLE = [
  ['a', 'b', 'c', 'd', '//name'],
  ...Array.from({ length: 20 }, (_, i) => [String(i % 7), String(i), String((i * 3) % 11), String(20 - i), `//case ${i}`]),
];

describe('Histogram widget', () => {
  let container;
  let state;
  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const qa = (id) => [...container.querySelectorAll(`[data-testid="${id}"]`)];
  const bars = (set = 'full') => qa('bar').filter((b) => b.dataset.set === set)
    .map((b) => ({ lo: Number(b.dataset.lo), hi: Number(b.dataset.hi), h: Number(b.dataset.height) }));
  const area = () => q('area-stats').textContent;
  async function mount(settings, renderFn = render) {
    state = { ...settings };
    const model = { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} };
    return renderFn({ model, el: container });
  }
  const setBox = (id, value) => {
    const box = q(id);
    box.value = String(value);
    box.dispatchEvent(new Event('change'));
  };
  const select = (id, value) => {
    const s = q(id);
    s.value = value;
    s.dispatchEvent(new Event('change'));
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('fetch disabled in tests'))));
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    document.body.removeChild(container);
    vi.unstubAllGlobals();
  });

  describe('helpers', () => {
    it('makes equal bins spanning the data', () => {
      expect(equalBins(4, [2, 10, 4])).toEqual([2, 4, 6, 8, 10]);
      expect(equalBins(2, [3, 3])).toEqual([2.5, 3, 3.5]);
    });

    it('makes densities: the fraction per unit, the last bin closed', () => {
      expect(densities([0, 1, 3], [0, 0.5, 1, 3])).toEqual([0.5, 0.25]);
    });

    it('prorates the bins the range cuts', () => {
      expect(areaBetween(0.5, 2, [0, 1, 3], [0.5, 0.25])).toBeCloseTo(0.25 + 0.25, 12);
      expect(areaBetween(2, 1, [0, 1, 3], [0.5, 0.25])).toBe(0);
    });

    it('takes percentiles as the textbook defines them', () => {
      expect(percentile([5, 1, 4, 2, 3], 25)).toBe(2);
      expect(percentile([5, 1, 4, 2, 3], 50)).toBe(3);
      expect(percentile([1, 2, 3, 4], 50)).toBe(2);
      expect(percentile([1, 2, 3, 4], 0)).toBe(1);
    });
  });

  describe('data', () => {
    it('plots the third field by default, in 10 equal bins spanning the data', async () => {
      await mount({ data: TABLE });
      expect(q('variable-select').value).toBe('c');
      expect([...q('variable-select').options].map((o) => o.value)).toEqual(['a', 'b', 'c', 'd']);
      const values = column(TABLE.slice(1).map((r) => ({ c: r[2] })), 'c');
      const b = bars();
      expect(b[0].lo).toBe(Math.min(...values));
      expect(b[b.length - 1].hi).toBe(Math.max(...values));
      // A density scale: the bars' areas add to 1
      expect(b.reduce((s, x) => s + x.h * (x.hi - x.lo), 0)).toBeCloseTo(1, 12);
      expect(q('info').textContent).toBe(`n=20   Mean=${avg(values).toFixed(3)}   SD=${sdPop(values).toFixed(3)}`);
    });

    it('reads the original\'s list of data files', async () => {
      fetch.mockImplementation(() => Promise.resolve({
        ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve(TABLE),
      }));
      await mount({ data: ['../../Java/Data/x.json', '../../Java/Data/y.json'] });
      expect([...q('dataset-select').options].map((o) => o.value)).toEqual(['x.json', 'y.json']);
      expect(bars().length).toBe(10);
    });

    it('highlights nothing at first, unless the page says', async () => {
      await mount({ data: { cities: CITIES } });
      expect(pct(area(), 'Selected area')).toBe(0);
      expect(qa('highlight-bar').length).toBe(0);
      container.replaceChildren();
      await mount({ data: { cities: CITIES }, variable: 'homeless_rate', hiLiteLo: '5', hiLiteHi: 12.5 });
      const values = column(CITIES, 'homeless_rate');
      const ends = equalBins(10, values);
      expect(pct(area(), 'Selected area')).toBeCloseTo(100 * areaBetween(5, 12.5, ends, densities(ends, values)), 2);
      // The highlight covers exactly the range
      const hl = qa('highlight-bar').map((b) => [Number(b.dataset.lo), Number(b.dataset.hi)]);
      expect(Math.min(...hl.map((h) => h[0]))).toBe(5);
      expect(Math.max(...hl.map((h) => h[1]))).toBe(12.5);
    });

    it('moves the highlighted range and reports its area', async () => {
      await mount({ data: { cities: CITIES }, variable: 'homeless_rate' });
      setBox('area-from-input', 2);
      setBox('area-to-input', 10);
      expect(state.lo).toBe(2);
      expect(state.hi).toBe(10);
      const values = column(CITIES, 'homeless_rate');
      // Prorated, not counted by whole bins
      const ends = equalBins(10, values);
      expect(pct(area(), 'Selected area')).toBeCloseTo(100 * areaBetween(2, 10, ends, densities(ends, values)), 2);
    });

    it('changes the number of bins, keeping the range', async () => {
      await mount({ data: { cities: CITIES }, hiLiteLo: 3, hiLiteHi: 9 });
      setBox('bins-input', 25);
      expect(bars().length).toBeLessThanOrEqual(25);
      expect(state.bins).toBe(25);
      expect(q('area-from-input').value).toBe('3');
    });

    it('shows the number of bins without a box when the page says (changeNumBins: false)', async () => {
      await mount({ data: { cities: CITIES }, bins: 15, changeNumBins: false });
      expect(q('bins-input')).toBeNull();
      expect(q('bins-text').textContent).toBe('Bins: 15');
    });

    it('shows the normal curve with the data\'s mean and SD, and its approximation', async () => {
      await mount({ data: { cities: CITIES }, variable: 'homeless_rate', hiLiteLo: 4, hiLiteHi: 8 });
      expect(q('normal-curve')).toBeNull();
      q('normal-button').click();
      expect(q('normal-button').textContent).toBe('Hide Normal Curve');
      expect(state.show_normal).toBe(true);
      const values = column(CITIES, 'homeless_rate');
      const m = avg(values);
      const s = sdPop(values);
      expect(Number(q('normal-curve').dataset.mu)).toBeCloseTo(m, 9);
      expect(Number(q('normal-curve').dataset.sd)).toBeCloseTo(s, 9);
      expect(pct(area(), 'Normal approx')).toBeCloseTo(100 * (Phi((8 - m) / s) - Phi((4 - m) / s)), 2);
    });

    it('hides buttons the page turns off', async () => {
      await mount({ data: { cities: CITIES }, showNormalButton: false, showUnivariateStats: false, listData: false });
      expect(q('normal-button')).toBeNull();
      expect(q('univariate-stats-button')).toBeNull();
      expect(q('list-data-button')).toBeNull();
    });

    it('changes datasets and variables, starting the range over', async () => {
      await mount({ data: { cities: CITIES, ccv: CCV, gmat: GMAT } });
      setBox('area-to-input', 1000);
      select('dataset-select', 'ccv');
      expect(q('info').textContent).toMatch(/^n=96 /);
      expect(pct(area(), 'Selected area')).toBe(0);
      select('variable-select', 'HC');
      expect(state.variable).toBe('HC');
    });

    it('lists the data and shows univariate statistics', async () => {
      await mount({ data: TABLE });
      q('list-data-button').click();
      expect(qa('list-data-row').length).toBe(20);
      expect([...q('list-data-panel').querySelectorAll('th')].pop().textContent).toBe('name');
      q('univariate-stats-button').click();
      const rows = [...q('univariate-stats-modal').querySelectorAll('tbody tr')]
        .map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent));
      const b = TABLE.slice(1).map((r) => Number(r[1]));
      expect(rows[1]).toEqual(['b', '20', avg(b).toFixed(2), sdPop(b).toFixed(2), '0.00',
        percentile(b, 25).toFixed(2), percentile(b, 50).toFixed(2), percentile(b, 75).toFixed(2), '19.00']);
    });
  });

  describe('restriction', () => {
    const settings = { data: { cities: CITIES }, variable: 'homeless_rate', restrict: true };

    it('restricts by the next variable, and draws the subset on the same bins', async () => {
      await mount(settings);
      expect(q('restrict-variable-select').value).toBe('homeless_count');
      expect(bars('restricted').length).toBe(0);
      const counts = column(CITIES, 'homeless_count');
      const limit = percentile(counts, 50);
      q('restrict-lower-checkbox').click();
      setBox('restrict-lower-input', limit);
      const subset = CITIES.filter((c) => c.homeless_count >= limit).map((c) => c.homeless_rate);
      const full = bars();
      const sub = bars('restricted');
      expect(sub.length).toBeGreaterThan(0);
      // The subset's own density on the full data's bins
      const ends = equalBins(10, column(CITIES, 'homeless_rate'));
      const expected = densities(ends, subset);
      for (const b of sub) {
        const k = ends.findIndex((e) => e === b.lo);
        expect(b.h).toBeCloseTo(expected[k], 12);
      }
      expect(full.length).toBeGreaterThan(0);
      expect(q('info').textContent).toContain(`Subset: n=${subset.length}   Mean=${avg(subset).toFixed(3)}`);
      setBox('area-from-input', 0);
      setBox('area-to-input', 100);
      expect(pct(area(), 'Subset data')).toBeCloseTo(100, 6);
    });

    it('keeps each variable\'s limits, and clears them', async () => {
      await mount(settings);
      q('restrict-upper-checkbox').click();
      setBox('restrict-upper-input', 5000);
      select('restrict-variable-select', 'population');
      expect(q('restrict-upper-checkbox').checked).toBe(false);
      expect(bars('restricted').length).toBe(0);
      select('restrict-variable-select', 'homeless_count');
      expect(q('restrict-upper-checkbox').checked).toBe(true);
      expect(q('restrict-upper-input').value).toBe('5000');
      q('clear-restrictions-button').click();
      expect(q('restrict-upper-checkbox').checked).toBe(false);
      expect(bars('restricted').length).toBe(0);
    });

    it('hides the original or the restricted histogram', async () => {
      await mount({ ...settings, restrictions: [{ variable: 'population', use_min: true, min: 500 }] });
      expect(q('restrict-variable-select').value).toBe('population');
      expect(bars('restricted').length).toBeGreaterThan(0);
      q('show-original-checkbox').click();
      expect(bars().length).toBe(0);
      q('show-restricted-checkbox').click();
      expect(bars('restricted').length).toBe(0);
    });

    it('offers no restriction unless the page asks', async () => {
      await mount({ data: { cities: CITIES } });
      expect(q('restrict-variable-select')).toBeNull();
      expect(q('show-original-checkbox')).toBeNull();
    });
  });

  describe('binomial', () => {
    it('draws the binomial probabilities at 0, 1, ..., n', async () => {
      await mount({ n: 6, p: 0.3 });
      const b = bars();
      expect(b.map((x) => [x.lo, x.hi])).toEqual([0, 1, 2, 3, 4, 5, 6].map((k) => [k - 0.5, k + 0.5]));
      b.forEach((x, k) => expect(x.h).toBeCloseTo(choose(6, k) * 0.3 ** k * 0.7 ** (6 - k), 12));
      for (const id of ['variable-select', 'bins-input', 'bins-text', 'list-data-button', 'univariate-stats-button']) {
        expect(q(id), id).toBeNull();
      }
    });

    it('highlights the range a page gives, which the original ignored', async () => {
      await mount({ n: 50, p: 0.5, hiLiteLo: 29.5, hiLiteHi: 50.5, showNormalButton: false });
      let tail = 0;
      for (let k = 30; k <= 50; k++) tail += choose(50, k) / 2 ** 50;
      expect(pct(area(), 'Selected area')).toBeCloseTo(100 * tail, 2);
      expect(q('normal-button')).toBeNull();
    });

    it('starts with nothing highlighted', async () => {
      await mount({ n: 10, p: 0.5 });
      expect(q('area-from-input').value).toBe('-0.5');
      expect(pct(area(), 'Selected area')).toBe(0);
    });

    it('changes n and p', async () => {
      await mount({ n: 10, p: 0.5 });
      setBox('n-input', 20);
      expect(bars().length).toBe(21);
      expect(state.n).toBe(20);
      setBox('p-input', 1);
      expect(bars().map((x) => x.h).filter((h) => h > 0)).toEqual([1]);
      expect(q('area-to-input').max).toBe('20.5');
    });

    it('approximates with the normal curve of mean np and SD √(np(1−p))', async () => {
      await mount({ n: 5, p: 0.5, showNormal: true, hiLiteLo: 1.5, hiLiteHi: 3.5 });
      const s = Math.sqrt(1.25);
      expect(Number(q('normal-curve').dataset.mu)).toBe(2.5);
      expect(pct(area(), 'Normal approx')).toBeCloseTo(100 * (Phi(1 / s) - Phi(-1 / s)), 2);
      expect(pct(area(), 'Selected area')).toBeCloseTo(100 * (10 + 10) / 32, 2);
    });
  });

  describe('a given histogram', () => {
    it('draws counts in bins of different widths on a density scale', async () => {
      const counts = [1, 2, 3, 4, 5, 5, 5, 15, 26, 26, 8];
      const ends = [0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 25, 50];
      await mount({ counts, ends, bins: 11, hiLiteLo: 11, hiLiteHi: 40 });
      const total = counts.reduce((a, b) => a + b, 0);
      bars().forEach((b, k) => expect(b.h).toBeCloseTo(counts[k] / (total * (ends[k + 1] - ends[k])), 12));
      // From 11 to 40: 4/5 of the 10-15 bin, all of 15-25, 15/25 of 25-50
      expect(pct(area(), 'Selected area')).toBeCloseTo(100 * (26 * 0.8 + 26 + 8 * 0.6) / total, 2);
      // No normal curve or button unless asked, as in the original
      expect(q('normal-button')).toBeNull();
      expect(q('bins-text').textContent).toBe('Bins: 11');
    });

    it('fits the normal curve to the histogram, or to the page\'s mu and sd', async () => {
      await mount({ counts: [1, 2, 1], ends: [0, 1, 2, 3], showNormal: true });
      expect(Number(q('normal-curve').dataset.mu)).toBeCloseTo(1.5, 12);
      expect(Number(q('normal-curve').dataset.sd)).toBeCloseTo(Math.sqrt(0.5), 12);
      container.replaceChildren();
      await mount({ counts: [1, 2, 1], ends: [0, 1, 2, 3], showNormal: true, mu: 0, sd: 1 });
      expect(Number(q('normal-curve').dataset.mu)).toBe(0);
    });

    it('refuses counts and ends that do not match', async () => {
      await mount({ counts: [1, 2], ends: [0, 1] });
      expect(container.textContent).toContain('Invalid histogram');
    });
  });

  describe('binhist and norm-approx', () => {
    it('binhist is the binomial histogram, n = 5 and p = 0.5 by default', async () => {
      await mount({}, renderBinhist);
      expect(bars().length).toBe(6);
      expect(q('n-input').value).toBe('5');
      expect(q('normal-button')).not.toBeNull();
    });

    it('norm-approx shows the original tool page\'s histogram and curve', async () => {
      await mount({}, renderNormApprox);
      // Ten bins, one of them empty
      expect(bars().length).toBe(9);
      expect(q('bins-text').textContent).toBe('Bins: 10');
      expect(Number(q('normal-curve').dataset.mu)).toBe(0);
      expect(Number(q('normal-curve').dataset.sd)).toBe(1);
      expect(pct(area(), 'Normal approx')).toBeCloseTo(100 * (Phi(2) - Phi(-2)), 2);
    });

    it('norm-approx shows the curve over data a page gives', async () => {
      await mount({ data: { cities: CITIES } }, renderNormApprox);
      expect(q('variable-select')).not.toBeNull();
      expect(q('normal-curve')).not.toBeNull();
    });
  });

  it('follows dark mode and cleans up', async () => {
    const cleanup = await mount({ n: 5, p: 0.5 });
    document.documentElement.classList.add('dark');
    await new Promise((r) => setTimeout(r, 0));
    expect(container.classList.contains('dark')).toBe(true);
    expect(bars().length).toBe(6);
    cleanup();
    document.documentElement.classList.remove('dark');
  });
});
