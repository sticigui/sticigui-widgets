/**
 * Dark mode for widgets.
 *
 * MyST marks the page theme with a `dark` or `light` class on <html>, and
 * always sets one of them (from the reader's saved choice or their system
 * setting). Pages without either class, such as standalone test pages,
 * follow the system setting.
 *
 * Widgets mirror the result as a `dark` class on their root element, which
 * the CSS uses for both Tailwind `dark:` utilities and the --widget-* color
 * variables.
 */

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Whether the page is in dark mode.
 * @returns {boolean}
 */
export function isDarkMode() {
  const classes = document.documentElement.classList;
  if (classes.contains('dark')) return true;
  if (classes.contains('light')) return false;
  return Boolean(window.matchMedia?.(DARK_QUERY).matches);
}

/**
 * Keep `target`'s `dark` class in step with the page theme.
 *
 * Sets the class immediately, then updates it whenever the <html> class or
 * the system setting changes, calling `onChange` after each actual change
 * (for example, to redraw SVG whose colors were read from CSS variables).
 *
 * @param {HTMLElement} target - the widget's root element
 * @param {Function} [onChange] - called after the theme changes
 * @returns {Function} cleanup that stops listening
 */
export function syncDarkMode(target, onChange) {
  const apply = () => {
    const dark = isDarkMode();
    if (dark === target.classList.contains('dark')) return false;
    target.classList.toggle('dark', dark);
    return true;
  };
  apply();

  const update = () => {
    if (apply() && onChange) onChange();
  };

  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  });

  const media = window.matchMedia?.(DARK_QUERY);
  media?.addEventListener?.('change', update);

  return () => {
    observer.disconnect();
    media?.removeEventListener?.('change', update);
  };
}
