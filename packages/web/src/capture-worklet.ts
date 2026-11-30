// AudioWorklet processor: forwards mono input in ~2048-sample blocks with the context frame index of the block start.
// Bundled separately (dist/capture-worklet.js) and loaded with audioWorklet.addModule().
declare const currentFrame: number;
declare class AudioWorkletProcessor { readonly port: MessagePort; }
declare function registerProcessor(name: string, ctor: unknown): void;

class SynemaCapture extends AudioWorkletProcessor {
  private buf = new Float32Array(2048);
  private n = 0;
  private startFrame = 0;
  process(inputs: Float32Array[][]): boolean {
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const len = input[0].length;
    for (let i = 0; i < len; i++) {
      if (this.n === 0) this.startFrame = currentFrame + i;
      let v = 0;
      for (let c = 0; c < input.length; c++) v += input[c][i];
      this.buf[this.n++] = v / input.length;
      if (this.n === this.buf.length) {
        this.port.postMessage({ frame: this.startFrame, samples: this.buf }, [this.buf.buffer]);
        this.buf = new Float32Array(2048);
        this.n = 0;
      }
    }
    return true;
  }
}
registerProcessor('synema-capture', SynemaCapture);
