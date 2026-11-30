/**
 * Phase 1B end-to-end check in headless Chromium (no real devices):
 * the listener page hears a degraded "TV" recording through Chromium's fake microphone,
 * the player page plays the same film, and we check the reported difference.
 *   node experiments/e2e-1b.ts <dir with tv_mic.wav and tos_clip.webm>
 */
import { createRequire } from 'node:module';
// eslint-disable-next-line
const { chromium } = createRequire(import.meta.url)('playwright') as any; // globally installed in the dev container
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const dir = process.argv[2];
const port = 5191;
const server = spawn('node', ['apps/dev-server/server.ts', '--port', String(port)], { env: { ...process.env, SYNEMA_MEDIA: dir }, stdio: 'inherit' });
await new Promise((r) => setTimeout(r, 4000));
const base = `http://localhost:${port}`;
const browser = await chromium.launch({
  args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${join(dir, 'tv_mic.wav')}`, '--autoplay-policy=no-user-gesture-required'],
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
try {
  const ctx = await browser.newContext();
  const listener = await ctx.newPage();
  const player = await ctx.newPage();
  listener.on('console', (m: any) => m.type() === 'error' && console.log('[listener]', m.text()));
  player.on('console', (m: any) => m.type() === 'error' && console.log('[player]', m.text()));
  await player.goto(`${base}/player?room=e2e&src=/media/tos_clip.webm`);
  await listener.goto(`${base}/listener?room=e2e`);
  await listener.click('#start');
  const tListen = Date.now();
  await sleep(4000); // "TV" has been playing ~4 s before the browser starts → browser ≈ 4 s behind
  await player.evaluate(() => (document.getElementById('video') as HTMLVideoElement).play());
  const tPlay = Date.now();
  console.log(`expected roughly: browser BEHIND by ≈ ${((tPlay - tListen) / 1000).toFixed(2)} s (± startup latency of fake mic / media)`);
  let first = 0;
  for (let i = 0; i < 25; i++) {
    await sleep(1000);
    const st = await player.evaluate(() => ({ v: document.getElementById('verdict')!.textContent, d: document.getElementById('delta')!.textContent, c: document.getElementById('conf')!.textContent, tv: document.getElementById('tvCount')!.textContent }));
    if (!first && st.d && st.d !== '–') first = i + 1;
    if (i % 5 === 4 || (first && first === i + 1)) console.log(`t+${i + 1}s`, JSON.stringify(st));
  }
  console.log(`first estimate after ${first} s of browser playback`);
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const sd = (a: number[]) => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };
  const snap = async () => player.evaluate(() => { const s = (window as any).__synema; return { d: s.estimates.slice(-8).map((e: any) => e.delta), segC: s.segC, segId: s.segId }; });
  let prev = await snap();
  console.log('initial', med(prev.d).toFixed(4), 'std ms', (sd(prev.d) * 1000).toFixed(2), 'segC', prev.segC);
  const jumps = (process.env.JUMPS ?? '5,-10,3,20,-7').split(',').map(Number);
  const errs: number[] = [];
  for (const j of jumps) {
    // Ground truth: a seek also stalls playback briefly while the TV keeps going, so the true change is j − stall.
    // stall = wall time elapsed − media time elapsed (excluding the jump), measured from the page's own clock.
    const w1 = await player.evaluate((j: number) => { const v = document.getElementById('video') as HTMLVideoElement; const r = { w: performance.now() / 1000, ct: v.currentTime }; v.currentTime += j; return r; }, j);
    await sleep(15000);
    const w2 = await player.evaluate(() => ({ w: performance.now() / 1000, ct: (document.getElementById('video') as HTMLVideoElement).currentTime }));
    const stall = (w2.w - w1.w) - (w2.ct - w1.ct - j);
    const expected = j - stall;
    const cur = await snap();
    const measured = med(cur.d) - med(prev.d);
    errs.push((measured - expected) * 1000);
    console.log(`jump ${j}s: seek stall ${(stall * 1000).toFixed(0)} ms → expected ${expected.toFixed(4)}, measured ${measured.toFixed(4)} s, error ${((measured - expected) * 1000).toFixed(1)} ms, std ${(sd(cur.d) * 1000).toFixed(2)} ms`);
    prev = cur;
  }
  console.log('jump errors (ms):', errs.map((e) => e.toFixed(1)).join(', '));
} finally {
  await browser.close();
  server.kill();
}
