# Phase 1A results

Generated 2026-11-30T22:01:17.678Z by `node experiments/run-matrix.ts`.

Correct = confident match with |error| ≤ 50 ms. Wrong = confident match with larger error (dangerous). Errors are over correct matches.
Query windows every 6 s across the whole film (quiet scenes included). Thresholds: minScore=12, minRatio=3. Fingerprint config: DEFAULT_CONFIG (peaksPerBlock 30, fanout 10).

Reference fingerprints: ToS 403 landmarks/s. Mean match time 2.24 ms/query against a full-film index.

## 5 s query windows

| Group | Condition | Windows | Correct | Wrong | No match | Median err (ms) | p95 err (ms) |
|---|---|---|---|---|---|---|---|
| baseline | clean digital | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume -30 dB | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume +12 dB (clipping) | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| noise | pink noise SNR 20 dB | 122 | 98.4% | 0 | 1.6% | 0.0 | 0.5 |
| noise | pink noise SNR 10 dB | 122 | 71.3% | 0 | 28.7% | 0.0 | 1.2 |
| noise | pink noise SNR 5 dB | 122 | 60.7% | 0 | 39.3% | 0.0 | 1.3 |
| noise | pink noise SNR 0 dB | 122 | 51.6% | 0 | 48.4% | 0.1 | 1.6 |
| noise | other-movie chatter SNR 10 dB | 122 | 93.4% | 0 | 6.6% | 0.0 | 0.2 |
| noise | other-movie chatter SNR 5 dB | 122 | 89.3% | 0 | 10.7% | 0.0 | 0.3 |
| noise | other-movie chatter SNR 0 dB | 122 | 82.8% | 0 | 17.2% | 0.0 | 0.2 |
| codec | MP3 64 kbps | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| codec | AAC 96 kbps | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | Opus 32 kbps | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| sample rate | input at 44.1 kHz | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| sample rate | input at 16 kHz | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | small-speaker EQ | 122 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | room reverb RT60 0.6 s | 122 | 98.4% | 0 | 1.6% | 1.8 | 4.8 |
| drift | clock skew +100 ppm | 122 | 100.0% | 0 | 0.0% | 2.1 | 5.6 |
| combined | living room (EQ+reverb+noise 10 dB+AAC, -20 dB) | 122 | 62.3% | 0 | 37.7% | 2.1 | 6.9 |
| combined | living room hard (noise 5 dB + chatter 5 dB) | 122 | 45.1% | 0 | 54.9% | 2.1 | 6.4 |
| version | different mix: 5.1 AC3 downmix | 122 | 87.7% | **5** | 8.2% | 28.5 | 30.2 |
| version | different mix: 5.1 downmix in living room | 122 | 60.7% | **8** | 32.8% | 31.1 | 35.7 |
| version | music+effects only (no dialogue) | 122 | 95.9% | 0 | 4.1% | 0.0 | 0.3 |
| offset | offset 2 s (other-movie intro) + living room | 121 | 63.6% | 0 | 36.4% | 2.6 | 8.5 |
| offset | offset 5 s (other-movie intro) + living room | 122 | 59.0% | 0 | 41.0% | 4.8 | 8.3 |
| offset | offset 15 s (other-movie intro) + living room | 121 | 62.8% | 0 | 37.2% | 5.3 | 8.0 |
| offset | offset 30 s (other-movie intro) + living room | 122 | 64.8% | 0 | 35.2% | 2.1 | 9.5 |
| offset | offset 60 s (other-movie intro) + living room | 122 | 61.5% | 0 | 38.5% | 2.5 | 9.5 |
| offset | offset 300 s (other-movie intro) + living room | 122 | 62.3% | 0 | 37.7% | 2.5 | 7.2 |
| version | alternate cut: +18 s intro, 20 s scene removed at 300 s | 118 | 64.4% | 0 | 35.6% | 2.3 | 8.4 |
| second film | Sintel: clean digital | 147 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| second film | Sintel: living room | 147 | 50.3% | 0 | 49.7% | 2.6 | 9.6 |
| second film | Sintel: living room hard | 147 | 32.7% | 0 | 67.3% | 2.8 | 13.0 |
| negative | NEG: Sintel queried against ToS | 147 | – | 0 | 100.0% | – | – |
| negative | NEG: Sintel living room vs ToS | 147 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS queried against Sintel | 122 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS living room vs Sintel | 122 | – | 0 | 100.0% | – | – |
| negative | NEG: pink noise vs ToS | 19 | – | 0 | 100.0% | – | – |

