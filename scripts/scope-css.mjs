#!/usr/bin/env node
/**
 * Let Tailwind utilities match the .sg-widget-root element itself.
 *
 * Tailwind's `important: '.sg-widget-root'` emits `.sg-widget-root .sg-p-6`,
 * which only matches descendants, but widgets put their card utilities on the
 * root element. Rewrite each such selector to
 * `.sg-p-6:is(.sg-widget-root, .sg-widget-root *)`, keeping specificity at
 * (0,2,0). The :is() goes right after the utility class, so trailing
 * pseudo-elements and combinators (e.g. space-x-*) keep working.
 *
 * Usage: node scripts/scope-css.mjs <file.css>   (rewrites in place)
 */
import { readFileSync, writeFileSync } from 'fs';
import postcss from 'postcss';

const ROOT = '.sg-widget-root';
const SCOPE = `:is(${ROOT},${ROOT} *)`;
// ".sg-widget-root " followed by one class token (escapes like \: or \/ allowed).
const UTILITY = /^\.sg-widget-root (\.(?:\\.|[^\s.:>+~\[\],()\\])+)/;

const file = process.argv[2];
if (!file) {
  console.error('usage: scope-css.mjs <file.css>');
  process.exit(1);
}

const root = postcss.parse(readFileSync(file, 'utf8'));
let count = 0;
root.walkRules((rule) => {
  rule.selectors = rule.selectors.map((sel) => {
    const m = sel.match(UTILITY);
    if (!m) return sel;
    count++;
    return m[1] + SCOPE + sel.slice(m[0].length);
  });
});

writeFileSync(file, root.toString());
console.log(`scope-css: rewrote ${count} selectors in ${file}`);
