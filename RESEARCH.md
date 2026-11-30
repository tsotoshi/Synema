# Synema — Technical Research & Feasibility Assessment

_Status: initial research, 2026-11-30. Nothing here has been measured yet. Every claim below is either
(a) documented behaviour, (b) well-established signal-processing knowledge, or (c) explicitly marked
**UNVERIFIED — must test**. Measured results go in `TEST_RESULTS.md`._

---

## 1. Executive summary (plain English)

**Verdict: the core idea is technically sound, and the hard part is not where the brief expects it.**

- **Audio matching is the solved part.** Matching a noisy phone recording of a movie against
  a clean digital copy, and working out the time difference to within ~20–50 ms, is a solved
  problem. "Landmark" fingerprinting (the method behind Shazam, published in 2003) does it.
  The algorithm is simple enough to write ourselves in a few hundred lines of TypeScript. We
  need no paid APIs, no AI and no server-side processing.
- **The real risks are at the edges of the system:**
  1. **Can the Chrome extension capture the audio of DRM-protected streaming sites (Max, Disney+,
     Netflix)?** Video capture of DRM content is commonly blocked. Audio capture is undocumented
     either way. **UNVERIFIED — this is the #1 project risk and must be tested early.**
  2. **Can the extension seek those players?** Netflix is known to throw error M7375 when a script sets
     `video.currentTime`. Other sites are unknown. Small playback-speed changes are a likely workaround.
  3. **Does iPhone Safari's microphone processing damage movie audio?** iOS Safari applies
     speech-oriented processing (echo cancellation, noise suppression, gain control). WebKit bug
     reports say this **cannot be fully turned off on iOS**, even in 2026. Noise suppression is tuned to
     keep speech and remove "noise", and music and sound effects can look like noise. Landmark
     fingerprints are robust, so this probably still works, but **UNVERIFIED — test in Phase 1B.**
  4. **The device that is ahead must have recorded what the other device is playing now.** Neither
     side can "look ahead" in a stream. If the browser is 60 s behind the TV, matching only works if
     the iPhone heard the TV play that content 60 s ago, so the iPhone needs ≥60 s of fingerprint
     history. Large offsets are fine if capture runs continuously. If capture starts after the devices
     have drifted apart, the wait equals the offset.
- **Exchange fingerprints, not audio.** Fingerprints are about 1–3 KB per second of hashes. They cannot
  be turned back into speech. This fixes the privacy concern and the bandwidth/cost concern together.
- **The server can be a dumb relay.** All matching runs inside the Chrome extension, which is the device
  that has to act on the result. Free tiers (Supabase Realtime) are enough, so the expected running
  cost is **$0**.

## 2. Existing solutions (landscape)

| Category | Examples | How they sync | Relevance to Synema |
|---|---|---|---|
| Browser watch-party extensions | Teleparty, Watch Together, Scener-style tools | Both people use the **same service in a browser**. The extension shares play/pause/seek and the timestamp | Doesn't cover TV apps, different services or different cuts. Also proves that controlling players on major sites is possible (adapters per site) |
| Native watch party features | Apple SharePlay; Disney+ GroupWatch and Prime Video Watch Party have been discontinued | Same service, Apple-only (SharePlay) | **Worth checking first:** if both of you ever use Apple devices plus a SharePlay-enabled app, SharePlay already solves it. It does not help a browser on a non-Apple laptop |
| Shared-clock / countdown apps | Reelipse-style "party clock", Syncplay (local files) | Everyone presses play at the same moment, or Syncplay syncs identical local files | Doesn't handle different versions, ads or drift |
| **Microphone second-screen sync** | **RiffTrax Sync**, **TheaterEars**, older TV "second-screen" ACR apps | A phone listens to a movie and lines up a separate audio track with it | **Strong proof that the approach works:** phone-mic audio alignment against movie soundtracks ships in consumer apps. Reviews say it is weaker in music-only scenes than with dialogue |
| ACR (automatic content recognition) in TVs | Samsung/LG/Vizio ACR, patents on fingerprint-based watch parties | TV fingerprints the screen or audio and matches it against a reference database | Confirms the concept industrially. Patent landscape to review before commercial launch |

