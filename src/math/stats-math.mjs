/**
 * Statistical mathematics library
 * Distribution functions come from stdlib (https://stdlib.io), one package per
 * function so bundles include only what is used. Summary statistics are
 * computed directly. All functions are pure (no side effects).
 */

import normalPdf from '@stdlib/stats-base-dists-normal-pdf';
import normalCdf from '@stdlib/stats-base-dists-normal-cdf';
import normalInv from '@stdlib/stats-base-dists-normal-quantile';
import binomialPmf from '@stdlib/stats-base-dists-binomial-pmf';
import binomialCdf from '@stdlib/stats-base-dists-binomial-cdf';
import chisquarePdf from '@stdlib/stats-base-dists-chisquare-pdf';
import chisquareCdf from '@stdlib/stats-base-dists-chisquare-cdf';
import tPdf from '@stdlib/stats-base-dists-t-pdf';
import tCdf from '@stdlib/stats-base-dists-t-cdf';
import tInv from '@stdlib/stats-base-dists-t-quantile';
import exponentialCdf from '@stdlib/stats-base-dists-exponential-cdf';
import hypergeometricPmf from '@stdlib/stats-base-dists-hypergeometric-pmf';
import negativeBinomialCdf from '@stdlib/stats-base-dists-negative-binomial-cdf';
import poissonCdf from '@stdlib/stats-base-dists-poisson-cdf';

// ============================================================================
// Normal distribution
// ============================================================================

/**
 * Normal probability density function
 * @param {number} x - value
 * @param {number} mean - mean (default 0)
 * @param {number} sd - standard deviation (default 1)
 * @returns {number} PDF value at x
 */
export function normalPDF(x, mean = 0, sd = 1) {
  return normalPdf(x, mean, sd);
}

/**
 * Normal cumulative distribution function P(X ≤ x)
 * @param {number} x - value
 * @param {number} mean - mean (default 0)
 * @param {number} sd - standard deviation (default 1)
 * @returns {number} CDF value at x
 */
export function normalCDF(x, mean = 0, sd = 1) {
  return normalCdf(x, mean, sd);
}

/**
 * Normal CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound
 * @param {number} hi - upper bound
 * @param {number} mean - mean
 * @param {number} sd - standard deviation
 * @returns {number} probability in range
 */
export function normalCDFRange(lo, hi, mean, sd) {
  return normalCDF(hi, mean, sd) - normalCDF(lo, mean, sd);
}

/**
 * Normal quantile function (inverse CDF)
 * @param {number} p - probability (0 to 1)
 * @param {number} mean - mean (default 0)
 * @param {number} sd - standard deviation (default 1)
 * @returns {number} x value such that P(X ≤ x) = p
 */
export function normalQuantile(p, mean = 0, sd = 1) {
  return normalInv(p, mean, sd);
}

// ============================================================================
// Binomial distribution
// ============================================================================

/**
 * Binomial probability mass function
 * @param {number} k - number of successes
 * @param {number} n - number of trials
 * @param {number} p - probability of success
 * @returns {number} P(X = k)
 */
export function binomialPMF(k, n, p) {
  return binomialPmf(k, n, p);
}

/**
 * Binomial cumulative distribution function P(X ≤ k)
 * @param {number} k - number of successes
 * @param {number} n - number of trials
 * @param {number} p - probability of success
 * @returns {number} P(X ≤ k)
 */
export function binomialCDF(k, n, p) {
  return binomialCdf(k, n, p);
}

/**
 * Binomial CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound (inclusive)
 * @param {number} hi - upper bound (inclusive)
 * @param {number} n - number of trials
 * @param {number} p - probability of success
 * @returns {number} probability in range
 */
export function binomialCDFRange(lo, hi, n, p) {
  if (lo > hi) return 0;
  if (lo === 0) {
    return binomialCDF(hi, n, p);
  }
  return binomialCDF(hi, n, p) - binomialCDF(lo - 1, n, p);
}

// ============================================================================
// Chi-square distribution
// ============================================================================

/**
 * Chi-square probability density function
 * @param {number} x - value (x ≥ 0)
 * @param {number} df - degrees of freedom
 * @returns {number} PDF value at x
 */
export function chiSquarePDF(x, df) {
  return chisquarePdf(x, df);
}

/**
 * Chi-square cumulative distribution function P(X ≤ x)
 * @param {number} x - value
 * @param {number} df - degrees of freedom
 * @returns {number} CDF value at x
 */
export function chiSquareCDF(x, df) {
  return chisquareCdf(x, df);
}

/**
 * Chi-square CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound
 * @param {number} hi - upper bound
 * @param {number} df - degrees of freedom
 * @returns {number} probability in range
 */
export function chiSquareCDFRange(lo, hi, df) {
  return chiSquareCDF(hi, df) - chiSquareCDF(lo, df);
}

