/**
 * Tests for Law of Large Numbers Widget
 *
 * The widget simulates on render and re-simulates whenever n, p, or the mode
 * changes, using a fixed seed. The p input is a percentage.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/lln/widget.mjs';

describe('LLN Widget', () => {
  let container;
  let mockModel;

  const pathOf = () => container.querySelector('svg [data-testid="difference-line"]')?.getAttribute('d');

  beforeEach(() => {
    container = document.createElement('div');
    mockModel = {
      attributes: {
        n: 500,
        p: 0.5,
        mode: 'count',
        seed: 42
      },
      get(key) {
        return this.attributes[key];
      },
      set(key, value) {
        this.attributes[key] = value;
      },
      save_changes() {}
    };
  });

  it('renders the widget with title and controls', () => {
    mockModel.attributes.title = 'Law of Large Numbers';
    render({ model: mockModel, el: container });

    expect(container.querySelector('h3').textContent).toBe('Law of Large Numbers');
    expect(container.querySelector('[data-testid="n-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="p-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="mode-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
  });

  it('omits the title when none is given', () => {
    render({ model: mockModel, el: container });
    expect(container.querySelector('h3')).toBeNull();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });

    const nInput = container.querySelector('[data-testid="n-input"]');
    const pInput = container.querySelector('[data-testid="p-input"]');
    const modeButton = container.querySelector('[data-testid="mode-button"]');

    expect(nInput.value).toBe('500');
    expect(pInput.value).toBe('50'); // percentage
    expect(modeButton.textContent).toBe('Show: Count Difference');
  });

  it('draws the simulation on render', () => {
    render({ model: mockModel, el: container });

    const d = pathOf();
    expect(d).toContain('M'); // Path should exist
    expect(d).toContain('L'); // Path should have line segments
  });

  it('is deterministic for a given seed', () => {
    render({ model: mockModel, el: container });
    const first = pathOf();

    container = document.createElement('div');
    render({ model: mockModel, el: container });
    expect(pathOf()).toBe(first);
  });

  it('updates n value and re-simulates when input changes', () => {
    render({ model: mockModel, el: container });
    const before = pathOf();

    const nInput = container.querySelector('[data-testid="n-input"]');
    nInput.value = '1000';
    nInput.dispatchEvent(new Event('input'));

    expect(mockModel.get('n')).toBe(1000);
    expect(pathOf()).not.toBe(before);
  });

  it('updates p value (entered as a percentage) and re-simulates', () => {
    render({ model: mockModel, el: container });
    const before = pathOf();

    const pInput = container.querySelector('[data-testid="p-input"]');
    pInput.value = '30';
    pInput.dispatchEvent(new Event('input'));

    expect(mockModel.get('p')).toBe(0.3);
    expect(pathOf()).not.toBe(before);
  });

  it('ignores out-of-range input', () => {
    render({ model: mockModel, el: container });

    const pInput = container.querySelector('[data-testid="p-input"]');
    pInput.value = '150';
    pInput.dispatchEvent(new Event('input'));
    expect(mockModel.get('p')).toBe(0.5);

    const nInput = container.querySelector('[data-testid="n-input"]');
    nInput.value = '5';
    nInput.dispatchEvent(new Event('input'));
    expect(mockModel.get('n')).toBe(500);
  });

  it('toggles between count and proportion modes', () => {
    render({ model: mockModel, el: container });

    const modeButton = container.querySelector('[data-testid="mode-button"]');

    expect(modeButton.textContent).toBe('Show: Count Difference');

    modeButton.click();
    expect(modeButton.textContent).toBe('Show: Proportion Difference');
    expect(mockModel.get('mode')).toBe('proportion');

    modeButton.click();
    expect(modeButton.textContent).toBe('Show: Count Difference');
    expect(mockModel.get('mode')).toBe('count');
  });

  it('redraws when mode is toggled', () => {
    render({ model: mockModel, el: container });
    const countPath = pathOf();

    container.querySelector('[data-testid="mode-button"]').click();

    const propPath = pathOf();
    expect(propPath).toBeTruthy();
    // Proportion differences are scaled differently
    expect(propPath).not.toBe(countPath);
  });

  it('renders axes and labels', () => {
    render({ model: mockModel, el: container });

    const texts = container.querySelectorAll('svg text');

    // Should have axis labels and tick labels
    expect(texts.length).toBeGreaterThan(5);

    const axisLabels = Array.from(texts).map(t => t.textContent);
    expect(axisLabels).toContain('Trial Number');
    expect(axisLabels).toContain('Count - Expected');
  });

  it('shows correct y-axis label for proportion mode', () => {
    mockModel.attributes.mode = 'proportion';
    render({ model: mockModel, el: container });

    const axisLabels = Array.from(container.querySelectorAll('svg text')).map(t => t.textContent);
    expect(axisLabels).toContain('Proportion - p');
  });

  it('has accessible ARIA labels', () => {
    render({ model: mockModel, el: container });

    const modeButton = container.querySelector('[data-testid="mode-button"]');
    expect(modeButton.getAttribute('aria-label')).toContain('Toggle between count and proportion');
  });

  it('returns cleanup function', () => {
    const cleanup = render({ model: mockModel, el: container });
    expect(typeof cleanup).toBe('function');
  });
});
