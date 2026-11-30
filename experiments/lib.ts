import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Decode any media file to mono float32 at `rate`, optionally through an ffmpeg audio filter chain. */
export function decode(path: string, rate: number, filter?: string, extraInput?: string[]): Float32Array {
  const args = ['-v', 'error', '-i', path, ...(extraInput ?? [])];
  if (filter) args.push(extraInput ? '-filter_complex' : '-af', filter);
  args.push('-ac', '1', '-ar', String(rate), '-f', 'f32le', '-');
  const r = spawnSync('ffmpeg', args, { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr.toString()}`);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4).slice();
}

/** Round-trip float audio through a lossy codec with ffmpeg; returns decoded audio at `rate`. */
export function codecRoundTrip(x: Float32Array, rate: number, codecArgs: string[], ext: string): Float32Array {
  const dir = mkdtempSync(join(tmpdir(), 'syn-'));
  try {
    const raw = join(dir, 'in.f32'), enc = join(dir, `enc.${ext}`);
    writeFileSync(raw, Buffer.from(x.buffer, x.byteOffset, x.byteLength));
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', raw, ...codecArgs, enc]);
    if (r.status !== 0) throw new Error(r.stderr.toString());
    return decode(enc, rate);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** Apply an ffmpeg filter (single input) to float audio. */
export function filterAudio(x: Float32Array, rate: number, filter: string, extraInputs: string[] = []): Float32Array {
  const dir = mkdtempSync(join(tmpdir(), 'syn-'));
  try {
    const raw = join(dir, 'in.f32');
    writeFileSync(raw, Buffer.from(x.buffer, x.byteOffset, x.byteLength));
    const args = ['-v', 'error', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', raw];
    for (const e of extraInputs) args.push('-i', e);
    args.push(extraInputs.length ? '-filter_complex' : '-af', filter, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-');
    const r = spawnSync('ffmpeg', args, { maxBuffer: 1 << 30 });
    if (r.status !== 0) throw new Error(r.stderr.toString());
    const b = r.stdout;
    return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4).slice();
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

export function rms(x: Float32Array): number {
  let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
  return Math.sqrt(s / x.length);
}

/** Mix `noise` into `x` at a given SNR (dB, computed over the whole signal). Noise is looped if shorter. */
export function mixAtSnr(x: Float32Array, noise: Float32Array, snrDb: number, noiseStart = 0): Float32Array {
  const g = rms(x) / (rms(noise) * Math.pow(10, snrDb / 20));
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] + g * noise[(i + noiseStart) % noise.length];
  return y;
}

export function gainDb(x: Float32Array, db: number, clip = true): Float32Array {
  const g = Math.pow(10, db / 20);
  return x.map((v) => { const y = v * g; return clip ? Math.max(-1, Math.min(1, y)) : y; });
}

export function concat(...parts: Float32Array[]): Float32Array {
  const y = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0; for (const p of parts) { y.set(p, o); o += p.length; }
  return y;
}

/** Write a mono 32-bit float WAV (used for impulse responses). */
export function writeWavF32(path: string, x: Float32Array, rate: number): void {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + x.byteLength, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(32, 34);
  h.write('data', 36); h.writeUInt32LE(x.byteLength, 40);
  writeFileSync(path, Buffer.concat([h, Buffer.from(x.buffer, x.byteOffset, x.byteLength)]));
}

/** Synthetic room impulse response: direct path + exponentially decaying noise tail (RT60 seconds). */
export function roomIR(rate: number, rt60: number, seed = 5, directToReverbDb = 0): Float32Array {
  let a = seed;
  const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 - 0.5; };
  const n = Math.floor(rate * rt60 * 1.2);
  const ir = new Float32Array(n);
  const pre = Math.floor(0.005 * rate);
  const decay = Math.log(1000) / (rt60 * rate);
  let e = 0;
  for (let i = pre; i < n; i++) { ir[i] = rnd() * Math.exp(-decay * (i - pre)); e += ir[i] * ir[i]; }
  const tailGain = Math.pow(10, -directToReverbDb / 20) / Math.sqrt(e);
  for (let i = pre; i < n; i++) ir[i] *= tailGain;
  ir[0] = 1;
  return ir;
}

export function quantile(xs: number[], q: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}