// ============================================================================
// Student's t distribution
// ============================================================================

/**
 * Student's t probability density function
 * @param {number} x - value
 * @param {number} df - degrees of freedom
 * @returns {number} PDF value at x
 */
export function tPDF(x, df) {
  return tPdf(x, df);
}

/**
 * Student's t cumulative distribution function P(X ≤ x)
 * @param {number} x - value
 * @param {number} df - degrees of freedom
 * @returns {number} CDF value at x
 */
export function tCDF(x, df) {
  return tCdf(x, df);
}

/**
 * Student's t CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound
 * @param {number} hi - upper bound
 * @param {number} df - degrees of freedom
 * @returns {number} probability in range
 */
export function tCDFRange(lo, hi, df) {
  return tCDF(hi, df) - tCDF(lo, df);
}

/**
 * Student's t quantile function (inverse CDF)
 * @param {number} p - probability (0 to 1)
 * @param {number} df - degrees of freedom
 * @returns {number} quantile value
 */
export function tQuantile(p, df) {
  return tInv(p, df);
}

// ============================================================================
// Exponential distribution
// ============================================================================

/**
 * Exponential CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound
 * @param {number} hi - upper bound
 * @param {number} rate - rate parameter (lambda)
 * @returns {number} probability in range
 */
export function exponentialCDFRange(lo, hi, rate) {
  return exponentialCdf(hi, rate) - exponentialCdf(lo, rate);
}

/**
 * Exponential cumulative distribution function P(X ≤ x)
 * @param {number} x - upper bound
 * @param {number} rate - rate parameter
 * @returns {number} cumulative probability
 */
export function exponentialCDF(x, rate) {
  return exponentialCdf(x, rate);
}

// ============================================================================
// Geometric distribution
// ============================================================================

/**
 * Geometric CDF range P(lo ≤ X ≤ hi)
 * Number of trials until first success
 * @param {number} lo - lower bound (inclusive)
 * @param {number} hi - upper bound (inclusive)
 * @param {number} p - probability of success
 * @returns {number} probability in range
 */
export function geometricCDFRange(lo, hi, p) {
  if (lo > hi) return 0;
  
  // Implement geometric distribution manually
  // P(X = k) = (1-p)^(k-1) * p for k = 1, 2, 3, ...
  let sum = 0;
  for (let k = lo; k <= hi; k++) {
    sum += Math.pow(1 - p, k - 1) * p;
  }
  return sum;
}

/**
 * Geometric cumulative distribution function P(X ≤ k)
 * Number of trials until first success
 * @param {number} k - upper bound
 * @param {number} p - probability of success
 * @returns {number} cumulative probability
 */
export function geometricCDF(k, p) {
  let sum = 0;
  for (let i = 1; i <= k; i++) {
    sum += Math.pow(1 - p, i - 1) * p;
  }
  return sum;
}

// ============================================================================
// Hypergeometric distribution
// ============================================================================

/**
 * Hypergeometric CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound (inclusive)
 * @param {number} hi - upper bound (inclusive)
 * @param {number} N - population size
 * @param {number} K - number of success states in population
 * @param {number} n - number of draws
 * @returns {number} probability in range
 */
export function hypergeometricCDFRange(lo, hi, N, K, n) {
  if (lo > hi) return 0;
  let sum = 0;
  for (let k = lo; k <= hi; k++) {
    sum += hypergeometricPmf(k, N, K, n);
  }
  return sum;
}

/**
 * Hypergeometric cumulative distribution function P(X ≤ k)
 * @param {number} k - upper bound
 * @param {number} N - population size
 * @param {number} K - number of success states in population
 * @param {number} n - number of draws
 * @returns {number} cumulative probability
 */
export function hypergeometricCDF(k, N, K, n) {
  let sum = 0;
  for (let i = 0; i <= k; i++) {
    sum += hypergeometricPmf(i, N, K, n);
  }
  return sum;
}

// ============================================================================
// Negative binomial distribution
// ============================================================================

/**
 * Negative binomial CDF range P(lo ≤ X ≤ hi)
 * Number of failures before r successes
 * @param {number} lo - lower bound (inclusive)
 * @param {number} hi - upper bound (inclusive)
 * @param {number} r - number of successes
 * @param {number} p - probability of success
 * @returns {number} probability in range
 */
export function negativeBinomialCDFRange(lo, hi, r, p) {
  if (lo > hi) return 0;
  if (lo === 0) {
    return negativeBinomialCdf(hi, r, p);
  }
  return negativeBinomialCdf(hi, r, p) - negativeBinomialCdf(lo - 1, r, p);
}

/**
 * Negative binomial cumulative distribution function P(X ≤ k)
 * Number of failures before r successes
 * @param {number} k - upper bound
 * @param {number} r - number of successes
 * @param {number} p - probability of success
 * @returns {number} cumulative probability
 */
