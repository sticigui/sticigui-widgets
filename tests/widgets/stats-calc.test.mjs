/**
 * Tests for the statistics calculator, against SticiGui's statCalc
 * (Java/sticigui.js).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  render, DEFAULT_KEYS, FULL_KEYS, factorial, combinations, permutations, binary, unary,
} from '../../widgets/stats-calc/widget.mjs';

describe('the arithmetic', () => {
  it('factorials, combinations and permutations', () => {
    expect(factorial(0)).toBe(1);
    expect(factorial(10)).toBe(3628800);
    expect(factorial(171)).toBe(Infinity);
    expect(factorial(2.5)).toBeNaN();
    expect(factorial(-1)).toBeNaN();
    expect(combinations(52, 5)).toBe(2598960);
    expect(combinations(5, 7)).toBe(0);
    expect(combinations(60, 30)).toBe(118264581564861424);
    expect(permutations(10, 3)).toBe(720);
    expect(permutations(4.5, 2)).toBeNaN();
  });

  it('powers and logarithms', () => {
    // The original's x^y was 2 XOR 10 = 8
    expect(binary(2, 'x^y', 10)).toBe(1024);
    expect(binary(8, 'log_y(x)', 2)).toBeCloseTo(3, 12);
    expect(unary('log(x)', Math.E)).toBeCloseTo(1, 12);
    expect(unary('ln(x)', Math.E)).toBeCloseTo(1, 12);
    expect(unary('log10(x)', 1000)).toBeCloseTo(3, 12);
    expect(unary('exp(x)', 0)).toBe(1);
  });
});

describe('Statistics calculator', () => {
  let container;
  let state;
  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const display = () => q('display').value;
  const mount = (settings) => {
    state = { ...settings };
    return render({ model: { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} }, el: container });
  };
  // Press keys by their labels: press('1', '2', '+', '3', '=')
  const press = (...labels) => {
    for (const label of labels) {
      const b = container.querySelector(`button[data-key="${CSS.escape(label)}"]`);
      expect(b, label).not.toBeNull();
      b.click();
    }
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    document.body.removeChild(container);
  });

  it('has the original\'s keypad by default', () => {
    mount({});
    expect([...container.querySelectorAll('button')].map((b) => b.dataset.key)).toEqual(DEFAULT_KEYS.flat().map((k) => k[0]));
    expect(display()).toBe('0');
  });

  it('takes the keys a page gives', () => {
    mount({ keys: FULL_KEYS, buttonsPerRow: 6 });
    expect(container.querySelectorAll('button')).toHaveLength(30);
    press('2', 'x^y', '1', '0', '=');
    expect(display()).toBe('1024');
  });

  it('computes x op y: x, the operation, y, then "="', () => {
    mount({});
    press('1', '2', '/');
    expect(display()).toBe('?');
    press('4', '=');
    expect(display()).toBe('3');
    expect(q('announcement').textContent).toBe('3');
    expect(state.display).toBe('3');
  });

  it('chains operations as the original did', () => {
    mount({});
    press('2', '+', '3', '*');
    expect(display()).toBe('5');
    press('4', '=');
    expect(display()).toBe('20');
  });

  it('starts a new number after a result', () => {
    // The original appended digits to the result
    mount({});
    press('2', '+', '3', '=', '7');
    expect(display()).toBe('7');
  });

  it('combinations, permutations and factorials', () => {
    mount({});
    press('5', '2', 'nCk', '5', '=');
    expect(display()).toBe('2598960');
    press('C', '1', '0', 'nPk', '3', '=');
    expect(display()).toBe('720');
    press('C', '6', '!');
    expect(display()).toBe('720');
  });

  it('decimals, signs, squares, roots and reciprocals', () => {
    mount({});
    press('.', '5');
    expect(display()).toBe('0.5');
    press('1/x');
    expect(display()).toBe('2');
    press('x^2');
    expect(display()).toBe('4');
    press('Sqrt', '+/-');
    expect(display()).toBe('-2');
    press('C', '0', '0', '7');
    expect(display()).toBe('7');
  });

  it('clears the entry, or everything', () => {
    mount({});
    press('9', '-', '4', 'CE', '1', '=');
    expect(display()).toBe('8');
    press('9', '-', 'C', '4', '=');
    expect(display()).toBe('4');
  });

  it('reads numbers typed in the display; Enter is "="', () => {
    mount({});
    const box = q('display');
    box.value = '0.0532';
    box.dispatchEvent(new Event('input'));
    press('*');
    box.value = '1000';
    box.dispatchEvent(new Event('input'));
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(display()).toBe('53.2');
  });

  it('gives a random number between 0 and 1', () => {
    mount({ keys: FULL_KEYS });
    press('U[0,1]');
    const u = Number(display());
    expect(u).toBeGreaterThanOrEqual(0);
    expect(u).toBeLessThan(1);
  });

  it('names every key for screen readers', () => {
    mount({ keys: FULL_KEYS });
    for (const b of container.querySelectorAll('button')) expect(b.getAttribute('aria-label')).toBeTruthy();
    expect(container.querySelector('button[data-key="nCk"]').getAttribute('aria-label')).toBe('nCk, n choose k');
    // The name has the visible label (WCAG 2.5.3), unless that is only a symbol
    for (const b of container.querySelectorAll('button')) if (/[a-z0-9]/i.test(b.textContent)) expect(b.getAttribute('aria-label')).toContain(b.textContent);
    expect(container.querySelector('button[data-key="/"]').getAttribute('aria-label')).toBe('divide');
  });
});
