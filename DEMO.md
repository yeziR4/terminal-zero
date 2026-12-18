# Demo script (about 60 seconds)

The entry needs a roughly one-minute video on YouTube or Loom. This is a shot list with the words to say. The lines are a draft: say them your own way.

## Before recording

- **Credits:** one cold run of this script costs about $0.08. Claim the $10 buildathon credit first; the balance was $0.34 on 18 December.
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
| 0:00–0:07 | Menu screen: the headline, the two struck-through prices, the tape running. | "A Bloomberg Terminal seat is about twenty-six hundred dollars a month. CoinGecko's API plan is another hundred and twenty-nine. This is Terminal Zero." |
| 0:07–0:22 | Type `NVDA`, press Enter. The program streams into the right rail while the panels list the Monid calls they are waiting on, then fill in: quote, candles, financials, insiders, news. | "I type a ticker. On the right, the model is writing OpenUI Lang. The screen builds itself from it. The model never writes a number: every panel is a Monid tool call, and you can see each one run." |
| 0:22–0:29 | Point at the Monid calls log in the rail, then the status bar total. | "Six calls. Six cents. Every call is on the receipt." |
| 0:29–0:40 | Type `bitcoin vs ethereum vs solana, with sentiment`. Chart and Fear & Greed appear. Click the 1Y tab. | "Crypto works the same way. Three coins, one chart, market sentiment. That screen cost about a cent." |
| 0:40–0:50 | Type `app store rankings for trading apps`. The tool shelf lists matching Monid tools with prices. | "And when I ask for something it has no panel for, it searches Monid's catalogue live and shows me the tool and what it costs." |
| 0:50–0:60 | Hold on the status bar: session total beside the struck-through seat price. | "Whole session: under ten cents. Pay for the call, not the seat. We killed the Bloomberg Terminal and CoinGecko." |

## If a take goes wrong

- **A panel shows an error:** the provider failed that call. Run the command again; the panels that worked come back from cache for free.
- **The status bar shows $0.0000 and the panels say "cached":** the server was not restarted. Restart and go again.
- **"Monid declined the call":** the balance has run out.

## Entry form text (draft)

- **Name:** Terminal Zero
- **One line:** We killed the Bloomberg Terminal and CoinGecko: ask for a market screen, get it drawn in OpenUI, pay Monid by the call.
- **Track:** Application. Select **Best Use of Monid**.

## Post (draft, for X or LinkedIn)

> We killed the Bloomberg Terminal ($2,665/mo) and CoinGecko's API plan ($129/mo).
>
> Terminal Zero: type a ticker or a question, get a full market screen drawn live in OpenUI. Every number is a @MonidHQ tool call. A full stock screen costs about 6 cents.
>
> Built for Burn The Chat, @openuidev
> [repo link] [video link]

Be ready for the obvious reply: this replaces the equity-research and crypto data screens, not real-time feeds, bonds or Bloomberg chat. The README says so.
