/**
 * Tests for the Venn widget (2-set and 3-set modes).
 */

import { describe, it, test, expect, beforeEach, afterEach } from 'vitest';
import { render } from '../../widgets/venn/widget.mjs';

function makeModel(attributes) {
  return {
    attributes: { ...attributes },
    get(key) {
      return this.attributes[key];
    },
    set(key, value) {
      this.attributes[key] = value;
    },
    save_changes() {},
  };
}

const q = (root, id) => root.querySelector(`[data-testid="${id}"]`);

function setSlider(root, id, value) {
  const slider = q(root, id);
  slider.value = String(value);
  slider.dispatchEvent(new Event('input'));
}

function selectHighlight(root, value) {
  const select = q(root, 'highlight-select');
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

// Parse the "P(X) = 0.123" entries out of the probability display.
function readProbs(root) {
  const text = q(root, 'prob-display').textContent;
  const out = {};
  for (const m of text.matchAll(/P\(([^)]+)\) = (-?[\d.]+)/g)) {
    out[m[1]] = parseFloat(m[2]);
  }
  return out;
}

function circleCenter(root, id) {
  const c = q(root, id);
  return {
    x: parseFloat(c.getAttribute('cx')),
    y: parseFloat(c.getAttribute('cy')),
    r: parseFloat(c.getAttribute('r')),
  };
}

// Area of overlap of two circles with radii r1, r2 and centers d apart.
function lensArea(r1, r2, d) {
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const a2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const k = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  return a1 + a2 - k;
}

// A pointer event at client (x, y); mouse unless pointerType says otherwise.
function pointer(type, x, y, opts = {}) {
  return new PointerEvent(type, {
    clientX: x, clientY: y, bubbles: true, cancelable: true,
    pointerId: 1, pointerType: 'mouse', button: 0, ...opts,
  });
}

// jsdom's getBoundingClientRect returns zeros, so client coords == svg coords.
function drag(root, from, to, opts = {}) {
  const svg = q(root, 'venn-svg');
  svg.dispatchEvent(pointer('pointerdown', from.x, from.y, opts));
  window.dispatchEvent(pointer('pointermove', to.x, to.y, opts));
  window.dispatchEvent(pointer('pointerup', to.x, to.y, opts));
}

const EPS = 1e-3;

let container;
let cleanups;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  cleanups = [];
});

afterEach(() => {
  cleanups.forEach((fn) => fn());
  document.body.innerHTML = '';
  document.documentElement.classList.remove('dark');
});

function mount(model, el = container) {
  const cleanup = render({ model, el });
  if (typeof cleanup === 'function') cleanups.push(cleanup);
  return cleanup;
}