## 10 s query windows

| Group | Condition | Windows | Correct | Wrong | No match | Median err (ms) | p95 err (ms) |
|---|---|---|---|---|---|---|---|
| baseline | clean digital | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume -30 dB | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume +12 dB (clipping) | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| noise | pink noise SNR 20 dB | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.3 |
| noise | pink noise SNR 10 dB | 121 | 81.8% | 0 | 18.2% | 0.1 | 0.9 |
| noise | pink noise SNR 5 dB | 121 | 71.1% | 0 | 28.9% | 0.1 | 1.7 |
| noise | pink noise SNR 0 dB | 121 | 62.0% | 0 | 38.0% | 0.1 | 3.0 |
| noise | other-movie chatter SNR 10 dB | 121 | 96.7% | 0 | 3.3% | 0.0 | 0.2 |
| noise | other-movie chatter SNR 5 dB | 121 | 94.2% | 0 | 5.8% | 0.0 | 0.2 |
| noise | other-movie chatter SNR 0 dB | 121 | 88.4% | 0 | 11.6% | 0.0 | 0.2 |
| codec | MP3 64 kbps | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | AAC 96 kbps | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | Opus 32 kbps | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| sample rate | input at 44.1 kHz | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| sample rate | input at 16 kHz | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | small-speaker EQ | 121 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | room reverb RT60 0.6 s | 121 | 100.0% | 0 | 0.0% | 1.9 | 4.0 |
| drift | clock skew +100 ppm | 121 | 100.0% | 0 | 0.0% | 2.0 | 5.4 |
| combined | living room (EQ+reverb+noise 10 dB+AAC, -20 dB) | 121 | 75.2% | 0 | 24.8% | 2.4 | 9.1 |
| combined | living room hard (noise 5 dB + chatter 5 dB) | 121 | 59.5% | 0 | 40.5% | 2.5 | 8.0 |
| version | different mix: 5.1 AC3 downmix | 121 | 89.3% | **3** | 8.3% | 28.4 | 29.7 |
| version | different mix: 5.1 downmix in living room | 121 | 69.4% | **5** | 26.4% | 30.9 | 34.3 |
| version | music+effects only (no dialogue) | 121 | 98.3% | 0 | 1.7% | 0.0 | 0.2 |
| offset | offset 2 s (other-movie intro) + living room | 120 | 73.3% | 0 | 26.7% | 2.8 | 7.5 |
| offset | offset 5 s (other-movie intro) + living room | 121 | 72.7% | 0 | 27.3% | 5.0 | 8.2 |
| offset | offset 15 s (other-movie intro) + living room | 120 | 75.0% | 0 | 25.0% | 5.0 | 7.7 |
| offset | offset 30 s (other-movie intro) + living room | 121 | 76.9% | 0 | 23.1% | 2.6 | 6.8 |
| offset | offset 60 s (other-movie intro) + living room | 121 | 74.4% | 0 | 25.6% | 2.9 | 8.0 |
| offset | offset 300 s (other-movie intro) + living room | 121 | 75.2% | 0 | 24.8% | 2.5 | 6.4 |
| version | alternate cut: +18 s intro, 20 s scene removed at 300 s | 117 | 74.4% | 0 | 25.6% | 2.4 | 7.2 |
| second film | Sintel: clean digital | 147 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| second film | Sintel: living room | 147 | 68.0% | 0 | 32.0% | 3.0 | 8.3 |
| second film | Sintel: living room hard | 147 | 46.3% | 0 | 53.7% | 3.3 | 11.9 |
| negative | NEG: Sintel queried against ToS | 147 | – | 0 | 100.0% | – | – |
| negative | NEG: Sintel living room vs ToS | 147 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS queried against Sintel | 121 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS living room vs Sintel | 121 | – | 0 | 100.0% | – | – |
| negative | NEG: pink noise vs ToS | 19 | – | 0 | 100.0% | – | – |

## 20 s query windows

