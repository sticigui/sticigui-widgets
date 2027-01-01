/**
 * Statistics Calculator Widget
 *
 * A calculator with the keys statistics needs: combinations, permutations,
 * factorials, powers and roots, logarithms, and random numbers. Follows
 * SticiGui's statCalc: the keys come in rows, each key a label and a kind,
 * and the display can be typed in as well as keyed.
 *
 * To compute x op y, enter x, click the operation, enter y, then click "=".
 * While the calculator waits for y the display shows "?". Clicking another
 * operation instead of "=" applies the first and waits again.
 *
 * Model state:
 * - keys: rows of keys, each [label, kind], kind "num" (types its label),
 *   "una" (acts on the display), "bin" (an operation on two numbers) or
 *   "eq"; null leaves a gap (default the original's 5 by 5 keypad)
 * - digits: the display's width in characters (default 16)
 * - title
 *
 * The original's buttonsPerRow was never read; the rows set the layout.
 *
 * Keys: digits and ".", "+/-", "!", "Sqrt", "x^2", "1/x", "exp(x)",
 * "ln(x)" and "log(x)" (both natural logarithms), "log10(x)", "U[0,1]" and
 * "N(0,1)" (random numbers), "CE" (clears the display), "C" (clears all);
 * "+", "-", "*", "/", "x^y", "log_y(x)" (the logarithm of x to base y),
 * "nCk" and "nPk"; "=".
 */

import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { announceChanges } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, saveChanges } from '../../src/utils/settings.mjs';
import styles from '../../css/sticigui-tailwind.css';

function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

/** The original's default keypad. */
export const DEFAULT_KEYS = [
  [['7', 'num'], ['8', 'num'], ['9', 'num'], ['/', 'bin'], ['nCk', 'bin']],
  [['4', 'num'], ['5', 'num'], ['6', 'num'], ['*', 'bin'], ['nPk', 'bin']],
  [['1', 'num'], ['2', 'num'], ['3', 'num'], ['-', 'bin'], ['!', 'una']],
  [['0', 'num'], ['.', 'num'], ['+/-', 'una'], ['+', 'bin'], ['1/x', 'una']],
  [['=', 'eq'], ['CE', 'una'], ['C', 'una'], ['Sqrt', 'una'], ['x^2', 'una']],
];

/** The original's full keypad, which two textbook pages use. */
export const FULL_KEYS = [
  [['7', 'num'], ['8', 'num'], ['9', 'num'], ['/', 'bin'], ['nCk', 'bin'], ['nPk', 'bin']],
  [['4', 'num'], ['5', 'num'], ['6', 'num'], ['*', 'bin'], ['!', 'una'], ['U[0,1]', 'una']],
  [['1', 'num'], ['2', 'num'], ['3', 'num'], ['-', 'bin'], ['Sqrt', 'una'], ['x^2', 'una']],
  [['0', 'num'], ['.', 'num'], ['+/-', 'una'], ['+', 'bin'], ['1/x', 'una'], ['x^y', 'bin']],
  [['=', 'eq'], ['CE', 'una'], ['C', 'una'], ['exp(x)', 'una'], ['log(x)', 'una'], ['log_y(x)', 'bin']],
];

// What screen readers say for keys whose labels don't read well
const SPOKEN = {
  '/': 'divide', '*': 'times', '-': 'minus', '+': 'plus', '=': 'equals', '.': 'decimal point',
  '+/-': 'change sign', '!': 'factorial', Sqrt: 'square root', 'x^2': 'x squared', '1/x': 'one over x',
  'x^y': 'x to the power y', 'exp(x)': 'e to the power x', 'ln(x)': 'natural log', 'log(x)': 'natural log',
  'log10(x)': 'log base 10', 'log_y(x)': 'log of x to base y', nCk: 'n choose k', nPk: 'permutations of k from n',
  'U[0,1]': 'random number from 0 to 1', 'N(0,1)': 'random standard normal number', CE: 'clear entry', C: 'clear all',
};

