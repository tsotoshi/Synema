# Synema — Roadmap

Legend: ⬜ not started · 🟨 in progress · ✅ done (gate passed). **Current: Phase 1B tools built and tested in simulation; waiting for the owner's home test (PHASE1B_GUIDE.md).**

Complexity: S = 1–2 Claude Code sessions · M = 3–5 · L = 6+.

---

## Phase 0 — Research & plan ✅
Output: `RESEARCH.md`, `ARCHITECTURE.md`, `DECISIONS.md`, this file.

## Phase 1A — Offline matching experiment ✅ (gate mostly passed, see TEST_RESULTS.md)
**Build:** `packages/engine` (dsp, fingerprint, matcher) in TypeScript with unit tests (Vitest), plus
`experiments/run-matrix.ts`, which takes authorized test media, applies degradations with ffmpeg and
reports accuracy.
**Test media:** Blender open movies (CC-BY: *Tears of Steel* incl. its stereo/5.1/no-dialogue mixes, *Sintel*).
A feature-length public-domain film for long drift tests is still to do (archive.org is not reachable from the cloud environment). Media is downloaded by script and **not committed**.
**Matrix:** offsets {0.5, 2, 5, 15, 30, 60, 300 s} × query length {3, 5, 10, 15 s} × degradations:
volume −30…+6 dB; pink noise and talking noise at SNR 20/10/5/0 dB; MP3 64k / AAC 96k / Opus 32k;
44.1/48/16 kHz resampling; small-speaker EQ; room reverb (impulse responses); clock skew ±100 ppm;
an "alternate cut" with an inserted 18 s intro and a deleted scene. Negative controls: a different movie,
and silence.
**Metrics:** correct-match rate (|error| < 100 ms), median and p95 error, false-positive rate, CPU time.
Baseline comparison against audfprint.
**Gate → 1B:** ≥ 95% correct for 10 s queries at SNR ≥ 10 dB with compression + reverb; median error
≤ 30 ms after refinement; **zero** false positives on negative controls at the chosen threshold; history-length rule
(§4 of RESEARCH) confirmed.

## Phase 1B — Real-world microphone experiment 🟨 (tools ready, home test pending)
**Setup (step 1, ground truth):** the LG TV plays a Blender movie (YouTube app on webOS).
**Setup (step 2, realistic):** the LG TV plays a Max/Disney+ title in its native app, and the MacBook plays the same title in Chrome via a minimal tab-capture extension. This doubles as the Phase 2 DRM-audio risk test. MacBook plays
the downloaded file in `apps/harness-player` (**headphones on**). iPhone runs
`apps/listener`. Both are served by a small Node server on the MacBook, made HTTPS via a Cloudflare quick tunnel.
- **1B-i (offline):** the listener records a 2–3 min WAV (dev-only, stays on your devices) and shares it to
  the Mac via AirDrop. The CLI matches it against the file and reports where the TV was. This isolates
  "does iPhone Safari mic audio match" from any networking.
- **1B-ii (live):** the listener streams fingerprints to the harness player, which **displays**
  ahead/behind, offset and confidence. No playback control yet.
**Vary:** 3 mic distances (0.5/2/4 m), quiet vs loud volume, talking in the room, a speech-heavy film vs
a music-heavy film, start offsets 2–60 s. Comparison listener: MacBook Chrome mic (tests the FaceTime
alternative and iOS processing effects).
**Gate → 2:** ≥ 90% of 10 s windows match with |error| < 100 ms at normal listening volume and 1–3 m;
no false matches; works with the iOS mic processing we actually get.

## Phase 2 — Browser playback control 🟨 (Site Check spike built: `apps/extension`, SITE_CHECK_GUIDE.md)
**First task (risk spike, ~1 session):** an extension that tab-captures audio and logs RMS level +
`currentTime` on **Max, Disney+, Netflix, YouTube** (the services you two actually have). This
answers "does DRM block tab audio?" and "can we seek/rate-change?" before we build more.
Then: generic HTML5 adapter, offscreen capture with audio passthrough, sync controller (deadband,
rate-nudge, seek, cooldown, confidence gate), Sync Now button. Still runs locally against the iPhone.
**Gate → 3:** harness film auto-corrects from ±2/5/15/30 s to within 100 ms (p95 ≤ 250 ms), no oscillation over 30 min,
no correction under low confidence. Per-site support table filled with tested results.

## Phase 3 — Remote synchronization ⬜ (S–M)
Cloudflare Worker + Durable Object per room (unguessable 128-bit room ID + short invite code), device
roles, clock-offset pings, reconnection. **Free tier only.**
**Gate → 4:** a real session MA ↔ Vancouver: initial sync < 15 s (small offsets), held within 100 ms (p95 ≤ 250 ms)
for one full film, recovers from a network drop.

## Phase 4 — Continuous synchronization ⬜ (M)
Pause inference, buffering/ad recovery, dynamic version offsets (piecewise offset map), anti-thrash,
quiet-scene coasting, drift tracking.
**Gate → 5:** three complete movies on real services with ≤ 2 manual interventions each.

## Phase 5 — Product UI ⬜ (M)
Dark cinematic UI, deep violet accent, create/join room, status, diagnostics panel. Likely React + Vite
(Next.js only if we need server rendering, which we probably don't).

## Phase 6 — Smart TV integration ⬜ (research first)
Read-only research on TV remote APIs (LG webOS SSAP, Samsung Tizen, Apple TV MediaRemote/companion,
Android TV, Roku ECP). Expect play/pause control to be possible on some models, and reliable playback
*position* of third-party apps to be mostly unavailable.

## Phase 7 — FaceTime compatibility ⬜
First candidate: **MacBook or Mac mini as the TV listener** (no purchase). Then on-demand matching, then
spare phone/tablet, then ESP32/Pi microphone.

## Phase 8 — Commercial ⬜
Native iOS listener (raw mic via `AVAudioSession` measurement mode, background audio), accounts, groups,
store publishing, trademark/patent review.

## Running costs (estimate)
| Item | Cost |
|---|---|
| Cloudflare Workers free plan + Durable Objects (~1 msg/s/device ≈ 15k msgs per movie) | $0 |
| Cloudflare quick tunnel for Phase 1B (no account) | $0 |
| Vercel Hobby (static listener page; non-commercial use only) | $0 |
| Chrome extension: load unpacked for testing / Web Store listing | $0 / $5 one-time |
| Apple Developer Program (only at Phase 8 native app) | $99/yr |
| Paid AI / fingerprint APIs | none needed |
