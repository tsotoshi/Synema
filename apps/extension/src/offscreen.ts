import { Fingerprinter } from '../../../packages/engine/src/index.ts';

export interface AudioCheck { sampleRate: number; seconds: number; rmsDb: number; peak: number; landmarksPerSec: number; silentFraction: number; error?: string; }

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'offscreen-capture') return;
  capture(msg.streamId, msg.seconds).then(sendResponse, (e) => sendResponse({ error: String(e) }));
  return true;
});

async function capture(streamId: string, seconds: number): Promise<AudioCheck> {
  const ctx = new AudioContext();
  let stream: MediaStream | null = null;
  let src: AudioNode;
  if (streamId.startsWith('TEST-FILE:')) {
    // Automated tests only: Chrome allows tab capture only after a real click on the toolbar icon,
    // so tests feed a media file through the same analysis pipeline instead.
    const el = new Audio(streamId.slice(10));
    el.crossOrigin = 'anonymous';
    await el.play();
    src = ctx.createMediaElementSource(el);
  } else {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } } as unknown as MediaTrackConstraints,
      video: false,
    });
    src = ctx.createMediaStreamSource(stream);
  }
  src.connect(ctx.destination); // capturing a tab mutes it for the user: play it back so they still hear the movie
  await ctx.audioWorklet.addModule(chrome.runtime.getURL('capture-worklet.js'));
  const node = new AudioWorkletNode(ctx, 'synema-capture', { numberOfInputs: 1, numberOfOutputs: 0 });
  src.connect(node);
  const fp = new Fingerprinter(ctx.sampleRate);
  let n = 0, sumSq = 0, peak = 0, lm = 0, blocks = 0, silent = 0;
  node.port.onmessage = (e) => {
    const s: Float32Array = e.data.samples;
    let bs = 0;
    for (const v of s) { sumSq += v * v; bs += v * v; peak = Math.max(peak, Math.abs(v)); }
    n += s.length; blocks++;
    if (Math.sqrt(bs / s.length) < 1e-4) silent++;
    lm += fp.push(s).length;
  };
  await new Promise((r) => setTimeout(r, seconds * 1000));
  stream?.getTracks().forEach((t) => t.stop());
  await ctx.close();
  const rms = Math.sqrt(sumSq / Math.max(1, n));
  return { sampleRate: ctx.sampleRate, seconds, rmsDb: 20 * Math.log10(rms + 1e-12), peak, landmarksPerSec: lm / seconds, silentFraction: blocks ? silent / blocks : 1 };
}
