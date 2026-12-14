# Issue 2 review

[Desktop 1440](home-1440.png) · [Tablet 768](home-768.png) · [Mobile 390](home-390.png) · [Mobile 360](home-360.png) · [Injury Impact](impact.png) · [GM Center](gm.png)

Captured in Chromium on December 14, 2026. The live preview changes with the feed. The lead selects recent stories with matching archival imagery. The headline and article link come from ESPN. The preview includes editorial Hebrew translations for a limited set of article IDs. Where translation is missing, the original headline is shown. [Photo credits and licenses](../../editorial/credits.html) and [Heebo license](../../editorial/OFL.txt) are included. The original logo, icons and manifest remain in place.

## How to review

- On desktop, use the header to search, navigate and open More. On mobile, scroll the games strip sideways and use More in the bottom bar. Select the star beside a team in Games and return home to see upcoming games for that team within the next seven calendar days.
- Open Injury Impact and choose a team. The initial example uses the Lakers and subsequent selections are saved locally. The server reads the latest 12 completed regular-season games from the team schedule. It checks game ID, season, team, final score and box-score participation. Positive minutes plus a played flag count as played. An explicit did-not-play flag with no minutes counts as absent, regardless of reason. Missing entries, ambiguous players and conflicting indicators are excluded. This is descriptive and does not isolate injury effects.
- Each group needs at least three games. Win rate is wins divided by group size. Average margin is the mean of team points minus opponent points. The view reports sample counts and source coverage. Partial coverage and non-qualifying teams are possible. Reports are cached for 30 minutes.
- Open GM Center for payroll, trades or draft. NBA Intelligence is under Statistics. The existing cap projections, incomplete CBA checks and provider limits still apply. No playoff probabilities are generated.

## Verification and limits

All 13 Node tests passed, including the original 10. JavaScript syntax and git whitespace checks passed. Chromium smoke checks at 360, 390, 768 and 1440 CSS pixels covered home, carousel, team results, impact, contracts, news, games, injuries, leaders, settings, light mode, English, search, Escape and browser Back. Additional checks covered the drawer, pointer dismissal, keyboard navigation, saved customization, unavailable news and insufficient samples. Real read-only ESPN and JJNBA responses were used for the primary flow. Failure scenarios used local browser interception.

The preview uses a separate data directory without production credentials and with push disabled. No new migration or secret is required. Live push, Gemini, YouTube credentials, production translations and database writes have not been exercised. External player images can be missing. Some inherited tools have Hebrew-only labels. Device widths are browser simulations. Physical iOS/Android installation and assistive technology remain unverified. The branch requires owner approval before merge or deployment.
