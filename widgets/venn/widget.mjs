/**
 * Venn Diagram Widget
 *
 * Events A and B (and C) as rectangles inside the rectangle S, each with
 * S's proportions and area equal to its probability, as in SticiGui's
 * Stici_Venn and Stici_Venn3. Readers drag the rectangles (or move them with
 * the arrow keys) to change how the events overlap; P(A), P(B) and P(C) are
 * set with sliders. Buttons highlight events made from A, B and C. Overlaps
 * come only from where the rectangles lie: the textbook asks readers to drag
 * A and B until P(AB) = P(A) × P(B), to see how special independence is.
 *
 * Model state (the original's name, where it differs, in parentheses):
 * - sets: 2 or 3 (default 2; the venn3 widget defaults to 3)
 * - pa, pb, pc: P(A), P(B), P(C), from 0.01 to 1 (default 0.3, 0.2, 0.1,
 *   as in the original)
 * - positions: where the rectangles' top-left corners lie, as fractions of
 *   S's width and height: { "A": [x, y], ... } (default the original's)
 * - highlight: the event highlighted at first, by its button's label, such
 *   as "AB", "Ac", "A or B" or "P(A|B)" (default none)
 * - show_conditional (showConditional): with 3 sets, also offer six
 *   conditional probabilities (default false)
 * - show_probabilities (showProbabilities): with 3 sets, show each event's
 *   probability on its button (default true)
 * - title
 * - read_only (readOnly): a fixed diagram, with nothing to operate (default
 *   false). It can show the settings above, or `sets` can be a list of sets
 *   with any names, places and colors, with `regions` and `points`: see
 *   src/venn/diagram.mjs, whose `diagram` is exported here for build scripts
 */

import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar } from '../../src/utils/theme.mjs';
import { announceChanges, linkLabels } from '../../src/utils/a11y.mjs';
import { firstSet, numberSetting, booleanSetting, saveChanges } from '../../src/utils/settings.mjs';
import { createTextBar } from '../../src/utils/text-bar.mjs';
import { diagram } from '../../src/venn/diagram.mjs';
import styles from '../../css/sticigui-tailwind.css';

function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}

export { diagram };

const SVG_NS = 'http://www.w3.org/2000/svg';
const NAMES = ['A', 'B', 'C'];

// Where the original placed the rectangles, as fractions of S
const START = {
  2: { A: [0.33, 0.35], B: [0.46, 0.47] },
  3: { A: [0.13, 0.29], B: [0.5, 0.4], C: [0.4, 0.18] },
};

const all = () => true;
/**
 * The events on the buttons, as in the original: each is a test of whether
 * a point in A (a), B (b) and C (c) or not is in it. A conditional
 * probability has `given`, the event conditioned on, and `event`, the part
 * of it whose chance is wanted.
 */
const EVENTS_2 = [
  ['A', (a) => a], ['Ac', (a) => !a],
  ['B', (a, b) => b], ['Bc', (a, b) => !b],
  ['A or B', (a, b) => a || b], ['AB', (a, b) => a && b],
  ['ABc', (a, b) => a && !b], ['AcB', (a, b) => !a && b],
  ['S', all], ['{}', () => false],
];
const EVENTS_3 = [
  ['A', (a) => a], ['B', (a, b) => b], ['C', (a, b, c) => c], ['Ac', (a) => !a],
  ['Bc', (a, b) => !b], ['Cc', (a, b, c) => !c], ['AB', (a, b) => a && b], ['AC', (a, b, c) => a && c],
  ['BC', (a, b, c) => b && c], ['A or B', (a, b) => a || b], ['A or C', (a, b, c) => a || c], ['B or C', (a, b, c) => b || c],
  ['ABC', (a, b, c) => a && b && c], ['A or B or C', (a, b, c) => a || b || c], ['ABc', (a, b) => a && !b], ['AcB', (a, b) => !a && b],
  ['AcBC', (a, b, c) => !a && b && c], ['Ac or BC', (a, b, c) => !a || (b && c)], ['S', all], ['{}', () => false],
];
const CONDITIONAL = [
  ['P(A|B)', (a, b) => b, (a, b) => a && b],
  ['P(Ac|B)', (a, b) => b, (a, b) => !a && b],
  ['P(B|A)', (a) => a, (a, b) => a && b],
  ['P(A|BC)', (a, b, c) => b && c, (a, b, c) => a && b && c],
  ['P(Ac|BC)', (a, b, c) => b && c, (a, b, c) => !a && b && c],
  ['P(A|(B or C))', (a, b, c) => b || c, (a, b, c) => a && (b || c)],
];

