import { expect, test } from 'vitest';
import { createTextBar } from '../../src/utils/text-bar.mjs';

test('the slider can go below the box where there is no room beside it', () => {
  const { group, slider } = createTextBar({
    label: 'Lower endpoint:', name: 'Lower endpoint', testId: 'lo', min: -5, max: 5, step: 0.001, value: 0, onChange: () => {},
  });
  expect(group.classList).toContain('sg-flex-wrap');
  expect(group.lastElementChild).toBe(slider);
});
