/**
 * Tests for the probability calculator, against SticiGui's distCalc
 * (Java/sticigui.js) and the textbook's definitions.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, DISTRIBUTIONS, chance, parseValue } from '../../widgets/prob-calc/widget.mjs';

const dist = (v) => DISTRIBUTIONS.find((d) => d.value === v);
const choose = (n, k) => {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return c;
};
const sum = (from, to, f) => {
  let s = 0;
  for (let k = from; k <= to; k++) s += f(k);
  return s;
};
const factorial = (k) => (k <= 1 ? 1 : k * factorial(k - 1));

describe('chance', () => {
  it('binomial: P(3 <= X <= 5) for n = 10, p = 0.5', () => {
    expect(chance(dist('binomial'), { n: 10, p: 0.5 }, 3, 5)).toBeCloseTo(sum(3, 5, (k) => choose(10, k)) / 1024, 12);
  });

  it('counts the whole numbers between limits that are not whole', () => {
    const b = dist('binomial');
    expect(chance(b, { n: 10, p: 0.5 }, 2.5, 5.5)).toBeCloseTo(chance(b, { n: 10, p: 0.5 }, 3, 5), 12);
    // The original's geometric gave NaN here
    expect(chance(dist('geometric'), { p: 0.5 }, 1.5, null)).toBeCloseTo(0.5, 12);
  });

  it('geometric counts draws up to the first success', () => {
    expect(chance(dist('geometric'), { p: 0.25 }, 1, 1)).toBeCloseTo(0.25, 12);
    expect(chance(dist('geometric'), { p: 0.25 }, 3, 3)).toBeCloseTo(0.75 ** 2 * 0.25, 12);
    expect(chance(dist('geometric'), { p: 0.25 }, null, 0)).toBe(0);
  });

  it('negative binomial counts draws up to the rth success, as the textbook does', () => {
    // P(X = k) = C(k-1, r-1) p^r (1-p)^(k-r)
    const pmf = (k) => choose(k - 1, 1) * 0.3 ** 2 * 0.7 ** (k - 2);
    expect(chance(dist('negative_binomial'), { p: 0.3, r: 2 }, 2, 6)).toBeCloseTo(sum(2, 6, pmf), 12);
    expect(chance(dist('negative_binomial'), { p: 0.3, r: 2 }, null, 1)).toBe(0);
    // r = 1 is the geometric
    expect(chance(dist('negative_binomial'), { p: 0.4, r: 1 }, 2, 4))
      .toBeCloseTo(chance(dist('geometric'), { p: 0.4 }, 2, 4), 12);
  });

  it('hypergeometric: G of N tickets are "1", n drawn without replacement', () => {
    const pmf = (k) => (choose(4, k) * choose(6, 3 - k)) / choose(10, 3);
    expect(chance(dist('hypergeometric'), { N: 10, G: 4, n: 3 }, 1, 2)).toBeCloseTo(pmf(1) + pmf(2), 12);
    expect(chance(dist('hypergeometric'), { N: 10, G: 4, n: 3 }, 0, null)).toBeCloseTo(1, 12);
  });

  it('Poisson: the lower limit is included, and the cdf is right', () => {
    // The original left X = lo out, and divided each term by k! for m!
    const pmf = (k) => Math.exp(-2) * 2 ** k / factorial(k);
    expect(chance(dist('poisson'), { mean: 2 }, 1, 3)).toBeCloseTo(pmf(1) + pmf(2) + pmf(3), 12);
  });

  it('exponential has no chance below 0', () => {
    expect(chance(dist('exponential'), { mean: 2 }, -5, 2)).toBeCloseTo(1 - Math.exp(-1), 12);
  });

  it('continuous distributions', () => {
    expect(chance(dist('normal'), { mean: 100, SD: 15 }, 85, 115)).toBeCloseTo(0.682689, 6);
    expect(chance(dist('t'), { df: 3 }, -3.182446, 3.182446)).toBeCloseTo(0.95, 6);
    expect(chance(dist('chi_square'), { df: 4 }, 9.487729, null)).toBeCloseTo(0.05, 6);
  });

  it('is 0 for reversed limits and NaN for parameters that make no sense', () => {
    expect(chance(dist('normal'), { mean: 0, SD: 1 }, 2, 1)).toBe(0);
    expect(chance(dist('binomial'), { n: 10, p: 1.5 }, 0, 5)).toBeNaN();
    expect(chance(dist('binomial'), { n: 2.5, p: 0.5 }, 0, 5)).toBeNaN();
    expect(chance(dist('hypergeometric'), { N: 10, G: 11, n: 3 }, 0, 5)).toBeNaN();
    expect(chance(dist('normal'), { mean: 0, SD: 0 }, 0, 5)).toBeNaN();
  });
});

describe('parseValue', () => {
  it('reads numbers, commas and percentages as the original did', () => {
    expect(parseValue('1,000')).toBe(1000);
    expect(parseValue(' 0.25 ')).toBe(0.25);
    expect(parseValue('50%', { percent: true })).toBe(0.5);
    expect(parseValue('')).toBeNaN();
    expect(parseValue('abc')).toBeNaN();
  });
});

describe('Probability calculator', () => {
  let container;
  let state;
  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const mount = (settings) => {
    state = { ...settings };
    return render({ model: { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} }, el: container });
  };
  const type = (id, v) => {
    const box = q(id);
    box.value = String(v);
    box.dispatchEvent(new Event('change'));
  };
  const tick = (id, on = true) => {
    const c = q(id);
    c.checked = on;
    c.dispatchEvent(new Event('change'));
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    document.body.removeChild(container);
  });

  it('starts as the original did: the binomial, empty parameters, no limits', () => {
    mount({});
    expect([...q('distribution-select').options].map((o) => o.text)).toEqual([
      'Binomial', 'Geometric', 'Negative Binomial', 'Hypergeometric', 'Normal', 'Student t', 'Chi-square', 'Exponential', 'Poisson',
    ]);
    expect(q('param-n').value).toBe('');
    expect(q('param-p').value).toBe('');
    expect(q('use-lo-checkbox').checked).toBe(false);
    expect(q('lo-input').value).toBe('0');
    expect(q('prob-result').textContent).toBe('');
    expect(container.textContent).toContain('If X has a');
  });

  it('reads as one sentence and calculates as the reader fills it in', () => {
    mount({});
    type('param-n', 10);
    type('param-p', '50%');
    expect(q('expect-result').textContent).toBe('E(X) = 5.0000; SE(X) = 1.5811');
    expect(q('prob-result').textContent).toBe('');
    tick('use-lo-checkbox');
    type('lo-input', 3);
    tick('use-hi-checkbox');
    type('hi-input', 5);
    expect(q('prob-result').textContent).toBe(`${(100 * sum(3, 5, (k) => choose(10, k)) / 1024).toFixed(5)}%`);
    expect(state).toMatchObject({ params: { n: '10', p: '50%' }, use_lo: true, lo: 3, use_hi: true, hi: 5 });
  });

  it('offers only the distributions a page lists, in its order', () => {
    mount({ distributions: [['Hypergeometric', ['N', 'G', 'n']]] });
    expect([...q('distribution-select').options].map((o) => o.text)).toEqual(['Hypergeometric']);
    expect([...q('params-container').querySelectorAll('input')].map((i) => i.dataset.testid)).toEqual(['param-N', 'param-G', 'param-n']);
  });

  it('switches distributions, keeping what was typed', () => {
    mount({ distribution: 'normal', params: { mean: 100, sd: 15 }, use_lo: true, lo: 85, use_hi: true, hi: 115 });
    expect(q('prob-result').textContent).toBe('68.26895%');
    const select = q('distribution-select');
    select.value = 'exponential';
    select.dispatchEvent(new Event('change'));
    expect(q('param-mean').value).toBe('100');
    expect(state.distribution).toBe('exponential');
    expect(q('prob-result').textContent).toBe(`${(100 * (Math.exp(-0.85) - Math.exp(-1.15))).toFixed(5)}%`);
    expect(container.textContent).toContain('E(X) = 100.0000; SE(X) = 100.0000');
  });

  it('labels degrees of freedom as the original did', () => {
    mount({ distribution: 'Student t', params: { df: 1 } });
    expect(q('params-container').textContent).toContain('degrees of freedom =');
    expect(q('expect-result').textContent).toBe('E(X) = undefined; SE(X) = undefined');
  });

  it('hides E(X) and SE(X) with showExpect false', () => {
    mount({ showExpect: false, params: { n: 4, p: 0.5 } });
    expect(q('expect-result').hidden).toBe(true);
  });

  it('shows digits - 3 decimal places', () => {
    mount({ digits: 5, params: { n: 4, p: 0.5 }, use_hi: true, hi: 1 });
    expect(q('prob-result').textContent).toBe('31.25%');
  });

  it('labels every control', () => {
    mount({});
    for (const c of container.querySelectorAll('input, select')) {
      const named = c.getAttribute('aria-label') || c.closest('label') || container.querySelector(`label[for="${c.id}"]`);
      expect(named, c.dataset.testid).toBeTruthy();
    }
  });
});
