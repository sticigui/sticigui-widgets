/**
 * Tests for stats-math.mjs
 * Tests all statistical functions with known reference values
 */

import { describe, test, expect } from 'vitest';
import {
  // Normal distribution
  normalPDF,
  normalCDF,
  normalCDFRange,
  normalQuantile,
  // Binomial distribution
  binomialPMF,
  binomialCDF,
  binomialCDFRange,
  // Chi-square distribution
  chiSquarePDF,
  chiSquareCDF,
  chiSquareCDFRange,
  // Student's t distribution
  tPDF,
  tCDF,
  tCDFRange,
  // Other distributions
  exponentialCDFRange,
  geometricCDFRange,
  hypergeometricCDFRange,
  negativeBinomialCDFRange,
  poissonCDFRange,
  // Summary statistics
  mean,
  sd,
  sampleSD,
  sampleVariance,
  correlation,
  linearRegression,
} from '../../src/math/stats-math.mjs';

// ============================================================================
// Normal distribution tests
// ============================================================================

describe('Normal distribution', () => {
  test('normalPDF at mean', () => {
    // PDF of N(0,1) at x=0 should be 1/sqrt(2π) ≈ 0.3989
    expect(normalPDF(0, 0, 1)).toBeCloseTo(0.3989423, 6);
  });

  test('normalPDF with different parameters', () => {
    // N(5, 2) at x=5
    expect(normalPDF(5, 5, 2)).toBeCloseTo(0.19947, 5);
  });

  test('normalCDF at mean', () => {
    // CDF of N(0,1) at x=0 should be 0.5
    expect(normalCDF(0, 0, 1)).toBeCloseTo(0.5, 6);
  });

  test('normalCDF at 1.96', () => {
    // CDF of N(0,1) at x=1.96 should be ~0.975
    expect(normalCDF(1.96, 0, 1)).toBeCloseTo(0.975, 3);
  });

  test('normalCDF at -1.96', () => {
    // CDF of N(0,1) at x=-1.96 should be ~0.025
    expect(normalCDF(-1.96, 0, 1)).toBeCloseTo(0.025, 3);
  });

  test('normalCDFRange symmetric around mean', () => {
    // P(-1 ≤ X ≤ 1) for N(0,1) should be ~0.6827
    expect(normalCDFRange(-1, 1, 0, 1)).toBeCloseTo(0.6827, 3);
  });

  test('normalCDFRange 95% interval', () => {
    // P(-1.96 ≤ X ≤ 1.96) for N(0,1) should be ~0.95
    expect(normalCDFRange(-1.96, 1.96, 0, 1)).toBeCloseTo(0.95, 3);
  });

  test('normalQuantile at 0.5', () => {
    // Median of N(0,1) should be 0
    expect(normalQuantile(0.5, 0, 1)).toBeCloseTo(0, 6);
  });

  test('normalQuantile at 0.975', () => {
    // 97.5th percentile of N(0,1) should be ~1.96
    expect(normalQuantile(0.975, 0, 1)).toBeCloseTo(1.96, 2);
  });
});

// ============================================================================
// Binomial distribution tests
// ============================================================================

describe('Binomial distribution', () => {
  test('binomialPMF exactly 5 out of 10', () => {
    // P(X = 5) for Binomial(10, 0.5) = C(10,5) * 0.5^10 = 252/1024
    expect(binomialPMF(5, 10, 0.5)).toBeCloseTo(0.24609375, 8);
  });

  test('binomialPMF exactly 0 out of 10', () => {
    // P(X = 0) for Binomial(10, 0.5) = 0.5^10
    expect(binomialPMF(0, 10, 0.5)).toBeCloseTo(0.0009765625, 8);
  });

  test('binomialPMF all successes', () => {
    // P(X = 10) for Binomial(10, 0.5) = 0.5^10
    expect(binomialPMF(10, 10, 0.5)).toBeCloseTo(0.0009765625, 8);
  });

  test('binomialCDF at or below 5', () => {
    // P(X ≤ 5) for Binomial(10, 0.5)
    expect(binomialCDF(5, 10, 0.5)).toBeCloseTo(0.623046875, 6);
  });

  test('binomialCDFRange 3 to 7', () => {
    // P(3 ≤ X ≤ 7) for Binomial(10, 0.5)
    const p = binomialCDFRange(3, 7, 10, 0.5);
    expect(p).toBeGreaterThan(0.8);
    expect(p).toBeLessThan(1.0);
  });

  test('binomialCDFRange from 0', () => {
    // P(0 ≤ X ≤ 3) should equal CDF(3)
    const rangeProb = binomialCDFRange(0, 3, 10, 0.5);
    const cdfProb = binomialCDF(3, 10, 0.5);
    expect(rangeProb).toBeCloseTo(cdfProb, 6);
  });
});

