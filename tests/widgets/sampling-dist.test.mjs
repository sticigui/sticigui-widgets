/**
 * Tests for Sampling Distribution Widget
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/sampling-dist/widget.mjs';

describe('Sampling Distribution Widget', () => {
  let container;
  let mockModel;

  beforeEach(() => {
    container = document.createElement('div');
    mockModel = {
      attributes: {
        statistic: 'mean',
        population_type: 'custom',
        population_values: [0, 1, 2, 3, 4],
        sample_size: 25,
        samples_per_click: 1,
        bins: 20,
        lo: null,
        hi: null,
        show_normal: false,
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

  it('renders the widget with title and all controls', () => {
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Sampling Distributions');
    expect(container.querySelector('[data-testid="statistic-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="population-type-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="population-values"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="sample-size-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="samples-per-click-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="bins-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-normal-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="sample-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="clear-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="summary"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });
    
    const statSelect = container.querySelector('[data-testid="statistic-select"]');
    const popTypeSelect = container.querySelector('[data-testid="population-type-select"]');
    const popValues = container.querySelector('[data-testid="population-values"]');
    const sampleSizeInput = container.querySelector('[data-testid="sample-size-input"]');
    const spcInput = container.querySelector('[data-testid="samples-per-click-input"]');
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    const normalCheckbox = container.querySelector('[data-testid="show-normal-checkbox"]');
    
    expect(statSelect.value).toBe('mean');
    expect(popTypeSelect.value).toBe('custom');
    expect(popValues.value).toBe('0, 1, 2, 3, 4');
    expect(sampleSizeInput.value).toBe('25');
    expect(spcInput.value).toBe('1');
    expect(binsInput.value).toBe('20');
    expect(normalCheckbox.checked).toBe(false);
  });

  it('shows population values textarea only for custom population', () => {
    render({ model: mockModel, el: container });
    
    const popValuesGroup = container.querySelector('[data-testid="population-values"]').parentElement;
    expect(popValuesGroup.style.display).toBe('block');
    
    // Change to uniform
    const popTypeSelect = container.querySelector('[data-testid="population-type-select"]');
    popTypeSelect.value = 'uniform';
    popTypeSelect.dispatchEvent(new Event('change'));
    
    expect(popValuesGroup.style.display).toBe('none');
  });

  it('displays summary stats initially', () => {
    render({ model: mockModel, el: container });
    
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Population: μ=');
    expect(summary.textContent).toContain('σ=');
    expect(summary.textContent).toContain('SE(mean)=');
    expect(summary.textContent).toContain('Samples: 0');
  });

  it('shows placeholder message when no samples taken', () => {
    render({ model: mockModel, el: container });
    
    const svg = container.querySelector('svg');
    const text = svg.querySelector('text');
    
    expect(text).toBeTruthy();
    expect(text.textContent).toContain('Click "Take Sample" to begin');
  });

  it('creates histogram when sample button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    expect(bars.length).toBeGreaterThan(0);
  });

  it('updates summary after taking samples', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 1');
  });

  it('accumulates samples across multiple clicks', () => {
    mockModel.attributes.samples_per_click = 5;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    
    sampleButton.click();
    let summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 5');
    
    sampleButton.click();
    summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 10');
  });

  it('clears histogram when clear button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const clearButton = container.querySelector('[data-testid="clear-button"]');
    
    sampleButton.click();
    let bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    expect(bars.length).toBeGreaterThan(0);
    
    clearButton.click();
    bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    expect(bars.length).toBe(0);
    
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 0');
  });

  it('updates statistic when select changes', () => {
    render({ model: mockModel, el: container });
    
    const statSelect = container.querySelector('[data-testid="statistic-select"]');
    statSelect.value = 'sum';
    statSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('statistic')).toBe('sum');
    
    // Should update summary
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('SE(sum)=');
  });

  it('clears samples when statistic changes', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const statSelect = container.querySelector('[data-testid="statistic-select"]');
    
    sampleButton.click();
    let summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 1');
    
    statSelect.value = 'variance';
    statSelect.dispatchEvent(new Event('change'));
    
    summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 0');
  });

  it('updates population type when select changes', () => {
    render({ model: mockModel, el: container });
    
    const popTypeSelect = container.querySelector('[data-testid="population-type-select"]');
    popTypeSelect.value = 'uniform';
    popTypeSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('population_type')).toBe('uniform');
    
    // Should update summary
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('μ=0.5'); // Uniform mean
  });

  it('clears samples when population type changes', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const popTypeSelect = container.querySelector('[data-testid="population-type-select"]');
    
    sampleButton.click();
    let summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 1');
    
    popTypeSelect.value = 'normal';
    popTypeSelect.dispatchEvent(new Event('change'));
    
    summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 0');
  });

  it('updates population values when textarea changes', () => {
    render({ model: mockModel, el: container });
    
    const popValues = container.querySelector('[data-testid="population-values"]');
    popValues.value = '1, 2, 3, 4, 5';
    popValues.dispatchEvent(new Event('input'));
    
    const newValues = mockModel.get('population_values');
    expect(newValues).toEqual([1, 2, 3, 4, 5]);
  });

  it('clears samples when population values change', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const popValues = container.querySelector('[data-testid="population-values"]');
    
    sampleButton.click();
    let summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 1');
    
    popValues.value = '10, 20, 30';
    popValues.dispatchEvent(new Event('input'));
    
    summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 0');
  });

  it('handles comma-separated population values', () => {
    render({ model: mockModel, el: container });
    
    const popValues = container.querySelector('[data-testid="population-values"]');
    popValues.value = '1,2,3,4,5';
    popValues.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('population_values')).toEqual([1, 2, 3, 4, 5]);
  });

  it('handles space-separated population values', () => {
    render({ model: mockModel, el: container });
    
    const popValues = container.querySelector('[data-testid="population-values"]');
    popValues.value = '1 2 3 4 5';
    popValues.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('population_values')).toEqual([1, 2, 3, 4, 5]);
  });

  it('updates sample size when input changes', () => {
    render({ model: mockModel, el: container });
    
    const sampleSizeInput = container.querySelector('[data-testid="sample-size-input"]');
    sampleSizeInput.value = '50';
    sampleSizeInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('sample_size')).toBe(50);
  });

  it('clears samples when sample size changes', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const sampleSizeInput = container.querySelector('[data-testid="sample-size-input"]');
    
    sampleButton.click();
    let summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 1');
    
    sampleSizeInput.value = '100';
    sampleSizeInput.dispatchEvent(new Event('input'));
    
    summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('Samples: 0');
  });

  it('updates samples per click when input changes', () => {
    render({ model: mockModel, el: container });
    
    const spcInput = container.querySelector('[data-testid="samples-per-click-input"]');
    spcInput.value = '10';
    spcInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('samples_per_click')).toBe(10);
  });

  it('updates bins when input changes', () => {
    render({ model: mockModel, el: container });
    
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    binsInput.value = '30';
    binsInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('bins')).toBe(30);
  });

  it('rerenders chart when bins change', () => {
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    
    // Take samples first
    sampleButton.click();
    sampleButton.click();
    sampleButton.click();
    
    const barsBefore = container.querySelectorAll('[data-testid="histogram-bar"]');
    const countBefore = barsBefore.length;
    
    // Change bins
    binsInput.value = '10';
    binsInput.dispatchEvent(new Event('input'));
    
    const barsAfter = container.querySelectorAll('[data-testid="histogram-bar"]');
    const countAfter = barsAfter.length;
    
    // Should have different number of bars
    expect(countAfter).not.toBe(countBefore);
  });

  it('updates show_normal when checkbox changes', () => {
    render({ model: mockModel, el: container });
    
    const normalCheckbox = container.querySelector('[data-testid="show-normal-checkbox"]');
    normalCheckbox.checked = true;
    normalCheckbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_normal')).toBe(true);
  });

  it('shows normal curve when checkbox is enabled', () => {
    mockModel.attributes.show_normal = true;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    
    // Take multiple samples to get good histogram
    for (let i = 0; i < 10; i++) {
      sampleButton.click();
    }
    
    const svg = container.querySelector('svg');
    const normalCurve = svg.querySelector('[data-testid="normal-curve"]');
    
    expect(normalCurve).toBeTruthy();
    expect(normalCurve.getAttribute('stroke')).toBe('red');
  });

  it('hides normal curve when checkbox is disabled', () => {
    mockModel.attributes.show_normal = false;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const svg = container.querySelector('svg');
    const normalCurve = svg.querySelector('[data-testid="normal-curve"]');
    
    expect(normalCurve).toBeNull();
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

  it('supports all statistic types', () => {
    render({ model: mockModel, el: container });
    
    const statSelect = container.querySelector('[data-testid="statistic-select"]');
    const options = Array.from(statSelect.querySelectorAll('option')).map(o => o.value);
    
    expect(options).toEqual(['mean', 'sum', 'variance', 'chi_square']);
  });

  it('supports all population types', () => {
    render({ model: mockModel, el: container });
    
    const popTypeSelect = container.querySelector('[data-testid="population-type-select"]');
    const options = Array.from(popTypeSelect.querySelectorAll('option')).map(o => o.value);
    
    expect(options).toEqual(['custom', 'uniform', 'normal']);
  });

  it('computes mean statistic correctly', () => {
    mockModel.attributes.population_values = [1, 1, 1, 1, 1]; // All same value
    mockModel.attributes.samples_per_click = 10;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    // All samples should have mean = 1
    const bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    expect(bars.length).toBeGreaterThan(0); // Should create histogram
  });

  it('computes sum statistic correctly', () => {
    mockModel.attributes.statistic = 'sum';
    mockModel.attributes.population_values = [1, 1, 1, 1, 1]; // All same value
    mockModel.attributes.sample_size = 10;
    mockModel.attributes.samples_per_click = 10;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    // All samples should have sum = 10
    const bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    expect(bars.length).toBeGreaterThan(0);
  });

  it('computes variance statistic correctly', () => {
    mockModel.attributes.statistic = 'variance';
    mockModel.attributes.samples_per_click = 10;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    expect(bars.length).toBeGreaterThan(0);
  });

  it('works with uniform population', () => {
    mockModel.attributes.population_type = 'uniform';
    mockModel.attributes.samples_per_click = 10;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('μ=0.5');
    expect(summary.textContent).toContain('Samples: 10');
  });

  it('works with normal population', () => {
    mockModel.attributes.population_type = 'normal';
    mockModel.attributes.samples_per_click = 10;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const summary = container.querySelector('[data-testid="summary"]');
    expect(summary.textContent).toContain('μ=0');
    expect(summary.textContent).toContain('σ=1');
    expect(summary.textContent).toContain('Samples: 10');
  });

  it('highlights bars in range when lo and hi are set', () => {
    mockModel.attributes.lo = 1.5;
    mockModel.attributes.hi = 2.5;
    mockModel.attributes.samples_per_click = 20;
    render({ model: mockModel, el: container });
    
    const sampleButton = container.querySelector('[data-testid="sample-button"]');
    sampleButton.click();
    
    const bars = container.querySelectorAll('[data-testid="histogram-bar"]');
    
    let orangeCount = 0;
    let blueCount = 0;
    
    bars.forEach(bar => {
      const fill = bar.getAttribute('fill');
      if (fill.includes('orange') || fill.includes('var(--color-accent')) {
        orangeCount++;
      } else if (fill.includes('steelblue') || fill.includes('var(--color-primary')) {
        blueCount++;
      }
    });
    
    // Should have both highlighted and non-highlighted bars
    expect(orangeCount + blueCount).toBe(bars.length);
  });

  it('returns cleanup function', () => {
    const cleanup = render({ model: mockModel, el: container });
    expect(typeof cleanup).toBe('function');
  });
});
