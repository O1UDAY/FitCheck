# Implementation status

24 December 2026, after the independent audit. Evidence is in `QA_REPORT.md`. Hosting is described in `render.yaml`.

| Feature | Status | Note |
| --- | --- | --- |
| Sign-up, login, logout, sessions, profile, account deletion, separation between users | Implemented and verified | Emails are covered below |
| Wardrobe: upload, cutout, adding without a picture, edit, delete, search, filters, laundry, duplicates | Implemented and verified | Type suggestions are often wrong and need checking |
| Style advice: fixed rules, building around a piece, replacing pieces, favourites, reasons | Implemented and verified | No AI |
| Fitting room: pose-aware preview, layers, reshape, compare, save | Implemented and verified | A preview from pictures, not a realistic render |
| Realistic AI try-on | Blocked by external dependency | Needs a paid FASHN key. Tested against a local stand-in only |
| Sending email | Blocked by external dependency | Needs a Resend key. Failure handling is tested |
| 3D studio: man, woman, side panel, layers, light, save | Implemented and verified | Replaces the 3D closet room. Cut follows the garment type, not the exact piece |
| 3D studio on your own photo | Partially implemented | Front view only. Tried with one person's photos |
| Itinerary upload: dates, towns, activities, season | Implemented and verified | Fixed rules. Scans cannot be read |
| Seasonal trends | Implemented and verified | Counted from magazine headlines, checked every 6 hours |
| Outfit builder and lookbooks | Implemented and verified |  |
| Trip planner: destinations, activities, times, live weather, editable rules | Implemented and verified | No AI |
| Outfit for every activity, alternatives, replacing, packing for the whole trip | Implemented and verified |  |
| 3D packing studio and checklist | Implemented and verified | Capacity is an estimate |
| Religious dress codes | Partially implemented | Knees are checked. Shoulders and head are only a reminder |
| Unsaved-work warning | Partially implemented | Links, reload and closing are covered. The browser's Back button is not |
| Content security policy | Partially implemented | Scripts are not restricted yet |
| Database over the network, with pictures stored in it | Implemented and verified | Tested through a bridge to the built-in database, not on a real PostgreSQL server |
| Phones | Implemented but not verified | Tested only in a phone-sized Edge window with touch |
| Safari and Firefox | Implemented but not verified |  |
| Restart after a crash with `npm start` | Implemented and verified | `npm run dev` does not restart. The cause of the one crash seen (A-20) is not known |
| Limit on sign-ups per visitor | Implemented but not verified | The login and reset limits are verified |
