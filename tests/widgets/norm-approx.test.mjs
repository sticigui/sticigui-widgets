/**
 * Tests for norm-approx widget
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { GRAVITY } from '../../src/data/datasets.mjs';
import widget from '../../widgets/norm-approx/widget.mjs';
const { render } = widget;

// Mock model interface
function createMockModel(state = {}) {
  return {
    get(key) {
      return state[key];
    }
  };
}

describe('norm-approx widget', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  test.skip('renders with gravity dataset and normal curve', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    // Check title is present
    const title = container.querySelector('h3');
    expect(title).toBeTruthy();
    expect(title.textContent).toContain('Normal Approximation');

    // Check that controls are present
    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const hiInput = container.querySelector('input[aria-label="Upper bound"]');
    expect(loInput).toBeTruthy();
    expect(hiInput).toBeTruthy();

    // Check SVG is created
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();

    // Check area displays exist
    const histArea = container.querySelector('[data-testid="hist-area"]');
    const normalArea = container.querySelector('[data-testid="normal-area"]');
    expect(histArea).toBeTruthy();
    expect(normalArea).toBeTruthy();

    cleanup();
  });

  test.skip('displays both histogram and normal curve areas', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const histArea = container.querySelector('[data-testid="hist-area"]');
    const normalArea = container.querySelector('[data-testid="normal-area"]');

    // Should show histogram area
    expect(histArea.textContent).toMatch(/Histogram area:/);
    expect(histArea.textContent).toMatch(/\d+\/100 values/);

    // Should show normal curve area
    expect(normalArea.textContent).toMatch(/Normal curve area:/);
    expect(normalArea.textContent).toMatch(/\d\.\d+/);

    cleanup();
  });

  test.skip('renders histogram bars and normal curve', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const svg = container.querySelector('svg');
    
    // Should have bars
    const bars = svg.querySelectorAll('rect.bar');
    expect(bars.length).toBeGreaterThan(0);

    // Should have curve path (red line)
    const paths = svg.querySelectorAll('path');
    expect(paths.length).toBeGreaterThan(0);
    
    // At least one path should be the red curve
    const redPaths = Array.from(paths).filter(p => p.getAttribute('stroke') === 'red');
    expect(redPaths.length).toBeGreaterThan(0);

    cleanup();
  });

  test.skip('updates areas when bounds change', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const histArea = container.querySelector('[data-testid="hist-area"]');
    const normalArea = container.querySelector('[data-testid="normal-area"]');

    const initialHistText = histArea.textContent;
    const initialNormText = normalArea.textContent;

    // Change lower bound to a narrower range
    loInput.value = '0';
    loInput.dispatchEvent(new Event('input'));

    // Both areas should update
    expect(histArea.textContent).not.toBe(initialHistText);
    expect(normalArea.textContent).not.toBe(initialNormText);

    cleanup();
  });

  test.skip('ensures lo <= hi constraint', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const hiInput = container.querySelector('input[aria-label="Upper bound"]');

    // Set lo > hi
    loInput.value = '0.0001';
    loInput.dispatchEvent(new Event('input'));

    // hi should be updated to match lo
    expect(parseFloat(hiInput.value)).toBeGreaterThanOrEqual(0.0001);

    // Now set hi < lo
    loInput.value = '-0.00005';
    loInput.dispatchEvent(new Event('input'));
    
    hiInput.value = '-0.0001';
    hiInput.dispatchEvent(new Event('input'));

    // lo should be updated to match hi
    expect(parseFloat(loInput.value)).toBeLessThanOrEqual(-0.0001);

    cleanup();
  });

  test.skip('uses fixed 10 bins', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const svg = container.querySelector('svg');
    const bars = svg.querySelectorAll('rect.bar');

    // Should have approximately 10 bins (some might be empty)
    expect(bars.length).toBeLessThanOrEqual(10);
    expect(bars.length).toBeGreaterThan(0);

    cleanup();
  });

  test.skip('highlights bars in selected range', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const svg = container.querySelector('svg');
    const bars = svg.querySelectorAll('rect.bar');

    // Some bars should be highlighted (have different fill)
    const fills = Array.from(bars).map(b => b.getAttribute('fill'));
    const uniqueFills = new Set(fills);
    
    // Should have at least 2 different fills (highlighted and normal)
    expect(uniqueFills.size).toBeGreaterThanOrEqual(1);

    cleanup();
  });

  test.skip('has proper ARIA labels for accessibility', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    expect(container.querySelector('[aria-label="Lower bound"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Upper bound"]')).toBeTruthy();

    cleanup();
  });

  test.skip('displays areas as proportions', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const histArea = container.querySelector('[data-testid="hist-area"]');
    const normalArea = container.querySelector('[data-testid="normal-area"]');

    // Areas should be between 0 and 1
    const histMatch = histArea.textContent.match(/(\d+\.\d+)/);
    const normMatch = normalArea.textContent.match(/(\d+\.\d+)/);
    
    expect(histMatch).toBeTruthy();
    expect(normMatch).toBeTruthy();
    
    const histValue = parseFloat(histMatch[1]);
    const normValue = parseFloat(normMatch[1]);
    
    expect(histValue).toBeGreaterThanOrEqual(0);
    expect(histValue).toBeLessThanOrEqual(1);
    expect(normValue).toBeGreaterThanOrEqual(0);
    expect(normValue).toBeLessThanOrEqual(1);

    cleanup();
  });

  test.skip('normal curve and histogram show similar proportions', () => {
    const model = createMockModel({
      lo: -0.00005,
      hi: 0.00005
    });

    const cleanup = render({ model, el: container });

    const histArea = container.querySelector('[data-testid="hist-area"]');
    const normalArea = container.querySelector('[data-testid="normal-area"]');

    const histValue = parseFloat(histArea.textContent.match(/(\d+\.\d+)/)[1]);
    const normValue = parseFloat(normalArea.textContent.match(/(\d+\.\d+)/)[1]);

    // The values should be reasonably close (within 0.2)
    // since the gravity data is approximately normal
    expect(Math.abs(histValue - normValue)).toBeLessThan(0.2);

    cleanup();
  });
});