// ============================================================================
// Chi-square distribution tests
// ============================================================================

describe('Chi-square distribution', () => {
  test('chiSquarePDF at mode', () => {
    // For df=3, mode is at df-2 = 1
    const pdf = chiSquarePDF(1, 3);
    expect(pdf).toBeGreaterThan(0);
  });

  test('chiSquareCDF critical value', () => {
    // P(X ≤ 3.841) for χ²(1) should be ~0.95
    expect(chiSquareCDF(3.841, 1)).toBeCloseTo(0.95, 2);
  });

  test('chiSquareCDF at 0', () => {
    // CDF at 0 should be 0
    expect(chiSquareCDF(0, 5)).toBeCloseTo(0, 6);
  });

  test('chiSquareCDFRange', () => {
    // P(1 ≤ X ≤ 5) for χ²(3)
    const p = chiSquareCDFRange(1, 5, 3);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });
});

// ============================================================================
// Student's t distribution tests
// ============================================================================

describe('Student\'s t distribution', () => {
  test('tPDF at 0', () => {
    // PDF at 0 should be positive and symmetric
    expect(tPDF(0, 5)).toBeGreaterThan(0);
  });

  test('tCDF at 0', () => {
    // CDF at 0 should be 0.5 (symmetric distribution)
    expect(tCDF(0, 10)).toBeCloseTo(0.5, 6);
  });

  test('tCDF critical value', () => {
    // For df=10, 97.5th percentile is ~2.228
    expect(tCDF(2.228, 10)).toBeCloseTo(0.975, 2);
  });

  test('tCDFRange symmetric', () => {
    // P(-2 ≤ X ≤ 2) for t(10)
    const p = tCDFRange(-2, 2, 10);
    expect(p).toBeGreaterThan(0.9);
    expect(p).toBeLessThan(1.0);
  });
});

// ============================================================================
// Other distributions tests
// ============================================================================

