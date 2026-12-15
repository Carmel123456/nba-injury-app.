# PR 4 · file audit

Original 105 paths from `108c8be...258aee5`. SHA-256 prefixes refer to the reviewed working copies including stability fixes. PNG checks decode pixel data. These checks do not certify image rights or visual correctness. See [release notes](README.md) for runtime coverage and remaining risks.

| File | SHA-256 | Check |
|---|---|---|
| .gitignore | af94ed4e6946 | ignore patterns |
| app.js | a9e10eea66e3 | Node syntax |
| caps.js | 818a787ec949 | Node syntax |
| data/README.md | 1b543c51de99 | relative links |
| data/league.json | 952de1b5d1f7 | schema + roster reconciliation |
| docs/engines/README.md | 51a84348fa40 | relative links |
| docs/engines/engine-salary-1440.png | ee3497180f2d | 1440 × 880 |
| docs/engines/engine-salary-360.png | 536c6b3f7bd8 | 360 × 880 |
| docs/engines/engine-salary-390.png | 4fc2804d3647 | 390 × 880 |
| docs/engines/sql-check.mjs | 77053d1834ef | Node syntax |
| docs/framing/1140-court.png | d69f3d08e024 | 862 × 286 |
| docs/framing/1140-fox.png | beb7f1238217 | 862 × 286 |
| docs/framing/1140-lb1920.png | d59a9cdad895 | 862 × 286 |
| docs/framing/1140-ld1920.png | 8bd16866f6a2 | 862 × 286 |
| docs/framing/1140-porter.png | bb7b0e4d1248 | 862 × 286 |
| docs/framing/1140-tatum.png | 59ddfd685c04 | 862 × 286 |
| docs/framing/1440-court.png | b43978d91364 | 1125 × 317 |
| docs/framing/1440-fox.png | f12121f4ff22 | 1125 × 317 |
| docs/framing/1440-lb1920.png | 99d24e1492fe | 1125 × 317 |
| docs/framing/1440-ld1920.png | fdf1ff0c7164 | 1125 × 317 |
| docs/framing/1440-porter.png | b711e70e76a4 | 1125 × 317 |
| docs/framing/1440-tatum.png | e6ad200e3a43 | 1125 × 317 |
| docs/framing/360-court.png | 3852d58c9065 | 336 × 224 |
| docs/framing/360-fox.png | c0268f8a62f3 | 336 × 224 |
| docs/framing/360-lb1920.png | 98d1d9fa4ed1 | 336 × 234 |
| docs/framing/360-ld1920.png | a53db0e0ee69 | 336 × 234 |
| docs/framing/360-porter.png | b45ba1d42546 | 336 × 224 |
| docs/framing/360-tatum.png | 28ae7d6f6b2c | 336 × 224 |
| docs/framing/390-court.png | 106f513594d0 | 366 × 224 |
| docs/framing/390-fox.png | c6e82580c89f | 366 × 224 |
| docs/framing/390-lb1920.png | 07efd57a43cc | 366 × 224 |
| docs/framing/390-ld1920.png | 607366118bfd | 366 × 241 |
| docs/framing/390-porter.png | f0e2488ccb16 | 366 × 224 |
| docs/framing/390-tatum.png | 043170f1020d | 366 × 224 |
| docs/framing/768-court.png | d622d4746306 | 744 × 240 |
| docs/framing/768-fox.png | fa17243015a6 | 744 × 240 |
| docs/framing/768-lb1920.png | 6f50f23dedb0 | 744 × 240 |
| docs/framing/768-ld1920.png | 1f4bb4e58027 | 744 × 240 |
| docs/framing/768-porter.png | df8618bef156 | 744 × 240 |
| docs/framing/768-tatum.png | d4a1869b548e | 744 × 240 |
| docs/framing/README.md | a6a430c9bd67 | relative links |
| docs/round2/1440-cap.png | 991d343f3a0d | 1440 × 910 |
| docs/round2/1440-history.png | ea9a64631500 | 1440 × 910 |
| docs/round2/1440-home.png | 25608f5f7a19 | 1440 × 910 |
| docs/round2/1440-player.png | 53397e6e7126 | 1440 × 910 |
| docs/round2/1440-rights.png | 8e3a67c1e82e | 1440 × 910 |
| docs/round2/1440-trade.png | d13a847032a9 | 1440 × 910 |
| docs/round2/390-cap.png | 9d57715bd8ce | 390 × 910 |
| docs/round2/390-history.png | 1d6b5f81b831 | 390 × 910 |
| docs/round2/390-home.png | 04235d22a0ad | 390 × 910 |
| docs/round2/390-player.png | 23856167cafd | 390 × 910 |
| docs/round2/390-rights.png | 81d5afcbbf1e | 390 × 910 |
| docs/round2/390-trade.png | 0a6dbced0c7a | 390 × 910 |
| docs/round2/README.md | a7fcb800b0b1 | relative links |
| docs/round3/1440-cap.png | aa05b580a4dc | 1440 × 910 |
| docs/round3/1440-club.png | 0f48a953a8ca | 1440 × 910 |
| docs/round3/1440-draft.png | 2fe85ee55906 | 1440 × 910 |
| docs/round3/1440-home.png | 04ef32830814 | 1440 × 910 |
| docs/round3/1440-office.png | 821070c5997a | 1440 × 910 |
| docs/round3/1440-player.png | 28ff6b1ff2f2 | 1440 × 910 |
| docs/round3/1440-trade.png | 70819a6e8efd | 1440 × 910 |
| docs/round3/360-trade.png | 1081007f6d1d | 360 × 910 |
| docs/round3/390-cap.png | 1c8293714af7 | 390 × 910 |
| docs/round3/390-club.png | 4036123c6384 | 390 × 910 |
| docs/round3/390-draft.png | 45a8f63d8bc6 | 390 × 910 |
| docs/round3/390-games.png | cc2472ff3632 | 390 × 910 |
| docs/round3/390-home.png | 33023269b59e | 390 × 910 |
| docs/round3/390-injuries.png | 13aedd9fb3a5 | 390 × 910 |
| docs/round3/390-news.png | 4c9ba09f9eaf | 390 × 910 |
| docs/round3/390-office.png | 4177f6f4b86e | 390 × 910 |
| docs/round3/390-player.png | 85a77f47b6fc | 390 × 910 |
| docs/round3/390-trade.png | c60723019d86 | 390 × 910 |
| docs/round3/README.md | f086cbfcf49b | relative links |
| docs/round3/navigation.py | 234581d4ca73 | Python AST + Chromium |
| docs/round3/verify.py | 4c5022d3aefa | Python AST + Chromium |
| draft-engine/ledger.js | 303d2c40637a | Node syntax |
| draft-engine/ledger.test.js | 22a8023c0e97 | Node syntax |
| draft-engine/reported.js | f925aa6d71e9 | Node syntax |
| draft-engine/transfer.sql | 04ff640d810c | PGlite RPC |
| editorial/pro.css | bc0042d95f0d | Chromium + brace balance |
| editorial/site.css | 7b0d0142dd67 | Chromium + brace balance |
| engines/archive.js | 36f01f5a5448 | Node syntax |
| engines/archive.sql | 1c99eb2d3eaf | PGlite RPC |
| engines/check.test.js | 1c26cf1bb1ac | Node syntax |
| engines/data.js | fa15ce6e0910 | Node syntax |
| engines/injury.js | d69fef945f3f | Node syntax |
| engines/intelligence.js | a06fbd55944b | Node syntax |
| engines/league.js | 686c1c61083f | Node syntax |
| engines/live.js | 080aaff38eea | Node syntax |
| engines/news.js | 4d3cb090f307 | Node syntax |
| engines/players.js | 43df135938f5 | Node syntax |
| engines/playoffs.js | 891f9c40febe | Node syntax |
| engines/round2.test.js | ec81d94ca612 | Node syntax |
| engines/round3.test.js | 9e43e2e0abc5 | Node syntax |
| engines/salary-archive.js | 2ccb75383bfc | Node syntax |
| engines/salary.js | 2e44ffee7697 | Node syntax |
| engines/schedule.js | 8220bd729be7 | Node syntax |
| engines/snapshot.js | 3aa32f60f3e4 | Node syntax |
| engines/standings.js | 796b750282ae | Node syntax |
| engines/stats.js | dfd06995a60d | Node syntax |
| engines/trade.js | df382c250c46 | Node syntax |
| index.html | d4a5293aa52d | inline scripts + Chromium |
| integration.test.js | 52c3f194ee95 | Node syntax |
| preview.cjs | bea683a4e630 | Node syntax |
| season.js | 57546ca3ce4f | Node syntax |
