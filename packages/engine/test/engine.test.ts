import { describe, expect, it } from 'vitest';
import { FFT, Resampler, fingerprintBuffer, Fingerprinter, LandmarkIndex } from '../src/index.ts';
import { rng, synthTrack } from './helpers.ts';

describe('FFT', () => {
  it('matches a naive DFT', () => {
    const n = 64, r = rng(3);
    const re = new Float64Array(n).map(() => r() - 0.5), im = new Float64Array(n).map(() => r() - 0.5);
    const er = new Float64Array(n), ei = new Float64Array(n);
    for (let k = 0; k < n; k++) for (let t = 0; t < n; t++) {
      const a = (-2 * Math.PI * k * t) / n;
      er[k] += re[t] * Math.cos(a) - im[t] * Math.sin(a);
      ei[k] += re[t] * Math.sin(a) + im[t] * Math.cos(a);
    }
    new FFT(n).transform(re, im);
    for (let k = 0; k < n; k++) { expect(re[k]).toBeCloseTo(er[k], 9); expect(im[k]).toBeCloseTo(ei[k], 9); }
  });
});

describe('Resampler', () => {
  for (const inRate of [48000, 44100, 16000]) {
    it(`preserves a 1 kHz sine with correct phase from ${inRate} Hz`, () => {
      const x = Float32Array.from({ length: inRate }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / inRate));
      const rs = new Resampler(inRate, 8000);
      const parts = [rs.process(x.subarray(0, 12345)), rs.process(x.subarray(12345))];
      const y = new Float32Array(parts[0].length + parts[1].length); y.set(parts[0]); y.set(parts[1], parts[0].length);
      for (let k = 200; k < y.length - 200; k += 37) expect(y[k]).toBeCloseTo(Math.sin((2 * Math.PI * 1000 * k) / 8000), 2);
    });
  }
  it('rejects content above the new Nyquist', () => {
    const x = Float32Array.from({ length: 48000 }, (_, i) => Math.sin((2 * Math.PI * 6000 * i) / 48000));
    const y = new Resampler(48000, 8000).process(x);
    const rms = Math.sqrt(y.slice(100).reduce((s, v) => s + v * v, 0) / (y.length - 100));
    expect(rms).toBeLessThan(0.01);
  });
});

describe('Fingerprinter', () => {
  it('is deterministic and chunk-size independent', () => {
    const x = synthTrack(20, 8000, 7);
    const a = fingerprintBuffer(x, 8000);
    const fp = new Fingerprinter(8000);
    const b = [];
    for (let i = 0; i < x.length; i += 777) b.push(...fp.push(x.subarray(i, i + 777)));
    b.push(...fp.flush());
    expect(a.length).toBeGreaterThan(500);
    expect(b).toEqual(a);
  });
});

describe('LandmarkIndex.match', () => {
  const rate = 48000;
  const track = synthTrack(120, rate, 11);
  const index = new LandmarkIndex();
  index.add(fingerprintBuffer(track, rate));

  for (const start of [5.0, 37.31, 90.777]) {
    it(`recovers position of a 10 s excerpt starting at ${start}s`, () => {
      const q = track.subarray(Math.round(start * rate), Math.round((start + 10) * rate));
      const res = index.match(fingerprintBuffer(q, rate));
      expect(res.confident).toBe(true);
      expect(Math.abs(res.offset - start)).toBeLessThan(0.01);
    });
  }

  it('rejects unrelated audio', () => {
    const other = synthTrack(10, rate, 999);
    const res = index.match(fingerprintBuffer(other, rate));
    expect(res.confident).toBe(false);
  });
});
