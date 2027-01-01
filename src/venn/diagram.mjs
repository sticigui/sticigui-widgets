/**
 * Draws a fixed Venn diagram: sets as rectangles in the rectangle S, with
 * colors, labels and points. Works from the settings alone, without a page,
 * so a build script can make the same picture that the widget shows:
 *
 *   import { diagram } from './widget.mjs';
 *   const { svg, description } = diagram({ sets: [{ name: 'A', at: [0.3, 0.3], size: 0.5, color: 'blue' }] });
 *
 * Settings. Places and sizes are fractions of S's width and height, from its
 * top left corner:
 * - sets: a list, drawn in order, of
 *   { name, at: [x, y], size: [width, height] or one number for both,
 *     color, corner: "left" (default), "right" or "center", where its name goes }
 * - universe: S's label (default "S"), or "" for none
 * - color: S's color
 * - regions: a list of { in: [names], out: [names], color, label }: the part
 *   that is in all of `in` and none of `out`
 * - points: a list of { name, in, out, label (default the name), at }. A point
 *   is put in the middle of the largest rectangle that fits in its region,
 *   unless `at` says where
 * - description: what screen readers say, in place of the one made here
 *
 * Colors are blue, yellow, green, gray, or a hex code. In names and labels,
 * ^c makes the raised c of a complement.
 */

// Light enough for black text, in the light and dark themes alike
export const COLORS = { blue: '#9db4ff', yellow: '#e6da4d', green: '#86e386', gray: '#cccccc', white: '#ffffff' };

const WIDTH = 340;
const HEIGHT = 232;
const MARGIN = 7;
const [W, H] = [WIDTH - 2 * MARGIN, HEIGHT - 2 * MARGIN];
const SIZE = 22; // of the letters
const GAP = 10; // between a name and its rectangle's edge

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const round = (v) => Math.round(v * 100) / 100;

function colorOf(name) {
  if (name === undefined || name === null || name === '') return null;
  if (COLORS[name]) return COLORS[name];
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(name)) return name;
  throw new Error(`Venn diagram: no color "${name}". Use ${Object.keys(COLORS).join(', ')} or a hex code.`);
}

/** A label as tspans: letters in italics, as math, and ^c raised. */
function spans(label, size, bold) {
  let out = '';
  let raised = false;
  for (const [token] of String(label).matchAll(/\^c|[\p{L}]+|[^\p{L}^]+|\^/gu)) {
    const up = token === '^c';
    const attributes = [
      up === raised ? '' : ` dy="${round((up ? -0.3 : 0.3) * size)}"`,
      up ? ` font-size="${round(0.7 * size)}"` : '',
      !bold && /\p{L}/u.test(token) ? ' font-style="italic"' : '',
    ].join('');
    out += `<tspan${attributes}>${escape(up ? 'c' : token)}</tspan>`;
    raised = up;
  }
  return out;
}

/** About how wide a label is, in ems. */
const ems = (label) => [...String(label).replace(/\^c/g, 'ᶜ')].reduce((w, c) => w + (c === ' ' ? 0.25 : c === 'ᶜ' ? 0.35 : /[∩∪∈⊂=]/.test(c) ? 0.72 : /[A-Z]/.test(c) ? 0.63 : 0.45), 0);

const spoken = (label) => String(label).replace(/\^c/g, ' complement').replace(/∩/g, ' intersect ').replace(/∪/g, ' union ')
  .replace(/∈/g, ' in ').replace(/⊂/g, ' is a subset of ').replace(/\s+/g, ' ').trim();

const list = (items, word = 'and') => (items.length < 3 ? items.join(` ${word} `) : `${items.slice(0, -1).join(', ')} ${word} ${items.at(-1)}`);

