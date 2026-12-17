/**
 * Tests for stats-calc widget
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/stats-calc/widget.mjs';

// Mock model interface
function createMockModel(state = {}) {
  return {
    get(key) {
      return state[key];
    }
  };
}

describe('stats-calc widget', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  test('renders with default state', () => {
    const model = createMockModel({
      title: 'Statistics Calculator',
      display: '0',
      memory: null
    });

    const cleanup = render({ model, el: container });

    // Check title
    const title = container.querySelector('h3');
    expect(title).toBeTruthy();
    expect(title.textContent).toContain('Statistics Calculator');

    // Check display
    const display = container.querySelector('[data-testid="display"]');
    expect(display).toBeTruthy();
    expect(display.textContent).toBe('0');

    cleanup();
  });

  test('performs basic addition', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    // Click 2 + 3 =
    const button2 = container.querySelector('button[aria-label="2"]');
    const buttonPlus = container.querySelector('button[aria-label="+"]');
    const button3 = container.querySelector('button[aria-label="3"]');
    const buttonEquals = container.querySelector('button[aria-label="="]');

    button2.click();
    expect(display.textContent).toBe('2');
    
    buttonPlus.click();
    button3.click();
    expect(display.textContent).toBe('3');
    
    buttonEquals.click();
    expect(display.textContent).toBe('5');

    cleanup();
  });

  test('performs basic subtraction', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    // Click 7 - 2 =
    const button7 = container.querySelector('button[aria-label="7"]');
    const buttonMinus = container.querySelector('button[aria-label="−"]');
    const button2 = container.querySelector('button[aria-label="2"]');
    const buttonEquals = container.querySelector('button[aria-label="="]');

    button7.click();
    buttonMinus.click();
    button2.click();
    buttonEquals.click();
    
    expect(display.textContent).toBe('5');

    cleanup();
  });

  test('performs basic multiplication', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    // Click 3 × 4 =
    const button3 = container.querySelector('button[aria-label="3"]');
    const buttonMult = container.querySelector('button[aria-label="×"]');
    const button4 = container.querySelector('button[aria-label="4"]');
    const buttonEquals = container.querySelector('button[aria-label="="]');

    button3.click();
    buttonMult.click();
    button4.click();
    buttonEquals.click();
    
    expect(display.textContent).toBe('12');

    cleanup();
  });

  test('performs basic division', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    // Click 8 ÷ 2 =
    const button8 = container.querySelector('button[aria-label="8"]');
    const buttonDiv = container.querySelector('button[aria-label="÷"]');
    const button2 = container.querySelector('button[aria-label="2"]');
    const buttonEquals = container.querySelector('button[aria-label="="]');

    button8.click();
    buttonDiv.click();
    button2.click();
    buttonEquals.click();
    
    expect(display.textContent).toBe('4');

    cleanup();
  });

  test('handles decimal input', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button1 = container.querySelector('button[aria-label="1"]');
    const buttonDecimal = container.querySelector('button[aria-label="."]');
    const button5 = container.querySelector('button[aria-label="5"]');

    button1.click();
    buttonDecimal.click();
    button5.click();
    
    expect(display.textContent).toBe('1.5');

    cleanup();
  });

  test('performs square operation', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button5 = container.querySelector('button[aria-label="5"]');
    const buttonSquare = container.querySelector('button[aria-label="x²"]');

    button5.click();
    buttonSquare.click();
    
    expect(display.textContent).toBe('25');

    cleanup();
  });

  test('performs square root operation', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button9 = container.querySelector('button[aria-label="9"]');
    const buttonSqrt = container.querySelector('button[aria-label="√x"]');

    button9.click();
    buttonSqrt.click();
    
    expect(display.textContent).toBe('3');

    cleanup();
  });

  test('performs inverse operation', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button2 = container.querySelector('button[aria-label="2"]');
    const buttonInv = container.querySelector('button[aria-label="1/x"]');

    button2.click();
    buttonInv.click();
    
    expect(parseFloat(display.textContent)).toBeCloseTo(0.5);

    cleanup();
  });

  test('calculates nCk (combinations)', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    // 5 nCk 2 = 10
    const button5 = container.querySelector('button[aria-label="5"]');
    const buttonNCk = container.querySelector('button[aria-label="nCk"]');
    const button2 = container.querySelector('button[aria-label="2"]');
    const buttonEquals = container.querySelector('button[aria-label="="]');

    button5.click();
    buttonNCk.click();
    button2.click();
    buttonEquals.click();
    
    expect(display.textContent).toBe('10');

    cleanup();
  });

  test('calculates nPk (permutations)', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    // 5 nPk 2 = 20
    const button5 = container.querySelector('button[aria-label="5"]');
    const buttonNPk = container.querySelector('button[aria-label="nPk"]');
    const button2 = container.querySelector('button[aria-label="2"]');
    const buttonEquals = container.querySelector('button[aria-label="="]');

    button5.click();
    buttonNPk.click();
    button2.click();
    buttonEquals.click();
    
    expect(display.textContent).toBe('20');

    cleanup();
  });

  test('inserts pi constant', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const buttonPi = container.querySelector('button[aria-label="π"]');
    buttonPi.click();
    
    expect(parseFloat(display.textContent)).toBeCloseTo(Math.PI);

    cleanup();
  });

  test('generates random number', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const buttonRandom = container.querySelector('button[aria-label="U[0,1]"]');
    buttonRandom.click();
    
    const value = parseFloat(display.textContent);
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);

    cleanup();
  });

  test('performs logarithm base 10', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button1 = container.querySelector('button[aria-label="1"]');
    const button0 = container.querySelector('button[aria-label="0"]');
    const buttonLog = container.querySelector('button[aria-label="log"]');

    button1.click();
    button0.click();
    buttonLog.click();
    
    expect(parseFloat(display.textContent)).toBeCloseTo(1);

    cleanup();
  });

  test('performs natural logarithm', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button1 = container.querySelector('button[aria-label="1"]');
    const buttonLn = container.querySelector('button[aria-label="ln"]');

    button1.click();
    buttonLn.click();
    
    expect(parseFloat(display.textContent)).toBeCloseTo(0);

    cleanup();
  });

  test('performs exponential', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button0 = container.querySelector('button[aria-label="0"]');
    const buttonExp = container.querySelector('button[aria-label="eˣ"]');

    button0.click();
    buttonExp.click();
    
    expect(parseFloat(display.textContent)).toBeCloseTo(1);

    cleanup();
  });

  test('clears display', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button5 = container.querySelector('button[aria-label="5"]');
    const buttonClear = container.querySelector('button[aria-label="C"]');

    button5.click();
    expect(display.textContent).toBe('5');
    
    buttonClear.click();
    expect(display.textContent).toBe('0');

    cleanup();
  });

  test('negates number', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    const display = container.querySelector('[data-testid="display"]');
    
    const button5 = container.querySelector('button[aria-label="5"]');
    const buttonNegate = container.querySelector('button[aria-label="±"]');

    button5.click();
    buttonNegate.click();
    
    expect(display.textContent).toBe('-5');

    cleanup();
  });

  test('has all required buttons', () => {
    const model = createMockModel({ display: '0' });
    const cleanup = render({ model, el: container });

    // Basic operations
    expect(container.querySelector('button[aria-label="+"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="−"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="×"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="÷"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="="]')).toBeTruthy();

    // Scientific functions
    expect(container.querySelector('button[aria-label="x²"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="√x"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="1/x"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="log"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="ln"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="eˣ"]')).toBeTruthy();

    // Trig functions
    expect(container.querySelector('button[aria-label="sin"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="cos"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="tan"]')).toBeTruthy();

    // Statistical functions
    expect(container.querySelector('button[aria-label="nCk"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="nPk"]')).toBeTruthy();
    expect(container.querySelector('button[aria-label="U[0,1]"]')).toBeTruthy();

    // Constants
    expect(container.querySelector('button[aria-label="π"]')).toBeTruthy();

    cleanup();
  });
});
