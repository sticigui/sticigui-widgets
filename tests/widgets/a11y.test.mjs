/**
 * Accessibility checks that apply to every widget: named controls, charts
 * screen readers can identify, and results that are announced.
 */

import { describe, it, expect, afterEach } from 'vitest';
import { CITIES, GRAVITY } from '../../src/data/datasets.mjs';

const WIDGETS = {
  binhist: { n: 10, p: 0.5, lo: 2.5, hi: 7.5 },
  'confidence-intervals': {},
  correlation: { r: 0.5, n: 30, seed: 1 },
  'distribution-viewer': { distribution: 'normal' },
  histogram: {
    data: CITIES, variable: 'homeless_rate', advanced: true,
    restrictions: [{ variable: 'unemployment_rate', use_min: true, min: 5, use_max: false, max: 15 }],
  },
  lln: { n: 100, p: 0.5 },
  'norm-approx': { data: GRAVITY },
  'prob-calc': {},
  'sampling-dist': {},
  scatterplot: { data: CITIES, show_regression: true },
  'stats-calc': {},
  venn: { highlight: 'AB' },
  venn3: { showConditional: true, highlight: 'P(A|B)' },
};

function mockModel(state) {
  return { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {}, on() {}, off() {} };
}

// The name a screen reader would give a form control (enough for these widgets).
function accessibleName(el) {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria.trim();
  const by = el.getAttribute('aria-labelledby');
  if (by) return by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ').trim();
  if (el.labels?.length) return [...el.labels].map((l) => l.textContent).join(' ').trim();
  if (el.tagName === 'BUTTON') return el.textContent.trim();
  return (el.getAttribute('title') ?? '').trim();
}

const mounted = [];
afterEach(() => {
  for (const { cleanup, el } of mounted.splice(0)) {
    cleanup?.();
    el.remove();
  }
});

async function mount(name) {
  const { default: widget } = await import(`../../widgets/${name}/widget.mjs`);
  const el = document.createElement('div');
  document.body.appendChild(el);
  const cleanup = await widget.render({ model: mockModel({ ...WIDGETS[name] }), el });
  mounted.push({ cleanup, el });
  return el;
}

describe.each(Object.keys(WIDGETS))('%s accessibility', (name) => {
  it('gives every control an accessible name', async () => {
    const el = await mount(name);
    const unnamed = [...el.querySelectorAll('input, select, textarea, button')]
      .filter((c) => !accessibleName(c))
      .map((c) => c.outerHTML.slice(0, 80));
    expect(unnamed).toEqual([]);
  });

  // So that people who speak to their computer can say what they see
  it("starts each button's name with its visible words", async () => {
    const el = await mount(name);
    const check = () => [...el.querySelectorAll('button')]
      .filter((b) => /[a-z]{2}/i.test(b.textContent) && !accessibleName(b).toLowerCase().startsWith(b.textContent.trim().toLowerCase()))
      .map((b) => `${b.textContent.trim()}: ${accessibleName(b)}`);
    expect(check()).toEqual([]);
    // Some buttons change their words when they're used
    for (const b of el.querySelectorAll('button')) {
      if (!b.disabled) b.click();
      expect(check()).toEqual([]);
    }
  });

  it('gives each chart a role and a description', async () => {
    const el = await mount(name);
    for (const svg of el.querySelectorAll('svg')) {
      expect(['img', 'group']).toContain(svg.getAttribute('role'));
      expect(svg.getAttribute('aria-label')?.length).toBeGreaterThan(10);
    }
  });

  it('announces results in a live region', async () => {
    const el = await mount(name);
    expect(el.querySelector('[aria-live="polite"]')).not.toBeNull();
  });

  it('keeps label links working with two copies on the page', async () => {
    const a = await mount(name);
    const b = await mount(name);
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id).filter(Boolean);
    expect(ids.length).toBe(new Set(ids).size);
    for (const label of b.querySelectorAll('label[for]')) {
      expect(b.contains(document.getElementById(label.htmlFor))).toBe(true);
    }
    expect(a).not.toBe(b);
  });
});
