import { Fingerprinter } from '../../packages/engine/src/index.ts';
import { tapAudio, FrameClock } from '../../packages/web/src/capture.ts';
import { Relay } from '../../packages/web/src/relay.ts';
import { encodeWav } from '../../packages/web/src/wav.ts';
import { $, fmt, roomFromUrl } from '../../packages/web/src/ui.ts';

const roomInput = $<HTMLInputElement>('room');
roomInput.value = roomFromUrl();
let relay: Relay | null = null;
let stream: MediaStream | null = null;
let ctx: AudioContext | null = null;
let wakeLock: { release(): Promise<void> } | null = null;
let recording: { chunks: Float32Array[]; until: number; startedAt: number } | null = null;

$('start').onclick = start;
$('stop').onclick = stop;
$('rec').onclick = () => {
  if (!ctx) return;
  recording = { chunks: [], until: 120 * ctx.sampleRate, startedAt: Date.now() };
  $('recState').innerHTML = '<span class="rec"></span>recording…';
  $('dl').style.display = 'none';
};

async function start(): Promise<void> {
  $<HTMLButtonElement>('start').disabled = true;
  try {
    // Ask for raw audio. iOS Safari may ignore some of these; we display what we actually got.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } as MediaTrackConstraints });
  } catch (e) {
    $('micState').textContent = `denied: ${(e as Error).message}`; $<HTMLButtonElement>('start').disabled = false; return;
  }
  const track = stream.getAudioTracks()[0];
  const s = track.getSettings() as MediaTrackSettings & Record<string, unknown>;
  $('settings').textContent = [s.echoCancellation, s.noiseSuppression, s.autoGainControl].map((v) => (v === undefined ? '?' : v ? 'on' : 'off')).join(' / ');
  track.onmute = () => ($('micState').innerHTML = '<span class="bad">interrupted</span>');
  track.onunmute = () => ($('micState').innerHTML = '<span class="ok">● listening</span>');
  track.onended = () => ($('micState').innerHTML = '<span class="bad">ended</span>');

  ctx = new AudioContext();
  await ctx.resume();
  const rate = ctx.sampleRate;
  $('rate').textContent = `${rate} Hz`;
  const src = ctx.createMediaStreamSource(stream);
  const fp = new Fingerprinter(rate);
  const fclock = new FrameClock(rate);
  let firstFrame = -1;
  let lmCount = 0, lmT = performance.now();

  relay = new Relay(roomInput.value.trim() || 'test', 'listener');
  relay.onStatus = (st) => {
    $('relay').innerHTML = st === 'open' ? '<span class="ok">connected</span>' : `<span class="warn">${st}</span>`;
    $('rtt').textContent = relay!.clock.synced ? `${fmt(relay!.clock.rtt * 1000, 0)} ms` : 'syncing…';
  };
  relay.on('status', (m) => {
    $('playerSays').textContent = m.text;
  });

  await tapAudio(ctx, src, (b) => {
    if (firstFrame < 0) firstFrame = b.frame;
    fclock.observe(b);
    // level meter
    let peak = 0; for (const v of b.samples) peak = Math.max(peak, Math.abs(v));
    $('level').style.width = `${Math.min(100, Math.sqrt(peak) * 100)}%`;
    // optional raw recording (local only)
    if (recording) {
      recording.chunks.push(b.samples.slice());
      recording.until -= b.samples.length;
      if (recording.until <= 0) finishRecording(rate);
    }
    const lms = fp.push(b.samples);
    if (lms.length && relay?.clock.synced) {
      // stream time t is relative to firstFrame; convert to server wall-clock seconds
      const base = relay.clock.toServer(fclock.wallOf(firstFrame));
      relay.send({ type: 'tv-landmarks', h: lms.map((l) => l.hash), t: lms.map((l) => +(base + l.t).toFixed(4)) });
    }
    lmCount += lms.length;
    const now = performance.now();
    if (now - lmT > 2000) { $('lmRate').textContent = fmt(lmCount / ((now - lmT) / 1000), 0); lmCount = 0; lmT = now; }
  });

  $('micState').innerHTML = '<span class="ok">● listening</span>';
  $<HTMLButtonElement>('stop').disabled = false;
  $<HTMLButtonElement>('rec').disabled = false;
  try { wakeLock = await (navigator as any).wakeLock?.request('screen'); } catch { /* not fatal */ }
}

function finishRecording(rate: number): void {
  if (!recording) return;
  const blob = encodeWav(recording.chunks, rate);
  const name = `synema-mic-${new Date(recording.startedAt).toISOString().replace(/[:.]/g, '-')}.wav`;
  recording = null;
  const a = $<HTMLAnchorElement>('dl');
  a.href = URL.createObjectURL(blob); a.download = name; a.style.display = '';
  a.onclick = async (e) => {
    const file = new File([blob], name, { type: 'audio/wav' });
    if ((navigator as any).canShare?.({ files: [file] })) { e.preventDefault(); await (navigator as any).share({ files: [file] }); }
  };
  $('recState').textContent = `ready (${(blob.size / 1e6).toFixed(1)} MB)`;
}

async function stop(): Promise<void> {
  stream?.getTracks().forEach((t) => t.stop());
  await ctx?.close();
  await wakeLock?.release().catch(() => {});
  ctx = null; stream = null;
  $('micState').textContent = 'off';
  $<HTMLButtonElement>('start').disabled = false;
  $<HTMLButtonElement>('stop').disabled = true;
  $<HTMLButtonElement>('rec').disabled = true;
}
