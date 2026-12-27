# FitCheck

A free digital wardrobe: a planner with an outfit for each day, a shuffle, an outfit builder, packing lists, wishlist, moodboards, stats and sharing with friends. Everything works on the clothes you own.

## Start on Windows

You need Node.js 22 or newer. Open PowerShell in this folder.

```powershell
npm install
```
```powershell
node scripts/setup-assets.mjs
```
```powershell
npm run dev
```

Open http://localhost:3000, create an account, and add photos of your own clothes. The site holds only what you add. The second command copies the browser runtimes and downloads about 45 MB of vision models. It skips models that are already there.

Without any settings the site uses an embedded PostgreSQL (PGlite) and keeps everything in `.data`. Back up that folder to back up the site. Only one server may use it at a time.

For a faster production run:

```powershell
npm run build
```
```powershell
npm start
```

## Optional settings

Copy `.env.example` to `.env.local` and fill in what you need.

| Setting | What it adds | Without it |
| --- | --- | --- |
| `DATABASE_URL` | A PostgreSQL 15+ server | Embedded database in `.data/db` |
| `NEON_DATABASE_URL` | A free Neon database. If `DATABASE_URL` is set too, everything is copied from there once, at the first start | `DATABASE_URL` or the embedded database |
| `MAIL_SCRIPT_URL` | Real confirmation and reset emails from your own Gmail, free, up to 100 a day. See "Email" below | As in the next row |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN` | Shop pictures. See "Shop pictures" below | The feature is hidden and photos are only cut out and ironed on the device |
| `RESEND_API_KEY`, `MAIL_FROM` | Real confirmation and reset emails | Confirmation links appear in Account. Reset links are printed in the server window, on Render under "Logs". The owner passes the link on |
| `ACCOUNT_MB` | How much one account may store in pictures. 0 means no limit | 120 when `FILES_IN_DB=1`, otherwise no limit |
| `ALERT_EMAIL` | An email the first time a new error appears. Needs `RESEND_API_KEY` and `MAIL_FROM` | Errors are only counted in the database and printed in the server window |
| `SIGNUPS_PER_HOUR` | How many accounts one visitor may create in an hour | 20 |
| `APP_URL` | Correct links and secure cookies on a public address. On Render its own address is used by itself | `http://localhost:3000` |
| `FILES_IN_DB` | Set to 1 to keep pictures in the database when the disk does not persist | Pictures are stored in `DATA_DIR` |

## App on iPhone and Android

The site installs as an app, without an app store. On iPhone: open it in Safari, press Share, choose "Add to Home Screen". On Android: open it in Chrome and press "Install FitCheck", or use the menu. The steps are also under Account.

- `web/public/sw.js` keeps the last pages, clothes and trips a phone opened, so they can be read without a connection. Changes need a connection. Logging in or out empties that copy.
- Run `node scripts/make-icons.mjs` in `web` after changing the logo.
- Putting it in the App Store or Play Store is not part of this project. Both need a paid developer account.

## Shop pictures

An image AI, FLUX.2 [klein] 4B on Cloudflare Workers AI, redraws a cut out garment ironed and straight. Each person is asked first. Only the garment on a plain background is sent, 504 pixels wide. The browser then cuts the result out and gives it the main colour of the real garment. The person compares both pictures and chooses. The AI can change small details such as pockets, print or text.

1. Make a free Cloudflare account and open **Workers AI**, then **Use REST API**.
2. Press **Create a Workers AI API Token**, keep what is filled in, create it and copy it. Copy the **Account ID** from the same page.
3. In Render add `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_AI_TOKEN` under **Environment** and save. Treat the token like a password.

Cost: nothing on the Workers Free plan, which stops at 10,000 units a day. One picture takes about 110. The site stops at 85 pictures a day, and at 40 for one person.

## Email

Render's free plan blocks the ports that ordinary email uses, so a small script in your own Google account sends the letters. It can only write the two letters in `tools/mail/Code.gs`, with links to this site.

1. Open script.google.com, make a new project and paste in `tools/mail/Code.gs`. If the site has another address, change `SITE` in the first lines.
2. Press **Deploy**, **New deployment**, and choose the type **Web app**. Set "Execute as" to yourself and "Who has access" to **Anyone**. Allow it to send email as you.
3. Copy the web app address, which ends in `/exec`. Add it in Render under **Environment** as `MAIL_SCRIPT_URL` and save. Treat the address like a password.

