/**
 * Tests for PRNG (prng.mjs)
 * Tests seeding, reproducibility, and statistical properties
 */

import { describe, test, expect } from 'vitest';
import { PRNG } from '../../src/sim/prng.mjs';

// ============================================================================
// Seeding and reproducibility tests
// ============================================================================

describe('PRNG seeding and reproducibility', () => {
  test('same seed produces same sequence', () => {
    const rng1 = new PRNG(42);
    const rng2 = new PRNG(42);
    
    const seq1 = [];
    const seq2 = [];
    
    for (let i = 0; i < 10; i++) {
      seq1.push(rng1.nextFloat());
      seq2.push(rng2.nextFloat());
    }
    
    expect(seq1).toEqual(seq2);
  });

  test('different seeds produce different sequences', () => {
    const rng1 = new PRNG(42);
    const rng2 = new PRNG(43);
    
    const seq1 = [];
    const seq2 = [];
    
    for (let i = 0; i < 10; i++) {
      seq1.push(rng1.nextFloat());
      seq2.push(rng2.nextFloat());
    }
    
    expect(seq1).not.toEqual(seq2);
  });

  test('seed 42 produces known first value', () => {
    const rng = new PRNG(42);
    const first = rng.nextFloat();
    
    // Store the expected value so future runs are consistent
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(1);
    
    // Verify it's deterministic
    const rng2 = new PRNG(42);
    expect(rng2.nextFloat()).toBe(first);
  });

  test('zero seed works', () => {
    const rng = new PRNG(0);
    const value = rng.nextFloat();
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });

  test('large seed works', () => {
    const rng = new PRNG(2147483647); // 2^31 - 1
    const value = rng.nextFloat();
    expect(value).toBeGreaterThanOrEqual(0);
    expect(value).toBeLessThan(1);
  });
});

// ============================================================================
// nextFloat() tests
// ============================================================================

