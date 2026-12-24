# Customizing Your Christmas Gift (3-Minute Guide)

Everything is built to be **zero-build** and **GitHub Pages ready** (`.github.io`). You don't need to install anything or run a compiler!

---

## 1. Edit Her Name, Your Name & Your Love Letter
Open [`src/config.js`](./src/config.js) and edit:
- `recipientName` — her name or nickname (appears on the opening star, tree dedication, and tab title)
- `senderName` — your name
- `bannerMessage` — the shimmering ASCII text typed beneath the tree (keep spaces between letters like `"M E R R Y   C H R I S T M A S   2 0 2 6"`)
- `envelope` — `toLabel`, `fromLabel`, `stampText`, and `sealMonogram`
- `letter` — `heading`, `salutation`, `paragraphs`, `closing`, `signature`, and `postscript`
- `showCodePanel` — set to `false` if you ever want to hide the scrolling Python code panel beneath the tree

---

## 2. Add Your Real Photos
1. Copy your favorite photos into `assets/photos/` (JPG, PNG, or WebP all work great — resize huge photos under ~1600px wide for instant loading on iPhone cellular).
2. Update the `photos` list in [`src/config.js`](./src/config.js):
   ```js
   {
     src: "./assets/photos/us-1.jpg",
     date: "DEC 2025",
     title: "Our First Christmas",
     caption: "Still my favorite night ever.",
     focalPoint: "50% 35%", // adjusts vertical crop for portraits so faces stay centered!
   }
   ```
> Tip: Always start paths with `./` (never `/`) so they work cleanly on `https://<username>.github.io/<repo>/`.

---

## 3. Add Your Song (Optional)
Drop any MP3 file into `assets/audio/` named **`song.mp3`** (`./assets/audio/song.mp3`).
- On iPhone Safari, music starts automatically the moment she taps **`[ tap to open your gift ]`**.
- If you don't add an MP3, the site plays a warm built-in **polyphonic Web Audio music-box melody** automatically.

---

## 4. Publish to GitHub Pages (`.github.io`)
1. Create a new repository on GitHub (e.g., `xmas26`).
2. Push this folder to GitHub:
   ```bash
   git add .
   git commit -m "My Christmas gift"
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. On GitHub, open **Settings → Pages**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)`
   - Click **Save**.
4. Wait ~1 minute and open your link:
   ```
   https://<your-username>.github.io/<repo-name>/
   ```
5. **Test on iPhone** before sending:
   - Open the link on your iPhone (or send it to yourself in iMessage/Messenger) to verify the glowing link preview, audio, Polaroid crops, wax-seal shatter, and scrolling letter!
   - Remember: `<meta name="robots" content="noindex, nofollow">` is already included so search engines won't index it.

---

## Optional: Regenerate Link Preview Images
If you want to regenerate `assets/og-preview.png` and `assets/apple-touch-icon.png`, run:
```bash
npm run assets
```