**Gap Synema fills:** I found no consumer product that does *cross-device, cross-service, remote* sync by
content matching. The closest products are same-room microphone sync apps (RiffTrax/TheaterEars) and
same-service watch parties. This is a real niche, but read §8 on its commercial risks.

## 3. Audio matching algorithms

### 3.1 Comparison

| Approach | How it works (plain English) | Timing precision | Noise / mic / EQ robustness | Handles long offsets | Cost | Remote-friendly (no raw audio) | License |
|---|---|---|---|---|---|---|---|
| **Raw waveform cross-correlation** (time or FFT) | Slide one waveform over the other and find where they line up best | Sub-millisecond on clean audio | **Poor** with mic + room echo + different mixes (phase is scrambled) | Expensive: a 10-min search costs megasamples per update | Medium–high | ❌ needs raw audio | n/a |
| **GCC-PHAT** (whitened cross-correlation) | Cross-correlation that ignores loudness and EQ and keeps only timing | ~1 ms | Better than raw, still hurt by reverb | Same cost as above | Medium | ❌ | n/a |
| **Envelope / onset correlation** | Reduce audio to a "loudness-change" curve (~100 values/s) and correlate those | ~10 ms | Good (ignores EQ and phase) | Cheap even over 10+ min | Low | ✅ the curve is tiny and not invertible | n/a |
| **Chromaprint** (AcoustID) | Musical pitch-class (chroma) features, ~8 frames/s | ~125 ms | Good for music, weaker for dialogue and effects | Built to identify whole tracks, weak on short clips | Low | ✅ | LGPL-2.1 (C++, would need WASM) |
| **Landmark / Shazam-style** (Wang 2003; audfprint, Dejavu, Panako, Olaf) | Find the loudest "peaks" in the spectrogram, hash *pairs* of peaks (freq1, freq2, time gap), look the hashes up and vote on the time difference | ~16–32 ms (one spectrogram hop) | **Excellent**: designed for phone mic + background noise | **Excellent**: hash lookup over any history length is instant | Low (fine for phones) | ✅ hashes only | Algorithm free to implement. audfprint and Dejavu are MIT (reference only). **Panako and Olaf are AGPL-3.0**, so do not embed them in a commercial product |
| ML audio embeddings | Neural network maps audio to vectors | ~100 ms+ | Very good | Good | High, needs model download | ✅ | Varies |

### 3.2 Recommendation: our own landmark fingerprinter in TypeScript, with optional envelope refinement

1. **Coarse + medium alignment, landmark hashes.** Settings: mono, resampled to 8 kHz, FFT 512, hop 128
   (16 ms frames). Pick spectral peaks, pair each anchor with 3–8 peaks in a target zone, pack
   (f1, f2, Δt) into a 32-bit hash, and store `(hash, time)`. To match, look up the query hashes in the
   other side's history and histogram the time differences. The tallest bar is the offset. Its height
   compared with the second-tallest bar is the **confidence**.
2. **Fine refinement, standard step (needed for the ≤ 100 ms target).** Cross-correlate onset envelopes (100 Hz)
   in a ±100 ms window around the landmark answer. This is cheap, also exchangeable remotely, and
   gets below 16 ms. The target is 250–500 ms, so this step is probably unnecessary. Phase 1A will
   measure it.
3. **Why write it ourselves instead of using a library:** none of the existing implementations runs
   cleanly in browser + extension + Node with a permissive license. audfprint/Dejavu are Python,
   Chromaprint has the wrong features, and Olaf/Panako are AGPL. A focused TS implementation is about
   400–800 lines, has no dependencies and runs everywhere. We use **audfprint/Dejavu as a reference
   baseline** in Phase 1A to check our accuracy.
