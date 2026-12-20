# Video brief: Terminal Zero demo

A brief for whoever (or whatever agent) produces the demo video. It is self-contained: nothing else needs to be read first.

## Read this first: there is one live take

The app pays for real data by the call, and the owner's data wallet holds about **$0.14**. The live take below costs about **$0.13**. That means:

- **Exactly one live take.** No warm-up on live data, no second attempt, no extra commands, no clicking around to explore.
- **Rehearse on sample data** as many times as needed (it is free), then record the live take once.
- **Type only the commands in the shot list**, exactly as written. Any other command spends money the take needs.
- If something fails during the live take, **do not retry it**. Finish the remaining shots, hand back what was recorded, and say what failed.

## The job

Make a **60-second** screen-recorded demo of a web app called **Terminal Zero**, for a hackathon entry (Burn The Chat, the OpenUI buildathon). Hard limit 75 seconds. Output: 1920×1080, 30 fps, MP4, with a voiceover or burned-in captions (both is best). It will be uploaded to YouTube or Loom.

Judges score three things: **usefulness**, **how well the interface fits the task**, and **polish**. Every shot should serve one of them.

## What the app is

A terminal in the browser. You type a stock ticker, a coin, a website domain or a question, and it draws a full research screen. There is no chat window.

Three facts the video must get across:

1. **It replaces two subscriptions.** A Bloomberg Terminal seat is about $2,665 a month (reported list price). Semrush starts at $139.95 a month. Here a full stock screen costs about 6 cents and a site report about 10 cents.
2. **The screen is generated.** An AI model writes a short program in OpenUI Lang, and the screen assembles from it while you watch. The program streams into the right-hand rail, line by line.
3. **The numbers are real and metered.** The model never writes a number. Each panel makes its own paid data call through Monid, and every call shows up on a running receipt with its price.

## Where to record

| | Address | Cost |
|---|---|---|
| Rehearsal | `https://terminal-zero-desk.netlify.app/?sample=slow` | free |
| Live take | `https://terminal-zero-desk.netlify.app/` | about $0.13, once |

- **Rehearsal** runs every panel on sample data with realistic waits. Sample panels carry a yellow SAMPLE tag and the status bar reads SAMPLE DATA. **Never use sample footage in the final cut.**
- **The live address spends money every time it is opened** (about a tenth of a cent for the ticker tape), so open it **once**, right before recording, and do not reload it. Do all rehearsal on the sample address.
- **Live take:** within a few seconds of opening, the status bar at the bottom left must read **MONID LIVE**. If it reads SAMPLE DATA, the wallet is empty: stop, do not record, and tell the owner.
- **Window:** 1440 wide or more, browser zoom 100%, no bookmarks bar, no other tabs, no extensions showing.
- The host adds a small "Powered by Netlify" badge in the bottom-right corner. Leave it; do not crop or paint over it.

## Shot list

Type each command into the command line at the top and press Enter. Commands are exact. Do them in this order.

| # | Time | Do | Show | Voiceover |
|---|---|---|---|---|
| 1 | 0:00–0:07 | Nothing. Hold on the home screen. | The headline "We killed the Bloomberg Terminal and Semrush", the two struck-through prices, the ticker tape moving. | "A Bloomberg Terminal seat is about twenty-six hundred dollars a month. Semrush starts at a hundred and forty. This is Terminal Zero." |
| 2 | 0:07–0:19 | Type `market movers`, press Enter. | The right rail fills with the program as the model writes it. Two panels appear, each listing the data call it is waiting on, then fill in: today's biggest stock movers, and market headlines. | "I ask for the market. On the right, the model is writing OpenUI Lang, and the screen builds itself from it. The model never writes a number. Every panel is a Monid data call, and you can watch each one run." |
| 3 | 0:19–0:24 | Move the pointer to the "Monid calls" list in the right rail, then to the session total in the bottom status bar. | The list of calls with prices; the total, about one cent. | "Every call is on the receipt. That screen cost about a cent." |
| 4 | 0:24–0:42 | Type `stripe.com`, press Enter. Scroll slowly down once the panels have filled. | Domain Rating, search traffic, the coloured keywords-by-position bar, the two-year link growth chart, the keywords table, rivals, top pages. | "Now a domain. Same terminal, different subscription. Authority from Ahrefs, rankings and backlinks from DataForSEO, all through Monid. A full site report for about ten cents." |
| 5 | 0:42–0:52 | In the keywords table, click one keyword in the first column. Click only once. | A new tab opens with keyword ideas (volume, trend, difficulty, cost per click) and today's first page of Google. | "Every keyword is a button. One click gives me search volume, difficulty and who ranks right now." |
| 6 | 0:52–0:60 | Hold on the bottom status bar. | Session total beside the struck-through seat prices. | "Whole session: under fifteen cents. Pay for the call, not the seat. We killed the Bloomberg Terminal and Semrush." |

End card (optional, 2 seconds): "Terminal Zero · built with OpenUI and Monid".

### If something goes wrong in the live take

- **The page itself shows only "Error - Request ID …" or "Internal Server Error":** the host failed before the app ran. Nothing was spent. Wait ten seconds and reload; this is the one case where reloading the live address is allowed. If it keeps failing for more than two minutes, stop and tell the owner.
- **"The model could not compose this screen":** this is the AI model's rate limit, and it cost nothing. Wait 30 seconds and enter the same command once more.
- **A panel shows "Monid declined the call":** the wallet has run out. Do not retry. If it happens in shot 5, drop shot 5 and go from shot 4 straight to shot 6. If it happens in shot 4, keep the panels that did fill and carry on.
- **One panel shows any other error:** leave it, keep going, and frame the shot on the panels that worked.
- **Before shot 6,** read the session total in the status bar. If it is not under fifteen cents, change the line to the real figure.

## Timing notes

- Panels take 3 to 10 seconds to fill. Record straight through and **cut the dead waiting time in the edit**. Keep at least two seconds of each screen visibly filling in, because the build-up is the point of shot 2.
- If any footage is sped up, put a small "2×" label on screen for that stretch.
- Wait for every panel in view to finish before moving on. A finished panel has a line at its bottom edge with a blue MONID tag and a price.

## Must not

- **No invented or edited numbers.** Every figure on screen must be what the app actually showed. Do not composite, retouch or mock up any part of the interface.
- **No sample-data footage** in the final cut (yellow SAMPLE tags, or SAMPLE DATA in the status bar).
- **No claims beyond the script.** Do not say it replaces all of Bloomberg or all of Semrush, do not call the data "real-time", and do not say or imply it gives investment advice. It shows data only.
- **No secrets on screen:** no terminal windows, code editors, `.env` files, account dashboards or browser profile names.
- **Do not use `semrush.com` as the demo domain.** Use `stripe.com`.
- No stock footage, no logos of Bloomberg or Semrush beyond what the app itself shows, no copyrighted music.

## Style

- Dark interface, so keep the frame clean: full-bleed browser content, no desktop wallpaper.
- Captions: white, bottom centre, one line at a time, matching the voiceover word for word.
- Voice: calm and plain, like a developer showing a colleague. No hype voice.
- Zoom-ins are welcome on three moments: the program streaming in the right rail (shot 2), the calls list with prices (shot 3), and the session total (shot 6).
- Music optional, quiet, royalty-free.

## Hand back

- The MP4.
- A one-line note of anything that went wrong in the take or differs from this brief, including any sped-up sections and the session total the status bar showed at the end.