| Group | Condition | Windows | Correct | Wrong | No match | Median err (ms) | p95 err (ms) |
|---|---|---|---|---|---|---|---|
| baseline | clean digital | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume -30 dB | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume +12 dB (clipping) | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| noise | pink noise SNR 20 dB | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.2 |
| noise | pink noise SNR 10 dB | 119 | 94.1% | 0 | 5.9% | 0.0 | 1.0 |
| noise | pink noise SNR 5 dB | 119 | 84.0% | 0 | 16.0% | 0.1 | 1.2 |
| noise | pink noise SNR 0 dB | 119 | 74.8% | 0 | 25.2% | 0.1 | 1.4 |
| noise | other-movie chatter SNR 10 dB | 119 | 98.3% | 0 | 1.7% | 0.0 | 0.1 |
| noise | other-movie chatter SNR 5 dB | 119 | 96.6% | 0 | 3.4% | 0.0 | 0.1 |
| noise | other-movie chatter SNR 0 dB | 119 | 93.3% | 0 | 6.7% | 0.0 | 0.1 |
| codec | MP3 64 kbps | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | AAC 96 kbps | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | Opus 32 kbps | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| sample rate | input at 44.1 kHz | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| sample rate | input at 16 kHz | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | small-speaker EQ | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | room reverb RT60 0.6 s | 119 | 100.0% | 0 | 0.0% | 2.0 | 3.5 |
| drift | clock skew +100 ppm | 119 | 100.0% | 0 | 0.0% | 1.9 | 5.2 |
| combined | living room (EQ+reverb+noise 10 dB+AAC, -20 dB) | 119 | 86.6% | 0 | 13.4% | 2.5 | 6.6 |
| combined | living room hard (noise 5 dB + chatter 5 dB) | 119 | 75.6% | 0 | 24.4% | 2.7 | 8.0 |
| version | different mix: 5.1 AC3 downmix | 119 | 93.3% | **1** | 5.9% | 28.4 | 29.5 |
| version | different mix: 5.1 downmix in living room | 119 | 82.4% | **7** | 11.8% | 30.7 | 33.1 |
| version | music+effects only (no dialogue) | 119 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| offset | offset 2 s (other-movie intro) + living room | 119 | 89.1% | 0 | 10.9% | 2.8 | 7.8 |
| offset | offset 5 s (other-movie intro) + living room | 119 | 86.6% | 0 | 13.4% | 5.0 | 7.6 |
| offset | offset 15 s (other-movie intro) + living room | 119 | 83.2% | 0 | 16.8% | 5.3 | 7.1 |
| offset | offset 30 s (other-movie intro) + living room | 119 | 88.2% | 0 | 11.8% | 2.6 | 5.6 |
| offset | offset 60 s (other-movie intro) + living room | 119 | 89.1% | 0 | 10.9% | 2.9 | 9.0 |
| offset | offset 300 s (other-movie intro) + living room | 119 | 88.2% | 0 | 11.8% | 2.5 | 5.6 |
| version | alternate cut: +18 s intro, 20 s scene removed at 300 s | 113 | 84.1% | 0 | 15.9% | 2.6 | 5.9 |
| second film | Sintel: clean digital | 145 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| second film | Sintel: living room | 145 | 80.7% | 0 | 19.3% | 3.1 | 8.9 |
| second film | Sintel: living room hard | 145 | 62.8% | 0 | 37.2% | 3.2 | 11.4 |
| negative | NEG: Sintel queried against ToS | 145 | – | 0 | 100.0% | – | – |
| negative | NEG: Sintel living room vs ToS | 145 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS queried against Sintel | 119 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS living room vs Sintel | 119 | – | 0 | 100.0% | – | – |
| negative | NEG: pink noise vs ToS | 17 | – | 0 | 100.0% | – | – |

## 30 s query windows

