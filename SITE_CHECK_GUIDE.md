# Synema Site Check: how to use it (≈ 5 minutes per site)

This small Chrome extension checks whether a streaming site will work with Synema. It **only tests and reports**:
it pauses the movie for a moment, jumps 3 seconds forward and back, speeds up by 5% for 3 seconds, and listens to the
tab's sound for 5 seconds. It sends nothing anywhere. The report stays on the laptop until you copy it.

## Install (once)
1. Unzip `synema-site-check.zip`. You get a folder called `synema-site-check`.
2. In Chrome open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `synema-site-check` folder.
5. Click the puzzle-piece icon in Chrome's toolbar and **pin** "Synema Site Check" (the violet circle).

Chrome may show a "developer mode extensions" warning. That's normal for extensions not installed from the Chrome
Web Store.

## Check a site
1. Open the site and **start a movie playing** (sound on, normal volume, full screen is fine to leave).
2. Click the **violet Synema icon** in the toolbar, then **Check this page**.
   *Clicking the icon matters: Chrome only lets the extension hear the tab after you click it.*
3. Don't click elsewhere for ~20 seconds (that closes the popup).
4. When it finishes, click **Copy report** and paste it to Claude. Also say:
   - whether the **sound kept playing normally** during the check, and
   - whether the **site showed any error** after the jump.

## Please check these sites
Each one you use: e.g. **Bingebox**, **YouTube**, and **Max / Disney+ / Netflix** if available.
If a site has several players or servers to choose from, checking two of them helps.

## Remove it afterwards (optional)
`chrome://extensions` → Synema Site Check → **Remove**.