/** A key's name for screen readers. It starts with the label if that has letters, so that people who use voice control can say what they see. */
export function keyName(label) {
  const spoken = SPOKEN[label];
  if (!spoken) return label;
  return /[a-z]/i.test(label) ? `${label}, ${spoken}` : spoken;
}

/** n!, for whole numbers n >= 0; NaN otherwise. */
export function factorial(n) {
  if (!Number.isInteger(n) || n < 0) return NaN;
  let f = 1;
  for (let i = 2; i <= n && f !== Infinity; i++) f *= i;
  return f;
}

/** The number of permutations of k of n things; NaN unless 0 <= k <= n are whole. */
export function permutations(n, k) {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || n < 0) return NaN;
  if (k > n) return 0;
  let p = 1;
  for (let i = 0; i < k && p !== Infinity; i++) p *= n - i;
  return p;
}

/** The number of combinations of n things taken k at a time. */
export function combinations(n, k) {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || n < 0) return NaN;
  if (k > n) return 0;
  const j = Math.min(k, n - k);
  let c = 1;
  for (let i = 1; i <= j; i++) c = (c * (n - j + i)) / i;
  // Each step is whole in exact arithmetic; rounding removes drift
  return c < 2 ** 53 ? Math.round(c) : c;
}

/** The result of the operation `op` on x and y. */
export function binary(x, op, y) {
  switch (op) {
    case '+': return x + y;
    case '-': return x - y;
    case '*': return x * y;
    case '/': return x / y;
    // The original's x^y was a bitwise exclusive or
    case 'x^y': return x ** y;
    case 'log_y(x)': return Math.log(x) / Math.log(y);
    case 'nCk': return combinations(x, y);
    case 'nPk': return permutations(x, y);
    default: return NaN;
  }
}

// A standard normal random number, by Box and Muller
function randomNormal() {
  const u = 1 - Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random());
}

/** The result of the one-number key `key` on x. */
export function unary(key, x) {
  switch (key) {
    case '!': return factorial(x);
    case 'Sqrt': return Math.sqrt(x);
    case 'x^2': return x * x;
    case '1/x': return 1 / x;
    case 'exp(x)': return Math.exp(x);
    // The original's log(x) key did nothing; it was meant to be ln(x)
    case 'ln(x)':
    case 'log(x)': return Math.log(x);
    case 'log10(x)': return Math.log10(x);
    default: return NaN;
  }
}

// The number the display shows, as the original read it: anything but
// digits, "e", "." and "-" ignored
function displayed(text) {
  const t = String(text).replace(/[^0-9e.\-]+/gi, '');
  return t === '' ? 0 : Number(t);
}

// Results to 15 significant digits, so 0.0532 * 1000 shows 53.2, not the
// original's 53.199999999999996
const show = (x) => (Number.isFinite(x) ? String(Number(x.toPrecision(15))) : String(x));

