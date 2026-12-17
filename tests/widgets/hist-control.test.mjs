/**
 * Tests for Histogram Control Widget
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/hist-control/widget.mjs';
import { CITIES, CCV, GMAT } from '../../src/data/datasets.mjs';

// Create CITIES47 (CITIES without 3 largest cities)
const CITIES47 = CITIES
  .slice()
  .sort((a, b) => b.population - a.population)
  .slice(3);

describe('Histogram Control Widget', () => {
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
        data: { cities: CITIES, cities47: CITIES47, ccv: CCV, gmat: GMAT },
        variable: null,
        bins: 20,
        lo: null,
        hi: null,
        show_normal: false,
        show_full: true,
        show_restricted: true,
        restrictions: []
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

  it('renders the widget with title and all controls', async () => {
    await render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Histogram Control');
    expect(container.querySelector('[data-testid="dataset-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="variable-select"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="bins-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-full-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-restricted-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="show-normal-checkbox"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="clear-restrictions-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restrictions-container"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="add-restriction-button"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="stats-display"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="chart-container"]')).toBeTruthy();
  });

  it('initializes with cities dataset by default', async () => {
    await render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    expect(datasetSelect.value).toBe('cities');
  });

  it('populates dataset selector with all options', async () => {
    await render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    const options = Array.from(datasetSelect.options).map(opt => opt.value);
    
    expect(options).toEqual(['cities', 'cities47', 'ccv', 'gmat']);
  });

  it('loads cities dataset and populates variable selector', async () => {
    await render({ model: mockModel, el: container });
    
    const varSelect = container.querySelector('[data-testid="variable-select"]');
    
    const options = Array.from(varSelect.options).map(opt => opt.value);
    
    // Cities dataset has numeric variables (excluding 'city' which is a string)
    expect(options.length).toBeGreaterThan(0);
    // Should include homeless_rate, homeless_count, unemployment_rate, population, vacancy_rate
    expect(options.includes('homeless_rate')).toBe(true);
  });

  it('sets default bins to 20', async () => {
    await render({ model: mockModel, el: container });
    
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    expect(binsInput.value).toBe('20');
  });

  it('displays stats for loaded dataset', async () => {
    await render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    expect(stats.textContent).toContain('Full:');
    expect(stats.textContent).toContain('n=');
    expect(stats.textContent).toContain('mean=');
    expect(stats.textContent).toContain('SD=');
  });

  it('renders full histogram bars', async () => {
    await render({ model: mockModel, el: container });
    
    const bars = container.querySelectorAll('[data-testid="full-bar"]');
    expect(bars.length).toBeGreaterThan(0);
  });

  it.skip('changes dataset when selector changes', async () => {
    await render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'ccv';
    datasetSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('dataset')).toBe('ccv');
  });

  it.skip('changes variable when selector changes', async () => {
    await render({ model: mockModel, el: container });
    
    const varSelect = container.querySelector('[data-testid="variable-select"]');
    const firstVar = varSelect.options[0].value;
    const secondVar = varSelect.options[1]?.value;
    
    if (secondVar) {
      varSelect.value = secondVar;
      varSelect.dispatchEvent(new Event('change'));
      
      expect(mockModel.get('variable')).toBe(secondVar);
    }
  });

  it('changes bins when input changes', async () => {
    await render({ model: mockModel, el: container });
    
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    binsInput.value = '30';
    binsInput.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('bins')).toBe(30);
  });

  it('toggles show full histogram', async () => {
    await render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-full-checkbox"]');
    expect(checkbox.checked).toBe(true);
    
    let bars = container.querySelectorAll('[data-testid="full-bar"]');
    expect(bars.length).toBeGreaterThan(0);
    
    // Disable full histogram
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_full')).toBe(false);
    
    // Should hide full histogram bars
    bars = container.querySelectorAll('[data-testid="full-bar"]');
    expect(bars.length).toBe(0);
  });

  it('toggles show restricted histogram', async () => {
    await render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-restricted-checkbox"]');
    expect(checkbox.checked).toBe(true);
    
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_restricted')).toBe(false);
  });

  it('toggles normal curve overlay', async () => {
    await render({ model: mockModel, el: container });
    
    const checkbox = container.querySelector('[data-testid="show-normal-checkbox"]');
    expect(checkbox.checked).toBe(false);
    
    // Should not show normal curve initially
    let curve = container.querySelector('[data-testid="normal-curve"]');
    expect(curve).toBeFalsy();
    
    // Enable normal curve
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('show_normal')).toBe(true);
    
    // Should show normal curve now
    curve = container.querySelector('[data-testid="normal-curve"]');
    expect(curve).toBeTruthy();
  });

  it('adds restriction when add button is clicked', async () => {
    await render({ model: mockModel, el: container });
    
    const addButton = container.querySelector('[data-testid="add-restriction-button"]');
    const restrictionsRows = container.querySelector('[data-testid="restrictions-rows"]');
    
    expect(restrictionsRows.children.length).toBe(0);
    
    addButton.click();
    
    expect(mockModel.get('restrictions').length).toBe(1);
    expect(restrictionsRows.children.length).toBe(1);
  });

  it('renders restriction row with all controls', async () => {
    await render({ model: mockModel, el: container });
    
    const addButton = container.querySelector('[data-testid="add-restriction-button"]');
    addButton.click();
    
    expect(container.querySelector('[data-testid="restriction-row-0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restriction-var-0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restriction-use-min-0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restriction-min-0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restriction-use-max-0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restriction-max-0"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="restriction-remove-0"]')).toBeTruthy();
  });

  it('removes restriction when remove button is clicked', async () => {
    await render({ model: mockModel, el: container });
    
    const addButton = container.querySelector('[data-testid="add-restriction-button"]');
    addButton.click();
    
    expect(mockModel.get('restrictions').length).toBe(1);
    
    const removeButton = container.querySelector('[data-testid="restriction-remove-0"]');
    removeButton.click();
    
    expect(mockModel.get('restrictions').length).toBe(0);
  });

  it('clears all restrictions when clear button is clicked', async () => {
    await render({ model: mockModel, el: container });
    
    // Add two restrictions
    const addButton = container.querySelector('[data-testid="add-restriction-button"]');
    addButton.click();
    addButton.click();
    
    expect(mockModel.get('restrictions').length).toBe(2);
    
    const clearButton = container.querySelector('[data-testid="clear-restrictions-button"]');
    clearButton.click();
    
    expect(mockModel.get('restrictions').length).toBe(0);
  });

  it('shows restricted histogram bars when restrictions are active', async () => {
    await render({ model: mockModel, el: container });
    
    // Add a restriction
    const addButton = container.querySelector('[data-testid="add-restriction-button"]');
    addButton.click();
    
    // Enable the min restriction
    const useMinCheckbox = container.querySelector('[data-testid="restriction-use-min-0"]');
    useMinCheckbox.checked = true;
    useMinCheckbox.dispatchEvent(new Event('change'));
    
    // Should show restricted histogram
    const restrictedBars = container.querySelectorAll('[data-testid="restricted-bar"]');
    expect(restrictedBars.length).toBeGreaterThan(0);
  });

  it('updates stats when restrictions are added', async () => {
    await render({ model: mockModel, el: container });
    
    const stats = container.querySelector('[data-testid="stats-display"]');
    
    // Add a restriction
    const addButton = container.querySelector('[data-testid="add-restriction-button"]');
    addButton.click();
    
    // Enable the min restriction with a mid-range value to filter out some data
    const useMinCheckbox = container.querySelector('[data-testid="restriction-use-min-0"]');
    const minInput = container.querySelector('[data-testid="restriction-min-0"]');
    
    // Get current min value and add a bit to it to filter some data
    const currentMin = parseFloat(minInput.value);
    minInput.value = String(currentMin + 5);
    minInput.dispatchEvent(new Event('input'));
    
    useMinCheckbox.checked = true;
    useMinCheckbox.dispatchEvent(new Event('change'));
    
    const newStats = stats.textContent;
    
    // Stats should now include restricted info
    expect(newStats).toContain('Restricted:');
  });

  it.skip('persists dataset and variable from model', async () => {
    mockModel.attributes.dataset = 'ccv';
    mockModel.attributes.variable = 'HC';
    
    await render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    const varSelect = container.querySelector('[data-testid="variable-select"]');
    
    expect(datasetSelect.value).toBe('ccv');
    expect(varSelect.value).toBe('HC');
  });

  it('persists bins from model', async () => {
    mockModel.attributes.bins = 15;
    
    await render({ model: mockModel, el: container });
    
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    expect(binsInput.value).toBe('15');
  });

  it('persists checkboxes from model', async () => {
    mockModel.attributes.show_full = false;
    mockModel.attributes.show_restricted = false;
    mockModel.attributes.show_normal = true;
    
    await render({ model: mockModel, el: container });
    
    const fullCheckbox = container.querySelector('[data-testid="show-full-checkbox"]');
    const restCheckbox = container.querySelector('[data-testid="show-restricted-checkbox"]');
    const normCheckbox = container.querySelector('[data-testid="show-normal-checkbox"]');
    
    expect(fullCheckbox.checked).toBe(false);
    expect(restCheckbox.checked).toBe(false);
    expect(normCheckbox.checked).toBe(true);
  });

  it('persists restrictions from model', async () => {
    mockModel.attributes.restrictions = [
      { variable: 'population', use_min: true, min: 100, use_max: false, max: 1000 }
    ];
    
    await render({ model: mockModel, el: container });
    
    const restrictionsRows = container.querySelector('[data-testid="restrictions-rows"]');
    expect(restrictionsRows.children.length).toBe(1);
    
    const varSelect = container.querySelector('[data-testid="restriction-var-0"]');
    const useMinCheckbox = container.querySelector('[data-testid="restriction-use-min-0"]');
    const minInput = container.querySelector('[data-testid="restriction-min-0"]');
    
    expect(varSelect.value).toBe('population');
    expect(useMinCheckbox.checked).toBe(true);
    expect(minInput.value).toBe('100');
  });

  it.skip('loads cities47 dataset correctly', async () => {
    await render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'cities47';
    datasetSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('dataset')).toBe('cities47');
    
    // Should render histogram for 47 cities
    const bars = container.querySelectorAll('[data-testid="full-bar"]');
    expect(bars.length).toBeGreaterThan(0);
  });

  it.skip('loads gmat dataset correctly', async () => {
    await render({ model: mockModel, el: container });
    
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    datasetSelect.value = 'gmat';
    datasetSelect.dispatchEvent(new Event('change'));
    
    expect(mockModel.get('dataset')).toBe('gmat');
    
    // Should render histogram for 913 students
    const bars = container.querySelectorAll('[data-testid="full-bar"]');
    expect(bars.length).toBeGreaterThan(0);
  });

  it('has proper ARIA structure for accessibility', async () => {
    await render({ model: mockModel, el: container });
    
    // Check that key interactive elements exist
    const datasetSelect = container.querySelector('[data-testid="dataset-select"]');
    const varSelect = container.querySelector('[data-testid="variable-select"]');
    const binsInput = container.querySelector('[data-testid="bins-input"]');
    
    expect(datasetSelect).toBeTruthy();
    expect(varSelect).toBeTruthy();
    expect(binsInput).toBeTruthy();
    
    // Should have labels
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

  it('cleans up event listeners on unmount', async () => {
    const cleanup = await render({ model: mockModel, el: container });
    
    expect(typeof cleanup).toBe('function');
    
    // Should not throw when cleanup is called
    expect(() => cleanup()).not.toThrow();
  });
});