describe('Venn widget, 2 sets', () => {
  let model;

  beforeEach(() => {
    model = makeModel({ sets: 2, pa: 0.4, pb: 0.3, pab: 0.1, highlight: 'AB' });
  });

  it('renders controls, display and SVG', () => {
    mount(model);
    for (const id of ['pa-slider', 'pb-slider', 'pa-slider-value', 'pb-slider-value',
      'highlight-select', 'prob-display', 'svg-container', 'venn-svg']) {
      expect(q(container, id), id).toBeTruthy();
    }
    expect(q(container, 'pc-slider')).toBeNull();
    expect(q(container, 'venn-svg').tagName).toBe('svg');
  });

  it('renders the title only when provided', () => {
    mount(model);
    expect(container.querySelector('h3')).toBeNull();

    const other = document.createElement('div');
    document.body.appendChild(other);
    mount(makeModel({ sets: 2, title: 'My Venn' }), other);
    expect(other.querySelector('h3').textContent).toBe('My Venn');
  });

  it('initializes sliders from model state', () => {
    mount(model);
    expect(q(container, 'pa-slider').value).toBe('0.4');
    expect(q(container, 'pb-slider').value).toBe('0.3');
    expect(q(container, 'pa-slider-value').textContent).toBe('0.400');
    expect(q(container, 'pb-slider-value').textContent).toBe('0.300');
  });

  it('has 0..1 slider ranges with 0.01 step', () => {
    mount(model);
    for (const id of ['pa-slider', 'pb-slider']) {
      const s = q(container, id);
      expect([s.min, s.max, s.step]).toEqual(['0', '1', '0.01']);
    }
  });

  it('displays probabilities and the union by inclusion-exclusion', () => {
    model.attributes = { sets: 2, pa: 0.5, pb: 0.4, pab: 0.2 };
    mount(model);
    const text = q(container, 'prob-display').textContent;
    expect(text).toContain('P(A) = 0.500');
    expect(text).toContain('P(B) = 0.400');
    expect(text).toContain('P(A∩B) = 0.200');
    expect(text).toContain('P(A∪B) = 0.700');
    expect(text).not.toContain('P(C)');
  });

  it('renders circles A and B with labels, and no circle C', () => {
    mount(model);
    expect(q(container, 'circle-a')).toBeTruthy();
    expect(q(container, 'circle-b')).toBeTruthy();
    expect(q(container, 'circle-c')).toBeNull();
    expect(q(container, 'label-a').textContent).toBe('A');
    expect(q(container, 'label-b').textContent).toBe('B');
    expect(q(container, 'label-c')).toBeNull();
  });

  it('circle areas are proportional to P(A) and P(B)', () => {
    mount(model);
    const a = circleCenter(container, 'circle-a');
    const b = circleCenter(container, 'circle-b');
    expect((a.r * a.r) / (b.r * b.r)).toBeCloseTo(0.4 / 0.3, 5);
  });

  it('circles overlap less when P(A∩B) is smaller', () => {
    mount(model);
    const d1 = Math.abs(circleCenter(container, 'circle-a').x - circleCenter(container, 'circle-b').x);

    const other = document.createElement('div');
    document.body.appendChild(other);
    mount(makeModel({ sets: 2, pa: 0.4, pb: 0.3, pab: 0.01 }), other);
    const d2 = Math.abs(circleCenter(other, 'circle-a').x - circleCenter(other, 'circle-b').x);
    expect(d2).toBeGreaterThan(d1);
  });

  it('updates P(A) from its slider', () => {
    mount(model);
    setSlider(container, 'pa-slider', 0.7);
    expect(model.get('pa')).toBe(0.7);
    expect(q(container, 'pa-slider-value').textContent).toBe('0.700');
    expect(q(container, 'prob-display').textContent).toContain('P(A) = 0.700');
  });

  it('updates P(B) from its slider', () => {
    mount(model);
    setSlider(container, 'pb-slider', 0.6);
    expect(model.get('pb')).toBe(0.6);
    expect(q(container, 'pb-slider-value').textContent).toBe('0.600');
    expect(q(container, 'prob-display').textContent).toContain('P(B) = 0.600');
  });

  it('keeps P(A∩B) unchanged when P(A) is re-set to the same value', () => {
    mount(model);
    setSlider(container, 'pa-slider', 0.4);
    expect(model.get('pab')).toBeCloseTo(0.1, 3);
  });

  it('constrains P(A∩B) <= P(A) when P(A) decreases', () => {
    model.attributes = { sets: 2, pa: 0.5, pb: 0.5, pab: 0.3 };
    mount(model);
    setSlider(container, 'pa-slider', 0.2);
    expect(model.get('pab')).toBeLessThanOrEqual(0.2 + EPS);
    expect(readProbs(container)['A∩B']).toBeLessThanOrEqual(0.2 + EPS);
  });

  it('constrains P(A∩B) <= P(B) when P(B) decreases', () => {
    model.attributes = { sets: 2, pa: 0.5, pb: 0.5, pab: 0.3 };
    mount(model);
    setSlider(container, 'pb-slider', 0.1);
    expect(model.get('pab')).toBeLessThanOrEqual(0.1 + EPS);
  });

  it('clamps an initial P(A∩B) larger than min(P(A), P(B))', () => {
    model.attributes = { sets: 2, pa: 0.3, pb: 0.5, pab: 0.4 };
    mount(model);
    expect(q(container, 'prob-display').textContent).toContain('P(A∩B) = 0.300');
  });

  it('displayed union stays consistent after slider changes', () => {
    mount(model);
    setSlider(container, 'pa-slider', 0.55);
    setSlider(container, 'pb-slider', 0.25);
    const p = readProbs(container);
    expect(p['A∪B']).toBeCloseTo(p.A + p.B - p['A∩B'], 2);
  });

  test('respects P(A) = 0 and P(A∩B) = 0 from the model', () => {
    model.attributes = { sets: 2, pa: 0, pb: 0.5, pab: 0 };
    mount(model);
    expect(q(container, 'pa-slider').value).toBe('0');
    expect(q(container, 'prob-display').textContent).toContain('P(A) = 0.000');
    expect(q(container, 'prob-display').textContent).toContain('P(A∩B) = 0.000');
  });

  it('renders without errors for P(B) = 1 and complete overlap', () => {
    model.attributes = { sets: 2, pa: 0.3, pb: 1, pab: 0.3 };
    expect(() => mount(model)).not.toThrow();
    expect(q(container, 'prob-display').textContent).toContain('P(A∩B) = 0.300');
  });

  test('enforces P(A∪B) <= 1', () => {
    model.attributes = { sets: 2, pa: 0.8, pb: 0.8, pab: 0.1 };
    mount(model);
    const p = readProbs(container);
    expect(p['A∩B']).toBeGreaterThanOrEqual(0.6 - EPS);
    expect(p['A∪B']).toBeLessThanOrEqual(1 + EPS);
  });

  describe('highlight', () => {
    const OPTIONS_2 = ['A', 'B', 'Ac', 'Bc', 'AB', 'AorB', 'ABc', 'AcB', 'S', 'empty'];

    it('offers only 2-set options', () => {
      mount(model);
      const values = [...q(container, 'highlight-select').options].map((o) => o.value);
      expect(values).toEqual(OPTIONS_2);
    });

    it('defaults to A∩B when no highlight is set', () => {
      delete model.attributes.highlight;
      mount(model);
      expect(q(container, 'highlight-select').value).toBe('AB');
    });

    it('initializes selection from model', () => {
      model.attributes.highlight = 'AorB';
      mount(model);
      expect(q(container, 'highlight-select').value).toBe('AorB');
    });

    it('updates model highlight on change', () => {
      mount(model);
      selectHighlight(container, 'A');
      expect(model.get('highlight')).toBe('A');
      selectHighlight(container, 'AorB');
      expect(model.get('highlight')).toBe('AorB');
    });

    it.each(OPTIONS_2.filter((o) => o !== 'empty'))('draws a masked region for %s', (opt) => {
      mount(model);
      selectHighlight(container, opt);
      const svg = q(container, 'venn-svg');
      const rects = q(container, 'highlight-region').querySelectorAll('rect');
      expect(rects.length).toBeGreaterThan(0);
      for (const r of rects) {
        const id = r.getAttribute('mask').match(/url\(#(.+)\)/)[1];
        expect(svg.querySelector(`mask[id="${id}"]`)).toBeTruthy();
      }
    });

    it('draws nothing for the empty set', () => {
      mount(model);
      selectHighlight(container, 'empty');
      expect(q(container, 'highlight-region').children.length).toBe(0);
    });
  });

  describe('dragging', () => {
    it('dragging A far from B makes P(A∩B) = 0', () => {
      mount(model);
      const a = circleCenter(container, 'circle-a');
      drag(container, a, { x: a.x - 400, y: a.y });
      expect(model.get('pab')).toBe(0);
      const p = readProbs(container);
      expect(p['A∩B']).toBe(0);
      expect(p['A∪B']).toBeCloseTo(0.7, 3);
      expect(circleCenter(container, 'circle-a').x).toBeCloseTo(a.x - 400, 5);
    });

    it('dragging A onto B makes P(A∩B) = min(P(A), P(B))', () => {
      mount(model);
      const a = circleCenter(container, 'circle-a');
      const b = circleCenter(container, 'circle-b');
      drag(container, a, b);
      expect(model.get('pab')).toBeCloseTo(0.3, 5);
    });

    it('does not move circles after the pointer is released', () => {
      mount(model);
      const a = circleCenter(container, 'circle-a');
      drag(container, a, { x: a.x + 5, y: a.y });
      const after = circleCenter(container, 'circle-a');
      window.dispatchEvent(pointer('pointermove', 0, 0));
      expect(circleCenter(container, 'circle-a')).toEqual(after);
    });

    it('ignores a press outside both circles', () => {
      mount(model);
      const before = model.get('pab');
      drag(container, { x: 1, y: 1 }, { x: 250, y: 250 });
      expect(model.get('pab')).toBe(before);
    });

    it('drags with touch', () => {
      mount(model);
      const a = circleCenter(container, 'circle-a');
      const b = circleCenter(container, 'circle-b');
      drag(container, a, b, { pointerType: 'touch', pointerId: 7 });
      expect(model.get('pab')).toBeCloseTo(0.3, 5);
    });

    it('stops page scrolling only for touches that start on a circle', () => {
      mount(model);
      const svg = q(container, 'venn-svg');
      const a = circleCenter(container, 'circle-a');
      const touchAt = (x, y) => {
        const e = new Event('touchstart', { bubbles: true, cancelable: true });
        e.touches = [{ clientX: x, clientY: y }];
        svg.dispatchEvent(e);
        return e.defaultPrevented;
      };
      expect(touchAt(a.x, a.y)).toBe(true);
      expect(touchAt(1, 1)).toBe(false);
    });

    it('follows only the pointer that started the drag', () => {
      mount(model);
      const svg = q(container, 'venn-svg');
      const a = circleCenter(container, 'circle-a');
      svg.dispatchEvent(pointer('pointerdown', a.x, a.y, { pointerType: 'touch', pointerId: 1 }));
      window.dispatchEvent(pointer('pointermove', a.x + 300, a.y, { pointerType: 'touch', pointerId: 2 }));
      expect(circleCenter(container, 'circle-a').x).toBeCloseTo(a.x, 6);
      window.dispatchEvent(pointer('pointerup', a.x, a.y, { pointerType: 'touch', pointerId: 1 }));
    });

    it('ends a drag on pointercancel', () => {
      mount(model);
      const svg = q(container, 'venn-svg');
      const a = circleCenter(container, 'circle-a');
      svg.dispatchEvent(pointer('pointerdown', a.x, a.y));
      window.dispatchEvent(pointer('pointercancel', a.x, a.y));
      window.dispatchEvent(pointer('pointermove', a.x + 300, a.y));
      expect(circleCenter(container, 'circle-a').x).toBeCloseTo(a.x, 6);
    });

    it('ignores right-button presses', () => {
      mount(model);
      const before = model.get('pab');
      const a = circleCenter(container, 'circle-a');
      const b = circleCenter(container, 'circle-b');
      drag(container, a, b, { button: 2 });
      expect(model.get('pab')).toBe(before);
    });

    it('makes each circle a focusable control and hides the drawing', () => {
      mount(model);
      const svg = q(container, 'venn-svg');
      const circles = svg.querySelectorAll('[tabindex="0"]');
      expect([...circles].map((c) => c.getAttribute('aria-label'))).toEqual(['Circle A', 'Circle B']);
      for (const child of svg.children) {
        if (!child.hasAttribute('tabindex')) expect(child.getAttribute('aria-hidden')).toBe('true');
      }
      expect(svg.getAttribute('aria-label')).toMatch(/Venn diagram of A and B/);
    });

    it('moves the focused circle with the arrow keys and keeps focus on it', () => {
      mount(model);
      const before = model.get('pab');
      const startX = circleCenter(container, 'circle-a').x;
      q(container, 'circle-a').focus();
      const press = (key, shiftKey = false) =>
        document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
      press('ArrowRight');
      expect(circleCenter(container, 'circle-a').x).toBeCloseTo(startX + 4, 6);
      press('ArrowRight', true);
      expect(circleCenter(container, 'circle-a').x).toBeCloseTo(startX + 24, 6);
      expect(document.activeElement).toBe(q(container, 'circle-a'));
      expect(model.get('pab')).toBeGreaterThan(before);
      for (let i = 0; i < 30; i++) press('ArrowLeft', true);
      expect(model.get('pab')).toBe(0);
    });

    it('keeps the dragged geometry when P(A) changes', () => {
      mount(model);
      const a = circleCenter(container, 'circle-a');
      drag(container, a, { x: a.x - 400, y: a.y });
      setSlider(container, 'pa-slider', 0.5);
      expect(model.get('pab')).toBe(0);
    });
  });

  it('stops dragging where the overlap reaches P(A) + P(B) - 1', () => {
    const m = makeModel({ sets: 2, pa: 0.8, pb: 0.7, pab: 0.6 });
    mount(m);
    const a = circleCenter(container, 'circle-a');
    drag(container, a, { x: a.x - 400, y: a.y });

    // The picture's overlap, as a fraction of the area that P = 1 maps to,
    // matches the displayed P(A∩B) instead of falling below it.
    const A = circleCenter(container, 'circle-a');
    const B = circleCenter(container, 'circle-b');
    const C = A.r / Math.sqrt(0.8);
    const drawn = lensArea(A.r, B.r, Math.hypot(A.x - B.x, A.y - B.y)) / (Math.PI * C * C);
    expect(m.get('pab')).toBeCloseTo(0.5, 3);
    expect(drawn).toBeCloseTo(0.5, 2);
  });

  it('moves a growing circle in so the picture keeps the union bound', () => {
    const m = makeModel({ sets: 2, pa: 0.4, pb: 0.3, pab: 0 });
    mount(m);
    setSlider(container, 'pa-slider', 0.9);
    const A = circleCenter(container, 'circle-a');
    const B = circleCenter(container, 'circle-b');
    const C = A.r / Math.sqrt(0.9);
    const drawn = lensArea(A.r, B.r, Math.hypot(A.x - B.x, A.y - B.y)) / (Math.PI * C * C);
    expect(m.get('pab')).toBeCloseTo(0.2, 3);
    expect(drawn).toBeCloseTo(0.2, 2);
  });

  it('returns a cleanup function that removes window listeners', () => {
    const cleanup = render({ model, el: container });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
    const a = circleCenter(container, 'circle-a');
    const before = model.get('pab');
    q(container, 'venn-svg').dispatchEvent(pointer('pointerdown', a.x, a.y));
    window.dispatchEvent(pointer('pointermove', a.x - 400, a.y));
    expect(model.get('pab')).toBe(before);
  });

  it('tracks document dark mode', async () => {
    mount(model);
    const root = container.querySelector('.sg-widget-root');
    expect(root.classList.contains('dark')).toBe(false);
    document.documentElement.classList.add('dark');
    await new Promise((r) => setTimeout(r, 0));
    expect(root.classList.contains('dark')).toBe(true);
    expect(q(container, 'circle-a')).toBeTruthy();
  });

  test('uses unique SVG ids across multiple widget instances', () => {
    mount(model);
    const other = document.createElement('div');
    document.body.appendChild(other);
    mount(makeModel({ sets: 2 }), other);
    const ids = [...document.querySelectorAll('svg [id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Venn widget, 3 sets', () => {
  let model;

  beforeEach(() => {
    model = makeModel({
      sets: 3, pa: 0.5, pb: 0.4, pc: 0.3,
      pab: 0.15, pac: 0.12, pbc: 0.1, pabc: 0.05, highlight: 'ABC',
    });
  });

  it('defaults to 3 sets when sets is not given', () => {
    delete model.attributes.sets;
    mount(model);
    expect(q(container, 'pc-slider')).toBeTruthy();
    expect(q(container, 'circle-c')).toBeTruthy();
  });

  it('renders controls, display, and three circles with labels', () => {
    mount(model);
    for (const id of ['pa-slider', 'pb-slider', 'pc-slider', 'pc-slider-value', 'highlight-select',
      'prob-display', 'svg-container', 'venn-svg', 'circle-a', 'circle-b', 'circle-c']) {
      expect(q(container, id), id).toBeTruthy();
    }
    expect(q(container, 'label-a').textContent).toBe('A');
    expect(q(container, 'label-b').textContent).toBe('B');
    expect(q(container, 'label-c').textContent).toBe('C');
    expect(q(container, 'venn-svg').textContent).toContain('S');
  });

  it('initializes sliders from model state', () => {
    mount(model);
    expect(q(container, 'pa-slider').value).toBe('0.5');
    expect(q(container, 'pb-slider').value).toBe('0.4');
    expect(q(container, 'pc-slider').value).toBe('0.3');
  });

  it('displays all probabilities and the union by inclusion-exclusion', () => {
    mount(model);
    const text = q(container, 'prob-display').textContent;
    expect(text).toContain('P(A) = 0.500');
    expect(text).toContain('P(B) = 0.400');
    expect(text).toContain('P(C) = 0.300');
    expect(text).toContain('P(A∩B) = 0.150');
    expect(text).toContain('P(A∩C) = 0.120');
    expect(text).toContain('P(B∩C) = 0.100');
    expect(text).toContain('P(A∩B∩C) = 0.050');
    const expected = 0.5 + 0.4 + 0.3 - 0.15 - 0.12 - 0.1 + 0.05;
    expect(text).toContain(`P(A∪B∪C) = ${expected.toFixed(3)}`);
  });

  // The probabilities of the eight regions of the diagram.
  function regions(p) {
    return {
      ABC: p['A∩B∩C'],
      ABonly: p['A∩B'] - p['A∩B∩C'],
      AConly: p['A∩C'] - p['A∩B∩C'],
      BConly: p['B∩C'] - p['A∩B∩C'],
      Aonly: p.A - p['A∩B'] - p['A∩C'] + p['A∩B∩C'],
      Bonly: p.B - p['A∩B'] - p['B∩C'] + p['A∩B∩C'],
      Conly: p.C - p['A∩C'] - p['B∩C'] + p['A∩B∩C'],
      none: 1 - p['A∪B∪C'],
    };
  }

  // Every region has probability at least 0 (to display rounding).
  function expectPossible(p) {
    for (const [name, value] of Object.entries(regions(p))) {
      expect(value, name).toBeGreaterThanOrEqual(-0.0025);
    }
  }

  it('raises P(A∩B∩C) when the starting value leaves a region below 0', () => {
    // A only = 0.5 - 0.3 - 0.3 + 0 < 0 unless P(A∩B∩C) >= 0.1
    model.attributes = { sets: 3, pa: 0.5, pb: 0.4, pc: 0.4, pab: 0.3, pac: 0.3, pbc: 0.2, pabc: 0 };
    mount(model);
    const p = readProbs(container);
    expect(p['A∩B∩C']).toBeCloseTo(0.1, 3);
    expectPossible(p);
  });

  it('replaces impossible starting values with ones from the picture', () => {
    // A lies in both B and C, so P(B∩C) must be at least P(A) = 0.2
    model.attributes = { sets: 3, pa: 0.2, pb: 0.4, pc: 0.3, pab: 0.35, pac: 0.25, pbc: 0.1, pabc: 0.2 };
    mount(model);
    const p = readProbs(container);
    expect(p.A).toBeCloseTo(0.2, 3);
    expectPossible(p);
  });

  it('fits three disjoint large sets inside S', () => {
    model.attributes = { sets: 3, pa: 0.5, pb: 0.5, pc: 0.5, pab: 0, pac: 0, pbc: 0, pabc: 0 };
    mount(model);
    const p = readProbs(container);
    expect(p['A∪B∪C']).toBeLessThanOrEqual(1);
    expectPossible(p);
  });

  it('draws the circles together when one grows too large to fit', () => {
    mount(model);
    setSlider(container, 'pc-slider', 0.9);
    const p = readProbs(container);
    expect(p.C).toBeCloseTo(0.9, 3);
    expect(p['A∪B∪C']).toBeLessThanOrEqual(1);
    expectPossible(p);
  });

  it('holds the limit through many small drag steps', () => {
    model.attributes = { sets: 3, pa: 0.5, pb: 0.5, pc: 0.5, pab: 0, pac: 0, pbc: 0, pabc: 0 };
    mount(model);
    const c = circleCenter(container, 'circle-c');
    const svg = q(container, 'venn-svg');
    svg.dispatchEvent(pointer('pointerdown', c.x, c.y));
    for (let i = 1; i <= 60; i++) {
      window.dispatchEvent(pointer('pointermove', c.x + i * 3, c.y + i * 3));
    }
    window.dispatchEvent(pointer('pointerup', c.x + 180, c.y + 180));
    expect(readProbs(container)['A∪B∪C']).toBeLessThanOrEqual(1);
  });

  it('stops a circle moved with the arrow keys when A∪B∪C fills S', () => {
    // C is large enough to reach the limit before the edge of the drawing
    model.attributes = { ...model.attributes, pc: 0.45 };
    mount(model);
    const c = q(container, 'circle-c');
    // Small steps, many of them pressing against the limit
    for (let i = 0; i < 150; i++) {
      c.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    }
    const p = readProbs(container);
    expect(p['A∪B∪C']).toBeCloseTo(1, 2);
    expect(p['A∪B∪C']).toBeLessThanOrEqual(1);
    expectPossible(p);
  });

  it.each([['pa-slider', 'pa', 0.7], ['pb-slider', 'pb', 0.6], ['pc-slider', 'pc', 0.5]])(
    'updates model from %s', (id, key, value) => {
      mount(model);
      setSlider(container, id, value);
      expect(model.get(key)).toBe(value);
      expect(q(container, `${id}-value`).textContent).toBe(value.toFixed(3));
    },
  );

  function expectConsistent(p) {
    expect(p['A∩B']).toBeLessThanOrEqual(Math.min(p.A, p.B) + EPS);
    expect(p['A∩C']).toBeLessThanOrEqual(Math.min(p.A, p.C) + EPS);
    expect(p['B∩C']).toBeLessThanOrEqual(Math.min(p.B, p.C) + EPS);
    expect(p['A∩B∩C']).toBeLessThanOrEqual(Math.min(p['A∩B'], p['A∩C'], p['B∩C']) + EPS);
    expect(p['A∪B∪C']).toBeCloseTo(
      p.A + p.B + p.C - p['A∩B'] - p['A∩C'] - p['B∩C'] + p['A∩B∩C'], 2);
  }

  it('constrains pairwise intersections when P(A) decreases', () => {
    mount(model);
    setSlider(container, 'pa-slider', 0.05);
    expect(model.get('pab')).toBeLessThanOrEqual(0.05 + EPS);
    expect(model.get('pac')).toBeLessThanOrEqual(0.05 + EPS);
    expectConsistent(readProbs(container));
  });

  it('constrains P(B∩C) when P(B) decreases', () => {
    mount(model);
    setSlider(container, 'pb-slider', 0.05);
    expect(model.get('pbc')).toBeLessThanOrEqual(0.05 + EPS);
    expectConsistent(readProbs(container));
  });

  it('constrains P(A∩B∩C) when P(C) decreases', () => {
    mount(model);
    setSlider(container, 'pc-slider', 0.02);
    expect(model.get('pabc')).toBeLessThanOrEqual(0.02 + EPS);
    expectConsistent(readProbs(container));
  });

  test('keeps intersections unchanged when P(A) is re-set to the same value', () => {
    model.attributes = { sets: 3, pa: 0.5, pb: 0.4, pc: 0.3, pab: 0.25, pac: 0.02, pbc: 0.1, pabc: 0.01 };
    mount(model);
    setSlider(container, 'pa-slider', 0.5);
    expect(model.get('pab')).toBeCloseTo(0.25, 2);
    expect(model.get('pac')).toBeCloseTo(0.02, 2);
    expect(model.get('pbc')).toBeCloseTo(0.1, 2);
  });

  test('respects P(A) = 0 from the model', () => {
    model.attributes = { sets: 3, pa: 0, pb: 0.5, pc: 0.5, pab: 0, pac: 0, pbc: 0.2, pabc: 0 };
    mount(model);
    expect(q(container, 'prob-display').textContent).toContain('P(A) = 0.000');
  });

  it('renders all-ones edge case', () => {
    model.attributes = { sets: 3, pa: 1, pb: 1, pc: 1, pab: 1, pac: 1, pbc: 1, pabc: 1, highlight: 'S' };
    expect(() => mount(model)).not.toThrow();
    expect(q(container, 'pa-slider-value').textContent).toBe('1.000');
    expect(q(container, 'prob-display').textContent).toContain('P(A∪B∪C) = 1.000');
  });

  describe('highlight', () => {
    const OPTIONS_3 = ['A', 'B', 'C', 'Ac', 'Bc', 'Cc', 'AB', 'AC', 'BC', 'AorB', 'AorC', 'BorC',
      'ABC', 'AorBorC', 'ABc', 'AcB', 'AcBC', 'AcorBC', 'S', 'empty',
      'PA_B', 'PAc_B', 'PB_A', 'PA_BC', 'PAc_BC', 'PA_BorC'];
    const CONDITIONAL = ['PA_B', 'PAc_B', 'PB_A', 'PA_BC', 'PAc_BC', 'PA_BorC'];

    it('offers all 3-set options', () => {
      mount(model);
      const values = [...q(container, 'highlight-select').options].map((o) => o.value);
      expect(values).toEqual(OPTIONS_3);
    });

    it('defaults to A∩B∩C when no highlight is set', () => {
      delete model.attributes.highlight;
      mount(model);
      expect(q(container, 'highlight-select').value).toBe('ABC');
    });

    it.each(OPTIONS_3.filter((o) => o !== 'empty'))('selects %s and draws a masked region', (opt) => {
      mount(model);
      selectHighlight(container, opt);
      expect(model.get('highlight')).toBe(opt);
      const svg = q(container, 'venn-svg');
      const rects = q(container, 'highlight-region').querySelectorAll(':scope > rect:not([data-hatch])');
      expect(rects.length).toBe(CONDITIONAL.includes(opt) ? 2 : 1);
      // Each region is also hatched, through the same mask
      const hatches = q(container, 'highlight-region').querySelectorAll(':scope > rect[data-hatch]');
      expect([...hatches].map((h) => h.getAttribute('mask'))).toEqual([...rects].map((r) => r.getAttribute('mask')));
      for (const r of rects) {
        const id = r.getAttribute('mask').match(/url\(#(.+)\)/)[1];
        expect(svg.querySelector(`mask[id="${id}"]`)).toBeTruthy();
      }
    });

    it('draws nothing for the empty set', () => {
      mount(model);
      selectHighlight(container, 'empty');
      expect(q(container, 'highlight-region').children.length).toBe(0);
    });
  });

  describe('dragging', () => {
    it('dragging C far away removes its intersections when it fits outside A∪B', () => {
      model.attributes = { ...model.attributes, pc: 0.2 };
      mount(model);
      const c = circleCenter(container, 'circle-c');
      drag(container, c, { x: c.x + 400, y: c.y + 400 });
      expect(model.get('pac')).toBe(0);
      expect(model.get('pbc')).toBe(0);
      expect(model.get('pabc')).toBe(0);
      expectConsistent(readProbs(container));
    });

    it('dragging C away stops when A∪B∪C fills S', () => {
      // P(A∪B) = 0.75, so C (0.3) cannot lie wholly outside it
      mount(model);
      const c = circleCenter(container, 'circle-c');
      drag(container, c, { x: c.x + 400, y: c.y + 400 });
      const p = readProbs(container);
      expect(p['A∪B∪C']).toBeCloseTo(1, 2);
      expect(p['A∩C'] + p['B∩C'] - p['A∩B∩C']).toBeCloseTo(0.05, 2);
      expectPossible(p);
    });

    it('stacking all three circles gives nested intersections', () => {
      mount(model);
      const a = circleCenter(container, 'circle-a');
      const b = circleCenter(container, 'circle-b');
      const c = circleCenter(container, 'circle-c');
      drag(container, b, a);
      drag(container, c, a);
      expect(model.get('pab')).toBeCloseTo(0.4, 5);
      expect(model.get('pac')).toBeCloseTo(0.3, 5);
      expect(model.get('pbc')).toBeCloseTo(0.3, 5);
      expect(model.get('pabc')).toBeCloseTo(0.3, 1);
      expectConsistent(readProbs(container));
    });
  });

  it('returns a cleanup function', () => {
    const cleanup = render({ model, el: container });
    expect(typeof cleanup).toBe('function');
    expect(() => cleanup()).not.toThrow();
  });
});
