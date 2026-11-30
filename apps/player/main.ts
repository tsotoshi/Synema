import { Fingerprinter, LandmarkIndex, type Landmark, type MatchResult } from '../../packages/engine/src/index.ts';
import { tapAudio, FrameClock } from '../../packages/web/src/capture.ts';
import { Relay } from '../../packages/web/src/relay.ts';
import { $, fmt, roomFromUrl } from '../../packages/web/src/ui.ts';

const POOL = 30; // seconds of evidence pooled per estimate (D-009)
const video = $<HTMLVideoElement>('video');
const roomInput = $<HTMLInputElement>('room');
roomInput.value = roomFromUrl();
const params = new URLSearchParams(location.search);
if (params.get('src')) video.src = params.get('src')!;
$<HTMLInputElement>('file').onchange = (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) video.src = URL.createObjectURL(f);
};

const relay = new Relay(roomInput.value.trim() || 'test', 'player');
relay.onStatus = (st) => ($('relay').innerHTML = `${st === 'open' ? '<span class="ok">connected</span>' : `<span class="warn">${st}</span>`} · ${relay.clock.synced ? fmt(relay.clock.rtt * 1000, 0) + ' ms' : 'syncing…'}`);

// ---- TV side (reference): landmarks stamped with server wall-clock time ----
const tvIndex = new LandmarkIndex();
const tvRecent: Landmark[] = [];
relay.on('tv-landmarks', (m: { h: number[]; t: number[] }) => {
  const lms = m.h.map((hash, i) => ({ hash, t: m.t[i] }));
  tvIndex.add(lms);
  tvRecent.push(...lms);
  const cutoff = relay.clock.now() - POOL - 5;
  while (tvRecent.length && tvRecent[0].t < cutoff) tvRecent.shift();
  $('tvCount').textContent = String(tvIndex.size);
});

// ---- Own side (controlled): landmarks stamped with media time ----
const ownIndex = new LandmarkIndex();
/** A stretch of continuous playback. Landmarks are mapped to media time with one offset per segment. */
interface Segment { id: number; fp: Fingerprinter; firstFrame: number; cands: number[]; lms: Landmark[]; settleBlocks: number; }
const SETTLE_SEC = 0.5; // audio right after play/seek is dropped: the pipeline still holds pre-seek samples
let seg: Segment | null = null;
let segId = 0;
let ctx: AudioContext | null = null;
let fclock: FrameClock | null = null;
let rate = 48000;

function segOffset(s: Segment): number {
  const c = [...s.cands].sort((a, b) => a - b);
  return c.length ? c[Math.floor(c.length / 2)] : NaN;
}
function addOwn(s: Segment, lms: Landmark[]): void {
  const c = segOffset(s);
  if (!Number.isFinite(c)) return;
  const mapped = lms.map((l) => ({ hash: l.hash, t: s.firstFrame / rate + l.t + c }));
  ownIndex.add(mapped);
  s.lms.push(...mapped);
  $('ownCount').textContent = String(ownIndex.size);
}
function endSegment(): void {
  if (!seg) return;
  addOwn(seg, seg.fp.flush());
  seg = null;
}

async function ensureAudio(): Promise<void> {
  if (ctx) return;
  ctx = new AudioContext();
  rate = ctx.sampleRate;
  fclock = new FrameClock(rate);
  const src = ctx.createMediaElementSource(video);
  src.connect(ctx.destination); // keep it audible
  await tapAudio(ctx, src, (b) => {
    fclock!.observe(b);
    if (!seg) startSegment();
    if (!seg) return;
    if (seg.settleBlocks > 0) { seg.settleBlocks--; return; }
    if (seg.firstFrame < 0) seg.firstFrame = b.frame;
    // media time of this block's first sample ≈ currentTime − (now − captureTime)
    const mediaAtFrame = video.currentTime - (b.arrival - fclock!.wallOf(b.frame));
    seg.cands.push(mediaAtFrame - b.frame / rate);
    if (seg.cands.length > 400) seg.cands.shift();
    addOwn(seg, seg.fp.push(b.samples));
  });
}