describe('Other distributions', () => {
  test('exponentialCDFRange', () => {
    // P(0.5 ≤ X ≤ 1.5) for Exp(1)
    const p = exponentialCDFRange(0.5, 1.5, 1);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  test('geometricCDFRange', () => {
    // P(1 ≤ X ≤ 3) for Geometric(0.5)
    const p = geometricCDFRange(1, 3, 0.5);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  test('geometricCDFRange invalid range', () => {
    // P(5 ≤ X ≤ 3) should be 0
    expect(geometricCDFRange(5, 3, 0.5)).toBe(0);
  });

  test('hypergeometricCDFRange', () => {
    // P(2 ≤ X ≤ 4) for Hypergeometric(N=50, K=20, n=10)
    const p = hypergeometricCDFRange(2, 4, 50, 20, 10);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  test('negativeBinomialCDFRange', () => {
    // P(1 ≤ X ≤ 5) for NegBin(r=3, p=0.5)
    const p = negativeBinomialCDFRange(1, 5, 3, 0.5);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  test('poissonCDFRange', () => {
    // P(2 ≤ X ≤ 5) for Poisson(λ=3)
    const p = poissonCDFRange(2, 5, 3);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  test('poissonCDFRange from 0', () => {
    // P(0 ≤ X ≤ 2) for Poisson(λ=3)
    const p = poissonCDFRange(0, 2, 3);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
  });

  test('poissonCDFRange stays finite for large λ and bounds', () => {
    // jstat returned Infinity for P(X ≤ 149 | λ = 150) and NaN past k = 170
    expect(poissonCDFRange(0, 149, 150)).toBeCloseTo(0.4891417702506, 10);
    expect(poissonCDFRange(0, 300, 30)).toBeCloseTo(1, 12);
    expect(poissonCDFRange(140, 160, 150)).toBeCloseTo(0.6088027, 6);
  });

  test('binomialPMF is 0 outside 0..n', () => {
    expect(binomialPMF(-1, 10, 0.5)).toBe(0);
    expect(binomialPMF(11, 10, 0.5)).toBe(0);
  });
});

// ============================================================================
// Summary statistics tests
// ============================================================================

describe('Summary statistics', () => {
  test('mean of simple array', () => {
    expect(mean([1, 2, 3, 4, 5])).toBeCloseTo(3, 6);
  });

  test('mean of single value', () => {
    expect(mean([7])).toBeCloseTo(7, 6);
  });

  test('mean of empty array', () => {
    expect(mean([])).toBeNaN();
  });

  test('sd population', () => {
    // SD of [1, 2, 3, 4, 5] with population formula
    // variance = ((1-3)² + (2-3)² + (3-3)² + (4-3)² + (5-3)²) / 5 = 10/5 = 2
    // sd = sqrt(2) ≈ 1.414
    expect(sd([1, 2, 3, 4, 5])).toBeCloseTo(1.414, 3);
  });

  test('sampleSD', () => {
    // SD of [1, 2, 3, 4, 5] with sample formula (n-1)
    // variance = 10/4 = 2.5
    // sd = sqrt(2.5) ≈ 1.581
    expect(sampleSD([1, 2, 3, 4, 5])).toBeCloseTo(1.581, 3);
  });

  test('sampleVariance', () => {
    // Variance of [1, 2, 3, 4, 5] with sample formula
    expect(sampleVariance([1, 2, 3, 4, 5])).toBeCloseTo(2.5, 6);
  });

  test('correlation perfect positive', () => {
    expect(correlation([1, 2, 3], [2, 4, 6])).toBeCloseTo(1, 6);
  });

  test('correlation perfect negative', () => {
    expect(correlation([1, 2, 3], [6, 4, 2])).toBeCloseTo(-1, 6);
  });

  test('correlation no relationship', () => {
    // Perfectly uncorrelated
    expect(correlation([1, 2, 3, 4, 5], [3, 3, 3, 3, 3])).toBeNaN();
  });

  test('correlation mismatched lengths', () => {
    expect(correlation([1, 2, 3], [1, 2])).toBeNaN();
  });

  test('linearRegression perfect fit', () => {
    // y = 2x + 1
    const result = linearRegression([1, 2, 3], [3, 5, 7]);
    expect(result.slope).toBeCloseTo(2, 6);
    expect(result.intercept).toBeCloseTo(1, 6);
    expect(result.r).toBeCloseTo(1, 6);
    expect(result.r2).toBeCloseTo(1, 6);
  });

  test('linearRegression horizontal line', () => {
    // No relationship (constant y)
    const result = linearRegression([1, 2, 3], [5, 5, 5]);
    expect(result.slope).toBeCloseTo(0, 6);
    expect(result.intercept).toBeCloseTo(5, 6);
  });

  test('linearRegression empty arrays', () => {
    const result = linearRegression([], []);
    expect(result.slope).toBeNaN();
    expect(result.intercept).toBeNaN();
    expect(result.r).toBeNaN();
    expect(result.r2).toBeNaN();
  });

  test('linearRegression mismatched lengths', () => {
    const result = linearRegression([1, 2, 3], [1, 2]);
    expect(result.slope).toBeNaN();
    expect(result.intercept).toBeNaN();
    expect(result.r).toBeNaN();
    expect(result.r2).toBeNaN();
  });
});

// ============================================================================
// Acceptance criteria tests (from plan)
// ============================================================================

describe('Phase 1 acceptance criteria', () => {
  test('normalCDF(1.96) within 0.001 of 0.975', () => {
    const result = normalCDF(1.96);
    expect(Math.abs(result - 0.975)).toBeLessThan(0.001);
  });

  test('binomialPMF(5, 10, 0.5) within 1e-8 of 0.24609375', () => {
    const result = binomialPMF(5, 10, 0.5);
    expect(Math.abs(result - 0.24609375)).toBeLessThan(1e-8);
  });

  test('chiSquareCDF(3.841, 1) within 0.001 of 0.95', () => {
    const result = chiSquareCDF(3.841, 1);
    expect(Math.abs(result - 0.95)).toBeLessThan(0.001);
  });
});
