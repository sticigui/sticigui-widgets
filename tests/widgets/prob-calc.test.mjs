/**
 * Tests for prob-calc widget
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/prob-calc/widget.mjs';

// Mock model interface. Most tests exercise the labelled 'table' layout;
// pass mode: 'sentence' (the widget default) to test the sentence layout.
function createMockModel(state = {}) {
  state = { mode: 'table', ...state };
  return {
    get(key) {
      return state[key];
    }
  };
}

describe('prob-calc widget', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  test('renders with default normal distribution', () => {
    const model = createMockModel({
      title: 'Probability Calculator',
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    // Check title
    const title = container.querySelector('h3');
    expect(title).toBeTruthy();
    expect(title.textContent).toContain('Probability Calculator');

    // Check distribution selector
    const select = container.querySelector('select[aria-label="Distribution"]');
    expect(select).toBeTruthy();
    expect(select.value).toBe('normal');

    // Check results are displayed
    const probResult = container.querySelector('[data-testid="prob-result"]');
    const evResult = container.querySelector('[data-testid="ev-result"]');
    const seResult = container.querySelector('[data-testid="se-result"]');
    
    expect(probResult).toBeTruthy();
    expect(evResult).toBeTruthy();
    expect(seResult).toBeTruthy();

    cleanup();
  });

  test('displays probability as decimal and percentage', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const probResult = container.querySelector('[data-testid="prob-result"]');
    
    // Should show both decimal and percentage
    expect(probResult.textContent).toMatch(/P\(/);
    expect(probResult.textContent).toMatch(/=\s*\d\.\d+/); // decimal
    expect(probResult.textContent).toMatch(/\d+\.\d+%/);   // percentage

    cleanup();
  });

  test('renders results as a sentence by default', () => {
    const model = createMockModel({
      mode: undefined,
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    expect(container.textContent).toMatch(/If X has a/);
    expect(container.querySelector('[data-testid="prob-result"]').textContent).toBe('0.6827 (68.27%).');
    expect(container.querySelector('[data-testid="ev-result"]').textContent).toBe('E(X) = 0.0000,');
    expect(container.querySelector('[data-testid="se-result"]').textContent).toBe('SE(X) = 1.0000.');

    cleanup();
  });

  test('displays expected value and standard error', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const evResult = container.querySelector('[data-testid="ev-result"]');
    const seResult = container.querySelector('[data-testid="se-result"]');
    
    expect(evResult.textContent).toMatch(/Expected Value:/);
    expect(seResult.textContent).toMatch(/Standard Error:/);

    cleanup();
  });

  test('switches distribution type', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: 0,
      use_hi: true,
      hi: 10
    });

    const cleanup = render({ model, el: container });

    const select = container.querySelector('select[aria-label="Distribution"]');
    const paramsContainer = container.querySelector('[data-testid="params-container"]');

    // Initially normal - should have mean and sd params
    expect(paramsContainer.textContent).toMatch(/Mean/);
    expect(paramsContainer.textContent).toMatch(/Standard Deviation/);

    // Switch to binomial
    select.value = 'binomial';
    select.dispatchEvent(new Event('change'));

    // Should now show n and p params
    expect(paramsContainer.textContent).toMatch(/Number of trials/);
    expect(paramsContainer.textContent).toMatch(/Success probability/);

    cleanup();
  });

  test('updates probability when parameters change', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const probResult = container.querySelector('[data-testid="prob-result"]');
    const initialText = probResult.textContent;

    // Change mean parameter
    const meanInput = container.querySelector('input[data-param="mean"]');
    meanInput.value = '5';
    meanInput.dispatchEvent(new Event('input'));

    // Probability should update
    expect(probResult.textContent).not.toBe(initialText);

    cleanup();
  });

  test('updates probability when bounds change', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const probResult = container.querySelector('[data-testid="prob-result"]');
    const initialText = probResult.textContent;

    // Change lower bound
    const loInput = container.querySelector('input[aria-label="Lower bound value"]');
    loInput.value = '0';
    loInput.dispatchEvent(new Event('input'));

    // Probability should update
    expect(probResult.textContent).not.toBe(initialText);

    cleanup();
  });

  test('respects use_lo and use_hi checkboxes', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const loCheckbox = container.querySelector('input[aria-label="Use lower bound"]');
    const loInput = container.querySelector('input[aria-label="Lower bound value"]');
    const probResult = container.querySelector('[data-testid="prob-result"]');

    expect(loCheckbox.checked).toBe(true);
    expect(loInput.disabled).toBe(false);

    // Uncheck lower bound
    loCheckbox.checked = false;
    loCheckbox.dispatchEvent(new Event('change'));

    expect(loInput.disabled).toBe(true);
    expect(probResult.textContent).toMatch(/-∞/); // Should show -infinity

    cleanup();
  });

  test('handles discrete distributions (binomial)', () => {
    const model = createMockModel({
      distribution: 'binomial',
      params: { n: 10, p: 0.5 },
      use_lo: true,
      lo: 3,
      use_hi: true,
      hi: 7
    });

    const cleanup = render({ model, el: container });

    const probResult = container.querySelector('[data-testid="prob-result"]');
    
    // Should show integer bounds (no decimals)
    expect(probResult.textContent).toMatch(/P\(3 ≤ X ≤ 7\)/);

    cleanup();
  });

  test('handles discrete distributions (poisson)', () => {
    const model = createMockModel({
      distribution: 'poisson',
      params: { lambda: 5 },
      use_lo: true,
      lo: 2,
      use_hi: true,
      hi: 8
    });

    const cleanup = render({ model, el: container });

    const select = container.querySelector('select[aria-label="Distribution"]');
    select.value = 'poisson';
    select.dispatchEvent(new Event('change'));

    const probResult = container.querySelector('[data-testid="prob-result"]');
    
    // Should calculate Poisson probability
    expect(probResult.textContent).toMatch(/P\(/);
    expect(probResult.textContent).toMatch(/\d\.\d+/);

    cleanup();
  });

  test('shows all supported distributions', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const select = container.querySelector('select[aria-label="Distribution"]');
    const options = Array.from(select.options).map(opt => opt.value);

    // Should have all 9 distributions
    expect(options).toContain('normal');
    expect(options).toContain('binomial');
    expect(options).toContain('chisquare');
    expect(options).toContain('exponential');
    expect(options).toContain('geometric');
    expect(options).toContain('hypergeometric');
    expect(options).toContain('negativebinomial');
    expect(options).toContain('poisson');
    expect(options).toContain('t');

    cleanup();
  });

  test('validates parameter constraints', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    // SD should have min constraint
    const sdInput = container.querySelector('input[data-param="sd"]');
    expect(sdInput.min).toBe('0.01');

    cleanup();
  });

  test('has proper ARIA labels for accessibility', () => {
    const model = createMockModel({
      distribution: 'normal',
      params: { mean: 0, sd: 1 },
      use_lo: true,
      lo: -1,
      use_hi: true,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    expect(container.querySelector('[aria-label="Distribution"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Use lower bound"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Lower bound value"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Use upper bound"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Upper bound value"]')).toBeTruthy();

    cleanup();
  });
});
