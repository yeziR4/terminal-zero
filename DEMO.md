# Demo script (about 60 seconds)

The entry needs a roughly one-minute video on YouTube or Loom. This is a shot list with the words to say. The lines are a draft: say them your own way.

Handing the video to someone else or to an agent? Give them [VIDEO_BRIEF.md](VIDEO_BRIEF.md) instead. It stands on its own and uses a shorter take that costs about $0.13 (market movers, a site report, one keyword click), for when credit is tight. The script below is the fuller version at about $0.20.

## Before recording

- **Credits:** one cold run of this script costs about $0.20. Claim the $10 buildathon credit first; the balance was about $0.18 on 18 December, which is not enough for a full take.
- **Rehearse for free:** open `http://localhost:3210/?sample=slow`. Every panel runs on labelled sample data with realistic waits, which is enough to practise timing. Drop `?sample=slow` for the real take.
- **Start cold:** restart the server right before the take so nothing is cached and the meter shows real costs. Stop any dev server on port 3210 first.

  ```powershell
  npm run build
  ```

  ```powershell
  npm start
  ```

- **Window:** browser at about 1280 wide, zoom 100%, bookmarks bar hidden. Open `http://localhost:3210`.
- **Waiting:** stock panels take five to ten seconds to fill. Record straight through and cut the waits in the edit. Do not speed the footage up without saying so on screen.

## Shots

| Time | On screen | Say |
|---|---|---|
| 0:00–0:07 | Menu screen: the headline, the two struck-through prices, the tape running. | "A Bloomberg Terminal seat is about twenty-six hundred dollars a month. Semrush starts at a hundred and forty. This is Terminal Zero." |
| 0:07–0:21 | Type `NVDA`, press Enter. The program streams into the right rail while the panels list the Monid calls they are waiting on, then fill in: quote, candles, financials, insiders, news. | "I type a ticker. On the right, the model is writing OpenUI Lang. The screen builds itself from it. The model never writes a number: every panel is a Monid tool call, and you can see each one run." |
| 0:21–0:26 | Point at the Monid calls log in the rail, then the status bar total. | "Six calls. Six cents. Every call is on the receipt." |
| 0:26–0:42 | Type `stripe.com`. The site report fills in: Domain Rating, traffic, keywords by position, link growth, top keywords, rivals, top pages. | "Now a domain. Same terminal, different subscription: authority from Ahrefs, rankings and backlinks from DataForSEO, all through Monid. That report cost about ten cents." |
| 0:42–0:51 | Click a keyword in the table. A new screen opens with keyword ideas and today's first page of Google. | "Every keyword is a button. One click and I have search volume, difficulty and who ranks right now." |
| 0:51–0:60 | Hold on the status bar: session total beside the struck-through seat prices. | "Whole session: about twenty cents. Pay for the call, not the seat. We killed the Bloomberg Terminal and Semrush." |

If there is time to spare, swap the keyword shot for `app store rankings for trading apps`: the tool shelf searches Monid's catalogue live and shows tools with prices.

## If a take goes wrong

- **A panel shows an error:** the provider failed that call. Run the command again; the panels that worked come back from cache for free.
- **The status bar shows $0.0000 and the panels say "cached":** the server was not restarted. Restart and go again.
- **"Monid declined the call":** the balance has run out.

## Entry form text (draft)

- **Name:** Terminal Zero
- **Live:** https://terminal-zero-desk.netlify.app
- **Repo:** https://github.com/yeziR4/terminal-zero
- **One line:** We killed the Bloomberg Terminal and Semrush: type a ticker or a domain, get the screen drawn in OpenUI, pay Monid by the call.
- **Track:** Application. Select **Best Use of Monid**.

## Post (draft, for X or LinkedIn)

> We killed the Bloomberg Terminal ($2,665/mo) and Semrush ($139.95/mo).
>
> Terminal Zero: type a ticker or a domain, get the full screen drawn live in OpenUI. Every number is a @MonidHQ tool call. A stock screen costs about 6 cents, a site report about 10.
>
> Built for Burn The Chat, @openuidev
> [repo link] [video link]

Be ready for the obvious replies: this replaces the equity-research screens, not real-time feeds, bonds or Bloomberg chat; and it replaces Semrush's research reports, not its daily rank tracking or full-site crawls. The README says so.
