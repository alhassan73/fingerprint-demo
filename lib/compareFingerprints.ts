/**
 * lib/compareFingerprints.ts
 *
 * Pure, client-side comparison of two fingerprint IDs. No I/O, no storage.
 */

export interface ComparisonResult {
  /** True when the two fingerprint IDs are byte-for-byte identical. */
  exactMatch: boolean;
  /** Similarity as an integer percentage in [0, 100]. */
  similarityScore: number;
}

/**
 * Levenshtein edit distance between two strings (iterative, O(n) memory).
 */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  // Single rolling row of size n+1.
  const row: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prevDiag = row[0]; // dp[i-1][j-1]
    row[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = row[j]; // dp[i-1][j] before overwrite
      row[j] =
        a[i - 1] === b[j - 1]
          ? prevDiag
          : 1 + Math.min(prevDiag, row[j], row[j - 1]);
      prevDiag = temp;
    }
  }
  return row[n];
}

/**
 * Normalized string similarity in [0, 1] using edit distance.
 * 1 = identical, 0 = maximally different.
 */
function stringSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/**
 * Compare two fingerprint IDs.
 *
 * NOTE on the similarity score: ThumbmarkJS produces a cryptographic-style
 * HASH, where changing even one input bit changes ~half the output. So in
 * practice this score is effectively binary — ~100% for the same device, and a
 * low single/double-digit value for any different device (two unrelated hex
 * hashes share ~1/16 of characters by chance). A *semantically* meaningful
 * partial-similarity score would require comparing the raw fingerprint
 * components, not the final hash. The string-distance score here is included
 * because the spec asks for it and is useful for visualizing exact vs. not.
 */
export function compareFingerprints(a: string, b: string): ComparisonResult {
  const exactMatch = a === b;
  const similarityScore = exactMatch
    ? 100
    : Math.round(stringSimilarity(a, b) * 100);

  return { exactMatch, similarityScore };
}
