# Video brief: Terminal Zero demo

A brief for whoever (or whatever agent) produces the demo video. It is self-contained: nothing else needs to be read first.

## The job

Make a **60-second** screen-recorded demo of a web app called **Terminal Zero**, for a hackathon entry (Burn The Chat, the OpenUI buildathon). Hard limit 75 seconds. Output: 1920×1080, 30 fps, MP4, with a voiceover or burned-in captions (both is best). It will be uploaded to YouTube or Loom.

Judges score three things: **usefulness**, **how well the interface fits the task**, and **polish**. Every shot should serve one of them.

## What the app is

A terminal in the browser. You type a stock ticker, a coin, a website domain or a question, and it draws a full research screen. There is no chat window.

Three facts the video must get across:

1. **It replaces two subscriptions.** A Bloomberg Terminal seat is about $2,665 a month (reported list price). Semrush starts at $139.95 a month. Here a stock screen costs about 6 cents and a site report about 10 cents.
2. **The screen is generated.** An AI model writes a short program in OpenUI Lang, and the screen assembles from it while you watch. The program streams into the right-hand rail, line by line.
3. **The numbers are real and metered.** The model never writes a number. Each panel makes its own paid data call through Monid, and every call shows up on a running receipt with its price.

## Where to record

- **App address:** `https://terminal-zero-desk.netlify.app`
- **Window:** 1440 wide or more, browser zoom 100%, no bookmarks bar, no other tabs, no extensions showing.
- **Free rehearsal:** add `?sample=slow` to the address (`https://terminal-zero-desk.netlify.app/?sample=slow`). Every panel then runs on sample data with realistic waits. Sample panels carry a yellow SAMPLE tag, so **never use sample footage in the final cut.**
- **Live take:** use the plain address. The status bar at the bottom left must read **MONID LIVE**. If it reads SAMPLE DATA, stop and tell the owner.
- One full live take costs about 20 cents of the owner's data credit. Rehearse on sample data and keep live takes to three or fewer.

## Shot list

Type each command into the command line at the top and press Enter. Commands are exact.

| # | Time | Do | Show | Voiceover |
|---|---|---|---|---|
| 1 | 0:00–0:07 | Nothing. Hold on the home screen. | The headline "We killed the Bloomberg Terminal and Semrush", the two struck-through prices, the ticker tape moving. | "A Bloomberg Terminal seat is about twenty-six hundred dollars a month. Semrush starts at a hundred and forty. This is Terminal Zero." |
| 2 | 0:07–0:21 | Type `NVDA`, press Enter. | The right rail fills with the program as the model writes it. Panels appear, each listing the data calls it is waiting on, then fill in: quote, price chart, financials, insider trades, news. | "I type a ticker. On the right, the model is writing OpenUI Lang, and the screen builds itself from it. The model never writes a number. Every panel is a Monid data call, and you can watch each one run." |
| 3 | 0:21–0:26 | Move the pointer to the "Monid calls" list in the right rail, then to the session total in the bottom status bar. | The list of calls with prices; the total. | "Six calls. Six cents. Every call is on the receipt." |
| 4 | 0:26–0:42 | Type `stripe.com`, press Enter. Scroll slowly down once the panels have filled. | Domain Rating, search traffic, the coloured keywords-by-position bar, the two-year link growth chart, the keywords table, rivals, top pages. | "Now a domain. Same terminal, different subscription. Authority from Ahrefs, rankings and backlinks from DataForSEO, all through Monid. That report cost about ten cents." |
| 5 | 0:42–0:51 | In the keywords table, click any keyword in the first column. | A new tab opens with keyword ideas (volume, trend, difficulty, cost per click) and today's first page of Google. | "Every keyword is a button. One click gives me search volume, difficulty and who ranks right now." |
| 6 | 0:51–0:60 | Scroll to the top. Hold on the bottom status bar. | Session total beside the struck-through seat prices. | "Whole session: about twenty cents. Pay for the call, not the seat. We killed the Bloomberg Terminal and Semrush." |

End card (optional, 2 seconds): "Terminal Zero · built with OpenUI and Monid".

## Timing notes

- Stock panels take 5 to 10 seconds to fill. Site panels take 3 to 10. Record straight through and **cut the dead waiting time in the edit**. Keep at least two seconds of each screen visibly filling in, because the build-up is the point of shot 2.
- If any footage is sped up, put a small "2×" label on screen for that stretch.
- Wait for every panel in view to finish before moving on. A finished panel has a line at its bottom edge with a blue MONID tag and a price.
- If one panel shows an error, run the same command again. Panels that worked come back instantly and free.

## Must not

- **No invented or edited numbers.** Every figure on screen must be what the app actually showed. Do not composite, retouch or mock up any part of the interface.
- **No sample-data footage** in the final cut (yellow SAMPLE tags, or SAMPLE DATA in the status bar).
- **No claims beyond the script.** Do not say it replaces all of Bloomberg or all of Semrush, do not call the data "real-time", and do not say or imply it gives investment advice. It shows data only.
- **No secrets on screen:** no terminal windows, code editors, `.env` files, account dashboards or browser profile names.
- **Do not use `semrush.com` as the demo domain.** Use `stripe.com`. If it misbehaves, `notion.so` and `linear.app` are fine.
- No stock footage, no logos of Bloomberg or Semrush beyond what the app itself shows, no copyrighted music.

## Style

- Dark interface, so keep the frame clean: full-bleed browser content, no desktop wallpaper.
- Captions: white, bottom centre, one line at a time, matching the voiceover word for word.
- Voice: calm and plain, like a developer showing a colleague. No hype voice.
- Zoom-ins are welcome on three moments: the program streaming in the right rail (shot 2), the calls list with prices (shot 3), and the session total (shot 6).
- Music optional, quiet, royalty-free.

## Hand back

- The MP4.
- A one-line note of anything that went wrong in the take or differs from this brief, including any sped-up sections.
