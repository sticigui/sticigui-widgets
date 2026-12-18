/**
 * Tests for the distribution viewer, against SticiGui's Stici_NormHiLite
 * (Java/sticigui.js).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, distributionOf, areaBetween } from '../../widgets/distribution-viewer/widget.mjs';

// Independent references: the standard normal cdf by Abramowitz and Stegun
// 26.2.17, and known quantiles
const Phi = (z) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const q = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - q : q;
};

describe('Distribution viewer', () => {
  let container;
  let state;
  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const area = () => Number(q('prob-display').textContent.match(/^Selected area: (-?[\d.]+)%$/)[1]);
  const mount = (settings) => {
    state = { ...settings };
    return render({ model: { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} }, el: container });
  };
  const setBox = (id, v) => {
    const box = q(id);
    box.value = String(v);
    box.dispatchEvent(new Event('change'));
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    document.body.removeChild(container);
  });

  it('shows the standard normal from -5 to 5, nothing highlighted, by default', () => {
    mount({});
    const curve = q('density-curve');
    expect([Number(curve.dataset.lo), Number(curve.dataset.hi)]).toEqual([-5, 5]);
    expect(q('prob-display').textContent).toBe('Selected area: 0.00%');
    expect(q('highlight-area')).toBeNull();
    expect(q('lo-input').value).toBe('0');
    // No degrees of freedom, menu of distributions, or mean and SD
    expect(q('df-input').closest('[hidden]')).not.toBeNull();
    expect(q('distribution-select')).toBeNull();
    expect(q('mean-input')).toBeNull();
  });

  it('reports the area between the endpoints the page gives', () => {
    mount({ hiLiteLo: -1.96, hiLiteHi: 1.96 });
    expect(area()).toBeCloseTo(100 * (Phi(1.96) - Phi(-1.96)), 2);
    const hl = q('highlight-area');
    expect([Number(hl.dataset.lo), Number(hl.dataset.hi)]).toEqual([-1.96, 1.96]);
  });

  it('moves the endpoints', () => {
    mount({});
    setBox('lo-input', -1);
    setBox('hi-input', 2);
    expect(state.lo).toBe(-1);
    expect(state.hi).toBe(2);
    expect(area()).toBeCloseTo(100 * (Phi(2) - Phi(-1)), 2);
  });

  it('reports no area, not a negative one, when the endpoints are reversed', () => {
    mount({ hiLiteLo: 1, hiLiteHi: -1 });
    expect(area()).toBe(0);
  });

  it('takes the original\'s names for t and chi-square', () => {
    mount({ distribution: 'Student-t', df: 3, hiLiteLo: -3.182, hiLiteHi: 3.182 });
    // t with 3 df: 95% between ±3.182
    expect(area()).toBeCloseTo(95, 1);
    expect(q('density-curve').dataset.distribution).toBe('t');
    expect([Number(q('density-curve').dataset.lo), Number(q('density-curve').dataset.hi)]).toEqual([-6, 6]);
    expect(q('df-input').closest('[hidden]')).toBeNull();
    container.replaceChildren();
    mount({ distribution: 'chi-square', df: '4', hiLiteLo: 9.488, hiLiteHi: 24 });
    // chi-square with 4 df: 5% above 9.488
    expect(area()).toBeCloseTo(5, 1);
    expect(Number(q('density-curve').dataset.hi)).toBe(24);
  });

  it('changes the degrees of freedom, and the chi-square range with them', () => {
    mount({ distribution: 'chi-square', df: 2, hiLiteLo: 0, hiLiteHi: 5.991 });
    expect(area()).toBeCloseTo(95, 1);
    setBox('df-input', 5);
    expect(state.df).toBe(5);
    expect(Number(q('density-curve').dataset.hi)).toBe(30);
    expect(q('hi-input').max).toBe('30');
    expect(area()).toBeCloseTo(100 * distributionOf('chi_square', { df: 5 }).cdf(5.991), 2);
  });

  it('refuses a distribution it does not know', () => {
    mount({ distribution: 'cauchy' });
    expect(container.textContent).toContain('Unknown distribution');
  });

  it('uses the normal curve\'s mean and SD for the area and the range', () => {
    // The original drew the shifted curve but gave the standard normal's area
    mount({ mean: 100, SD: 15, hiLiteLo: 85, hiLiteHi: 115 });
    expect(area()).toBeCloseTo(100 * (Phi(1) - Phi(-1)), 2);
    expect([Number(q('density-curve').dataset.lo), Number(q('density-curve').dataset.hi)]).toEqual([25, 175]);
  });

  it('offers a menu of distributions and the mean and SD when asked', () => {
    mount({ distribution_control: true, show_mean_sd_sliders: true, hiLiteLo: 0, hiLiteHi: 1 });
    setBox('mean-input', 1);
    expect(area()).toBeCloseTo(100 * (Phi(0) - Phi(-1)), 2);
    const menu = q('distribution-select');
    menu.value = 't';
    menu.dispatchEvent(new Event('change'));
    expect(state.distribution).toBe('t');
    expect(q('mean-input').closest('[hidden]')).not.toBeNull();
    expect(q('df-input').closest('[hidden]')).toBeNull();
    expect(area()).toBeCloseTo(100 * (distributionOf('t', { df: 2 }).cdf(1) - 0.5), 2);
  });

  it('computes areas with the helpers', () => {
    const n = distributionOf('normal', { mean: 0, sd: 1 });
    expect(areaBetween(n, -1, 1)).toBeCloseTo(0.6827, 4);
    expect(areaBetween(n, 1, -1)).toBe(0);
    expect(areaBetween(distributionOf('chi_square', { df: 1 }), -5, 3.841)).toBeCloseTo(0.95, 3);
  });

  it('draws chi-square with 1 degree of freedom without trouble', () => {
    mount({ distribution: 'chi-square', df: 1, hiLiteLo: 0, hiLiteHi: 1 });
    expect(q('density-curve').getAttribute('d')).not.toMatch(/NaN|Infinity/);
    expect(area()).toBeCloseTo(68.27, 1);
  });
});
