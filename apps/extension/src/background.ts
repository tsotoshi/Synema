// Service worker: owns the offscreen document that captures tab audio.
const OFFSCREEN = 'offscreen.html';

async function ensureOffscreen(): Promise<void> {
  const contexts = await chrome.runtime.getContexts({ contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT] });
  if (contexts.length) return;
  await chrome.offscreen.createDocument({ url: OFFSCREEN, reasons: [chrome.offscreen.Reason.USER_MEDIA], justification: 'Analyse tab audio to synchronise playback' });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type !== 'audio-check') return;
  (async () => {
    await ensureOffscreen();
    const res = await chrome.runtime.sendMessage({ type: 'offscreen-capture', streamId: msg.streamId, seconds: msg.seconds });
    sendResponse(res);
  })().catch((e) => sendResponse({ error: String(e) }));
  return true; // async response
});
