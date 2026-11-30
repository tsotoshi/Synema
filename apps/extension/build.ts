/** Builds the extension into apps/extension/dist (load it via chrome://extensions → Load unpacked). */
import { build } from 'esbuild';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const here = new URL('.', import.meta.url).pathname;
const dist = join(here, 'dist');
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: { popup: join(here, 'src/popup.ts'), background: join(here, 'src/background.ts'), offscreen: join(here, 'src/offscreen.ts'), 'capture-worklet': join(here, '../../packages/web/src/capture-worklet.ts') },
  outdir: dist, bundle: true, format: 'esm', target: 'chrome116', minify: false, logLevel: 'warning',
  keepNames: false,
});
cpSync(join(here, 'static'), dist, { recursive: true });

// 128×128 icon: violet disc (generated, so no binary assets in git)
const S = 128, raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - 63.5, y - 63.5), o = y * (S * 4 + 1) + 1 + x * 4;
    const inside = d < 60, ring = d > 34 && d < 44;
    raw[o] = ring ? 236 : 124; raw[o + 1] = ring ? 233 : 77; raw[o + 2] = ring ? 245 : 255; raw[o + 3] = inside ? 255 : 0;
  }
}
const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
const chunk = (t: string, d: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
writeFileSync(join(dist, 'icon128.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log('built', dist);
