/**
 * A number box and a slider that move together, as the original SticiGui's
 * SticiTextBar: dragging the slider sets the box, and a number typed in the
 * box (applied on change, clamped to the range) sets the slider.
 */

const LABEL_CLASS = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
const INPUT_CLASS = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';

/**
 * @param {object} o
 * @param {string} o.label - visible label, such as "r:"
 * @param {string} o.name - the slider's accessible name
 * @param {string} o.testId - the box is `${testId}-input`, the slider `${testId}-slider`
 * @param {number} o.min
 * @param {number} o.max
 * @param {number} o.step
 * @param {number} o.value
 * @param {(value: number) => void} o.onChange
 * @returns {{group: HTMLElement, box: HTMLInputElement, slider: HTMLInputElement,
 *   set: (value: number) => void, setRange: (min: number, max: number) => void}}
 */
export function createTextBar({ label, name, testId, min, max, step, value, onChange }) {
  const group = document.createElement('div');
  // On a narrow screen, the slider goes below the box
  group.className = 'sg-flex sg-flex-wrap sg-items-center sg-gap-2.5';
  const labelEl = document.createElement('label');
  labelEl.textContent = label;
  labelEl.className = LABEL_CLASS;

  const box = document.createElement('input');
  box.type = 'number';
  box.className = INPUT_CLASS;
  box.style.width = '7rem';
  box.setAttribute('data-testid', `${testId}-input`);

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.style.width = '150px';
  slider.setAttribute('data-testid', `${testId}-slider`);
  slider.setAttribute('aria-label', name);

  let lo = min;
  let hi = max;
  const setRange = (newMin, newMax) => {
    lo = newMin;
    hi = newMax;
    for (const input of [box, slider]) Object.assign(input, { min: newMin, max: newMax, step });
  };
  const set = (v) => {
    box.value = v;
    slider.value = v;
  };
  setRange(min, max);
  set(value);

  slider.addEventListener('input', () => {
    box.value = slider.value;
    onChange(Number(slider.value));
  });
  box.addEventListener('change', () => {
    const v = Number(box.value);
    if (box.value.trim() === '' || !Number.isFinite(v)) {
      box.value = slider.value;
      return;
    }
    const clamped = Math.max(lo, Math.min(hi, v));
    set(clamped);
    onChange(clamped);
  });

  group.append(labelEl, box, slider);
  return { group, box, slider, set, setRange };
}
