/**
 * Tests for Venn3 Widget
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/venn3/widget.mjs';

describe('Venn3 Widget', () => {
  let container;
  let mockModel;

  beforeEach(() => {
    container = document.createElement('div');
    container.style.width = '800px';
    container.style.height = '900px';
    document.body.appendChild(container);
    
    mockModel = {
      attributes: {
        pa: 0.5,
        pb: 0.4,
        pc: 0.3,
        pab: 0.15,
        pac: 0.12,
        pbc: 0.10,
        pabc: 0.05,
        highlight: 'ABC'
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

  // Basic rendering tests
  it('renders the widget with title and all controls', () => {
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Venn Diagram - 3 Sets');
    expect(container.querySelector('[data-testid="pa-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pb-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pc-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pab-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pac-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pbc-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pabc-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="prob-display"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="svg-container"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="venn-svg"]')).toBeTruthy();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    const pcSlider = container.querySelector('[data-testid="pc-slider"]');
    const pabSlider = container.querySelector('[data-testid="pab-slider"]');
    
    expect(paSlider.value).toBe('0.5');
    expect(pbSlider.value).toBe('0.4');
    expect(pcSlider.value).toBe('0.3');
    expect(pabSlider.value).toBe('0.15');
  });

  it('displays probability calculations', () => {
    render({ model: mockModel, el: container });
    
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    expect(probDisplay.textContent).toContain('P(A) = 0.500');
    expect(probDisplay.textContent).toContain('P(B) = 0.400');
    expect(probDisplay.textContent).toContain('P(C) = 0.300');
    expect(probDisplay.textContent).toContain('P(A∩B) = 0.150');
    expect(probDisplay.textContent).toContain('P(A∩C) = 0.120');
    expect(probDisplay.textContent).toContain('P(B∩C) = 0.100');
    expect(probDisplay.textContent).toContain('P(A∩B∩C) = 0.050');
    expect(probDisplay.textContent).toContain('P(A∪B∪C)');
  });

  it('renders all three circles', () => {
    render({ model: mockModel, el: container });
    
    const circleA = container.querySelector('[data-testid="circle-a"]');
    const circleB = container.querySelector('[data-testid="circle-b"]');
    const circleC = container.querySelector('[data-testid="circle-c"]');
    
    expect(circleA).toBeTruthy();
    expect(circleB).toBeTruthy();
    expect(circleC).toBeTruthy();
  });

  it('renders highlight buttons', () => {
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('[data-testid="highlight-A"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-B"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-C"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-AB"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-AC"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-BC"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-ABC"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-S"]')).toBeTruthy();
  });

  // Slider update tests
  it('updates P(A) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    
    paSlider.value = '0.7';
    paSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pa')).toBe(0.7);
    
    const paValue = container.querySelector('[data-testid="pa-slider-value"]');
    expect(paValue.textContent).toBe('0.700');
  });

  it('updates P(B) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    
    pbSlider.value = '0.6';
    pbSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pb')).toBe(0.6);
    
    const pbValue = container.querySelector('[data-testid="pb-slider-value"]');
    expect(pbValue.textContent).toBe('0.600');
  });

  it('updates P(C) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pcSlider = container.querySelector('[data-testid="pc-slider"]');
    
    pcSlider.value = '0.5';
    pcSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pc')).toBe(0.5);
    
    const pcValue = container.querySelector('[data-testid="pc-slider-value"]');
    expect(pcValue.textContent).toBe('0.500');
  });

  it('updates P(A∩B) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pabSlider = container.querySelector('[data-testid="pab-slider"]');
    
    pabSlider.value = '0.2';
    pabSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pab')).toBe(0.2);
    
    const pabValue = container.querySelector('[data-testid="pab-slider-value"]');
    expect(pabValue.textContent).toBe('0.200');
  });

  it('updates P(A∩C) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pacSlider = container.querySelector('[data-testid="pac-slider"]');
    
    pacSlider.value = '0.18';
    pacSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pac')).toBe(0.18);
    
    const pacValue = container.querySelector('[data-testid="pac-slider-value"]');
    expect(pacValue.textContent).toBe('0.180');
  });

  it('updates P(B∩C) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pbcSlider = container.querySelector('[data-testid="pbc-slider"]');
    
    pbcSlider.value = '0.15';
    pbcSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pbc')).toBe(0.15);
    
    const pbcValue = container.querySelector('[data-testid="pbc-slider-value"]');
    expect(pbcValue.textContent).toBe('0.150');
  });

  it('updates P(A∩B∩C) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pabcSlider = container.querySelector('[data-testid="pabc-slider"]');
    
    pabcSlider.value = '0.08';
    pabcSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pabc')).toBe(0.08);
    
    const pabcValue = container.querySelector('[data-testid="pabc-slider-value"]');
    expect(pabcValue.textContent).toBe('0.080');
  });

  // Constraint tests
  it('constrains P(A∩B) when P(A) decreases below P(A∩B)', () => {
    mockModel.attributes.pa = 0.5;
    mockModel.attributes.pab = 0.3;
    
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    
    paSlider.value = '0.2';
    paSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pab')).toBe(0.2);
  });

  it('constrains P(A∩C) when P(A) decreases below P(A∩C)', () => {
    mockModel.attributes.pa = 0.5;
    mockModel.attributes.pac = 0.3;
    
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    
    paSlider.value = '0.2';
    paSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pac')).toBe(0.2);
  });

  it('constrains P(B∩C) when P(B) decreases below P(B∩C)', () => {
    mockModel.attributes.pb = 0.5;
    mockModel.attributes.pbc = 0.3;
    
    render({ model: mockModel, el: container });
    
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    
    pbSlider.value = '0.2';
    pbSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pbc')).toBe(0.2);
  });

  it('constrains P(A∩B∩C) when P(A∩B) decreases', () => {
    mockModel.attributes.pab = 0.3;
    mockModel.attributes.pabc = 0.2;
    
    render({ model: mockModel, el: container });
    
    const pabSlider = container.querySelector('[data-testid="pab-slider"]');
    
    pabSlider.value = '0.1';
    pabSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pabc')).toBe(0.1);
  });

  it('constrains P(A∩B∩C) when P(A∩C) decreases', () => {
    mockModel.attributes.pac = 0.3;
    mockModel.attributes.pabc = 0.2;
    
    render({ model: mockModel, el: container });
    
    const pacSlider = container.querySelector('[data-testid="pac-slider"]');
    
    pacSlider.value = '0.1';
    pacSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pabc')).toBe(0.1);
  });

  it('constrains P(A∩B∩C) when P(B∩C) decreases', () => {
    mockModel.attributes.pbc = 0.3;
    mockModel.attributes.pabc = 0.2;
    
    render({ model: mockModel, el: container });
    
    const pbcSlider = container.querySelector('[data-testid="pbc-slider"]');
    
    pbcSlider.value = '0.1';
    pbcSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pabc')).toBe(0.1);
  });

  // Highlight tests
  it('changes highlight when button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const buttonA = container.querySelector('[data-testid="highlight-A"]');
    buttonA.click();
    
    expect(mockModel.get('highlight')).toBe('A');
  });

  it('highlights set B correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonB = container.querySelector('[data-testid="highlight-B"]');
    buttonB.click();
    
    expect(mockModel.get('highlight')).toBe('B');
  });

  it('highlights set C correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonC = container.querySelector('[data-testid="highlight-C"]');
    buttonC.click();
    
    expect(mockModel.get('highlight')).toBe('C');
  });

  it('highlights A∩B correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonAB = container.querySelector('[data-testid="highlight-AB"]');
    buttonAB.click();
    
    expect(mockModel.get('highlight')).toBe('AB');
  });

  it('highlights A∩C correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonAC = container.querySelector('[data-testid="highlight-AC"]');
    buttonAC.click();
    
    expect(mockModel.get('highlight')).toBe('AC');
  });

  it('highlights B∩C correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonBC = container.querySelector('[data-testid="highlight-BC"]');
    buttonBC.click();
    
    expect(mockModel.get('highlight')).toBe('BC');
  });

  it('highlights A∩B∩C correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonABC = container.querySelector('[data-testid="highlight-ABC"]');
    buttonABC.click();
    
    expect(mockModel.get('highlight')).toBe('ABC');
  });

  it('highlights sample space correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonS = container.querySelector('[data-testid="highlight-S"]');
    buttonS.click();
    
    expect(mockModel.get('highlight')).toBe('S');
  });

  it('renders highlight region', () => {
    render({ model: mockModel, el: container });
    
    const highlightRegion = container.querySelector('[data-testid="highlight-region"]');
    expect(highlightRegion).toBeTruthy();
  });

  // Model persistence tests
  it('persists P(A) from model', () => {
    mockModel.attributes.pa = 0.8;
    
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    expect(paSlider.value).toBe('0.8');
  });

  it('persists P(A∩B∩C) from model', () => {
    mockModel.attributes.pabc = 0.08;
    
    render({ model: mockModel, el: container });
    
    const pabcSlider = container.querySelector('[data-testid="pabc-slider"]');
    expect(pabcSlider.value).toBe('0.08');
  });

  // Edge cases
  it('handles P(A) = 0 edge case', () => {
    const customModel = {
      attributes: { pa: 0, pb: 0.5, pc: 0.5, pab: 0, pac: 0, pbc: 0.2, pabc: 0, highlight: 'B' },
      get(key) { return this.attributes[key]; },
      set(key, value) { this.attributes[key] = value; },
      save_changes() {}
    };
    
    const customContainer = document.createElement('div');
    customContainer.style.width = '800px';
    customContainer.style.height = '900px';
    document.body.appendChild(customContainer);
    
    // Just verify the widget renders without errors when P(A)=0
    expect(() => render({ model: customModel, el: customContainer })).not.toThrow();
    
    const svg = customContainer.querySelector('[data-testid="venn-svg"]');
    expect(svg).toBeTruthy();
    
    document.body.removeChild(customContainer);
  });

  it('handles P(A) = P(B) = P(C) = 1 edge case', () => {
    const customModel = {
      attributes: { pa: 1, pb: 1, pc: 1, pab: 1, pac: 1, pbc: 1, pabc: 1, highlight: 'S' },
      get(key) { return this.attributes[key]; },
      set(key, value) { this.attributes[key] = value; },
      save_changes() {}
    };
    
    const customContainer = document.createElement('div');
    customContainer.style.width = '800px';
    customContainer.style.height = '900px';
    document.body.appendChild(customContainer);
    
    render({ model: customModel, el: customContainer });
    
    const paValue = customContainer.querySelector('[data-testid="pa-slider-value"]');
    expect(paValue.textContent).toBe('1.000');
    
    document.body.removeChild(customContainer);
  });

  it('calculates union probability using inclusion-exclusion', () => {
    render({ model: mockModel, el: container });
    
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    
    // P(A∪B∪C) = P(A) + P(B) + P(C) - P(A∩B) - P(A∩C) - P(B∩C) + P(A∩B∩C)
    const expected = 0.5 + 0.4 + 0.3 - 0.15 - 0.12 - 0.10 + 0.05;
    expect(probDisplay.textContent).toContain(`P(A∪B∪C) = ${expected.toFixed(3)}`);
  });

  // Cleanup test
  it('returns cleanup function', () => {
    const cleanup = render({ model: mockModel, el: container });
    expect(typeof cleanup).toBe('function');
    cleanup();
  });
});
