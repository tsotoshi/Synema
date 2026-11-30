# Phase 1B — Home test guide

Goal: find out whether your **iPhone, listening to the LG TV across the room**, can tell exactly where the TV is in a
film, measured against a copy playing on your **MacBook**. No girlfriend, extension or streaming service is needed yet.
Plan about 45 minutes.

## What you need
- LG TV with the **YouTube app**, MacBook, iPhone, **headphones for the MacBook** (wired is best), same Wi-Fi.
- The film: **Tears of Steel** (free, by the Blender Foundation). On the TV, search YouTube for *"Tears of Steel Blender"*
  and use the official **Blender Studio** upload.

## One-time setup on the MacBook (≈ 15 min, mostly downloading)
Open **Terminal** and paste these one at a time:
```bash
# 1. Tools (installs Homebrew first if you don't have it: https://brew.sh)
brew install node cloudflared ffmpeg

# 2. Get the project (branch with Phase 1B)
git clone https://github.com/tsotoshi/Synema.git synema && cd synema
git checkout claude/synema-sync-app-u3lck5
npm install

# 3. Download the test film for the MacBook player (~370 MB video + audio files)
./scripts/fetch-test-media.sh --player
```

## Each test session
**Terminal window 1** (inside the `synema` folder):
```bash
node apps/dev-server/server.ts
```
**Terminal window 2:**
```bash
cloudflared tunnel --url http://localhost:5173
```
It prints an address like `https://something-random.trycloudflare.com`. That's your temporary secure link.

- **MacBook (Chrome):** open `http://localhost:5173/player?room=home` and choose `test-media/tos_720p.mp4` as the video file.
- **iPhone (Safari):** open `https://<your-random-address>.trycloudflare.com/listener?room=home` and tap **Start listening**.
  Allow the microphone. Keep the screen on and the phone face up, about 2 m from the TV.

The two pages talk to each other only through your MacBook. No audio leaves the phone, only fingerprints.

---

## Test 0: calibration (5 min)
Measures the built-in delay of the phone microphone and MacBook speakers, so later numbers are honest.
1. TV **off**. MacBook **without headphones**, volume medium. iPhone ~1 m from the MacBook.
2. Press play on the MacBook player. Wait 30 s.
3. Note the **Difference** number (it should be close to 0). Press **Export log (CSV)** and keep the file.

## Test 1: offline clip (10 min, the purest microphone test)
1. Start Tears of Steel on the **TV** (YouTube). Volume: your normal movie volume.
2. On the iPhone page tap **Record 2-min clip**. When done, tap **Save / share clip** and AirDrop it to the MacBook.
3. On the MacBook:
   ```bash
   node experiments/match-recording.ts ~/Downloads/synema-mic-*.wav test-media/tos_stereo.wav
   ```
4. Repeat with the phone at **~4 m**, then with **the TV quieter than usual**, then **while you talk**.
   Keep every printed result.

## Test 2: live (15 min)
1. MacBook **with headphones**. TV plays Tears of Steel.
2. Start the MacBook player at roughly the same scene, a few seconds off.
3. Within ~10–30 s the page shows e.g. **"3.21 s BEHIND the TV"**. Check it against what you see.
4. Press **+5 s** or **−5 s** a few times. The difference should change by ~5 s each time (minus a few hundredths).
5. Press **Jump to match**. The browser should now line up with the TV (in your headphones vs the TV picture).
6. Leave it running 10 minutes, then **Export log (CSV)**.

## Send me
- The printed results from Test 1, and the CSV files from Tests 0 and 2 (drag them into the chat or commit them to
  `experiments/results/phase1b/`).
- Anything odd: page errors, the mic "interrupted", what the **Echo cancel / noise suppr. / auto gain** row showed.

## Troubleshooting
- **iPhone says "denied" or no mic prompt:** you must use the `https://…trycloudflare.com` address, not `localhost`.
- **"Searching…" forever:** check the TV fingerprints count on the MacBook page is rising. If not, the iPhone isn't connected.
  Both pages must use the same `room=`.
- **The cloudflared address changed:** it's new every time you restart it. Just open the new one on the iPhone.
