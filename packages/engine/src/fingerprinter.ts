import { DEFAULT_CONFIG, type FingerprintConfig } from './config.ts';
import { FFT } from './fft.ts';
import { Resampler } from './resampler.ts';

/** A landmark hash with the time (seconds, stream-relative) of its anchor peak. */
export interface Landmark {
  hash: number;
  /** Seconds since the start of this fingerprinter's stream (frame centre of the anchor). */
  t: number;
}

interface Peak { frame: number; bin: number; v: number; }

/**
 * Streaming landmark (Shazam-style) fingerprinter.
 * push() any-rate mono PCM; returns landmarks as they become final.
 * Output latency is roughly fftSize + (peakDt + blockFrames + maxPairDt) frames (~1.6 s).
 */
export class Fingerprinter {
  readonly config: FingerprintConfig;
  private readonly resampler: Resampler | null;
  private readonly fft: FFT;
  private readonly window: Float64Array;
  private readonly re: Float64Array;
  private readonly im: Float64Array;
  private pending: number[] = []; // 8 kHz samples not yet framed
  private frameIndex = 0; // next frame to compute
  // whitened spectra of recent frames (absolute frame -> spectrum), and freq-maxed versions
  private spectra = new Map<number, Float32Array>();
  private fmax = new Map<number, Float32Array>();
  private mean: Float32Array | null = null;
  private nextPeakFrame = 0; // next frame to evaluate for peaks
  private blockCands: Peak[] = [];
  private blockStart = 0;
  private peaks: Peak[] = []; // selected peaks awaiting pairing (sorted by frame)
  private maxFinalFrame = -1; // peaks with frame <= this are final

  constructor(inputRate: number, config: FingerprintConfig = DEFAULT_CONFIG) {
    this.config = config;
    this.resampler = inputRate === config.sampleRate ? null : new Resampler(inputRate, config.sampleRate);
    this.fft = new FFT(config.fftSize);
    this.window = new Float64Array(config.fftSize);
    for (let i = 0; i < config.fftSize; i++) this.window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / config.fftSize);
    this.re = new Float64Array(config.fftSize);
    this.im = new Float64Array(config.fftSize);
  }

  /** Time (s) of a frame centre in this stream. */
  frameTime(frame: number): number {
    const c = this.config;
    return (frame * c.hop + c.fftSize / 2) / c.sampleRate;
  }

  push(samples: ArrayLike<number>): Landmark[] {
    const x = this.resampler ? this.resampler.process(samples) : samples;
    for (let i = 0; i < x.length; i++) this.pending.push(x[i]);
    const c = this.config;
    while (this.pending.length >= c.fftSize) {
      this.computeFrame(this.pending);
      this.pending.splice(0, c.hop);
    }
    this.detectPeaks();
    return this.pair(false);
  }

  /** Flush remaining landmarks at end of stream. */
  flush(): Landmark[] {
    this.detectPeaks(true);
    this.closeBlock();
    this.maxFinalFrame = Infinity;
    return this.pair(true);
  }

  private computeFrame(buf: number[]): void {
    const c = this.config;
    for (let i = 0; i < c.fftSize; i++) { this.re[i] = buf[i] * this.window[i]; this.im[i] = 0; }
    this.fft.transform(this.re, this.im);
    const nb = c.maxBin - c.minBin + 1;
    const spec = new Float32Array(nb);
    const alpha = 1 / c.whitenFrames;
    if (!this.mean) this.mean = new Float32Array(nb).fill(NaN);
    for (let b = 0; b < nb; b++) {
      const k = b + c.minBin;
      const mag = Math.hypot(this.re[k], this.im[k]);
      const lm = Math.log(mag + 1e-9);
      if (Number.isNaN(this.mean[b])) this.mean[b] = lm;
      // whitening: subtract slow per-bin mean (removes EQ / mic colouration)
      spec[b] = mag < c.minMagnitude ? -Infinity : lm - this.mean[b];
      this.mean[b] += alpha * (lm - this.mean[b]);
    }
    // frequency-direction sliding max
    const fm = new Float32Array(nb);
    for (let b = 0; b < nb; b++) {
      let m = -Infinity;
      const lo = Math.max(0, b - c.peakDf), hi = Math.min(nb - 1, b + c.peakDf);
      for (let j = lo; j <= hi; j++) if (spec[j] > m) m = spec[j];
      fm[b] = m;
    }
    this.spectra.set(this.frameIndex, spec);
    this.fmax.set(this.frameIndex, fm);
    this.frameIndex++;
  }

  private detectPeaks(final = false): void {
    const c = this.config;
    const nb = c.maxBin - c.minBin + 1;
    const last = this.frameIndex - 1;
    while (this.nextPeakFrame <= last - (final ? 0 : c.peakDt)) {
      const t = this.nextPeakFrame;
      const spec = this.spectra.get(t)!;
      for (let b = 0; b < nb; b++) {
        const v = spec[b];
        if (v === -Infinity || v < 0) continue; // must be above its running mean
        let isMax = true;
        for (let u = t - c.peakDt; u <= t + c.peakDt && isMax; u++) {
          const f = this.fmax.get(u);
          if (f && f[b] > v) isMax = false;
        }
        if (isMax && spec[b] === this.fmax.get(t)![b]) this.blockCands.push({ frame: t, bin: b + c.minBin, v });
      }
      if (t - this.blockStart + 1 >= c.blockFrames) this.closeBlock();
      this.nextPeakFrame++;
      // drop old frames
      const old = t - c.peakDt - 1;
      this.spectra.delete(old);
      this.fmax.delete(old);
    }
  }

  private closeBlock(): void {
    const c = this.config;
    const sel = this.blockCands.sort((a, b) => b.v - a.v).slice(0, c.peaksPerBlock);
    sel.sort((a, b) => a.frame - b.frame || a.bin - b.bin);
    for (const p of sel) this.peaks.push(p);
    this.blockCands = [];
    this.blockStart = this.nextPeakFrame + 1;
    this.maxFinalFrame = this.nextPeakFrame;
  }

  private pair(final: boolean): Landmark[] {
    const c = this.config;
    const out: Landmark[] = [];
    let i = 0;
    for (; i < this.peaks.length; i++) {
      const a = this.peaks[i];
      if (!final && a.frame + c.maxPairDt > this.maxFinalFrame) break; // targets not final yet
      let n = 0;
      for (let j = i + 1; j < this.peaks.length && n < c.fanout; j++) {
        const b = this.peaks[j];
        const dt = b.frame - a.frame;
        if (dt > c.maxPairDt) break;
        if (dt < 1) continue;
        const df = b.bin - a.bin;
        if (Math.abs(df) > c.maxPairDf) continue;
        const hash = ((a.bin & 0xff) << 14) | (((df + 64) & 0x7f) << 7) | (dt & 0x7f);
        out.push({ hash, t: this.frameTime(a.frame) });
        n++;
      }
    }
    this.peaks.splice(0, i);
    return out;
  }
}

/** Convenience: fingerprint a whole buffer. */
export function fingerprintBuffer(samples: ArrayLike<number>, rate: number, config: FingerprintConfig = DEFAULT_CONFIG): Landmark[] {
  const fp = new Fingerprinter(rate, config);
  const out: Landmark[] = [];
  const chunk = 4096;
  for (let i = 0; i < samples.length; i += chunk) {
    const end = Math.min(samples.length, i + chunk);
    const part = Array.prototype.slice.call(samples, i, end) as number[];
    for (const l of fp.push(part)) out.push(l);
  }
  for (const l of fp.flush()) out.push(l);
  return out;
}
