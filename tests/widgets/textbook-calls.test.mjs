/**
 * Mount widgets with the parameters the SticiGui textbook actually passes
 * (tests/fixtures/textbook-calls.json, written by scripts/survey-textbook.mjs
 * from the original pages), under the original's parameter names, and check
 * that each widget does what the original would have done with them.
 *
 * Values a page computes (e.g. `rolls.toString()`) are left out.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render as renderSampleDist } from '../../widgets/sampling-dist/widget.mjs';

const CALLS = JSON.parse(readFileSync(join(process.cwd(), 'tests/fixtures/textbook-calls.json'), 'utf8'));

const literalParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => !(v && typeof v === 'object' && 'expr' in v)));

let container;
function mount(render, params) {
  const state = { ...params };
  const model = { get: (k) => state[k], set: (k, v) => { state[k] = v; }, save_changes() {}, on() {} };
  container = document.createElement('div');
  document.body.appendChild(container);
  render({ model, el: container });
  return state;
}
const q = (id) => container.querySelector(`[data-testid="${id}"]`);
const shown = (el) => el.style.display !== 'none' && el.closest('div').style.display !== 'none';

beforeEach(() => { document.body.innerHTML = ''; });

describe('Stici_SampleDist calls', () => {
  // The original's choices and how it filtered them: keep a choice when the
  // parameter string contains its label or its short name (sticigui.js,
  // createSelectDataSourceControls)
  const VARIABLES = {
    'Sample Sum': ['sum', 'sum'], 'Sample Mean': ['mean', 'mean'], 'Sample t': ['t', 't'],
    'Sample S-Squared': ['s-squared', 'variance'], 'Sample Chi-Squared': ['chi-squared', 'chi_square'],
  };
  const originalFilter = (setting, table) => Object.entries(table)
    .filter(([label, [short]]) => !setting || setting === 'all' || setting.includes(label) || setting.includes(short))
    .map(([, [, port]]) => port);

  it.each(CALLS.Stici_SampleDist.map((c) => [c.page, c.params]))('%s', (page, raw) => {
    const p = literalParams(raw);
    const state = mount(renderSampleDist, p);

    const offered = [...q('statistic-select').options].map((o) => o.value);
    expect(offered).toEqual(originalFilter(p.variables, VARIABLES));
    const start = p.startsWith ?? p.startWith;
    const expected = start ? Object.values(VARIABLES).find(([short]) => short === start)[1] : offered[0];
    expect(q('statistic-select').value).toBe(expected);
    // A single statistic needs no menu
    expect(shown(q('statistic-select'))).toBe(offered.length > 1 && p.toggleVar !== false);

    if (typeof p.boxContents === 'string') {
      const tickets = p.boxContents.split(/[,\s]+/).filter(Boolean).map(Number);
      if (expected === 'chi_square') {
        const positive = tickets.filter((x) => x > 0);
        const total = positive.reduce((a, b) => a + b, 0);
        expect(q('box-input').value).toBe(positive.map((x) => String(Number((x / total).toFixed(4)))).join(', '));
      } else {
        expect(q('box-input').value).toBe(tickets.join(', '));
      }
    }
    if (typeof p.sampleSize === 'number') expect(q('sample-size-input').value).toBe(String(p.sampleSize));
    if (typeof p.bins === 'number') expect(q('bins-input').value).toBe(String(p.bins));
    if (typeof p.samplesToTake === 'number') expect(q('samples-per-click-input').value).toBe(String(p.samplesToTake));

    expect(shown(q('population-histogram-button'))).toBe(p.boxHistControl === true);
    expect(q('replace-checkbox').disabled).toBe(!(p.replaceControl === true && expected !== 'chi_square'));
    if (p.replace === false && expected !== 'chi_square') expect(q('replace-checkbox').checked).toBe(false);
    expect(shown(q('curve-select'))).toBe(p.curveControls !== false);
    const hidePopulation = p.showBoxHist === false || p.showPopHist === false || expected === 'chi_square';
    expect(container.querySelectorAll('[data-testid="population-bar"]').length > 0).toBe(!hidePopulation);
    if (p.showCurve === true) expect(q('curve')).not.toBeNull();
    if (typeof p.hiLiteLo === 'number') expect(q('area-from-input').value).toBe(String(p.hiLiteLo));

    // It samples without trouble
    q('sample-button').click();
    expect(q('empirical-stats').textContent).toMatch(/Samples: [1-9]/);
    expect(state.seed).toBeDefined();
  });
});
