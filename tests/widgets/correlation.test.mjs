/**
 * The correlation widget is the scatterplot widget with generated points
 * (tests/widgets/scatterplot.test.mjs tests the rest).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/correlation/widget.mjs';
import { correlation } from '../../widgets/scatterplot/widget.mjs';

describe('Correlation widget', () => {
  let container;
  let state;
  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const points = () => [...container.querySelectorAll('[data-testid="data-point"]')]
    .map((p) => [Number(p.dataset.x), Number(p.dataset.y)]);
  const mount = (settings) => {
    state = { ...settings };
    return render({ model: { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} }, el: container });
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    document.body.removeChild(container);
  });

  it('draws 50 points with r = 0.7 by default, drawn at once', () => {
    mount({});
    const pts = points();
    expect(pts.length).toBe(50);
    expect(correlation(pts.map((p) => p[0]), pts.map((p) => p[1]))).toBeCloseTo(0.7, 10);
    expect(q('r-input').value).toBe('0.7');
    expect(q('n-input').value).toBe('50');
  });

  it('takes r and n, and the scatterplot\'s settings', () => {
    mount({ r: -0.4, n: 25, show_regression: true, sdButton: false });
    const pts = points();
    expect(pts.length).toBe(25);
    expect(correlation(pts.map((p) => p[0]), pts.map((p) => p[1]))).toBeCloseTo(-0.4, 10);
    expect(q('regression-line')).not.toBeNull();
    expect(q('show-sd-lines-checkbox')).toBeNull();
  });

  it('writes changes to the model', () => {
    mount({});
    const slider = q('n-slider');
    slider.value = '80';
    slider.dispatchEvent(new Event('input'));
    expect(state.n).toBe(80);
    expect(points().length).toBe(80);
  });

  it('gives the same points for the same seed', () => {
    mount({ seed: 7 });
    const first = points();
    container.replaceChildren();
    mount({ seed: 7 });
    expect(points()).toEqual(first);
    container.replaceChildren();
    mount({ seed: 8 });
    expect(points()).not.toEqual(first);
  });
});
