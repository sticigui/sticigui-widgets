/**
 * Binomial Histogram Widget
 *
 * The histogram widget with the binomial distribution: the probabilities of
 * 0, 1, ..., n successes in n trials with chance p of success, with controls
 * for n and p, as SticiGui's binomial histogram tool (a Stici_HistHiLite
 * given n and p). Takes every setting of the histogram widget; n defaults to
 * 5 and p to 0.5, as on the original's tool page.
 */

import { render as renderHistogram } from '../histogram/widget.mjs';

const DEFAULTS = { n: 5, p: 0.5 };

export function render({ model, el }) {
  const defaults = DEFAULTS;
  const settings = {
    get: (key) => {
      const v = model.get(key);
      return v === undefined || v === null ? defaults[key] : v;
    },
    set: (key, value) => model.set(key, value),
    save_changes: () => model.save_changes?.(),
    on: (...args) => model.on?.(...args),
    off: (...args) => model.off?.(...args),
  };
  return renderHistogram({ model: settings, el });
}

export default { render };
