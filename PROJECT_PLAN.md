# Project plan

## Architecture

- `web/`: Next.js 16 and TypeScript. Pages are private and rendered per request.
- Database: PostgreSQL. With no `DATABASE_URL`, the app runs PGlite, which is Postgres embedded in the Node process, and stores data in `web/.data/db`. Only one process may open that folder.
- Files: private folder `web/.data/files`, served only through an owner-checked route. Nothing personal goes in `public/`.
- Accounts: scrypt password hashes, hashed session tokens, httpOnly SameSite cookies, origin checks and rate limits.
- Isolation: every table has `user_id`, and links between tables use composite keys `(user_id, id)`. One account cannot reference another account's rows.
- Fitting room models run in the browser. Realistic try-on is a separate hosted service that is off until a key is supplied, and it needs consent for every send.
- Trip planner: pure functions in `web/src/lib/trips`, with no machine learning. HiGHS solves the packing model in a process of its own.
- Itinerary: each activity has its own time, place, dress code and effort. Weather is stored per place and day with hourly values. Activities whose needs did not change keep their outfit when the trip is planned again. The rest is solved together against the whole bag.
- Look: one set of components and five themes made of tokens. Layouts specific to one style follow after the final choice.

## Folders

| Folder | Holds |
| --- | --- |
| `web/migrations` | SQL migrations |
| `web/rules` | Editable clothing rules as JSON |
| `web/src/lib/server` | Database, accounts, files, try-on jobs |
| `web/src/lib/style` | Colour theory and outfit scoring |
| `web/src/lib/trips` | Weather, rules, candidates, solver model |
| `web/src/lib/fitting` | Pose, masks, garment warping |
| `web/src/components` | Interface and 3D scenes |
| `web/src/lib/body`, `web/public/body` | 3D people and garments, and which garment lies over which |
| `web/tests` | Unit and browser tests |
| `templates`, `tools` | Phase 0 templates and the garment renderer |

## Build order

1. Accounts, storage, wardrobe, person photo, placement, saved outfit.
2. Trip logic as tested pure functions.
3. Trip pages, daily lookbook, checklist, 3D bag.
4. Outfit builder, lookbooks, recommendations.
5. 3D closet, later replaced by the 3D studio.
6. Full test pass and documents.

## Acceptance criteria

- Every flow listed in the two briefs works from the interface and survives a reload.
- A second account gets "not found" for the first account's items, files, outfits and trips.
- An overlay is never described as a realistic try-on, and a cutout is never described as a 3D model.
- Weather is labelled per day as forecast, climate estimate or unavailable.
- An impossible trip names the conflict and a change that would solve it.
- Type check, lint, unit tests, production build and browser tests pass, with results recorded in `QA_REPORT.md`.
