/** Axis ticks whose labels don't run into each other. */

// 0.75rem digits are about 7px wide
const DIGIT_WIDTH = 7;
const GAP = 8;

/**
 * About `count` ticks for a horizontal axis, or fewer if their labels,
 * centered under them, wouldn't fit side by side.
 * @param {Function} scale - A d3 linear scale with its range in pixels
 * @param {number} count - How many ticks to ask for when there's room
 * @param {(t: number) => string} label - A tick's label
 * @returns {number[]}
 */
export function ticksThatFit(scale, count, label) {
  const fits = (ticks) => ticks.every((t, i) => i === 0
    || scale(t) - scale(ticks[i - 1]) >= ((label(t).length + label(ticks[i - 1]).length) / 2) * DIGIT_WIDTH + GAP);
  let ticks = scale.ticks(count);
  for (let n = count - 1; n > 0 && !fits(ticks); n--) ticks = scale.ticks(n);
  return ticks;
}
