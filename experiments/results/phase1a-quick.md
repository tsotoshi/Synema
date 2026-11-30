# Phase 1A results

Generated 2026-11-30T21:40:47.352Z by `node experiments/run-matrix.ts --quick`.

Correct = confident match with |error| ≤ 50 ms. Wrong = confident match with larger error (dangerous). Errors are over correct matches.
Query windows every 15 s across the whole film (quiet scenes included). Thresholds: minScore=10, minRatio=3.

Reference fingerprints: ToS 170 landmarks/s. Mean match time 0.51 ms/query against a full-film index.

## 10 s query windows

| Group | Condition | Windows | Correct | Wrong | No match | Median err (ms) | p95 err (ms) |
|---|---|---|---|---|---|---|---|
| baseline | clean digital | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume -30 dB | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume +12 dB (clipping) | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| noise | pink noise SNR 20 dB | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.4 |
| noise | pink noise SNR 10 dB | 49 | 77.6% | 0 | 22.4% | 0.1 | 2.9 |
| noise | pink noise SNR 5 dB | 49 | 65.3% | 0 | 34.7% | 0.0 | 0.7 |
| noise | pink noise SNR 0 dB | 49 | 57.1% | 0 | 42.9% | 0.1 | 1.3 |
| noise | other-movie chatter SNR 10 dB | 49 | 98.0% | 0 | 2.0% | 0.0 | 0.1 |
| noise | other-movie chatter SNR 5 dB | 49 | 95.9% | 0 | 4.1% | 0.0 | 0.3 |
| noise | other-movie chatter SNR 0 dB | 49 | 89.8% | 0 | 10.2% | 0.0 | 0.1 |
| codec | MP3 64 kbps | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| codec | AAC 96 kbps | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | Opus 32 kbps | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| sample rate | input at 44.1 kHz | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| sample rate | input at 16 kHz | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | small-speaker EQ | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | room reverb RT60 0.6 s | 49 | 100.0% | 0 | 0.0% | 1.8 | 4.3 |
| drift | clock skew +100 ppm | 49 | 100.0% | 0 | 0.0% | 2.0 | 5.4 |
| combined | living room (EQ+reverb+noise 10 dB+AAC, -20 dB) | 49 | 63.3% | 0 | 36.7% | 2.6 | 8.0 |
| combined | living room hard (noise 5 dB + chatter 5 dB) | 49 | 44.9% | 0 | 55.1% | 2.6 | 7.7 |
| version | different mix: 5.1 AC3 downmix | 49 | 91.8% | **1** | 6.1% | 28.5 | 30.5 |
| version | different mix: 5.1 downmix in living room | 49 | 67.3% | **2** | 28.6% | 31.1 | 36.2 |
| version | music+effects only (no dialogue) | 49 | 100.0% | 0 | 0.0% | 0.0 | 0.2 |
| offset | offset 2 s (other-movie intro) + living room | 48 | 72.9% | 0 | 27.1% | 3.1 | 8.7 |
| offset | offset 5 s (other-movie intro) + living room | 48 | 68.8% | 0 | 31.3% | 4.6 | 8.6 |
| offset | offset 15 s (other-movie intro) + living room | 49 | 65.3% | 0 | 34.7% | 5.5 | 8.0 |
| offset | offset 30 s (other-movie intro) + living room | 49 | 67.3% | 0 | 32.7% | 3.4 | 8.3 |
| offset | offset 60 s (other-movie intro) + living room | 49 | 69.4% | 0 | 30.6% | 3.0 | 16.0 |
| offset | offset 300 s (other-movie intro) + living room | 49 | 69.4% | 0 | 30.6% | 2.3 | 7.0 |
| version | alternate cut: +18 s intro, 20 s scene removed at 300 s | 46 | 69.6% | 0 | 30.4% | 2.7 | 7.4 |
| second film | Sintel: clean digital | 59 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| second film | Sintel: living room | 59 | 64.4% | 0 | 35.6% | 4.4 | 9.6 |
| second film | Sintel: living room hard | 59 | 28.8% | **12** | 50.8% | 4.4 | 9.3 |
| negative | NEG: Sintel queried against ToS | 59 | – | 0 | 100.0% | – | – |
| negative | NEG: Sintel living room vs ToS | 59 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS queried against Sintel | 49 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS living room vs Sintel | 49 | – | 0 | 100.0% | – | – |
| negative | NEG: pink noise vs ToS | 8 | – | 0 | 100.0% | – | – |

## Negative controls
Highest score on any negative window: 6 (threshold 10); highest ratio: 2.50 (threshold 3).

## History experiment (reference ahead by D s, both start capturing at the same moment, 10 s windows, living-room audio)

| D (s) | Start pos (s) | Wall time to first correct match (s) |
|---|---|---|
| 2 | 60 | none within D+40 s |
| 2 | 200 | 4 |
| 2 | 400 | 6 |
| 5 | 60 | 45 |
| 5 | 200 | 6 |
| 5 | 400 | 10 |
| 15 | 60 | 45 |
| 15 | 200 | 18 |
| 15 | 400 | 20 |
| 30 | 60 | 45 |
| 30 | 200 | 42 |
| 30 | 400 | 31 |
| 60 | 60 | 72 |
| 60 | 200 | 94 |
| 60 | 400 | 65 |

Runtime 631 s. Fingerprinting speed ≈ 58× real time (Node, one core, both films).
