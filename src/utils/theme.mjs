/**
 * Theme colors for SVG drawing. The colors themselves are CSS custom
 * properties in css/input.css; widgets read them at draw time so a redraw
 * picks up the light or dark theme.
 */

// The light theme from css/input.css, for when the stylesheet isn't loaded
// (as in the unit tests). tests/utils/theme.test.mjs keeps the two in step.
export const THEME_FALLBACKS = {
  '--widget-text-primary': '#000000',
  '--widget-text-secondary': '#57534e',
  '--widget-bg-primary': '#ffffff',
  '--widget-bg-secondary': '#f5f5f4',
  '--widget-border-light': '#d6d3d1',
  '--widget-border-dark': '#44403c',
  '--widget-chart-line': '#dc2626',
  '--widget-bar': '#2563eb',
  '--widget-bar-highlight': '#fde047',
  '--widget-bar-second': '#86efac',
  '--widget-bar-second-highlight': '#c026d3',
  '--widget-curve': '#1e40af',
  '--widget-ci-cover': '#16a34a',
  '--widget-ci-miss': '#4a044e',
  '--widget-venn-c': '#b45309',
  '--widget-venn-hatch': '#b45309',
  '--widget-data-point': '#0284c7',
  '--widget-added-point': '#15803d',
  '--widget-regression-line': '#15803d',
  '--widget-sd-line': '#c026d3',
  '--widget-sd-lines': '#44403c',
  '--widget-point-of-averages': '#dc2626',
};

/**
 * The value of a theme color as seen from `rootElement` (default: the first
 * widget root on the page).
 * @param {string} name - Custom property name, e.g. '--widget-bar'
 * @param {Element} [rootElement]
 * @returns {string}
 */
export function getCSSVar(name, rootElement) {
  const root = rootElement || document.querySelector('.sg-widget-root') || document.documentElement;
  const val = getComputedStyle(root).getPropertyValue(name).trim();
  return val || THEME_FALLBACKS[name] || '#000000';
}

/**
 * Put a background-colored casing under a curve drawn over bars, so the curve
 * stays visible whatever fill it crosses: the casing gives it an edge with the
 * same contrast as the curve has against the background.
 * @param {SVGElement} path - The curve, already in the document
 * @param {Element} [rootElement] - Where to read the background color from
 * @returns {SVGElement} The casing
 */
export function addCasing(path, rootElement) {
  const casing = path.cloneNode();
  const width = parseFloat(path.style.strokeWidth || path.getAttribute('stroke-width') || '1');
  casing.removeAttribute('data-testid');
  casing.setAttribute('aria-hidden', 'true');
  casing.style.stroke = getCSSVar('--widget-bg-primary', rootElement);
  casing.style.strokeWidth = String(width + 3);
  path.parentNode.insertBefore(casing, path);
  return casing;
}