4. **Patents:** the core Shazam patent (US 6,990,453, filed 2001) and the Philips Haitsma–Kalker
   patents are believed to have expired. **Get a legal check before commercial launch.** ACR
   watch-party patents also exist (§2).

### 3.3 Known algorithmic weak spots (to measure, not assume)
- **Silence and very quiet scenes:** no peaks means no hashes. The system must coast on its last good
  estimate and not "correct" based on nothing.
- **Music-only passages:** these still match (music is peak-rich), but if the two versions use
  different licensed music (this happens on some streaming re-releases), they will *not* match. That
  is correct behaviour.
- **Dubbed or different-language audio tracks:** dialogue won't match. Effects and music partially
  will. Treat as unsupported.
- **Speed-changed masters** (PAL 25 fps vs 23.976, a 4.1% speedup): landmark Δt hashes fail. This is
  rare on modern streaming services. Listed as a limitation; detection is possible later.
- **Repetitive content** (repeated music cue, recap that duplicates earlier scenes): this can create a
  second histogram peak. The confidence ratio and "prefer the offset closest to the last known good
  one" handle it.

## 4. How much history is needed (the "who is ahead" problem)

Neither side can hear the future. A match requires both sides to have captured **the same piece of the
movie**.

- Let the TV be **D seconds ahead** of the browser. The browser is now playing content the TV played
  D seconds ago. The iPhone must have **≥ D + window** seconds of TV fingerprints stored, and then the
  match is immediate.
- If the **browser is ahead**, the extension must have stored its own past hashes. Because the
  extension stamps its hashes with **`video.currentTime` (media time)** rather than wall-clock time,
  this history survives pauses and seeks, and grows into an index of the movie as she watches.
- **Worst case, both devices start capturing while already D apart:** the side that is behind has to
  play forward until it reaches content the ahead side captured, which takes **D + ~5–10 s**. For a
  60 s offset, about 70 s.
- **Storage cost:** about 30–60 hashes/s × 8 bytes ≈ 0.5 KB/s, so ~3.5 MB for a 2-hour movie. Trivial.
  We can keep **the whole movie's history** on both sides.

**Practical consequence:** start Synema *before* pressing play. Then every offset of any size, including
different intros, is detected within one ~10 s match window. The 60 s target is feasible; how quickly it
is detected depends only on when capture started.

## 5. iPhone Safari (listener / reference device)

| Topic | Finding |
|---|---|
| HTTPS | `getUserMedia` requires a secure context. A phone loading `http://192.168.x.x` from a Mac will **not** get the microphone. Fix: host the page over HTTPS (Vercel preview or Cloudflare Tunnel, both free) or install a mkcert root CA on the iPhone (fiddly) |
| Permission | Prompted per site. Must start from a user tap. Safari may ask again in later sessions |
| Web Audio / AudioWorklet | Supported (Safari 14.1+). `AudioContext` must be resumed from a tap |
| Sample rate | iPhone mic usually runs at 48 kHz. We resample to 8 kHz ourselves, so the input rate doesn't matter |
| AGC / echo cancellation / noise suppression | iOS Safari applies voice processing. WebKit bugs 179411 (2017) and later reports through iOS 26 / 27 beta (2026) say `echoCancellation:false` etc. **are not fully honoured on iOS**. `{exact:false}` on echoCancellation can throw OverconstrainedError, so we request with non-exact `false`, read back `track.getSettings()` and log what we actually got. **Risk: noise suppression may weaken non-speech audio. UNVERIFIED** |
| Foreground / screen lock | Capture stops when the screen locks or Safari goes to the background. Use the **Screen Wake Lock API** (Safari 16.4+) to keep the screen on during testing. Phone calls and Siri interrupt capture, so detect `track.onmute/onended` and context `statechange` |
| Performance | 8 kHz fingerprinting is ~30 small FFTs per second. Negligible on any iPhone |
| Native app as fallback | A native iOS app can use the `AVAudioSession` **measurement** mode (raw mic, no voice processing) and run in the background. That is a strong reason to go native in Phase 8 if Safari's processing proves harmful |

