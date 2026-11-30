# Synema — Test Results

_Only measured results go here. Raw data: `experiments/results/`._

## Phase 1A — Offline matrix (2026-11-30, engine commit 16c2dc3 + config tuning)
**Setup:** CC-BY films *Tears of Steel* (734 s) and *Sintel* (888 s). The reference is the clean stereo mix, fingerprinted in
full. Queries are degraded copies cut into windows every 6 s across the whole film (quiet scenes included).
Correct = confident and within 50 ms. Wrong = confident but further off. Config: 8 kHz, 16 ms hop, ~400 landmarks/s,
thresholds score ≥ 12 and ratio ≥ 3. Full tables: `experiments/results/phase1a-full.md`.

### Headline numbers
| Condition | 5 s window | 10 s | 20 s | 30 s | Median error |
|---|---|---|---|---|---|
| Clean / volume −30 dB / +12 dB clipping | 100% | 100% | 100% | 100% | 0 ms |
| MP3 64k, AAC 96k, Opus 32k | 100% | 100% | 100% | 100% | 0 ms |
| Input at 44.1 kHz / 16 kHz | 100% | 100% | 100% | 100% | 0 ms |
| Small-speaker EQ / room reverb | 98–100% | 100% | 100% | 100% | ≤ 2 ms |
| Clock skew +100 ppm | 100% | 100% | 100% | 100% | 2 ms |
| Other-movie chatter, SNR 5 dB | 89% | 94% | 97% | 98% | 0 ms |
| Pink noise, SNR 10 dB | 71% | 82% | 94% | 99% | 0 ms |
| **Living room** (EQ + reverb + noise 10 dB + AAC + −20 dB) | 62% | 75% | 87% | **94%** | 2–3 ms |
| Living room hard (noise 5 dB + chatter 5 dB) | 45% | 60% | 76% | 83% | 3 ms |
| Offsets 2 / 5 / 15 / 30 / 60 / 300 s + living room | 59–65% | 73–77% | 83–89% | **91–95%** | 2–5 ms |
| Alternate cut (+18 s intro, 20 s scene removed) | 64% | 74% | 84% | 94% | 2–3 ms |
| Music + effects only (no dialogue) | 96% | 98% | 100% | 100% | 0 ms |
| Sintel, living room | 50% | 68% | 81% | 87% | 3 ms |
| Different mix (5.1 AC3 downmix vs stereo) | 88% | 89% | 93% | 97% | 28 ms* |

**Wrong matches: 0** in every condition except the 5.1-vs-stereo mix. There the two *official* mixes are themselves
28–133 ms apart, so "correct" is ambiguous at that scale. Worst disagreement: 133 ms.
**Negative controls** (different film, noise only; 2,100+ windows): **0 false matches**. Highest score 10 (threshold 12),
highest ratio 2.33 (threshold 3).
**Speed:** fingerprinting ≈ 55× real time on one core in Node. Matching a query against a full-film index ≈ 2 ms.

### Time to first lock (living-room audio, growing window up to 30 s, 6 start positions each)
| Reference ahead by | Typical | Worst |
|---|---|---|
| 0 s (capture running before playback) | 3 s | 14 s |
| 2 s | 3–5 s | 15 s |
| 5 s | 6 s | 17 s |
| 15 s | 17–18 s | 42 s |
| 30 s | 31–42 s | 42 s |
| 60 s | 61–63 s | 86 s |
This confirms the history rule: when both devices start listening already D s apart, the first lock comes at about
**D + 1–15 s**. Large offsets are only slow in that case; with capture running from the start they lock in seconds.

### Gate assessment (Phase 1A → 1B)
| Gate criterion | Result |
|---|---|
| ≥ 95% correct, 10 s windows, SNR ≥ 10 dB + codec + reverb | ❌ 75% at 10 s; ✅ 94% at 30 s (system will pool evidence) |
| Median error ≤ 30 ms | ✅ 2–5 ms (28 ms only between different official mixes) |
| Zero false positives on negatives | ✅ 0 / 2,100+, margin on both thresholds |
| History rule confirmed | ✅ |

The synthetic "living room" deliberately uses constant broadband noise only 10 dB below the film's *average* loudness,
so quiet scenes sit below the noise. Whether real rooms are this bad is exactly what Phase 1B measures.

## Phase 1B — Real-world microphone

### Simulated end-to-end run (2026-11-30, headless Chromium, no real devices)
Listener page fed a "TV" recording through Chromium's fake microphone (Tears of Steel from 100 s, small-speaker EQ, room
reverb, pink noise). The player page played the same film. The relay and the clock sync ran for real over WebSockets.
- First estimate after **7 s** of browser playback. Reported "3.94–3.99 s behind" against a nominal ≈ 4.0 s (± start-up
  latency of the fake devices). Estimate jitter (std dev) **0.4–2 ms**.
- **Known-jump test** (8 seeks of +5, −10, +3, +20, −7, +1, −2, +15 s): measured change vs truth **0–16 ms** (mean |error|
  6 ms). Truth accounts for the 4–43 ms each seek stalls playback, which Synema measures correctly.
- Offline tool (`match-recording.ts`) on a 2-min simulated recording: 100% of windows matched, position 136.99 s (truth
  137.0 s), residual p95 **2–5 ms**.
- Bugs found and fixed by this test: seeking needs HTTP range support in the dev server; Chrome doesn't fire `playing`
  after every seek (tracking now restarts on `seeked`); audio from just before a seek leaks into the new segment (the
  first 0.5 s is now dropped).

### Real devices
_Not run yet. See PHASE1B_GUIDE.md._

## Phase 2 spike: Site Check extension (simulated, 2026-11-30)
Automated Chromium against a local page built like a third-party streaming site: the movie in a **cross-origin iframe
inside a shadow DOM**, plus a muted decoy video. Result: the right video was found (decoy ignored); position ✅, pause/play ✅,
3 s seek ✅ (landed within 67–72 ms, 70–98 ms playback stall), playbackRate 1.05 ✅ (measured 1.050–1.051×).
The audio-analysis pipeline (offscreen document → worklet → fingerprinter) ✅ at 259 fingerprints/s via a test-only
file input. **Real tab capture can't be automated** (Chrome requires a real click on the toolbar icon), so it is
untested until a person runs the check on real sites.

## Streaming site support (tested only)
| Site | Tab audio captured? | Read position | Play/pause | Seek | playbackRate | Tested on |
|---|---|---|---|---|---|---|
| _none yet_ | | | | | | |
