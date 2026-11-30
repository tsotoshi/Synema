# Synema

**Different screens. Same moment.**

Synema keeps two people watching the same movie in sync, even on different devices, different
streaming services or slightly different cuts. It listens to the audio on each side and lines up the
**scenes**, not the timestamps. It is a sync layer only: it never hosts, downloads or retransmits video
and never touches DRM.

## Status
Phase 0: research and plan, awaiting approval. No code yet.

| Doc | Contents |
|---|---|
| [RESEARCH.md](RESEARCH.md) | Feasibility, algorithm comparison, browser limits, risks |
| [ROADMAP.md](ROADMAP.md) | Phases, gates, complexity, costs |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Proposed modules and protocol |
| [DECISIONS.md](DECISIONS.md) | Decision log |
| [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) | Limitations (expected and confirmed) |
| [TEST_RESULTS.md](TEST_RESULTS.md) | Measured results only |

## Proposed layout
```
synema/
  packages/engine/        # pure TS: dsp, fingerprint, matcher, sync policy (+ Vitest tests)
  packages/web-shared/    # capture sources, transports, clock sync (browser)
  apps/listener/          # iPhone Safari page (Vite)
  apps/harness-player/    # MacBook local test player (Phase 1B)
  apps/extension/         # Chrome MV3 (Phase 2)
  experiments/            # Phase 1A matrix runner, degradation scripts, results CSV
  scripts/fetch-test-media.sh
  test-media/             # gitignored
```
