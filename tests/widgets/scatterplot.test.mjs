/**
 * Tests for Scatterplot Widget
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/scatterplot/widget.mjs';
import { CITIES, CCV, GMAT } from '../../src/data/datasets.mjs';

describe('Scatterplot Widget', () => {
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
        data: { cities: CITIES, ccv: CCV, gmat: GMAT },
        x_var: null,
        y_var: null,
        show_point_of_averages: false,
        show_sd_lines: false,
        show_sd_line: false,
        show_graph_of_averages: false,
        show_regression: false,
        show_residuals: false,
        include_added_points: true,
        url: null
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

  it.skip('renders the widget with title and all controls', async () => {
    await render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Scatterplot');
    expect(container.querySelector('[data-testid="dataset-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="x-var-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="y-var-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-poa-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-sd-lines-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-sd-line-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-goa-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-regression-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-residuals-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="include-added-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="clear-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="stats-display"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
  });

  it.skip('initializes with cities dataset by default', () => {
    render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    expect(datasetSelect.value).toBe('cities');
  });

  it.skip('populates dataset selector with all options', () => {
    render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    const options = Array.from(datasetSelect.options).map(opt => opt.value);
    
    expect(options).toEqual(['cities', 'cities47', 'ccv', 'gmat']);
  });

  it.skip('loads cities dataset and populates variable selectors', () => {
    render({ model: mockModel, el: container });
    
    const xVarSelect = container.querySelector('[data-testid="x-var-select"]');
    const yVarSelect = container.querySelector('[data-testid="y-var-select"]');
    
    // Cities dataset has these variables
    const xOptions = Array.from(xVarSelect.options).map(opt => opt.value);
    const yOptions = Array.from(yVarSelect.options).map(opt => opt.value);
    
    expect(xOptions.length).toBeGreaterThan(0);
    expect(yOptions.length).toBeGreaterThan(0);
    expect(xOptions).toEqual(yOptions); // Same variables in both selectors
  });

  it.skip('sets default x and y variables', () => {
    render({ model: mockModel, el: container });
    
    const xVarSelect = container.querySelector('[data-testid="x-var-select"]');
    const yVarSelect = container.querySelector('[data-testid="y-var-select"]');
    
    // Should default to first and second variables
    expect(xVarSelect.value).toBeTruthy();
    expect(yVarSelect.value).toBeTruthy();
  });

  it.skip('displays stats for loaded dataset', () => {
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    expect(stats.textContent).toContain('n =');
    expect(stats.textContent).toContain('r =');
    expect(stats.textContent).toContain('Mean:');
    expect(stats.textContent).toContain('SD:');
    expect(stats.textContent).toContain('Regression:');
  });

  it('renders data points from cities dataset', async () => {
    await render({ model: mockModel, el: container });
    
    const points = container.querySelectorAll('[data-testid="data-point"]');
    expect(points.length).toBe(50); // CITIES has 50 cities
  });

  it.skip('changes dataset when selector changes', () => {
    render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'ccv';
    datasetSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('dataset')).toBe('ccv');
    
    // Should update data points
    const points = container.querySelectorAll('[data-testid="data-point"]');
    expect(points.length).toBe(96); // CCV has 96 tests
  });

  it.skip('changes x variable when selector changes', () => {
    render({ model: mockModel, el: container });
    
    const xVarSelect = container.querySelector('[data-testid="x-var-select"]');
    const firstVar = xVarSelect.options[0].value;
    const secondVar = xVarSelect.options[1]?.value;
    
    if (secondVar) {
      xVarSelect.value = secondVar;
      xVarSelect.dispatchEvent(new Event('change'));
      
      expect(mockModel.get('x_var')).toBe(secondVar);
    }
  });

  it.skip('changes y variable when selector changes', () => {
    render({ model: mockModel, el: container });
    
    const yVarSelect = container.querySelector('[data-testid="y-var-select"]');
    const firstVar = yVarSelect.options[0].value;
    const secondVar = yVarSelect.options[1]?.value;
    
    if (secondVar) {
      yVarSelect.value = secondVar;
      yVarSelect.dispatchEvent(new Event('change'));
      
      expect(mockModel.get('y_var')).toBe(secondVar);
    }
  });

  it.skip('toggles point of averages overlay', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-poa-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Should not show point initially
    let poa = container.querySelector('[data-testid="point-of-averages"]');
    expect(poa).toBeFalsy();
    
    // Enable overlay
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_point_of_averages')).toBe(true);
    
    // Should show point now
    poa = container.querySelector('[data-testid="point-of-averages"]');
    expect(poa).toBeTruthy();
  });

  it.skip('toggles SD lines overlay', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-sd-lines-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Should not show SD lines initially
    let sdLines = container.querySelectorAll('[data-testid="sd-line-vertical"]');
    expect(sdLines.length).toBe(0);
    
    // Enable overlay
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_sd_lines')).toBe(true);
    
    // Should show 3 vertical lines (mean - SD, mean, mean + SD)
    sdLines = container.querySelectorAll('[data-testid="sd-line-vertical"]');
    expect(sdLines.length).toBe(3);
    
    // Should show 3 horizontal lines
    const sdLinesH = container.querySelectorAll('[data-testid="sd-line-horizontal"]');
    expect(sdLinesH.length).toBe(3);
  });

  it.skip('toggles SD line overlay', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-sd-line-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Should not show SD line initially
    let sdLine = container.querySelector('[data-testid="sd-line"]');
    expect(sdLine).toBeFalsy();
    
    // Enable overlay
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_sd_line')).toBe(true);
    
    // Should show SD line now
    sdLine = container.querySelector('[data-testid="sd-line"]');
    expect(sdLine).toBeTruthy();
  });

  it.skip('toggles graph of averages overlay', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-goa-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Should not show GOA points initially
    let goaPoints = container.querySelectorAll('[data-testid="goa-point"]');
    expect(goaPoints.length).toBe(0);
    
    // Enable overlay
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_graph_of_averages')).toBe(true);
    
    // Should show GOA points now (yellow squares)
    goaPoints = container.querySelectorAll('[data-testid="goa-point"]');
    expect(goaPoints.length).toBeGreaterThan(0);
  });

  it.skip('toggles regression line overlay', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-regression-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Should not show regression line initially
    let regLine = container.querySelector('[data-testid="regression-line"]');
    expect(regLine).toBeFalsy();
    
    // Enable overlay
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_regression')).toBe(true);
    
    // Should show regression line now
    regLine = container.querySelector('[data-testid="regression-line"]');
    expect(regLine).toBeTruthy();
  });

  it.skip('toggles residual plot view', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-residuals-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Enable residual view
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_residuals')).toBe(true);
    
    // In residual view, Y axis label should say "residuals"
    const svg = container.querySelector('svg');
    const texts = svg.querySelectorAll('text');
    const yLabelTexts = Array.from(texts).map(t => t.textContent);
    
    // At least one text should contain "residuals"
    const hasResidualsLabel = yLabelTexts.some(text => text.includes('residuals'));
    expect(hasResidualsLabel).toBe(true);
  });

  it.skip('shows regression as y=0 line in residual view', () => {
    render({ model: mockModel, el: container });
    
    // Enable both residual view and regression line
    const resCheckbox = container.querySelector('[data-testid="show-residuals-checkbox"]');
    const regCheckbox = container.querySelector('[data-testid="show-regression-checkbox"]');
    
    resCheckbox.checked = true;
    resCheckbox.dispatchEvent(new Event('change'));
    
    regCheckbox.checked = true;
    regCheckbox.dispatchEvent(new Event('change'));
    
    // Should show a horizontal line (y=0)
    const regLine = container.querySelector('[data-testid="regression-line"]');
    expect(regLine).toBeTruthy();
    
    // In residual view, regression line should be horizontal (y1 === y2)
    const y1 = parseFloat(regLine.getAttribute('y1'));
    const y2 = parseFloat(regLine.getAttribute('y2'));
    expect(y1).toBeCloseTo(y2, 0.1);
  });

  it.skip('hides graph of averages in residual view', () => {
    render({ model: mockModel, el: container });
    
    // Enable graph of averages
    const goaCheckbox = container.querySelector('[data-testid="show-goa-checkbox"]');
    goaCheckbox.checked = true;
    goaCheckbox.dispatchEvent(new Event('change'));
    
    let goaPoints = container.querySelectorAll('[data-testid="goa-point"]');
    expect(goaPoints.length).toBeGreaterThan(0);
    
    // Enable residual view
    const resCheckbox = container.querySelector('[data-testid="show-residuals-checkbox"]');
    resCheckbox.checked = true;
    resCheckbox.dispatchEvent(new Event('change'));
    
    // Should hide GOA in residual view
    goaPoints = container.querySelectorAll('[data-testid="goa-point"]');
    expect(goaPoints.length).toBe(0);
  });

  it.skip('toggles include added points', () => {
    render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="include-added-checkbox"]');
    expect(checkbox.checked).toBe(true); // Default is true
    
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('include_added_points')).toBe(false);
  });

  it.skip('clears added points when clear button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const clearButton = container.querySelector('[data-testid="clear-button"]');
    expect(clearButton).toBeTruthy();
    
    // Click clear button (should work even with no added points)
    clearButton.click();
    
    const addedPoints = container.querySelectorAll('[data-testid="added-point"]');
    expect(addedPoints.length).toBe(0);
  });

  it.skip('loads cities47 dataset correctly', () => {
    render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'cities47';
    datasetSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('dataset')).toBe('cities47');
    
    // Cities47 should have 47 cities (50 - 3 largest)
    const points = container.querySelectorAll('[data-testid="data-point"]');
    expect(points.length).toBe(47);
  });

  it.skip('loads gmat dataset correctly', () => {
    render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'gmat';
    datasetSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('dataset')).toBe('gmat');
    
    // GMAT has 913 students
    const points = container.querySelectorAll('[data-testid="data-point"]');
    expect(points.length).toBe(913);
  });

  it.skip('updates stats when dataset changes', () => {
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    const initialStats = stats.textContent;
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'ccv';
    datasetSelect.dispatchEvent(new Event('change'));
    
    const newStats = stats.textContent;
    expect(newStats).not.toBe(initialStats);
    expect(newStats).toContain('n = 96'); // CCV has 96 records
  });

  it.skip('updates stats when variables change', () => {
    render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    const initialStats = stats.textContent;
    
    const xVarSelect = container.querySelector('[data-testid="x-var-select"]');
    const secondVar = xVarSelect.options[1]?.value;
    
    if (secondVar) {
      xVarSelect.value = secondVar;
      xVarSelect.dispatchEvent(new Event('change'));
      
      const newStats = stats.textContent;
      // Stats should change when X variable changes
      expect(newStats).not.toBe(initialStats);
    }
  });

  it.skip('persists checkbox states from model', () => {
    mockModel.attributes.show_point_of_averages = true;
    mockModel.attributes.show_sd_lines = true;
    mockModel.attributes.show_regression = true;
    
    render({ model: mockModel, el: container });
    
    const poaCheckbox = container.querySelector('[data-testid="show-poa-checkbox"]');
    const sdLinesCheckbox = container.querySelector('[data-testid="show-sd-lines-checkbox"]');
    const regCheckbox = container.querySelector('[data-testid="show-regression-checkbox"]');
    
    expect(poaCheckbox.checked).toBe(true);
    expect(sdLinesCheckbox.checked).toBe(true);
    expect(regCheckbox.checked).toBe(true);
  });

  it.skip('persists dataset and variable selection from model', () => {
    mockModel.attributes.dataset = 'ccv';
    mockModel.attributes.x_var = 'HC';
    mockModel.attributes.y_var = 'CO';
    
    render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    const xVarSelect = container.querySelector('[data-testid="x-var-select"]');
    const yVarSelect = container.querySelector('[data-testid="y-var-select"]');
    
    expect(datasetSelect.value).toBe('ccv');
    expect(xVarSelect.value).toBe('HC');
    expect(yVarSelect.value).toBe('CO');
  });

  it.skip('has proper ARIA structure for accessibility', () => {
    render({ model: mockModel, el: container });
    
    // Check that key interactive elements exist and are accessible
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    const xVarSelect = container.querySelector('[data-testid="x-var-select"]');
    const yVarSelect = container.querySelector('[data-testid="y-var-select"]');
    const clearButton = container.querySelector('[data-testid="clear-button"]');
    
    // Selects and buttons should be present and functional
    expect(datasetSelect).toBeTruthy();
    expect(xVarSelect).toBeTruthy();
    expect(yVarSelect).toBeTruthy();
    expect(clearButton).toBeTruthy();
    
    // Each selector should have a label
    const labels = container.querySelectorAll('label');
    expect(labels.length).toBeGreaterThan(0);
  });

  it('renders SVG chart with proper structure', async () => {
    await render({ model: mockModel, el: container });
    
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();
    
    // Should have axes
    const lines = svg.querySelectorAll('line');
    expect(lines.length).toBeGreaterThan(0);
    
    // Should have axis labels
    const texts = svg.querySelectorAll('text');
    expect(texts.length).toBeGreaterThan(0);
  });

  it.skip('cleans up event listeners on unmount', () => {
    const cleanup = render({ model: mockModel, el: container });
    
    expect(typeof cleanup).toBe('function');
    
    // Should not throw when cleanup is called
    expect(() => cleanup()).not.toThrow();
  });
});
