/**
 * Mount widgets with the parameters the SticiGui textbook actually passes
 * (tests/fixtures/textbook-calls.json, written by scripts/survey-textbook.mjs
 * from the original pages), under the original's parameter names, and check
 * that each widget does what the original would have done with them.
 *
 * Values a page computes (e.g. `rolls.toString()`) are left out.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render as renderSampleDist } from '../../widgets/sampling-dist/widget.mjs';
import { render as renderScatterplot, correlation } from '../../widgets/scatterplot/widget.mjs';
import { render as renderHistogram, areaBetween } from '../../widgets/histogram/widget.mjs';
import { render as renderViewer } from '../../widgets/distribution-viewer/widget.mjs';
import { render as renderProbCalc } from '../../widgets/prob-calc/widget.mjs';
import { render as renderStatCalc, DEFAULT_KEYS } from '../../widgets/stats-calc/widget.mjs';
import { render as renderCi } from '../../widgets/confidence-intervals/widget.mjs';
import { render as renderVenn } from '../../widgets/venn/widget.mjs';
import { render as renderVenn3 } from '../../widgets/venn3/widget.mjs';
import { render as renderLln } from '../../widgets/lln/widget.mjs';
import { normalCDF, tCDF, chiSquareCDF } from '../../src/math/stats-math.mjs';

const CALLS = JSON.parse(readFileSync(join(process.cwd(), 'tests/fixtures/textbook-calls.json'), 'utf8'));

const literalParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => !(v && typeof v === 'object' && 'expr' in v)));

let container;
function mount(render, params) {
  const state = { ...params };
  const model = { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {}, on() {} };
  container = document.createElement('div');
  document.body.appendChild(container);
  const result = render({ model, el: container });
  return result instanceof Promise ? result.then(() => state) : state;
}
const q = (id) => container.querySelector(`[data-testid="${id}"]`);
const shown = (el) => el.style.display !== 'none' && el.closest('div').style.display !== 'none';

beforeEach(() => { document.body.innerHTML = ''; });

describe('Stici_SampleDist calls', () => {
  // The original's choices and how it filtered them: keep a choice when the
  // parameter string contains its label or its short name (sticigui.js,
  // createSelectDataSourceControls)
  const VARIABLES = {
    'Sample Sum': ['sum', 'sum'], 'Sample Mean': ['mean', 'mean'], 'Sample t': ['t', 't'],
    'Sample S-Squared': ['s-squared', 'variance'], 'Sample Chi-Squared': ['chi-squared', 'chi_square'],
  };
  const originalFilter = (setting, table) => Object.entries(table)
    .filter(([label, [short]]) => !setting || setting === 'all' || setting.includes(label) || setting.includes(short))
    .map(([, [, port]]) => port);

  it.each(CALLS.Stici_SampleDist.map((c) => [c.page, c.params]))('%s', (page, raw) => {
    const p = literalParams(raw);
    const state = mount(renderSampleDist, p);

    const offered = [...q('statistic-select').options].map((o) => o.value);
    expect(offered).toEqual(originalFilter(p.variables, VARIABLES));
    const start = p.startsWith ?? p.startWith;
    const expected = start ? Object.values(VARIABLES).find(([short]) => short === start)[1] : offered[0];
    expect(q('statistic-select').value).toBe(expected);
    // A single statistic needs no menu
    expect(shown(q('statistic-select'))).toBe(offered.length > 1 && p.toggleVar !== false);

    if (typeof p.boxContents === 'string') {
      const tickets = p.boxContents.split(/[,\s]+/).filter(Boolean).map(Number);
      if (expected === 'chi_square') {
        const positive = tickets.filter((x) => x > 0);
        const total = positive.reduce((a, b) => a + b, 0);
        expect(q('box-input').value).toBe(positive.map((x) => String(Number((x / total).toFixed(4)))).join(', '));
      } else {
        expect(q('box-input').value).toBe(tickets.join(', '));
      }
    }
    if (typeof p.sampleSize === 'number') expect(q('sample-size-input').value).toBe(String(p.sampleSize));
    if (typeof p.bins === 'number') expect(q('bins-input').value).toBe(String(p.bins));
    if (typeof p.samplesToTake === 'number') expect(q('samples-per-click-input').value).toBe(String(p.samplesToTake));

    expect(shown(q('population-histogram-button'))).toBe(p.boxHistControl === true);
    expect(q('replace-checkbox').disabled).toBe(!(p.replaceControl === true && expected !== 'chi_square'));
    if (p.replace === false && expected !== 'chi_square') expect(q('replace-checkbox').checked).toBe(false);
    expect(shown(q('curve-select'))).toBe(p.curveControls !== false);
    const hidePopulation = p.showBoxHist === false || p.showPopHist === false || expected === 'chi_square';
    expect(container.querySelectorAll('[data-testid="population-bar"]').length > 0).toBe(!hidePopulation);
    if (p.showCurve === true) expect(q('curve')).not.toBeNull();
    if (typeof p.hiLiteLo === 'number') expect(q('area-from-input').value).toBe(String(p.hiLiteLo));

    // It samples without trouble
    q('sample-button').click();
    expect(q('empirical-stats').textContent).toMatch(/Samples: [1-9]/);
    expect(state.seed).toBeDefined();
  });
});

describe('Stici_Scatterplot calls', () => {
  // Stand-ins for what pages compute: data arrays, r, and the data files
  // (a table with the fields the page names)
  const X = [1, 2, 3, 4, 5, 6, 7, 8];
  const Y = [2, 1, 4, 3, 7, 5, 8, 6];
  const isExpr = (v) => v && typeof v === 'object' && 'expr' in v;
  function standIns(params) {
    const p = { ...params };
    if (isExpr(p.x)) p.x = X;
    if (isExpr(p.y)) p.y = Y;
    if (isExpr(p.r)) p.r = 0.6;
    if (isExpr(p.n)) p.n = 40;
    if (isExpr(p.title)) p.title = 'A title';
    return p;
  }
  afterEach(() => vi.unstubAllGlobals());

  it.each(CALLS.Stici_Scatterplot.map((c) => [c.page, c.params]))('%s', async (page, raw) => {
    const p = standIns(raw);
    const fieldNames = ['f0', 'f1', 'f2', 'f3', p.Xinit, p.Yinit].filter(Boolean);
    const table = [[...fieldNames, '//label'],
      ...X.map((x, i) => [...fieldNames.map((_, j) => String((x * (j + 1) + Y[i] * j) % 11)), `//row ${i}`])];
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
      ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve(table),
    })));
    await mount(renderScatterplot, p);

    const files = p.files !== undefined;
    const generated = !files && (p.n !== undefined || p.r !== undefined);
    const on = (key) => p[key] !== false;

    // The controls the page asks for (each defaults to shown)
    expect(!!q('show-sd-lines-checkbox')).toBe(on('sdButton'));
    expect(!!q('show-sd-line-checkbox')).toBe(on('sdLineButton'));
    expect(!!q('show-goa-checkbox')).toBe(on('graphAveButton'));
    expect(!!q('show-regression-checkbox')).toBe(on('regressButton'));
    expect(!!q('show-residuals-checkbox')).toBe(on('residualsButton'));
    expect(!!q('add-point-form')).toBe(on('addPoints'));
    expect(!!q('clear-button')).toBe(on('addPoints'));
    expect(!!q('list-data-button')).toBe(files);
    expect(!!q('x-var-select')).toBe(files);
    expect(!!q('n-input')).toBe(generated && on('showRBar'));
    expect(!!q('r-input')).toBe(generated && on('showRBar') && on('showR'));

    // r, unless the page hides it
    const rVisible = on('showR') && (!generated || on('showRBar'));
    expect(q('stats-display').hidden).toBe(!rVisible);

    // What shows at first
    expect(!!q('sd-line-vertical')).toBe(p.showSDs === true && p.showResiduals !== true);
    expect(!!q('sd-line')).toBe(p.showSdLine === true && p.showResiduals !== true);
    expect(!!q('goa-point')).toBe(p.showGraphOfAve === true);
    expect(!!q('regression-line')).toBe(p.showRegress === true && p.showResiduals !== true);
    expect(!!q('zero-line')).toBe(p.showResiduals === true);
    expect(q('point-of-averages')).not.toBeNull();

    // The points
    const pts = [...container.querySelectorAll('[data-testid="data-point"]')];
    if (files) {
      if (p.Xinit) expect(q('x-var-select').value).toBe(p.Xinit);
      if (p.Yinit) expect(q('y-var-select').value).toBe(p.Yinit);
      expect(pts.length).toBe(X.length);
    } else if (generated) {
      expect(pts.length).toBe(p.n);
      const r = correlation(pts.map((e) => Number(e.dataset.x)), pts.map((e) => Number(e.dataset.y)));
      expect(r).toBeCloseTo(Number(p.r), 10);
    } else if (p.showResiduals !== true) {
      expect(pts.map((e) => Number(e.dataset.x))).toEqual(p.x);
      expect(pts.map((e) => Number(e.dataset.y))).toEqual(p.y);
    }
  });
});

describe('Stici_HistHiLite calls', () => {
  // Stand-ins for what pages compute, and for the data files
  const isExpr = (v) => v && typeof v === 'object' && 'expr' in v;
  const TABLE = [['f0', 'f1', 'f2', 'f3', '//label'],
    ...Array.from({ length: 30 }, (_, i) => [String(i % 5), String(i), String((i * 7) % 13), String(30 - i), `//row ${i}`])];
  afterEach(() => vi.unstubAllGlobals());
  const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i++) c = c * (n - k + i) / i; return c; };

  it.each(CALLS.Stici_HistHiLite.map((c) => [c.page, c.params]))('%s', async (page, raw) => {
    const p = { ...raw };
    if (isExpr(p.n)) p.n = '20';
    if (isExpr(p.hiLiteLo)) p.hiLiteLo = '7.5';
    if (isExpr(p.hiLiteHi)) p.hiLiteHi = '12.5';
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
      ok: true, headers: { get: () => 'application/json' }, json: () => Promise.resolve(TABLE),
    })));
    await mount(renderHistogram, p);

    const binomial = p.n !== undefined || p.p !== undefined;
    const given = !binomial && p.counts !== undefined;
    const data = !binomial && !given;
    const on = (key, dflt = true) => (p[key] === undefined ? dflt : p[key] !== false);

    // Controls, as the original showed them
    expect(!!q('variable-select')).toBe(data);
    expect(!!q('dataset-select')).toBe(data && p.data.length > 1);
    expect(!!q('bins-input')).toBe(data && on('changeNumBins'));
    expect(!!q('bins-text')).toBe(!binomial && !(data && on('changeNumBins')));
    expect(!!q('univariate-stats-button')).toBe(data && on('showUnivariateStats'));
    expect(!!q('list-data-button')).toBe(data);
    expect(!!q('restrict-variable-select')).toBe(data && p.restrict === true);
    expect(!!q('n-input')).toBe(binomial);
    expect(!!q('normal-button')).toBe(on('showNormalButton', !given));
    expect(!!q('normal-curve')).toBe(p.showNormal === true);

    // The histogram
    const bars = [...container.querySelectorAll('[data-testid="bar"]')]
      .map((b) => ({ lo: Number(b.dataset.lo), hi: Number(b.dataset.hi), h: Number(b.dataset.height) }));
    expect(bars.reduce((s, b) => s + b.h * (b.hi - b.lo), 0)).toBeCloseTo(1, 10);
    if (binomial) {
      const n = Number(p.n);
      bars.forEach((b) => {
        const k = b.lo + 0.5;
        expect(b.h).toBeCloseTo(choose(n, k) * p.p ** k * (1 - p.p) ** (n - k), 10);
      });
    }
    if (given) {
      const total = p.counts.reduce((a, b) => a + b, 0);
      for (const b of bars) {
        const k = p.ends.indexOf(b.lo);
        expect(b.h).toBeCloseTo(p.counts[k] / (total * (p.ends[k + 1] - p.ends[k])), 10);
      }
    }
    if (data) expect(bars.length).toBeLessThanOrEqual(p.bins ?? 10);

    // The highlighted range the page gives (for the binomial too, which the
    // original ignored), and its area
    const lo = Number(p.hiLiteLo ?? (binomial ? -0.5 : given ? p.ends[0] : bars[0].lo));
    const hi = Number(p.hiLiteHi ?? lo);
    expect(Number(q('area-from-input').value)).toBe(lo);
    expect(Number(q('area-to-input').value)).toBe(hi);
    const ends = [...new Set(bars.flatMap((b) => [b.lo, b.hi]))].sort((a, b) => a - b);
    const heights = ends.slice(0, -1).map((e) => bars.find((b) => b.lo === e)?.h ?? 0);
    const shown = Number(q('area-stats').textContent.match(/Selected area: ([\d.]+)%/)[1]);
    expect(shown).toBeCloseTo(100 * areaBetween(lo, hi, ends, heights), 2);
  });
});

describe('Stici_NormHiLite calls', () => {
  const isExpr = (v) => v && typeof v === 'object' && 'expr' in v;
  it.each(CALLS.Stici_NormHiLite.map((c) => [c.page, c.params]))('%s', async (page, raw) => {
    const p = { ...raw };
    // Stand-ins for what pages compute
    if (isExpr(p.df)) p.df = '7';
    if (isExpr(p.hiLiteLo)) p.hiLiteLo = '-1.2';
    if (isExpr(p.hiLiteHi)) p.hiLiteHi = '1.7';
    await mount(renderViewer, p);
    const dist = p.distribution ?? 'normal';
    const df = Number(p.df ?? 2);
    const lo = Number(p.hiLiteLo ?? 0);
    const hi = Number(p.hiLiteHi ?? 0);
    const cdf = dist === 'Student-t' ? (x) => tCDF(x, df)
      : dist === 'chi-square' ? (x) => (x <= 0 ? 0 : chiSquareCDF(x, df)) : (x) => normalCDF(x);
    const expected = hi > lo ? 100 * (cdf(hi) - cdf(lo)) : 0;
    expect(q('prob-display').textContent).toBe(`Selected area: ${expected.toFixed(2)}%`);
    expect(q('density-curve').dataset.distribution).toBe({ 'Student-t': 't', 'chi-square': 'chi_square' }[dist] ?? 'normal');
    // Degrees of freedom for t and chi-square only, as in the original
    expect(q('df-input').closest('[hidden]') === null).toBe(dist !== 'normal');
    if (dist !== 'normal') expect(q('df-input').value).toBe(String(df));
  });
});

describe('distCalc calls', () => {
  it.each(CALLS.distCalc.map((c) => [c.page, c.params]))('%s', async (page, p) => {
    await mount(renderProbCalc, p);
    const select = q('distribution-select');
    const names = p.distributions?.map((d) => d[0])
      ?? ['Binomial', 'Geometric', 'Negative Binomial', 'Hypergeometric', 'Normal', 'Student t', 'Chi-square', 'Exponential', 'Poisson'];
    expect([...select.options].map((o) => o.text)).toEqual(names);
    expect(q('expect-result').hidden).toBe(p.showExpect === false);
    // Each distribution shows the parameters the page names, and calculates
    for (const [name, params] of p.distributions ?? []) {
      select.value = [...select.options].find((o) => o.text === name).value;
      select.dispatchEvent(new Event('change'));
      const labels = [...q('params-container').querySelectorAll('label')].map((l) => l.textContent.replace(/ =$/, ''));
      expect(labels).toEqual(params);
    }
  });
});

describe('statCalc calls', () => {
  it.each(CALLS.statCalc.map((c) => [c.page, c.params]))('%s', async (page, p) => {
    await mount(renderStatCalc, p);
    const keys = (p.keys ?? DEFAULT_KEYS).flat().filter(Boolean).map((k) => k[0]);
    expect([...container.querySelectorAll('button')].map((b) => b.dataset.key)).toEqual(keys);
    // 52 choose 5, as the counting problems need
    for (const k of ['5', '2', 'nCk', '5', '=']) container.querySelector(`button[data-key="${k}"]`).click();
    expect(q('display').value).toBe('2598960');
  });
});

describe('Stici_Ci calls', () => {
  const isExpr = (v) => v && typeof v === 'object' && 'expr' in v;
  it.each(CALLS.Stici_Ci.map((c) => [c.page, c.params]))('%s', async (page, raw) => {
    const p = { ...raw };
    // The pages make a random box of 0s and 1s, with at least one of each
    if (isExpr(p.boxContents)) p.boxContents = '0,1,1,0,0,1';
    await mount(renderCi, p);
    const se = q('se-select');
    const offeredSE = [...se.options].map((o) => o.textContent);
    const named = p.seChoices && p.seChoices !== 'all' ? p.seChoices.split(',') : ['True SE', 'Estimated SE', 'Bound on SE (0-1 box only)'];
    expect(offeredSE).toEqual(named);
    // The first offered applies unless useTrueSE: false rules out the true SE
    expect(se.options[se.selectedIndex].textContent).toBe(p.useTrueSE === false ? named.find((n) => n !== 'True SE') : named[0]);
    expect(se.options[se.selectedIndex].disabled).toBe(false);
    expect(q('box-input').value).toBe(String(p.boxContents).split(',').join(', '));
    expect(q('n-input').value).toBe(String(p.sampleSize ?? 2));
    expect(q('replace-checkbox').checked).toBe(p.replace !== false);
    expect(q('replace-checkbox').disabled).toBe(!p.replaceControl);
    if (p.sources === '0-1 box') expect(q('population-select').value).toBe('0-1 box');
    // Take a sample: one interval, sample mean ± factor × SE
    q('sample-button').click();
    const bar = q('ci-bar');
    expect(Number(bar.dataset.hi)).toBeGreaterThan(Number(bar.dataset.lo) - 1e-12);
    if (se.value === 'bound') {
      const n = Number(p.sampleSize ?? 2);
      const N = String(p.boxContents).split(',').length;
      const fpc = p.replace === false ? Math.sqrt((N - n) / (N - 1)) : 1;
      expect(Number(bar.dataset.hi) - Number(bar.dataset.lo)).toBeCloseTo(2 * Number(p.factor ?? 1) * fpc * 0.5 / Math.sqrt(n), 9);
    }
  });
});

describe('Stici_Venn and Stici_Venn3 calls', () => {
  const calls = [
    ...CALLS.Stici_Venn.map((c) => ['Stici_Venn', c.page, c.params]),
    ...CALLS.Stici_Venn3.map((c) => ['Stici_Venn3', c.page, c.params]),
  ];
  it.each(calls)('%s %s', async (tool, page, p) => {
    const three = tool === 'Stici_Venn3';
    await mount(three ? renderVenn3 : renderVenn, p);
    // P(A) 30%, P(B) 20% (and P(C) 10%), as in the original
    expect(q('pa-input').value).toBe('30');
    expect(q('pb-input').value).toBe('20');
    expect(q('pc-input')?.value).toBe(three ? '10' : undefined);
    const radios = container.querySelectorAll('input[type=radio]').length;
    expect(radios).toBe(three ? (p.showConditional ? 26 : 20) : 10);
    expect(q('prob-display').textContent).toMatch(/^P\(AB\): \d+\.\d%/);
  });
});

describe('Stici_Lln calls', () => {
  it.each(CALLS.Stici_Lln.map((c) => [c.page, c.params]))('%s', async (page, p) => {
    await mount(renderLln, p);
    expect(q('lln-heading').textContent).toBe(p.percent
      ? 'Law of Large Numbers: %Successes - %Expected'
      : 'Law of Large Numbers: #Successes - #Expected');
    expect(q('p-input').value).toBe('50');
    expect(q('n-input').value).toBe('800');
  });
});
