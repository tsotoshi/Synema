/** Parameter sweep for noise robustness. Caches degraded 8 kHz audio in $CACHE. Usage: node experiments/tune.ts */
import { existsSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { DEFAULT_CONFIG, fingerprintBuffer, LandmarkIndex, Resampler, type FingerprintConfig, type Landmark } from '../packages/engine/src/index.ts';
import { codecRoundTrip, decode, filterAudio, gainDb, mixAtSnr, roomIR, writeWavF32 } from './lib.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const CACHE = process.env.CACHE ?? join(tmpdir(), 'synema-cache');
mkdirSync(CACHE, { recursive: true });
const R = 48000;
const to8k = (x: Float32Array) => new Resampler(R, 8000).process(x);

function cached(name: string, make: () => Float32Array): Float32Array {
  const p = join(CACHE, name + '.f32');
  if (existsSync(p)) { const b = readFileSync(p); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4).slice(); }
  const x = make(); writeFileSync(p, Buffer.from(x.buffer)); return x;
}
const tos48 = () => decode(join(ROOT, 'test-media/tos_stereo.wav'), R);
const sin48 = () => decode(join(ROOT, 'test-media/sintel.wav'), R);
const pink48 = () => { const r = spawnSync('ffmpeg', ['-v','error','-f','lavfi','-i',`anoisesrc=color=pink:r=${R}:d=120:seed=42`,'-ac','1','-f','f32le','-'], { maxBuffer: 1 << 30 }); return new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 4).slice(); };
const irPath = join(mkdtempSync(join(tmpdir(), 'ir-')), 'ir.wav'); writeWavF32(irPath, roomIR(R, 0.6), R);
const living = (x: Float32Array, snr: number) => { let y = filterAudio(filterAudio(x, R, 'highpass=f=150,lowpass=f=7000,equalizer=f=2500:t=q:w=1:g=6'), R, '[0:a][1:a]afir=gtype=none', [irPath]); y = mixAtSnr(y, pink48(), snr); return gainDb(codecRoundTrip(y, R, ['-c:a','aac','-b:a','96k'], 'm4a'), -20); };

const tos = cached('tos8k', () => to8k(tos48()));
const sintel = cached('sintel8k', () => to8k(sin48()));
const tosLiving = cached('tosLiving10_8k', () => to8k(living(tos48(), 10)));
const tosPink10 = cached('tosPink10_8k', () => to8k(mixAtSnr(tos48(), pink48(), 10)));
const sinLiving = cached('sinLiving10_8k', () => to8k(living(sin48(), 10)));

function windows(lm: Landmark[], q: number, len: number) { return lm.filter((l) => l.t >= q && l.t < q + len); }
function evalCfg(cfg: FingerprintConfig, len: number, minScore: number, minRatio: number) {
  const idx = new LandmarkIndex(); idx.add(fingerprintBuffer(tos, 8000, cfg));
  const idxS = new LandmarkIndex(); idxS.add(fingerprintBuffer(sintel, 8000, cfg));
  const res: Record<string, string> = {};
  for (const [name, audio, index] of [['living', tosLiving, idx], ['pink10', tosPink10, idx], ['sinLiving', sinLiving, idxS]] as const) {
    const lm = fingerprintBuffer(audio, 8000, cfg); let ok = 0, n = 0, wrong = 0;
    for (let q = 1; q + len < audio.length / 8000 - 1; q += 5) { n++; const r = index.match(windows(lm, q, len), { minScore, minRatio }); if (r.confident) { if (Math.abs(r.offset) < 0.05) ok++; else wrong++; } }
    res[name] = `${(100 * ok / n).toFixed(0)}%${wrong ? ` W${wrong}` : ''}`;
  }
  // negatives: sintel living vs tos index, tos living vs sintel index
  let maxS = 0, maxR = 0;
  for (const [audio, index] of [[sinLiving, idx], [tosLiving, idxS], [sintel, idx]] as const) {
    const lm = fingerprintBuffer(audio, 8000, cfg);
    for (let q = 1; q + len < audio.length / 8000 - 1; q += 5) { const r = index.match(windows(lm, q, len)); maxS = Math.max(maxS, r.score); maxR = Math.max(maxR, r.ratio); }
  }
  return { ...res, lmPerSec: (idx.size / (tos.length / 8000)).toFixed(0), negMaxScore: maxS, negMaxRatio: maxR.toFixed(1) };
}

const variants: [string, Partial<FingerprintConfig>][] = [
  ['default', {}],
  ['peaks30 fan10', { peaksPerBlock: 30, fanout: 10 }],
  ['peaks30 fan10 dt4 df6', { peaksPerBlock: 30, fanout: 10, peakDt: 4, peakDf: 6 }],
];
const lens = (process.env.LENS ?? '10').split(',').map(Number);
for (const [name, v] of variants) {
  const cfg = { ...DEFAULT_CONFIG, ...v };
  for (const len of lens) console.log(name.padEnd(28), len, JSON.stringify(evalCfg(cfg, len, 10, 3)));
}
