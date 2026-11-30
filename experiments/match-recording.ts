/**
 * Phase 1B-i: match a real microphone recording (from the listener page) against the film it was recorded from.
 *   node experiments/match-recording.ts <recording.wav> <reference video/audio file> [--json out.json]
 * Reports, for 10/20/30 s windows, where in the film each window was heard. During steady playback that
 * position minus the recording time should be constant: its spread is the real-world timing precision.
 */
import { writeFileSync } from 'node:fs';
import { fingerprintBuffer, LandmarkIndex, type Landmark } from '../packages/engine/src/index.ts';
import { decode, quantile } from './lib.ts';

const [recPath, refPath] = process.argv.slice(2);
if (!recPath || !refPath) { console.error('usage: node experiments/match-recording.ts <recording.wav> <reference file>'); process.exit(1); }
const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;

const R = 48000;
const rec = decode(recPath, R);
const ref = decode(refPath, R);
console.log(`recording ${(rec.length / R).toFixed(1)} s, reference ${(ref.length / R).toFixed(1)} s`);
const index = new LandmarkIndex();
index.add(fingerprintBuffer(ref, R));
const lm = fingerprintBuffer(rec, R).sort((a, b) => a.t - b.t);
console.log(`recording landmarks: ${(lm.length / (rec.length / R)).toFixed(0)}/s (clean digital audio gives ~400/s)`);
let rms = 0; for (const v of rec) rms += v * v; rms = Math.sqrt(rms / rec.length);
console.log(`recording level: ${(20 * Math.log10(rms + 1e-12)).toFixed(1)} dBFS RMS`);

const win = (q: number, len: number): Landmark[] => lm.filter((l) => l.t >= q && l.t < q + len);
const report: Record<string, unknown> = {};
for (const len of [10, 20, 30]) {
  const rows: { q: number; offset: number; score: number; ratio: number }[] = [];
  let n = 0;
  for (let q = 0; q + len <= rec.length / R; q += 2) {
    n++;
    const r = index.match(win(q, len));
    if (r.confident) rows.push({ q, offset: r.offset, score: r.score, ratio: r.ratio });
  }
  if (!rows.length) { console.log(`${len} s windows: no confident matches out of ${n}`); report[len] = { n, matched: 0 }; continue; }
  // linear fit offset = a + b*q (b ≈ clock drift between TV and phone)
  const mq = rows.reduce((s, r) => s + r.q, 0) / rows.length, mo = rows.reduce((s, r) => s + r.offset, 0) / rows.length;
  const b = rows.reduce((s, r) => s + (r.q - mq) * (r.offset - mo), 0) / Math.max(1e-9, rows.reduce((s, r) => s + (r.q - mq) ** 2, 0));
  const resid = rows.map((r) => r.offset - (mo + b * (r.q - mq)));
  const med = quantile(rows.map((r) => r.offset), 0.5);
  const outliers = rows.filter((r) => Math.abs(r.offset - med) > 0.25).length;
  const absRes = resid.map(Math.abs);
  const summary = {
    windows: n, matched: rows.length, matchRate: +(rows.length / n).toFixed(3),
    filmPositionAtRecordingStart_s: +med.toFixed(3), driftPpm: +(b * 1e6).toFixed(1),
    residualMedianMs: +(quantile(absRes, 0.5) * 1000).toFixed(1), residualP95Ms: +(quantile(absRes, 0.95) * 1000).toFixed(1),
    outliersOver250ms: outliers,
  };
  report[len] = { ...summary, rows };
  console.log(`${len} s windows:`, JSON.stringify(summary));
}
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(report, null, 1));
