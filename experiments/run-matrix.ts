/**
 * Phase 1A offline matching experiment.
 * Usage: node experiments/run-matrix.ts [--quick]
 * Requires test media from scripts/fetch-test-media.sh. Writes experiments/results/phase1a-*.{json,md,csv}.
 */
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fingerprintBuffer, LandmarkIndex, type Landmark, type MatchResult } from '../packages/engine/src/index.ts';
import { codecRoundTrip, concat, decode, filterAudio, gainDb, mixAtSnr, quantile, roomIR, writeWavF32 } from './lib.ts';

const QUICK = process.argv.includes('--quick');
const ROOT = new URL('..', import.meta.url).pathname;
const MEDIA = join(ROOT, 'test-media');
const OUT = join(ROOT, 'experiments', 'results');
mkdirSync(OUT, { recursive: true });
const R = 48000;
const TOL = 0.05; // a match is "correct" if |error| <= 50 ms
const LENGTHS = QUICK ? [10] : [5, 10, 20, 30];
const STEP = QUICK ? 15 : 6; // seconds between query windows

const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s]`, ...a);

function lavfi(src: string, rate: number): Float32Array {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', src, '-ac', '1', '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(r.stderr.toString());
  return new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 4).slice();
}

// ---------- media ----------
log('decoding media');
const tos = decode(join(MEDIA, 'tos_stereo.wav'), R);
const tos51 = decode(join(MEDIA, 'tos_51_downmix.wav'), R);
const tosMfx = decode(join(MEDIA, 'tos_mfx.wav'), R);
const sintel = decode(join(MEDIA, 'sintel.wav'), R);
const pink = lavfi(`anoisesrc=color=pink:r=${R}:d=120:seed=42`, R);
const tmp = mkdtempSync(join(tmpdir(), 'syn-ir-'));
const irPath = join(tmp, 'room.wav');
writeWavF32(irPath, roomIR(R, 0.6), R);

const reverb = (x: Float32Array) => filterAudio(x, R, '[0:a][1:a]afir=gtype=none', [irPath]);
const speakerEq = (x: Float32Array) => filterAudio(x, R, 'highpass=f=150,lowpass=f=7000,equalizer=f=2500:t=q:w=1:g=6');
const aac = (x: Float32Array, rate = R) => codecRoundTrip(x, rate, ['-c:a', 'aac', '-b:a', '96k'], 'm4a');
const livingRoom = (x: Float32Array, snr: number, babbleSnr?: number) => {
  let y = reverb(speakerEq(x));
  y = mixAtSnr(y, pink, snr);
  if (babbleSnr !== undefined) y = mixAtSnr(y, sintel, babbleSnr, 30 * R);
  return gainDb(aac(y), -20);
};
/** Living room where the interfering chatter comes from a given (different) film. */
const livingRoomChatter = (x: Float32Array, snr: number, chatter: Float32Array, chatterSnr: number) =>
  gainDb(aac(mixAtSnr(mixAtSnr(reverb(speakerEq(x)), pink, snr), chatter, chatterSnr, 30 * R)), -20);

// ---------- conditions ----------
type Truth = (q: number, len: number) => number | null; // expected offset (ref - query) for window [q, q+len), null = skip
interface Condition { name: string; film: 'tos' | 'sintel'; group: string; build: () => { audio: Float32Array; rate: number }; truth: Truth; }
const zero: Truth = () => 0;
const shift = (d: number): Truth => (q) => (q >= d ? -d : null); // query = d s of other audio + ref

const conditions: Condition[] = [
  { name: 'clean digital', film: 'tos', group: 'baseline', build: () => ({ audio: tos, rate: R }), truth: zero },
  { name: 'volume -30 dB', film: 'tos', group: 'volume', build: () => ({ audio: gainDb(tos, -30), rate: R }), truth: zero },
  { name: 'volume +12 dB (clipping)', film: 'tos', group: 'volume', build: () => ({ audio: gainDb(tos, 12), rate: R }), truth: zero },
  ...[20, 10, 5, 0].map((s) => ({ name: `pink noise SNR ${s} dB`, film: 'tos' as const, group: 'noise', build: () => ({ audio: mixAtSnr(tos, pink, s), rate: R }), truth: zero })),
  ...[10, 5, 0].map((s) => ({ name: `other-movie chatter SNR ${s} dB`, film: 'tos' as const, group: 'noise', build: () => ({ audio: mixAtSnr(tos, sintel, s, 30 * R), rate: R }), truth: zero })),
  { name: 'MP3 64 kbps', film: 'tos', group: 'codec', build: () => ({ audio: codecRoundTrip(tos, R, ['-c:a', 'libmp3lame', '-b:a', '64k'], 'mp3'), rate: R }), truth: zero },
  { name: 'AAC 96 kbps', film: 'tos', group: 'codec', build: () => ({ audio: aac(tos), rate: R }), truth: zero },
  { name: 'Opus 32 kbps', film: 'tos', group: 'codec', build: () => ({ audio: codecRoundTrip(tos, R, ['-c:a', 'libopus', '-b:a', '32k'], 'ogg'), rate: R }), truth: zero },
  { name: 'input at 44.1 kHz', film: 'tos', group: 'sample rate', build: () => ({ audio: decode(join(MEDIA, 'tos_stereo.wav'), 44100), rate: 44100 }), truth: zero },
  { name: 'input at 16 kHz', film: 'tos', group: 'sample rate', build: () => ({ audio: decode(join(MEDIA, 'tos_stereo.wav'), 16000), rate: 16000 }), truth: zero },
  { name: 'small-speaker EQ', film: 'tos', group: 'acoustics', build: () => ({ audio: speakerEq(tos), rate: R }), truth: zero },
  { name: 'room reverb RT60 0.6 s', film: 'tos', group: 'acoustics', build: () => ({ audio: reverb(tos), rate: R }), truth: zero },
  {
    name: 'clock skew +100 ppm', film: 'tos', group: 'drift',
    build: () => ({ audio: filterAudio(tos, R, `asetrate=${R * 1.0001},aresample=${R}`), rate: R }),
    truth: (q, len) => (q + len / 2) * 1.0001 - (q + len / 2) + 0, // content at query time u is ref time u*k
  },
  { name: 'living room (EQ+reverb+noise 10 dB+AAC, -20 dB)', film: 'tos', group: 'combined', build: () => ({ audio: livingRoom(tos, 10), rate: R }), truth: zero },
  { name: 'living room hard (noise 5 dB + chatter 5 dB)', film: 'tos', group: 'combined', build: () => ({ audio: livingRoom(tos, 5, 5), rate: R }), truth: zero },
  { name: 'different mix: 5.1 AC3 downmix', film: 'tos', group: 'version', build: () => ({ audio: tos51, rate: R }), truth: zero },
  { name: 'different mix: 5.1 downmix in living room', film: 'tos', group: 'version', build: () => ({ audio: livingRoom(tos51, 10), rate: R }), truth: zero },
  { name: 'music+effects only (no dialogue)', film: 'tos', group: 'version', build: () => ({ audio: tosMfx, rate: R }), truth: zero },
  ...[2, 5, 15, 30, 60, 300].map((d) => ({
    name: `offset ${d} s (other-movie intro) + living room`, film: 'tos' as const, group: 'offset',
    build: () => ({ audio: livingRoom(concat(sintel.subarray(100 * R, (100 + d) * R), tos), 10), rate: R }),
    truth: shift(d),
  })),
  {
    name: 'alternate cut: +18 s intro, 20 s scene removed at 300 s', film: 'tos', group: 'version',
    build: () => ({ audio: livingRoom(concat(sintel.subarray(200 * R, 218 * R), tos.subarray(0, 300 * R), tos.subarray(320 * R)), 10), rate: R }),
    truth: (q, len) => {
      if (q < 18) return null;
      if (q + len <= 318) return -18;
      if (q >= 318) return 2; // content = q - 18 + 20
      return null; // straddles the cut
    },
  },
  { name: 'Sintel: clean digital', film: 'sintel', group: 'second film', build: () => ({ audio: sintel, rate: R }), truth: zero },
  { name: 'Sintel: living room', film: 'sintel', group: 'second film', build: () => ({ audio: livingRoom(sintel, 10), rate: R }), truth: zero },
  { name: 'Sintel: living room hard', film: 'sintel', group: 'second film', build: () => ({ audio: livingRoomChatter(sintel, 5, tos, 5), rate: R }), truth: zero },
];

const negatives: { name: string; film: 'tos' | 'sintel'; build: () => Float32Array }[] = [
  { name: 'NEG: Sintel queried against ToS', film: 'tos', build: () => sintel },
  { name: 'NEG: Sintel living room vs ToS', film: 'tos', build: () => livingRoom(sintel, 10) },
  { name: 'NEG: ToS queried against Sintel', film: 'sintel', build: () => tos },
  { name: 'NEG: ToS living room vs Sintel', film: 'sintel', build: () => livingRoom(tos, 10) },
  { name: 'NEG: pink noise vs ToS', film: 'tos', build: () => pink.map((v) => v * 0.1) },
];

// ---------- index ----------
log('fingerprinting references');
let tFp = Date.now();
const refLm = { tos: fingerprintBuffer(tos, R), sintel: fingerprintBuffer(sintel, R) };
const fpSpeed = (tos.length / R) / ((Date.now() - tFp) / 1000) ; // approx (both films)
const idx = { tos: new LandmarkIndex(), sintel: new LandmarkIndex() };
idx.tos.add(refLm.tos); idx.sintel.add(refLm.sintel);
log(`ToS ${refLm.tos.length} landmarks (${(refLm.tos.length / (tos.length / R)).toFixed(0)}/s), Sintel ${refLm.sintel.length}`);

function windows(lm: Landmark[], q: number, len: number): Landmark[] {
  // landmarks sorted by t -> binary search
  let lo = 0, hi = lm.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (lm[m].t < q) lo = m + 1; else hi = m; }
  const out: Landmark[] = [];
  for (let i = lo; i < lm.length && lm[i].t < q + len; i++) out.push(lm[i]);
  return out;
}

interface Row { condition: string; group: string; len: number; q: number; expected: number | null; res: MatchResult; }
const rows: Row[] = [];
const csv: string[] = ['condition,len,q,expected,offset,score,second,ratio,confident'];
let matchMs = 0, matchN = 0;

function evaluate(name: string, group: string, film: 'tos' | 'sintel', audio: Float32Array, rate: number, truth: Truth | 'negative') {
  const lm = fingerprintBuffer(audio, rate).sort((a, b) => a.t - b.t);
  const dur = audio.length / rate;
  for (const len of LENGTHS) {
    for (let q = 1; q + len <= dur - 1; q += STEP) {
      const expected = truth === 'negative' ? null : truth(q, len);
      if (truth !== 'negative' && expected === null) continue;
      const w = windows(lm, q, len);
      const s = performance.now();
      const res = idx[film].match(w);
      matchMs += performance.now() - s; matchN++;
      rows.push({ condition: name, group, len, q, expected, res });
      csv.push([JSON.stringify(name), len, q, expected ?? '', res.offset.toFixed(4), res.score, res.secondScore, res.ratio.toFixed(2), res.confident].join(','));
    }
  }
}

for (const c of conditions) {
  log('condition', c.name);
  const { audio, rate } = c.build();
  evaluate(c.name, c.group, c.film, audio, rate, c.truth);
}
for (const n of negatives) { log('negative', n.name); evaluate(n.name, 'negative', n.film, n.build(), R, 'negative'); }

// ---------- history-length experiment ----------
// Reference (TV) is D s ahead. Both start capturing at wall time 0. At wall time w the reference has
// heard content [D, D+w]; the controlled side's latest L s cover content [w-L, w]. Find first w that matches.
log('history experiment');
const living = livingRoom(tos, 10);
const livingLm = fingerprintBuffer(living, R).sort((a, b) => a.t - b.t);
const historyRows: { D: number; start: number; wFirst: number | null }[] = [];
for (const D of [0, 2, 5, 15, 30, 60]) {
  for (const start of [60, 150, 200, 300, 400, 550]) { // movie position at which the controlled side starts
    let wFirst: number | null = null;
    for (let w = 3; w <= D + 60; w += 1) {
      const qStart = start + Math.max(0, w - 30);
      const qw = windows(livingLm, qStart, Math.min(30, w));
      const res = idx.tos.match(qw, { minRefTime: start + D, maxRefTime: start + D + w });
      if (res.confident && Math.abs(res.offset) <= TOL) { wFirst = w; break; }
    }
    historyRows.push({ D, start, wFirst });
  }
}

// ---------- summarise ----------
interface Summary { condition: string; group: string; len: number; n: number; matched: number; correct: number; wrong: number; medErrMs: number; p95ErrMs: number; }
const summaries: Summary[] = [];
const key = (r: Row) => `${r.condition}|${r.len}`;
const groups = new Map<string, Row[]>();
for (const r of rows) { const k = key(r); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(r); }
for (const [, rs] of groups) {
  const neg = rs[0].group === 'negative';
  const conf = rs.filter((r) => r.res.confident);
  const errs = neg ? [] : conf.map((r) => Math.abs(r.res.offset - (r.expected as number)) * 1000);
  const correct = neg ? 0 : errs.filter((e) => e <= TOL * 1000).length;
  summaries.push({
    condition: rs[0].condition, group: rs[0].group, len: rs[0].len, n: rs.length, matched: conf.length,
    correct, wrong: neg ? conf.length : conf.length - correct,
    medErrMs: quantile(errs.filter((e) => e <= TOL * 1000), 0.5), p95ErrMs: quantile(errs.filter((e) => e <= TOL * 1000), 0.95),
  });
}
// negative score distribution (to justify thresholds)
const negRows = rows.filter((r) => r.group === 'negative');
const negMaxScore = Math.max(...negRows.map((r) => r.res.score));
const negMaxRatio = Math.max(...negRows.map((r) => r.res.ratio));

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1)}%` : '–');
const f1 = (x: number) => (Number.isNaN(x) ? '–' : x.toFixed(1));
let md = `# Phase 1A results\n\nGenerated ${new Date().toISOString()} by \`node experiments/run-matrix.ts${QUICK ? ' --quick' : ''}\`.\n\n`;
md += `Correct = confident match with |error| ≤ ${TOL * 1000} ms. Wrong = confident match with larger error (dangerous). Errors are over correct matches.\n`;
md += `Query windows every ${STEP} s across the whole film (quiet scenes included). Thresholds: minScore=12, minRatio=3. Fingerprint config: DEFAULT_CONFIG (peaksPerBlock 30, fanout 10).\n\n`;
md += `Reference fingerprints: ToS ${(refLm.tos.length / (tos.length / R)).toFixed(0)} landmarks/s. Mean match time ${(matchMs / matchN).toFixed(2)} ms/query against a full-film index.\n\n`;
for (const len of LENGTHS) {
  md += `## ${len} s query windows\n\n| Group | Condition | Windows | Correct | Wrong | No match | Median err (ms) | p95 err (ms) |\n|---|---|---|---|---|---|---|---|\n`;
  for (const s of summaries.filter((s) => s.len === len)) {
    md += `| ${s.group} | ${s.condition} | ${s.n} | ${s.group === 'negative' ? '–' : pct(s.correct, s.n)} | ${s.wrong ? `**${s.wrong}**` : 0} | ${pct(s.n - s.matched, s.n)} | ${f1(s.medErrMs)} | ${f1(s.p95ErrMs)} |\n`;
  }
  md += '\n';
}
md += `## Negative controls\nHighest score on any negative window: ${negMaxScore} (threshold 12); highest ratio: ${negMaxRatio.toFixed(2)} (threshold 3).\n\n`;
md += `## History experiment (reference ahead by D s, both start capturing at the same moment, growing window up to 30 s, living-room audio)\n\n| D (s) | Start pos (s) | Wall time to first correct match (s) |\n|---|---|---|\n`;
for (const h of historyRows) md += `| ${h.D} | ${h.start} | ${h.wFirst ?? 'none within D+60 s'} |\n`;
md += `\nRuntime ${((Date.now() - t0) / 1000).toFixed(0)} s. Fingerprinting speed ≈ ${fpSpeed.toFixed(0)}× real time (Node, one core, both films).\n`;

const tag = QUICK ? 'quick' : 'full';
writeFileSync(join(OUT, `phase1a-${tag}.md`), md);
writeFileSync(join(OUT, `phase1a-${tag}.csv`), csv.join('\n'));
writeFileSync(join(OUT, `phase1a-${tag}.json`), JSON.stringify({ summaries, historyRows, negMaxScore, negMaxRatio }, null, 1));
log('done');
console.log(md);
