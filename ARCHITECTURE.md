# Synema — Architecture (proposed, not yet built)

## Overview

```
 Massachusetts (reference)                         Vancouver (controlled)
 ┌──────────────┐  sound   ┌──────────────────┐     ┌────────────────────────────────┐
 │ TV + Sonos   │ ───────▶ │ Listener (iPhone │     │ Chrome extension               │
 │ (any app)    │          │ Safari web page) │     │  offscreen doc: tab audio ─┐   │
 └──────────────┘          │  mic → engine    │     │  engine: fingerprint+index │   │
                           │  = hashes+times  │     │  matcher ◀─────────────────┘   │
                           └────────┬─────────┘     │  sync controller → adapter ──▶ <video>
                                    │ fingerprints  │                                 │
                                    ▼ (≈1 KB/s)     └──────────────▲─────────────────┘
                           ┌──────────────────────────────────────┴┐
                           │ Relay: Cloudflare Worker + Durable Obj │
                           │ (no audio, no matching, no storage)    │
                           └────────────────────────────────────────┘
```

## Modules (each independent and replaceable)

| Module | Runs in | Responsibility | Depends on |
|---|---|---|---|
| `engine/dsp` | anywhere (pure TS) | Resample to 8 kHz, STFT, peak picking, onset envelope | nothing |
| `engine/fingerprint` | anywhere | Peaks → landmark hashes `(hash, t)` | dsp |
| `engine/matcher` | anywhere | Hash index, offset histogram, confidence, version-offset tracking | fingerprint |
| `engine/sync` | anywhere | Turns matches + clocks + player state into decisions: none / rate-nudge / seek / pause, with hysteresis and cooldowns | matcher |
| `capture/*` | browser | **Audio sources** behind one interface: `MicSource`, `TabCaptureSource`, `MediaElementSource`, `FileSource` (tests) | Web Audio |
| `adapters/*` | content script | **Player adapters**: `detect()`, `getState()`, `play/pause`, `seek`, `setRate`. `html5-generic` first, then site adapters as each is tested | DOM |
| `transport/*` | browser | `LocalTransport` (BroadcastChannel), `WebSocketTransport` (MacBook Node relay in 1B, Cloudflare Durable Object in 3). Plus clock-sync pings | — |
| `apps/dev-server` | MacBook (Node) | Phase 1B: bundles pages with esbuild and relays fingerprints/clock pings by WebSocket. Exposed to the iPhone through a Cloudflare quick tunnel | esbuild, ws |
| `apps/listener` | iPhone Safari | Mic capture → fingerprints → transport. Big "TV paused" button | engine, capture, transport |
| `apps/harness-player` | MacBook Chrome (localhost) | Phase 1B controlled side **without** an extension: plays a local test file in `<video>`, taps audio via `MediaElementSource` | engine, capture |
| `apps/extension` (now: Site Check) | Chrome MV3 | Popup finds the main `<video>` in all frames (incl. cross-origin iframes and shadow DOM), tests controls by script injection, and captures tab audio via `tabCapture` + offscreen document → worklet → fingerprinter. Later: the production controlled side |
| `apps/extension` (later) | Chrome MV3 | Production controlled side | all |

## Key design choices
- **Matching happens on the controlled device.** It owns the player, so it needs the result first and
  can act without another network round trip. The server never sees audio and does no compute.
- **Controlled-side hashes are keyed by media time (`video.currentTime`), reference-side hashes by
  capture time.** A match then directly says "this TV moment = this point in her video", so pauses and
  seeks on her side don't invalidate her history.
- **Full-session history on both sides** (~3.5 MB per 2 h movie), so large offsets match as soon as the
  same content has been heard by both.
- **Corrections are conservative:** no action below the confidence threshold, a consecutive-agreement
  requirement, a deadband (±150 ms), playbackRate for < ~2.5 s, seek for larger, and a cooldown after
  each seek.

## Message protocol (draft)
- `fp` `{deviceId, seq, captureClock, t0, hashes: Uint32 pairs (hash, dtFrames)}`, sent once per ~1 s
- `env` `{deviceId, t0, onset envelope 100 Hz}`, only if Phase 1A shows refinement is needed
- `ping/pong` `{t_send, t_recv}`, for clock offset estimation
- `control` `{type: 'tv-paused' | 'tv-resumed' | 'sync-now'}`
- `status` `{state, offsetMs, confidence}`, for the listener UI