| Group | Condition | Windows | Correct | Wrong | No match | Median err (ms) | p95 err (ms) |
|---|---|---|---|---|---|---|---|
| baseline | clean digital | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume -30 dB | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| volume | volume +12 dB (clipping) | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| noise | pink noise SNR 20 dB | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| noise | pink noise SNR 10 dB | 118 | 99.2% | 0 | 0.8% | 0.0 | 0.9 |
| noise | pink noise SNR 5 dB | 118 | 89.8% | 0 | 10.2% | 0.0 | 0.6 |
| noise | pink noise SNR 0 dB | 118 | 83.9% | 0 | 16.1% | 0.1 | 1.7 |
| noise | other-movie chatter SNR 10 dB | 118 | 99.2% | 0 | 0.8% | 0.0 | 0.0 |
| noise | other-movie chatter SNR 5 dB | 118 | 98.3% | 0 | 1.7% | 0.0 | 0.1 |
| noise | other-movie chatter SNR 0 dB | 118 | 95.8% | 0 | 4.2% | 0.0 | 0.1 |
| codec | MP3 64 kbps | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | AAC 96 kbps | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| codec | Opus 32 kbps | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| sample rate | input at 44.1 kHz | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| sample rate | input at 16 kHz | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | small-speaker EQ | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| acoustics | room reverb RT60 0.6 s | 118 | 100.0% | 0 | 0.0% | 2.0 | 3.4 |
| drift | clock skew +100 ppm | 117 | 100.0% | 0 | 0.0% | 1.9 | 5.0 |
| combined | living room (EQ+reverb+noise 10 dB+AAC, -20 dB) | 118 | 94.1% | 0 | 5.9% | 2.7 | 7.6 |
| combined | living room hard (noise 5 dB + chatter 5 dB) | 118 | 83.1% | 0 | 16.9% | 2.6 | 7.0 |
| version | different mix: 5.1 AC3 downmix | 118 | 96.6% | 0 | 3.4% | 28.4 | 39.9 |
| version | different mix: 5.1 downmix in living room | 118 | 82.2% | **6** | 12.7% | 30.6 | 32.0 |
| version | music+effects only (no dialogue) | 118 | 100.0% | 0 | 0.0% | 0.0 | 0.1 |
| offset | offset 2 s (other-movie intro) + living room | 117 | 94.9% | 0 | 5.1% | 2.7 | 7.3 |
| offset | offset 5 s (other-movie intro) + living room | 117 | 93.2% | 0 | 6.8% | 5.1 | 8.0 |
| offset | offset 15 s (other-movie intro) + living room | 117 | 90.6% | 0 | 9.4% | 5.1 | 6.4 |
| offset | offset 30 s (other-movie intro) + living room | 118 | 94.1% | 0 | 5.9% | 2.8 | 5.7 |
| offset | offset 60 s (other-movie intro) + living room | 118 | 94.9% | 0 | 5.1% | 2.9 | 8.0 |
| offset | offset 300 s (other-movie intro) + living room | 118 | 94.1% | 0 | 5.9% | 2.5 | 6.1 |
| version | alternate cut: +18 s intro, 20 s scene removed at 300 s | 109 | 93.6% | 0 | 6.4% | 2.5 | 5.4 |
| second film | Sintel: clean digital | 143 | 100.0% | 0 | 0.0% | 0.0 | 0.0 |
| second film | Sintel: living room | 143 | 86.7% | 0 | 13.3% | 3.3 | 9.1 |
| second film | Sintel: living room hard | 143 | 72.0% | 0 | 28.0% | 3.0 | 10.0 |
| negative | NEG: Sintel queried against ToS | 143 | – | 0 | 100.0% | – | – |
| negative | NEG: Sintel living room vs ToS | 143 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS queried against Sintel | 118 | – | 0 | 100.0% | – | – |
| negative | NEG: ToS living room vs Sintel | 118 | – | 0 | 100.0% | – | – |
| negative | NEG: pink noise vs ToS | 15 | – | 0 | 100.0% | – | – |

## Negative controls
Highest score on any negative window: 10 (threshold 12); highest ratio: 2.33 (threshold 3).

## History experiment (reference ahead by D s, both start capturing at the same moment, growing window up to 30 s, living-room audio)

| D (s) | Start pos (s) | Wall time to first correct match (s) |
|---|---|---|
| 0 | 60 | 3 |
| 0 | 150 | 3 |
| 0 | 200 | 3 |
| 0 | 300 | 3 |
| 0 | 400 | 3 |
| 0 | 550 | 14 |
| 2 | 60 | 8 |
| 2 | 150 | 3 |
| 2 | 200 | 3 |
| 2 | 300 | 4 |
| 2 | 400 | 5 |
| 2 | 550 | 15 |
| 5 | 60 | 13 |
| 5 | 150 | 6 |
| 5 | 200 | 6 |
| 5 | 300 | 17 |
| 5 | 400 | 6 |
| 5 | 550 | 15 |
| 15 | 60 | 42 |
| 15 | 150 | 17 |
| 15 | 200 | 17 |
| 15 | 300 | 27 |
| 15 | 400 | 18 |
| 15 | 550 | 18 |
| 30 | 60 | 42 |
| 30 | 150 | 35 |
| 30 | 200 | 42 |
| 30 | 300 | 34 |
| 30 | 400 | 31 |
| 30 | 550 | 31 |
| 60 | 60 | 72 |
| 60 | 150 | 61 |
| 60 | 200 | 86 |
| 60 | 300 | 63 |
| 60 | 400 | 62 |
| 60 | 550 | 61 |

Runtime 693 s. Fingerprinting speed ≈ 55× real time (Node, one core, both films).
