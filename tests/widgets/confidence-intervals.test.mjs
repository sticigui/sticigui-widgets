/**
 * Tests for Confidence Intervals Widget
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/confidence-intervals/widget.mjs';

describe('Confidence Intervals Widget', () => {
  let container;
  let mockModel;

  beforeEach(() => {
    container = document.createElement('div');
    mockModel = {
      attributes: {
        population: 'normal',
        n: 30,
        confidence: 0.95,
        samples_per_click: 20,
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
    mockModel.attributes.title = 'Confidence Intervals';
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Confidence Intervals');
    expect(container.querySelector('[data-testid="n-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="confidence-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="samples-per-click-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="sample-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="clear-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="coverage-summary"]')).toBeTruthy();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });
    
    const nInput = container.querySelector('[data-testid="n-input"]');
    const confInput = container.querySelector('[data-testid="confidence-input"]');
    const spcInput = container.querySelector('[data-testid="samples-per-click-input"]');
    
    expect(nInput.value).toBe('30');
    expect(confInput.value).toBe('0.95');
    expect(spcInput.value).toBe('20');
  });

  it('shows initial message when no samples taken', () => {
    render({ model: mockModel, el: container });
    
    const summary = container.querySelector('[data-testid="coverage-summary"]');
    expect(summary.textContent).toContain('No samples taken yet');
  });

  it('creates confidence intervals when sample button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const svg = container.querySelector('svg');
    const bars = svg.querySelectorAll('[data-testid="ci-bar"]');
    
    expect(bars.length).toBe(20); // samples_per_click
  });

  it('updates coverage summary after taking samples', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const summary = container.querySelector('[data-testid="coverage-summary"]');
    expect(summary.textContent).toContain('Coverage:');
    expect(summary.textContent).toContain('/20');
    expect(summary.textContent).toContain('Expected: 95%');
  });

  it('colors bars based on whether they cover true mean', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const svg = container.querySelector('svg');
    const bars = svg.querySelectorAll('[data-testid="ci-bar"]');
    
    const covering = [...bars].filter(bar => bar.dataset.covers === 'true').length;
    const missing = [...bars].filter(bar => bar.dataset.covers === 'false').length;
    
    // Every bar is classified, and most should cover the true mean
    expect(covering + missing).toBe(20);
    expect(covering).toBeGreaterThan(missing);
    
    // Covering and non-covering bars are drawn in different colors
    if (missing > 0) {
      const strokeOf = covers => bars[[...bars].findIndex(b => b.dataset.covers === covers)].style.stroke;
      expect(strokeOf('true')).not.toBe(strokeOf('false'));
    }
  });

  it('accumulates intervals across multiple clicks', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    
    sampleButton.click();
    let bars = container.querySelectorAll('[data-testid="ci-bar"]');
    expect(bars.length).toBe(20);
    
    sampleButton.click();
    bars = container.querySelectorAll('[data-testid="ci-bar"]');
    expect(bars.length).toBe(40);
  });

  it('limits display to 100 most recent intervals', () => {
    mockModel.attributes.samples_per_click = 30;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    
    // Take 4 batches of 30 samples = 120 total
    sampleButton.click();
    sampleButton.click();
    sampleButton.click();
    sampleButton.click();
    
    const bars = container.querySelectorAll('[data-testid="ci-bar"]');
    expect(bars.length).toBe(100); // Should cap at 100
  });

  it('clears intervals when clear button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const clearButton = container.querySelector('[data-testid="clear-button"]');
    
    sampleButton.click();
    let bars = container.querySelectorAll('[data-testid="ci-bar"]');
    expect(bars.length).toBe(20);
    
    clearButton.click();
    bars = container.querySelectorAll('[data-testid="ci-bar"]');
    expect(bars.length).toBe(0);
    
    const summary = container.querySelector('[data-testid="coverage-summary"]');
    expect(summary.textContent).toContain('No samples taken yet');
  });

  it('updates n value when input changes', () => {
    render({ model: mockModel, el: container });
    
    const nInput = container.querySelector('[data-testid="n-input"]');
    nInput.value = '50';
    nInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('n')).toBe(50);
  });

  it('updates confidence value when input changes', () => {
    render({ model: mockModel, el: container });
    
    const confInput = container.querySelector('[data-testid="confidence-input"]');
    confInput.value = '0.99';
    confInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('confidence')).toBe(0.99);
  });

  it('updates samples_per_click value when input changes', () => {
    render({ model: mockModel, el: container });
    
    const spcInput = container.querySelector('[data-testid="samples-per-click-input"]');
    spcInput.value = '10';
    spcInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('samples_per_click')).toBe(10);
  });

  it('increments seed on each sample click', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const initialSeed = mockModel.get('seed');
    
    sampleButton.click();
    expect(mockModel.get('seed')).toBe(initialSeed + 1);
    
    sampleButton.click();
    expect(mockModel.get('seed')).toBe(initialSeed + 2);
  });

  it('draws dashed line at true mean', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const svg = container.querySelector('svg');
    const lines = svg.querySelectorAll('line');
    
    // Find dashed line
    const dashedLine = Array.from(lines).find(line => 
      line.getAttribute('stroke-dasharray') === '4'
    );
    
    expect(dashedLine).toBeTruthy();
  });

  it('has accessible ARIA labels', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const clearButton = container.querySelector('[data-testid="clear-button"]');
    
    expect(sampleButton.getAttribute('aria-label')).toBe('Take sample and compute confidence intervals');
    expect(clearButton.getAttribute('aria-label')).toBe('Clear all confidence intervals');
  });

  it('returns cleanup function', () => {
    const cleanup = render({ model: mockModel, el: container });
    expect(typeof cleanup).toBe('function');
  });
});
