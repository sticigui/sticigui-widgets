/**
 * Tests for the Sampling Distribution widget (a port of SticiGui's
 * Stici_SampleDist). The widget draws synchronously; sampling uses a seeded
 * PRNG whose seed is incremented and written back after every click.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, spacing } from '../../widgets/sampling-dist/widget.mjs';
import { normalCDFRange } from '../../src/math/stats-math.mjs';

let container;
let state;

function mount(attrs = {}) {
  state = { seed: 42, ...attrs };
  const model = { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {}, on() {} };
  container = document.createElement('div');
  document.body.appendChild(container);
  return render({ model, el: container });
}

const q = (id) => container.querySelector(`[data-testid="${id}"]`);
const qa = (id) => [...container.querySelectorAll(`[data-testid="${id}"]`)];
const text = (id) => q(id).textContent;

function change(id, value) {
  const control = q(id);
  if (control.type === 'checkbox') control.checked = value; else control.value = value;
  control.dispatchEvent(new Event('change'));
}
function input(id, value) {
  q(id).value = value;
  q(id).dispatchEvent(new Event('input'));
}
const click = (id) => q(id).click();

// A number shown after `label:` in a stats panel
function stat(panel, label) {
  const m = text(panel).match(new RegExp(`${label.replace(/[()]/g, '\\$&')}: (-?[\\d.]+%?|undefined)`));
  if (!m) throw new Error(`no ${label} in "${text(panel)}"`);
  return m[1] === 'undefined' ? NaN : parseFloat(m[1]);
}
const samples = () => stat('empirical-stats', 'Samples');

function take(count) {
  change('samples-per-click-input', count);
  click('sample-button');
}

beforeEach(() => { document.body.innerHTML = ''; });

describe('defaults and settings', () => {
  it('starts as the original does', () => {
    mount();
    expect(q('statistic-select').value).toBe('sum');
    expect(q('population-select').value).toBe('box');
    expect(q('box-input').value).toBe('0, 1, 2, 3, 4');
    expect(q('sample-size-input').value).toBe('5');
    expect(q('samples-per-click-input').value).toBe('1');
    expect(q('bins-input').value).toBe('100');
    expect(q('curve-select').value).toBe('none');
    expect(q('replace-checkbox').checked).toBe(true);
    expect(q('replace-checkbox').disabled).toBe(true);
    expect(q('population-histogram-button').style.display).toBe('none');
    expect(qa('population-bar')).toHaveLength(5);
    expect(qa('histogram-bar')).toHaveLength(0);
  });

  it('offers the original statistics, sources and curves', () => {
    mount();
    const values = (id) => [...q(id).options].map((o) => o.value);
    expect(values('statistic-select')).toEqual(['sum', 'mean', 't', 'variance', 'chi_square']);
    expect(values('population-select')).toEqual(['box', 'uniform', 'normal']);
    expect(values('curve-select')).toEqual(['none', 'normal', 't', 'chi_squared']);
  });

  it('accepts the older setting names', () => {
    mount({ population_type: 'uniform', with_replacement: false, population_values: [1, 2, 3], show_normal_overlay: true });
    expect(q('population-select').value).toBe('uniform');
    expect(q('curve-select').value).toBe('normal');
    mount({ population_values: [1, 2, 3] });
    expect(q('box-input').value).toBe('1, 2, 3');
  });

  it('limits the choices to the ones listed', () => {
    mount({ statistics: ['mean'], sources: ['normal', 'uniform'], curves: ['none', 'normal'] });
    expect([...q('statistic-select').options].map((o) => o.value)).toEqual(['mean']);
    expect(q('statistic-select').closest('div').style.display).toBe('none');
    expect(q('population-select').value).toBe('uniform');
    expect([...q('curve-select').options].map((o) => o.value)).toEqual(['none', 'normal']);
  });

  it('shows or hides controls as the settings say', () => {
    mount({ replace_control: true, population_control: true, bin_controls: false, curve_controls: false, edit_box: false });
    expect(q('replace-checkbox').disabled).toBe(false);
    expect(q('population-histogram-button').style.display).toBe('');
    expect(q('bins-input').closest('div').style.display).toBe('none');
    expect(q('curve-select').closest('div').style.display).toBe('none');
    expect(q('box-input').readOnly).toBe(true);
  });

  it('hides the sample mean and SD without stat_labels', () => {
    mount({ stat_labels: false });
    expect(text('empirical-stats')).not.toMatch(/Mean\(values\)/);
    expect(text('empirical-stats')).toMatch(/Samples: 0/);
  });
});

describe('the population histogram', () => {
  it('uses the same bins as the samples, so samples of size 1 reproduce it', () => {
    mount({ statistic: 'mean', sample_size: 1, bins: 20 });
    take(4000);
    const pop = qa('population-bar');
    const sample = qa('histogram-bar');
    expect(sample).toHaveLength(pop.length);
    pop.forEach((p, i) => {
      expect(sample[i].getAttribute('x')).toBe(p.getAttribute('x'));
      expect(sample[i].getAttribute('width')).toBe(p.getAttribute('width'));
      // Each ticket has chance 1/5: heights within sampling error
      const ph = parseFloat(p.getAttribute('height'));
      expect(parseFloat(sample[i].getAttribute('height'))).toBeGreaterThan(ph * 0.85);
      expect(parseFloat(sample[i].getAttribute('height'))).toBeLessThan(ph * 1.15);
    });
  });

  it('is not drawn for chi-square, whose box holds probabilities', () => {
    mount({ statistic: 'chi_square' });
    expect(qa('population-bar')).toHaveLength(0);
  });

  it('can be hidden with the population button', () => {
    mount({ population_control: true });
    expect(q('population-histogram-button').getAttribute('aria-pressed')).toBe('true');
    click('population-histogram-button');
    expect(qa('population-bar')).toHaveLength(0);
    expect(q('population-histogram-button').textContent).toBe('Population Histogram');
    expect(state.show_population).toBe(false);
  });
});

describe('bins for the sum and mean of draws from a box', () => {
  // The bars' left edges and widths, in the units of the axis, from the labeled ticks
  const bars = () => {
    const at = qa('histogram-bar').map((r) => [Number(r.getAttribute('x')), Number(r.getAttribute('width'))]);
    const labels = [...container.querySelectorAll('svg text')].map((t) => [Number(t.getAttribute('x')), Number(t.textContent)]);
    const [[x0, v0], [x1, v1]] = [labels[0], labels[labels.length - 1]];
    const unit = (x1 - x0) / (v1 - v0);
    return at.map(([x, w]) => [v0 + (x - x0) / unit, w / unit]);
  };

  it('finds the spacing of the numbers in a box', () => {
    expect(spacing([0, 1])).toBe(1);
    expect(spacing([1, 5, 9])).toBe(4);
    expect(spacing([-3, 0, 6])).toBe(3);
    expect(spacing([0.1, 0.3, 0.35])).toBeCloseTo(0.05, 12);
    expect(spacing([2, 2])).toBeNull();
    expect(spacing([0, Math.PI])).toBeNull();
  });

  it('gives each whole number its own bin, centered on it, as in Chapter 19', () => {
    mount({ statistic: 'sum', sample_size: 50, population_values: [0, 1], bins: 51, show_population: false });
    take(5000);
    const all = bars();
    for (const [x, w] of all) {
      expect(w).toBeCloseTo(1, 6);
      expect(Math.abs(x + 0.5 - Math.round(x + 0.5))).toBeLessThan(1e-6);
    }
    // No gaps where sums are common
    const centers = all.map(([x]) => Math.round(x + 0.5));
    for (let k = 18; k <= 32; k++) expect(centers).toContain(k);
  });

  it('uses wider bins with equally many values each when asked for fewer', () => {
    mount({ statistic: 'sum', sample_size: 50, population_values: [0, 1], bins: 10, show_population: false });
    take(3000);
    for (const [, w] of bars()) expect(w).toBeCloseTo(3, 6);
  });

  it('matches the steps of the mean, and of tickets that are not 1 apart', () => {
    mount({ statistic: 'mean', sample_size: 4, population_values: [1, 5, 9], bins: 100, show_population: false });
    take(3000);
    for (const [, w] of bars()) expect(w).toBeCloseTo(1, 6);
  });

  it('selects whole bins between half-integers', () => {
    mount({ statistic: 'sum', sample_size: 50, population_values: [0, 1], bins: 51, show_population: false, lo: 24.5, hi: 25.5 });
    take(5000);
    expect(qa('highlight-bar')).toHaveLength(1);
    const width = (id) => Number(qa(id)[0].getAttribute('width'));
    expect(width('highlight-bar')).toBeCloseTo(width('histogram-bar'), 6);
  });

  it("keeps the original's bins for chi-squared, whose gaps and spikes the textbook describes", () => {
    mount({ statistic: 'chi_square', box: '1 1 1 1', sample_size: 20, bins: 50 });
    take(2000);
    for (const r of qa('histogram-bar')) expect(Number(r.getAttribute('width'))).toBeCloseTo(760 / 50, 6);
    expect(qa('histogram-bar').length).toBeLessThan(50);
  });

  it('keeps the number of bins asked for when values are continuous', () => {
    mount({ statistic: 'mean', population_type: 'uniform', sample_size: 1, bins: 20, show_population: false });
    take(5000);
    const [[, w]] = bars();
    for (const [, width] of bars()) expect(width).toBeCloseTo(w, 6);
  });
});

describe('statistics match their theory', () => {
  // Mean and SD of many sample values against the expected value and SE
  function check(attrs, { mean = 0.03, sd = 0.04 } = {}) {
    mount({ bins: 50, ...attrs });
    take(6000);
    const ex = stat('theoretical-stats', `E(${attrs.name})`);
    const se = stat('theoretical-stats', `SE(${attrs.name})`);
    const m = stat('empirical-stats', 'Mean(values)');
    const s = stat('empirical-stats', 'SD(values)');
    expect(Math.abs(m - ex)).toBeLessThan(mean * Math.max(1, se));
    expect(Math.abs(s / se - 1)).toBeLessThan(sd);
    return { ex, se };
  }

  it('sample sum', () => {
    const { ex, se } = check({ statistic: 'sum', sample_size: 10, name: 'sum' });
    expect(ex).toBe(20);
    expect(se).toBeCloseTo(Math.sqrt(2) * Math.sqrt(10), 3);
  });

  it('sample mean', () => {
    const { ex, se } = check({ statistic: 'mean', sample_size: 10, name: 'mean' });
    expect(ex).toBe(2);
    expect(se).toBeCloseTo(Math.sqrt(2) / Math.sqrt(10), 3);
  });

  it('sample mean without replacement, with the finite population correction', () => {
    const { se } = check({ statistic: 'mean', box: '1 2 3 4 5 6 7 8 9 10', replace: false, sample_size: 6, name: 'mean' });
    expect(se).toBeCloseTo(Math.sqrt(8.25) / Math.sqrt(6) * Math.sqrt(4 / 9), 3);
  });

  it('sample t, centered at 0 whatever the population mean', () => {
    const { ex, se } = check({ statistic: 't', population: 'normal', sample_size: 10, name: 't' }, { sd: 0.05 });
    expect(ex).toBe(0);
    expect(se).toBeCloseTo(Math.sqrt(9 / 7), 3);
    mount({ statistic: 't', box: '10 11 12 13 14', sample_size: 20 });
    take(3000);
    expect(Math.abs(stat('empirical-stats', 'Mean(values)'))).toBeLessThan(0.1);
  });

  it('sample S-squared from a box', () => {
    const { ex, se } = check({ statistic: 'variance', sample_size: 10, name: 'S-squared' }, { sd: 0.05 });
    expect(ex).toBe(2);
    // μ₄ = 6.8 for the box 0..4: Var = 6.8/10 − 4·7/90
    expect(se).toBeCloseTo(Math.sqrt(0.68 - 28 / 90), 3);
  });

  it('sample S-squared from normal and uniform populations', () => {
    check({ statistic: 'variance', population: 'normal', sample_size: 8, name: 'S-squared' }, { sd: 0.05 });
    check({ statistic: 'variance', population: 'uniform', sample_size: 8, name: 'S-squared' }, { sd: 0.05 });
  });

  it('S-squared without replacement estimates the box variance with divisor N − 1', () => {
    mount({ statistic: 'variance', box: '1 2 3 4 5 6', replace: false, sample_size: 4, bins: 50 });
    take(6000);
    expect(stat('theoretical-stats', 'E(S-squared)')).toBeCloseTo(3.5, 4);
    expect(Math.abs(stat('empirical-stats', 'Mean(values)') - 3.5)).toBeLessThan(0.08);
    expect(text('theoretical-stats')).not.toMatch(/SE/);
  });

  it('sample chi-squared', () => {
    const { ex, se } = check({ statistic: 'chi_square', box: '1 1 2', sample_size: 50, name: 'Chi-Squared' }, { sd: 0.06, mean: 0.05 });
    expect(ex).toBe(2);
    expect(se).toBe(2);
    expect(text('theoretical-stats')).toMatch(/df: 2/);
  });
});

describe('sampling', () => {
  it('takes the number of samples asked for, and clears them', () => {
    mount();
    take(7);
    expect(samples()).toBe(7);
    click('sample-button');
    expect(samples()).toBe(14);
    click('clear-button');
    expect(samples()).toBe(0);
    expect(qa('histogram-bar')).toHaveLength(0);
  });

  it('stops at 10000 samples, as the original does', () => {
    mount({ sample_size: 1 });
    take(12000);
    expect(samples()).toBe(10000);
    expect(q('sample-button').disabled).toBe(true);
    expect(text('empirical-stats')).toMatch(/Maximum/);
  });

  it('advances the seed and repeats for the same seed', () => {
    mount({ statistic: 'mean', seed: 7 });
    take(5);
    expect(state.seed).toBe(8);
    const first = text('empirical-stats');
    mount({ statistic: 'mean', seed: 7 });
    take(5);
    expect(text('empirical-stats')).toBe(first);
  });

  it('never repeats a ticket without replacement', () => {
    mount({ statistic: 'variance', box: '1 2 3', replace: false, sample_size: 3, bins: 10 });
    take(200);
    // Every sample is the whole box, so S² is always 1
    expect(stat('empirical-stats', 'Mean(values)')).toBe(1);
    expect(stat('empirical-stats', 'SD(values)')).toBe(0);
  });

  it('limits the sample size to the box without replacement, and to 500 with', () => {
    mount({ box: '1 2 3 4', replace: false, sample_size: 10, replace_control: true });
    expect(q('sample-size-input').value).toBe('4');
    expect(state.sample_size).toBe(4);
    change('replace-checkbox', true);
    change('sample-size-input', 900);
    expect(q('sample-size-input').value).toBe('500');
  });

  it('needs samples of at least 2 for t and S-squared', () => {
    mount({ sample_size: 1 });
    take(3);
    change('statistic-select', 'variance');
    expect(q('sample-size-input').value).toBe('2');
    expect(samples()).toBe(0);
  });

  it('counts samples whose t is undefined because S is 0', () => {
    mount({ statistic: 't', box: '1 1 1 1 2', sample_size: 2 });
    take(200);
    expect(text('empirical-stats')).toMatch(/t undefined \(S = 0\) in \d+/);
    expect(samples()).toBe(200);
  });

  it('clears the samples when the sample size, box, population or replacement changes', () => {
    mount({ replace_control: true });
    for (const [id, value] of [['sample-size-input', 6], ['box-input', '1 2 3'], ['population-select', 'uniform'], ['population-select', 'box'], ['replace-checkbox', false]]) {
      take(3);
      change(id, value);
      expect(samples(), id).toBe(0);
    }
  });

  it('keeps the box and marks the input invalid when it has no numbers', () => {
    mount();
    change('box-input', 'abc');
    expect(q('box-input').getAttribute('aria-invalid')).toBe('true');
    expect(stat('population-stats', 'Ave(Box)')).toBe(2);
  });
});

describe('changing the statistic', () => {
  it('keeps the samples among sum, mean, t and S-squared', () => {
    mount({ sample_size: 4 });
    take(50);
    const sum = stat('empirical-stats', 'Mean(values)');
    change('statistic-select', 'mean');
    expect(samples()).toBe(50);
    expect(stat('empirical-stats', 'Mean(values)')).toBeCloseTo(sum / 4, 3);
    change('statistic-select', 'variance');
    expect(samples()).toBe(50);
  });

  it('clears the samples to and from chi-square', () => {
    mount();
    take(5);
    change('statistic-select', 'chi_square');
    expect(samples()).toBe(0);
    take(5);
    change('statistic-select', 'mean');
    expect(samples()).toBe(0);
  });

  it('converts the highlighted range between sums and means', () => {
    mount({ sample_size: 4, lo: 6, hi: 10 });
    change('statistic-select', 'mean');
    expect(q('area-from-input').value).toBe('1.5');
    expect(q('area-to-input').value).toBe('2.5');
    change('statistic-select', 'sum');
    expect(state.lo).toBe(6);
    expect(state.hi).toBe(10);
  });

  it('samples chi-square from the box only, and normalizes its probabilities', () => {
    mount({ population: 'uniform' });
    change('statistic-select', 'chi_square');
    expect(q('population-select').value).toBe('box');
    expect([...q('population-select').options].filter((o) => o.disabled).map((o) => o.value)).toEqual(['uniform', 'normal']);
    change('box-input', '1 3 0');
    expect(q('box-input').value).toBe('0.25, 0.75');
    expect(text('population-stats')).toMatch(/Categories: 2/);
    expect(q('replace-checkbox').checked).toBe(true);
  });
});

describe('curves and areas', () => {
  it('offers each curve only where it applies', () => {
    const available = () => [...q('curve-select').options].filter((o) => !o.disabled).map((o) => o.value);
    mount({ statistic: 'mean' });
    expect(available()).toEqual(['none', 'normal']);
    change('statistic-select', 't');
    expect(available()).toEqual(['none', 'normal', 't']);
    change('statistic-select', 'variance');
    expect(available()).toEqual(['none', 'normal', 'chi_squared']);
    change('statistic-select', 'chi_square');
    expect(available()).toEqual(['none', 'normal', 'chi_squared']);
  });

  it('falls back to no curve when the curve no longer applies', () => {
    mount({ statistic: 't', curve: 't' });
    expect(q('curve').dataset.curve).toBe('t');
    change('statistic-select', 'mean');
    expect(q('curve-select').value).toBe('none');
    expect(q('curve')).toBeNull();
  });

  it('draws the chosen curve with a casing', () => {
    mount({ statistic: 'variance', curve: 'chi_squared', population: 'normal' });
    const curve = q('curve');
    expect(curve.dataset.curve).toBe('chi_squared');
    expect(curve.previousSibling.getAttribute('aria-hidden')).toBe('true');
  });

  it('computes the normal approximation with the finite population correction applied once', () => {
    // E ± SE covers 68.27% under the normal curve
    const se = Math.sqrt(8.25 / 6 * 4 / 9);
    mount({ statistic: 'mean', box: '1 2 3 4 5 6 7 8 9 10', replace: false, sample_size: 6, curve: 'normal', lo: 5.5 - se, hi: 5.5 + se });
    expect(stat('area-stats', 'Normal approx')).toBeCloseTo(68.27, 1);
  });

  it('computes the t and chi-squared approximations', () => {
    mount({ statistic: 't', curve: 't', sample_size: 5, lo: -2.776, hi: 2.776 });
    expect(stat('area-stats', 'Student t approx')).toBeCloseTo(95, 1);
    mount({ statistic: 'chi_square', curve: 'chi_squared', box: '1 1 1', lo: 0, hi: 5.991 });
    expect(stat('area-stats', 'Chi-squared approx')).toBeCloseTo(95, 1);
    // (n − 1)S²/σ² for a normal population: S² ≤ σ²·χ²(0.95, 9)/9
    mount({ statistic: 'variance', curve: 'chi_squared', population: 'normal', sample_size: 10, lo: 0, hi: 16.919 / 9 });
    expect(stat('area-stats', 'Chi-squared approx')).toBeCloseTo(95, 1);
  });

  it('reports the area of the histogram between the limits, prorating partly covered bins', () => {
    // Tickets 0 and 1, two bins: edges −1.5, 0.5, 2.5, each 2 wide. From 0
    // to 1.5 covers a quarter of the first bin and half of the second.
    mount({ statistic: 'sum', box: '0 1', sample_size: 1, bins: 2, lo: 0, hi: 1.5 });
    take(500);
    const ones = stat('empirical-stats', 'Mean(values)');
    expect(stat('area-stats', 'Selected area')).toBeCloseTo(100 * (0.25 * (1 - ones) + 0.5 * ones), 1);
  });

  it('highlights exactly the range on the histogram', () => {
    mount({ statistic: 'mean', sample_size: 1, bins: 10 });
    take(200);
    expect(qa('highlight-bar')).toHaveLength(0);
    input('area-from-input', 1);
    input('area-to-input', 3);
    const bars = qa('highlight-bar');
    expect(bars.length).toBeGreaterThan(0);
    const left = Math.min(...bars.map((b) => parseFloat(b.getAttribute('x'))));
    const right = Math.max(...bars.map((b) => parseFloat(b.getAttribute('x')) + parseFloat(b.getAttribute('width'))));
    // The x axis covers 2 − 4·√2 to 2 + 4·√2 with bins 1 wide around whole
    // numbers, so it runs from −4.5 to 8.5, over 760 pixels from x = 20
    const xMin = -4.5, xMax = 8.5;
    const px = (v) => 20 + ((v - xMin) / (xMax - xMin)) * 760;
    expect(left).toBeCloseTo(px(1), 6);
    expect(right).toBeCloseTo(px(3), 6);
    expect(state.lo).toBe(1);
    expect(state.hi).toBe(3);
  });

  it('reports no area without a range', () => {
    mount({ curve: 'normal' });
    take(10);
    expect(stat('area-stats', 'Selected area')).toBe(0);
    expect(stat('area-stats', 'Normal approx')).toBe(0);
  });
});

describe('accessibility and cleanup', () => {
  it('describes the chart, and announces the sample values', () => {
    mount({ statistic: 'mean' });
    const svg = container.querySelector('svg');
    expect(svg.getAttribute('aria-label') ?? svg.querySelector('title')?.textContent).toMatch(/empty until samples/);
    expect(q('empirical-stats').getAttribute('aria-live')).toBe('polite');
    take(3);
    expect(svg.getAttribute('aria-label') ?? svg.querySelector('title')?.textContent).toMatch(/from 3 samples of size 5/);
  });

  it('empties the element on cleanup', () => {
    const cleanup = mount();
    cleanup();
    expect(container.innerHTML).toBe('');
  });
});

// Keep the reference function used to derive an expected value honest
it('uses the normal curve the tests assume', () => {
  expect(normalCDFRange(-1, 1, 0, 1)).toBeCloseTo(0.6827, 4);
});
