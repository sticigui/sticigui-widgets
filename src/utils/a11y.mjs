/**
 * Accessibility helpers shared by the widgets.
 */

let controlCount = 0;

const CONTROL = 'input, select, textarea';

/**
 * Give every <label> in `root` a working link to its control, so screen
 * readers announce the label with the control and clicking the label
 * focuses it.
 *
 * A label that already names a control with `htmlFor` keeps that control
 * (looked up inside `root`, so copies of a widget on one page don't
 * collide); otherwise it gets the first control that follows it. Linked
 * controls get ids unique to the page. Labels that wrap their control
 * need nothing. Safe to call again after adding controls.
 *
 * @param {HTMLElement} root - the widget's root element
 */
export function linkLabels(root) {
  const claimed = new Set();
  for (const label of root.querySelectorAll('label')) {
    if (label.querySelector(CONTROL)) continue;
    let control = null;
    const target = label.getAttribute('for');
    if (target) control = root.querySelector(`[id="${target}"]`);
    if (!control) control = controlAfter(label, root, claimed);
    if (!control) continue;
    claimed.add(control);
    if (!control.id || !control.id.startsWith('sg-control-')) {
      control.id = `sg-control-${++controlCount}`;
    }
    label.htmlFor = control.id;
  }
}

// The first control after `label` in document order that no other label
// has claimed, stopping at the next label.
function controlAfter(label, root, claimed) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  walker.currentNode = label;
  let node = walker.nextNode();
  // Skip the label's own descendants
  while (node && label.contains(node)) node = walker.nextNode();
  for (; node; node = walker.nextNode()) {
    if (node.tagName === 'LABEL') return null;
    if (node.matches(CONTROL) && !claimed.has(node)) return node;
  }
  return null;
}

/**
 * Mark an element whose text shows results, so screen readers announce
 * its new text after each change without interrupting the reader.
 * @param {HTMLElement} el
 */
export function announceChanges(el) {
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
}

/**
 * Describe a chart to screen readers. The SVG is exposed as one image
 * whose name is `text`; call again after each redraw to keep it current.
 * @param {SVGSVGElement} svg
 * @param {string} text
 */
export function describeChart(svg, text) {
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', text);
}