function startSegment(): void {
  if (seg || !ctx || video.paused || video.seeking || video.readyState < 3) return;
  seg = { id: ++segId, fp: new Fingerprinter(rate), firstFrame: -1, cands: [], lms: [], settleBlocks: Math.ceil((SETTLE_SEC * rate) / 2048) };
}
video.addEventListener('play', async () => { await ensureAudio(); await ctx!.resume(); });
// 'playing' is not always fired after a seek that needs no buffering, so also (re)start on 'seeked'
for (const ev of ['playing', 'seeked']) video.addEventListener(ev, () => { endSegment(); startSegment(); });
for (const ev of ['pause', 'seeking', 'waiting', 'ended', 'emptied']) video.addEventListener(ev, endSegment);

// ---- Matching loop ----
interface Estimate { at: number; media: number; delta: number; res: MatchResult; via: string; }
const estimates: Estimate[] = [];
let lastGood: Estimate | null = null;

function estimate(): void {
  if (!seg || video.paused || !relay.clock.synced) return;
  const now = relay.clock.now();
  const cur = video.currentTime - Number($<HTMLInputElement>('outDelay').value || 0) / 1000;
  const ownRecent = seg.lms.filter((l) => l.t >= video.currentTime - POOL);
  const tvWin = tvRecent.filter((l) => l.t >= now - POOL);
  const r1 = ownRecent.length ? tvIndex.match(ownRecent) : null; // TV history contains what the browser plays now → browser behind/even
  const r2 = tvWin.length ? ownIndex.match(tvWin) : null; // browser history contains what TV plays now → browser ahead/even
  let best: Estimate | null = null;
  if (r1?.confident) best = { at: now, media: cur, delta: cur - (now - r1.offset), res: r1, via: 'TV history' };
  if (r2?.confident && (!best || r2.score > best.res.score)) best = { at: now, media: cur, delta: cur - (now + r2.offset), res: r2, via: 'browser history' };
  if (!best) {
    const r = [r1, r2].filter(Boolean).sort((a, b) => b!.score - a!.score)[0];
    $('verdict').innerHTML = '<span class="warn">Searching…</span>';
    $('conf').textContent = r ? `${r.score} / ${fmt(r.ratio, 1)} (not enough)` : '–';
    relay.send({ type: 'status', text: 'searching…' });
    return;
  }
  estimates.push(best);
  lastGood = best;
  const d = best.delta;
  const txt = Math.abs(d) < 0.1 ? 'In sync' : `${fmt(Math.abs(d))} s ${d > 0 ? 'AHEAD of' : 'BEHIND'} the TV`;
  $('verdict').innerHTML = `<span class="${Math.abs(d) < 0.1 ? 'ok' : Math.abs(d) < 0.25 ? 'warn' : 'bad'}">${txt}</span>`;
  $('delta').textContent = `${d >= 0 ? '+' : ''}${fmt(d, 3)} s`;
  $('conf').textContent = `${best.res.score} / ${fmt(best.res.ratio, 1)}`;
  $('via').textContent = best.via;
  const last = estimates.slice(-10).map((e) => e.delta);
  const mean = last.reduce((a, b) => a + b, 0) / last.length;
  $('stab').textContent = `${fmt(Math.sqrt(last.reduce((a, b) => a + (b - mean) ** 2, 0) / last.length) * 1000, 0)} ms`;
  $<HTMLButtonElement>('jump').disabled = false;
  relay.send({ type: 'status', text: `browser ${txt.toLowerCase()} (${fmt(d, 2)} s)` });
  const row = document.createElement('tr');
  row.innerHTML = `<td>${new Date(now * 1000).toLocaleTimeString()}</td><td>${fmt(cur, 1)}</td><td>${fmt(d, 3)}</td><td>${best.res.score}</td><td>${fmt(best.res.ratio, 1)}</td><td>${best.via}</td>`;
  const log = $('log'); log.prepend(row); while (log.children.length > 15) log.lastChild!.remove();
  (window as any).__synema = { estimates, segC: seg ? segOffset(seg) : NaN, segId: seg?.id, cands: seg?.cands.length }; // for automated tests
}
setInterval(estimate, 1000);

$('back5').onclick = () => { video.currentTime -= 5; };
$('fwd5').onclick = () => { video.currentTime += 5; };
$('jump').onclick = () => { if (lastGood) video.currentTime = video.currentTime - lastGood.delta; };
$('csv').onclick = () => {
  const lines = ['server_time,media_time,delta_s,score,ratio,via', ...estimates.map((e) => [e.at.toFixed(3), e.media.toFixed(3), e.delta.toFixed(4), e.res.score, e.res.ratio.toFixed(2), e.via].join(','))];
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  a.download = `synema-player-log-${Date.now()}.csv`; a.click();
};
