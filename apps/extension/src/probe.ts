/**
 * Functions injected into page frames with chrome.scripting.executeScript.
 * They are serialised with toString(), so they must be fully self-contained (no imports, no outer helpers).
 */

export interface VideoInfo {
  index: number; playing: boolean; paused: boolean; currentTime: number; duration: number;
  width: number; height: number; readyState: number; srcKind: string; drm: boolean; muted: boolean; volume: number;
}
export interface FrameProbe { href: string; host: string; isTop: boolean; videos: VideoInfo[]; }

export function probeFrame(): FrameProbe {
  const found: HTMLVideoElement[] = [];
  const walk = (root: Document | ShadowRoot) => {
    root.querySelectorAll('video').forEach((v) => found.push(v));
    root.querySelectorAll('*').forEach((el) => { if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!); });
  };
  walk(document);
  return {
    href: location.href.slice(0, 200), host: location.host, isTop: window.top === window,
    videos: found.map((v, index) => {
      const r = v.getBoundingClientRect();
      const src = v.currentSrc || v.src || '';
      return {
        index, playing: !v.paused && !v.ended && v.readyState > 2, paused: v.paused, currentTime: v.currentTime,
        duration: Number.isFinite(v.duration) ? v.duration : -1, width: Math.round(r.width), height: Math.round(r.height),
        readyState: v.readyState, srcKind: v.srcObject ? 'stream' : src.startsWith('blob:') ? 'blob (streaming player)' : src ? 'file/url' : 'none',
        drm: !!(v as HTMLVideoElement & { mediaKeys?: unknown }).mediaKeys, muted: v.muted, volume: v.volume,
      };
    }),
  };
}

export interface ControlResult {
  progressPerSec: number; pauseOk: boolean; pauseHolds: boolean; playOk: boolean; playError?: string;
  seekOk: boolean; seekErrorSec: number; seekStallMs: number; seekBackOk: boolean;
  rateAccepted: boolean; rateMeasured: number; mediaErrors: string[]; restored: boolean;
}

export async function controlTest(index: number): Promise<ControlResult | { error: string }> {
  const found: HTMLVideoElement[] = [];
  const walk = (root: Document | ShadowRoot) => {
    root.querySelectorAll('video').forEach((v) => found.push(v));
    root.querySelectorAll('*').forEach((el) => { if ((el as HTMLElement).shadowRoot) walk((el as HTMLElement).shadowRoot!); });
  };
  walk(document);
  const v = found[index];
  if (!v) return { error: 'video disappeared' };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const once = (ev: string, ms: number) => new Promise<boolean>((res) => {
    const t = setTimeout(() => { v.removeEventListener(ev, h); res(false); }, ms);
    const h = () => { clearTimeout(t); res(true); };
    v.addEventListener(ev, h, { once: true });
  });
  const mediaErrors: string[] = [];
  const onErr = () => mediaErrors.push(`MediaError ${v.error?.code ?? '?'} ${v.error?.message ?? ''}`.trim());
  v.addEventListener('error', onErr);
  const wasPaused = v.paused;
  if (wasPaused) { try { await v.play(); } catch { /* reported below */ } await sleep(500); }

  // 1. is it progressing?
  let t0 = v.currentTime, w0 = performance.now();
  await sleep(1000);
  const progressPerSec = (v.currentTime - t0) / ((performance.now() - w0) / 1000);

  // 2. pause
  v.pause();
  await sleep(600);
  const pauseOk = v.paused;
  const tp = v.currentTime;
  await sleep(600);
  const pauseHolds = Math.abs(v.currentTime - tp) < 0.05;

  // 3. play
  let playError: string | undefined;
  try { await v.play(); } catch (e) { playError = String(e); }
  await sleep(1200);
  const playOk = !v.paused && v.currentTime > tp + 0.3;

  // 4. seek forward 3 s
  t0 = v.currentTime;
  const target = t0 + 3;
  w0 = performance.now();
  v.currentTime = target;
  const seeked = await once('seeked', 8000);
  const wSeeked = performance.now();
  await sleep(1000);
  const elapsed = (performance.now() - w0) / 1000;
  // if the seek landed exactly and playback resumed, currentTime ≈ target + (elapsed − stall)
  const stall = elapsed - (v.currentTime - target);
  const seekErrorSec = v.currentTime - (target + (performance.now() - wSeeked) / 1000);
  const seekOk = seeked && Math.abs(seekErrorSec) < 0.5 && !v.paused && mediaErrors.length === 0;

  // 5. seek back 3 s (restore position)
  const t1 = v.currentTime;
  v.currentTime = t1 - 3;
  const seekBackOk = (await once('seeked', 8000)) && Math.abs(v.currentTime - (t1 - 3)) < 1;
  await sleep(500);

  // 6. playback rate 1.05 for 3 s
  v.playbackRate = 1.05;
  await sleep(150);
  const rateAccepted = Math.abs(v.playbackRate - 1.05) < 1e-6;
  const ra = v.currentTime, rw = performance.now();
  await sleep(3000);
  const rateMeasured = (v.currentTime - ra) / ((performance.now() - rw) / 1000);
  v.playbackRate = 1;

  if (wasPaused) v.pause();
  v.removeEventListener('error', onErr);
  return { progressPerSec, pauseOk, pauseHolds, playOk, playError, seekOk, seekErrorSec, seekStallMs: Math.round(stall * 1000), seekBackOk, rateAccepted, rateMeasured, mediaErrors, restored: true };
}