/**
 * S cut into cells by the rectangles' edges: within a cell, every point is
 * in the same events. Rectangles are { x, y, s } in S's unit square.
 */
export function cells(rects) {
  const xs = new Set([0, 1]);
  const ys = new Set([0, 1]);
  for (const r of rects) {
    xs.add(r.x); xs.add(r.x + r.s);
    ys.add(r.y); ys.add(r.y + r.s);
  }
  const sx = [...xs].filter((v) => v >= 0 && v <= 1).sort((p, q) => p - q);
  const sy = [...ys].filter((v) => v >= 0 && v <= 1).sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i + 1 < sx.length; i++) {
    for (let j = 0; j + 1 < sy.length; j++) {
      const w = sx[i + 1] - sx[i];
      const h = sy[j + 1] - sy[j];
      if (w <= 0 || h <= 0) continue;
      const mx = (sx[i] + sx[i + 1]) / 2;
      const my = (sy[j] + sy[j + 1]) / 2;
      const inside = rects.map((r) => mx > r.x && mx < r.x + r.s && my > r.y && my < r.y + r.s);
      out.push({ x: sx[i], y: sy[j], w, h, inside });
    }
  }
  return out;
}

/** The probability of the event `test` for rectangles `rects`: its area. */
export function probability(rects, test) {
  return cells(rects).reduce((sum, c) => sum + (test(...c.inside) ? c.w * c.h : 0), 0);
}

// "Ac or BC" written as the original showed it: complements as superscript
// c, "or" as ∪, "|" spaced
function labelHTML(label) {
  return label.replace(/c/g, '<sup>c</sup>').replace(/\|/g, '&nbsp;|&nbsp;').replace(/ or /g, '&nbsp;∪&nbsp;');
}
// ... and as screen readers should say it
function spoken(label) {
  return label.replace(/c/g, ' complement').replace(/\|/g, ' given ').replace(/\{\}/, 'the empty set')
    .replace(/([A-C])(?=[A-C])/g, '$1 ').replace(/\s+/g, ' ').trim();
}

const pct = (p) => `${(100 * p).toFixed(1)}%`;

/** The settings of a fixed diagram, as diagram() takes them. */
function fixedSettings(model) {
  const settings = {};
  for (const k of ['sets', 'universe', 'color', 'regions', 'points', 'description']) {
    const v = model.get(k);
    if (v !== undefined && v !== null) settings[k] = v;
  }
  if (Array.isArray(settings.sets)) return settings;

  // The events of the interactive widget, where they start
  const { names, rects } = readEvents(model);
  settings.sets = rects().map((r, i) => ({ name: names[i], at: [r.x, r.y], size: r.s }));
  const event = (names.length === 3 ? EVENTS_3 : EVENTS_2).find(([label]) => label === firstSet(model, ['highlight']));
  if (event) {
    const [label, test] = event;
    settings.regions = [{ test: (inside) => test(...names.map((n) => inside.has(n))), event: spoken(label), color: 'blue' }, ...(settings.regions ?? [])];
  }
  return settings;
}

function renderFixed({ model, el }) {
  el.classList.add('sg-widget-root');
  const title = firstSet(model, ['title']);
  if (title) {
    const heading = document.createElement('h3');
    heading.textContent = title;
    heading.className = 'sg-m-0 sg-mb-2 sg-text-xl sg-font-semibold sg-text-center sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(heading);
  }
  const box = document.createElement('div');
  box.setAttribute('data-testid', 'venn-diagram');
  el.appendChild(box);
  try {
    const { svg, width } = diagram(fixedSettings(model));
    box.innerHTML = svg;
    Object.assign(box.firstElementChild.style, { display: 'block', margin: '0 auto', width: '100%', maxWidth: `${width}px`, height: 'auto' });
  } catch (e) {
    box.textContent = e.message; // a mistake in the settings, for the author
  }
  return syncDarkMode(el, () => {});
}

