# Data sources and coverage

## Provenance model
Every record has a `sourceId` pointing at a source with: organisation, title, https URL, kind, confidence, and `verifiedOn` (2026-11-30 for this release).

- **official**: the institution's own page. Used for all tuition, requirements, deadlines and scholarship terms (enforced by `tests/lib/data.test.ts`).
- **reference**: Wikidata, used only for base facts (country, city, coordinates, founding year, type). One Heidelberg candidate was dropped because the lookup resolved to the wrong institution.

Freshness is shown against the verification date: fresh under 90 days, aging to 180, stale beyond.

## Counts (1.5.0)
208 universities, 138 programmes, 24 scholarships, 70 tuition records, 52 admission requirements, 64 deadlines, 411 profile facts, 480 sources. 1.5.0 added 34 universities with sourced fees, dates, English and India facts; depth differs per university and every missing item is recorded as "Information unavailable".

## Counts (1.1.0, historical)
208 universities (86 countries), 138 programmes, 24 scholarships, 32 tuition records, 39 admission requirements, 28 deadlines, 166 profile facts, 336 sources. 1.4.0 added researched profiles for the 15 featured universities; see `DATA_COVERAGE.md` and `SOURCE_VERIFICATION.md`. Counts are of records, not of completeness.

Each source also carries `academicYear` (where the page states one), `verificationStatus` (`verified`, `partially_verified`, `awaiting_verification`, `reference_only`) and `linkStatus` from `scripts/check-urls.mjs`. The 12 scholarship pages added in 1.1 are `partially_verified`: only fields the page stated were recorded. Wikidata-only universities are `reference_only`: base facts, with a Wikidata website that can be outdated. Their websites were link-checked (see CHANGELOG).

## Coverage is uneven
Only a few of the 206 universities have any official record beyond base facts (4 with tuition, 8 with requirements, 3 with programmes). The table below is from 1.0 and still lists them:

| Record types | Universities |
|---|---|
| tuition | Aalto, Delft, MIT, TUM |
| English-test / admission requirements | ANU, Cambridge, Delft, Lund, MIT, TUM, Toronto, UBC |
| deadlines | Delft, Harvard, NTU, Toronto, UBC |
| programmes | Cambridge, Delft, Harvard |
| scholarships | Aalto, Cambridge, Harvard, MIT, Oxford, Stanford, UBC |

All others show base facts only and "Information unavailable" elsewhere. The About page lists coverage per university.

## Derived, not sourced
Subject areas are assigned by keyword rules plus overrides in `scripts/subjects.mjs` and are flagged as derived in the data and UI.

## Not included, on purpose
Rankings, acceptance rates, admission probabilities and salary outcomes. No reliable open source was verified for them.

## Adding data
Edit `data/seed/*.json`, add the source first, run `npm run data`. The build rejects unknown sources, non-https URLs and duplicate ids.
