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

### D-005 · Proposed · Relay: local Node server + Cloudflare quick tunnel (Phase 1B); Cloudflare Workers + Durable Object (Phase 3)
- **Why:** the relay only passes small messages (no database). The owner has no free Supabase project slots left.
  Phase 1B: a small Node server on the MacBook serves the pages and the WebSocket relay. `cloudflared tunnel --url`
  (no account) provides the HTTPS the iPhone mic requires. Phase 3: one Durable Object per room on the Workers
  free plan, with no project-count limit.
- **Alternatives:** Supabase Realtime (no free slot), Ably/Pusher free tiers, WebRTC via the public PeerJS
  server (no SLA), Mac mini + named tunnel (must stay online). Transport is pluggable, so this is easy to change.

### D-006 · Proposed · Vite + vanilla TypeScript for PoC pages; no Next.js until Phase 5
- **Why:** these pages are static. Next.js adds SSR/routing we don't need.

### D-007 · Proposed · Correction policy
- Deadband ±60 ms; playbackRate 0.95–1.05 for |offset| < 2.5 s; seek otherwise; ≥ 2 consecutive
  agreeing high-confidence matches before acting; 10 s cooldown after a seek; never act below the
  confidence threshold.

### D-008 · Accepted · Accuracy target: aim ≤ 100 ms, accept ≤ 250 ms (owner wants "completely synced")
- **Why:** ~100 ms is around the threshold where people stop noticing timing differences, which is effectively
  "perfect" to the viewer. Exactly zero is physically impossible across two devices and networks.
- **Requires:** fine refinement (onset-envelope correlation) as a standard step, per-device output-delay
  calibration (Bluetooth!), and min-RTT clock sync. FaceTime's own 150–300 ms voice delay is outside our control.
- Supersedes the earlier ≤ 250 ms / ≤ 500 ms proposal. Claims are made only from measured results.

### D-009 · Accepted · Fingerprint tuning and evidence pooling (from Phase 1A)
- peaksPerBlock 30 and fanout 10 (~400 landmarks/s ≈ 3 KB/s per device). Match thresholds: score ≥ 12, ratio ≥ 3.
- The matcher pools evidence over a **growing window of up to 30 s** while the offset is stable, instead of fixed 10 s
  windows. In harsh synthetic noise this lifts the success rate from 75% to 94% per window with zero wrong matches.
- Fine refinement (onset-envelope correlation) is **not needed**: landmark offsets already have 2–5 ms median error.

### D-010 · Accepted · Site-agnostic player support (owner requirement)
- The extension works with **any page that has a standard HTML5 video player**, including players in cross-origin
  iframes, rather than relying on per-site adapters. The owner's partner uses non-major streaming sites.
- Implementation: content script in all frames, choose the main playing `<video>` (manual pick as fallback), tab-level
  audio capture, and a built-in "test this page" diagnostic. Personal build is loaded unpacked with all-sites permission.
- Synema still never downloads, hosts or retransmits video and never bypasses DRM. A commercial listing must not market
  support for unlicensed sites (store policy and legal risk).

### D-011 · Accepted · Seek compensation and segment handling (from Phase 1B simulation)
- A seek stalls playback 4–43 ms (more on streaming sites) while the TV keeps playing. Seeks must aim ahead by the
  expected stall, and the result must be re-measured, not assumed.
- The player tracks continuous-playback **segments**, each with its own media-time mapping. A segment (re)starts on
  `playing` **or** `seeked` and drops its first 0.5 s of audio.
