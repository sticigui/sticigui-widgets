/** Tests for fixed Venn diagrams: the venn widget's read_only mode, and the picture it makes. */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, diagram } from '../../widgets/venn/widget.mjs';
import { render as renderVenn3 } from '../../widgets/venn3/widget.mjs';
import { COLORS } from '../../src/venn/diagram.mjs';

const parse = (svg) => new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
const B = { name: 'B', at: [0.2, 0.2], size: [0.6, 0.7], color: 'blue' };
const overlapping = { name: 'A', at: [0.5, 0.3], size: [0.45, 0.5], color: 'yellow' };
const nested = { name: 'A', at: [0.3, 0.4], size: [0.3, 0.3], color: 'yellow' };
const apart = { name: 'A', at: [0.82, 0.3], size: [0.15, 0.3], color: 'yellow' };
/** Whether a point of the picture is in a set, S being 326 by 218 with a margin of 7. */
const isIn = (c, s) => {
  const [x, y] = [(Number(c.getAttribute('cx')) - 7) / 326, (Number(c.getAttribute('cy')) - 7) / 218];
  return x > s.at[0] && x < s.at[0] + s.size[0] && y > s.at[1] && y < s.at[1] + s.size[1];
};

describe('the picture', () => {
  it('says how the sets lie, from where they are', () => {
    const says = (...sets) => diagram({ sets }).description;
    expect(says(B, nested)).toBe('Venn diagram. Inside the rectangle S are B (blue) and A (yellow). A is entirely inside B.');
    expect(says(nested, B)).toContain('A is entirely inside B.');
    expect(says(B, apart)).toContain('B and A do not overlap.');
    expect(says(B, overlapping)).toContain('B and A partly overlap.');
    expect(says(B, { ...B, name: 'A' })).toContain('B and A are the same.');
  });

  it('leaves out what follows from a set in between', () => {
    const { description } = diagram({ sets: [B, nested, { name: 'C^c', at: [0.4, 0.5], size: 0.1 }] });
    expect(description).toContain('A is entirely inside B. C complement is entirely inside A.');
    expect(description).not.toContain('C complement is entirely inside B');
  });

  it('puts a point in its region, and says which', () => {
    const inBoth = diagram({ sets: [B, overlapping], points: [{ name: 'x', in: ['A', 'B'], label: 'x ∈ A ∩ B' }] });
    const dot = parse(inBoth.svg).querySelector('circle');
    expect([isIn(dot, B), isIn(dot, overlapping)]).toEqual([true, true]);
    expect(inBoth.description).toContain('The point x is in A and B, and is labeled x in A intersect B.');
    const onlyA = diagram({ sets: [B, overlapping], points: [{ name: 'x', in: ['A'], out: ['B'] }] });
    const other = parse(onlyA.svg).querySelector('circle');
    expect([isIn(other, B), isIn(other, overlapping)]).toEqual([false, true]);
    expect(onlyA.description).toContain('The point x is in A and outside B.');
  });

  it('fits a long label in a narrow region', () => {
    const { svg } = diagram({ sets: [B, overlapping], points: [{ name: 'x', in: ['A', 'B'], label: 'x ∈ A ∩ B' }] });
    const label = [...parse(svg).querySelectorAll('text')].at(-1);
    expect(label.textContent).toBe('x ∈ A ∩ B');
    expect(Number(label.getAttribute('font-size'))).toBeLessThan(22);
  });

  it('colors a region and no more', () => {
    const { svg, description } = diagram({ sets: [B, overlapping], regions: [{ in: ['A', 'B'], color: 'green', label: 'A ∩ B' }] });
    const green = [...parse(svg).querySelectorAll(`rect[fill="${COLORS.green}"]`)];
    const area = green.reduce((t, r) => t + r.getAttribute('width') * r.getAttribute('height'), 0);
    expect(area / (326 * 218)).toBeCloseTo(0.3 * 0.5, 3);
    expect(description).toContain('The part in A and B is green and labeled A intersect B.');
  });

  it('raises the c of a complement, and sets letters in italics', () => {
    const { svg } = diagram({ sets: [{ ...B, name: 'A^c' }] });
    const spans = [...[...parse(svg).querySelectorAll('text')].at(-1).querySelectorAll('tspan')];
    expect(spans.map((s) => s.textContent)).toEqual(['A', 'c']);
    expect(Number(spans[1].getAttribute('dy'))).toBeLessThan(0);
    expect(spans[0].getAttribute('font-style')).toBe('italic');
  });

  it('can show S alone, in color, or without its label', () => {
    expect(diagram({ sets: [], color: 'blue' }).description).toBe('Venn diagram: the rectangle S (blue).');
    const { svg, description } = diagram({ sets: [B], universe: '' });
    expect(parse(svg).querySelectorAll('text')).toHaveLength(1);
    expect(description).toBe('Venn diagram. Inside a rectangle is B (blue).');
  });

  it('is well-formed, whatever the labels hold', () => {
    const { svg } = diagram({ sets: [{ ...B, name: '<script>&"' }] });
    expect(parse(svg).querySelector('parsererror, script')).toBeNull();
    expect(parse(svg).getAttribute('aria-label')).toContain('<script>&"');
  });

  it('explains mistakes in its settings', () => {
    expect(() => diagram({ sets: [{ name: 'A' }] })).toThrow(/needs a name/);
    expect(() => diagram({ sets: [{ ...B, at: [0.5, 0.5] }] })).toThrow(/B isn't inside/);
    expect(() => diagram({ sets: [B, B] })).toThrow(/same name/);
    expect(() => diagram({ sets: [{ ...B, color: 'mauve' }] })).toThrow(/no color "mauve"/);
    expect(() => diagram({ sets: [B], points: [{ name: 'x', in: ['Q'] }] })).toThrow(/refers to Q/);
    expect(() => diagram({ sets: [B, apart], points: [{ name: 'x', in: ['A', 'B'] }] })).toThrow(/no room for the point x/);
  });
});

describe('the widget, read-only', () => {
  let container;
  let cleanup;
  const mount = (settings, renderer = render) => {
    cleanup = renderer({ model: { get: (k) => settings[k], set() {}, save_changes() {} }, el: container });
  };
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    cleanup?.();
    container.remove();
  });
  const operable = () => container.querySelectorAll('input, button, select, [tabindex], [role=button], [aria-live]').length;

  it('has nothing to operate, and is one image with a description', () => {
    mount({ read_only: true, sets: [B, nested] });
    expect(operable()).toBe(0);
    const images = container.querySelectorAll('[role=img]');
    expect(images).toHaveLength(1);
    expect(images[0].getAttribute('aria-label')).toContain('A is entirely inside B.');
  });

  it('shows the same picture as diagram()', () => {
    mount({ readOnly: true, sets: [B, nested] });
    const shown = container.querySelector('svg');
    shown.removeAttribute('style');
    const box = document.createElement('div');
    box.innerHTML = diagram({ sets: [B, nested] }).svg;
    expect(shown.innerHTML).toBe(box.firstElementChild.innerHTML);
  });

  it('can show the interactive widget\'s events, with one highlighted', () => {
    mount({ read_only: true, pa: 0.25, pb: 0.25, positions: { A: [0, 0], B: [0.25, 0.25] }, highlight: 'ABc' });
    expect(operable()).toBe(0);
    const svg = container.querySelector('svg');
    expect(svg.getAttribute('aria-label')).toBe('Venn diagram. Inside the rectangle S are A and B. A and B partly overlap. Highlighted: A B complement.');
    const area = [...svg.querySelectorAll(`rect[fill="${COLORS.blue}"]`)].reduce((t, r) => t + r.getAttribute('width') * r.getAttribute('height'), 0);
    expect(area / (326 * 218)).toBeCloseTo(0.25 - 0.0625, 3);
  });

  it('works for three events', () => {
    mount({ read_only: true }, renderVenn3);
    expect(container.querySelector('svg').getAttribute('aria-label')).toContain('Inside the rectangle S are A, B and C.');
  });

  it('shows an author what is wrong', () => {
    mount({ read_only: true, sets: [{ name: 'A' }] });
    expect(container.textContent).toContain('a set needs a name');
  });
});