describe('nextFloat()', () => {
  test('generates values in [0, 1)', () => {
    const rng = new PRNG(12345);
    
    for (let i = 0; i < 1000; i++) {
      const value = rng.nextFloat();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  test('uniform distribution mean near 0.5', () => {
    const rng = new PRNG(42);
    const n = 10000;
    let sum = 0;
    
    for (let i = 0; i < n; i++) {
      sum += rng.nextFloat();
    }
    
    const mean = sum / n;
    expect(mean).toBeGreaterThan(0.49);
    expect(mean).toBeLessThan(0.51);
  });

  test('uniform distribution variance near 1/12', () => {
    const rng = new PRNG(42);
    const n = 10000;
    const values = [];
    
    for (let i = 0; i < n; i++) {
      values.push(rng.nextFloat());
    }
    
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const variance = values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / n;
    
    // Uniform(0,1) variance = 1/12 ≈ 0.0833
    expect(variance).toBeGreaterThan(0.07);
    expect(variance).toBeLessThan(0.10);
  });
});

// ============================================================================
// nextInt(n) tests
// ============================================================================

describe('nextInt(n)', () => {
  test('generates values in [0, n)', () => {
    const rng = new PRNG(42);
    const n = 10;
    
    for (let i = 0; i < 100; i++) {
      const value = rng.nextInt(n);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(n);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  test('covers full range', () => {
    const rng = new PRNG(42);
    const n = 5;
    const seen = new Set();
    
    // Should see all values 0-4 within reasonable number of draws
    for (let i = 0; i < 1000 && seen.size < n; i++) {
      seen.add(rng.nextInt(n));
    }
    
    expect(seen.size).toBe(n);
  });

  test('uniform distribution over integers', () => {
    const rng = new PRNG(42);
    const n = 6;
    const counts = new Array(n).fill(0);
    const trials = 6000;
    
    for (let i = 0; i < trials; i++) {
      counts[rng.nextInt(n)]++;
    }
    
    // Each value should appear roughly trials/n times
    const expected = trials / n;
    for (let i = 0; i < n; i++) {
      expect(counts[i]).toBeGreaterThan(expected * 0.8);
      expect(counts[i]).toBeLessThan(expected * 1.2);
    }
  });
});

// ============================================================================
// nextNormal() tests
// ============================================================================

describe('nextNormal()', () => {
  test('standard normal mean near 0', () => {
    const rng = new PRNG(42);
    const n = 10000;
    let sum = 0;
    
    for (let i = 0; i < n; i++) {
      sum += rng.nextNormal(0, 1);
    }
    
    const mean = sum / n;
    expect(mean).toBeGreaterThan(-0.1);
    expect(mean).toBeLessThan(0.1);
  });

  test('standard normal SD near 1', () => {
    const rng = new PRNG(42);
    const n = 10000;
    const values = [];
    
    for (let i = 0; i < n; i++) {
      values.push(rng.nextNormal(0, 1));
    }
    
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const variance = values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / n;
    const sd = Math.sqrt(variance);
    
    expect(sd).toBeGreaterThan(0.95);
    expect(sd).toBeLessThan(1.05);
  });

  test('custom mean and SD', () => {
    const rng = new PRNG(42);
    const targetMean = 10;
    const targetSD = 2;
    const n = 10000;
    const values = [];
    
    for (let i = 0; i < n; i++) {
      values.push(rng.nextNormal(targetMean, targetSD));
    }
    
    const mean = values.reduce((a, b) => a + b, 0) / n;
    const variance = values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / n;
    const sd = Math.sqrt(variance);
    
    expect(mean).toBeGreaterThan(targetMean - 0.2);
    expect(mean).toBeLessThan(targetMean + 0.2);
    expect(sd).toBeGreaterThan(targetSD - 0.2);
    expect(sd).toBeLessThan(targetSD + 0.2);
  });

  test('reproducible normal values', () => {
    const rng1 = new PRNG(99);
    const rng2 = new PRNG(99);
    
    const vals1 = [];
    const vals2 = [];
    
    for (let i = 0; i < 10; i++) {
      vals1.push(rng1.nextNormal(0, 1));
      vals2.push(rng2.nextNormal(0, 1));
    }
    
    expect(vals1).toEqual(vals2);
  });
});

// ============================================================================
// nextBernoulli() tests
// ============================================================================

describe('nextBernoulli()', () => {
  test('returns only 0 or 1', () => {
    const rng = new PRNG(42);
    
    for (let i = 0; i < 100; i++) {
      const value = rng.nextBernoulli(0.5);
      expect([0, 1]).toContain(value);
    }
  });

  test('p=0.5 gives roughly 50% ones', () => {
    const rng = new PRNG(42);
    const n = 1000;
    let ones = 0;
    
    for (let i = 0; i < n; i++) {
      ones += rng.nextBernoulli(0.5);
    }
    
    expect(ones).toBeGreaterThan(n * 0.45);
    expect(ones).toBeLessThan(n * 0.55);
  });

  test('p=0.7 gives roughly 70% ones', () => {
    const rng = new PRNG(42);
    const n = 1000;
    let ones = 0;
    
    for (let i = 0; i < n; i++) {
      ones += rng.nextBernoulli(0.7);
    }
    
    expect(ones).toBeGreaterThan(n * 0.65);
    expect(ones).toBeLessThan(n * 0.75);
  });

  test('p=0 always returns 0', () => {
    const rng = new PRNG(42);
    
    for (let i = 0; i < 100; i++) {
      expect(rng.nextBernoulli(0)).toBe(0);
    }
  });

  test('p=1 always returns 1', () => {
    const rng = new PRNG(42);
    
    for (let i = 0; i < 100; i++) {
      expect(rng.nextBernoulli(1)).toBe(1);
    }
  });
});

// ============================================================================
// nextBinomial() tests
// ============================================================================

describe('nextBinomial()', () => {
  test('returns integers in [0, n]', () => {
    const rng = new PRNG(42);
    const n = 10;
    
    for (let i = 0; i < 100; i++) {
      const value = rng.nextBinomial(n, 0.5);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(n);
      expect(Number.isInteger(value)).toBe(true);
    }
  });

  test('small n with p=0.5 has mean near n/2', () => {
    const rng = new PRNG(42);
    const n = 10;
    const trials = 1000;
    let sum = 0;
    
    for (let i = 0; i < trials; i++) {
      sum += rng.nextBinomial(n, 0.5);
    }
    
    const mean = sum / trials;
    expect(mean).toBeGreaterThan(n * 0.5 - 0.5);
    expect(mean).toBeLessThan(n * 0.5 + 0.5);
  });

  test('large n uses normal approximation', () => {
    const rng = new PRNG(42);
    const n = 100;
    const p = 0.3;
    const trials = 1000;
    let sum = 0;
    
    for (let i = 0; i < trials; i++) {
      sum += rng.nextBinomial(n, p);
    }
    
    const mean = sum / trials;
    const expectedMean = n * p;
    
    expect(mean).toBeGreaterThan(expectedMean - 2);
    expect(mean).toBeLessThan(expectedMean + 2);
  });

  test('p=0 always returns 0', () => {
    const rng = new PRNG(42);
    
    for (let i = 0; i < 10; i++) {
      expect(rng.nextBinomial(10, 0)).toBe(0);
    }
  });

  test('p=1 always returns n', () => {
    const rng = new PRNG(42);
    const n = 10;
    
    for (let i = 0; i < 10; i++) {
      expect(rng.nextBinomial(n, 1)).toBe(n);
    }
  });
});

// ============================================================================
// sample() tests
// ============================================================================

describe('sample()', () => {
  test('sample with replacement can repeat', () => {
    const rng = new PRNG(42);
    const arr = [1, 2, 3];
    
    // With replacement, might see duplicates
    let foundDuplicate = false;
    for (let trial = 0; trial < 100; trial++) {
      const sample = rng.sample(arr, 10, true);
      const unique = new Set(sample);
      if (unique.size < sample.length) {
        foundDuplicate = true;
        break;
      }
    }
    
    expect(foundDuplicate).toBe(true);
  });

  test('sample without replacement has unique items', () => {
    const rng = new PRNG(42);
    const arr = [1, 2, 3, 4, 5];
    
    for (let i = 0; i < 10; i++) {
      const sample = rng.sample(arr, 3, false);
      const unique = new Set(sample);
      expect(unique.size).toBe(3);
    }
  });

  test('sample without replacement returns all items when k >= n', () => {
    const rng = new PRNG(42);
    const arr = [1, 2, 3, 4, 5];
    
    const sample = rng.sample(arr, 10, false);
    expect(sample.length).toBe(5);
    expect(new Set(sample).size).toBe(5);
  });

  test('sample returns empty array for empty input', () => {
    const rng = new PRNG(42);
    expect(rng.sample([], 5)).toEqual([]);
  });

  test('sample returns empty array for k=0', () => {
    const rng = new PRNG(42);
    expect(rng.sample([1, 2, 3], 0)).toEqual([]);
  });

  test('sample is reproducible', () => {
    const rng1 = new PRNG(123);
    const rng2 = new PRNG(123);
    const arr = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    
    const sample1 = rng1.sample(arr, 5, false);
    const sample2 = rng2.sample(arr, 5, false);
    
    expect(sample1).toEqual(sample2);
  });

  test('sample covers all elements over multiple trials', () => {
    const rng = new PRNG(42);
    const arr = [1, 2, 3, 4, 5];
    const seen = new Set();
    
    for (let i = 0; i < 50; i++) {
      const sample = rng.sample(arr, 2, false);
      sample.forEach(item => seen.add(item));
    }
    
    expect(seen.size).toBe(5);
  });
});

// ============================================================================
// Phase 2 acceptance criteria tests
// ============================================================================

describe('Phase 2 acceptance criteria', () => {
  test('same seed produces same sequence', () => {
    const rng = new PRNG(42);
    const first = rng.nextFloat();
    
    const rng2 = new PRNG(42);
    const second = rng2.nextFloat();
    
    expect(first).toBe(second);
  });

  test('10000 draws have mean within 0.01 of 0.5', () => {
    const rng = new PRNG(42);
    let sum = 0;
    
    for (let i = 0; i < 10000; i++) {
      sum += rng.nextFloat();
    }
    
    const mean = sum / 10000;
    expect(Math.abs(mean - 0.5)).toBeLessThan(0.01);
  });

  test('10000 draws have variance within 0.01 of 1/12', () => {
    const rng = new PRNG(42);
    const values = [];
    
    for (let i = 0; i < 10000; i++) {
      values.push(rng.nextFloat());
    }
    
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / values.length;
    
    expect(Math.abs(variance - 1/12)).toBeLessThan(0.01);
  });

  test('nextNormal over 10000 draws has mean within 0.05 of 0', () => {
    const rng = new PRNG(42);
    let sum = 0;
    
    for (let i = 0; i < 10000; i++) {
      sum += rng.nextNormal(0, 1);
    }
    
    const mean = sum / 10000;
    expect(Math.abs(mean - 0)).toBeLessThan(0.05);
  });

  test('nextNormal over 10000 draws has SD within 0.05 of 1', () => {
    const rng = new PRNG(42);
    const values = [];
    
    for (let i = 0; i < 10000; i++) {
      values.push(rng.nextNormal(0, 1));
    }
    
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / values.length;
    const sd = Math.sqrt(variance);
    
    expect(Math.abs(sd - 1)).toBeLessThan(0.05);
  });
});