## Checks

| Command | Does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test` | Unit tests for colour, rules, planner, stats, shop pages, solver and garment warping |
| `npm run build:e2e`, then `npm run e2e` | Browser tests in Microsoft Edge, including `audit.spec.ts` for every fault found in the December 2026 audit, on a production build, with a separate data folder and a small local shop to read links from |

Set `PEOPLE_DIR` to a folder with a full-body photo named `a.jpg` to include the test that needs a real person. It is skipped otherwise.

## Render with a free Neon database

1. In Neon, open the project, press "Connect" and copy the connection string.
2. In Render, open the web service, then "Environment". Add `NEON_DATABASE_URL` with that string. Leave `DATABASE_URL` as it is.
3. Save and deploy. The first time somebody opens the site, it copies every account, piece, picture, outfit and trip to Neon. The old database is only read. If the copy fails, nothing is kept and the site stays closed until the next try.
4. Log in again, because logins on devices are not copied, and check your wardrobe. After that the old database can go, and `DATABASE_URL` can be removed.

`npm run test:move` checks all of this with two test databases.

## Putting it online

The site needs a Node server that stays running and a disk that persists. A serverless host does not fit as it is, because files are stored on disk and the solver runs in a second process.

1. Set `APP_URL` to the public `https://` address. This also turns on secure cookies.
2. Set `DATABASE_URL` and point `DATA_DIR` at the persistent disk. Migrations run at start.
3. Run `npm ci`, `node scripts/setup-assets.mjs`, `npm run build`, `npm start` behind a reverse proxy that handles HTTPS and allows uploads of 40 MB. The proxy must add the visitor's address to `X-Forwarded-For`, because the limits on sign-up, login and reset are counted per visitor. Without a proxy a visitor can fake that address.
4. Set up email first. Until then nobody can reset a password without access to the server.

### Render

`render.yaml` in the main folder describes the whole setup: one web service and one PostgreSQL database, both on the free plan. In Render choose New, Blueprint, and pick this repository. Limits of the free plan, read in December 2026:

- Render puts a free site to sleep after 15 minutes without visitors, and the next visit takes about a minute. `scripts/start.mjs` stops that with one small request to the site's own address every 10 minutes. Set `KEEP_AWAKE_MINUTES=0` to turn it off.
- An account has 750 free hours a month for all its web services together, and Render stops them all when these run out. Awake all the time, this site needs up to 720, because it may still sleep on the 31st. That leaves at least 30 hours for other services.
- The disk is wiped at every restart, so `FILES_IN_DB=1` keeps pictures in the database, which holds 1 GB.
- **The free database expires after 30 days.** Render deletes it 14 days later unless it is upgraded, with every account, garment and photo in it. There are no backups.
- The service has 512 MB of memory and a tenth of a processor, so planning a trip is slower than on your own computer.

The browser tests also run over a database connection with pictures in the database: set `E2E_DB=1`. That uses the embedded database behind a small bridge, not a real PostgreSQL server.

## How outfits are chosen

There is no AI in the suggestions. `rules/clothing.json` holds the rules, and you can change limits on the Packing rules page.

1. Clean clothes are combined into outfits and scored for weather, colour, style, dress code and pattern.
2. The planner takes the forecast for your town, or for the place of a trip on that day. Clothes planned within three days before or after move down the list, and so do outfits you turned down. "Clothes I rarely wear first" lifts pieces with few wears.
3. When a rule cannot be met, such as rain without a raincoat, outfits still appear and the missing piece is named.
4. Shuffle picks from the best outfits at random, keeps the pieces you hold and does not repeat an outfit until all have been shown.

### Pieces you do not own

`src/lib/style/ideas.ts` tries the colours that each kind of garment is commonly worn in against your clothes. On the Ideas page you pick clothes you own. It goes through every kind of layer, top, bottom and shoe, gives the best colours for each, and names the kinds that would look out of place. Below that are the pieces that would make the most new outfits. A piece you already own in that colour is named instead. These are kinds and colours, never products or adverts.

`src/lib/studio/combo.ts` draws each suggestion as a full outfit: your photos, plus a real photo of that kind of garment from `public/shop`, dyed to the colour. The points of those photos are in `src/lib/studio/stock.ts`. Points you never set on your own clothes are read from the outline.

## Shop links