export function render({ model, el }) {
  injectStyles(el);
  const title = firstSet(model, ['title']);
  const keysSetting = firstSet(model, ['keys']);
  const keys = Array.isArray(keysSetting) && keysSetting.every(Array.isArray) ? keysSetting : DEFAULT_KEYS;
  const digits = Math.max(4, Math.round(numberSetting(model, ['digits'], 16)));

  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  const cleanupDarkMode = syncDarkMode(el, () => {});

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }

  const calc = document.createElement('div');
  calc.className = 'sg-inline-block';
  el.appendChild(calc);

  // The display, which can be typed in, as in the original
  const display = document.createElement('input');
  display.type = 'text';
  display.value = String(firstSet(model, ['display']) ?? '0');
  display.setAttribute('aria-label', 'Display');
  display.setAttribute('data-testid', 'display');
  display.className = 'sg-block sg-w-full sg-mb-3 sg-px-3 sg-py-2 sg-text-2xl sg-text-right sg-font-mono sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500';
  display.style.minWidth = `${digits}ch`;
  calc.appendChild(display);

  // Results, for screen readers: the display is an input, which they don't
  // announce when it changes
  const said = document.createElement('div');
  said.className = 'sg-sr-only';
  said.setAttribute('data-testid', 'announcement');
  announceChanges(said);
  calc.appendChild(said);

  const columns = Math.max(...keys.map((row) => row.length));
  const grid = document.createElement('div');
  grid.className = 'sg-grid sg-gap-1.5';
  grid.style.gridTemplateColumns = `repeat(${columns}, minmax(3.25rem, 1fr))`;
  calc.appendChild(grid);

  let x = 0;
  let op = null;
  let fresh = false;  // whether the next digit starts a new number

  const setDisplay = (text, announce = false) => {
    display.value = text;
    model.set('display', text);
    saveChanges(model);
    if (announce) said.textContent = text;
  };

  function press(label, kind) {
    const t = displayed(display.value);
    switch (kind) {
      case 'num': {
        // As in the original, leading zeros go, so "0" then "5" gives "5"
        const typed = fresh || display.value === '?' ? '' : display.value.replace(/[^0-9e.\-]+/gi, '').replace(/^0+(?=\d|$)/, '');
        fresh = false;
        if (label === '.' && typed.includes('.')) return;
        setDisplay(label === '.' && typed === '' ? '0.' : typed + label);
        break;
      }
      case 'una':
        if (label === 'C') {
          x = 0;
          op = null;
          fresh = false;
          setDisplay('0', true);
        } else if (label === 'CE') {
          fresh = false;
          setDisplay('0', true);
        } else if (label === '+/-') {
          if (display.value === '?') return;
          const v = display.value.trim();
          setDisplay(v.startsWith('-') ? v.slice(1) : `-${v}`);
        } else {
          const v = label === 'U[0,1]' ? Math.random() : label === 'N(0,1)' ? randomNormal() : unary(label, t);
          fresh = true;
          setDisplay(show(v), true);
        }
        break;
      case 'bin':
        if (op) {
          x = binary(x, op, t);
          setDisplay(show(x), true);
        } else {
          x = t;
          setDisplay('?', true);
        }
        op = label;
        fresh = true;
        break;
      case 'eq':
        if (op) {
          x = binary(x, op, t);
          op = null;
          fresh = true;
          setDisplay(show(x), true);
        }
        break;
      default:
        break;
    }
  }

  for (const row of keys) {
    for (let i = 0; i < columns; i++) {
      const key = row[i];
      if (!Array.isArray(key)) {
        grid.appendChild(document.createElement('span'));
        continue;
      }
      const [label, kind] = key;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.dataset.key = label;
      button.setAttribute('aria-label', keyName(label));
      button.className = 'sg-px-2 sg-py-2.5 sg-text-sm sg-font-medium sg-rounded-md sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-bg-white dark:sg-bg-stone-950 sg-text-slate-900 dark:sg-text-stone-100 hover:sg-bg-slate-100 dark:hover:sg-bg-stone-800 sg-cursor-pointer sg-transition-colors sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500';
      if (kind === 'bin') {
        button.className += ' !sg-bg-blue-600 dark:!sg-bg-blue-700 hover:!sg-bg-blue-700 dark:hover:!sg-bg-blue-600 !sg-border-transparent';
        button.style.color = 'white';
      } else if (kind === 'eq') {
        button.className += ' !sg-bg-rose-700 hover:!sg-bg-rose-800 !sg-border-transparent';
        button.style.color = 'white';
      }
      button.addEventListener('click', () => press(label, kind));
      grid.appendChild(button);
    }
  }

  // After typing in the display, keys add to what was typed
  display.addEventListener('input', () => { fresh = false; });
  // Enter in the display works as "="
  display.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      press('=', 'eq');
    }
  });

  return () => cleanupDarkMode();
}

export default { render };
