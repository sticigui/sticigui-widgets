import { describe, it, expect } from 'vitest';
import { scaleLinear } from 'd3-scale';
import { ticksThatFit } from '../../src/utils/ticks.mjs';

const axis = (domain, width) => scaleLinear().domain(domain).range([60, 60 + width]);

describe('ticksThatFit', () => {
  it('keeps the ticks asked for when there is room', () => {
    const scale = axis([1974, 1994], 600);
    expect(ticksThatFit(scale, 8, String)).toEqual(scale.ticks(8));
  });

  it('spaces years out on a phone', () => {
    expect(ticksThatFit(axis([1974, 1994], 225), 8, String)).toEqual([1975, 1980, 1985, 1990]);
  });

  it('leaves room for the labels at every width', () => {
    for (const domain of [[1974, 1994], [-140, 60], [0, 4500], [0, 1], [0, 1000000]]) {
      for (let width = 120; width <= 800; width += 20) {
        const scale = axis(domain, width);
        const ticks = ticksThatFit(scale, 10, String);
        expect(ticks.length).toBeGreaterThan(0);
        for (let i = 1; i < ticks.length; i++) {
          const half = (t) => (String(t).length * 7) / 2;
          expect(scale(ticks[i]) - half(ticks[i]) - scale(ticks[i - 1]) - half(ticks[i - 1])).toBeGreaterThanOrEqual(8);
        }
      }
    }
  });
});
