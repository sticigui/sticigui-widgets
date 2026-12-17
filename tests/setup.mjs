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
