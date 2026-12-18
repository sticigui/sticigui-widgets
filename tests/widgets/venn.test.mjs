/**
 * Tests for the Venn diagram widgets, against SticiGui's Stici_Venn and
 * Stici_Venn3 (Java/sticigui.js).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, cells, probability } from '../../widgets/venn/widget.mjs';
import { render as renderVenn3 } from '../../widgets/venn3/widget.mjs';

let container;
let state;
let cleanup;
const q = (id) => container.querySelector(`[data-testid="${id}"]`);
const mount = (settings = {}, renderer = render) => {
  state = { ...settings };
  cleanup = renderer({ model: { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {} }, el: container });
};
const info = () => q('prob-display').textContent;
const shown = (label) => q(`p-${label}`).textContent;
const choose = (label) => {
  const radio = q(`event-${label}`);
  radio.checked = true;
  radio.dispatchEvent(new Event('change'));
};
const setP = (n, v) => {
  const box = q(`p${n}-input`);
  box.value = String(v);
  box.dispatchEvent(new Event('change'));
};
const key = (n, k, shiftKey = false) =>
  q(`rect-${n}`).dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true }));
const pos = (n) => [Number(q(`rect-${n}`).dataset.x), Number(q(`rect-${n}`).dataset.y)];

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
});
afterEach(() => {
  cleanup?.();
  document.body.removeChild(container);
});

describe('areas', () => {
  it('measures events exactly from the rectangles', () => {
    // A: [0, 0.5]², B: [0.25, 0.75]²
    const r = [{ x: 0, y: 0, s: 0.5 }, { x: 0.25, y: 0.25, s: 0.5 }];
    expect(probability(r, (a) => a)).toBeCloseTo(0.25, 12);
    expect(probability(r, (a, b) => a && b)).toBeCloseTo(0.0625, 12);
    expect(probability(r, (a, b) => a || b)).toBeCloseTo(0.4375, 12);
    expect(probability(r, (a) => !a)).toBeCloseTo(0.75, 12);
    expect(cells(r).reduce((s, c) => s + c.w * c.h, 0)).toBeCloseTo(1, 12);
  });

  it('counts disjoint and nested rectangles', () => {
    expect(probability([{ x: 0, y: 0, s: 0.3 }, { x: 0.5, y: 0.5, s: 0.3 }], (a, b) => a && b)).toBe(0);
    expect(probability([{ x: 0, y: 0, s: 0.6 }, { x: 0.1, y: 0.1, s: 0.3 }], (a, b) => a && b)).toBeCloseTo(0.09, 12);
  });
});

describe('Venn diagram, two events (Stici_Venn)', () => {
  it('starts as the original: P(A) 30%, P(B) 20%, overlapping, nothing highlighted', () => {
    mount();
    expect(q('pa-input').value).toBe('30');
    expect(q('pb-input').value).toBe('20');
    expect(q('pc-input')).toBeNull();
    expect(info()).toMatch(/^P\(AB\): \d+\.\d%   P\(A or B\): \d+\.\d%$/);
    const [ab, aOrB] = info().match(/[\d.]+(?=%)/g).map(Number);
    expect(ab).toBeGreaterThan(0);
    expect(ab + aOrB).toBeCloseTo(50, 1);
    expect(q('highlight-region')).toBeNull();
    // The original's ten buttons
    expect([...container.querySelectorAll('input[type=radio]')].map((r) => r.value))
      .toEqual(['A', 'Ac', 'B', 'Bc', 'A or B', 'AB', 'ABc', 'AcB', 'S', '{}']);
  });

  it('sizes each rectangle by its probability, in S\'s proportions', () => {
    mount({ pa: 0.36 });
    const rect = q('rect-a').querySelector('rect');
    const s = q('venn-svg');
    const sw = Number(s.getAttribute('width')) - 8;
    const sh = Number(s.getAttribute('height')) - 8;
    expect(Number(rect.getAttribute('width')) / sw).toBeCloseTo(0.6, 6);
    expect(Number(rect.getAttribute('height')) / sh).toBeCloseTo(0.6, 6);
  });

  it('changes the overlap only by moving the rectangles', () => {
    // A at the left, B at the right: no overlap; then move B onto A
    mount({ pa: 0.25, pb: 0.25, positions: { A: [0, 0], B: [0.5, 0] } });
    expect(info()).toBe('P(AB): 0.0%   P(A or B): 50.0%');
    key('b', 'ArrowLeft', true);
    key('b', 'ArrowLeft', true);
    expect(pos('b')[0]).toBeCloseTo(0.3, 9);
    // Overlap 0.2 wide, 0.5 high
    expect(info()).toBe('P(AB): 10.0%   P(A or B): 40.0%');
    key('b', 'ArrowLeft');
    expect(info()).toBe('P(AB): 10.5%   P(A or B): 39.5%');
    expect(state.positions.B[0]).toBeCloseTo(0.29, 9);
  });

  it('can make A and B independent, as the textbook asks', () => {
    // P(AB) = P(A) P(B) = 6%: A and B share 0.2 of S's width and 0.3 of its height
    const sa = Math.sqrt(0.3);
    mount({ positions: { A: [0, 0], B: [sa - 0.2, sa - 0.3] } });
    expect(info()).toMatch(/^P\(AB\): 6\.0%/);
  });

  it('keeps the rectangles inside S', () => {
    mount({ positions: { A: [0, 0], B: [0.5, 0.5] } });
    key('a', 'ArrowLeft', true);
    key('a', 'ArrowUp', true);
    expect(pos('a')).toEqual([0, 0]);
    for (let i = 0; i < 20; i++) key('b', 'ArrowRight', true);
    expect(pos('b')[0]).toBeCloseTo(1 - Math.sqrt(0.2), 9);
  });

  it('resizes a rectangle when its probability changes, keeping it in S', () => {
    mount({ positions: { A: [0.5, 0.5], B: [0, 0] } });
    setP('a', 81);
    expect(state.pa).toBeCloseTo(0.81, 9);
    expect(pos('a')[0]).toBeCloseTo(0.1, 9);
    expect(Number(q('rect-a').dataset.p)).toBeCloseTo(0.81, 9);
  });

  it('highlights the chosen event', () => {
    mount({ pa: 0.25, pb: 0.25, positions: { A: [0, 0], B: [0.25, 0.25] } });
    choose('AB');
    expect(state.highlight).toBe('AB');
    const region = q('highlight-region');
    const area = [...region.querySelectorAll('rect')].reduce((s, r) => s + r.getAttribute('width') * r.getAttribute('height'), 0);
    const svg = q('venn-svg');
    const total = (svg.getAttribute('width') - 8) * (svg.getAttribute('height') - 8);
    expect(area / total).toBeCloseTo(0.0625, 6);
    choose('{}');
    expect(q('highlight-region').childElementCount).toBe(0);
  });

  it('drags a rectangle with the pointer', () => {
    mount({ pa: 0.25, pb: 0.25, positions: { A: [0, 0], B: [0.5, 0.5] } });
    const svg = q('venn-svg');
    const w = Number(svg.getAttribute('width')) - 8;
    const h = Number(svg.getAttribute('height')) - 8;
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: w + 8, height: h + 8 });
    const at = (u, v) => ({ clientX: 4 + u * w, clientY: 4 + v * h, pointerId: 1, button: 0, pointerType: 'mouse', bubbles: true });
    svg.dispatchEvent(new PointerEvent('pointerdown', at(0.6, 0.6)));
    window.dispatchEvent(new PointerEvent('pointermove', at(0.35, 0.35)));
    window.dispatchEvent(new PointerEvent('pointerup', at(0.35, 0.35)));
    expect(pos('b')[0]).toBeCloseTo(0.25, 6);
    expect(info()).toBe('P(AB): 6.3%   P(A or B): 43.8%');
    // Released: further moves do nothing
    window.dispatchEvent(new PointerEvent('pointermove', at(0.9, 0.9)));
    expect(pos('b')[0]).toBeCloseTo(0.25, 6);
  });

  it('names the rectangles and the buttons for screen readers', () => {
    mount();
    expect(q('rect-a').getAttribute('aria-roledescription')).toBe('movable rectangle');
    expect(q('rect-a').getAttribute('aria-label')).toBe('Rectangle A');
    expect(q('event-ABc').getAttribute('aria-label')).toBe('A B complement');
    expect(q('event-{}').getAttribute('aria-label')).toBe('the empty set');
    expect(q('venn-svg').getAttribute('role')).toBe('group');
  });
});

describe('Venn diagram, three events (Stici_Venn3)', () => {
  it('starts as the original: 30%, 20%, 10%, the twenty events with their probabilities', () => {
    mount({}, renderVenn3);
    expect(['pa', 'pb', 'pc'].map((id) => q(`${id}-input`).value)).toEqual(['30', '20', '10']);
    expect(container.querySelectorAll('input[type=radio]')).toHaveLength(20);
    expect(shown('A')).toBe('(P = 30.0%)');
    expect(shown('Cc')).toBe('(P = 90.0%)');
    expect(shown('S')).toBe('(P = 100.0%)');
    expect(q('event-P(A|B)')).toBeNull();
  });

  it('computes every event right, A or B or C among them', () => {
    // The original subtracted P(BC) twice and never P(AC)
    mount({ sets: 3, pa: 0.25, pb: 0.25, pc: 0.25, positions: { A: [0, 0], B: [0.25, 0], C: [0, 0.25] } });
    const r = [{ x: 0, y: 0, s: 0.5 }, { x: 0.25, y: 0, s: 0.5 }, { x: 0, y: 0.25, s: 0.5 }];
    const P = (test) => `(P = ${(100 * probability(r, test)).toFixed(1)}%)`;
    expect(shown('A or B or C')).toBe(P((a, b, c) => a || b || c));
    expect(shown('A or B or C')).toBe('(P = 50.0%)');
    expect(shown('ABC')).toBe('(P = 6.3%)');
    expect(shown('Ac or BC')).toBe(P((a, b, c) => !a || (b && c)));
    expect(shown('AcBC')).toBe('(P = 0.0%)');
    expect(info()).toBe('P(AB): 12.5%   P(AC): 12.5%   P(BC): 6.3%   P(ABC): 6.3%');
  });

  it('offers the conditional probabilities with showConditional', () => {
    mount({ showConditional: true, positions: { A: [0, 0], B: [0.25, 0], C: [0, 0.25] }, pa: 0.25, pb: 0.25, pc: 0.25 }, renderVenn3);
    expect(container.querySelectorAll('input[type=radio]')).toHaveLength(26);
    expect(shown('P(A|B)')).toBe('(P = 50.0%)');
    expect(shown('P(Ac|B)')).toBe('(P = 50.0%)');
    expect(shown('P(A|BC)')).toBe('(P = 100.0%)');
    expect(shown('P(A|(B or C))')).toBe(`(P = ${(100 * 0.1875 / 0.4375).toFixed(1)}%)`);
    // Highlighting: the event conditioned on, and the part of it wanted
    choose('P(A|B)');
    expect(q('highlight-region').querySelectorAll('rect').length).toBeGreaterThan(1);
  });

  it('says a conditional probability is undefined when its condition has no chance', () => {
    mount({ showConditional: true, positions: { A: [0, 0], B: [0.6, 0], C: [0, 0.6] } }, renderVenn3);
    expect(shown('P(A|BC)')).toBe('(P = undefined)');
  });

  it('hides the probabilities with showProbabilities false', () => {
    mount({ showProbabilities: false }, renderVenn3);
    expect(q('p-A')).toBeNull();
  });
});

describe('cleanup', () => {
  it('stops listening to the window', () => {
    mount({ positions: { A: [0, 0], B: [0.5, 0.5] } });
    const svg = q('venn-svg');
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 300 });
    svg.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, pointerId: 1, button: 0, pointerType: 'mouse' }));
    cleanup();
    cleanup = null;
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 200, clientY: 200, pointerId: 1 }));
    expect(pos('a')).toEqual([0, 0]);
  });
});
