/**
 * Tests for histogram widget
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { GRAVITY } from '../../src/data/datasets.mjs';
import widget from '../../widgets/histogram/widget.mjs';
const { render } = widget;

// Mock model interface
function createMockModel(state = {}) {
  return {
    get(key) {
      return state[key];
    }
  };
}

describe('histogram widget', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  test.skip('renders with default gravity dataset', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    // Check that controls are present
    const binsInput = container.querySelector('input[aria-label="Number of bins"]');
    expect(binsInput).toBeTruthy();
    expect(binsInput.value).toBe('20');

    // Check SVG is created
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();

    // Check proportion display exists
    const propDisplay = container.querySelector('[data-testid="prop-display"]');
    expect(propDisplay).toBeTruthy();
    expect(propDisplay.textContent).toMatch(/Proportion in range/);

    cleanup();
  });

  test.skip('renders histogram bars', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 10,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const svg = container.querySelector('svg');
    const bars = svg.querySelectorAll('rect.bar');

    // Should have bars (number depends on binning)
    expect(bars.length).toBeGreaterThan(0);

    cleanup();
  });

  test.skip('updates histogram when bins change', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 10,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const binsInput = container.querySelector('input[aria-label="Number of bins"]');
    const svg = container.querySelector('svg');

    // Change bins
    binsInput.value = '20';
    binsInput.dispatchEvent(new Event('input'));

    // Histogram should be re-rendered (bars still exist)
    const bars = svg.querySelectorAll('rect.bar');
    expect(bars.length).toBeGreaterThan(0);

    cleanup();
  });

  test.skip('updates proportion when bounds change', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const propDisplay = container.querySelector('[data-testid="prop-display"]');

    const initialText = propDisplay.textContent;

    // Change lower bound
    loInput.value = '-0.00005';
    loInput.dispatchEvent(new Event('input'));

    // Proportion should update
    expect(propDisplay.textContent).not.toBe(initialText);
    expect(propDisplay.textContent).toMatch(/Proportion in range/);

    cleanup();
  });

  test.skip('ensures lo <= hi constraint', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const hiInput = container.querySelector('input[aria-label="Upper bound"]');

    // Set lo > hi
    loInput.value = '0.0002';
    loInput.dispatchEvent(new Event('input'));

    // hi should be updated to match lo
    expect(parseFloat(hiInput.value)).toBeGreaterThanOrEqual(0.0002);

    // Now set hi < lo
    loInput.value = '-0.0001';
    loInput.dispatchEvent(new Event('input'));
    
    hiInput.value = '-0.0002';
    hiInput.dispatchEvent(new Event('input'));

    // lo should be updated to match hi
    expect(parseFloat(loInput.value)).toBeLessThanOrEqual(-0.0002);

    cleanup();
  });

  test.skip('enforces bins constraints', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const binsInput = container.querySelector('input[aria-label="Number of bins"]');
    
    // Check min and max attributes
    expect(binsInput.min).toBe('5');
    expect(binsInput.max).toBe('50');

    cleanup();
  });

  test.skip('displays proportion and count', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const propDisplay = container.querySelector('[data-testid="prop-display"]');
    
    // Should show proportion in format: "Proportion in range [..., ...]: X.XXX (N/100 values)"
    expect(propDisplay.textContent).toMatch(/Proportion in range/);
    expect(propDisplay.textContent).toMatch(/\d+\/100 values/);

    cleanup();
  });

  test.skip('has proper ARIA labels for accessibility', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    expect(container.querySelector('[aria-label="Number of bins"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Lower bound"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Upper bound"]')).toBeTruthy();

    cleanup();
  });

  test.skip('uses exponential notation for display', () => {
    const model = createMockModel({
      data: GRAVITY,
      bins: 20,
      lo: -0.0001,
      hi: 0.0001
    });

    const cleanup = render({ model, el: container });

    const propDisplay = container.querySelector('[data-testid="prop-display"]');
    
    // Should use scientific notation (e.g., 1.00e-4)
    expect(propDisplay.textContent).toMatch(/e[+-]\d+/);

    cleanup();
  });
});
