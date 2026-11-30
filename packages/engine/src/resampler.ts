/**
 * Streaming band-limited resampler (windowed-sinc, zero phase).
 * Output sample k corresponds exactly to input time k / outRate, so there is no
 * group delay to compensate regardless of input rate. Needs `halfWidth` output
 * periods of look-ahead, which it buffers internally.
 */
export class Resampler {
  readonly inRate: number;
  readonly outRate: number;
  private readonly ratio: number; // input samples per output sample
  private readonly halfTaps: number; // half filter width in input samples
  private readonly table: Float64Array;
  private readonly phases = 512;
  private readonly cutoff: number; // normalised to input rate (cycles/sample)
  private buf: Float64Array = new Float64Array(0);
  private bufStart = 0; // absolute input index of buf[0]
  private inCount = 0; // total input samples received
  private outIndex = 0; // next output sample index

  constructor(inRate: number, outRate: number, halfWidthOut = 8) {
    this.inRate = inRate;
    this.outRate = outRate;
    this.ratio = inRate / outRate;
    const down = Math.max(1, this.ratio);
    this.cutoff = (0.45 * Math.min(inRate, outRate)) / inRate;
    this.halfTaps = Math.ceil(halfWidthOut * down);
    // Tabulate h(x) for x in [-halfTaps, halfTaps] at `phases` steps per input sample.
    const n = 2 * this.halfTaps * this.phases + 1;
    this.table = new Float64Array(n);
    const gain = 2 * this.cutoff;
    for (let i = 0; i < n; i++) {
      const x = i / this.phases - this.halfTaps;
      const s = x === 0 ? 1 : Math.sin(2 * Math.PI * this.cutoff * x) / (2 * Math.PI * this.cutoff * x);
      const w = 0.42 + 0.5 * Math.cos((Math.PI * x) / this.halfTaps) + 0.08 * Math.cos((2 * Math.PI * x) / this.halfTaps); // Blackman
      this.table[i] = gain * s * w;
    }
  }

  /** Push input samples; returns any output samples now computable. */
  process(input: ArrayLike<number>): Float32Array {
    // append
    const keepFrom = Math.max(0, Math.floor(this.outIndex * this.ratio) - this.halfTaps - 1);
    const drop = Math.max(0, keepFrom - this.bufStart);
    const old = this.buf.subarray(Math.min(drop, this.buf.length));
    const nb = new Float64Array(old.length + input.length);
    nb.set(old, 0);
    for (let i = 0; i < input.length; i++) nb[old.length + i] = input[i];
    this.buf = nb;
    this.bufStart += drop;
    this.inCount += input.length;

    const out: number[] = [];
    for (;;) {
      const p = this.outIndex * this.ratio; // exact input position
      const hi = Math.floor(p + this.halfTaps);
      if (hi >= this.inCount) break;
      const lo = Math.ceil(p - this.halfTaps);
      let acc = 0;
      for (let i = lo; i <= hi; i++) {
        if (i < 0) continue;
        const x = i - p + this.halfTaps; // 0..2*halfTaps
        acc += this.buf[i - this.bufStart] * this.table[Math.round(x * this.phases)];
      }
      out.push(acc);
      this.outIndex++;
    }
    return Float32Array.from(out);
  }

  /** Total output samples produced so far. */
  get produced(): number {
    return this.outIndex;
  }
}