/** The events' names, and where each one's rectangle lies in S. */
function readEvents(model) {
  const sets = numberSetting(model, ['sets'], 2) === 3 ? 3 : 2;
  const names = NAMES.slice(0, sets);
  const clampP = (p) => Math.max(0.01, Math.min(1, p));

  // Each event: P, and where its rectangle's top-left corner lies in S
  const defaults = { A: 0.3, B: 0.2, C: 0.1 };
  const positions = firstSet(model, ['positions']) ?? {};
  const state = {};
  for (const n of names) {
    const p = clampP(numberSetting(model, [`p${n.toLowerCase()}`], defaults[n]));
    const at = Array.isArray(positions[n]) ? positions[n].map(Number) : START[sets][n];
    state[n] = { p, x: at[0], y: at[1] };
  }
  const side = (n) => Math.sqrt(state[n].p);
  // Keep each rectangle inside S, as the original did
  function keepInside(n) {
    const s = side(n);
    state[n].x = Math.max(0, Math.min(1 - s, Number.isFinite(state[n].x) ? state[n].x : 0));
    state[n].y = Math.max(0, Math.min(1 - s, Number.isFinite(state[n].y) ? state[n].y : 0));
  }
  names.forEach(keepInside);
  const rects = () => names.map((n) => ({ x: state[n].x, y: state[n].y, s: side(n) }));
  return { sets, names, state, clampP, side, keepInside, rects };
}