function readSets(settings) {
  if (!Array.isArray(settings.sets)) throw new Error('Venn diagram: "sets" must be a list.');
  const sets = settings.sets.map((s) => {
    const [w, h] = Array.isArray(s.size) ? s.size.map(Number) : [Number(s.size), Number(s.size)];
    const [x, y] = (s.at ?? []).map(Number);
    if (!s.name || ![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) {
      throw new Error(`Venn diagram: a set needs a name, "at": [x, y] and a "size"; ${JSON.stringify(s)} doesn't have them.`);
    }
    if (x < 0 || y < 0 || x + w > 1.0001 || y + h > 1.0001) throw new Error(`Venn diagram: ${s.name} isn't inside the universe.`);
    return { name: String(s.name), x, y, w, h, fill: colorOf(s.color), color: s.color, corner: s.corner ?? 'left' };
  });
  const names = sets.map((s) => s.name);
  if (new Set(names).size < names.length) throw new Error('Venn diagram: two sets have the same name.');
  return sets;
}

/** The grid that the sets' edges make: every point of a cell is in the same sets. */
function grid(sets) {
  // Edges that are all but equal are one
  const cuts = (values) => [0, ...values, 1].sort((a, b) => a - b).filter((v, i, all) => i === 0 || v - all[i - 1] > 1e-9);
  const xs = cuts(sets.flatMap((s) => [s.x, s.x + s.w]));
  const ys = cuts(sets.flatMap((s) => [s.y, s.y + s.h]));
  const at = (i, j) => {
    const [x, y] = [(xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2];
    return new Set(sets.filter((s) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h).map((s) => s.name));
  };
  const inside = xs.slice(1).map((_, i) => ys.slice(1).map((__, j) => at(i, j)));
  return { xs, ys, inside };
}

/** Whether a cell is in a region: in all the sets of `in`, and none of `out`. */
function tester(region, sets, what) {
  const [within, without] = [region.in ?? [], region.out ?? []].map((l) => (Array.isArray(l) ? l : [l]));
  const unknown = [...within, ...without].find((n) => !sets.some((s) => s.name === n));
  if (unknown) throw new Error(`Venn diagram: ${what} refers to ${unknown}, which isn't one of the sets.`);
  const test = (names) => (region.test ? region.test(names) : within.every((n) => names.has(n)) && !without.some((n) => names.has(n)));
  return { test, within, without };
}

/** The largest rectangle, in cells of the grid, that fits in a region. */
function roomiest({ xs, ys, inside }, test) {
  let best = null;
  for (let i = 0; i < inside.length; i += 1) {
    for (let j = 0; j < inside[0].length; j += 1) {
      let bottom = inside[0].length;
      for (let k = i; k < inside.length; k += 1) {
        let down = j;
        while (down < bottom && test(inside[k][down])) down += 1;
        bottom = down;
        if (bottom === j) break;
        const room = { x: xs[i], y: ys[j], w: xs[k + 1] - xs[i], h: ys[bottom] - ys[j] };
        if (!best || room.w * W * room.h * H > best.w * W * best.h * H + 1e-6) best = room;
      }
    }
  }
  return best;
}

/** How two sets lie: 'inside' (the first in the second), 'around', 'apart' or 'overlap'. */
function relation(a, b, { inside }) {
  const cells = inside.flat();
  const any = (test) => cells.some(test);
  const onlyA = any((c) => c.has(a.name) && !c.has(b.name));
  const onlyB = any((c) => c.has(b.name) && !c.has(a.name));
  if (!any((c) => c.has(a.name) && c.has(b.name))) return 'apart';
  if (!onlyA) return onlyB ? 'inside' : 'same';
  return onlyB ? 'overlap' : 'around';
}

const where = ({ within, without }, universe) => {
  const parts = [within.length && `in ${list(within.map(spoken))}`, without.length && `outside ${list(without.map(spoken))}`].filter(Boolean);
  return parts.length ? list(parts) : `in ${universe ? spoken(universe) : 'the universe'}`;
};

/** What the diagram shows, in words, from where things are. */
function describe({ sets, regions, points, universe, color, cells }) {
  const out = [];
  const tinted = (name, c) => `${spoken(name)}${COLORS[c] ? ` (${c})` : ''}`;
  const named = list(sets.map((s) => tinted(s.name, s.color)));
  const whole = universe ? `the rectangle ${tinted(universe, color)}` : 'a rectangle';
  const be = sets.length > 1 ? 'are' : 'is';
  out.push(sets.length ? `Venn diagram. Inside ${whole} ${be} ${named}.` : `Venn diagram: ${whole}.`);

  const inner = (a, b) => relation(a, b, cells) === 'inside';
  for (const [i, a] of sets.entries()) {
    for (const b of sets.slice(i + 1)) {
      const r = relation(a, b, cells);
      const [x, y] = [spoken(a.name), spoken(b.name)];
      const [small, big] = r === 'inside' ? [a, b] : [b, a];
      // Left unsaid if it follows from another set between them
      const implied = (r === 'inside' || r === 'around') && sets.some((m) => m !== a && m !== b && inner(small, m) && inner(m, big));
      if (implied) continue;
      if (r === 'inside' || r === 'around') out.push(`${spoken(small.name)} is entirely inside ${spoken(big.name)}.`);
      if (r === 'same') out.push(`${x} and ${y} are the same.`);
      if (r === 'apart') out.push(`${x} and ${y} do not overlap.`);
      if (r === 'overlap') out.push(`${x} and ${y} partly overlap.`);
    }
  }
  for (const r of regions) {
    const says = [COLORS[r.color] && r.color, r.label && `labeled ${spoken(r.label)}`].filter(Boolean);
    if (r.event) out.push(`Highlighted: ${r.event}.`);
    else if (says.length) out.push(`The part ${where(r, universe)} is ${list(says)}.`);
  }
  for (const p of points) {
    out.push(`The point ${spoken(p.name)} is ${where(p, universe)}${p.label && p.label !== p.name ? `, and is labeled ${spoken(p.label)}` : ''}.`);
  }
  return out.join(' ');
}

/** @returns {{svg: string, description: string, width: number, height: number}} */
export function diagram(settings) {
  const sets = readSets(settings);
  const universe = settings.universe ?? 'S';
  const cells = grid(sets);
  const regions = (settings.regions ?? []).map((r) => ({ ...r, ...tester(r, sets, 'a region'), fill: colorOf(r.color) }));
  const points = (settings.points ?? []).map((p) => {
    if (!p.name) throw new Error('Venn diagram: a point needs a name.');
    return { ...p, ...tester(p, sets, `the point ${p.name}`) };
  });
  const X = (u) => round(MARGIN + u * W);
  const Y = (v) => round(MARGIN + v * H);
  const box = (r, attributes) => `<rect x="${X(r.x)}" y="${Y(r.y)}" width="${round(r.w * W)}" height="${round(r.h * H)}" ${attributes}/>`;
  const text = (x, y, anchor, label, size = SIZE, bold = false) => `<text x="${round(x)}" y="${round(y)}" text-anchor="${anchor}" font-size="${round(size)}"${bold ? ' font-weight="700"' : ''}>${spans(label, size, bold)}</text>`;
  const roomFor = (item, what) => {
    const room = roomiest(cells, item.test);
    if (!room) throw new Error(`Venn diagram: there is no room for ${what}: no part of the diagram is ${where(item, universe)}.`);
    return room;
  };

  const whole = { x: 0, y: 0, w: 1, h: 1 };
  const parts = [`<rect width="${WIDTH}" height="${HEIGHT}" fill="#fff"/>`, box(whole, `fill="${colorOf(settings.color) ?? '#fff'}"`)];
  for (const s of sets) if (s.fill) parts.push(box(s, `fill="${s.fill}"`));
  for (const r of regions.filter((x) => x.fill)) {
    cells.inside.forEach((column, i) => column.forEach((names, j) => {
      if (!r.test(names)) return;
      parts.push(box({ x: cells.xs[i], y: cells.ys[j], w: cells.xs[i + 1] - cells.xs[i], h: cells.ys[j + 1] - cells.ys[j] }, `fill="${r.fill}" shape-rendering="crispEdges"`));
    }));
  }
  for (const s of [whole, ...sets]) parts.push(box(s, 'fill="none" stroke="#000" stroke-width="3"'));

  if (universe) parts.push(text(X(0) + GAP, Y(0) + SIZE + 2, 'start', universe, SIZE, true));
  for (const s of sets) {
    const [x, anchor] = { left: [X(s.x) + GAP, 'start'], right: [X(s.x + s.w) - GAP, 'end'], center: [X(s.x + s.w / 2), 'middle'] }[s.corner]
      ?? (() => { throw new Error(`Venn diagram: a name's corner is left, right or center, not "${s.corner}".`); })();
    parts.push(text(x, s.corner === 'center' ? Y(s.y + s.h / 2) + 0.33 * SIZE : Y(s.y) + SIZE, anchor, s.name));
  }
  for (const r of regions.filter((x) => x.label)) {
    const room = roomFor(r, `the label ${r.label}`);
    const size = Math.min(SIZE, (room.w * W - 10) / ems(r.label));
    parts.push(text(X(room.x + room.w / 2), Y(room.y + room.h / 2) + 0.33 * size, 'middle', r.label, size));
  }
  for (const p of points) {
    const label = p.label ?? p.name;
    const dot = 2.6;
    const space = dot * 2 + 4;
    const room = roomFor(p, `the point ${p.name}`);
    const size = Math.min(SIZE, (room.w * W - space - 10) / ems(label));
    const width = space + ems(label) * size;
    const [x, y] = Array.isArray(p.at) ? [X(Number(p.at[0])), Y(Number(p.at[1]))] : [X(room.x + room.w / 2) - width / 2 + dot, Y(room.y + room.h / 2)];
    parts.push(`<circle cx="${round(x)}" cy="${round(y)}" r="${dot}"/>`, text(x + dot + 4, y + 0.3 * size, 'start', label, size));
  }

  const description = settings.description ?? describe({ sets, regions, points, universe, color: settings.color, cells });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escape(description)}" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" font-family="'Times New Roman', Times, serif">
${parts.join('\n')}
</svg>
`;
  return { svg, description, width: WIDTH, height: HEIGHT };
}
