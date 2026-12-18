/**
 * The fallback colors used when the stylesheet isn't loaded must match the
 * light theme in css/input.css.
 */

import { it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { THEME_FALLBACKS, getCSSVar, addCasing } from '../../src/utils/theme.mjs';

const css = readFileSync(join(process.cwd(), 'css/input.css'), 'utf8');
const start = css.indexOf('.sg-widget-root {');
const block = css.slice(start, css.indexOf('}', start));
const light = Object.fromEntries([...block.matchAll(/(--widget-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));

it('falls back to the light theme from css/input.css', () => {
  expect(THEME_FALLBACKS).toEqual(light);
});

it('returns the fallback when the stylesheet is not loaded', () => {
  expect(getCSSVar('--widget-bar')).toBe(light['--widget-bar']);
  expect(getCSSVar('--widget-no-such-color')).toBe('#000000');
});

it('puts a background-colored casing under a curve', () => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M0 0 L10 10');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('data-testid', 'normal-curve');
  svg.appendChild(path);
  const casing = addCasing(path);
  expect(svg.firstChild).toBe(casing);
  expect(svg.lastChild).toBe(path);
  expect(casing.getAttribute('d')).toBe('M0 0 L10 10');
  expect(casing.style.strokeWidth).toBe('5');
  expect(casing.getAttribute('data-testid')).toBeNull();
  expect(casing.getAttribute('aria-hidden')).toBe('true');
});
