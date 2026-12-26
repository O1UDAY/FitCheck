# Project plan

## Architecture

- `web/`: Next.js 16 and TypeScript. Pages are private and rendered per request.
- Database: PostgreSQL. With no `DATABASE_URL`, the app runs PGlite, which is Postgres embedded in the Node process, and stores data in `web/.data/db`. Only one process may open that folder.
- Files: private folder `web/.data/files`, served only through an owner-checked route. Nothing personal goes in `public/`.
- Accounts: scrypt password hashes, hashed session tokens, httpOnly SameSite cookies, origin checks and rate limits.
- Isolation: every table has `user_id`, and links between tables use composite keys `(user_id, id)`. One account cannot reference another account's rows.
- Background removal and the type guess run in the browser with free models. Nothing on the site uses a paid AI service.
- Friends: a row in `friends` lets one account read the clothes of another through its own routes. Every other route stays limited to the owner.
- Shop links: `fetch-out.ts` opens public web addresses only and checks the address again at the moment of connecting.
- Trip planner: pure functions in `web/src/lib/trips`, with no machine learning. HiGHS solves the packing model in a process of its own.
- Itinerary: each activity has its own time, place, dress code and effort. Weather is stored per place and day with hourly values. Activities whose needs did not change keep their outfit when the trip is planned again. The rest is solved together against the whole bag.
- Look: one set of components and six themes made of tokens. Layouts specific to one style follow after the final choice.

## Folders

| Folder | Holds |
| --- | --- |
| `web/migrations` | SQL migrations |
| `web/rules` | Editable clothing rules as JSON |
| `web/src/lib/server` | Database, accounts, files, plans, wishes, friends |
| `web/src/lib/style` | Colour theory and outfit scoring |
| `web/src/lib/trips` | Weather, rules, candidates, solver model |
| `web/src/lib/vision`, `web/src/lib/studio` | Cutouts, type guess, pressing, placing garments on a photo |
| `web/src/components` | Interface |
| `web/tests` | Unit and browser tests |
| `templates`, `tools` | Phase 0 templates and the garment renderer |

## Build order

1. Accounts, storage, wardrobe, person photo, placement, saved outfit.
2. Trip logic as tested pure functions.
3. Trip pages, daily lookbook, checklist.
4. Outfit builder, lookbooks, recommendations.
5. Planner, Dress me, stats, wishlist, moodboards and friends. All 3D parts were removed on 26 December 2026.
6. Full test pass and documents.

## Acceptance criteria

- Every flow listed in the two briefs works from the interface and survives a reload.
- A second account gets "not found" for the first account's items, files, outfits and trips.
- An overlay is never described as a realistic try-on, and a cutout is never described as a 3D model.
- Weather is labelled per day as forecast, climate estimate or unavailable.
- An impossible trip names the conflict and a change that would solve it.
- Type check, lint, unit tests, production build and browser tests pass, with results recorded in `QA_REPORT.md`.
