/** Deterministic pseudo-random generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Synthetic "soundtrack": overlapping random tone bursts plus a little noise. */
export function synthTrack(seconds: number, rate: number, seed = 1): Float32Array {
  const r = rng(seed);
  const n = Math.floor(seconds * rate);
  const x = new Float32Array(n);
  for (let ev = 0; ev < seconds * 12; ev++) {
    const start = Math.floor(r() * n);
    const dur = Math.floor((0.05 + r() * 0.4) * rate);
    const f = 150 + r() * 3200;
    const a = 0.05 + r() * 0.3;
    for (let i = 0; i < dur && start + i < n; i++) {
      const env = Math.sin((Math.PI * i) / dur);
      x[start + i] += a * env * Math.sin((2 * Math.PI * f * i) / rate);
    }
  }
  for (let i = 0; i < n; i++) x[i] += (r() - 0.5) * 0.01;
  return x;
}
