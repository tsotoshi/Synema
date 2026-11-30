# Experiments

## Phase 1A: offline matching matrix
```
npm install
./scripts/fetch-test-media.sh        # ~1.4 GB of CC-BY Blender audio/video into test-media/ (gitignored)
node experiments/run-matrix.ts       # full run (~15–25 min) → experiments/results/phase1a-full.{md,csv,json}
node experiments/run-matrix.ts --quick   # 10 s windows only, every 15 s
node experiments/tune.ts             # parameter sweep (caches degraded audio in $CACHE)
```
- **Reference** = Tears of Steel stereo mix (or Sintel), fingerprinted in full. This simulates complete history.
- **Query** = the same film after degradation (ffmpeg + JS), cut into windows every 6 s across the film.
- **Correct** = confident match within 50 ms of ground truth. **Wrong** = confident match further off. This is the
  dangerous case, because it would cause a bad correction.
- The "living room" chain is: small-speaker EQ → synthetic room reverb (RT60 0.6 s) → pink noise at 10 dB SNR
  (computed over the whole film, so quiet scenes are much worse) → AAC 96k → −20 dB. This is deliberately harsher
  than a normal room. Phase 1B measures the real thing.
- Requires Node ≥ 22.18 (runs TypeScript directly) and ffmpeg with libmp3lame/libopus.
