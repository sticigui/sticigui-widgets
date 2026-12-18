/**
 * Tests for the Confidence Intervals widget
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '../../widgets/confidence-intervals/widget.mjs';

describe('Confidence Intervals widget', () => {
  let container;

  function mount(attributes = {}) {
    const model = {
      attributes: { population: 'normal', n: 30, samples_per_click: 20, seed: 42, ...attributes },
      get(key) { return this.attributes[key]; },
      set(key, value) { this.attributes[key] = value; },
      save_changes() {},
    };
    container = document.createElement('div');
    document.body.appendChild(container);
    const cleanup = render({ model, el: container });
    return { model, cleanup };
  }

  const q = (id) => container.querySelector(`[data-testid="${id}"]`);
  const qa = (id) => container.querySelectorAll(`[data-testid="${id}"]`);
  const summary = () => q('coverage-summary').textContent;
  const take = (times = 1) => { for (let i = 0; i < times; i++) q('sample-button').click(); };

  function change(id, value, event = 'change') {
    const el = q(id);
    if (el.type === 'checkbox') el.checked = value; else el.value = value;
    el.dispatchEvent(new Event(event, { bubbles: true }));
  }

  // { covering, total } from "k of N cover (p%)"
  function coverage() {
    const m = summary().match(/(\d+) of (\d+) cover/);
    return m ? { covering: Number(m[1]), total: Number(m[2]), rate: m[1] / m[2] } : null;
  }

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  describe('controls', () => {
    it('renders the controls with the model state', () => {
      mount({ title: 'Confidence Intervals', factor: 2, se: 'estimated' });
      expect(container.querySelector('h3').textContent).toBe('Confidence Intervals');
      expect(q('population-select').value).toBe('normal');
      expect(q('n-input').value).toBe('30');
      expect(q('samples-per-click-input').value).toBe('20');
      expect(q('factor-input').value).toBe('2');
      expect(q('se-select').value).toBe('estimated');
      expect(q('interval-formula').textContent).toBe('Each interval: sample mean ± 2 × estimated SE');
    });

    it('starts like the original: a box of 0 to 4, the true SE and 1 SE', () => {
      mount({ population: undefined });
      expect(q('population-select').value).toBe('box');
      expect(q('box-input').value).toBe('0, 1, 2, 3, 4');
      expect(q('se-select').value).toBe('true');
      expect(q('factor-input').value).toBe('1');
      expect(summary()).toBe('Samples: 0 | Ave(Box): 2.000 | SD(Box): 1.414');
    });

    it('turns a confidence level into the matching number of SEs', () => {
      mount({ confidence: 0.95 });
      expect(q('factor-input').value).toBe('1.96');
    });

    it('shows the box only for box populations', () => {
      mount();
      expect(q('box-input').closest('div').style.display).toBe('none');
      change('population-select', 'box');
      expect(q('box-input').closest('div').style.display).toBe('');
    });

    it('lets the reader change replacement only when the author allows it', () => {
      mount({ population: 'box' });
      expect(q('replace-checkbox').disabled).toBe(true);
      document.body.innerHTML = '';
      mount({ population: 'box', replace_control: true });
      expect(q('replace-checkbox').disabled).toBe(false);
      change('population-select', 'normal');
      expect(q('replace-checkbox').disabled).toBe(true);
      expect(q('replace-checkbox').checked).toBe(true);
    });

    it('offers only the populations and SE choices the author lists', () => {
      mount({ sources: ['normal'], se_choices: ['true', 'estimated'] });
      expect(q('population-select').closest('div').style.display).toBe('none');
      expect([...q('se-select').options].map((o) => o.value)).toEqual(['true', 'estimated']);
    });

    it('offers the bound on the SE for any box of 0s and 1s', () => {
      // The original offered it for a "0-1 Box" source only
      mount({ population: '0-1 box', box: '0 1 1 0', se: 'bound' });
      const bound = () => [...q('se-select').options].find((o) => o.value === 'bound');
      expect(bound().disabled).toBe(false);
      change('population-select', 'box');
      expect(bound().disabled).toBe(false);
      expect(q('se-select').value).toBe('bound');
      change('box-input', '0, 1, 2');
      expect(bound().disabled).toBe(true);
      expect(q('se-select').value).toBe('estimated');
      change('population-select', 'normal');
      expect(bound().disabled).toBe(true);
    });

    it('uses the bound, 0.5/√n, for the intervals', () => {
      // The original's misspelled test fell back to the estimated SE
      const { model } = mount({ population: '0-1 box', box: '0 0 0 1', se: 'bound', n: 25, samples_per_click: 1 });
      take();
      const bar = q('ci-bar');
      expect(Number(bar.dataset.hi) - Number(bar.dataset.lo)).toBeCloseTo(2 * 0.5 / 5, 9);
      expect(model.attributes.se).toBe('bound');
    });

    it('rounds a 0-1 box to 0s and 1s', () => {
      mount({ population: '0-1 box', box: '0.2, 0.7, 1, 3' });
      expect(q('box-input').value).toBe('0, 1, 1, 1');
      expect(summary()).toContain('Ave(Box): 0.750');
    });

    it('rejects a box with no numbers', () => {
      mount({ population: 'box' });
      change('box-input', 'a, b');
      expect(q('box-input').getAttribute('aria-invalid')).toBe('true');
      expect(summary()).toContain('Ave(Box): 2.000');
    });
  });

  describe('sampling', () => {
    it('takes samples_per_click samples per click and accumulates them', () => {
      mount();
      take(2);
      expect(qa('ci-bar').length).toBe(40);
      expect(summary()).toMatch(/^Samples: 40 \|/);
    });

    it('stops at 1000 samples, as the original does', () => {
      mount({ samples_per_click: 300 });
      take(4);
      expect(qa('ci-bar').length).toBe(1000);
      expect(summary()).toContain('limit of 1000 samples reached');
    });

    it('increments the seed on each click', () => {
      const { model } = mount();
      take(2);
      expect(model.get('seed')).toBe(44);
    });

    it('clears the samples when the sample size, population or box changes', () => {
      mount();
      take();
      change('n-input', '10');
      expect(qa('ci-bar').length).toBe(0);
      take();
      change('population-select', 'box');
      expect(qa('ci-bar').length).toBe(0);
      take();
      change('box-input', '1 2 3');
      expect(qa('ci-bar').length).toBe(0);
    });

    it('limits the sample size to the box without replacement', () => {
      mount({ population: 'box', box: '1 2 3 4 5', replace: false, n: 30 });
      expect(q('n-input').value).toBe('5');
    });

    it('clear removes all intervals', () => {
      mount();
      take();
      q('clear-button').click();
      expect(qa('ci-bar').length).toBe(0);
      expect(summary()).toMatch(/^Samples: 0 \|/);
    });
  });

  describe('coverage', () => {
    it('covers about 95% with the true SE and 1.96 SEs', () => {
      mount({ se: 'true', factor: 1.96, n: 10, samples_per_click: 1000 });
      take();
      expect(coverage().total).toBe(1000);
      expect(coverage().rate).toBeGreaterThan(0.93);
      expect(coverage().rate).toBeLessThan(0.97);
    });

    it('covers about 95% for the uniform population with the true SE', () => {
      // SD(Box) = √(1/12); the original's 1/12 would cover only about 40%
      mount({ population: 'uniform', se: 'true', factor: 1.96, n: 10, samples_per_click: 1000 });
      expect(summary()).toContain('SD(Box): 0.289');
      take();
      expect(coverage().rate).toBeGreaterThan(0.93);
      expect(coverage().rate).toBeLessThan(0.97);
    });

    it('covers much less with the estimated SE from samples of 2', () => {
      // P(|t with 1 df| ≤ 1.96) ≈ 0.70
      mount({ se: 'estimated', factor: 1.96, n: 2, samples_per_click: 1000 });
      take();
      expect(coverage().rate).toBeGreaterThan(0.65);
      expect(coverage().rate).toBeLessThan(0.75);
    });

    it('covers at least 95% with the bound on the SE for a 0-1 box', () => {
      // The bound 0.5 is at least SD(Box), so the intervals are at least as wide
      mount({ population: '0-1 box', box: '1 0 0 0 0 0 0 0 0 0', se: 'bound', factor: 1.96, n: 50, samples_per_click: 1000 });
      take();
      expect(coverage().rate).toBeGreaterThan(0.96);
    });

    it('applies the finite population correction without replacement', () => {
      // 8 of the tickets 1..10 leave out two, a and b, so the sample mean is
      // 5.5 + (11 − a − b)/8. The corrected true SE is 0.479, so an interval
      // of 1 SE covers when |a + b − 11| ≤ 3: 27 of the 45 pairs, 60%.
      // Uncorrected (SE 1.016), every interval would cover.
      mount({ population: 'box', box: '1 2 3 4 5 6 7 8 9 10', replace: false, n: 8, se: 'true', factor: 1, samples_per_click: 1000 });
      take();
      expect(coverage().rate).toBeGreaterThan(0.55);
      expect(coverage().rate).toBeLessThan(0.65);
    });

    it('recolors the intervals when the number of SEs or the SE choice changes', () => {
      mount({ se: 'true', factor: 1.96, n: 10, samples_per_click: 200 });
      take();
      const at196 = coverage().covering;
      change('factor-input', '0', 'input');
      expect(coverage()).toEqual({ covering: 0, total: 200, rate: 0 });
      expect(qa('ci-bar').length).toBe(200);
      change('factor-input', '1.96', 'input');
      expect(coverage().covering).toBe(at196);
      change('se-select', 'estimated');
      expect(coverage().total).toBe(200);
      expect(q('interval-formula').textContent).toBe('Each interval: sample mean ± 1.96 × estimated SE');
    });

    it('marks each bar as covering or missing', () => {
      mount({ se: 'true', factor: 1, samples_per_click: 100 });
      take();
      const bars = [...qa('ci-bar')];
      const covering = bars.filter((b) => b.dataset.covers === 'true').length;
      expect(covering).toBe(coverage().covering);
      expect(covering).toBeGreaterThan(0);
      expect(covering).toBeLessThan(100);
    });
  });

  describe('Hide Box', () => {
    it('replaces the box with a hidden random box', () => {
      mount({ population: 'normal' });
      take();
      q('truth-button').click();
      expect(q('population-select').value).toBe('box');
      expect(q('box-input').value).toBe('Contents hidden');
      expect(q('box-input').readOnly).toBe(true);
      expect(q('truth-button').textContent).toBe('Show Box');
      expect(qa('ci-bar').length).toBe(0);
    });

    it('hides everything that reveals the true mean', () => {
      mount();
      q('truth-button').click();
      take();
      expect(summary()).toBe('Samples: 20');
      expect(q('true-mean-line')).toBeNull();
      expect([...qa('ci-bar')].every((b) => b.dataset.covers === undefined)).toBe(true);
      const description = container.querySelector('svg').getAttribute('aria-label');
      expect(description).toContain('hidden box');
      expect(description).not.toMatch(/cover/);
    });

    it('Show Box reveals the box, its average and the coverage', () => {
      mount();
      q('truth-button').click();
      take();
      q('truth-button').click();
      expect(q('box-input').value.split(', ')).toHaveLength(10);
      expect(summary()).toMatch(/Ave\(Box\): -?[\d.]+ \| SD\(Box\): [\d.]+ \| \d+ of 20 cover/);
      expect(q('true-mean-line')).toBeTruthy();
    });

    it('keeps a 0-1 box a 0-1 box', () => {
      mount({ population: '0-1 box', box: '0 1' });
      q('truth-button').click();
      q('truth-button').click();
      expect(q('population-select').value).toBe('0-1 box');
      expect(q('box-input').value.split(', ').every((t) => t === '0' || t === '1')).toBe(true);
    });

    it('is absent when the author turns it off', () => {
      mount({ toggle_truth: false });
      expect(q('truth-button').style.display).toBe('none');
    });
  });

  it('describes the chart for screen readers', () => {
    mount({ se: 'true', factor: 1.96, samples_per_click: 10 });
    take();
    const description = container.querySelector('svg').getAttribute('aria-label');
    expect(description).toMatch(/^10 intervals, each the sample mean ± 1.96 true SEs, from samples of size 30; \d+ cover/);
  });

  it('returns a cleanup function', () => {
    const { cleanup } = mount();
    expect(typeof cleanup).toBe('function');
    cleanup();
    expect(container.innerHTML).toBe('');
  });

  describe("the original's settings", () => {
    const mountOriginal = (params) => {
      const model = {
        attributes: { ...params },
        get(key) { return this.attributes[key]; },
        set(key, value) { this.attributes[key] = value; },
        save_changes() {},
      };
      container = document.createElement('div');
      document.body.appendChild(container);
      render({ model, el: container });
      return model;
    };
    const options = (id) => [...q(id).options].map((o) => o.value);

    it('has the original\'s defaults: a box of 0-4, samples of 2, one at a time', () => {
      mountOriginal({});
      expect(q('box-input').value).toBe('0, 1, 2, 3, 4');
      expect(q('n-input').value).toBe('2');
      expect(q('samples-per-click-input').value).toBe('1');
      expect(q('se-select').value).toBe('true');
    });

    it('reads boxContents, sampleSize, showTruth and comma-separated choices', () => {
      mountOriginal({
        factor: 1.15, sampleSize: 30, showTruth: true,
        seChoices: 'Estimated SE,Bound on SE (0-1 box only)', boxContents: '1,0,0,1,1',
      });
      expect(q('box-input').value).toBe('1, 0, 0, 1, 1');
      expect(q('n-input').value).toBe('30');
      expect(options('se-select')).toEqual(['estimated', 'bound']);
      expect(q('se-select').value).toBe('estimated');
      expect(q('factor-input').value).toBe('1.15');
    });

    it('offers only the 0-1 box for sources "0-1 box"', () => {
      // The original's substring test offered "Box" too
      mountOriginal({ sources: '0-1 box', seChoices: 'Bound on SE (0-1 box only)', boxContents: '0,1,1,0,0,1', sampleSize: 3, replace: false });
      expect(q('population-select')?.options.length ?? 1).toBe(1);
      expect(q('se-select').value).toBe('bound');
      expect(q('replace-checkbox').checked).toBe(false);
    });

    it('takes useTrueSE: false as not the true SE', () => {
      mountOriginal({ boxContents: '1,1,0', useTrueSE: false, sampleSize: 5 });
      expect(q('se-select').value).toBe('estimated');
    });

    it('keeps a sample without replacement no larger than the box', () => {
      mountOriginal({ boxContents: '1,2,3', replace: false, sampleSize: 10 });
      expect(q('n-input').value).toBe('3');
    });
  });
});

