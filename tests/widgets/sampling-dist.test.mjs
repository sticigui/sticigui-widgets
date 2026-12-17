/**
 * Tests for Sampling Distribution Widget
 *
 * The widget draws its first chart and stats in a requestAnimationFrame
 * callback, so tests await a frame after render. Controls commit on 'change'
 * (the area inputs on 'input'). Sampling uses a seeded PRNG; the seed is
 * incremented and written back to the model after every click.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/sampling-dist/widget.mjs';

const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));

describe('Sampling Distribution Widget', () => {
  let container;
  let mockModel;

  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const qa = (id) => container.querySelectorAll(`[data-testid="${id}"]`);
  const text = (id) => q(id).textContent;

  const setValue = (id, value, eventType = 'change') => {
    const input = q(id);
    input.value = value;
    input.dispatchEvent(new Event(eventType));
  };

  const setup = async () => {
    const cleanup = render({ model: mockModel, el: container });
    await nextFrame();
    return cleanup;
  };

  beforeEach(() => {
    container = document.createElement('div');
    mockModel = {
      attributes: {
        statistic: 'mean',
        population_type: 'box',
        population_values: [0, 1, 2, 3, 4],
        with_replacement: true,
        sample_size: 25,
        samples_per_click: 1,
        bins: 20,
        lo: null,
        hi: null,
        seed: 42
      },
      get(key) {
        return this.attributes[key];
      },
      set(key, value) {
        this.attributes[key] = value;
      },
      save_changes() {},
      on() {}
    };
  });

  it('renders all controls, stats panels, and the chart', async () => {
    await setup();

    for (const id of [
      'statistic-select', 'population-type-select', 'population-values',
      'replacement-checkbox', 'sample-size-input', 'samples-per-click-input',
      'bins-input', 'sample-button', 'clear-button', 'area-from-input',
      'area-to-input', 'curve-select', 'population-histogram-button',
      'population-stats', 'theoretical-stats', 'empirical-stats', 'area-stats',
      'chart-container'
    ]) {
      expect(q(id), id).toBeTruthy();
    }
    expect(q('chart-container').querySelector('svg')).toBeTruthy();
  });

  it('initializes controls from model state', async () => {
    mockModel.attributes.lo = 1.5;
    mockModel.attributes.hi = 2.5;
    await setup();

    expect(q('statistic-select').value).toBe('mean');
    expect(q('population-type-select').value).toBe('box');
    expect(q('population-values').value).toBe('0, 1, 2, 3, 4');
    expect(q('replacement-checkbox').checked).toBe(true);
    expect(q('sample-size-input').value).toBe('25');
    expect(q('samples-per-click-input').value).toBe('1');
    expect(q('bins-input').value).toBe('20');
    expect(q('area-from-input').value).toBe('1.5');
    expect(q('area-to-input').value).toBe('2.5');
    expect(q('curve-select').value).toBe('Normal Curve');
  });

  it('initializes an area bound of 0 from the model', async () => {
    mockModel.attributes.lo = 0;
    mockModel.attributes.hi = 2;
    await setup();
    expect(q('area-from-input').value).toBe('0');
  });

  it('uses defaults when the model is empty', async () => {
    mockModel.attributes = {};
    await setup();

    expect(q('statistic-select').value).toBe('mean');
    expect(q('population-type-select').value).toBe('box');
    expect(q('population-values').value).toBe('0, 1, 2, 3, 4');
    expect(q('sample-size-input').value).toBe('25');
    expect(q('bins-input').value).toBe('50');
  });

  it('offers the expected statistic and population options', async () => {
    await setup();
    const values = (id) => Array.from(q(id).querySelectorAll('option')).map(o => o.value);

    expect(values('statistic-select')).toEqual(['mean', 'sum', 'variance', 'chi_square']);
    expect(values('population-type-select')).toEqual(['box', 'uniform', 'normal']);
    expect(values('curve-select')).toEqual(['Normal Curve', 'None']);
  });

  it('shows population and theoretical stats for the box', async () => {
    await setup();

    // Box 0..4: mean 2, population SD sqrt(2); SE(mean) = sqrt(2)/5
    expect(text('population-stats')).toContain('Ave: 2.0000');
    expect(text('population-stats')).toContain('SD: 1.4142');
    expect(text('theoretical-stats')).toContain('E(mean): 2.0000');
    expect(text('theoretical-stats')).toContain('SE(mean): 0.2828');
    expect(text('empirical-stats')).toContain('Samples: 0');
  });

  it('draws the population histogram and normal curve before sampling', async () => {
    await setup();

    expect(qa('population-bar').length).toBe(5);
    expect(qa('histogram-bar').length).toBe(0);
    expect(q('normal-curve')).toBeTruthy();
  });

  it('creates histogram bars when a sample is taken', async () => {
    await setup();
    q('sample-button').click();

    expect(qa('histogram-bar').length).toBeGreaterThan(0);
    expect(text('empirical-stats')).toContain('Samples: 1');
  });

  it('accumulates samples across clicks using samples per click', async () => {
    mockModel.attributes.samples_per_click = 5;
    await setup();

    q('sample-button').click();
    expect(text('empirical-stats')).toContain('Samples: 5');
    q('sample-button').click();
    expect(text('empirical-stats')).toContain('Samples: 10');
  });

  it('clears samples and histogram bars', async () => {
    await setup();
    q('sample-button').click();
    expect(qa('histogram-bar').length).toBeGreaterThan(0);

    q('clear-button').click();
    expect(qa('histogram-bar').length).toBe(0);
    expect(text('empirical-stats')).toContain('Samples: 0');
  });

  it('increments the seed on each sample click', async () => {
    await setup();

    q('sample-button').click();
    expect(mockModel.get('seed')).toBe(43);
    q('sample-button').click();
    expect(mockModel.get('seed')).toBe(44);
  });

  it('is deterministic for a given seed', async () => {
    mockModel.attributes.samples_per_click = 20;
    await setup();
    q('sample-button').click();
    const first = text('empirical-stats');

    const other = document.createElement('div');
    const otherModel = { ...mockModel, attributes: { ...mockModel.attributes, seed: 42 } };
    render({ model: otherModel, el: other });
    other.querySelector('[data-testid="sample-button"]').click();

    expect(other.querySelector('[data-testid="empirical-stats"]').textContent).toBe(first);
  });

  it('changes statistic, updates theory, and clears samples', async () => {
    await setup();
    q('sample-button').click();

    setValue('statistic-select', 'sum');

    expect(mockModel.get('statistic')).toBe('sum');
    // E(sum) = 25 * 2, SE(sum) = sqrt(2) * 5
    expect(text('theoretical-stats')).toContain('E(sum): 50.0000');
    expect(text('theoretical-stats')).toContain('SE(sum): 7.0711');
    expect(text('empirical-stats')).toContain('Samples: 0');
  });

  it('shows theory for the variance statistic', async () => {
    mockModel.attributes.statistic = 'variance';
    await setup();

    // E(var) = 2, SE(var) = 2 * sqrt(2 / 24)
    expect(text('theoretical-stats')).toContain('E(variance): 2.0000');
    expect(text('theoretical-stats')).toContain('SE(variance): 0.5774');
  });

  it('shows chi-square theory with k - 1 degrees of freedom', async () => {
    mockModel.attributes.statistic = 'chi_square';
    await setup();
    // 5 categories -> E = 4, SE = sqrt(2 * 4)
    expect(text('theoretical-stats')).toContain('E(chi_square): 4.0000');
    expect(text('theoretical-stats')).toContain('SE(chi_square): 2.8284');
  });

  it('draws chi-square categories by their probabilities', async () => {
    // All probability on the last category: every draw lands there, so the
    // observed counts always equal the expected counts and chi-square is 0.
    mockModel.attributes.statistic = 'chi_square';
    mockModel.attributes.population_values = [0, 0, 0, 0, 1];
    mockModel.attributes.samples_per_click = 20;
    await setup();
    q('sample-button').click();

    expect(text('empirical-stats')).toContain('Mean(vals): 0.0000');
    expect(text('empirical-stats')).toContain('SD(vals): 0.0000');
  });

  it('computes the mean statistic', async () => {
    mockModel.attributes.population_values = [1, 1, 1, 1, 1];
    mockModel.attributes.samples_per_click = 10;
    await setup();
    q('sample-button').click();

    expect(text('empirical-stats')).toContain('Mean(vals): 1.0000');
    expect(text('empirical-stats')).toContain('SD(vals): 0.0000');
    expect(qa('histogram-bar').length).toBeGreaterThan(0);
  });

  it('computes the sum statistic', async () => {
    mockModel.attributes.statistic = 'sum';
    mockModel.attributes.population_values = [1, 1, 1, 1, 1];
    mockModel.attributes.sample_size = 10;
    mockModel.attributes.samples_per_click = 10;
    await setup();
    q('sample-button').click();

    expect(text('empirical-stats')).toContain('Mean(vals): 10.0000');
    expect(text('empirical-stats')).toContain('SD(vals): 0.0000');
  });

  it('computes the variance statistic', async () => {
    mockModel.attributes.statistic = 'variance';
    mockModel.attributes.population_values = [3, 7];
    mockModel.attributes.with_replacement = false;
    mockModel.attributes.sample_size = 2;
    mockModel.attributes.samples_per_click = 5;
    await setup();
    q('sample-button').click();

    // Without replacement a size-2 sample is always {3, 7}: sample variance 8
    expect(text('empirical-stats')).toContain('Mean(vals): 8.0000');
    expect(text('empirical-stats')).toContain('SD(vals): 0.0000');
  });

  it('samples without replacement when unchecked', async () => {
    mockModel.attributes.sample_size = 5;
    mockModel.attributes.samples_per_click = 10;
    await setup();

    const check = q('replacement-checkbox');
    check.checked = false;
    check.dispatchEvent(new Event('change'));
    expect(mockModel.get('with_replacement')).toBe(false);

    q('sample-button').click();
    // Drawing the whole box without replacement always gives mean 2
    expect(text('empirical-stats')).toContain('Mean(vals): 2.0000');
    expect(text('empirical-stats')).toContain('SD(vals): 0.0000');
  });

  it('applies the finite population correction without replacement', async () => {
    mockModel.attributes.with_replacement = false;
    mockModel.attributes.sample_size = 5;
    await setup();
    expect(text('theoretical-stats')).toContain('SE(mean): 0.0000');
  });

  it('shows the box input only for box populations', async () => {
    await setup();
    const group = q('population-values').parentElement;
    expect(group.style.display).toBe('flex');

    setValue('population-type-select', 'uniform');
    expect(group.style.display).toBe('none');

    setValue('population-type-select', 'box');
    expect(group.style.display).toBe('flex');
  });

  it('changes population type and clears samples', async () => {
    await setup();
    q('sample-button').click();

    setValue('population-type-select', 'normal');

    expect(mockModel.get('population_type')).toBe('normal');
    expect(text('empirical-stats')).toContain('Samples: 0');
  });

  it('works with the uniform population', async () => {
    mockModel.attributes.population_type = 'uniform';
    mockModel.attributes.samples_per_click = 10;
    await setup();
    q('sample-button').click();

    expect(text('population-stats')).toContain('Ave: 0.5000');
    expect(text('population-stats')).toContain('SD: 0.2887');
    expect(text('empirical-stats')).toContain('Samples: 10');
    expect(qa('population-bar').length).toBe(50);
  });

  it('works with the normal population', async () => {
    mockModel.attributes.population_type = 'normal';
    mockModel.attributes.samples_per_click = 10;
    await setup();
    q('sample-button').click();

    expect(text('population-stats')).toContain('Ave: 0.0000');
    expect(text('population-stats')).toContain('SD: 1.0000');
    expect(text('theoretical-stats')).toContain('SE(mean): 0.2000');
    expect(text('empirical-stats')).toContain('Samples: 10');
    expect(qa('population-bar').length).toBe(100);
  });

  it('parses comma- and space-separated box values', async () => {
    await setup();

    setValue('population-values', '1,2,3,4,5');
    expect(mockModel.get('population_values')).toEqual([1, 2, 3, 4, 5]);

    setValue('population-values', '1 2 3');
    expect(mockModel.get('population_values')).toEqual([1, 2, 3]);
    expect(text('population-stats')).toContain('Ave: 2.0000');
  });

  it('ignores box input with no numbers', async () => {
    await setup();
    setValue('population-values', 'abc');
    expect(mockModel.get('population_values')).toEqual([0, 1, 2, 3, 4]);
  });

  it('clears samples when box values change', async () => {
    await setup();
    q('sample-button').click();

    setValue('population-values', '10, 20, 30');
    expect(text('empirical-stats')).toContain('Samples: 0');
  });

  it('changes sample size, updates SE, and clears samples', async () => {
    await setup();
    q('sample-button').click();

    setValue('sample-size-input', '50');

    expect(mockModel.get('sample_size')).toBe(50);
    expect(text('theoretical-stats')).toContain('SE(mean): 0.2000');
    expect(text('empirical-stats')).toContain('Samples: 0');
  });

  it('changes samples per click', async () => {
    await setup();
    setValue('samples-per-click-input', '10');
    expect(mockModel.get('samples_per_click')).toBe(10);

    q('sample-button').click();
    expect(text('empirical-stats')).toContain('Samples: 10');
  });

  it('re-bins the histogram when bins change', async () => {
    mockModel.attributes.bins = 50;
    mockModel.attributes.samples_per_click = 200;
    await setup();
    q('sample-button').click();
    const before = qa('histogram-bar').length;

    setValue('bins-input', '5');

    expect(mockModel.get('bins')).toBe(5);
    expect(qa('histogram-bar').length).toBeLessThan(before);
    expect(text('empirical-stats')).toContain('Samples: 200');
  });

  it('hides the normal curve when curve is None', async () => {
    await setup();
    expect(q('normal-curve')).toBeTruthy();

    setValue('curve-select', 'None');
    expect(q('normal-curve')).toBeNull();

    setValue('curve-select', 'Normal Curve');
    expect(q('normal-curve')).toBeTruthy();
  });

  it('toggles the population histogram', async () => {
    await setup();
    const btn = q('population-histogram-button');
    expect(qa('population-bar').length).toBe(5);

    btn.click();
    expect(qa('population-bar').length).toBe(0);
    expect(btn.textContent).toBe('Show Population Histogram');

    btn.click();
    expect(qa('population-bar').length).toBe(5);
    expect(btn.textContent).toBe('No Population Histogram');
  });

  it('reports 0% area when no range is set', async () => {
    await setup();
    expect(text('area-stats')).toContain('Selected area: 0%');
    expect(text('area-stats')).toContain('Normal approx: 0%');
  });

  it('computes the normal approximation for the selected range', async () => {
    await setup();

    // E +/- 1 SE for the mean: 2 +/- 0.28284
    setValue('area-from-input', '1.71716', 'input');
    setValue('area-to-input', '2.28284', 'input');

    expect(mockModel.get('lo')).toBe(1.71716);
    expect(mockModel.get('hi')).toBe(2.28284);
    expect(text('area-stats')).toContain('Normal approx: 68.27%');
  });

  it('highlights bars and reports the selected area', async () => {
    mockModel.attributes.lo = -100;
    mockModel.attributes.hi = 100;
    mockModel.attributes.samples_per_click = 50;
    await setup();
    q('sample-button').click();

    expect(text('area-stats')).toContain('Selected area: 100.00%');
    expect(text('area-stats')).toContain('Normal approx: 100.00%');

    // Narrow the range: some bars highlighted, some not
    setValue('area-from-input', '1.9', 'input');
    setValue('area-to-input', '2.1', 'input');

    const bars = Array.from(qa('histogram-bar'));
    const nonEmpty = bars.filter(b => parseFloat(b.getAttribute('height')) > 0);
    const fills = new Set(nonEmpty.map(b => b.getAttribute('fill')));
    expect(fills.size).toBe(2);

    const pct = parseFloat(text('area-stats').match(/Selected area: ([\d.]+)%/)[1]);
    expect(pct).toBeGreaterThan(0);
    expect(pct).toBeLessThan(100);
  });

  it('returns a cleanup function that empties the element', async () => {
    const cleanup = await setup();
    expect(typeof cleanup).toBe('function');

    cleanup();
    expect(container.innerHTML).toBe('');
  });
});
