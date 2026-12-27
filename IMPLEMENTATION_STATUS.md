# Implementation status

26 December 2026, after the change to a wardrobe planner without 3D. Evidence is in `QA_REPORT.md`. Hosting is described in `render.yaml`.

| Feature | Status | Note |
| --- | --- | --- |
| Sign-up, login, logout, sessions, profile, account deletion, separation between users | Implemented and verified | Emails are covered below |
| Cutting clothes and people out of photos | Implemented and verified | Tested on seven garments laid over a photo of a cluttered room and on one real person, not on a range of real garment photos |
| Taking a top or bottom off the person wearing it | Implemented and verified | Needs a visible face to happen by itself |
| Wardrobe: upload, cutout, adding without a picture, edit, delete, search, filters, laundry, duplicates | Implemented and verified | Only your own clothes, in a shop-style layout. Type suggestions were right for 82% of 1,155 test photos, so they still need a look. Hoodies and polo shirts are the weakest. There is no type for dresses or skirts |
| Sending email | Blocked by external dependency | Needs a Resend key. Failure handling is tested |
| Trips pick outfits by themselves after an itinerary is read or a trip is described | Implemented and verified | New clothes join a trip on its next opening. Once something is packed, the page asks first |
| Worn tops are cut off the person and laid out straight | Implemented and verified | Tried on two product photos. The hidden parts of a sleeve cannot be shown, and the inside of the neck is a darker shade of the garment, not a photo |
| Itinerary upload: dates, towns, activities, season | Implemented and verified | Fixed rules. Tested with a PDF, a chat message, an agency plan and a train ticket. Scans and screenshots cannot be read |
| Planner: suggestions for today and tomorrow, week and month, occasions, worn, photo of the day | Implemented and verified | Rules plus the taste model. Live forecast for one town |
| Dress me: shuffle, keep pieces, occasions, mixing in wishlist pieces | Implemented and verified | No AI |
| Stats by period: share worn, most worn, cost per wear, resting pieces, colours, gaps | Implemented and verified | Single days count from 26 December 2026 |
| Wishlist: shop links, several lists, outfits it would make, moving to the wardrobe | Implemented and verified | Tested with a local test shop. Real shops can refuse automatic visits |
| Bookmark button and the phone's Share menu for shop pages | Implemented but not verified | The page they open is tested, the button and a real phone are not |
| Taste model and season trends, for outfits and new pieces | Implemented and verified | Tested with simulated people, not yet with months of real use. The trend list is written by hand and ends on 15 March 2027 |
| What real people wear together: colours, kinds and accessories, in outfits, trips and Ideas | Implemented and verified | Counted from 18,021 labelled photos from about 2018 to 2020. It knows few hoodies and no kinds of shoes, only their colours |
| Sharing your own combinations with everyone here | Implemented and verified | Off by default. Starts with 5 people. Tested with test accounts only |
| Ideas for pieces you do not own: layers, colours, what would help most | Implemented and verified | No AI. Judges colour, layering and how smart a piece is, not a brand or a real product |
| Moodboards | Implemented and verified | |
| Friends: invitation, sharing on and off, outfits for each other | Implemented and verified | Two test accounts |
| Changing or deleting several pieces, packing away, sold and donated | Implemented and verified | |
| Packing checklist, adding pieces from the wardrobe | Implemented and verified | Weight and space are estimates |
| Do I have it, lent pieces | Implemented and verified | |
| Backup as ZIP, restoring clothes from it | Implemented and verified | Outfits and trips are in the file but are not restored |
| Moving to a Neon database | Implemented but not verified | Tested between two local databases, not yet with Neon itself |
| Private outfit links | Implemented and verified | Can be turned off at any time |
| Install on a phone | Implemented but not verified | Icons and settings are tested, a real phone is not |
| Script rules and error records | Implemented and verified | The alert email needs an email key and was not tested |
| Photos stored outside the database | Not implemented | Needs a storage account |
| Outfit builder on a photograph of a real person, layers, adjusting, flat lay, full screen | Implemented and verified | No AI. Front view only. A piece is prepared by hand once |
| Preparing a garment: cut out, back photo, points, placement | Implemented and verified | No AI. The original photo is never changed |
| Clothes on your own photo, placed by hand | Implemented and verified | No AI. Tested with a plain test picture, not with a real person's photo |
| Lookbooks | Implemented and verified |  |
| Trip planner: destinations, activities, times, live weather, editable rules | Implemented and verified | No AI |
| Outfit for every activity, alternatives, replacing, packing for the whole trip | Implemented and verified |  |
| Religious dress codes | Partially implemented | Knees are checked. Shoulders and head are only a reminder |
| Unsaved-work warning | Partially implemented | Links, reload and closing are covered. The browser's Back button is not |
| Database over the network, with pictures stored in it | Implemented and verified | Tested through a bridge to the built-in database, not on a real PostgreSQL server |
| Phones | Implemented but not verified | Tested only in a phone-sized Edge window with touch |
| Safari and Firefox | Implemented but not verified |  |
| Restart after a crash with `npm start` | Implemented and verified | `npm run dev` does not restart. The cause of the one crash seen (A-20) is not known |
| Limit on sign-ups per visitor | Implemented but not verified | The login and reset limits are verified |
