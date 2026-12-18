/**
 * Tests for the law of large numbers widget, against SticiGui's Stici_Lln
 * (Java/sticigui.js).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, differences } from '../../widgets/lln/widget.mjs';

describe('differences', () => {
  it('is the number of successes minus n p after each trial', () => {
    // Success when u < p: S, F, S, S
    expect(differences([0.1, 0.9, 0.2, 0.3], 0.5, false)).toEqual([0.5, 0, 0.5, 1]);
  });

  it('or the percentage of successes minus 100 p', () => {
    const d = differences([0.1, 0.9, 0.2, 0.3], 0.5, true);
    expect(d.map((v) => Number(v.toFixed(9)))).toEqual([50, 0, Number((100 * (2 / 3 - 0.5)).toFixed(9)), 25]);
  });
});

describe('Law of large numbers', () => {
  let container;
  let state;
  let cleanup;
  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const mount = (settings = {}) => {
    state = { ...settings };
    cleanup = render({ model: { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} }, el: container });
  };
  const type = (id, v) => {
    const box = q(id);
    box.value = String(v);
    box.dispatchEvent(new Event('change'));
  };
  const lastPoint = () => q('difference-line').getAttribute('d').split('L').length;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    cleanup?.();
    document.body.removeChild(container);
  });

  it('starts as the original: 50%, 800 trials, the number of successes minus the expected', () => {
    mount();
    expect(q('p-input').value).toBe('50');
    expect(q('n-input').value).toBe('800');
    expect(q('lln-heading').textContent).toBe('Law of Large Numbers: #Successes - #Expected');
    expect(q('mode-button').textContent).toBe('Percent');
    expect(lastPoint()).toBe(800);
    expect(q('lln-status').textContent).toMatch(/^After 800 trials: [+-][\d.]+ successes from the expected 400\.$/);
  });

  it('shows percentages with percent: true, as the Expectation chapter asks', () => {
    mount({ percent: true });
    expect(q('lln-heading').textContent).toBe('Law of Large Numbers: %Successes - %Expected');
    expect(q('mode-button').textContent).toBe('Number');
    expect(q('lln-status').textContent).toMatch(/percentage points from 50%\.$/);
  });

  it('switches between number and percent on the same run', () => {
    mount({ n: 100 });
    const count = Number(q('lln-status').textContent.match(/: ([+-][\d.]+)/)[1]);
    q('mode-button').click();
    expect(state.mode).toBe('percent');
    const pctPoints = Number(q('lln-status').textContent.match(/: ([+-][\d.]+)/)[1]);
    // Percentage points = 100 × (successes − n p) / n
    expect(pctPoints).toBeCloseTo(count, 1);
  });

  it('extends the same run when there are more trials', () => {
    mount({ n: 100 });
    const first = q('difference-line').getAttribute('d');
    type('n-input', 200);
    expect(state.n).toBe(200);
    expect(lastPoint()).toBe(200);
    // The first hundred trials are the same; the x scale changed, so compare heights
    const ys = (d) => d.split(/[ML]/).filter(Boolean).map((pt) => pt.split(',')[1]);
    const before = ys(first);
    type('n-input', 100);
    expect(ys(q('difference-line').getAttribute('d'))).toEqual(before);
  });

  it('starts a new run for a new chance of success', () => {
    mount({ n: 50, p: 0.5 });
    type('p-input', 30);
    expect(state.p).toBeCloseTo(0.3, 12);
    expect(q('lln-status').textContent).toMatch(/from the expected 15\.$/);
    // Back to 50%: new trials, not the first run again
    const first = q('difference-line').getAttribute('d');
    type('p-input', 50);
    const again = q('difference-line').getAttribute('d');
    type('p-input', 50);
    expect(q('difference-line').getAttribute('d')).not.toBe(again);
    expect(first).not.toBe(again);
  });

  it('allows 1 to 20000 trials, as the original did', () => {
    mount();
    type('n-input', 20000);
    expect(lastPoint()).toBe(20000);
    type('n-input', 50000);
    expect(state.n).toBe(20000);
  });

  it('is the same for the same seed', () => {
    mount({ seed: 7, n: 50 });
    const a = q('difference-line').getAttribute('d');
    cleanup();
    container.replaceChildren();
    mount({ seed: 7, n: 50 });
    expect(q('difference-line').getAttribute('d')).toBe(a);
  });

  it('describes the chart and announces the result', () => {
    mount();
    expect(container.querySelector('svg').getAttribute('aria-label')).toMatch(/^Line chart of the number of successes/);
    expect(q('lln-status').getAttribute('aria-live')).toBe('polite');
  });
});
