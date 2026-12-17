/**
 * Tests for binhist widget: rendering basics and dark-mode sync
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import widget from '../../widgets/binhist/widget.mjs';

const { render } = widget;
const flush = () => new Promise((r) => setTimeout(r, 0));

function createMockModel(state = {}) {
  return {
    get: (key) => state[key],
    set: (key, value) => { state[key] = value; },
    save_changes() {},
  };
}

describe('binhist widget', () => {
  const html = document.documentElement;
  let el;
  let cleanup;

  beforeEach(() => {
    html.classList.remove('dark', 'light');
    el = document.createElement('div');
    document.body.appendChild(el);
  });

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    el.remove();
    html.classList.remove('dark', 'light');
  });

  it('shows P(lo ≤ X ≤ hi) for the model state', () => {
    cleanup = render({ model: createMockModel({ n: 10, p: 0.5, lo: 3, hi: 7 }), el });
    expect(el.textContent).toContain('P(3 ≤ X ≤ 7) = 0.890625');
  });

  it('starts dark on an already-dark page', () => {
    html.classList.add('dark');
    cleanup = render({ model: createMockModel({ n: 10, p: 0.5 }), el });
    expect(el.querySelector('.sg-widget-root').classList.contains('dark')).toBe(true);
  });

  it('follows page theme changes until cleanup', async () => {
    html.classList.add('light');
    cleanup = render({ model: createMockModel({ n: 10, p: 0.5 }), el });
    const root = el.querySelector('.sg-widget-root');
    expect(root.classList.contains('dark')).toBe(false);

    html.classList.replace('light', 'dark');
    await flush();
    expect(root.classList.contains('dark')).toBe(true);

    cleanup();
    cleanup = null;
    html.classList.replace('dark', 'light');
    await flush();
    expect(root.classList.contains('dark')).toBe(true);
  });
});
