/**
 * "Add point" form for the scatterplot widgets: a keyboard and
 * screen-reader alternative to clicking the chart, and a way to place a
 * point at exact coordinates.
 */

const INPUT_CLASS = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
const LABEL_CLASS = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
const BUTTON_CLASS = 'sg-px-4 sg-py-2 sg-text-sm sg-font-medium sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-700 dark:sg-text-stone-200 sg-shadow-sm sg-cursor-pointer sg-transition-colors hover:sg-bg-slate-50 dark:hover:sg-bg-stone-800 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:ring-offset-2 dark:sg-focus:ring-offset-stone-950';

/**
 * Build the form. Pressing Enter in either box or the Add button calls
 * `onAdd(x, y)` with the two numbers; an empty or non-numeric box is
 * marked invalid and focused instead.
 *
 * @param {(x: number, y: number) => void} onAdd
 * @returns {HTMLFormElement}
 */
export function createAddPointForm(onAdd) {
  const form = document.createElement('form');
  form.className = 'sg-mb-4 sg-flex sg-flex-wrap sg-gap-2.5 sg-items-center';
  form.setAttribute('aria-label', 'Add a point');
  form.setAttribute('data-testid', 'add-point-form');
  form.noValidate = true;

  const heading = document.createElement('span');
  heading.className = LABEL_CLASS;
  heading.textContent = 'Add point:';
  heading.setAttribute('aria-hidden', 'true');
  form.appendChild(heading);

  const field = (name) => {
    const label = document.createElement('label');
    label.className = LABEL_CLASS;
    label.textContent = `${name}:`;
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.className = INPUT_CLASS;
    input.style.width = '7rem';
    input.setAttribute('data-testid', `add-point-${name}`);
    form.append(label, input);
    return input;
  };
  const xInput = field('x');
  const yInput = field('y');

  const button = document.createElement('button');
  button.type = 'submit';
  button.className = BUTTON_CLASS;
  button.textContent = 'Add';
  button.setAttribute('aria-label', 'Add point');
  button.setAttribute('data-testid', 'add-point-button');
  form.appendChild(button);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    let firstBad = null;
    for (const input of [xInput, yInput]) {
      const ok = input.value.trim() !== '' && Number.isFinite(Number(input.value));
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok && !firstBad) firstBad = input;
    }
    if (firstBad) {
      firstBad.focus();
      return;
    }
    onAdd(Number(xInput.value), Number(yInput.value));
  });

  return form;
}
