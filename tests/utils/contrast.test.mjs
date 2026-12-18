/**
 * Chart marks must stand out from the background: WCAG 1.4.11 asks for a
 * contrast ratio of at least 3:1 for graphical objects. Checks the theme
 * colors in css/input.css, in both light and dark mode.
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

// Tests run from the repository root
const css = readFileSync(join(process.cwd(), 'css/input.css'), 'utf8');

// The custom properties set in the block that starts with `selector`.
function themeColors(selector) {
  const start = css.indexOf(selector);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/(--widget-[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Marks drawn directly on the chart background
const MARKS = [
  '--widget-data-point',
  '--widget-added-point',
  '--widget-regression-line',
  '--widget-sd-line',
  '--widget-sd-lines',
  '--widget-point-of-averages',
  '--widget-border-dark', // axes, bar outlines, the outline of the graph of averages
  '--widget-chart-line', // normal curves
  '--widget-curve',
  '--widget-bar', // also intervals before the truth is shown
  '--widget-ci-cover',
  '--widget-ci-miss',
  '--widget-venn-c',
  '--widget-venn-hatch',
];

// Bar fills: each bar has a --widget-border-dark outline, so a fill passes if
// it stands out from either the background or that outline.
const BAR_FILLS = [
  '--widget-bar',
  '--widget-bar-highlight',
  '--widget-bar-second',
  '--widget-bar-second-highlight',
];

// Colors that mean different things and sit side by side, so they must
// differ in lightness, not only in hue
const PAIRS = [
  ['--widget-bar', '--widget-bar-highlight'],
  ['--widget-bar', '--widget-bar-second'],
  ['--widget-bar-second', '--widget-bar-second-highlight'],
  ['--widget-bar-highlight', '--widget-bar-second-highlight'],
  ['--widget-ci-cover', '--widget-ci-miss'],
];

describe.each([
  ['light', '.sg-widget-root {'],
  ['dark', '.dark .sg-widget-root'],
])('%s theme', (_, selector) => {
  const colors = themeColors(selector);
  const bg = colors['--widget-bg-primary'];

  it.each(MARKS)('%s has at least 3:1 contrast with the background', (name) => {
    expect(colors[name], `${name} is not set`).toBeDefined();
    expect(contrast(colors[name], bg)).toBeGreaterThanOrEqual(3);
  });

  it.each(BAR_FILLS)('%s stands out from the background or the bar outline', (name) => {
    expect(colors[name], `${name} is not set`).toBeDefined();
    const best = Math.max(contrast(colors[name], bg), contrast(colors[name], colors['--widget-border-dark']));
    expect(best).toBeGreaterThanOrEqual(3);
  });

  it.each(PAIRS)('%s and %s have at least 3:1 contrast with each other', (a, b) => {
    expect(contrast(colors[a], colors[b])).toBeGreaterThanOrEqual(3);
  });

  it('secondary text has at least 4.5:1 contrast with the background', () => {
    expect(contrast(colors['--widget-text-secondary'], bg)).toBeGreaterThanOrEqual(4.5);
  });
});

it('computes contrast as WCAG defines it', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
  expect(contrast('#ff0000', '#ffffff')).toBeCloseTo(4.0, 1);
  expect(contrast('#777777', '#777777')).toBe(1);
});
