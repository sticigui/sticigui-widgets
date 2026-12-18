#!/usr/bin/env node
/**
 * Survey how the SticiGui textbook uses its tools, and which of their
 * parameters the port reads.
 *
 * Usage: node scripts/survey-textbook.mjs <path to a pbstark/SticiGui clone> [output.md]
 *
 * Scans the chapters (SticiGui/Text), problem sets (SticiGui/Problems),
 * review pages (SticiGui/Review) and tool pages (Java/Html) for calls such as
 * `new Stici_SampleDist('id', { ... })` and `statCalc('id', { ... })`, and
 * writes a Markdown report (default docs/textbook-usage.md) and, for tests,
 * tests/fixtures/textbook-calls.json with each call's literal parameters. A parameter
 * counts as read by the port when its widget's source mentions it in quotes,
 * as `model.get('boxContents')` would.
 */

import { readFileSync, readdirSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [clone, out = join(root, 'docs/textbook-usage.md')] = process.argv.slice(2);
if (!clone || !existsSync(join(clone, 'Java/sticigui.js'))) {
  console.error('Usage: node scripts/survey-textbook.mjs <path to a pbstark/SticiGui clone> [output.md]');
  process.exit(1);
}

// The original's functions, and the port's widgets that stand in for them
const TOOLS = {
  Stici_Scatterplot: ['scatterplot', 'correlation'],
  Stici_HistHiLite: ['histogram', 'binhist', 'norm-approx'],
  Stici_NormHiLite: ['distribution-viewer'],
  Stici_SampleDist: ['sampling-dist'],
  Stici_Ci: ['confidence-intervals'],
  Stici_Venn: ['venn'],
  Stici_Venn3: ['venn3', 'venn'],
  Stici_Lln: ['lln'],
  statCalc: ['stats-calc'],
  distCalc: ['prob-calc'],
};

// Parameters pages pass that the original never read (sticigui.js has no
// such option); the port ignores them too
const IGNORED = {
  Stici_Scatterplot: ['addPointsButton', 'residualButton', 'sdButtons', 'urlBox'],
  Stici_SampleDist: ['toggleMean'],
  statCalc: ['buttonsPerRow'],
};

const AREAS = [
  ['Chapters', 'SticiGui/Text'],
  ['Problem sets', 'SticiGui/Problems'],
  ['Review', 'SticiGui/Review'],
  ['Tool pages', 'Java/Html'],
];

// The text from `open` to its matching closer, skipping strings and comments
function balanced(src, start) {
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [];
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') {
      for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
    } else if (c === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && src[i + 1] === '*') {
      i = src.indexOf('*/', i + 2) + 1 || src.length;
    } else if (pairs[c]) {
      stack.push(pairs[c]);
    } else if (c === stack[stack.length - 1]) {
      stack.pop();
      if (!stack.length) return src.slice(start, i + 1);
    }
  }
  return null;
}

