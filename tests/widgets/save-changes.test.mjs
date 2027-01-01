/**
 * Widgets go on working on a page that can't save. On MyST's pages,
 * model.save_changes throws "not implemented yet", which used to stop a
 * widget between saving a setting and redrawing.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import venn from '../../widgets/venn/widget.mjs';
import venn3 from '../../widgets/venn3/widget.mjs';
import lln from '../../widgets/lln/widget.mjs';
import probCalc from '../../widgets/prob-calc/widget.mjs';
import statsCalc from '../../widgets/stats-calc/widget.mjs';

let container;
let cleanup;
const q = (id) => container.querySelector(`[data-testid="${id}"]`);
const mount = (widget, settings = {}) => {
  const state = { ...settings };
  const model = {
    get: (k) => state[k],
    set: (k, v) => { state[k] = v; },
    save_changes() { throw new Error('MystAnyModel.save_changes not implemented yet.'); },
  };
  cleanup = widget.render({ model, el: container });
};
const change = (node, value) => {
  node.value = String(value);
  node.dispatchEvent(new Event('change'));
};

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
});
afterEach(() => {
  cleanup?.();
  container.remove();
});

describe('On a page whose model cannot save', () => {
  for (const [name, widget] of [['venn', venn], ['venn3', venn3]]) {
    it(`${name} resizes a rectangle when its probability changes`, () => {
      mount(widget);
      const width = () => Number(q('rect-a').querySelector('rect').getAttribute('width'));
      const before = width();
      change(q('pa-input'), 60);
      expect(width()).toBeGreaterThan(before);
      expect(q('rect-a').getAttribute('data-p')).toBe('0.6');
    });
  }

  it('lln redraws when the number of trials changes', () => {
    mount(lln);
    change(q('n-input'), 50);
    expect(q('difference-line').getAttribute('d').split('L')).toHaveLength(50);
  });

  it('prob-calc recalculates when a parameter changes', () => {
    mount(probCalc);
    change(q('param-n'), 10);
    change(q('param-p'), 0.5);
    expect(q('expect-result').textContent).toContain('5');
  });

  it('stats-calc does an operation', () => {
    mount(statsCalc);
    for (const key of ['1', '2', '/', '4', '=']) container.querySelector(`button[data-key="${key}"]`).click();
    expect(q('display').value).toBe('3');
  });
});
