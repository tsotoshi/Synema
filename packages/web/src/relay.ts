import { ServerClock, localNow } from './clock.ts';

export type Role = 'listener' | 'player';
type Handler = (msg: any) => void;

/** WebSocket client for the dev relay: joins a room, keeps the clock synced, reconnects automatically. */
export class Relay {
  readonly clock = new ServerClock();
  private ws: WebSocket | null = null;
  private handlers = new Map<string, Handler[]>();
  private pingTimer: ReturnType<typeof setInterval> | undefined;
  status: 'connecting' | 'open' | 'closed' = 'connecting';
  onStatus: (s: string) => void = () => {};

  private room: string;
  private role: Role;
  constructor(room: string, role: Role) { this.room = room; this.role = role; this.connect(); }

  private connect(): void {
    const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;
    this.status = 'connecting'; this.onStatus(this.status);
    ws.onopen = () => {
      this.status = 'open'; this.onStatus(this.status);
      ws.send(JSON.stringify({ type: 'join', room: this.room, role: this.role }));
      const ping = () => ws.readyState === 1 && ws.send(JSON.stringify({ type: 'ping', t0: localNow() }));
      ping();
      clearInterval(this.pingTimer);
      let n = 0;
      this.pingTimer = setInterval(() => { ping(); n++; }, 1000); // 1 Hz is cheap and keeps min-RTT fresh
    };
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data as string);
      if (msg.type === 'pong') { this.clock.onPong(msg.t0, msg.ts); this.onStatus(this.status); return; }
      for (const h of this.handlers.get(msg.type) ?? []) h(msg);
    };
    ws.onclose = () => {
      this.status = 'closed'; this.onStatus(this.status);
      clearInterval(this.pingTimer);
      setTimeout(() => this.connect(), 1500);
    };
  }

  on(type: string, h: Handler): void {
    if (!this.handlers.has(type)) this.handlers.set(type, []);
    this.handlers.get(type)!.push(h);
  }
  send(msg: object): void {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg));
  }
}