## 6. Chrome extension (controlled device)

| Topic | Finding |
|---|---|
| Manifest V3 capture flow | Service worker calls `chrome.tabCapture.getMediaStreamId({targetTabId})` **after a user gesture** (click on the extension icon). An **offscreen document** (`chrome.offscreen`, reason `USER_MEDIA`) calls `getUserMedia({audio:{mandatory:{chromeMediaSource:'tab', chromeMediaSourceId}}})` and runs the Web Audio pipeline |
| Tab gets muted | Documented: once a tab is captured, Chrome **stops playing its audio to the user**. Fix: connect the captured stream to `AudioContext.destination` as well as to our analyser. Must verify this adds no audible latency |
| DRM / EME | Video frames of protected content are usually blocked from capture (black). **Whether audio of Max/Disney+/Netflix comes through tab capture is not documented. UNVERIFIED, highest-priority test in Phase 2.** If audio is silent, the fallback is to use her laptop **microphone** as the audio source, which needs her to use headphones for FaceTime |
| Reading position | `video.currentTime`, `paused`, `playbackRate` are readable on essentially all HTML5 players, including DRM ones |
| Cross-origin iframes | Some players live in iframes on another origin. A content script with `all_frames: true` plus host permissions for the player origin reaches them. We start with top-frame `<video>` |
| Seeking | Standard players: set `currentTime`. **Netflix: setting `currentTime` triggers error M7375.** Its internal player API is used by other extensions but is fragile. Other sites: unknown. Each site gets an **adapter** (detect, read, play/pause, seek, rate), and every site starts as "untested" |
| Playback rate | `playbackRate` 0.95–1.05 with pitch preserved (Chrome default) is barely noticeable. Use it to correct offsets under ~2–3 s **without seeking**. Seeking on streaming sites causes 0.5–3 s rebuffers |
| Permissions needed | `tabCapture`, `offscreen`, `activeTab`, `storage`, plus host permissions only for supported sites. No `<all_urls>` in production |

## 7. Synchronization accuracy budget

| Error source | Typical size | Handling |
|---|---|---|
| Fingerprint time resolution | 16 ms (hop) | Optional envelope refinement |
| Speaker → mic acoustic delay | ~3 ms/m | Ignore |
| TV/Sonos audio output delay | 50–200 ms (eARC, lip-sync processing) | TV picture is delayed by the same amount, so what you **see and hear** stay together. The mic measures what you hear, which is what matters |
| Browser output latency | ~20–40 ms built-in speakers; **150–300 ms Bluetooth** | Tab capture taps audio *before* the output device. Add a per-device "output delay" setting (default from `AudioContext.outputLatency`, user-adjustable) |
| Clock sync iPhone ↔ laptop (remote) | ±10–75 ms | NTP-style ping exchange through the relay, keeping the lowest-RTT samples |
| Network delay | 50–150 ms MA↔Vancouver | Doesn't matter: every message carries its capture timestamp |
| Playback clock drift | ~10–50 ppm, so 0.1–0.4 s over 2 h | Periodic re-match |
| Buffering stalls, ads | seconds to minutes | Re-match, then playbackRate or seek |

**Assessment:** 0.5 s is comfortably achievable. Owner target (D-008): **aim ≤ 100 ms, accept ≤ 250 ms**. This needs envelope refinement, device output-delay calibration and good clock sync.
Below ~150 ms the difference can't be perceived anyway, because FaceTime itself adds 150–300 ms of
audio delay between you.

