/**
 * Automated check of the Site Check extension against a local page that mimics a third-party streaming site:
 * the movie plays inside a cross-origin iframe (localhost vs 127.0.0.1) next to a small muted decoy video.
 *   node experiments/e2e-extension.ts <dir containing tos_clip.webm>
 */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createReadStream, statSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const { chromium } = createRequire(import.meta.url)('playwright') as any;

const dir = process.argv[2];
const ext = new URL('../apps/extension/dist', import.meta.url).pathname;
const port = 5195;
createServer((req, res) => {
  const u = new URL(req.url ?? '/', 'http://x');
  res.setHeader('access-control-allow-origin', '*');
  if (u.pathname === '/site') { res.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><title>Fake stream site</title><body style="background:#111"><h3 style="color:#ccc">Totally Real Streams</h3><video src="http://localhost:${port}/media/tos_clip.webm" muted autoplay loop width="120"></video><iframe src="http://127.0.0.1:${port}/embed" width="800" height="450" allow="autoplay"></iframe></body>`); return; }
  if (u.pathname === '/embed') { res.writeHead(200, { 'content-type': 'text/html' }).end(`<!doctype html><body style="margin:0"><div id="host"></div><script>const h=document.getElementById('host').attachShadow({mode:'open'});h.innerHTML='<video id="v" src="/media/tos_clip.webm" style="width:100%" autoplay></video>';</script></body>`); return; }
  if (u.pathname.startsWith('/media/')) {
    const f = join(dir, u.pathname.slice(7)); const size = statSync(f).size; const m = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
    const s = m?.[1] ? +m[1] : 0, e = m?.[2] ? +m[2] : size - 1;
    res.writeHead(m ? 206 : 200, { 'content-type': 'video/webm', 'accept-ranges': 'bytes', 'content-length': e - s + 1, ...(m ? { 'content-range': `bytes ${s}-${e}/${size}` } : {}) });
    createReadStream(f, { start: s, end: e }).pipe(res); return;
  }
  res.writeHead(404).end();
}).listen(port);

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pw-ext-')), {
  headless: true, channel: 'chromium',
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--autoplay-policy=no-user-gesture-required'],
});
try {
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent('serviceworker');
  const extId = sw.url().split('/')[2];
  const site = await ctx.newPage();
  await site.goto(`http://localhost:${port}/site`);
  await site.waitForTimeout(3000);
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ url: 'http://localhost/*' }))[0]?.id ?? (await chrome.tabs.query({})).find((t: any) => t.url?.includes('/site'))?.id);
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html?tabId=${tabId}&testAudio=${encodeURIComponent(`http://localhost:${port}/media/tos_clip.webm`)}`);
  await site.bringToFront();
  await popup.evaluate(() => (document.getElementById('run') as HTMLButtonElement).click());
  await popup.waitForSelector('#after:not([hidden])', { timeout: 60000 });
  const steps = await popup.$$eval('.step', (els: Element[]) => els.map((e) => e.textContent?.replace(/\s+/g, ' ').trim()));
  console.log(steps.join('\n'));
  console.log('SUMMARY:', await popup.$eval('#summary', (e: Element) => e.textContent?.trim()));
} finally {
  await ctx.close();
  process.exit(0);
}
