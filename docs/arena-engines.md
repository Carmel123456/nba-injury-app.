# ARENA engine migration
Budget: zero incremental cost. Preserve existing production behavior. Use a development branch and reviewable PRs. Never invent data or treat incomplete coverage as zero.

## Shared data contract
Every record carries stable internal ID, source reference, observed time, effective time, verification status and schema version. Separate raw observations from normalized facts and derived results. Preserve provenance and distinguish stale, missing, partial and verified coverage. Do not ingest or republish data without checking applicable permissions. No new paid APIs, secrets in commits or destructive migrations.

## Sequence
1. Data: shared source adapters, identity mapping, bounded caches, retry/backoff, health metrics, idempotent writes, retention budget. Migrate existing routes incrementally.
2. Draft: existing draft-engine/schema.sql and ledger.js, Supabase tables already created. Inventory API exists. No verified assets seeded yet. Build source-backed transaction ledger, atomic updates, conditional branches, swap priority and ownership coverage. Remove hypothetical picks from verified mode only after UI integration. Never assert full CBA legality from preliminary checks.
3. Salary: dated contract terms, guarantees/options and cap-year rules, provenance and unknown values.
4. Trade: deterministic salary matching and apron restrictions, draft dependencies, Stepien scenarios, explicit review status for unsupported rules.
5. Injury: reconcile official reports and observations, timestamps, history and source failure isolation.
6. Stats: calculate from permitted box scores and play-by-play, distinguish incomplete games.
7. Standings: official tie-break rules, schedule/results, playoff scenarios; test ties.
8. Players: stable identities, team membership periods and career aggregates.
9. Schedule: timezone-safe dates, reschedules, rest and travel metrics.
10. Archive: retention and storage accounting within existing free limits.
11. News: provenance, deduplication, translation, attribution and verified publication rights.
12. Intelligence: transparent deterministic rankings and uncertainty, no invented probabilities.
13. Live: adapters, freshness indicators, bounded polling, no invented live events.

## Acceptance gates
Run npm test and syntax checks. Add fixture tests for failure, duplicate, stale, partial and boundary cases. Browser-test desktop/mobile and Hebrew RTL. Check performance and free-tier usage. Never expose service credentials. Keep existing features working and roll back safely. Document untested behavior and blockers. Do not mark a module complete merely because scaffolding exists.

## Current draft blockers
Real inventory not populated. Source permissions and evidence require verification. Current overlap detection is deliberately conservative, not a full rights solver. Draft tests added but not executed. Existing simulator still has hypothetical picks. API coverage is explicitly partial. Avoid deploying unverified assets or replacing the existing interface prematurely.
