/**
 * Tests for the shared dark-mode helper
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { isDarkMode, syncDarkMode } from '../../src/utils/dark-mode.mjs';

// A controllable prefers-color-scheme media query.
function mockSystemTheme(dark) {
  const listeners = new Set();
  const media = {
    matches: dark,
    addEventListener: (type, fn) => listeners.add(fn),
    removeEventListener: (type, fn) => listeners.delete(fn),
  };
  window.matchMedia = () => media;
  return {
    set(value) {
      media.matches = value;
      listeners.forEach((fn) => fn({ matches: value }));
    },
    listeners,
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('dark-mode helper', () => {
  const html = document.documentElement;
  let originalMatchMedia;

  beforeEach(() => {
    originalMatchMedia = window.matchMedia;
    html.classList.remove('dark', 'light');
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    html.classList.remove('dark', 'light');
  });

  describe('isDarkMode', () => {
    it('is dark when <html> has the dark class', () => {
      mockSystemTheme(false);
      html.classList.add('dark');
      expect(isDarkMode()).toBe(true);
    });

    it('is light when <html> has the light class, even if the system is dark', () => {
      mockSystemTheme(true);
      html.classList.add('light');
      expect(isDarkMode()).toBe(false);
    });

    it('follows the system setting when <html> has neither class', () => {
      mockSystemTheme(true);
      expect(isDarkMode()).toBe(true);
      mockSystemTheme(false);
      expect(isDarkMode()).toBe(false);
    });

    it('is light when matchMedia is unavailable', () => {
      window.matchMedia = undefined;
      expect(isDarkMode()).toBe(false);
    });
  });

  describe('syncDarkMode', () => {
    it('sets the dark class immediately without calling onChange', () => {
      mockSystemTheme(false);
      html.classList.add('dark');
      const target = document.createElement('div');
      const onChange = vi.fn();
      const cleanup = syncDarkMode(target, onChange);

      expect(target.classList.contains('dark')).toBe(true);
      expect(onChange).not.toHaveBeenCalled();
      cleanup();
    });

    it('follows <html> class changes and calls onChange once per change', async () => {
      mockSystemTheme(false);
      html.classList.add('light');
      const target = document.createElement('div');
      const onChange = vi.fn();
      const cleanup = syncDarkMode(target, onChange);

      html.classList.replace('light', 'dark');
      await flush();
      expect(target.classList.contains('dark')).toBe(true);
      expect(onChange).toHaveBeenCalledTimes(1);

      // An unrelated class change does not redraw
      html.classList.add('some-other-class');
      await flush();
      expect(onChange).toHaveBeenCalledTimes(1);
      html.classList.remove('some-other-class');

      html.classList.replace('dark', 'light');
      await flush();
      expect(target.classList.contains('dark')).toBe(false);
      expect(onChange).toHaveBeenCalledTimes(2);
      cleanup();
    });

    it('follows system changes when <html> has no theme class', () => {
      const system = mockSystemTheme(false);
      const target = document.createElement('div');
      const onChange = vi.fn();
      const cleanup = syncDarkMode(target, onChange);
      expect(target.classList.contains('dark')).toBe(false);

      system.set(true);
      expect(target.classList.contains('dark')).toBe(true);
      expect(onChange).toHaveBeenCalledTimes(1);
      cleanup();
    });

    it('keeps other classes on the target', () => {
      mockSystemTheme(false);
      html.classList.add('dark');
      const target = document.createElement('div');
      target.className = 'sg-widget-root host-class';
      const cleanup = syncDarkMode(target);
      expect([...target.classList]).toEqual(['sg-widget-root', 'host-class', 'dark']);
      cleanup();
    });

    it('stops listening after cleanup', async () => {
      const system = mockSystemTheme(false);
      html.classList.add('light');
      const target = document.createElement('div');
      const onChange = vi.fn();
      const cleanup = syncDarkMode(target, onChange);
      cleanup();

      expect(system.listeners.size).toBe(0);
      html.classList.replace('light', 'dark');
      await flush();
      expect(target.classList.contains('dark')).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
    });
  });
});
