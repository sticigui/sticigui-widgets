import { describe, it, expect } from 'vitest';
import { firstSet, numberSetting, booleanSetting, findChoice, allowedChoices } from '../../src/utils/settings.mjs';

const model = (state) => ({ get: (k) => state[k] });

const CHOICES = [
  { value: 'sum', label: 'Sample Sum' },
  { value: 'mean', label: 'Sample Mean' },
  { value: 't', label: 'Sample t' },
  { value: 'variance', label: 'Sample S-Squared', aliases: ['s-squared'] },
  { value: 'chi_square', label: 'Sample Chi-Squared', aliases: ['chi-squared'] },
];
const values = (cs) => cs.map((c) => c.value);

describe('reading settings under several names', () => {
  it('takes the first name that is set', () => {
    expect(firstSet(model({ sampleSize: 3 }), ['sample_size', 'sampleSize'])).toBe(3);
    expect(firstSet(model({ sample_size: 4, sampleSize: 3 }), ['sample_size', 'sampleSize'])).toBe(4);
    expect(firstSet(model({ sample_size: null, sampleSize: '' }), ['sample_size', 'sampleSize'])).toBeUndefined();
  });

  it('reads numbers given as strings, as pages computed them', () => {
    expect(numberSetting(model({ sampleSize: '25' }), ['sampleSize'], 5)).toBe(25);
    expect(numberSetting(model({ hiLiteLo: ' -1.5 ' }), ['hiLiteLo'], null)).toBe(-1.5);
    expect(numberSetting(model({ sampleSize: 'many' }), ['sampleSize'], 5)).toBe(5);
    expect(numberSetting(model({}), ['sampleSize'], 5)).toBe(5);
  });

  it('reads booleans given as strings', () => {
    expect(booleanSetting(model({ replace: 'false' }), ['replace'], true)).toBe(false);
    expect(booleanSetting(model({ replace: false }), ['replace'], true)).toBe(false);
    expect(booleanSetting(model({ replace: 'maybe' }), ['replace'], true)).toBe(true);
  });
});

describe('choices', () => {
  it('finds a choice by value, label or alias, ignoring case', () => {
    expect(findChoice('mean', CHOICES).value).toBe('mean');
    expect(findChoice('Sample S-Squared', CHOICES).value).toBe('variance');
    expect(findChoice('CHI-SQUARED', CHOICES).value).toBe('chi_square');
    expect(findChoice('median', CHOICES)).toBeUndefined();
  });

  it('allows every choice for "all" or nothing', () => {
    expect(values(allowedChoices('all', CHOICES))).toEqual(values(CHOICES));
    expect(values(allowedChoices(undefined, CHOICES))).toEqual(values(CHOICES));
  });

  it('allows the choices a string names, as the original matched them', () => {
    expect(values(allowedChoices('sum mean', CHOICES))).toEqual(['sum', 'mean']);
    expect(values(allowedChoices('mean sum s-squared', CHOICES))).toEqual(['sum', 'mean', 'variance']);
    expect(values(allowedChoices('chi-squared', CHOICES))).toEqual(['chi_square']);
    expect(values(allowedChoices('Sample Mean', CHOICES))).toEqual(['mean']);
  });

  it('allows the choices a list names', () => {
    expect(values(allowedChoices(['t', 'Sample Sum'], CHOICES))).toEqual(['sum', 't']);
  });

  it('never allows none', () => {
    expect(values(allowedChoices('median', CHOICES))).toEqual(values(CHOICES));
  });
});
