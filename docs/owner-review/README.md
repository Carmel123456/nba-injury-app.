# Owner review · PR 3 · 14 December 2026

Open GM Center to choose contracts or the trade simulator. Games opens the calendar. Select Full season to browse beyond today. Find player favorites under More or star a player directly in search.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Home | [1440](owner-1440-home.png) | [390](owner-390-home.png) |
| League salaries | [1440](owner-1440-pay.png) | [390](owner-390-pay.png) |
| Team sheet | [1440](owner-1440-club.png) | [390](owner-390-club.png) |
| Three-team trade | [1440](owner-1440-trade.png) | [390](owner-390-trade.png) |
| Season | [1440](owner-1440-season.png) | [390](owner-390-season.png) |
| Player favorites | [1440](owner-1440-favorites.png) | [390](owner-390-favorites.png) |

## Navigation measurements

Playwright and Chromium at 1440 × 950 loaded the e270a10 HTML and the revised HTML against the same warm local server. Chromium simulated 100 ms request latency. Images were blocked for both runs. Each panel opened five times, with Escape and a 350 ms pause between opens. Timings run from click to the first visible article, standings table or directory row. These are individual samples in milliseconds. Home preloads some data.

| Panel | Previous | Revised | Median of four repeat opens |
| --- | --- | --- | --- |
| News | 154, 147, 143, 147, 163 | 40, 21, 25, 21, 57 | 147 → 23 |
| Standings | 163, 146, 169, 185, 142 | 268, 156, 104, 73, 118 | 157.5 → 111 |
| Player search | 141, 154, 162, 151, 157 | 188, 43, 79, 53, 52 | 155.5 → 52.5 |

Arena API requests during the 15 opens fell from 20 to 2. First opens of standings and player search were slower in this run. The benchmark excludes Render cold startup and does not predict production latency.

## Verification and limits

- All 16 Node tests passed. Chromium checks ran at widths 360, 390, 768 and 1440 with America/New_York as the device timezone. These were browser emulations. Physical iOS and Android devices remain unverified.
- Checked salary ordering, projections, club selection, two and three teams, changed destinations, removal and reset, month and team filters, today, archived box scores, Hebrew search, persisted stars and profile removal. Also checked keyboard navigation, outside click, browser Back, notification selections across searches, missing news and missing impact data.
- ESPN returned 67 preseason games and 1,231 regular-season entries including 370 completed, with all 30 team requests accounted for in each phase. The playoff feed returned zero games. Results reflect the feed at the time of review. Calendar dates depend on the device zone.
- JJNBA estimates dated 13 December covered 435 players. All 30 club sheets loaded. A dash means an unavailable figure or an unmatched player. Salary comparisons exclude unverified draft picks and do not determine CBA legality.
- Search uses available Hebrew translations and aliases. Some names are English only. Photos have [source credits](../../editorial/credits.html). ESPN headshots depend on provider availability. Redistribution rights for provider imagery need confirmation before release.
- Preview used isolated file storage with push delivery disabled. Production database access, push delivery and Gemini integration were excluded.
