import type { Landmark } from './fingerprinter.ts';

export interface MatchResult {
  /** Estimated offset in seconds: referenceTime = queryTime + offset. NaN if no candidate. */
  offset: number;
  /** Number of query landmarks that voted for the winning offset (±1 bin). */
  score: number;
  /** Best score among offsets at least `exclusion` bins away from the winner. */
  secondScore: number;
  /** Number of landmarks in the query. */
  queryCount: number;
  /** score / max(secondScore, 1) */
  ratio: number;
  /** true when score and ratio pass the thresholds. */
  confident: boolean;
}

export interface MatchOptions {
  /** Histogram bin width (s). Default: one frame (16 ms). */
  binSeconds?: number;
  minScore?: number;
  minRatio?: number;
  /** Bins around the winner excluded when finding the runner-up. */
  exclusion?: number;
  /** Only consider reference landmarks whose time lies in [minRefTime, maxRefTime]. */
  minRefTime?: number;
  maxRefTime?: number;
}

export const DEFAULT_MATCH: Required<Omit<MatchOptions, 'minRefTime' | 'maxRefTime'>> = {
  binSeconds: 0.016,
  minScore: 12,
  minRatio: 3,
  exclusion: 4,
};

/**
 * Inverted index of reference landmarks (hash -> times).
 * Memory ~ 12 bytes per landmark; a 2 h movie at ~180 landmarks/s ≈ 15 MB worst case.
 */
export class LandmarkIndex {
  private readonly map = new Map<number, number[]>();
  private count = 0;
  minTime = Infinity;
  maxTime = -Infinity;

  add(landmarks: Iterable<Landmark>, timeOffset = 0): void {
    for (const l of landmarks) {
      const t = l.t + timeOffset;
      let arr = this.map.get(l.hash);
      if (!arr) { arr = []; this.map.set(l.hash, arr); }
      arr.push(t);
      this.count++;
      if (t < this.minTime) this.minTime = t;
      if (t > this.maxTime) this.maxTime = t;
    }
  }

  get size(): number { return this.count; }

  /** Find the time offset that best aligns `query` with the indexed reference. */
  match(query: Landmark[], opts: MatchOptions = {}): MatchResult {
    const o = { ...DEFAULT_MATCH, ...opts };
    const lo = opts.minRefTime ?? -Infinity, hi = opts.maxRefTime ?? Infinity;
    const hist = new Map<number, number>();
    const sums = new Map<number, number>(); // sum of exact diffs per bin (for sub-bin refinement)
    for (const q of query) {
      const arr = this.map.get(q.hash);
      if (!arr) continue;
      for (const r of arr) {
        if (r < lo || r > hi) continue;
        const d = r - q.t;
        const bin = Math.round(d / o.binSeconds);
        hist.set(bin, (hist.get(bin) ?? 0) + 1);
        sums.set(bin, (sums.get(bin) ?? 0) + d);
      }
    }
    // winner = bin maximising count over bin-1..bin+1
    let best = NaN, bestScore = 0;
    for (const [bin] of hist) {
      const s = (hist.get(bin - 1) ?? 0) + (hist.get(bin) ?? 0) + (hist.get(bin + 1) ?? 0);
      if (s > bestScore || (s === bestScore && (hist.get(bin) ?? 0) > (hist.get(best) ?? 0))) { bestScore = s; best = bin; }
    }
    if (Number.isNaN(best)) {
      return { offset: NaN, score: 0, secondScore: 0, queryCount: query.length, ratio: 0, confident: false };
    }
    let second = 0;
    for (const [bin] of hist) {
      if (Math.abs(bin - best) <= o.exclusion) continue;
      const s = (hist.get(bin - 1) ?? 0) + (hist.get(bin) ?? 0) + (hist.get(bin + 1) ?? 0);
      if (s > second) second = s;
    }
    let n = 0, sum = 0;
    for (let b = best - 1; b <= best + 1; b++) { n += hist.get(b) ?? 0; sum += sums.get(b) ?? 0; }
    const offset = sum / n;
    const ratio = bestScore / Math.max(second, 1);
    return {
      offset,
      score: bestScore,
      secondScore: second,
      queryCount: query.length,
      ratio,
      confident: bestScore >= o.minScore && ratio >= o.minRatio,
    };
  }
}
