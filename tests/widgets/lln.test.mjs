/**
 * Tests for Law of Large Numbers Widget
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/lln/widget.mjs';

describe('LLN Widget', () => {
  let container;
  let mockModel;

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
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Law of Large Numbers');
    expect(container.querySelector('[data-testid="n-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="p-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="mode-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="run-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });
    
    const nInput = container.querySelector('[data-testid="n-input"]');
    const pInput = container.querySelector('[data-testid="p-input"]');
    const modeButton = container.querySelector('[data-testid="mode-button"]');
    
    expect(nInput.value).toBe('500');
    expect(pInput.value).toBe('0.5');
    expect(modeButton.textContent).toBe('Show: Count Difference');
  });

  it('shows placeholder text before running simulation', () => {
    render({ model: mockModel, el: container });
    
    const svg = container.querySelector('svg');
    const text = svg.querySelector('text');
    
    expect(text.textContent).toBe('Click "Run" to start simulation');
  });

  it('runs simulation when Run button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const runButton = container.querySelector('[data-testid="run-button"]');
    runButton.click();
    
    const svg = container.querySelector('svg');
    const line = svg.querySelector('[data-testid="difference-line"]');
    
    expect(line).toBeTruthy();
    expect(line.getAttribute('d')).toContain('M'); // Path should exist
    expect(line.getAttribute('d')).toContain('L'); // Path should have line segments
  });

  it('updates n value when input changes', () => {
    render({ model: mockModel, el: container });
    
    const nInput = container.querySelector('[data-testid="n-input"]');
    nInput.value = '1000';
    nInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('n')).toBe(1000);
  });

  it('updates p value when input changes', () => {
    render({ model: mockModel, el: container });
    
    const pInput = container.querySelector('[data-testid="p-input"]');
    pInput.value = '0.3';
    pInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('p')).toBe(0.3);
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

  it('increments seed on each Run click', () => {
    render({ model: mockModel, el: container });
    
    const runButton = container.querySelector('[data-testid="run-button"]');
    const initialSeed = mockModel.get('seed');
    
    runButton.click();
    expect(mockModel.get('seed')).toBe(initialSeed + 1);
    
    runButton.click();
    expect(mockModel.get('seed')).toBe(initialSeed + 2);
  });

  it('clears results when n changes', () => {
    render({ model: mockModel, el: container });
    
    // Run simulation first
    const runButton = container.querySelector('[data-testid="run-button"]');
    runButton.click();
    
    let svg = container.querySelector('svg');
    let line = svg.querySelector('[data-testid="difference-line"]');
    expect(line).toBeTruthy();
    
    // Change n
    const nInput = container.querySelector('[data-testid="n-input"]');
    nInput.value = '100';
    nInput.dispatchEvent(new Event('input'));
    
    // Chart should be cleared (show placeholder)
    svg = container.querySelector('svg');
    const text = svg.querySelector('text');
    expect(text.textContent).toBe('Click "Run" to start simulation');
  });

  it('clears results when p changes', () => {
    render({ model: mockModel, el: container });
    
    // Run simulation first
    const runButton = container.querySelector('[data-testid="run-button"]');
    runButton.click();
    
    let svg = container.querySelector('svg');
    let line = svg.querySelector('[data-testid="difference-line"]');
    expect(line).toBeTruthy();
    
    // Change p
    const pInput = container.querySelector('[data-testid="p-input"]');
    pInput.value = '0.7';
    pInput.dispatchEvent(new Event('input'));
    
    // Chart should be cleared (show placeholder)
    svg = container.querySelector('svg');
    const text = svg.querySelector('text');
    expect(text.textContent).toBe('Click "Run" to start simulation');
  });

  it('re-runs simulation when mode is toggled after running', () => {
    render({ model: mockModel, el: container });
    
    // Run simulation first
    const runButton = container.querySelector('[data-testid="run-button"]');
    runButton.click();
    
    let svg = container.querySelector('svg');
    let line = svg.querySelector('[data-testid="difference-line"]');
    const countPath = line.getAttribute('d');
    
    // Toggle mode
    const modeButton = container.querySelector('[data-testid="mode-button"]');
    modeButton.click();
    
    // Should still have line, but different path (different y-values)
    svg = container.querySelector('svg');
    line = svg.querySelector('[data-testid="difference-line"]');
    expect(line).toBeTruthy();
    const propPath = line.getAttribute('d');
    
    // Paths should be different (proportion differences are scaled differently)
    expect(propPath).not.toBe(countPath);
  });

  it('renders axes and labels', () => {
    render({ model: mockModel, el: container });
    
    const runButton = container.querySelector('[data-testid="run-button"]');
    runButton.click();
    
    const svg = container.querySelector('svg');
    const texts = svg.querySelectorAll('text');
    
    // Should have axis labels and tick labels
    expect(texts.length).toBeGreaterThan(5);
    
    // Check for "Trial Number" x-axis label
    const axisLabels = Array.from(texts).map(t => t.textContent);
    expect(axisLabels).toContain('Trial Number');
    expect(axisLabels).toContain('Count - Expected');
  });

  it('shows correct y-axis label for proportion mode', () => {
    mockModel.attributes.mode = 'proportion';
    render({ model: mockModel, el: container });
    
    const runButton = container.querySelector('[data-testid="run-button"]');
    runButton.click();
    
    const svg = container.querySelector('svg');
    const texts = svg.querySelectorAll('text');
    const axisLabels = Array.from(texts).map(t => t.textContent);
    
    expect(axisLabels).toContain('Proportion - p');
  });

  it('has accessible ARIA labels', () => {
    render({ model: mockModel, el: container });
    
    const modeButton = container.querySelector('[data-testid="mode-button"]');
    const runButton = container.querySelector('[data-testid="run-button"]');
    
    expect(modeButton.getAttribute('aria-label')).toContain('Toggle between count and proportion');
    expect(runButton.getAttribute('aria-label')).toBe('Run simulation');
  });

  it('returns cleanup function', () => {
    const cleanup = render({ model: mockModel, el: container });
    expect(typeof cleanup).toBe('function');
  });
});
