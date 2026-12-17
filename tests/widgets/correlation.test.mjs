/**
 * Tests for Correlation Widget
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/correlation/widget.mjs';

describe('Correlation Widget', () => {
  let container;
  let mockModel;

  beforeEach(() => {
    container = document.createElement('div');
    // Set a fixed size for testing
    container.style.width = '800px';
    container.style.height = '700px';
    document.body.appendChild(container);
    
    mockModel = {
      attributes: {
        r: 0.7,
        n: 50,
        show_sd_lines: false,
        show_sd_line: false,
        show_regression: false,
        include_added_points: true,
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

  afterEach(() => {
    document.body.removeChild(container);
  });

  it('renders the widget with title and all controls', () => {
    mockModel.attributes.title = 'Correlation and Regression';
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Correlation and Regression');
    expect(container.querySelector('[data-testid="r-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="n-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-sd-lines-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-sd-line-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-regression-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="include-added-points-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="clear-added-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="stats-display"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });
    
    const rSlider = container.querySelector('[data-testid="r-slider"]');
    const nSlider = container.querySelector('[data-testid="n-slider"]');
    const rValue = container.querySelector('[data-testid="r-value"]');
    const nValue = container.querySelector('[data-testid="n-value"]');
    
    expect(rSlider.value).toBe('0.7');
    expect(rValue.textContent).toBe('0.70');
    expect(nSlider.value).toBe('50');
    expect(nValue.textContent).toBe('50');
  });

  it('displays stats for generated data', () => {
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    expect(stats.textContent).toContain('n = 50');
    expect(stats.textContent).toContain('r =');
    expect(stats.textContent).toContain('Mean:');
    expect(stats.textContent).toContain('SD:');
    expect(stats.textContent).toContain('Regression:');
  });

  it('generates scatterplot points', () => {
    render({ model: mockModel, el: container });
    
    const points = container.querySelectorAll('[data-testid="data-point"]');
    expect(points.length).toBe(50);
  });

  it('updates r value when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const rSlider = container.querySelector('[data-testid="r-slider"]');
    const rValue = container.querySelector('[data-testid="r-value"]');
    
    rSlider.value = '0.5';
    rSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('r')).toBe(0.5);
    expect(rValue.textContent).toBe('0.50');
  });

  it('regenerates data when r changes', () => {
    render({ model: mockModel, el: container });
    
    const rSlider = container.querySelector('[data-testid="r-slider"]');
    const stats = container.querySelector('[data-testid="stats-display"]');
    const oldStats = stats.textContent;
    
    rSlider.value = '-0.5';
    rSlider.dispatchEvent(new Event('input'));
    
    // Stats should change (different correlation)
    expect(stats.textContent).not.toBe(oldStats);
  });

  it('updates n value when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const nSlider = container.querySelector('[data-testid="n-slider"]');
    const nValue = container.querySelector('[data-testid="n-value"]');
    
    nSlider.value = '100';
    nSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('n')).toBe(100);
    expect(nValue.textContent).toBe('100');
  });

  it('regenerates data when n changes', () => {
    render({ model: mockModel, el: container });
    
    const nSlider = container.querySelector('[data-testid="n-slider"]');
    
    nSlider.value = '100';
    nSlider.dispatchEvent(new Event('input'));
    
    const points = container.querySelectorAll('[data-testid="data-point"]');
    expect(points.length).toBe(100);
  });

  it('shows SD lines when checkbox is checked', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-sd-lines-checkbox"]');
    
    let verticalLines = container.querySelectorAll('[data-testid="sd-line-vertical"]');
    let horizontalLines = container.querySelectorAll('[data-testid="sd-line-horizontal"]');
    expect(verticalLines.length).toBe(0);
    expect(horizontalLines.length).toBe(0);
    
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    verticalLines = container.querySelectorAll('[data-testid="sd-line-vertical"]');
    horizontalLines = container.querySelectorAll('[data-testid="sd-line-horizontal"]');
    expect(verticalLines.length).toBe(3); // mx - sx, mx, mx + sx
    expect(horizontalLines.length).toBe(3); // my - sy, my, my + sy
  });

  it('shows SD line when checkbox is checked', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-sd-line-checkbox"]');
    
    let sdLine = container.querySelector('[data-testid="sd-line"]');
    expect(sdLine).toBeNull();
    
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    sdLine = container.querySelector('[data-testid="sd-line"]');
    expect(sdLine).toBeTruthy();
    expect(sdLine.getAttribute('stroke')).toBeTruthy();
  });

  it('shows regression line when checkbox is checked', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-regression-checkbox"]');
    
    let regLine = container.querySelector('[data-testid="regression-line"]');
    expect(regLine).toBeNull();
    
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    regLine = container.querySelector('[data-testid="regression-line"]');
    expect(regLine).toBeTruthy();
    expect(regLine.getAttribute('stroke')).toBeTruthy();
  });

  it('draws the SD line and regression line in different colors', () => {
    mockModel.attributes.show_sd_line = true;
    mockModel.attributes.show_regression = true;
    render({ model: mockModel, el: container });

    const sdLine = container.querySelector('[data-testid="sd-line"]');
    const regLine = container.querySelector('[data-testid="regression-line"]');
    expect(sdLine.getAttribute('stroke')).not.toBe(regLine.getAttribute('stroke'));
  });

  it('draws the SD line sloping down when r < 0', () => {
    mockModel.attributes.r = -0.6;
    mockModel.attributes.show_sd_line = true;
    mockModel.attributes.show_regression = true;
    render({ model: mockModel, el: container });

    // The regression line slopes the same way as r, so the SD line's pixel
    // direction must match it (jsdom's zero-height chart flips the y axis).
    const dir = (id) => {
      const line = container.querySelector(`[data-testid="${id}"]`);
      const n = (a) => parseFloat(line.getAttribute(a));
      return Math.sign((n('y2') - n('y1')) / (n('x2') - n('x1')));
    };
    expect(dir('sd-line')).not.toBe(0);
    expect(dir('sd-line')).toBe(dir('regression-line'));
  });

  it('clips the overlay lines to the plot area', () => {
    mockModel.attributes.show_sd_lines = true;
    mockModel.attributes.show_sd_line = true;
    mockModel.attributes.show_regression = true;
    render({ model: mockModel, el: container });

    const ids = ['sd-line-vertical', 'sd-line-horizontal', 'sd-line', 'regression-line'];
    for (const id of ids) {
      const line = container.querySelector(`[data-testid="${id}"]`);
      const group = line.closest('[clip-path]');
      expect(group).not.toBeNull();
      const clipId = group.getAttribute('clip-path').match(/url\(#(.+)\)/)[1];
      expect(container.querySelector(`[id="${clipId}"] rect`)).not.toBeNull();
    }
    expect(container.querySelector('[data-testid="data-point"]').closest('[clip-path]')).toBeNull();
  });

  it('adds a point typed into the Add point form', () => {
    render({ model: mockModel, el: container });
    const n = () => Number(container.querySelector('[data-testid="stats-display"]').textContent.match(/n = (\d+)/)[1]);
    const before = n();
    container.querySelector('[data-testid="add-point-x"]').value = '1.5';
    container.querySelector('[data-testid="add-point-y"]').value = '-2';
    container.querySelector('[data-testid="add-point-form"]').requestSubmit();
    expect(n()).toBe(before + 1);
    expect(container.querySelectorAll('[data-testid="added-point"]').length).toBe(1);
  });

  it('hides overlays when checkboxes are unchecked', () => {
    mockModel.attributes.show_sd_lines = true;
    mockModel.attributes.show_sd_line = true;
    mockModel.attributes.show_regression = true;
    
    render({ model: mockModel, el: container });
    
    // Verify lines are present
    expect(container.querySelectorAll('[data-testid="sd-line-vertical"]').length).toBe(3);
    expect(container.querySelector('[data-testid="sd-line"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="regression-line"]')).toBeTruthy();
    
    // Uncheck all
    const sdLinesCheckbox = container.querySelector('[data-testid="show-sd-lines-checkbox"]');
    const sdLineCheckbox = container.querySelector('[data-testid="show-sd-line-checkbox"]');
    const regressionCheckbox = container.querySelector('[data-testid="show-regression-checkbox"]');
    
    sdLinesCheckbox.checked = false;
    sdLinesCheckbox.dispatchEvent(new Event('change'));
    
    sdLineCheckbox.checked = false;
    sdLineCheckbox.dispatchEvent(new Event('change'));
    
    regressionCheckbox.checked = false;
    regressionCheckbox.dispatchEvent(new Event('change'));
    
    // Verify lines are gone
    expect(container.querySelectorAll('[data-testid="sd-line-vertical"]').length).toBe(0);
    expect(container.querySelector('[data-testid="sd-line"]')).toBeNull();
    expect(container.querySelector('[data-testid="regression-line"]')).toBeNull();
  });

  it('has click handler attached to SVG', () => {
    render({ model: mockModel, el: container });
    
    const svg = container.querySelector('svg');
    let addedPoints = container.querySelectorAll('[data-testid="added-point"]');
    expect(addedPoints.length).toBe(0);
    
    // Verify SVG has cursor crosshair indicating click interaction
    expect(svg.style.cursor).toBe('crosshair');
  });

  it('has clear button for added points', () => {
    render({ model: mockModel, el: container });
    
    const clearButton = container.querySelector('[data-testid="clear-added-button"]');
    expect(clearButton).toBeTruthy();
    expect(clearButton.textContent).toBe('Clear Added Points');
  });

  it('has include added points checkbox', () => {
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    const includeCheckbox = container.querySelector('[data-testid="include-added-points-checkbox"]');
    
    // Checkbox should exist and be checked by default
    expect(includeCheckbox).toBeTruthy();
    expect(includeCheckbox.checked).toBe(true);
    
    // Initial n should be 50
    const n = parseInt(stats.textContent.match(/n = (\d+)/)[1]);
    expect(n).toBe(50);
  });

  it('updates model when include_added_points checkbox changes', () => {
    render({ model: mockModel, el: container });
    
    const includeCheckbox = container.querySelector('[data-testid="include-added-points-checkbox"]');
    
    // Initial state
    expect(mockModel.get('include_added_points')).toBe(true);
    
    // Uncheck
    includeCheckbox.checked = false;
    includeCheckbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('include_added_points')).toBe(false);
    
    // Check again
    includeCheckbox.checked = true;
    includeCheckbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('include_added_points')).toBe(true);
  });

  it('uses PRNG with seed for reproducibility', () => {
    const model1 = {
      attributes: { r: 0.5, n: 20, seed: 123 },
      get(key) { return this.attributes[key]; },
      set() {},
      save_changes() {}
    };
    
    const model2 = {
      attributes: { r: 0.5, n: 20, seed: 123 },
      get(key) { return this.attributes[key]; },
      set() {},
      save_changes() {}
    };
    
    const container1 = document.createElement('div');
    container1.style.width = '800px';
    container1.style.height = '700px';
    document.body.appendChild(container1);
    
    const container2 = document.createElement('div');
    container2.style.width = '800px';
    container2.style.height = '700px';
    document.body.appendChild(container2);
    
    render({ model: model1, el: container1 });
    render({ model: model2, el: container2 });
    
    const stats1 = container1.querySelector('[data-testid="stats-display"]').textContent;
    const stats2 = container2.querySelector('[data-testid="stats-display"]').textContent;
    
    // Same seed should produce identical results
    expect(stats1).toBe(stats2);
    
    document.body.removeChild(container1);
    document.body.removeChild(container2);
  });

  it('computes correlation close to specified r', () => {
    mockModel.attributes.r = 0.8;
    mockModel.attributes.n = 100;
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    const rMatch = stats.textContent.match(/r = ([-\d.]+)/);
    expect(rMatch).toBeTruthy();
    
    const computedR = parseFloat(rMatch[1]);
    // Should be close to 0.8 (within 0.2 for statistical variation)
    expect(Math.abs(computedR - 0.8)).toBeLessThan(0.2);
  });

  it('handles negative correlation', () => {
    mockModel.attributes.r = -0.6;
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    const rMatch = stats.textContent.match(/r = ([-\d.]+)/);
    const computedR = parseFloat(rMatch[1]);
    
    // Should be negative
    expect(computedR).toBeLessThan(0);
  });

  it('handles zero correlation', () => {
    mockModel.attributes.r = 0;
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    const rMatch = stats.textContent.match(/r = ([-\d.]+)/);
    const computedR = parseFloat(rMatch[1]);
    
    // Should be close to 0
    expect(Math.abs(computedR)).toBeLessThan(0.3);
  });

  it('has accessible ARIA labels', () => {
    render({ model: mockModel, el: container });
    
    const rSlider = container.querySelector('[data-testid="r-slider"]');
    const nSlider = container.querySelector('[data-testid="n-slider"]');
    const clearButton = container.querySelector('[data-testid="clear-added-button"]');
    
    expect(rSlider.getAttribute('aria-label')).toBe('Correlation coefficient');
    expect(nSlider.getAttribute('aria-label')).toBe('Sample size');
    expect(clearButton.getAttribute('aria-label')).toBe('Clear user-added points');
  });

  it('returns cleanup function', () => {
    const cleanup = render({ model: mockModel, el: container });
    expect(typeof cleanup).toBe('function');
  });
});
