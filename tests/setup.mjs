/**
 * Test setup file
 * Adds polyfills and mocks for browser APIs not available in jsdom
 */

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  constructor(callback) {
    this.callback = callback;
  }
  observe() {
    // Simulate an immediate callback with a fake entry
    this.callback([{ contentRect: { width: 800, height: 400 } }]);
  }
  unobserve() {}
  disconnect() {}
};

// Mock matchMedia (jsdom doesn't implement it); report light mode by default.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; }
  });
}

// jsdom has <dialog>, but not its methods. Browsers also move focus into it,
// keep it there, and close it on Escape.
HTMLDialogElement.prototype.showModal ??= function showModal() { this.setAttribute('open', ''); };
HTMLDialogElement.prototype.close ??= function close() {
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};