export function negativeBinomialCDF(k, r, p) {
  return negativeBinomialCdf(k, r, p);
}

// ============================================================================
// Poisson distribution
// ============================================================================

/**
 * Poisson CDF range P(lo ≤ X ≤ hi)
 * @param {number} lo - lower bound (inclusive)
 * @param {number} hi - upper bound (inclusive)
 * @param {number} lambda - rate parameter
 * @returns {number} probability in range
 */
export function poissonCDFRange(lo, hi, lambda) {
  if (lo > hi) return 0;
  if (lo === 0) {
    return poissonCdf(hi, lambda);
  }
  return poissonCdf(hi, lambda) - poissonCdf(lo - 1, lambda);
}

/**
 * Poisson cumulative distribution function P(X ≤ k)
 * @param {number} k - upper bound
 * @param {number} lambda - rate parameter
 * @returns {number} cumulative probability
 */
export function poissonCDF(k, lambda) {
  return poissonCdf(k, lambda);
}

// ============================================================================
// Summary statistics
// ============================================================================

/**
 * Mean (average) of an array
 * @param {number[]} arr - array of numbers
 * @returns {number} mean
 */
export function mean(arr) {
  if (!arr || arr.length === 0) return NaN;
  let sum = 0;
  for (const v of arr) sum += v;
  return sum / arr.length;
}

// Σ(x − mean)², computed around the mean for accuracy
function sumSquaredDeviations(arr) {
  const m = mean(arr);
  let ss = 0;
  for (const v of arr) ss += (v - m) * (v - m);
  return ss;
}

/**
 * The pth percentile of a list, as the SticiGui textbook defines it and the
 * original's percentile() computed it: the smallest value at least p% of the
 * list is at or below, i.e. the ceil(p·n/100)th smallest (the smallest for
 * p = 0).
 * @param {number[]} arr
 * @param {number} p - percent, 0 to 100
 * @returns {number}
 */
export function percentile(arr, p) {
  if (!arr || arr.length === 0) return NaN;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length, Math.max(Math.ceil(p * sorted.length / 100), 1)) - 1];
}

/**
 * Population standard deviation
 * @param {number[]} arr - array of numbers
 * @returns {number} population SD
 */
export function sd(arr) {
  if (!arr || arr.length === 0) return NaN;
  return Math.sqrt(sumSquaredDeviations(arr) / arr.length);
}

/**
 * Sample standard deviation (n-1 denominator)
 * @param {number[]} arr - array of numbers
 * @returns {number} sample SD
 */
export function sampleSD(arr) {
  if (!arr || arr.length === 0) return NaN;
  return Math.sqrt(sumSquaredDeviations(arr) / (arr.length - 1));
}

/**
 * Sample variance (n-1 denominator)
 * @param {number[]} arr - array of numbers
 * @returns {number} sample variance
 */
export function sampleVariance(arr) {
  if (!arr || arr.length === 0) return NaN;
  return sumSquaredDeviations(arr) / (arr.length - 1);
}

/**
 * Correlation coefficient between two arrays
 * @param {number[]} xArr - x values
 * @param {number[]} yArr - y values
 * @returns {number} correlation coefficient r
 */
export function correlation(xArr, yArr) {
  if (!xArr || !yArr || xArr.length === 0 || yArr.length === 0) return NaN;
  if (xArr.length !== yArr.length) return NaN;
  const mx = mean(xArr);
  const my = mean(yArr);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xArr.length; i++) {
    const dx = xArr[i] - mx;
    const dy = yArr[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxy / Math.sqrt(sxx * syy);
}

/**
 * Linear regression (ordinary least squares)
 * @param {number[]} xArr - x values
 * @param {number[]} yArr - y values
 * @returns {{slope: number, intercept: number, r: number, r2: number}} regression results
 */
export function linearRegression(xArr, yArr) {
  if (!xArr || !yArr || xArr.length === 0 || yArr.length === 0) {
    return { slope: NaN, intercept: NaN, r: NaN, r2: NaN };
  }
  if (xArr.length !== yArr.length) {
    return { slope: NaN, intercept: NaN, r: NaN, r2: NaN };
  }

  const n = xArr.length;
  const xMean = mean(xArr);
  const yMean = mean(yArr);
  
  let numerator = 0;
  let denominator = 0;
  
  for (let i = 0; i < n; i++) {
    numerator += (xArr[i] - xMean) * (yArr[i] - yMean);
    denominator += (xArr[i] - xMean) * (xArr[i] - xMean);
  }
  
  const slope = denominator === 0 ? NaN : numerator / denominator;
  const intercept = yMean - slope * xMean;
  const r = correlation(xArr, yArr);
  const r2 = r * r;
  
  return { slope, intercept, r, r2 };
}
