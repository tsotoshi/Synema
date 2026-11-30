/** Local wall clock in seconds (high resolution). */
export const localNow = (): number => (performance.timeOrigin + performance.now()) / 1000;

/**
 * NTP-style estimate of (server clock − local clock) from ping/pong pairs.
 * Uses the sample with the smallest round-trip time among the last 30 (least affected by queueing).
 */
export class ServerClock {
  private samples: { rtt: number; offset: number }[] = [];
  offset = 0;
  rtt = NaN;

  onPong(t0: number, serverTime: number): void {
    const t1 = localNow();
    const rtt = t1 - t0;
    this.samples.push({ rtt, offset: serverTime - (t0 + t1) / 2 });
    if (this.samples.length > 30) this.samples.shift();
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
    this.offset = best.offset;
    this.rtt = best.rtt;
  }
  get synced(): boolean { return this.samples.length >= 3; }
  /** Current server time (s). */
  now(): number { return localNow() + this.offset; }
  toServer(local: number): number { return local + this.offset; }
}
