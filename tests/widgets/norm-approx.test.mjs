/**
 * Tests for norm-approx widget
 */

import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { GRAVITY } from '../../src/data/datasets.mjs';
import { mean, sd, normalCDF } from '../../src/math/stats-math.mjs';
import widget from '../../widgets/norm-approx/widget.mjs';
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

// GRAVITY in standard units, as the widget transforms it
const M = mean(GRAVITY);
const SD = sd(GRAVITY); // SticiGui's SD divides by n
const Z = GRAVITY.map(x => (x - M) / SD);

function expectedHist(lo, hi) {
  const k = Z.filter(z => z >= lo && z <= hi).length;
  return { k, prop: k / Z.length };
}

function fire(input, value) {
  input.value = String(value);
  input.dispatchEvent(new Event('input'));
}

const q = (el, id) => el.querySelector(`[data-testid="${id}"]`);
const bars = el => el.querySelectorAll('svg rect.bar');

describe('norm-approx widget', () => {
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

  test('renders controls, chart and area displays', async () => {
    const model = createMockModel({ data: GRAVITY, title: 'Normal Approximation' });
    cleanup = await render({ model, el: container });

    expect(container.querySelector('h3').textContent).toBe('Normal Approximation');
    expect(container.querySelector('input[aria-label="Bins"]')).toBeTruthy();
    expect(container.querySelector('input[aria-label="Lower bound"]')).toBeTruthy();
    expect(container.querySelector('input[aria-label="Upper bound"]')).toBeTruthy();
    expect(container.querySelector('svg')).toBeTruthy();
    expect(q(container, 'hist-area')).toBeTruthy();
    expect(q(container, 'normal-area')).toBeTruthy();
  });

  test('omits title when none is given', async () => {
    const model = createMockModel({ data: GRAVITY });
    cleanup = await render({ model, el: container });
    expect(container.querySelector('h3')).toBeNull();
  });

  test('converts to standard units with the SD that divides by n', async () => {
    // mean 5, SD 2 (n divisor), so 9 is exactly 2 SDs above the mean;
    // with the n-1 SD (2.14) it would be 1.87 and fall outside [1.95, 2.05]
    const model = createMockModel({ data: [2, 4, 4, 4, 5, 5, 7, 9], lo: 1.95, hi: 2.05 });
    cleanup = await render({ model, el: container });
    expect(q(container, 'hist-area').textContent).toContain('(1/8 values)');
  });

  test('defaults to 10 bins and lo/hi of -2/2', async () => {
    const model = createMockModel({ data: GRAVITY });
    cleanup = await render({ model, el: container });

    expect(container.querySelector('input[aria-label="Bins"]').value).toBe('10');
    expect(container.querySelector('input[aria-label="Lower bound"]').value).toBe('-2');
    expect(container.querySelector('input[aria-label="Upper bound"]').value).toBe('2');
    expect(bars(container).length).toBe(10);
  });

  test('draws the normal curve and the shaded area under it', async () => {
    const model = createMockModel({ data: GRAVITY });
    cleanup = await render({ model, el: container });

    const curve = q(container, 'normal-curve');
    expect(curve).toBeTruthy();
    expect(curve.getAttribute('d')).toMatch(/^M/);
    expect(q(container, 'normal-curve-area')).toBeTruthy();
  });

  test('normal area is ~0 far in the tail', async () => {
    const model = createMockModel({ data: GRAVITY, lo: 50, hi: 60 });
    cleanup = await render({ model, el: container });
    expect(q(container, 'normal-area').textContent).toBe('Normal curve area: 0.000');
  });

  test('reports histogram and normal areas in standard units', async () => {
    const model = createMockModel({ data: GRAVITY, lo: -1, hi: 1 });
    cleanup = await render({ model, el: container });

    const { k, prop } = expectedHist(-1, 1);
    expect(q(container, 'hist-area').textContent)
      .toBe(`Histogram area: ${prop.toFixed(3)} (${k}/${GRAVITY.length} values)`);

    const normProp = normalCDF(1, 0, 1) - normalCDF(-1, 0, 1);
    expect(q(container, 'normal-area').textContent)
      .toBe(`Normal curve area: ${normProp.toFixed(3)}`);
  });

  test('histogram and normal areas are close for gravity data', async () => {
    const model = createMockModel({ data: GRAVITY, lo: -1, hi: 1 });
    cleanup = await render({ model, el: container });

    const hist = parseFloat(q(container, 'hist-area').textContent.match(/(\d\.\d{3})/)[1]);
    const norm = parseFloat(q(container, 'normal-area').textContent.match(/(\d\.\d{3})/)[1]);
    expect(Math.abs(hist - norm)).toBeLessThan(0.1);
  });

  test('updates areas when bounds change', async () => {
    const model = createMockModel({ data: GRAVITY, lo: -1, hi: 1 });
    cleanup = await render({ model, el: container });

    fire(container.querySelector('input[aria-label="Lower bound"]'), 0);

    const { k, prop } = expectedHist(0, 1);
    expect(q(container, 'hist-area').textContent)
      .toBe(`Histogram area: ${prop.toFixed(3)} (${k}/${GRAVITY.length} values)`);
    const normProp = normalCDF(1, 0, 1) - normalCDF(0, 0, 1);
    expect(q(container, 'normal-area').textContent)
      .toBe(`Normal curve area: ${normProp.toFixed(3)}`);
  });

  test('keeps lo <= hi', async () => {
    const model = createMockModel({ data: GRAVITY, lo: -1, hi: 1 });
    cleanup = await render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const hiInput = container.querySelector('input[aria-label="Upper bound"]');

    fire(loInput, 1.5);
    expect(parseFloat(hiInput.value)).toBe(1.5);

    fire(hiInput, -0.5);
    expect(parseFloat(loInput.value)).toBe(-0.5);
  });

  test('changing bins redraws and updates model', async () => {
    const model = createMockModel({ data: GRAVITY });
    cleanup = await render({ model, el: container });

    const binsInput = container.querySelector('input[aria-label="Bins"]');
    fire(binsInput, 20);
    expect(model.get('bins')).toBe(20);
    expect(bars(container).length).toBe(20);

    // Invalid values are ignored
    fire(binsInput, 0);
    expect(model.get('bins')).toBe(20);
    expect(bars(container).length).toBe(20);
  });

  test('honors bins from model', async () => {
    const model = createMockModel({ data: GRAVITY, bins: 15 });
    cleanup = await render({ model, el: container });
    expect(bars(container).length).toBe(15);
  });

  test('highlights bars whose midpoint is inside [lo, hi]', async () => {
    const model = createMockModel({ data: GRAVITY, lo: -0.5, hi: 0.5 });
    cleanup = await render({ model, el: container });

    const fills = Array.from(bars(container)).map(b => b.style.fill);
    expect(new Set(fills).size).toBe(2);
  });

  test('uses xLabel from model', async () => {
    const model = createMockModel({ data: GRAVITY, xLabel: 'g (SU)' });
    cleanup = await render({ model, el: container });

    const texts = Array.from(container.querySelectorAll('svg text')).map(t => t.textContent);
    expect(texts).toContain('g (SU)');
    expect(texts).toContain('Density');
  });

  test('accepts named datasets and uses the first one', async () => {
    const model = createMockModel({ data: { gravity: GRAVITY } });
    cleanup = await render({ model, el: container });
    expect(q(container, 'hist-area').textContent).toMatch(new RegExp(`/${GRAVITY.length} values\\)$`));
  });

  test('loads data from a URL', async () => {
    const realFetch = global.fetch;
    const calls = [];
    global.fetch = async (url) => {
      calls.push(url);
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => GRAVITY
      };
    };
    try {
      const model = createMockModel({ data: 'https://example.invalid/gravity.json' });
      cleanup = await render({ model, el: container });
      expect(calls).toEqual(['https://example.invalid/gravity.json']);
      expect(bars(container).length).toBe(10);
    } finally {
      global.fetch = realFetch;
    }
  });

  test('returns a cleanup function', async () => {
    const model = createMockModel({ data: GRAVITY });
    const fn = await render({ model, el: container });
    expect(typeof fn).toBe('function');
    expect(() => fn()).not.toThrow();
  });
});
