import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDialog } from '../../src/utils/dialog.mjs';

describe('openDialog', () => {
  let el;
  let opener;
  let dialog;
  beforeEach(() => {
    el = document.body.appendChild(document.createElement('div'));
    opener = el.appendChild(document.createElement('button'));
    const content = document.createElement('p');
    content.textContent = 'Results';
    openDialog(el, { title: 'Statistics', content, opener, testid: 'stats' });
    dialog = el.querySelector('[data-testid="stats"]');
  });
  afterEach(() => { el.remove(); vi.restoreAllMocks(); });

  it('is a modal dialog, named by its title', () => {
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog.open).toBe(true);
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')).textContent).toBe('Statistics');
    expect(dialog.textContent).toContain('Results');
    // Not show(), which gives no Escape key and doesn't keep the focus
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    openDialog(el, { title: 'Another', content: document.createElement('p'), opener, testid: 'another' });
    expect(showModal).toHaveBeenCalledOnce();
  });

  it.each([
    ['the Close button', () => dialog.querySelector('button').click()],
    ['a click outside the window', () => dialog.click()],
    ['the browser, on Escape', () => dialog.close()],
  ])('when closed by %s, goes away and gives the focus back', (_, close) => {
    dialog.querySelector('button').focus();
    close();
    expect(el.querySelector('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('stays open when its content is clicked', () => {
    dialog.querySelector('p').click();
    expect(el.querySelector('dialog')).toBe(dialog);
  });
});
