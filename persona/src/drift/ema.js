"use strict";

// EMA smoothing factor — configurable, default per spec Section 4.4.2
const EMA_ALPHA = parseFloat(process.env.EMA_ALPHA || "0.3");

/**
 * Compute Exponential Moving Average over a series of floats.
 *
 * Formula: EMA_t = alpha * value_t + (1 - alpha) * EMA_(t-1)
 * Initialised with the first value in the series.
 *
 * @param {number[]} series  - ordered list of signal values, oldest first
 * @param {number}   alpha   - smoothing factor (0 < alpha <= 1)
 * @returns {number}          - final EMA value
 */
function computeEMA(series, alpha = EMA_ALPHA) {
  if (!series || series.length === 0) {
    throw new Error("[ema] Cannot compute EMA on an empty series");
  }
  let ema = series[0];
  for (let i = 1; i < series.length; i++) {
    ema = alpha * series[i] + (1 - alpha) * ema;
  }
  return ema;
}

/**
 * Apply EMA smoothing to each dimension of a vector series.
 * Each element in vectorSeries is a number[].
 * All vectors must have the same dimensionality.
 *
 * @param {number[][]} vectorSeries - array of vectors, oldest first
 * @param {number}     alpha
 * @returns {number[]}               - smoothed vector
 */
function smoothVector(vectorSeries, alpha = EMA_ALPHA) {
  if (!vectorSeries || vectorSeries.length === 0) {
    throw new Error("[ema] Cannot smooth an empty vector series");
  }

  const dim = vectorSeries[0].length;
  const smoothed = new Array(dim);

  for (let d = 0; d < dim; d++) {
    const dimensionSeries = vectorSeries.map((v) => v[d]);
    smoothed[d] = computeEMA(dimensionSeries, alpha);
  }

  return smoothed;
}

module.exports = { computeEMA, smoothVector, EMA_ALPHA };