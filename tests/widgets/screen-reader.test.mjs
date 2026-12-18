/**
 * What a screen reader says for each widget, using Guidepup's Virtual
 * Screen Reader, which derives speech from the accessibility tree the way
 * real screen readers do.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { virtual } from '@guidepup/virtual-screen-reader';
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
  scatterplot: { data: CITIES, include_added_points: true },
  'stats-calc': {},
  venn: { highlight: 'AB' },
  venn3: { showConditional: true, highlight: 'P(A|B)' },
};

// Roles a user operates; each must be announced with a name.
const CONTROL_ROLES = ['button', 'checkbox', 'combobox', 'slider', 'spinbutton', 'textbox', 'movable rectangle'];

const wait = (ms = 50) => new Promise((r) => setTimeout(r, ms));

function mockModel(state) {
  return { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {}, on() {}, off() {} };
}

let cleanup;

async function mount(name, state = WIDGETS[name]) {
  const { default: widget } = await import(`../../widgets/${name}/widget.mjs`);
  const el = document.createElement('div');
  document.body.appendChild(el);
  cleanup = await widget.render({ model: mockModel({ ...state }), el });
  await wait();
  await virtual.start({ container: document.body });
}

// Move through the page until `match` is spoken; returns the phrase.
async function moveTo(match, limit = 400) {
  for (let i = 0; i < limit; i++) {
    const phrase = await virtual.lastSpokenPhrase();
    if (match(phrase)) return phrase;
    if (phrase === 'end of document') break;
    await virtual.next();
  }
  throw new Error('Not reached; spoken so far:\n' + (await virtual.spokenPhraseLog()).join('\n'));
}

// Everything spoken from the top of the page to the end.
async function readAll() {
  await moveTo((p) => p === 'end of document');
  return virtual.spokenPhraseLog();
}

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(async () => {
  await virtual.stop();
  cleanup?.();
  cleanup = null;
});

describe.each(Object.keys(WIDGETS))('%s, read from top to bottom', (name) => {
  it('announces every control with a name', async () => {
    await mount(name);
    const log = await readAll();
    const unnamed = log.filter((phrase) => {
      const [role, label = ''] = phrase.split(', ');
      // A bare number after the role is a value with no name, except on
      // buttons, whose name is their text (the calculator's digit keys)
      return CONTROL_ROLES.includes(role) &&
        (label.trim() === '' || (role !== 'button' && /^-?[\d.]+$/.test(label)));
    });
    expect(unnamed).toEqual([]);
  });

  it('describes its chart and has a status region', async () => {
    await mount(name);
    const log = await readAll();
    if (document.querySelector('svg')) {
      const chart = log.find((p) => /^(image|group), \S/.test(p) && p.length > 40);
      expect(chart, log.join('\n')).toBeDefined();
    }
    expect(log).toContain('status');
  });
});

describe('announcements after changes', () => {
  it('venn: moving a rectangle with the arrow keys announces the new overlap', async () => {
    // A overlaps B by 0.048 of S's width
    await mount('venn', { positions: { A: [0.1, 0], B: [0.6, 0] } });
    const before = Number(document.querySelector('[data-testid="prob-display"]').textContent.match(/P\(AB\): ([\d.]+)/)[1]);
    await moveTo((p) => p === 'movable rectangle, Rectangle A');
    await virtual.clearSpokenPhraseLog();
    await virtual.press('ArrowRight');
    await wait();
    const log = await virtual.spokenPhraseLog();
    const said = log.find((p) => p.startsWith('polite: ') && p.includes('P(AB)'));
    expect(said, log.join('\n')).toBeDefined();
    expect(Number(said.match(/P\(AB\): ([\d.]+)/)[1])).toBeGreaterThan(before);
    expect(document.activeElement.getAttribute('aria-label')).toBe('Rectangle A');
  });

  it('binhist: changing a bound announces the new probability', async () => {
    await mount('binhist');
    await moveTo((p) => p.startsWith('spinbutton, to:'));
    await virtual.act();
    // From 7.5 to 5.5: the area from 2.5 to 5.5 is P(3 ≤ X ≤ 5)
    await virtual.press('Backspace');
    await virtual.press('Backspace');
    await virtual.press('Backspace');
    await virtual.type('5.5');
    // The bounds apply on change, when the user leaves the field
    await virtual.press('Tab');
    await wait();
    const log = await virtual.spokenPhraseLog();
    expect(log.some((p) => p.startsWith('polite: Selected area: 56.84%')), log.join('\n')).toBe(true);
  });

  it('scatterplot: adding a point from the keyboard announces the new statistics', async () => {
    await mount('scatterplot');
    await moveTo((p) => p.startsWith('spinbutton, x:'));
    await virtual.act();
    await virtual.type('10');
    await moveTo((p) => p.startsWith('spinbutton, y:'));
    await virtual.act();
    await virtual.type('20000');
    await virtual.press('Enter');
    await wait();
    const log = await virtual.spokenPhraseLog();
    expect(log.some((p) => /^polite: r = -?\d\.\d\d$/.test(p)), log.join('\n')).toBe(true);
  });

  it('lln: running new trials announces the result', async () => {
    await mount('lln');
    await moveTo((p) => p.startsWith('spinbutton, # Trials'));
    await virtual.act();
    await virtual.press('Backspace');
    await virtual.press('Backspace');
    await virtual.press('Backspace');
    await virtual.type('50');
    // The number applies when the reader leaves the box
    await virtual.press('Tab');
    await wait();
    const log = await virtual.spokenPhraseLog();
    expect(log.some((p) => p.startsWith('polite: After 50 trials')), log.join('\n')).toBe(true);
  });
});
