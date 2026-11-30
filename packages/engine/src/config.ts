/** Tunable parameters of the fingerprinting pipeline. Both sides of a sync session MUST use identical values. */
export interface FingerprintConfig {
  /** Internal analysis sample rate (Hz). */
  sampleRate: number;
  /** FFT window length (samples). */
  fftSize: number;
  /** Hop between frames (samples). Defines time resolution (hop / sampleRate s). */
  hop: number;
  /** Lowest / highest FFT bin used for peaks. */
  minBin: number;
  maxBin: number;
  /** Peak neighbourhood half-sizes (frames, bins). */
  peakDt: number;
  peakDf: number;
  /** Max peaks kept per block of `blockFrames` frames (density control). */
  peaksPerBlock: number;
  blockFrames: number;
  /** Time constant (frames) of the per-bin running mean used for spectral whitening. */
  whitenFrames: number;
  /** Target zone for pairing: max frames ahead, max |bin difference|, and number of targets per anchor. */
  maxPairDt: number;
  maxPairDf: number;
  fanout: number;
  /** Minimum absolute level (linear magnitude) for a peak; rejects digital silence. */
  minMagnitude: number;
}

export const DEFAULT_CONFIG: FingerprintConfig = {
  sampleRate: 8000,
  fftSize: 512,
  hop: 128, // 16 ms
  minBin: 6, // ~94 Hz
  maxBin: 230, // ~3.6 kHz
  peakDt: 6,
  peakDf: 10,
  peaksPerBlock: 30, // tuned in Phase 1A (experiments/tune.ts)
  blockFrames: 31, // ~0.5 s
  whitenFrames: 188, // ~3 s
  maxPairDt: 63,
  maxPairDf: 63,
  fanout: 10, // ~400 landmarks/s ≈ 3 KB/s
  minMagnitude: 1e-4,
};

export const frameSeconds = (c: FingerprintConfig): number => c.hop / c.sampleRate;