// A literal value (number, string, boolean, null, or an array of them), or
// { expr } for anything the page computes. Never evaluates the page's code.
function literal(text) {
  const t = text.trim();
  if (/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return Number(t);
  if (/^(true|false|null)$/.test(t)) return JSON.parse(t);
  const str = t.match(/^(['"])((?:\\.|(?!\1).)*)\1$/s);
  if (str) return str[2].replace(/\\(.)/g, '$1');
  if (t.startsWith('[') && t.endsWith(']')) {
    const items = [];
    let depth = 0, start = 1;
    for (let i = 1; i < t.length; i++) {
      const c = t[i];
      if (c === '"' || c === "'") { for (i++; i < t.length && t[i] !== c; i++) if (t[i] === '\\') i++; }
      else if ('[{('.includes(c)) depth++;
      else if (depth > 0 && ']})'.includes(c)) depth--;
      else if (depth === 0 && (c === ',' || i === t.length - 1)) {
        const item = t.slice(start, i).trim();
        if (item) items.push(literal(item));
        start = i + 1;
      }
    }
    if (items.every((x) => !(x && typeof x === 'object' && 'expr' in x))) return items;
  }
  return { expr: t };
}

// Top-level `key: value` pairs of an object literal
function topLevelEntries(obj) {
  const entries = [];
  let depth = 0, i = 1, keyStart = 1;
  let key = null;
  for (; i < obj.length - 1; i++) {
    const c = obj[i];
    if (c === '"' || c === "'" || c === '`') {
      for (i++; i < obj.length && obj[i] !== c; i++) if (obj[i] === '\\') i++;
    } else if (c === '/' && obj[i + 1] === '/') {
      while (i < obj.length && obj[i] !== '\n') i++;
    } else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) depth--;
    else if (depth === 0 && c === ':' && key === null) {
      key = obj.slice(keyStart, i).replace(/\/\/[^\n]*/g, '').trim().replace(/^['"]|['"]$/g, '');
      keyStart = i + 1;
    } else if (depth === 0 && c === ',') {
      if (key !== null) entries.push([key, obj.slice(keyStart, i).trim()]);
      key = null;
      keyStart = i + 1;
    }
  }
  if (key !== null) entries.push([key, obj.slice(keyStart, obj.length - 1).trim()]);
  return entries.filter(([k]) => /^\w+$/.test(k));
}

const calls = Object.fromEntries(Object.keys(TOOLS).map((t) => [t, []]));
const callPattern = new RegExp(`\\b(${Object.keys(TOOLS).join('|')})\\s*\\(`, 'g');

for (const [area, dir] of AREAS) {
  for (const file of readdirSync(join(clone, dir)).filter((f) => /\.html?$/.test(f)).sort()) {
    const src = readFileSync(join(clone, dir, file), 'latin1');
    for (const m of src.matchAll(callPattern)) {
      const args = balanced(src, m.index + m[0].length - 1);
      if (!args) continue;
      const brace = args.indexOf('{');
      const obj = brace >= 0 ? balanced(args, brace) : null;
      calls[m[1]].push({ area, page: `${dir.split('/').pop()}/${file}`, params: obj ? topLevelEntries(obj) : [] });
    }
  }
}

const sources = Object.fromEntries(
  [...new Set(Object.values(TOOLS).flat())].map((w) => [w, readFileSync(join(root, 'widgets', w, 'widget.mjs'), 'utf8')]),
);
const readByPort = (tool, key) => TOOLS[tool].some((w) => sources[w].includes(`'${key}'`));

const cell = (s) => s.replace(/\s+/g, ' ').replace(/\|/g, '\\|').slice(0, 40);
const lines = [];
const total = Object.values(calls).flat();
lines.push(
  '# How the textbook uses the tools',
  '',
  'Generated by `node scripts/survey-textbook.mjs <path to a pbstark/SticiGui clone>`; do not edit by hand.',
  '',
  'Every page of the SticiGui textbook that shows a tool calls a function in the original `Java/sticigui.js`, such as',
  '`new Stici_SampleDist(\'samp\', { sampleSize: 5, ... })`. This lists those calls, the parameters they pass, and',
  'whether the port\'s widget reads each parameter under its original name (its source mentions the name in quotes).',
  'Values that are JavaScript expressions, such as `limHi.toString()`, are computed by the page. "Read by port" checks',
  'names only: the values must also mean what they meant in the original, which used its own spellings (such as',
  '`\'chi-squared\'`) and space-separated lists (such as `"sum mean"`). "Parameters read" counts parameters the',
  'original itself ignored (typos such as `residualButton`) as read.',
  '',
  `| Function | Port | ${AREAS.map(([a]) => a).join(' | ')} | Parameters read |`,
  `|---|---|${AREAS.map(() => '---:').join('|')}|---:|`,
);
for (const [tool, cs] of Object.entries(calls)) {
  const keys = [...new Set(cs.flatMap((c) => c.params.map(([k]) => k)))];
  // Parameters the original ignored need nothing from the port
  const read = keys.filter((k) => readByPort(tool, k) || IGNORED[tool]?.includes(k)).length;
  lines.push(`| \`${tool}\` | ${TOOLS[tool].join(', ')} | ${AREAS.map(([a]) => cs.filter((c) => c.area === a).length).join(' | ')} | ${read} of ${keys.length} |`);
}
lines.push('', `${total.length} calls in all.`);

for (const [tool, cs] of Object.entries(calls)) {
  if (!cs.length) continue;
  lines.push('', `## \`${tool}\``, '', `Port: ${TOOLS[tool].map((w) => `\`widgets/${w}\``).join(', ')}.`, '');
  const counts = new Map();
  for (const c of cs) {
    for (const [k, v] of c.params) {
      if (!counts.has(k)) counts.set(k, { n: 0, values: new Map() });
      const e = counts.get(k);
      e.n++;
      e.values.set(cell(v), (e.values.get(cell(v)) ?? 0) + 1);
    }
  }
  lines.push('| Parameter | Calls | Values seen (most common first) | Read by port |', '|---|---:|---|:---:|');
  for (const [k, e] of [...counts].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))) {
    const values = [...e.values].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([v]) => `\`${v}\``).join(', ');
    lines.push(`| \`${k}\` | ${e.n} | ${values} | ${readByPort(tool, k) ? 'yes' : IGNORED[tool]?.includes(k) ? 'ignored, as by the original' : '**no**'} |`);
  }
  const pages = new Map();
  for (const c of cs) pages.set(c.page, (pages.get(c.page) ?? 0) + 1);
  lines.push('', `Pages: ${[...pages].map(([p, n]) => (n > 1 ? `${p} (${n})` : p)).join(', ')}.`);
}

writeFileSync(out, lines.join('\n') + '\n');
const fixture = Object.fromEntries(Object.entries(calls).map(([tool, cs]) => [tool, cs.map((c) => ({
  page: c.page,
  params: Object.fromEntries(c.params.map(([k, v]) => [k, literal(v)])),
}))]));
writeFileSync(join(root, 'tests/fixtures/textbook-calls.json'), JSON.stringify(fixture, null, 1) + '\n');
console.log(`${total.length} calls; wrote ${out}`);