The server opens the page you paste, reads the name, brand, price and picture that shops publish for search engines, and forgets the rest. Addresses inside the server's own network are refused. Some large shops refuse automatic visits. Then you fill in the details yourself.

## How the trip planner decides

1. Every activity gets a profile from `rules/activities.json`: usual walking, effort, indoors or outdoors, dress code. Anything you enter wins.
2. Weather is read for the place and hours of that activity. Beyond about 16 days, averages of the same dates in the past five years are used and labelled "Past-year average".
3. `rules/clothing.json` turns this into needs, such as rain protection or covered knees. You can change limits on the Packing rules page.
4. Outfits are made from clean clothes you own and scored for weather, colour, style, dress code and pattern.
5. A solver picks one outfit per activity for the whole trip together, within the weight, space and wear limits.

There is no AI in any of these steps. The weather service receives only coordinates and dates. When the server cannot load a forecast, for example because a hosted site shares its address with many others, the visitor's browser fetches it, and the service then sees that visitor's IP address.

## Running costs

| Part | Cost |
| --- | --- |
| Everything on your own computer | Free |
| Suggestions, planner, shuffle, stats, solver, background removal, type guess | Free, they run in the browser or on the server |
| Weather (Open-Meteo) | Free for non-commercial use. Commercial use needs a paid plan |
| Hosting | A small always-on server with about 2 GB of memory, plus storage for photos |

## Licences

| Part | Licence |
| --- | --- |
| Next.js, React, SWR, Zod, pg, HiGHS for JavaScript, ONNX Runtime Web | MIT |
| MediaPipe Tasks, PGlite, sharp | Apache 2.0. sharp includes libvips, which is LGPL |
| ISNet, packed by IMG.LY (background removal) | MIT |
| U²-Net small (background removal on devices that cannot run ISNet) | Apache 2.0 |
| MediaPipe pose, segmentation and image models | Published by Google. Read the model cards before commercial use |
| Weather data | Open-Meteo, CC BY 4.0. The credit on the Trips page must stay |
| Suggested clothes in Ideas (`public/shop`) | Photos from the Clothing Dataset (CC0), Amazon Berkeley Objects (CC BY 4.0) and Unsplash. See `public/shop/CREDITS.md` |
| Person in the try-on view | A photo from Pexels, under the Pexels licence. Credited in Account |
| Garment pictures used in tests and screenshots | Mostly made from the MakeHuman library, CC0 and CC BY. Authors are in `public/garments/CREDITS.md`, which must stay |

## What it cannot do

- There is no browser extension and no shared catalogue of products. A bookmark button and shop links do that job for one piece at a time, and past orders are not imported.
- Suggestions follow rules. They do not learn your taste, apart from putting saved favourites first and leaving out what you turn down on that visit.
- Reselling is not built in. You can mark a piece as sold or donated, and its history stays.
- Friends see pictures, names, brands, types and colours of clothes in use. Prices, notes, original photos, basics and clothes packed away stay private.
- Single days of wear are counted from 26 December 2026. Earlier wears count only under "All time".

- "Try on" in the outfit builder places your own garment photos on a photograph by points you set. It shows the front only, and is a preview of the look, not of the exact fit.
- The first cutout downloads an 88 MB tool (plus 29 MB on computers with a graphics card), which the browser then keeps. It takes about 2 seconds a picture with a graphics card and 13 without on the test computer. Phones without graphics support use the smaller, less exact tool.
- A cutout can keep something that touches the garment, such as the arm of a chair. "Clean up edges" removes it with one press. Clothes hidden behind hands or hair keep a gap.
- Itineraries are read with fixed rules from PDF, Word, calendar, web page and text files. Scans and pictures cannot be read, but their text can be copied and pasted. Check the result before planning.
- Weights and volumes are typical values until you enter your own. A bag that fits on paper may not close in real life.
- Garment type suggestions come from a small general model and are often wrong for unusual pieces. Check them before saving.
- Covered shoulders or head at religious places are mentioned in a note but not checked, because the wardrobe does not record sleeves.
- On long trips each solving step stops after 7 seconds and shows the best plan it found. A trip with conflicts can need up to four steps. The page says so.
- The warning about unsaved work appears for links, reload and closing the tab. The browser's Back button inside the site is not covered.
- The rules cover common weather and activities. They are not safety advice for mountains or extreme cold.
