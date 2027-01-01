/**
 * A window over the page, for a widget's extra results.
 */

let dialogCount = 0;

/**
 * Open `content` in a modal window with a title and a Close button. Uses the
 * browser's <dialog>, which moves focus into the window and keeps it there,
 * hides the rest of the page from screen readers, and closes on Escape.
 * Clicking outside the window closes it too. It is removed when closed, and
 * focus returns to `opener`.
 *
 * @param {HTMLElement} el - the widget's element, whose theme the window takes
 * @param {object} options
 * @param {string} options.title
 * @param {HTMLElement} options.content
 * @param {HTMLElement} options.opener - the button that opens the window
 * @param {string} options.testid
 */
export function openDialog(el, { title, content, opener, testid }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'sg-widget-root'; // the scope of the widgets' styles
  const dialog = document.createElement('dialog');
  // Covers the page, so that a click on it is a click outside the window
  dialog.className = 'sg-bg-black/50 sg-items-center sg-justify-center';
  Object.assign(dialog.style, {
    display: 'flex', position: 'fixed', inset: '0', width: '100%', height: '100%',
    maxWidth: 'none', maxHeight: 'none', margin: '0', padding: '1rem', border: '0', boxSizing: 'border-box',
  });
  dialog.setAttribute('data-testid', testid);

  const box = document.createElement('div');
  box.className = 'sg-bg-white dark:sg-bg-stone-900 sg-p-6 sg-rounded-xl sg-shadow-xl sg-max-w-2xl sg-w-full sg-max-h-[90vh] sg-flex sg-flex-col';
  const header = document.createElement('div');
  header.className = 'sg-flex sg-justify-between sg-items-center sg-mb-4';
  const heading = document.createElement('h3');
  heading.className = 'sg-m-0 sg-text-xl sg-font-semibold sg-text-slate-900 dark:sg-text-stone-100';
  heading.textContent = title;
  heading.id = `sg-dialog-${++dialogCount}`;
  dialog.setAttribute('aria-labelledby', heading.id);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'sg-text-2xl sg-cursor-pointer sg-bg-transparent sg-border-none sg-text-slate-500 hover:sg-text-slate-700 dark:sg-text-stone-400 dark:hover:sg-text-stone-200';
  close.innerHTML = '&times;';
  close.setAttribute('aria-label', 'Close');
  close.setAttribute('data-testid', 'modal-close-button');
  close.onclick = () => dialog.close();

  header.append(heading, close);
  box.append(header, content);
  dialog.appendChild(box);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    wrapper.remove();
    opener.focus();
  });
  wrapper.appendChild(dialog);
  el.appendChild(wrapper);
  dialog.showModal();
}
