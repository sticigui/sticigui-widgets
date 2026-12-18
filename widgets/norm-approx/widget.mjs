/**
 * Normal Approximation Widget
 *
 * The histogram widget showing how well the normal curve approximates a
 * histogram, as SticiGui's normal approximation tool (a Stici_HistHiLite
 * given counts and ends, and the curve's mean and SD). Takes every setting of
 * the histogram widget. Given no data, it shows the original tool page's
 * histogram of 100 values, the normal curve with mean 0 and SD 1, and the
 * area from -2 to 2.
 */

import { render as renderHistogram } from '../histogram/widget.mjs';

// The original tool page (Java/Html/NormApprox.htm)
const TOOL_PAGE = {
  counts: [6, 14, 21, 17, 21, 16, 3, 1, 0, 1],
  ends: [-2.04, -1.45, -0.87, -0.29, 0.3, 0.82, 1.46, 2.05, 2.63, 3.21, 3.8],
  mu: 0,
  sd: 1,
  show_normal: true,
  lo: -2,
  hi: 2,
};
const DATA_KEYS = ['data', 'files', 'counts', 'ends', 'n', 'p'];

export function render({ model, el }) {
  // The tool page's histogram, unless the page gives data of its own
  const own = DATA_KEYS.some((k) => model.get(k) !== undefined && model.get(k) !== null);
  const defaults = own ? { show_normal: true } : TOOL_PAGE;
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
