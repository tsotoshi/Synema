# Synema — Known Limitations

_Expected limitations from research. Each one moves to "confirmed" or "resolved" once tested._

| # | Limitation | Status | Impact / fallback |
|---|---|---|---|
| L1 | Tab audio capture of DRM sites (Max, Disney+, Netflix) may be silent | **Unverified, top risk** | Fallback: laptop microphone as audio source (headphones for her call) |
| L2 | Netflix blocks script seeking (error M7375). Other sites unknown | Reported, unverified on current Netflix | playbackRate nudges, site-specific API, or manual seek prompt |
| L3 | iOS Safari mic processing (AEC/NS/AGC) can't be fully disabled | Reported in WebKit bugs through 2026 | Measure in 1B; MacBook listener; native app later |
| L4 | iPhone page must stay in foreground, screen on | By design for MVP | Wake Lock; Mac listener; native app |
| L5 | iPhone mic can't be used by FaceTime and Synema at the same time | By design | Phase 7 (Mac listener first) |
| L6 | Offset detection needs overlapping history: worst case waits ≈ offset + 10 s | Fundamental | Start Synema before playback |
| L7 | Silent or near-silent scenes produce no fingerprints | Fundamental | Coast on last estimate, no correction |
| L8 | Dubbed tracks, replaced music, speed-changed (PAL) masters won't match | Fundamental for landmark hashes | Report "no reliable match" |
| L9 | TV playback cannot be controlled or read; TV pauses must be signalled manually in MVP | By design | "TV paused" button; Phase 4 inference; Phase 6 TV APIs |
| L10 | Bluetooth output adds 150–300 ms not seen by tab capture | Fundamental | Per-device output-delay setting |
| L11 | Sites differ (iframes, multiple videos, blocked seeking); every site must be tested | By design | Generic any-site adapter (D-010) + "test this page" diagnostic |
| L12 | Loud constant noise near the mic (fan, AC) causes "no match" in quiet scenes. Measured: no *wrong* matches | Measured (Phase 1A, synthetic) | Pool up to 30 s; coast; real-room numbers in 1B |
| L13 | Between differently produced mixes (e.g. 5.1 vs stereo) the "true" alignment itself varies by 30–130 ms | Measured (ToS) | Inherent; still within the 250 ms acceptance limit |
| L14 | Speed-changed or dubbed versions not yet tested | Untested | Phase 4 |