export function render({ model, el }) {
  injectStyles(el);
  if (booleanSetting(model, ['read_only', 'readOnly'], false)) return renderFixed({ model, el });
  const save = () => saveChanges(model);
  const { sets, names, state, clampP, side, keepInside, rects } = readEvents(model);
  const title = firstSet(model, ['title']);
  const showConditional = sets === 3 && booleanSetting(model, ['show_conditional', 'showConditional'], false);
  const showProbabilities = sets === 3 && booleanSetting(model, ['show_probabilities', 'showProbabilities'], true);

  const events = (sets === 3 ? EVENTS_3 : EVENTS_2).map(([label, test]) => ({ label, test }));
  if (showConditional) for (const [label, given, event] of CONDITIONAL) events.push({ label, test: given, given, event });
  const highlightSetting = firstSet(model, ['highlight']);
  let selected = events.find((e) => e.label === highlightSetting) ?? null;

  el.classList.add(...'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors'.split(' '));
  const cleanupDarkMode = syncDarkMode(el, () => draw());

  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.textContent = title;
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    el.appendChild(titleEl);
  }

  const main = document.createElement('div');
  main.className = 'sg-flex sg-flex-wrap sg-gap-4 sg-items-start';
  el.appendChild(main);

  const chart = document.createElement('div');
  chart.className = 'sg-flex-1';
  chart.style.minWidth = '260px';
  chart.setAttribute('data-testid', 'svg-container');
  main.appendChild(chart);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('data-testid', 'venn-svg');
  svg.style.display = 'block';
  svg.style.width = '100%';
  svg.style.touchAction = 'pan-y';
  chart.appendChild(svg);

  // The buttons, as the original's radio buttons
  const buttons = document.createElement('fieldset');
  buttons.className = 'sg-grid sg-gap-x-4 sg-gap-y-1 sg-m-0 sg-p-0 sg-border-0 sg-text-sm';
  buttons.style.gridTemplateColumns = `repeat(${sets === 3 ? 4 : 2}, auto)`;
  const legend = document.createElement('legend');
  legend.className = 'sg-sr-only';
  legend.textContent = 'Highlight';
  buttons.appendChild(legend);
  const groupName = `venn-${Math.random().toString(36).slice(2)}`;
  const probSpans = new Map();
  for (const e of events) {
    const label = document.createElement('label');
    label.className = 'sg-flex sg-items-center sg-gap-1.5 sg-cursor-pointer sg-whitespace-nowrap';
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = groupName;
    radio.value = e.label;
    radio.checked = e === selected;
    radio.className = 'sg-accent-blue-600';
    radio.setAttribute('data-testid', `event-${e.label}`);
    radio.setAttribute('aria-label', spoken(e.label));
    radio.addEventListener('change', () => {
      selected = e;
      model.set('highlight', e.label);
      save();
      draw();
    });
    const text = document.createElement('span');
    text.innerHTML = labelHTML(e.label);
    label.append(radio, text);
    if (showProbabilities) {
      const p = document.createElement('span');
      p.className = 'sg-text-slate-600 dark:sg-text-stone-400';
      p.setAttribute('data-testid', `p-${e.label}`);
      label.appendChild(p);
      probSpans.set(e, p);
    }
    buttons.appendChild(label);
  }
  main.appendChild(buttons);

  // P(A), P(B) and P(C), in percent, as in the original
  const bars = document.createElement('div');
  bars.className = 'sg-mt-4 sg-flex sg-flex-wrap sg-gap-x-6 sg-gap-y-2 sg-items-center';
  el.appendChild(bars);
  for (const n of names) {
    const bar = createTextBar({
      label: `P(${n}) (%):`, name: `P(${n}) in percent`, testId: `p${n.toLowerCase()}`,
      min: 1, max: 100, step: 1, value: Math.round(100 * state[n].p),
      onChange: (v) => {
        state[n].p = clampP(v / 100);
        keepInside(n);
        model.set(`p${n.toLowerCase()}`, state[n].p);
        save();
        draw();
      },
    });
    bars.appendChild(bar.group);
  }

  // The overlaps: P(AB) and P(A or B), as in the original; with 3 sets, the
  // pairwise and triple overlaps
  const info = document.createElement('div');
  info.className = 'sg-mt-3 sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  info.style.whiteSpace = 'pre-wrap';
  info.setAttribute('data-testid', 'prob-display');
  announceChanges(info);
  el.appendChild(info);

  function infoText(r) {
    const P = (test) => probability(r, test);
    if (sets === 2) return `P(AB): ${pct(P((a, b) => a && b))}   P(A or B): ${pct(P((a, b) => a || b))}`;
    return [
      `P(AB): ${pct(P((a, b) => a && b))}`, `P(AC): ${pct(P((a, b, c) => a && c))}`,
      `P(BC): ${pct(P((a, b, c) => b && c))}`, `P(ABC): ${pct(P((a, b, c) => a && b && c))}`,
    ].join('   ');
  }

  // The chance an event's button shows
  function chanceOf(e, r) {
    if (!e.given) return pct(probability(r, e.test));
    const g = probability(r, e.given);
    return g > 1e-12 ? pct(probability(r, e.event) / g) : 'undefined';
  }

  let width = 0;
  let height = 0;
  const pad = 4;
  const toX = (u) => pad + u * (width - 2 * pad);
  const toY = (v) => pad + v * (height - 2 * pad);

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }

  const handles = {};
  function draw() {
    width = Math.max(260, chart.clientWidth || 500);
    height = Math.round(width * 0.6);
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren();
    const r = rects();
    const border = getCSSVar('--widget-border-dark', el);
    const text = getCSSVar('--widget-text-primary', el);

    // S, and the highlighted event
    const decor = svgEl('g', { 'aria-hidden': 'true' });
    decor.appendChild(svgEl('rect', {
      x: toX(0), y: toY(0), width: toX(1) - toX(0), height: toY(1) - toY(0),
      fill: getCSSVar('--widget-bg-secondary', el), stroke: border, 'stroke-width': 1.5,
    }));
    if (selected) {
      const region = svgEl('g', { 'data-testid': 'highlight-region' });
      const layers = selected.given
        ? [[selected.given, '--widget-bar'], [selected.event, '--widget-bar-highlight']]
        : [[selected.test, '--widget-bar']];
      for (const [test, color] of layers) {
        const fill = getCSSVar(color, el);
        for (const c of cells(r)) {
          if (!test(...c.inside)) continue;
          region.appendChild(svgEl('rect', {
            x: toX(c.x), y: toY(c.y), width: toX(c.x + c.w) - toX(c.x), height: toY(c.y + c.h) - toY(c.y), fill,
            'shape-rendering': 'crispEdges',
          }));
        }
      }
      decor.appendChild(region);
    }
    const sLabel = svgEl('text', { x: toX(0) + 6, y: toY(0) + 16, fill: text, 'font-size': '14', 'font-weight': '600' });
    sLabel.textContent = 'S';
    decor.appendChild(sLabel);
    svg.appendChild(decor);

    // A, B and C: outlines that can be dragged, or focused and moved
    for (const [i, n] of names.entries()) {
      const { x, y, s } = r[i];
      const g = svgEl('g', {
        'data-testid': `rect-${n.toLowerCase()}`, 'data-x': x, 'data-y': y, 'data-p': state[n].p,
        tabindex: '0', role: 'button', 'aria-roledescription': 'movable rectangle', 'aria-label': `Rectangle ${n}`,
      });
      g.style.outline = 'none';
      g.style.cursor = 'grab';
      g.appendChild(svgEl('rect', {
        x: toX(x), y: toY(y), width: toX(x + s) - toX(x), height: toY(y + s) - toY(y),
        fill: 'transparent', stroke: border, 'stroke-width': 2,
      }));
      const label = svgEl('text', {
        x: toX(x) + 6, y: toY(y) + 16, fill: text, 'font-size': '14', 'font-weight': '600',
        stroke: getCSSVar('--widget-bg-primary', el), 'stroke-width': 3, 'paint-order': 'stroke',
      });
      label.textContent = n;
      g.appendChild(label);
      g.addEventListener('focus', () => g.querySelector('rect').setAttribute('stroke-width', 4));
      g.addEventListener('blur', () => g.querySelector('rect').setAttribute('stroke-width', 2));
      g.addEventListener('keydown', (e) => onKey(e, n));
      svg.appendChild(g);
      handles[n] = g;
    }

    info.textContent = infoText(r);
    for (const [e, span] of probSpans) span.textContent = `(P = ${chanceOf(e, r)})`;
    // A group, not an image, so the rectangles inside stay operable
    svg.setAttribute('role', 'group');
    svg.setAttribute('aria-label', `Venn diagram: ${names.map((k) => `${k}, with probability ${pct(state[k].p)}`).join('; ')}, inside S. `
      + `${selected ? `${spoken(selected.label)} highlighted. ` : ''}${info.textContent}. `
      + 'Tab to a rectangle and use the arrow keys to move it.');
  }

  function moveTo(n, x, y) {
    state[n].x = x;
    state[n].y = y;
    keepInside(n);
    model.set('positions', Object.fromEntries(names.map((k) => [k, [state[k].x, state[k].y]])));
  }

  // Arrow keys move the focused rectangle 1% of S, 10% with Shift
  function onKey(e, n) {
    const step = e.shiftKey ? 0.1 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    moveTo(n, state[n].x + d[0], state[n].y + d[1]);
    save();
    draw();
    handles[n].focus();
  }

  // Dragging, with a mouse, a finger or a pen. The top rectangle under the
  // pointer moves: C over B over A, as drawn.
  let drag = null;
  function hit(clientX, clientY) {
    const box = svg.getBoundingClientRect();
    const u = (clientX - box.left - pad) / (width - 2 * pad);
    const v = (clientY - box.top - pad) / (height - 2 * pad);
    for (const n of [...names].reverse()) {
      const s = side(n);
      if (u >= state[n].x && u <= state[n].x + s && v >= state[n].y && v <= state[n].y + s) return { n, u, v };
    }
    return null;
  }
  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const h = hit(e.clientX, e.clientY);
    if (!h) return;
    drag = { n: h.n, id: e.pointerId, du: h.u - state[h.n].x, dv: h.v - state[h.n].y };
    e.preventDefault();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const box = svg.getBoundingClientRect();
    const u = (e.clientX - box.left - pad) / (width - 2 * pad);
    const v = (e.clientY - box.top - pad) / (height - 2 * pad);
    moveTo(drag.n, u - drag.du, v - drag.dv);
    draw();
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    save();
  }
  // A touch that starts on a rectangle drags it instead of scrolling
  function onTouchStart(e) {
    const t = e.touches[0];
    if (e.touches.length === 1 && hit(t.clientX, t.clientY)) e.preventDefault();
  }
  svg.addEventListener('pointerdown', onDown);
  svg.addEventListener('touchstart', onTouchStart, { passive: false });
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  linkLabels(el);
  draw();
  let lastWidth = chart.clientWidth;
  const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
    if (chart.clientWidth !== lastWidth) {
      lastWidth = chart.clientWidth;
      draw();
    }
  });
  resizeObserver?.observe(chart);

  return () => {
    cleanupDarkMode();
    resizeObserver?.disconnect();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };
}

export default { render };
