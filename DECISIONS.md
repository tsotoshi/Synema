# Synema — Decision Log

Format: ID · status · decision · why · trade-offs. Status: **Proposed** (awaiting approval) / Accepted / Superseded.

### D-001 · Proposed · Landmark (Shazam-style) fingerprinting, written in-house in TypeScript
- **Why:** robust to phone mic + noise, 16 ms resolution, instant lookup over long histories, and
  exchanges hashes instead of audio. Existing browser-capable implementations (Olaf, Panako) are AGPL.
  Chromaprint uses music-oriented chroma features with ~125 ms resolution.
- **Trade-off:** we own the code and the tuning. Mitigation: benchmark against audfprint (MIT) in Phase 1A.

### D-002 · Proposed · One TypeScript engine for experiments and production (not Python first)
- **Why:** the engine must ultimately run in Safari and in a Chrome extension. Writing it in Python and
  then porting risks behaviour differences, and testing the real code from day one is worth more.
  Node runs the same code for the offline matrix.
- **Trade-off:** Python has nicer plotting. ffmpeg (CLI) handles the degradations, and we output CSV/JSON
  that can be charted later if needed.

### D-003 · Proposed · Matching runs on the controlled device; the server is a relay only
- **Why:** lowest latency to action, $0 compute, no audio leaves a device, and the relay is replaceable.
- **Trade-off:** the extension does more work (still trivial CPU).

### D-004 · Proposed · Controlled-side history keyed by media time
- **Why:** survives pauses/seeks, turns into a movie index over time, and makes corrections a direct
  calculation.

### D-005 · Proposed · Supabase Realtime broadcast as the relay (from Phase 1B-ii)
- **Why:** you already know it, the free tier is ample, and it works from HTTPS pages (a LAN WebSocket
  from an HTTPS iPhone page would be blocked as mixed content).
- **Alternatives:** Cloudflare Durable Objects / PartyKit (also cheap, new to you), WebRTC data channel
  (still needs signaling; marginal latency gain we don't need).

### D-006 · Proposed · Vite + vanilla TypeScript for PoC pages; no Next.js until Phase 5
- **Why:** these pages are static. Next.js adds SSR/routing we don't need.

### D-007 · Proposed · Correction policy
- Deadband ±150 ms; playbackRate 0.95–1.05 for |offset| < 2.5 s; seek otherwise; ≥ 2 consecutive
  agreeing high-confidence matches before acting; 10 s cooldown after a seek; never act below the
  confidence threshold.

### D-008 · Proposed · Revised accuracy target: aim ≤ 250 ms, accept ≤ 500 ms
- **Why:** 0.5 s is easy to reach. Beyond ~150 ms FaceTime's own latency hides any difference.
