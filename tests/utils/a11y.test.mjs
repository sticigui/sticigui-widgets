/**
 * Tests for the shared accessibility helpers
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { linkLabels, announceChanges, describeChart } from '../../src/utils/a11y.mjs';

function build(html) {
  const root = document.createElement('div');
  root.innerHTML = html;
  document.body.appendChild(root);
  return root;
}

describe('linkLabels', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('links a label to the control that follows it', () => {
    const root = build('<div><label>Size:</label><input type="number"></div>');
    linkLabels(root);
    const input = root.querySelector('input');
    expect(input.labels[0].textContent).toBe('Size:');
  });

  it('finds the control in a following sibling element', () => {
    const root = build('<label>Size:</label><div><span></span><select><option>1</option></select></div>');
    linkLabels(root);
    expect(root.querySelector('select').labels[0].textContent).toBe('Size:');
  });

  it('pairs consecutive label/control pairs in order', () => {
    const root = build('<label>A</label><input id="a"><label>B</label><input id="b">');
    linkLabels(root);
    const [a, b] = root.querySelectorAll('input');
    expect(a.labels[0].textContent).toBe('A');
    expect(b.labels[0].textContent).toBe('B');
  });

  it('does not reach past the next label', () => {
    const root = build('<label>Orphan</label><label>B</label><input>');
    linkLabels(root);
    expect(root.querySelector('input').labels).toHaveLength(1);
    expect(root.querySelector('input').labels[0].textContent).toBe('B');
  });

  it('keeps an existing for= link, looked up inside the root', () => {
    const one = build('<input type="checkbox" id="opt"><label for="opt">Option</label>');
    const two = build('<input type="checkbox" id="opt"><label for="opt">Option</label>');
    linkLabels(one);
    linkLabels(two);
    const c1 = one.querySelector('input');
    const c2 = two.querySelector('input');
    expect(c1.id).not.toBe(c2.id);
    expect(c1.labels[0]).toBe(one.querySelector('label'));
    expect(c2.labels[0]).toBe(two.querySelector('label'));
  });

  it('leaves labels that wrap their control alone', () => {
    const root = build('<label>Wrapped <input></label><input>');
    linkLabels(root);
    const [wrapped, other] = root.querySelectorAll('input');
    expect(wrapped.labels[0].textContent.trim()).toBe('Wrapped');
    expect(other.labels).toHaveLength(0);
  });

  it('can run again after controls are added', () => {
    const root = build('<label>A</label><input>');
    linkLabels(root);
    const firstId = root.querySelector('input').id;
    root.insertAdjacentHTML('beforeend', '<label>B</label><input>');
    linkLabels(root);
    const [a, b] = root.querySelectorAll('input');
    expect(a.id).toBe(firstId);
    expect(b.labels[0].textContent).toBe('B');
  });
});

describe('announceChanges and describeChart', () => {
  it('marks an element as a polite status region', () => {
    const el = document.createElement('div');
    announceChanges(el);
    expect(el.getAttribute('role')).toBe('status');
    expect(el.getAttribute('aria-live')).toBe('polite');
  });

  it('exposes an SVG as an image with the given name', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    describeChart(svg, 'A chart');
    describeChart(svg, 'An updated chart');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('An updated chart');
  });
});
