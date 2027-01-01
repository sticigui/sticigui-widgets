/**
 * Reading widget settings, under the port's names or under the original
 * SticiGui's (e.g. `sample_size` or `sampleSize`), so that a textbook page's
 * call `new Stici_SampleDist('id', { sampleSize: 5 })` can pass its
 * parameters unchanged. Pages computed some values in JavaScript and passed
 * them as strings (`rolls.toString()`), so numbers and booleans are accepted
 * as strings too.
 */

/**
 * The first of `names` that the model sets.
 * @param {{get: (key: string) => any}} model
 * @param {string[]} names
 * @returns {any} the value, or undefined
 */
export function firstSet(model, names) {
  for (const name of names) {
    const v = model.get(name);
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

/** A number setting: the first of `names` that parses as a finite number. */
export function numberSetting(model, names, fallback) {
  const v = firstSet(model, names);
  const x = typeof v === 'string' ? Number(v.trim()) : v;
  return typeof x === 'number' && Number.isFinite(x) ? x : fallback;
}

/** A boolean setting, accepting "true" and "false". */
export function booleanSetting(model, names, fallback) {
  const v = firstSet(model, names);
  if (typeof v === 'boolean') return v;
  if (v === 'true') return true;
  if (v === 'false') return false;
  return fallback;
}

/**
 * Whether `choice` is named by `text`: its value, label, or one of its
 * `aliases` (the original's spellings), ignoring case.
 */
function names(choice, text) {
  const t = String(text).trim().toLowerCase();
  return [choice.value, choice.label, ...(choice.aliases ?? [])].some((n) => String(n).toLowerCase() === t);
}

/**
 * The choice that `value` names, or undefined.
 * @param {any} value
 * @param {{value: string, label: string, aliases?: string[]}[]} choices
 */
export function findChoice(value, choices) {
  if (value === undefined || value === null) return undefined;
  return choices.find((c) => names(c, value));
}

/**
 * The choices a setting allows. "all" (or nothing) allows every one; a list
 * allows the ones it names; a string allows each choice whose value, label
 * or alias occurs in it, as the original matched them (so "sum mean" allows
 * the sum and the mean). Keeps the order of `choices`; never returns none.
 */
export function allowedChoices(setting, choices) {
  if (setting === undefined || setting === null || setting === '' || setting === 'all') return choices;
  let picked;
  if (Array.isArray(setting)) {
    picked = choices.filter((c) => setting.some((s) => names(c, s)));
  } else {
    const text = String(setting).toLowerCase();
    picked = choices.filter((c) =>
      [c.value, c.label, ...(c.aliases ?? [])].some((n) => text.includes(String(n).toLowerCase())));
  }
  return picked.length ? picked : choices;
}

/**
 * Save the settings that the widget has set, if the page can. MyST's pages
 * can't: there, save_changes throws. The widget should go on regardless.
 * @param {{save_changes?: () => void}} model
 */
export function saveChanges(model) {
  try {
    model.save_changes?.();
  } catch {
    // Nothing is lost: the widget keeps its own state
  }
}
