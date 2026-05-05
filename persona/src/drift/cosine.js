"use strict";

/**
 * Compute cosine similarity between two vectors of equal length.
 * Returns a value in [-1, 1]. For normalized embeddings it is always [0, 1].
 *
 * @param {number[]} a
 * @param {number[]} b
 * @returns {number}
 */
function cosineSimilarity(a, b) {
  if (a.length !== b.length) {
    throw new Error(`[cosine] Vector length mismatch: ${a.length} vs ${b.length}`);
  }

  let dot  = 0;
  let magA = 0;
  let magB = 0;

  for (let i = 0; i < a.length; i++) {
    dot  += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }

  const magnitude = Math.sqrt(magA) * Math.sqrt(magB);
  if (magnitude === 0) return 0; // zero vector — treat as maximally dissimilar to anything

  return dot / magnitude;
}

/**
 * Cosine distance = 1 - cosine_similarity.
 * Used as the drift score: 0 = identical, 1 = maximally different.
 *
 * @param {number[]} baseline - historical baseline vector
 * @param {number[]} current  - current behavioral vector
 * @returns {number}           - distance in [0, 1]
 */
function cosineDistance(baseline, current) {
  return 1 - cosineSimilarity(baseline, current);
}

module.exports = { cosineSimilarity, cosineDistance };