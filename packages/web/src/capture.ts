import { localNow } from './clock.ts';

export interface Block { samples: Float32Array; frame: number; arrival: number; }

/**
 * Taps an AudioNode through the capture worklet. `onBlock` gets mono samples with the context frame index
 * of the first sample and the local arrival time.
 */
export async function tapAudio(ctx: AudioContext, source: AudioNode, onBlock: (b: Block) => void, workletUrl = '/dist/capture-worklet.js'): Promise<AudioWorkletNode> {
  await ctx.audioWorklet.addModule(workletUrl);
  const node = new AudioWorkletNode(ctx, 'synema-capture', { numberOfInputs: 1, numberOfOutputs: 0 });
  node.port.onmessage = (e) => onBlock({ samples: e.data.samples, frame: e.data.frame, arrival: localNow() });
  source.connect(node);
  return node;
}

/**
 * Maps audio-context frames to local wall time using the lower envelope of (arrival − frame/rate):
 * a block can never arrive before it was captured, so the minimum over a sliding window is the best
 * estimate of the capture-time anchor. Tracks slow clock drift. A constant input latency remains,
 * which Phase 1B calibrates.
 */
export class FrameClock {
  private hist: { at: number; a: number }[] = [];
  anchor = NaN;
  private rate: number;
  private windowSec: number;
  constructor(rate: number, windowSec = 30) { this.rate = rate; this.windowSec = windowSec; }
  observe(b: Block): void {
    const a = b.arrival - (b.frame + b.samples.length) / this.rate;
    this.hist.push({ at: b.arrival, a });
    while (this.hist.length && this.hist[0].at < b.arrival - this.windowSec) this.hist.shift();
    this.anchor = Math.min(...this.hist.map((h) => h.a));
  }
  /** Local wall time at which context frame `frame` was captured. */
  wallOf(frame: number): number { return this.anchor + frame / this.rate; }
}
