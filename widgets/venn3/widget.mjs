/**
 * Three-Event Venn Diagram Widget
 *
 * The Venn diagram widget with three events, A, B and C, as SticiGui's
 * Stici_Venn3. Takes every setting of the Venn diagram widget, including
 * the original's showConditional.
 */

import { render as renderVenn } from '../venn/widget.mjs';

const DEFAULTS = { sets: 3 };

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
  return renderVenn({ model: settings, el });
}

export default { render };
