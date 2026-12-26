# Implementation status

24 December 2026, after the independent audit. Evidence is in `QA_REPORT.md`. Hosting is described in `render.yaml`.

| Feature | Status | Note |
| --- | --- | --- |
| Sign-up, login, logout, sessions, profile, account deletion, separation between users | Implemented and verified | Emails are covered below |
| Cutting clothes and people out of photos | Implemented and verified | Tested on seven garments laid over a photo of a cluttered room and on one real person, not on a range of real garment photos |
| Taking a top or bottom off the person wearing it | Implemented and verified | Needs a visible face to happen by itself |
| Wardrobe: upload, cutout, adding without a picture, edit, delete, search, filters, laundry, duplicates | Implemented and verified | Only your own clothes, in a shop-style layout. Type suggestions were right for 82% of 1,155 test photos, so they still need a look. Hoodies and polo shirts are the weakest. There is no type for dresses or skirts |
| Style advice: fixed rules, building around a piece, replacing pieces, favourites, reasons | Implemented and verified | No AI |
| Fitting room: clothes worn on a 3D man or woman | Implemented and verified | Tops and bottoms show your photo of the garment on the front. The shape follows the garment type, and the back is plain cloth. Shoes and accessories take only the colour |
| Fitting room on your own photo, in 3D | Partially implemented | Front view only. Tried with one person's photos |
| Fitting room, garment photos view: pose-aware preview, reshape, points | Implemented and verified | A preview from pictures, not a realistic render |
| Outfit photos on a real person | Implemented and verified on one laptop | Made with FASHN VTON 1.5 by a program on the owner's computer. Finished photos are kept in the account. Tops and trousers are real, shoes only take the colour, accessories are not shown |
| Poses of the person (Front, Relaxed, Close) | Implemented and verified with the real AI | Three tops with one pair of jeans |
| Flipping through clothes on Home, outfit ideas on empty pages, crease smoothing | Implemented and verified | Deep folds are softened, not removed |
| Realistic AI try-on through the paid FASHN service | Blocked by external dependency | Needs a paid FASHN key. Tested against a local stand-in only. The program above does the same for free on the owner's computer |
| Sending email | Blocked by external dependency | Needs a Resend key. Failure handling is tested |
| 3D studio: man, woman, side panel, layers, light, save | Implemented and verified | Replaces the 3D closet room. Cut follows the garment type, not the exact piece |
| 3D studio on your own photo | Partially implemented | Front view only. Tried with one person's photos |
| Trips pick outfits by themselves after an itinerary is read or a trip is described | Implemented and verified | New clothes join a trip on its next opening. Once something is packed, the page asks first |
| Worn tops are cut off the person and laid out straight | Implemented and verified | Tried on two product photos. The hidden parts of a sleeve cannot be shown, and the inside of the neck is a darker shade of the garment, not a photo |
| Itinerary upload: dates, towns, activities, season | Implemented and verified | Fixed rules. Tested with a PDF, a chat message, an agency plan and a train ticket. Scans and screenshots cannot be read |
| Do I have it, lent pieces, wardrobe insights | Implemented and verified | |
| Backup as ZIP, restoring clothes from it | Implemented and verified | Outfits and trips are in the file but are not restored |
| Moving to a Neon database | Implemented but not verified | Tested between two local databases, not yet with Neon itself |
| Private outfit links | Implemented and verified | Can be turned off at any time |
| Install on a phone | Implemented but not verified | Icons and settings are tested, a real phone is not |
| Script rules and error records | Implemented and verified | The alert email needs an email key and was not tested |
| Photos stored outside the database | Not implemented | Needs a storage account |
| Seasonal trends | Implemented and verified | Counted from magazine headlines, checked every 6 hours |
| Outfit builder on a photograph of a real person, layers, adjusting, flat lay, full screen | Implemented and verified | No AI. Front view only. A piece is prepared by hand once |
| Preparing a garment: cut out, back photo, points, placement | Implemented and verified | No AI. The original photo is never changed |
| Clothes on your own photo, placed by hand | Implemented and verified | No AI. Tested with a plain test picture, not with a real person's photo |
| Lookbooks | Implemented and verified |  |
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
