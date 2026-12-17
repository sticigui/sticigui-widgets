/**
 * Tests for distribution-viewer widget
 */

import { describe, test, expect, beforeEach, vi } from 'vitest';
import widget from '../../widgets/distribution-viewer/widget.mjs';
const { render } = widget;

// Mock model interface
function createMockModel(state = {}) {
  return {
    get(key) {
      return state[key];
    }
  };
}

describe('distribution-viewer widget', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  test('renders with default normal distribution', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    // Check that controls are present
    const select = container.querySelector('select');
    expect(select).toBeTruthy();
    expect(select.value).toBe('normal');

    // Check SVG is created
    const svg = container.querySelector('svg');
    expect(svg).toBeTruthy();

    // Check probability display exists
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    expect(probDisplay).toBeTruthy();
    expect(probDisplay.textContent).toBe('Selected area: 68.2689%');

    cleanup();
  });

  test('renders chi-square distribution', () => {
    const model = createMockModel({
      distribution: 'chisquare',
      df: 5,
      lo: 2,
      hi: 8
    });

    const cleanup = render({ model, el: container });

    const select = container.querySelector('select');
    expect(select.value).toBe('chisquare');

    // DF input should be visible
    const dfInput = container.querySelector('input[aria-label="Degrees of freedom"]');
    expect(dfInput).toBeTruthy();
    expect(dfInput.value).toBe('5');

    // Mean and SD should be hidden
    const meanInput = container.querySelector('input[aria-label="Mean"]');
    const meanGroup = meanInput.closest('div');
    expect(meanGroup.style.display).toBe('none');

    cleanup();
  });

  test('renders t distribution', () => {
    const model = createMockModel({
      distribution: 't',
      df: 10,
      lo: -2,
      hi: 2
    });

    const cleanup = render({ model, el: container });

    const select = container.querySelector('select');
    expect(select.value).toBe('t');

    // DF input should be visible
    const dfInput = container.querySelector('input[aria-label="Degrees of freedom"]');
    expect(dfInput).toBeTruthy();
    expect(dfInput.value).toBe('10');

    cleanup();
  });

  test('shows mean/sd sliders when enabled for normal distribution', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 5,
      sd: 2,
      lo: 3,
      hi: 7,
      show_mean_sd_sliders: true
    });

    const cleanup = render({ model, el: container });

    // Mean and SD inputs should be visible
    const meanInput = container.querySelector('input[aria-label="Mean"]');
    const sdInput = container.querySelector('input[aria-label="Standard deviation"]');
    
    const meanGroup = meanInput.closest('div');
    const sdGroup = sdInput.closest('div');
    
    expect(meanGroup.style.display).not.toBe('none');
    expect(sdGroup.style.display).not.toBe('none');
    
    expect(meanInput.value).toBe('5');
    expect(sdInput.value).toBe('2');

    cleanup();
  });

  test('hides mean/sd sliders by default for normal distribution', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1,
      show_mean_sd_sliders: false
    });

    const cleanup = render({ model, el: container });

    const meanInput = container.querySelector('input[aria-label="Mean"]');
    const sdInput = container.querySelector('input[aria-label="Standard deviation"]');
    
    const meanGroup = meanInput.closest('div');
    const sdGroup = sdInput.closest('div');
    
    expect(meanGroup.style.display).toBe('none');
    expect(sdGroup.style.display).toBe('none');

    cleanup();
  });

  test('updates probability display when bounds change', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const probDisplay = container.querySelector('[data-testid="prob-display"]');

    const initialText = probDisplay.textContent;

    // Change lower bound
    loInput.value = '-2';
    loInput.dispatchEvent(new Event('input'));

    // Probability should update
    expect(probDisplay.textContent).not.toBe(initialText);
    expect(probDisplay.textContent).toBe('Selected area: 81.8595%');

    cleanup();
  });

  test('ensures lo <= hi constraint', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const loInput = container.querySelector('input[aria-label="Lower bound"]');
    const hiInput = container.querySelector('input[aria-label="Upper bound"]');

    // Set lo > hi
    loInput.value = '2';
    loInput.dispatchEvent(new Event('input'));

    // hi should be updated to match lo
    expect(parseFloat(hiInput.value)).toBe(2);

    // Now set hi < lo
    loInput.value = '-1';
    loInput.dispatchEvent(new Event('input'));
    
    hiInput.value = '-2';
    hiInput.dispatchEvent(new Event('input'));

    // lo should be updated to match hi
    expect(parseFloat(loInput.value)).toBe(-2);

    cleanup();
  });

  test('switches distribution type', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const select = container.querySelector('select');
    const dfInput = container.querySelector('input[aria-label="Degrees of freedom"]');
    const meanInput = container.querySelector('input[aria-label="Mean"]');

    // Initially normal - df hidden
    expect(dfInput.closest('div').style.display).toBe('none');

    // Switch to chi-square
    select.value = 'chisquare';
    select.dispatchEvent(new Event('change'));

    // df should be visible now, mean hidden
    expect(dfInput.closest('div').style.display).not.toBe('none');
    expect(meanInput.closest('div').style.display).toBe('none');

    cleanup();
  });

  test('enforces positive sd constraint', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1,
      show_mean_sd_sliders: true
    });

    const cleanup = render({ model, el: container });

    const sdInput = container.querySelector('input[aria-label="Standard deviation"]');
    
    // Try to set negative SD
    sdInput.value = '-1';
    sdInput.dispatchEvent(new Event('input'));

    // Should be rejected (no update happens, so we check min attribute)
    expect(sdInput.min).toBe('0.01');

    cleanup();
  });

  test('enforces positive df constraint', () => {
    const model = createMockModel({
      distribution: 'chisquare',
      df: 5,
      lo: 2,
      hi: 8
    });

    const cleanup = render({ model, el: container });

    const dfInput = container.querySelector('input[aria-label="Degrees of freedom"]');
    
    // Check min attribute
    expect(dfInput.min).toBe('1');

    cleanup();
  });

  test('renders curve with highlighted area', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    const svg = container.querySelector('svg');
    const paths = svg.querySelectorAll('path');

    // Should have at least 2 paths: curve line and filled area
    expect(paths.length).toBeGreaterThanOrEqual(2);

    // Check that one path has fill (the area)
    const filledPaths = Array.from(paths).filter(p => {
      const fill = p.style.fill || p.getAttribute('fill');
      return fill && fill !== 'none';
    });
    expect(filledPaths.length).toBeGreaterThan(0);

    cleanup();
  });

  test('has proper ARIA labels for accessibility', () => {
    const model = createMockModel({
      distribution: 'normal',
      mean: 0,
      sd: 1,
      lo: -1,
      hi: 1
    });

    const cleanup = render({ model, el: container });

    expect(container.querySelector('[aria-label="Distribution type"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Mean"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Standard deviation"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Degrees of freedom"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Lower bound"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Upper bound"]')).toBeTruthy();

    cleanup();
  });
});
