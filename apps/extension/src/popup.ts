import { probeFrame, controlTest, type FrameProbe, type VideoInfo, type ControlResult } from './probe.ts';
import type { AudioCheck } from './offscreen.ts';

type Status = 'ok' | 'warn' | 'bad' | 'run';
const $ = (id: string) => document.getElementById(id)!;
const ICON: Record<Status, string> = { ok: '✅', warn: '⚠️', bad: '❌', run: '⏳' };
const report: Record<string, unknown> = { tool: 'synema-site-check 0.1.0', at: new Date().toISOString(), userAgent: navigator.userAgent };
const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '–');

function step(id: string, text: string, status: Status, detail = ''): void {
  let el = document.getElementById(`s-${id}`);
  if (!el) { el = document.createElement('div'); el.id = `s-${id}`; el.className = 'step'; $('steps').append(el); }
  el.innerHTML = `<span class="ic">${ICON[status]}</span><span class="tx">${text}<div class="dt">${detail}</div></span>`;
}

$('run').addEventListener('click', run);
$('copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText(JSON.stringify(report, null, 1));
  $('copy').textContent = 'Copied: paste it to Claude';
});

async function run(): Promise<void> {
  ($('run') as HTMLButtonElement).disabled = true;
  $('steps').innerHTML = '';
  const params = new URLSearchParams(location.search); // ?tabId= is used only by automated tests
  const tab = params.get('tabId') ? await chrome.tabs.get(Number(params.get('tabId'))) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  if (!tab?.id) { step('tab', 'No tab found', 'bad'); return; }
  report.site = tab.url ? new URL(tab.url).host : '?';

  // 1. find the video, in every frame (players are often embedded from another site)
  step('find', 'Finding the video player', 'run');
  let frames: { frameId: number; probe: FrameProbe }[] = [];
  try {
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: probeFrame });
    frames = res.filter((r) => r.result).map((r) => ({ frameId: r.frameId, probe: r.result as FrameProbe }));
  } catch (e) { step('find', 'Could not look inside this page', 'bad', String(e)); report.error = String(e); return finish('bad'); }
  const all = frames.flatMap((f) => f.probe.videos.map((v) => ({ frameId: f.frameId, host: f.probe.host, isTop: f.probe.isTop, v })));
  report.frames = frames.map((f) => ({ host: f.probe.host, isTop: f.probe.isTop, videos: f.probe.videos }));
  if (!all.length) { step('find', 'No video player found', 'bad', 'Start the movie first. If it is playing, the player may be one Synema cannot reach.'); return finish('bad'); }
  const score = (x: { v: VideoInfo }) => (x.v.playing ? 1e9 : 0) + x.v.width * x.v.height;
  const main = [...all].sort((a, b) => score(b) - score(a))[0];
  report.chosen = { frameHost: main.host, inIframe: !main.isTop, ...main.v };
  step('find', `Found ${all.length} video${all.length > 1 ? 's' : ''}; using the ${main.v.playing ? 'playing' : 'largest'} one`, main.v.playing ? 'ok' : 'warn',
    `${main.isTop ? 'in the page' : `inside an embedded player from ${main.host}`} · ${main.v.srcKind}${main.v.drm ? ' · copy-protected (DRM)' : ''}${main.v.playing ? '' : ' · not playing: press play and check again'}`);

  // 2. tab audio (while the movie plays)
  step('audio', 'Listening to the tab audio (5 s)', 'run');
  try {
    const streamId = params.get('testAudio') ? `TEST-FILE:${params.get('testAudio')}` : await new Promise<string>((res, rej) => chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id! }, (id) => (chrome.runtime.lastError ? rej(new Error(chrome.runtime.lastError.message)) : res(id))));
    const a = (await chrome.runtime.sendMessage({ type: 'audio-check', streamId, seconds: 5 })) as AudioCheck & { error?: string };
    report.audio = a;
    if (a.error) step('audio', 'Could not capture tab audio', 'bad', a.error);
    else if (a.landmarksPerSec > 60 && a.silentFraction < 0.6) step('audio', 'Tab audio captured and recognisable', 'ok', `${fmt(a.rmsDb, 0)} dB · ${fmt(a.landmarksPerSec, 0)} fingerprints/s`);
    else if (a.silentFraction > 0.9) step('audio', 'Tab audio is silent', 'bad', 'The site may block audio capture, or the movie is muted / in a quiet scene. Unmute and try again.');
    else step('audio', 'Tab audio captured but weak', 'warn', `${fmt(a.rmsDb, 0)} dB · ${fmt(a.landmarksPerSec, 0)} fingerprints/s. Try a scene with dialogue or music.`);
  } catch (e) { step('audio', 'Could not capture tab audio', 'bad', String(e)); report.audio = { error: String(e) }; }

  // 3–6. controls
  step('ctl', 'Testing play, pause, jump and speed (≈ 10 s)', 'run');
  let c: ControlResult | { error: string };
  try {
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [main.frameId] }, func: controlTest, args: [main.v.index] });
    c = res[0].result as ControlResult | { error: string };
  } catch (e) { c = { error: String(e) }; }
  report.controls = c;
  document.getElementById('s-ctl')?.remove();
  if ('error' in c) { step('ctl', 'Could not control the player', 'bad', c.error); return finish('bad'); }
  step('pos', 'Read playback position', c.progressPerSec > 0.8 && c.progressPerSec < 1.2 ? 'ok' : 'warn', `advances ${fmt(c.progressPerSec)} s per second`);
  step('pp', 'Pause and play', c.pauseOk && c.pauseHolds && c.playOk ? 'ok' : 'bad', c.playError ? `play() refused: ${c.playError}` : c.pauseOk && c.playOk ? '' : 'the site overrides pause/play');
  step('seek', 'Jump (seek)', c.seekOk && c.seekBackOk ? 'ok' : 'bad',
    c.seekOk ? `landed within ${fmt(Math.abs(c.seekErrorSec) * 1000, 0)} ms · playback stalled ${c.seekStallMs} ms` : `seek failed or landed wrong${c.mediaErrors.length ? ' · ' + c.mediaErrors.join('; ') : ''}. Check whether the site showed an error.`);
  step('rate', 'Speed adjustment (±5%)', c.rateAccepted && Math.abs(c.rateMeasured - 1.05) < 0.03 ? 'ok' : 'warn', `measured ${fmt(c.rateMeasured, 3)}× (asked 1.050×)`);

  const audio = report.audio as AudioCheck | undefined;
  const audioOk = audio && !audio.error && audio.landmarksPerSec > 60;
  const ctlOk = c.pauseOk && c.playOk && (c.seekOk || c.rateAccepted);
  finish(audioOk && ctlOk ? 'ok' : audioOk || ctlOk ? 'warn' : 'bad');
}

function finish(s: Status): void {
  report.verdict = s;
  const el = $('summary');
  el.style.display = 'block';
  el.innerHTML = s === 'ok' ? '<b class="ok">Looks compatible with Synema.</b>'
    : s === 'warn' ? '<b class="warn">Partly compatible.</b> Synema may need a workaround on this site.'
    : '<b class="bad">Not compatible as-is.</b>';
  el.innerHTML += '<div class="dt" style="margin-top:6px;color:var(--muted)">Did the movie sound keep playing normally during the check? Mention it when you send the report.</div>';
  ($('after') as HTMLElement).hidden = false;
  ($('run') as HTMLButtonElement).disabled = false;
  ($('run') as HTMLButtonElement).textContent = 'Check again';
}
