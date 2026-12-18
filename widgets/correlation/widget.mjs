/**
 * Correlation Widget
 *
 * The scatterplot widget with generated points: `n` points whose correlation
 * coefficient is exactly `r`, with controls for both, as SticiGui's
 * correlation tool (a Stici_Scatterplot given r and n). Takes every setting
 * of the scatterplot widget; r defaults to 0.7 and n to 50.
 */

import { render as renderScatterplot } from '../scatterplot/widget.mjs';

const DEFAULTS = { r: 0.7, n: 50 };

export function render({ model, el }) {
  const settings = {
    get: (key) => {
      const v = model.get(key);
      return v === undefined || v === null ? DEFAULTS[key] : v;
    },
    set: (key, value) => model.set(key, value),
    save_changes: () => model.save_changes?.(),
    on: (...args) => model.on?.(...args),
    off: (...args) => model.off?.(...args),
  };
  return renderScatterplot({ model: settings, el });
}

export default { render };