**How a match becomes a correction:**
the extension finds that *browser media time `m`* = *TV content heard by the iPhone at time `t`*
(converted to the extension's clock). TV keeps playing at 1×, so the browser should now be at
`m + (now − t)`. Correction = that − `video.currentTime` − output-delay terms. Separately, a jump in
the measured *TV-content ↔ media-time offset* that stays stable across several windows means the two
versions differ (different intro or scene). That case is not a playback delay, and the system re-anchors
instead of oscillating.

**TV pause detection:** the iPhone cannot see the TV's state, so a pause looks like "silence or no new
matches". MVP: a big **"TV paused / resumed"** button on the iPhone page. Phase 4: infer pauses from
the matched TV position not advancing.

## 8. Challenged assumptions and product risks

1. **"A TV as reference is the hard case."** It's actually the *easy* case for control: the TV is never
   controlled, so the browser only follows. The hard case later is "both sides are TVs", where neither
   side can be controlled.
2. **FaceTime conflict is bigger than microphone occupancy.** When FaceTime runs on speaker, your
   iPhone mic would also hear **her copy of the movie** coming out of FaceTime. That is the same
   content, ~200 ms+ offset, and could produce a second match. Phase 7 needs headphones for FaceTime
   or a listener that isn't the call device.
3. **There's a zero-cost FaceTime fix using hardware you already own: the MacBook (or the Mac mini) as
   the TV listener.** Chrome on macOS honours raw-audio constraints better than iOS Safari. It can sit
   near the TV with the lid open while the iPhone does FaceTime. Worth testing in Phase 1B as a
   comparison listener.
4. **"Different streaming websites"**: every site needs its own tested adapter, and DRM sites may block
   tab audio. Commercial support claims must be per site and tested.
5. **Ads on ad-supported tiers** pause her stream while the TV continues. This is recoverable
   (re-match, then seek forward), but sites often block seeking during ads.
6. **Commercial risk:** streaming services' terms generally allow personal playback control by
   extensions (Teleparty exists), but a commercial product depends on behaviour sites can change at any
   time. Mic-based sync on the TV side is robust to this because it touches nothing.

## 9. Sources
- Chrome `tabCapture` API (MV3): https://developer.chrome.com/docs/extensions/reference/api/tabCapture
- Chromium extensions thread on tab muting during capture: https://groups.google.com/a/chromium.org/g/chromium-extensions/c/ffI0iNd79oo
- W3C webrtc-logs note on silent audio when capturing audio+video: https://lists.w3.org/Archives/Public/public-webrtc-logs/2020May/0012.html
- WebKit bug 179411 (getUserMedia constraints have no effect): https://bugs.webkit.org/show_bug.cgi?id=179411
- MDN MediaTrackSupportedConstraints: https://developer.mozilla.org/en-US/docs/Web/API/MediaTrackSupportedConstraints
- addpipe, getUserMedia audio constraints: https://blog.addpipe.com/audio-constraints-getusermedia/
- Olaf (AGPL-3.0, C/WASM landmark fingerprinting): https://github.com/JorenSix/Olaf · JOSS paper https://joss.theoj.org/papers/10.21105/joss.05459
- Panako (AGPL): https://github.com/JorenSix/Panako
- Supabase Realtime limits/pricing: https://supabase.com/docs/guides/realtime/limits · https://supabase.com/docs/guides/realtime/pricing
- RiffTrax Sync (mic-based movie sync): https://www.rifftrax.com/apps · TheaterEars: https://mwm.ai/apps/theaterears/1011285354
- Netflix seek error M7375 reports: https://chrome.google.com/webstore/detail/netflix-keyboard-shortcut/mjpponglbellandpimdbmmhbhmakcgji · https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/61963921/seek-to-a-point-in-a-netflix-video
- Watch-party landscape: https://watchlyparty.com/best-watch-party-apps · https://reelipse.com/watch-party · https://syncplay.site/
- Wang, A. (2003), "An Industrial-Strength Audio Search Algorithm" (Shazam), ISMIR.
- From memory, to verify when used: audfprint (Dan Ellis, MIT), Dejavu (MIT), Chromaprint (LGPL-2.1).
