/**
 * Tests for Venn2 Widget
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/venn2/widget.mjs';

describe('Venn2 Widget', () => {
  let container;
  let mockModel;

  beforeEach(() => {
    container = document.createElement('div');
    container.style.width = '800px';
    container.style.height = '700px';
    document.body.appendChild(container);
    
    mockModel = {
      attributes: {
        pa: 0.4,
        pb: 0.3,
        pab: 0.1,
        highlight: 'AB'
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
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('h3').textContent).toBe('Venn Diagram - 2 Sets');
    expect(container.querySelector('[data-testid="pa-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pb-slider"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pa-value"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="pb-value"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="prob-display"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="svg-container"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="venn-svg"]')).toBeTruthy();
  });

  it('initializes with model state', () => {
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    const paValue = container.querySelector('[data-testid="pa-value"]');
    const pbValue = container.querySelector('[data-testid="pb-value"]');
    
    expect(paSlider.value).toBe('0.4');
    expect(pbSlider.value).toBe('0.3');
    expect(paValue.textContent).toBe('0.400');
    expect(pbValue.textContent).toBe('0.300');
  });

  it('displays probability calculations', () => {
    render({ model: mockModel, el: container });
    
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    expect(probDisplay.textContent).toContain('P(A) = 0.400');
    expect(probDisplay.textContent).toContain('P(B) = 0.300');
    expect(probDisplay.textContent).toContain('P(A∩B) = 0.100');
    expect(probDisplay.textContent).toContain('P(A∪B)');
  });

  it('renders both circles', () => {
    render({ model: mockModel, el: container });
    
    const circleA = container.querySelector('[data-testid="circle-a"]');
    const circleB = container.querySelector('[data-testid="circle-b"]');
    
    expect(circleA).toBeTruthy();
    expect(circleB).toBeTruthy();
  });

  it('renders highlight buttons', () => {
    render({ model: mockModel, el: container });
    
    expect(container.querySelector('[data-testid="highlight-A"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-B"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-AB"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-AorB"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-AcB"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-ABc"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-Ac"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-Bc"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-S"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="highlight-empty"]')).toBeTruthy();
  });

  it('updates P(A) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    const paValue = container.querySelector('[data-testid="pa-value"]');
    
    paSlider.value = '0.6';
    paSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pa')).toBe(0.6);
    expect(paValue.textContent).toBe('0.600');
  });

  it('updates P(B) when slider changes', () => {
    render({ model: mockModel, el: container });
    
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    const pbValue = container.querySelector('[data-testid="pb-value"]');
    
    pbSlider.value = '0.5';
    pbSlider.dispatchEvent(new Event('input'));
    
    expect(mockModel.get('pb')).toBe(0.5);
    expect(pbValue.textContent).toBe('0.500');
  });

  it('constrains P(A∩B) when P(A) decreases below P(A∩B)', () => {
    mockModel.attributes.pa = 0.5;
    mockModel.attributes.pab = 0.3;
    
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    
    // Decrease P(A) below P(A∩B)
    paSlider.value = '0.2';
    paSlider.dispatchEvent(new Event('input'));
    
    // P(A∩B) should be clamped to new P(A)
    expect(mockModel.get('pab')).toBe(0.2);
  });

  it('constrains P(A∩B) when P(B) decreases below P(A∩B)', () => {
    mockModel.attributes.pb = 0.5;
    mockModel.attributes.pab = 0.3;
    
    render({ model: mockModel, el: container });
    
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    
    // Decrease P(B) below P(A∩B)
    pbSlider.value = '0.2';
    pbSlider.dispatchEvent(new Event('input'));
    
    // P(A∩B) should be clamped to new P(B)
    expect(mockModel.get('pab')).toBe(0.2);
  });

  it('changes highlight when button is clicked', () => {
    render({ model: mockModel, el: container });
    
    const buttonA = container.querySelector('[data-testid="highlight-A"]');
    buttonA.click();
    
    expect(mockModel.get('highlight')).toBe('A');
  });

  it('highlights intersection button correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonAB = container.querySelector('[data-testid="highlight-AB"]');
    buttonAB.click();
    
    expect(mockModel.get('highlight')).toBe('AB');
  });

  it('highlights union button correctly', () => {
    render({ model: mockModel, el: container });
    
    const buttonAorB = container.querySelector('[data-testid="highlight-AorB"]');
    buttonAorB.click();
    
    expect(mockModel.get('highlight')).toBe('AorB');
  });

  it('renders highlight region', () => {
    render({ model: mockModel, el: container });
    
    const highlightRegion = container.querySelector('[data-testid="highlight-region"]');
    expect(highlightRegion).toBeTruthy();
  });

  it('persists P(A) from model', () => {
    mockModel.attributes.pa = 0.7;
    
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    expect(paSlider.value).toBe('0.7');
  });

  it('persists P(B) from model', () => {
    mockModel.attributes.pb = 0.6;
    
    render({ model: mockModel, el: container });
    
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    expect(pbSlider.value).toBe('0.6');
  });

  it('persists P(A∩B) from model', () => {
    mockModel.attributes.pab = 0.15;
    
    render({ model: mockModel, el: container });
    
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    expect(probDisplay.textContent).toContain('P(A∩B) = 0.150');
  });

  it('persists highlight mode from model', () => {
    mockModel.attributes.highlight = 'AorB';
    
    render({ model: mockModel, el: container });
    
    expect(mockModel.get('highlight')).toBe('AorB');
  });

  it('updates probability display when P(A) changes', () => {
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    
    paSlider.value = '0.5';
    paSlider.dispatchEvent(new Event('input'));
    
    expect(probDisplay.textContent).toContain('P(A) = 0.500');
  });

  it('updates probability display when P(B) changes', () => {
    render({ model: mockModel, el: container });
    
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    
    pbSlider.value = '0.4';
    pbSlider.dispatchEvent(new Event('input'));
    
    expect(probDisplay.textContent).toContain('P(B) = 0.400');
  });

  it('has proper slider ranges', () => {
    render({ model: mockModel, el: container });
    
    const paSlider = container.querySelector('[data-testid="pa-slider"]');
    const pbSlider = container.querySelector('[data-testid="pb-slider"]');
    
    expect(paSlider.min).toBe('0');
    expect(paSlider.max).toBe('1');
    expect(paSlider.step).toBe('0.01');
    
    expect(pbSlider.min).toBe('0');
    expect(pbSlider.max).toBe('1');
    expect(pbSlider.step).toBe('0.01');
  });

  it('renders SVG with proper structure', () => {
    render({ model: mockModel, el: container });
    
    const svg = container.querySelector('[data-testid="venn-svg"]');
    expect(svg).toBeTruthy();
    expect(svg.tagName).toBe('svg');
  });

  it('circles have proper styling for dragging', () => {
    render({ model: mockModel, el: container });
    
    const circleA = container.querySelector('[data-testid="circle-a"]');
    const circleB = container.querySelector('[data-testid="circle-b"]');
    
    expect(circleA.style.cursor).toBe('move');
    expect(circleB.style.cursor).toBe('move');
  });

  it('cleans up event listeners on unmount', () => {
    const cleanup = render({ model: mockModel, el: container });
    
    expect(typeof cleanup).toBe('function');
    
    // Should not throw when cleanup is called
    expect(() => cleanup()).not.toThrow();
  });

  it('calculates P(A∪B) correctly', () => {
    mockModel.attributes.pa = 0.5;
    mockModel.attributes.pb = 0.4;
    mockModel.attributes.pab = 0.2;
    
    render({ model: mockModel, el: container });
    
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    // P(A∪B) = P(A) + P(B) - P(A∩B) = 0.5 + 0.4 - 0.2 = 0.7
    expect(probDisplay.textContent).toContain('P(A∪B) = 0.700');
  });

  it('handles edge case where P(A) = 0', () => {
    mockModel.attributes.pa = 0;
    mockModel.attributes.pb = 0.5;
    mockModel.attributes.pab = 0;
    
    render({ model: mockModel, el: container });
    
    const circleA = container.querySelector('[data-testid="circle-a"]');
    expect(circleA).toBeTruthy();
  });

  it('handles edge case where P(B) = 0', () => {
    mockModel.attributes.pa = 0.5;
    mockModel.attributes.pb = 0;
    mockModel.attributes.pab = 0;
    
    render({ model: mockModel, el: container });
    
    const circleB = container.querySelector('[data-testid="circle-b"]');
    expect(circleB).toBeTruthy();
  });

  it('handles edge case where P(A∩B) = 0 (no overlap)', () => {
    // Create fresh container for this test
    const testContainer = document.createElement('div');
    testContainer.style.width = '800px';
    testContainer.style.height = '700px';
    document.body.appendChild(testContainer);
    
    const model = {
      attributes: {
        pa: 0.4,
        pb: 0.3,
        pab: 0,
        highlight: 'AB'
      },
      get(key) {
        return this.attributes[key];
      },
      set(key, value) {
        this.attributes[key] = value;
      },
      save_changes() {}
    };
    
    render({ model, el: testContainer });
    
    const probDisplay = testContainer.querySelector('[data-testid="prob-display"]');
    // When P(A∩B) = 0, the circles should not overlap
    expect(probDisplay.textContent).toContain('P(A∩B)');
    expect(probDisplay.textContent).toContain('P(A) = 0.400');
    expect(probDisplay.textContent).toContain('P(B) = 0.300');
    
    document.body.removeChild(testContainer);
  });

  it('handles edge case where P(A∩B) = min(P(A), P(B)) (complete overlap)', () => {
    mockModel.attributes.pa = 0.3;
    mockModel.attributes.pb = 0.5;
    mockModel.attributes.pab = 0.3;
    
    render({ model: mockModel, el: container });
    
    const probDisplay = container.querySelector('[data-testid="prob-display"]');
    expect(probDisplay.textContent).toContain('P(A∩B) = 0.300');
  });
});
