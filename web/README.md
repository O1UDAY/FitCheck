# Toile

A private digital wardrobe: clothes as cutouts, a fitting room on your own photo, a 3D studio with a realistic person, an outfit builder, lookbooks, style advice and a trip planner that packs the smallest bag.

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
| `FASHN_API_KEY` | Realistic AI try-on pictures (paid) | The fitting room says it is not set up |
| `RESEND_API_KEY`, `MAIL_FROM` | Real confirmation and reset emails | Confirmation links appear in Account. Reset links are printed in the server window |
| `ALERT_EMAIL` | An email the first time a new error appears. Needs the two email settings above | Errors are only counted in the database and printed in the server window |
| `SIGNUPS_PER_HOUR` | How many accounts one visitor may create in an hour | 20 |
| `APP_URL` | Correct links and secure cookies on a public address. On Render its own address is used by itself | `http://localhost:3000` |
| `FILES_IN_DB` | Set to 1 to keep pictures in the database when the disk does not persist | Pictures are stored in `DATA_DIR` |

## Real outfit photos (optional)

The site can show outfits as photos of a real person. They are made by a free program on your own Windows computer with an NVIDIA card (4 GB is enough). Each garment takes about 90 seconds on an RTX 3050 laptop.

1. Make a folder, for example `D:\Wardrobe-ai`, with a Python 3.12 environment in `venv`. Install PyTorch with CUDA, `safetensors`, `opencv-python-headless`, `einops`, `onnxruntime`, `matplotlib`, `tqdm` and `fashn-human-parser`.
2. Put the code of [fashn-vton-1.5](https://github.com/fashn-AI/fashn-vton-1.5) in `code\fashn-vton-1.5-main`, its weights in `weights`, the two DWPose files in `weights\dwpose` and the human parser in `weights\parser`.
3. Put a full-body photo you may use, in 2:3 format, in `people\person.png`. `relaxed.png` and `pocket.png` are optional extra poses.
4. Start `tools\photos\start.cmd` and leave it open. On the site, turn on Account, Real photos.

The body reader (FASHN human parser) carries the NVIDIA SegFormer licence, which allows non-commercial use only. Replace it before using the photos for a business.

The program answers only this computer and only the wardrobe site. For another address, set `PHOTO_MAKER_SITES`. Finished photos are stored in your account, so they also show on a phone while the computer is off.

## Checks

| Command | Does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm test` | Unit tests for colour, rules, planner, solver, bag layout and garment warping |
| `npm run build:e2e`, then `npm run e2e` | Browser tests in Microsoft Edge, including `audit.spec.ts` for every fault found in the December 2026 audit, on a production build, with a separate data folder and a local stand-in for the try-on service |

Set `PEOPLE_DIR` to a folder with a full-body photo named `a.jpg` to include the three tests that need a real person. They are skipped otherwise.

## Render with a free Neon database

1. In Neon, open the project, press "Connect" and copy the connection string.
2. In Render, open the web service, then "Environment". Add `NEON_DATABASE_URL` with that string. Leave `DATABASE_URL` as it is.
3. Save and deploy. The first time somebody opens the site, it copies every account, piece, picture, outfit and trip to Neon. The old database is only read. If the copy fails, nothing is kept and the site stays closed until the next try.
4. Log in again, because logins on devices are not copied, and check your wardrobe. After that the old database can go, and `DATABASE_URL` can be removed.

`npm run test:move` checks all of this with two test databases.

## Putting it online

The site needs a Node server that stays running and a disk that persists. A serverless host does not fit as it is, because files are stored on disk, try-on jobs run inside the server process, and the solver runs in a second process.

1. Set `APP_URL` to the public `https://` address. This also turns on secure cookies.
2. Set `DATABASE_URL` and point `DATA_DIR` at the persistent disk. Migrations run at start.
3. Run `npm ci`, `node scripts/setup-assets.mjs`, `npm run build`, `npm start` behind a reverse proxy that handles HTTPS and allows uploads of 40 MB. The proxy must add the visitor's address to `X-Forwarded-For`, because the limits on sign-up, login and reset are counted per visitor. Without a proxy a visitor can fake that address.
4. Set up email first. Until then nobody can reset a password without access to the server.

### Render

`render.yaml` in the main folder describes the whole setup: one web service and one PostgreSQL database, both on the free plan. In Render choose New, Blueprint, and pick this repository. Limits of the free plan, read in December 2026:

- The site sleeps after 15 minutes without visitors. The next visit takes about a minute.
- The disk is wiped at every restart, so `FILES_IN_DB=1` keeps pictures in the database, which holds 1 GB.
- **The free database expires after 30 days.** Render deletes it 14 days later unless it is upgraded, with every account, garment and photo in it. There are no backups.
- The service has 512 MB of memory and a tenth of a processor, so planning a trip is slower than on your own computer.

The browser tests also run over a database connection with pictures in the database: set `E2E_DB=1`. That uses the embedded database behind a small bridge, not a real PostgreSQL server.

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
| Background removal, pose detection, planner, solver | Free, they run in the browser or on the server |
| Weather (Open-Meteo) | Free for non-commercial use. Commercial use needs a paid plan |
| Realistic try-on (FASHN) | Paid per picture. This app asks for 1k resolution in balanced mode, listed as 1 credit when checked in December 2026. See their site for the price of a credit |
| Hosting | A small always-on server with about 2 GB of memory, plus storage for photos |

## Licences

| Part | Licence |
| --- | --- |
| Next.js, React, Three.js, React Three Fiber, Drei, SWR, Zod, pg, HiGHS for JavaScript, ONNX Runtime Web | MIT |
| MediaPipe Tasks, PGlite, sharp | Apache 2.0. sharp includes libvips, which is LGPL |
| ISNet, packed by IMG.LY (background removal) | MIT |
| U²-Net small (background removal on devices that cannot run ISNet) | Apache 2.0 |
| MediaPipe pose, segmentation and image models | Published by Google. Read the model cards before commercial use |
| Weather data | Open-Meteo, CC BY 4.0. The credit on the Trips page must stay |
| 3D people and clothes, and the sample pictures made from them | MakeHuman library, CC0 and CC BY. Authors are listed in `tools/body/README.md` and in Account. The credit must stay |
| 3D bags | Made for this project in code |
| Trends | Headlines and links from public magazine feeds. Only titles are shown, and each links to its article |

## What it cannot do

- The quick preview lays pictures of clothes over your pose. It does not show size or drape, and your own clothes stay visible where new ones do not cover them.
- Shoes and accessories are placed but do not bend or turn with the body.
- The realistic try-on was tested only against a local stand-in, never against the paid service. Its request fields were compared with the FASHN documentation on 24 December 2026. That page marks the model as a preview and now recommends a newer service, the Agent API, for new projects.
- The outfit builder places your own garment photos on a photograph by points you set. It uses no AI. It shows the front only, and is a preview of the look, not of the exact fit.
- In the 3D studio and the fitting room the cut comes from the type of garment and the colour from the piece. It does not copy the exact garment, its print or its size. A photo is not turned into a 3D model.
- "You" in the studio keeps your photo and replaces the clothes in it. It shows the front only and works best with a straight, full-body photo and arms slightly away from the body.
- The first cutout downloads an 88 MB tool (plus 29 MB on computers with a graphics card), which the browser then keeps. It takes about 2 seconds a picture with a graphics card and 13 without on the test computer. Phones without graphics support use the smaller, less exact tool.
- A cutout can keep something that touches the garment, such as the arm of a chair. "Clean up edges" removes it with one press. Clothes hidden behind hands or hair keep a gap.
- Itineraries are read with fixed rules from PDF, Word, calendar, web page and text files. Scans and pictures cannot be read, but their text can be copied and pasted. Check the result before planning.
- Trends are counted from fashion headlines of the last weeks. They are not sales figures, and they are empty when the magazines cannot be reached.
- Weights and volumes are typical values until you enter your own. A bag that fits on paper may not close in real life.
- Garment type suggestions come from a small general model and are often wrong for unusual pieces. Check them before saving.
- Covered shoulders or head at religious places are mentioned in a note but not checked, because the wardrobe does not record sleeves.
- On long trips each solving step stops after 7 seconds and shows the best plan it found. A trip with conflicts can need up to four steps. The page says so.
- The warning about unsaved work appears for links, reload and closing the tab. The browser's Back button inside the site is not covered.
- Pages may not be framed and may not load plugins, but there is no full content security policy for scripts yet. The 3D and cutout code would need changes first.
- Pieces without a picture are used by advice, trips and the builder. The 3D body wears them too. Only the garment photos view and the flat lay leave the picture out, and they say so.
- The rules cover common weather and activities. They are not safety advice for mountains or extreme cold.
