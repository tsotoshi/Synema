# CLAUDE.md — Synema

Synema ("Different screens. Same moment.") syncs two independently playing copies of the same movie
across different devices and services by **matching their audio**, not their timestamps. Reference side:
iPhone Safari page listening to a TV via the mic. Controlled side: Chrome MV3 extension that captures
tab audio and adjusts an HTML5 player.

## Read first
- `ROADMAP.md`: current phase and the gate criteria for moving on
- `RESEARCH.md`: findings and risks · `DECISIONS.md`: why things are the way they are
- `ARCHITECTURE.md`: modules and protocol · `KNOWN_LIMITATIONS.md` · `TEST_RESULTS.md` (measured only)

## Rules
- Validate the core tech before product features. Do not start a phase before its gate passes and the owner approves.
- Never host, download or retransmit movies. Never bypass DRM or browser security.
- Exchange fingerprints, not raw audio. Raw recordings are allowed only for local dev experiments and are never committed.
- Test media: CC-BY / public-domain only (Blender open movies, Internet Archive PD), downloaded by script and gitignored.
- Engine (`packages/engine`) is pure TypeScript with no DOM and no dependencies. Capture sources, player adapters and transports are pluggable.
- Only claim a streaming site is supported after it is tested and recorded in `TEST_RESULTS.md`.
- No paid services or deployments without owner approval. Free tiers (Cloudflare, Vercel Hobby; no Supabase slots left) need a heads-up.
- Update the docs when decisions or results change. Keep this file short.
- Explain things to the owner in plain English.
