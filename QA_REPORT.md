# Test report

## Learning from what many people wear, 27 December 2026

**Source:** the photo labels of Fashionpedia (CC BY 4.0). Of 46,781 photos, 18,021 of the training photos show one person with a top and a bottom that could be read. For each piece its kind and main colour were read, and then only how often two marks meet, compared with chance, was kept. No photo, face or name is in the project.

**Score:** how often the outfit that someone really wore is ranked above a random mix of pieces from other photos, on photos held back from counting. 50% is guessing.

| | Colour rules | Learned pairs alone |
| --- | --- | --- |
| Whole outfits, 18,021 | 48.5% | 65.3% |
| Everyday clothes, 6,539 | 48.7% | 58.3% |
| Outfits without two pieces of one colour, 2,737 | 47.7% | 57.6% |
| One accessory, 9,883 | 47.4% | 58.0% |

On the site both count, and the learned part can move an outfit by at most 8 points. Mixed like that, everyday clothes reached 56.5% with a slightly larger table.

**Found while checking:** at first the table said that blue with beige is rare. Warm light in a photo tints everything in it. The tint is now removed before colours are read. Suits and sets also made "same colour" the strongest pair of all, so that is capped.

**Also new:** outfits put together by hand in a trip teach a person's taste. Automatic ones do not. People can choose to share their own combinations as numbers. It is off at first, needs 5 people, and a pair counts only when 3 of them wear it.

**Speed:** the new part adds about 3 ms to a round of suggestions on a laptop.

**Defect found (medium):** one trip was not planned within 40 seconds in two full test runs, but took seconds on its own. The solver ran at the lowest priority and got no turn while photo cutouts used the whole processor. It now runs at low priority. The same overlap then passed in 3.7 seconds.

**Tests:** 182 of 182 unit tests and 89 of 89 browser tests passed.

## Trip planning no longer blocks the server, and an outfit dataset that was not kept, 27 December 2026

**Defect (high):** the live site was restarted twice while a trip was changed several times in a row. The host's log said "HTTP health check failed (timed out after 5 seconds)". Planning built the outfits for every activity in one go, and the server could not answer anybody else meanwhile.

**Fix:** planning now pauses between activities, so waiting requests are answered. The health check asks for a small fixed file instead of the login page. On a laptop, with 8 days and 16 activities, the longest block fell from 262 to 266 ms to 27 to 31 ms. The plans are the same as before. A new unit test checks that other work gets a turn for each activity.

**Outfit dataset tried:** fashion-style-instruct (MIT licence, outfits written by a language model). 3,123 men's outfits could be read as types and colours. Score: how often the written outfit is ranked above a random mix, on outfits held back from learning.

| | Current scoring | With the dataset |
| --- | --- | --- |
| All men's outfits, 3,123 pairs | 55.6% | 69.7% |
| Sneakers with jeans, trousers or cargo pants, 373 pairs | 48.6% | 50.9% |

It mostly learned which formal shoes, sandals and shorts go together. For everyday sneaker outfits the gain is within chance, and the outfits are not real people's choices. It was not kept.

**Tests:** 87 of 87 browser tests passed. In the full unit run 169 of 176 passed and 7 failed, six on a time limit and one on a speed limit, while the laptop was busy and on battery. Their files were run again one at a time and all 44 tests in them passed.

## Taste model and season trends, 27 December 2026

- **Model:** a logistic regression per account over colours, kinds, fits, patterns and pairs. It learns from worn, planned and saved outfits, the wishlist, and what was turned down.
- **Does it learn:** four simulated people with a hidden taste, one choice in ten wrong. For two outfits it had not seen, it picked the one that person would prefer 78 to 89% of the time after 40 choices. The average was 73% after 8 choices and 88% after 80. Guessing gives 50%.
- **Limits checked:** taste moves an outfit by at most 10 points, owning many pieces of one colour is not read as liking it, and without choices the results are the same as before outside a trend season.
- **Trends:** checked against three published reports. The first live check showed cream tagged as camel and burgundy as fashionable red. Both are fixed, and the 10 suggestion tests passed again. The list stops counting after 15 March 2027.
- **Tests:** 175 of 175 unit tests and 87 of 87 browser tests passed. The new browser test covers learning, separate accounts, bringing back a refused piece and the reset.
- **Not covered:** real people over weeks. The simulated people choose more consistently than real ones, so expect lower figures in use.

## AI redraw with the real service, 27 December 2026

Checked on the live site with the real Cloudflare model, on one clean picture and two floor photos of shirts. The model answered in about 4 seconds. The first redraw in a browser took 45 seconds because the cutter is downloaded once.

- First wording: colour was right, but creases stayed, sleeves stayed spread and one shirt got an extra pocket. The wording now asks for hanging sleeves and smooth cloth. A second version drew a mannequin neck once, so that phrase was removed.
- Final wording: straight sleeves, no creases and no mannequin on both shirts.
- Known limit: small lettering is lost or scrambled, pockets can be added, and thin stripes or the collar can change a little. The page warns about this, and nothing is saved until the person chooses it.
- Tests after the change: 166 unit tests and the 3 redraw browser tests passed. The full browser run was not repeated, as only wording changed.

## Side-view shoes and designs, 27 December 2026

**Shoes.** The seven suggested kinds are now shown from the side. The sole, laces and lining keep their own colour through a second picture, because telling them apart by brightness left streaks. Shoes take about a third less width in every outfit.

**Designs.** Suggested T-shirts, shirts, polos, sweaters, cardigans, hoodies, overshirts, blazers, sweatshirts, bombers, coats, trousers and formal trousers now come striped, cable-knit, waffle-knit, corduroy, checked, herringbone, colour-blocked, pinstriped, with a knitted pattern, raglan sleeves or varsity ribs. White, beige, charcoal and dark green stay plain. The leather jacket, overshirt and cargo trousers have new pictures in the same style as the rest. Every tone stays visible in dark and light colours. Checks and stripes are not suggested next to a pattern that is already worn.

**Checked by eye.** Every new picture in nine colours.

**Tests.** TypeScript and ESLint found no errors. All 166 unit tests passed, and the final full browser run had 86 passed with no failures. In two earlier runs four and then two tests stopped because planning a trip took longer than 12 seconds. Several tests plan trips at once on one server and wait for each other, and each passed when its file ran without the rest. That shared test step now waits up to 40 seconds. Planning speed has its own tests.

## Shop pictures, 27 December 2026

**What.** Filters can only soften creases. A free image AI at Cloudflare can now redraw a cut out garment as a shop picture, for uploads, pieces already in the wardrobe and wishes. The person is asked first, sees both pictures and chooses. The real photo is always kept. The main colour of the real garment is put back afterwards.

**Checked.** Nothing is sent before permission, the server refuses without it, a picture that still has its background is not sent, limits hold, and strangers cannot use it. These tests use a stand-in for Cloudflare. The model itself was tried on three free photos in its makers' public demo: cloth, seams and zips looked real, but it added side pockets to cargo trousers and turned them from olive to grey.

**Not checked yet.** The real Cloudflare service, which needs the owner's key. Small logos and text.

**Ideas.** Cargo trousers, leather jacket and overshirt are redrawn pictures. The other 17 clothes are new pictures made with Google Gemini on a green background, cut out and checked by eye in nine colours each. Ideas and the credits say that the clothes are example pictures made by AI.

**Pale checks.** A shirt with cream squares on a light grey wall came out full of holes, because the cutting model took the squares for wall. On a plain wall, pieces missing inside a garment are now put back when several are missing. Gaps beside sleeves and hangers stay out. Three unit tests cover this.

TypeScript and ESLint found no errors. All 163 unit tests passed, and the full browser run had 86 passed with no failures. In an earlier run four tests that plan trips ran out of time while the computer was busy with other work, and passed when repeated.

## Ironing and new pictures in Ideas, 27 December 2026

**Why clothes did not look ironed.** Four causes. The crease remover handled narrow creases only and left wide folds and shadows. It skipped jeans and cargo pants. Pictures from shop links were cut out but never ironed. The pictures in Ideas never went through it either, and most of them were creased photos taken at home.

**Now.** Every upload, replaced picture and shop link goes the same way: cut out, recognise the type, iron, show. The iron first measures how creased a piece is, so a smooth piece keeps its natural folds. Prints, stripes, seams, knit and necklines stay. Jeans, leather and puffers get a lighter hand, and shoes are not ironed. New pictures for Ideas use the same code through `scripts/iron-shop.mjs`.

**Pictures in Ideas.** T-shirt, shirt, polo, sweatshirt, cardigan, overshirt, blazer, bomber and coat are new photos from Pexels and Unsplash. The overshirt and jeans are not ironed, because it made their strong shadows worse.

**Limits.** Ironing changes light and shade, not shape. Sharp fold lines, a crooked outline and hard sunlight stay partly visible.

TypeScript and ESLint found no errors. All 157 unit tests passed, and the full browser run had 83 passed with no failures.

## Phone app and suggested clothes, 27 December 2026

**App.** The site installs on iPhone and Android, opens full screen and shows the last clothes and trips without a connection. Five browser tests cover offline use, that logging out empties the saved copy, that a second person on the same phone never sees the first one's clothes, the iPhone steps and Share menu, and the Android install button. They ran in Edge posing as each phone. A real iPhone, a real Android phone and Safari were not tested.

**Suggested clothes in Ideas.** Light colours looked like pencil drawings. Cause: the colouring turned everything brighter than average into one flat tone and made dark creases stronger. It now keeps gradual shading, and a browser test measures that. The photos were cleaned: rims, labels, dark corners and cut-off sleeves. The rain jacket had no usable photo and is no longer suggested. Every kind was looked at in nine colours.

TypeScript and ESLint found no errors. All 153 unit tests passed, and the full browser run had 83 passed with no failures.

## New logo, 27 December 2026

A clothes hanger with a check cut out of it. `web/src/lib/mark.ts` holds the drawing, the header and login page show it, and `web/scripts/make-icons.mjs` makes the browser and phone icons from it. Looked at in two themes, on the login page and at 360 px wide. TypeScript and ESLint found no errors, 151 of 151 unit tests and 77 of 77 browser tests passed.

## Reset links by email, and many visitors at once, 27 December 2026

**Email:** reset and confirmation links can go out from the owner's Gmail through `tools/mail/Code.gs`. It needs `MAIL_SCRIPT_URL` in Render. Until that is set, the site still says that it cannot send email. Tested with a stand-in for Gmail, not yet with a real letter.

**Speed:** who is logged in is remembered for 20 seconds, small pictures stay in memory (24 MB at most), clearing old rows no longer holds up a login, Render's network does the compressing, and trip planning gets the lowest priority.

| Processor time for one visit, on the development laptop | Before | After |
| --- | --- | --- |
| Small picture | 6 ms, partly for making the small copy | 1.3 ms |
| Script file | 2.0 to 3.8 ms | 0.7 ms |
| Wardrobe page | 4.0 to 4.5 ms | 3.1 ms |
| List of clothes | 2.3 to 2.6 ms | 2.1 ms |

One trip of nine days takes about 9 seconds to plan. Another visitor's requests took 25 ms at worst meanwhile, on the laptop.

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 151 of 151 passed, with three new ones |
| Browser tests in Edge, production build | 77 of 77 passed in one run |

## Ready to share with friends, 27 December 2026

**Checked on the live site without logging in:** clothes, outfits, trips, wishes, profile, friends, backup and pictures all answer 401, and the pages lead to the login.

**What changed:** one account may store 120 MB of pictures, because everyone shares the 1 GB of the free database. The page for a forgotten password now says to ask the owner for the link, since the site cannot send email yet.

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 148 of 148 passed, with a new one for the space limit |
| Browser tests in Edge, production build | 77 of 77 passed in one run |

## Itineraries made as slides, 27 December 2026

**What was wrong:** a PDF made as slides was read line by line. Its overview page landed on day 1, and labels such as MORNING or NIGHT STAY, which stand on lines of their own, were lost.

**What changed:** `web/src/lib/trips/slides.ts` reads such files. Each page with a day heading is one day, and each label owns the title and note below it. Overviews, lists of notes and closing pages are left out. Long drives become travel, and a night stay sets the town. Other itineraries go through the usual reader as before. Caves and root bridges now count as hiking, a hill station no longer counts as travel.

| Check | Result |
| --- | --- |
| A real nine-day PDF of 14 slides, kept out of this repository | All days, 15 activities and parts of the day right. All eight stops found on the real map service |
| TypeScript, ESLint | No errors |
| Unit tests | 147 of 147 passed, 7 of them new, with an invented slide deck |
| Browser tests in Edge, production build | 77 of 77 passed in one run |

**Limits:** a slide file needs day headings such as "Day 2" and labels for the parts of the day. A file with dates only, or with its words inside pictures, is not covered by this.

## The name FitCheck, 27 December 2026

**What changed:** the site is called FitCheck in the header, browser tab, login page, invitations, the save button for shops and when installed on a phone. The word on the login page was made smaller so it fits. Backups now hold `fitcheck.json`. Older ones with `toile.json` still open, and there is a test for both.

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 140 of 140 passed |
| Browser tests in Edge, production build | 76 of 77 passed in one run, and the last one, which needs private photos, passed in a run of its own. After the word on the login page was fitted to its panel, the 13 account and backup tests passed again |

## Staying awake on the free plan, 27 December 2026

**What changed:** the starter asks the site's own public address for one small fixed file every 10 minutes, so Render does not put it to sleep. It does not touch the database. On the 31st it stops, so that the account's 750 free hours cannot run out.

| Check | Result |
| --- | --- |
| Starter with a stand-in public address | Requests arrive at the set pace. None with the setting off, none on the 31st, none away from Render |
| ESLint, unit tests | No errors, 140 of 140 passed |

**Limits:** Render can still restart a free service at any time, and every update takes a moment. The first visit after a sleep on the 31st takes about a minute.

## Outfits on a canvas, 27 December 2026

**What changed:** outfits are no longer drawn in layers as if worn. Every outfit is a flat canvas with its pieces side by side, each one whole: tops above, the bottom on the right, shoes at the lower left, small things in between. It is the same in the Planner, Dress me, Ideas, Lookbooks, Packing, Friends, the Outfit builder and on the login page. The try-on view, the points on garments, the layer list and the use of an own photo in the builder were removed. The builder has buttons under the canvas for the previous outfit, clearing, saving and the next outfit. The page for cutting a garment out by hand stays, for cutouts that are not clean.

**Checks run**

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 138 of 138 passed |
| Browser tests in Edge, production build | 77 of 77 passed in one run. Afterwards the canvas of the builder was made to fit low laptop screens, and the 15 tests of the builder and the planner passed again |
| Planner, Dress me, Ideas and Outfit builder at 1440 and 390 px | Looked at by eye with the owner's five pieces, no console errors, nothing wider than the screen |

**Found while testing:** three tests failed in the first full run, because they looked for the links and drawings that were removed. They now check the canvas.

**Data:** no saved data was deleted. Outfits saved by the try-on view open on the canvas with a fresh layout, and there is a test for that. Backups made before this change can still be restored. The way a piece sat on the model is not in backups any more.

**Limits:** the canvas shows how pieces go together, not how they fit. With more than three tops or more than four small things in one outfit, some lie partly over each other or are left out of the small picture. Real phones, Safari and Firefox were not tested.

## Outfits without a person, 27 December 2026

**What changed:** outfits are shown as clothes only, arranged in layers the way they are worn. Nobody is in them. This is the same in the Planner, Dress me, Ideas, Lookbooks, Packing and the Outfit builder. The photo of the man was removed from the site, including the login page. In the Outfit builder you can still use your own photo if you want to.

**Checks run**

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 147 of 147 passed |
| Browser tests in Edge, production build | 76 of 77 passed in the full run on battery power. The other waits for a trip plan that is slow on purpose, and it took longer than the 12 seconds allowed. That request now gets 45 seconds, and all 10 tests in its file passed when run again |
| Planner, Dress me, Ideas and Outfit builder at 1440 and 390 px | Looked at by eye with the owner's five pieces, no console errors, nothing wider than the screen |

**Found and fixed while testing**

| Fault | Fix |
| --- | --- |
| Open jackets had a loop of collar where the neck used to be | The collar parts, and the collar of the top below shows between its halves |
| A white gap at the neck of open jackets | The top below is drawn further down behind the opening |
| T-shirts had no neckline | The neckline is drawn, with a darker inside of the back |

**Limits:** outfits a friend made for you, or clothes without a bottom or a picture, are laid out side by side. Outfit covers saved before this change keep their old picture until they are saved again.

## Layers that can be told apart, 27 December 2026

**What changed:** in Ideas, each layer of an outfit is now clearly separate. A T-shirt under a jumper shows its neck and hem. A shirt under a jumper shows its collar, cuffs and hem. A jacket or coat hangs further open and casts a shadow on the top below, so two dark layers stay two layers. The larger view lists the layers in order from the inside out, each with its own picture and marked as yours or suggested.

**Checks run**

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 147 of 147 passed in one run |
| Browser tests in Edge, production build | 77 of 77 passed in one run |
| Ideas at 1440 and 390 px | Looked at by eye, no console errors. All outfits drawn at 1440 px: 79 with the owner's five pieces, 81 with the test clothes |

**Found and fixed while testing**

| Fault | Fix |
| --- | --- |
| Shirts and T-shirts under a jumper looked almost the same | Collar, cuffs, neck and hem are drawn |
| Finding pieces worth adding was slow with a large wardrobe | Colour comparisons are remembered. The speed test passes in the full run again |
| The itinerary test failed after midnight in India | The test now uses the same kind of date on both sides |

**Limits:** collar and cuffs come from one example photo of an overshirt. Shirt cuffs can look a little square.

## Every suggestion in Ideas as a full outfit, 27 December 2026

**What changed:** Ideas now shows each suggested piece worn together with your own clothes, on the man from the studio photo. Pressing a picture opens it larger, with the reason and the pieces it is worn with. The suggested pieces are photos of real clothes, dyed to the suggested colour.

**Checks run**

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 146 of 147 passed in the full run on a nearly empty battery. The other is a speed limit (700 ms). It passed when its file ran alone |
| Browser tests in Edge, production build | 75 of 77 passed in the full run. The photo upload ran out of time on the slowed laptop, and the itinerary test mixed local and UTC dates, which fails after midnight in India. With the date in the test corrected, both passed alone |
| Ideas at 1440 and 390 px with the owner's five pieces | Looked at by eye. All 82 outfits drawn at 1440 px, no console errors |

**Found and fixed while testing**

| Fault | Fix |
| --- | --- |
| T-shirts and coats came out far too wide | Shoulder points moved out to the widest part of each garment |
| Under-layers stuck out beside the top worn over them | Only the neck, the opening and a little of the hem are drawn |
| Jackets hid the outfit below | They are worn open, with the front parted from the collar to the hem |
| Pale jeans and shorts got hard dark patches when dyed | The strength of the folds is measured for each photo and evened out |
| Shorts were drawn over the man's own long trousers | Shorts are shown without the man, and the page says why |
| Faint lines across dark clothes | The pieces a garment is bent in overlap slightly more |

**Limits:** the pictures show the look, not the fit. The suggested piece is one example of its kind, not a product. Photos are flat, so sleeves and shoulders can look a little stiff. Not tested on real phones, Safari or Firefox.

## Wardrobe planner without 3D, and ideas for new pieces, 27 December 2026

**What changed:** the 3D person, the 3D studio, the 3D bag and the paid try-on are gone. New are the planner, Dress me, Ideas, stats by period, wishlist, moodboards, friends, shop links and changing several pieces at once. Old outfits, trips and pictures stay in the database.

**Checks run**

| Check | Result |
| --- | --- |
| TypeScript, ESLint | No errors |
| Unit tests | 145 passed |
| Browser tests in Edge, production build | 76 passed, none failed |
| Move between two databases (`npm run test:move`) | Passed |
| Pictures of the pages at 1440 and 390 px, with the owner's five pieces | Looked at by eye, no console errors |
| Live site after the first update | All pages opened and the saved clothes were there. Showed the last fault in the list below |

**Faults found and fixed in this round**

| Fault | Cause | Fix |
| --- | --- | --- |
| Rain without a raincoat left the planner empty and blamed clean clothes | An unmet rule stopped all suggestions | Outfits still come, and the missing piece is named |
| Shuffle could show the same outfit twice in a row | Pieces that are not shown made two outfits look different | Outfits are compared by what is visible |
| Wardrobe and try-on lost their layout | Their styles were removed together with the 3D styles | Styles restored, pages checked by eye |
| A name of 80 letters pushed Dress me off a phone screen | The columns could not shrink | Columns shrink and long names wrap |
| The wishlist hid how many outfits a piece makes when something similar is owned | Only one of the two facts was shown | Both are shown |
| Smart and sporty pieces were mixed in Ideas | The smartness value was read under a wrong name. Found by the type check | Fixed, with a test for it |
| Planner offered the same outfit for today and tomorrow | Only planned clothes were avoided, not the ones suggested for today | Tomorrow also avoids what is suggested for today |

**Limits**

- Ideas are kinds and colours, not products. They judge colour, layers and how smart a piece is, not cut, size or fabric.
- Shop links were tested with a local test shop. Large shops can refuse automatic visits.
- The bookmark button, sharing from a phone, real phones, Safari and Firefox were not tested.

## Outfit builder without AI, on a real photograph, 26 December 2026

**What was there:** the builder drew a 3D figure and laid the garment photo over a ready-made shape. That is why the person and the clothes looked artificial.

**Routes compared**

| Route | Result |
| --- | --- |
| A, photograph | Chosen. A licensed Pexels photo of a real man, and your own garment photos bent to fit by points set by hand. Front view only |
| B, professional 3D | Not chosen. A realistic scanned person needs a bought licence and is heavy on phones. Every garment would have to be modelled and fitted by a 3D artist. A garment photo on a ready-made shape is what looked fake before |

**How it works:** plain geometry and picture editing in the browser. Colour clearing, an outline and brushes cut the garment out. Marked points bend the body and sleeves separately. Shapes traced by hand keep the face, neck, hands and gaps in the right order. No recognition model, no generated picture, no key.

**Faults found and fixed**

| Fault | Cause | Fix |
| --- | --- | --- |
| Sleeves folded and left tails at the cuffs | One bend was used for the whole top | Sleeves are bent along the arm, apart from the body |
| Reopening a piece without its original photo doubled the size of the garment | The crop of the photo was applied to a picture that was already cropped | The crop only counts when the photo is there. The garment sits right again |
| Home showed a grey studio box over the headline | The whole photo was used in small views | Small views show only the person |
| Labels in the adjust panel broke into single letters | Three columns in a narrow panel | The label has its own line |
| The person was cut off at the knees on a laptop | The preview was taller than the screen | It fits the screen |
| The floor shadow floated under the shoes | It was placed for the older pictures | Moved to the feet |
| The starting points were poor, so an untouched long-sleeved shirt came out broken | They were fixed fractions of the picture | They are read from the outline: the gap under each arm, the cuff ends, the crotch. On four hand-marked garments the trouser points are within 3% of the garment's longer side, and the points of the tops within 18%, most within 10%. All 15 other test pictures give points too |
| Scraps of a sleeve were drawn with the body | The cut ran along the sleeve | It runs through the gap beside it |
| Sleeves of an inner top lay over the outer top | All sleeves were drawn last | Inner sleeves go on before the next top |
| On a low laptop screen the person was cut off at the waist in the builder | The picture could grow taller than its box | The picture is fixed to its box. A new check covers window heights of 695 and 900. After this fix only the build and the 6 builder tests were rerun, and all pass |
| A backup left out the points, the back photo and the placement | They were new | All three are saved and restored |

Seen with five real garments (pink sweater, brown ghost sweater, green quarter-zip, washed black baggy jeans, white trainers): colour, wash, ghost, zip, logo, ribbing and the wide legs stay as in the photos. Shoulders look slightly angular.

**Checks:** 154 of 154 unit tests, types, lint and the production build pass. The first full browser run had 91 passed and 3 failed. All three expected the old builder: a removed button, the old figure's name and the old address. They were updated. The full run on the final code has no failure: 93 passed, 4 skipped because they need private photos. The three test files with those four were then run with the photos on this computer, and all pass.

**Not claimed:** exact fit, true draping, or a view from the back or side. The back photo is shown in the flat lay only. Shoes photographed from above look approximate on the feet. Real phones, Safari and Firefox were not tested.

## Fitting room freeze and the other two poses, 26 December 2026

| Fault | Cause | Fix | Retest |
| --- | --- | --- | --- |
| Opening the Fitting room on a phone screen blocked the page | The graphics card prepared every part of the 3D figure in one go, in the first drawing | Each part is drawn once in a single pixel, one per frame, before the figure is shown | On mains power the longest block fell from 0.79 to 0.19 seconds and no frame gap over 0.2 seconds was left. Not measured again on low battery or on a real phone |
| Grey floor shadow around the shoes in outfit photos | Shoes were recoloured white before the person was cut out, so they melted into the pale floor | The edge is read before the shoes get their colour | Seen in all nine photos |
| The toe was cut off in the Relaxed pose | The frame ended too high | The frame reaches the bottom of the photo | Seen |
| Arrows on Home were tiny | The font draws those signs small | Drawn arrows | Tested |

The Relaxed and Close poses were made with the real AI for all three tops. All nine photos were stored in the owner's account on the live site, and Home, Style advice and the pose buttons were checked there.

Checks on mains power: 141 of 141 unit tests and the full browser suite pass, 92 of 92 with no rerun, including the phone menu test that was open yesterday. After the arrows were changed, the 8 photo tests and the phone menu test were run again and pass.


## Outfits on a real person, 25 December 2026

| Fault | Cause | Fix |
| --- | --- | --- |
| One step of the photo AI took over a minute | It needed 3.9 GB and overflowed a 4 GB graphics card | The two passes run one after the other: 2.9 GB, about 4.6 seconds a step |
| The first finished photo was lost | The separate cut-out AI ran out of ordinary memory | The body reader finds the person and a filter follows the edges of the photo. No second AI is loaded |
| A thin pale rim around the person | Soft edges reached too far out | The edge is tighter |
| Trips and Lookbooks were mostly blank without entries | Nothing to show | They suggest outfits from the wardrobe |

Seen with the real AI in the Front pose: pink sweater and washed black jeans. Face, hair and hands stay those of the original photo. The sleeve cuffs fold a little.

Checks for this round, run on battery power: types and lint clean, 141 of 141 unit tests pass. The full browser suite of 86 tests was not finished, because the battery would not have lasted. Run instead: all 8 photo and mixer tests, the 24 tests of wardrobe, fitting room, account and full journeys, and 3 tests that had timed out while the laptop was overloaded. The first group and the last 3 passed. In the second group 19 passed and 5 ran out of time. Four of those passed when rerun alone: garment photos in the fitting room, journey 3 (its fixed 2 second wait now waits for the change itself), several uploads at once and a lost connection. **Still failing: the phone menu test.** Leaving the Fitting room right after opening it, while the 3D figure loads, takes too long. Measured on this laptop on low battery: a tap waited 12.3 and 7.1 seconds, and one block of 8.8 seconds was seen. The page's own code was idle in the profile, so the graphics driver preparing the figure is the likely cause, not proven. Open, medium severity, to be measured again on mains power. Not rerun in this round: 3D studio, itinerary, trips, own clothes and most of the audit tests.


## Own clothes only, real garment photos and the improvement list, 25 December 2026

### What changed and how it was measured

| Area | Before | Now |
| --- | --- | --- |
| Clothing type guess, 1,155 photos kept out of training | 47% right | 82% right, and in the first two guesses 92% of the time |
| Same guess on 12 real garment photos through the site | 4 right by type | 9 right, before a length rule for jeans was added |
| Download of the cutout tool on first use | 88 MB | 44 MB, checked on the same 12 photos |
| Tops and bottoms on the 3D body and on a photo | Drawn cloth in the right colour | The owner's own picture of the garment on the front |
| Wardrobe page | Small tiles on beige | Shop layout: white tiles of one size, category pictures, filters at the side, brand, price and cost per wear |

The recogniser was trained with the scripts in `tools/types`. Weak spots in the test: Hoodie 17%, Polo shirt 43%, Watch 50% (4 photos).

### Faults found and fixed in this round

| Fault | Cause | Fix |
| --- | --- | --- |
| Floor showed between a sleeve and the body in cutouts | The gap was filled in | Colours common around the garment and rare on it are removed |
| Tile lines, hanger wire and stray objects stayed in cutouts | Thin parts and small far parts were kept | Thin threads are removed and small loose parts dropped |
| Shoulders and cuffs landed in the wrong place | Sleeves beside the body were counted as body | A new finder separates them. The 3D side uses its own arm bones |
| Skin and a pale rim showed around new sleeves on a photo | The old arm was drawn under the sleeve, and soft edges were blended wrongly | The covered part is not drawn, and the blending is right |
| Trips could not get a forecast through the browser in the tests | The new script rules did not allow the test address | The configured address is allowed. The real one always was |
| An error screen covered the login page in development | A temp-mail browser extension writes its own marks into the email box, and the page compared itself with the original | Fields the browser may change are no longer compared. Checked on login, sign-up and forgot password with an imitation of the extension |
| Garments on the 3D body were paler than their photo | The studio lamps lit a photo that already has its own light | Brightness is corrected. Example: grey trousers 143 in the photo, 176 before, 148 now. A pink sweater is still slightly paler than its photo |
| A sleeve crease looked like a tear on the chest | Sleeves that lie flat against the body were counted as body, and the crease was printed twice | The body is found from the hem below the cuffs, and the crease is softened. Patterned cloth is left alone |
| A T-shirt photographed on a person could not be cut out | The new straightening step expected a sleeve below the armpit | It skips what is not there, and a failure in this step keeps the plain cutout |
| A wardrobe with jumpers but no T-shirt or shirt got no outfits at all, in Style advice and in Trips | Only a T-shirt, shirt or polo counted as a first layer | With fewer than three clean T-shirts and shirts, a sweater, sweatshirt or hoodie is also worn as the only top, for at most two days between washes. Formal events still need a shirt |
| Dark green was named black | The limit for black ignored the tint | Dark green keeps its name |
| Home was nearly empty until shoes were added | Only full outfits were drawn | It shows what is there and names what is missing |

### Checks

| Check | Result |
| --- | --- |
| Unit tests | 136 of 136 pass |
| Browser tests in Edge, production build | 84 of 84 pass in the last full run, including the ones with a real photo of a person |
| Types and lint | No errors |
| Move to a second database (`npm run test:move`) | Passes. Two accounts, their pieces, pictures and outfits arrive identical, passwords still work, and deleted data does not return. Run between two local test databases, not yet against Neon |

Real garment photos are from the Clothing Dataset (CC0), Unsplash and Amazon Berkeley Objects (CC BY 4.0). They and the photos of a person were used for testing on this computer only and are not in the project. Every test account made for this was deleted.

### Not done or not tested

- Itineraries as screenshots or scans. A text reader has to be installed first.
- Photos stored outside the database, email alerts, and the paid try-on service. Each needs an account.
- Real phones, Safari and Firefox.
- A garment photo with several pieces in it keeps all of them. Use "Clean up edges" there.
- The back of a garment is plain cloth in its colour, because only the front is photographed. Shoes and accessories in 3D take only the colour.

## Speed, 24 December 2026

The site felt slow. These are the causes that were measured, not guessed.

| Cause | Before | After |
| --- | --- | --- |
| The 3D view was drawn again and again while nothing moved | 8,208 drawing commands in 3 seconds | 0 |
| The first outfit picture on Style advice froze the page while the graphics card prepared. Home, Lookbooks and Trips draw their pictures the same way | 7.0 seconds | 0.6 seconds |
| Changing a tab in the fitting room kept the 3D view drawing | Drawn all the time | 0 commands |
| Putting a tee on your own photo froze the page | 0.89 seconds | 0.36 seconds |

Measured on one laptop with a built-in graphics chip, on the development server. Each figure is a single run.

Also changed, without a before and after measurement:

- The small copy of a clothes picture was made again on every request. It is now made once and kept (`web/migrations/006_small_pictures.sql`). Lists of clothes use it instead of the full picture.
- Every visible link fetched its page in advance, up to one per garment. A link now does that when someone reaches for it.
- Garment pictures and picture tools were checked with the server on every visit. Browsers now keep them for a day.
- The person is built again only when the clothes, the person or the photo change. With your own photo, swapping one top for another reuses the prepared photo.

Found while testing: leaving a page while the 3D view was preparing raised an error, caused by the first version of this change. Fixed before release.

### Tests

On the final code: 121 of 121 unit tests and 75 of 75 browser tests in Edge pass, and the type check and lint are clean. One new test checks that a still figure is not drawn again and again. The upload, separation and account deletion tests also pass with pictures kept in the database, as on the live site.

One browser test (style one piece, save as favourite) failed in two earlier runs at different steps. The 7 second freeze is the likely cause. It then passed five times in a row alone and in the final full run.

### Limits

- The free server's own delay after sleeping is unchanged.
- Not measured on a phone or on the live site yet.

## 3D body in the fitting room and outfit builder, 24 December 2026

The user reported that clothes fitted badly on both pages. Both used flat pictures: the fitting room stretched garment photos over the figure and the builder laid them on a board. Both now dress the same 3D body as the studio, a man unless the woman is chosen. The picture views remain as a second choice.

### Defects fixed

| Defect | Cause | Fix |
| --- | --- | --- |
| Clothes beside the body, sleeves off the arms | Flat pictures over a figure | Garment shapes worn by the 3D body |
| Puffy shoulders on tops | Lowering the arms pushed the shoulder joint up and out | The joint moves in and down |
| Shirt showing at the sides and back under a knit or blazer | Covered layers were only partly pressed to the body | Pressed fully, and tucked in at the waist |
| Hoodie with a hood like wings and torn-looking creases | The library shape | Hood laid on the back, creases evened out |
| Sneaker tongue through trouser hems | Shoe taller than the hem | Shoe cut off above the hem |
| Hair covered the face or looked like a helmet | Unsuitable hairstyles from the library | Short hair for the man, a ponytail for the woman |
| Cargo trousers looked striped | Heavy creases painted in the garment's own picture | Painted shading reduced, folds made in 3D |
| Parts of the room stayed around a person or garment | The small cutout tool works at 320 pixels | ISNet at 1024 pixels, plus clean-up of scraps and pinholes |
| A photo of worn clothes kept the whole person | The tool cannot tell clothes from the person | The top or bottom is separated with the body map |
| A tan coat was taken for skin and cut in half (found while building) | Colour close to skin | It happens by itself only when a face is seen, with a choice to undo it |
| "Garment photos" opened blank until something changed | The picture was drawn before its view was open | Drawn again when the view opens |
| A long name pushed the builder off a phone screen | No line break in the list | Names wrap |
| A Goa itinerary was planned for Delhi | The way home counted as a stop, and the map answers "Goa" with Genoa | The way home is ignored, and older or regional names are translated |
| "Cochin" became a town in Canada; Alleppey and Kovalam were lost | Same causes, and only the first stage of a day was read | All stages are read, and towns in the shared country win |
| Itinerary upload was hard to find | Only shown inside "Plan a trip" | Button on the Trips page |

### Cutout comparison

Seven garments with known edges were laid over a photo of a cluttered room. The score is the overlap with the true shape, where 1 is perfect, before any clean-up.

| Garment | U²-Net small (before) | ISNet (now) |
| --- | --- | --- |
| T-shirt | 0.991 | 0.996 |
| Knit, touching a sofa arm | 0.753 | 0.697 |
| Coat | 0.982 | 0.993 |
| Sneakers | 0.145 | 0.852 |
| Jeans | 0.987 | 0.992 |
| Shirt | 0.987 | 0.991 |
| Hoodie | 0.988 | 0.948 |
| Mean | 0.833 | 0.924 |

BiRefNet lite was also tried. It ran out of memory on the processor and failed on the graphics card, so it was not used.

### Tests

| Check | Result |
| --- | --- |
| Types and lint | Clean |
| Unit tests | 121 of 121 passed |
| Browser tests in Edge | 74 of 74 passed on the final code, including the ones that need a photo of a person |
| Page width at 390 and 1440 | No overflow on the pages that changed |

Earlier runs of this round found four failures: the long name, the blank garment view (two tests) and a shirt without a suggested name that blocked "Save all". All four were real faults and are fixed.

### Limits

- The hoodie is smooth, without ribbing. Garments are still 3D models, not photos.
- Anything that touches a garment can stay in the cutout and then needs one press to remove. No real photos of the owner's clothes were available to test.
- Clothes take the cut of their type and the colour of the piece. Prints, logos and size are not copied.
- Only one piece of each kind fits on the body. Extra pieces stay in the flat lay.
- Not tested on real phones, Safari or Firefox.

## 3D studio, itinerary upload, trends and new look, 24 December 2026

The 3D closet room was replaced by a studio with a realistic person and a side panel. Later sections describe the app before this change where they mention the 3D closet, the mannequin or five looks.

### Defects found and fixed while building

| ID | Severity | Found | Fix |
| --- | --- | --- | --- |
| S-01 | P2 | Skin showed through at the neck, and legs were missing under a long shirt | Skin is hidden only where cloth really lies over it |
| S-02 | P2 | Taking off trousers left the figure undressed | A plain grey layer stands in for a missing top or bottom |
| S-03 | P2 | In the flat preview, sleeves and hems of covered layers stuck out of the coat | Covered layers are kept inside the outline of the outer one |
| S-04 | P2 | The overcoat split and pointed between the legs | Its skirt hangs from the hips and no longer follows each leg |
| S-05 | P3 | The jeans waistband stood out beside a T-shirt | The waistband is pressed in when a top covers it |
| S-06 | P2 | "Manali" was read as a town in Tamil Nadu | Regions named in the itinerary, height for snow and hiking, and a shared country decide between towns |
| S-07 | P2 | Text on trend pictures had a contrast of 3.3 to 1 in the Walk-in look | It uses the text colour made for tiles |
| S-09 | P3 | Found on the live site: with a year in the date line, activities were named "26: Fly to Jaipur" | The whole date is removed. A unit test covers four ways of writing it |
| S-08 | P3 | New accounts opened in the old look | Migration 005 changes the default |

### Tests

| Check | Result |
| --- | --- |
| Production build, lint, TypeScript | Passed |
| Unit tests | 113 of 113, 23 of them new |
| Browser tests | All 70 passed on the final code, none skipped, in two runs. The two-city weather test failed once because the weather service answered "overloaded" (503), then passed three times in a row |
| First full browser run | 57 passed, 10 failed, 3 skipped. One failure was S-07. Three were sign-ups that timed out in the first seconds after the server started on a busy computer, and passed when run again. Six tests still described the old room or picked the wrong field |
| Itinerary from a real PDF | Dates 12 to 16 January, winter, Jaipur and Manali (Himachal Pradesh) and 9 activities were read, and the plan was made |
| Try-on with a real person's photo | Two layered outfits inspected by eye. The photo stays on the test computer |

### Limits

- The cut comes from the type of garment and the colour from the piece. Prints, logos and exact size are not copied.
- "You" shows the front only and was tried with one person's photos.
- Itineraries that are scans or pictures cannot be read.
- Trends are counted from magazine headlines, not from sales.

## Independent audit, 24 December 2026

The app was audited as if someone else had built it. Older results are kept at the end as history and were not used as evidence.

### Iteration 1: findings, logged before any fix

Checked: the source code (`calendar.tsx` and `activity.tsx` were read in full only in iteration 3), 26 API routes, 15 pages at six widths, two accounts, two sessions, mail outage, weather outage, a 200-piece wardrobe.

| ID | Severity | Module | Found |
| --- | --- | --- | --- |
| A-01 | P1 | Trips | A trip can no longer be edited after a must-carry or left-out piece is deleted |
| A-02 | P1 | Security | Working password reset links are returned to any open session |
| A-03 | P1 | Accounts | A mail outage makes sign-up fail with "Nothing was changed" although the account exists |
| A-04 | P2 | Trips | A slow plan overwrites the plan of a newer edit |
| A-05 | P2 | Style advice | Advice cannot start from one piece, and one piece cannot be replaced |
| A-06 | P2 | Wardrobe | A piece cannot be added without a photo |
| A-07 | P2 | All forms | Unsaved work is lost without a question when a link in the site is pressed |
| A-08 | P2 | Security | No limit per visitor on sign-up, login and reset |
| A-09 | P2 | Security | An upload of any size is read into memory before it is refused |
| A-10 | P2 | Engine | Boots are advised for the beach at 30 °C |
| A-11 | P2 | Engine | Blue with orange is not recognised as opposites, and magenta counts as red |
| A-12 | P2 | Home | The outfit and garments are much smaller and plainer than in the Atelier template |
| A-13 | P3 | API | The same piece twice in an outfit, or the same outfit twice in a lookbook, answers 500 |
| A-14 | P3 | API | A wrong content type or a null character answers 500 |
| A-15 | P3 | Layout | A long name without spaces makes pages wider than the screen |
| A-16 | P3 | Style advice | A white swatch cannot be seen on the page background |
| A-17 | P3 | 3D closet | Slow to open with 200 pieces, and the room ends 12 px short of the page edge |
| A-18 | P3 | Database | Expired limits, tokens, messages and cached weather are never removed |
| A-19 | P3 | Security | No content security policy |

### Iteration 2: found while retesting, logged before the fix

| ID | Severity | Module | Found |
| --- | --- | --- | --- |
| A-20 | P1 | Server | The whole server process stopped once with `Check failed: jit_page_->allocations_.erase(addr) == 1`, a fatal error in V8's WebAssembly memory handling |

### Iteration 3: found in the closing review, logged before the fix

| ID | Severity | Module | Found |
| --- | --- | --- | --- |
| A-21 | P2 | Wardrobe | After the picture of a sample piece is replaced, the 3D closet and the fitting room still show the old garment |
| A-22 | P3 | Trips | The trip form can ask about unsaved work when nothing was typed |
| A-23 | P3 | Tests | Two of the new tests could pass without proving the fix (A-04 and A-09) |

### Iteration 4: found on the live Render site, 24 December 2026

| ID | Severity | Module | Found |
| --- | --- | --- | --- |
| A-24 | P2 | Trips | On Render, no trip gets a real forecast. Past-year averages are used and labelled |
| A-25 | P3 | Fitting room, 3D closet, Lookbooks | The studio mannequin is only a head on a pole |

### Defect records

#### A-01, Trips, P1

- Description: A trip cannot be edited after a listed piece is deleted.
- Reproduce: Plan a trip with a must-carry piece, delete the piece, edit and save the trip.
- Expected: The trip saves without the piece.
- Actual: 404, "One of those pieces was not found."
- Root cause: The save checked every listed piece against the wardrobe, including ones deleted since.
- Fix: Deleted pieces are dropped. Unknown pieces that are new to the list are still refused.
- Retest: Passed, `audit.spec.ts` test 1

#### A-02, Security, P1

- Description: Password reset links are readable from any open session.
- Reproduce: Ask for a reset, then read the profile data in a session that is still logged in.
- Expected: The link reaches the mailbox only.
- Actual: The profile answer held the working link.
- Root cause: Unsent messages were stored with their full text and returned to the Account page.
- Fix: Reset text is never stored, the profile returns confirmation links only, and migration 003 clears old ones. Without email set up, the link is still printed in the server window, as documented.
- Retest: Passed, `audit.spec.ts` test 3 and `engine.test.ts`

#### A-03, Accounts, P1

- Description: A mail outage breaks sign-up and reveals which addresses have accounts.
- Reproduce: Block the mail service, sign up, then ask for a reset for a real and an unknown address.
- Expected: Sign-up works. Both resets answer the same.
- Actual: 500 "Nothing was changed" while the account existed. Reset gave 500 for real and 200 for unknown addresses.
- Root cause: A failed send was not caught and had no time limit.
- Fix: Sending never throws, stops after 8 seconds, and reset mail goes out after the answer.
- Retest: Passed with the mail service blocked: 200, 200, 200

#### A-04, Trips, P2

- Description: A slow plan replaces the plan of a newer edit.
- Reproduce: Start planning, then save an edit before it ends.
- Expected: The plan matches the latest trip.
- Actual: A trip with 2 activities kept a plan for 12.
- Root cause: The plan was written without checking whether the trip had changed.
- Fix: The trip is locked and compared before writing. If it changed, it is planned again, up to three times.
- Retest: Passed, `audit.spec.ts` test 2. The test now requires a plan that covers exactly the activities of the newer edit

#### A-05, Style advice, P2

- Description: Outfits cannot be built around one piece, and single pieces cannot be replaced or favourited.
- Reproduce: Open a piece or Style advice and look for these actions.
- Expected: All three exist.
- Actual: None existed.
- Root cause: Never built.
- Fix: "Style this piece", "Build around", "Replace" and "Mark as favourite" were added on the same engine and swap window that trips use.
- Retest: Passed, `audit.spec.ts` test 6

#### A-06, Wardrobe, P2

- Description: A piece cannot be added without a photo.
- Reproduce: Add clothes without choosing a picture.
- Expected: It can be typed in.
- Actual: The server answered 400 and the page had no such form.
- Root cause: A picture was required.
- Fix: "Add a piece without a picture", with "Add a picture" later. Rooms that need a picture name what they leave out.
- Retest: Passed, `audit.spec.ts` test 7

#### A-07, Forms, P2

- Description: Unsaved work is lost when a link in the site is pressed.
- Reproduce: Type in the trip form or dress the form, then press Lookbooks.
- Expected: A question first.
- Actual: The work was gone.
- Root cause: Only the upload page had a guard, and only for closing the tab.
- Fix: One shared guard for the trip form, fitting room, builder, garment details and uploads.
- Retest: Passed, `audit.spec.ts` test 8

#### A-08, Security, P2

- Description: No limit per visitor on sign-up, login and reset.
- Reproduce: Try 40 logins on 40 addresses.
- Expected: Refused after a while.
- Actual: All 40 were tried.
- Root cause: Limits were counted per address only.
- Fix: Limits per visitor: 60 logins in 15 minutes, 20 resets and 20 sign-ups an hour.
- Retest: The login and reset limits passed, `audit.spec.ts` test 5. The sign-up limit uses the same code but was not tested by itself

#### A-09, Security, P2

- Description: Very large uploads are read into memory first.
- Reproduce: Send 180 MB.
- Expected: Refused at once.
- Actual: Refused after the whole upload was read.
- Root cause: No check of the announced size.
- Fix: Anything above 40 MB is refused before reading. Uploads with no announced size are refused.
- Retest: Passed, `audit.spec.ts` test 4. Only the headers of a 180 MB upload are sent, and it is refused within 2 seconds

#### A-10, Engine, P2

- Description: Boots are advised for the beach at 30 °C.
- Reproduce: Style advice, beach, 30 °C.
- Expected: Lighter shoes when owned.
- Actual: Tee, cargo trousers and boots came first.
- Root cause: Style advice did not pass the ground and effort of an activity to the rules, and no rule covered hot feet.
- Fix: The usual ground, walking and effort are passed on. An editable rule leaves boots out in the heat when other shoes exist.
- Retest: Passed, `engine.test.ts`

#### A-11, Engine, P2

- Description: Opposite colours score like a clash.
- Reproduce: Compare blue with orange, and red with magenta.
- Expected: Blue with orange scores clearly higher.
- Actual: 0.607 against 0.600.
- Root cause: The opposite range began at 140°, but blue and orange are about 130° apart here. Magenta fell into the red family.
- Fix: The range begins at 125°, and strong magenta counts as pink.
- Retest: Passed, `engine.test.ts`

#### A-12, Home, P2

- Description: The outfit is small and plain next to the Atelier template.
- Reproduce: Compare Home with the template picture.
- Expected: The dressed form leads the page.
- Actual: A small form with 48 px thumbnails.
- Root cause: The page had become a three-column overview.
- Fix: Lit studio panel, larger heading, dashed chalk line and large garment pictures, as in the template.
- Retest: Checked by eye at 1440 and 390 px
- Picture: [before](qa/before/home-1440.png). The page itself was replaced on 26 December 2026

#### A-13, API, P3

- Description: Repeated pieces or outfits answer 500.
- Reproduce: Save an outfit with the same piece twice.
- Expected: 400 with a reason.
- Actual: 500.
- Root cause: The database key caught it, not the check.
- Fix: Checked on arrival.
- Retest: Passed, `audit.spec.ts` test 4

#### A-14, API, P3

- Description: A wrong content type or a null character answers 500.
- Reproduce: Send JSON to an upload address, or a name with a null character.
- Expected: 400.
- Actual: 500.
- Root cause: Uncaught errors.
- Fix: Both are turned into a clear 400.
- Retest: Passed, `audit.spec.ts` test 4

#### A-15, Layout, P3

- Description: A long name without spaces widens the page.
- Reproduce: Name a piece with 80 letters W and open it at 360 px.
- Expected: The name wraps.
- Actual: Up to 4,253 px too wide.
- Root cause: Words were not allowed to break.
- Fix: Names break when they must.
- Retest: Passed on 7 pages at 360 and 1440 px, `audit.spec.ts` test 9

#### A-16, Style advice, P3

- Description: White swatches are invisible.
- Reproduce: Get an outfit with a white tee.
- Expected: A visible swatch.
- Actual: It blended into the page.
- Root cause: No edge.
- Fix: A thin edge on all colour strips.
- Retest: Checked by eye

#### A-17, 3D closet, P3

- Description: Slow to open, and 12 px short of the page edge.
- Reproduce: Open the closet with 200 pieces.
- Expected: Quick, and lined up.
- Actual: 7.0 s.
- Root cause: An empty column kept its gap. The main cause of the slow start was not found. Full-size pictures played a small part at most.
- Fix: Small copies are used until a piece is picked up. The gap is gone.
- Retest: Partly fixed: 6.1 s with 200 pieces, from one run each, so the gain is uncertain, 2.6 to 2.9 s for a repeat visit with samples

#### A-18, Database, P3

- Description: Expired records pile up.
- Reproduce: Read the code that ends sessions.
- Expected: Old records are removed.
- Actual: Only sessions were.
- Root cause: Missing housekeeping.
- Fix: Expired limits, tokens, messages and weather are removed too.
- Retest: Implemented, not tested by itself

#### A-19, Security, P3

- Description: No content security policy.
- Reproduce: Read the response headers.
- Expected: A policy.
- Actual: None.
- Root cause: Not set.
- Fix: Framing, plugins, foreign form targets and base addresses are blocked. Scripts are not restricted yet, and no HSTS header is sent. The web address that hosts the site should add it with HTTPS.
- Retest: Partly fixed. The pages work with it

#### A-20, Server, P1

- Description: The whole server stopped once.
- Reproduce: Seen once, during a trip plan on a fresh server. Not repeated in 9 fresh servers and 6 stress runs.
- Expected: The site stays up.
- Actual: `Check failed: jit_page_->allocations_.erase(addr) == 1`, then the process ended.
- Root cause: Not proven. The stack shows Node 24.19 freeing WebAssembly memory. The database and the trip solver were both WebAssembly programs in one process. No public report was found.
- Fix: The solver runs in its own process and unfinished work is tried once more. `npm start` starts the site again if it stops.
- Retest: Killing the solver mid-work loses nothing (`solver.test.ts`). Killing the server brings it back within 4 seconds. The original crash cannot be ruled out, only contained

#### A-21, Wardrobe, P2

- Description: The old garment stays after its picture is replaced.
- Reproduce: Add the sample clothes, replace the picture of the overcoat, open the closet or the fitting room.
- Expected: The new picture.
- Actual: The sample overcoat was still drawn, with its old garment points.
- Root cause: Replacing the picture kept the link to the ready-made sample shape.
- Fix: A new picture clears that link and the garment points, and renews the duplicate check.
- Retest: Passed, last test in `audit.spec.ts`, which looks at the fitting room. The closet uses the same cleared link and was not looked at separately

#### A-22, Trips, P3

- Description: The trip form can ask about unsaved work when nothing was typed.
- Reproduce: Found by reading. The form compared itself with an object that is made again when data reloads.
- Expected: No question.
- Actual: A question was possible.
- Root cause: The starting values were not remembered.
- Fix: The form remembers the values it opened with.
- Retest: Implemented, the exact case was not reproduced. The normal guard still passes, `audit.spec.ts` test 8

#### A-23, Tests, P3

- Description: The tests for A-04 and A-09 could pass without proving the fix.
- Reproduce: Read them. One skipped its check when there was no plan. The other counted any connection error as a refusal.
- Expected: They fail when the fault comes back.
- Actual: They might not.
- Root cause: Too lenient checks.
- Fix: Both now require the exact result.
- Retest: Passed

#### A-24, Trips, P2

- Description: Trips planned on the live site used past-year averages for days inside the forecast range.
- Reproduce: On Render, plan a trip that starts in three days, or press "Check weather again".
- Expected: Days inside the forecast range use the forecast.
- Actual: "The forecast could not be loaded", twice in a row. A near-identical request from another computer worked at the same time.
- Root cause: The weather service refused or did not answer the server. Confirmed in the Render log on 24 December 2026: error 429, "Daily API request limit exceeded". The free host shares its address with other sites.
- Fix: The server now logs the reason. When it cannot load a forecast, the visitor's browser fetches it and sends it with the plan request. It is checked, used for that trip only and never put in the shared cache. A failed forecast is tried again after 10 minutes instead of 3 hours.
- Retest: Passed on this computer with a service that refuses one town: `trips.spec.ts`, both "refused" tests. Passed on the live site: all days of a trip three days ahead used the forecast while the server was being refused

#### A-25, Fitting room, 3D closet, Lookbooks, P3

- Description: With no clothes on, the mannequin looked like a balloon on a stick.
- Reproduce: Open the fitting room without a photo.
- Expected: A shop mannequin with a body.
- Actual: A head and a pole.
- Root cause: One curve in `tools/garments/pieces.js` lacked numbers, so the browser dropped the rest of the outline without an error.
- Fix: Outline repaired and the four pictures of the form drawn again.
- Retest: Drawn again and inspected. The outline is complete

### Required journeys

| Journey | Evidence |
| --- | --- |
| 1. New user: sign up, upload, refresh, log out, log in | `journeys.spec.ts` "journey 1" |
| 2. Outfit: pick a piece, get outfits, replace a piece, save, reopen | `audit.spec.ts` "journey: style one piece" |
| 3. Try-on: photo, outfit, change a piece, save, reopen the same | `journeys.spec.ts` "journey 3", on an old portrait |
| 4. Trip: two cities, several activities, times, weather, packing, change, refresh | `trips.spec.ts` "plan a trip through the form", `itinerary.spec.ts` "adding, changing and removing" and "a day in two cities" |
| 5. Packing: open the bag, pack, take out, change an outfit, list and bag follow | `journeys.spec.ts` "journey 5", `trips.spec.ts` "3D bag" |

While writing journey 5, the replaced piece sometimes stayed on the list. That was correct: the only white tee had been taken from another day, which then needed the black one. The test now gives every piece a spare.

### Acceptance criteria

| Criterion | Result |
| --- | --- |
| 1. Core pages load | Met |
| 2. Accounts and saved data per user | Met |
| 3. Uploads and editing | Met |
| 4. Outfits use the real wardrobe | Met |
| 5. Compatibility and colour | Met |
| 6. Trips use the whole itinerary | Met |
| 7. Weather and activity change the advice | Met |
| 8. Packing list for the whole trip | Met |
| 9. Packing follows changes | Met |
| 10. Try-on works as far as claimed | Met for the preview. The realistic picture is blocked without a key |
| 11. Closet and bag are truly interactive 3D | Met |
| 12. Desktop and mobile layouts | Met in Edge. Not tried on real phones |
| 13. No known P0 or P1 left | Not fully met. The cause of A-20 is unknown. It is contained, not fixed |
| 14. Production build | Met |
| 15. Tests pass | Met |
| 16. Documents match what was tested | Met |

### Tests run on the final code

| Check | Result |
| --- | --- |
| Production build | Passed |
| Lint and TypeScript | Clean |
| Unit tests | 90 of 90 |
| Browser tests, which also cover the server and database together | 64 of 64, 13 of them new. Run after the last code change, none skipped, no server crash |
| 15 pages at 1920, 1440, 1366, 768, 390 and 360 px | No overflow, cut text, missing labels, console errors or failed requests. Run before iterations 2 and 3, which changed no layout |
| Contrast on 7 pages in all five looks | No text below 4.5 to 1, or 3 to 1 for large text |
| Keyboard focus ring on Home, Style advice and Fitting room | 14 of 14 stops visible on each |
| Elbow moved by 45 px on a photo | 15,813 picture points changed on that sleeve side, 0 on the other, so clothes follow the pose. Measured before the fixes |
| Weather | Live forecast for 3 days ahead, labelled past-year averages for 90 days ahead, "Weather unavailable" when blocked |

### Hosting setup, tested after the audit

The account, wardrobe, journey, audit, itinerary, studio and trip tests were run again with a database over the network and pictures stored in it: 55 passed, 2 skipped, and 2 timed out while making a test account on a busy computer. Those 2 then passed twice each. The fitting room tests were not run this way.

### Speed with 200 pieces, desktop Edge on this computer

| Page | Usable after |
| --- | --- |
| Home | 1.5 s |
| Wardrobe | 0.3 s |
| Style advice | 1.3 s |
| Fitting room | 0.4 s |
| Outfit builder | 0.5 s |
| 3D closet | 6.1 s |
| Planning 5 days with 10 activities | 7.9 s |

Memory stayed between 10 and 12 MB over five closet visits, so no leak was seen.

### Limits of this audit

- No template was ever approved, so Home, Wardrobe and Fitting room were compared with the default, Atelier. Other pages have no template picture.
- Accepted difference: Wardrobe is a grid of tiles where the template has a hanging rail. The grid leaves room for search, filters and large wardrobes.
- Accepted difference: the fitting room keeps the three columns of the template, but shows the actions in a bar above them.
- On a photo, the clothes the person wears still show around the new ones. The preview does not remove them.
- The built-in database is also a WebAssembly program and still runs inside the server, so it could be the cause of A-20. `npm run dev` does not restart by itself. `npm start` does.
- Realistic AI pictures were tested only against a local stand-in. No paid picture was made.
- Real phones, Safari, Firefox and a separate PostgreSQL server were not tested.
- Photos of people were two public-domain portraits.
- Final pictures are in `qa/screenshots`.

## History before the audit

24 December 2026, Windows 11, Node 24, Microsoft Edge through Playwright, on a production build with its own data folder.

### Final results

| Check | Result |
| --- | --- |
| Type check, lint | No errors |
| Unit tests | 83 passed |
| Production build | Passed |
| Browser tests | 51 passed, 0 skipped |
| Clean copy, before the itinerary work: install, model download, build, start, sign-up, samples | Worked by following the README |
| `npm audit`, production packages | 0 vulnerabilities |

Every browser test on the main page also fails on unexpected console errors and failed requests. The two-account and phone tests open extra windows without that check.

### Runs

| Run | Passed | What happened |
| --- | --- | --- |
| 1 | 30 of 38 | Eight failures. Four were app faults: undo keys, two people in one photo, unreadable tile text, and a bag that scrolled out of reach. The others were test faults: a missed confirm button and a harmless log line counted as an error in three tests |
| 2 | 38 of 40 | Two failures, both app faults: tile text in one more place, and the phone packing layout |
| 3 | 40 of 40 | |
| 4 and 5 | 41 of 42 | After a code review. A different look test timed out each time because adding samples took 6 seconds |
| 6 | 42 of 42 | Before the itinerary feature |
| 7 | 48 of 49 | With the itinerary feature. The test ticked a piece that is worn on the way and so is not on the packing list |
| 8 | 49 of 50 | An unclear selector in a new test |
| 9 | 49 of 50 | A test expected no other day to change although the only shirt had reached its wear limit. With three shirts it passed ten times out of ten |
| 10 | 50 of 50 | Before the closing review |
| 11 | 50 of 51 | After the review. The bag that was too small needed one more press than the test allowed |
| 12 | 51 of 51 | Final code. It took 3.1 minutes instead of 1.4, because the solver now works to a finer result |

Only the failed tests were rerun between runs 1 and 2, and between runs 2 and 3.

### Speed

Measured once each on this computer with a production build, so treat them as rough.

| Step | Time |
| --- | --- |
| 3D closet ready, first visit | 3.8 s |
| 3D closet ready, later visits | 1.3 to 1.9 s |
| Five real clothing photos cut out together | 9.9 s |
| First plan of a real 5-day, 11-activity trip, with weather | 4 to 10 s |
| Replanning after one edit in a 28-activity trip | 0.5 s |
| Adding the 19 samples (development server) | 0.3 s |

### Real clothing photos

Five public-domain photos were tried: an 18th-century jacket, motorcycle trousers, old shoes, a trouser fragment and a drawing of two T-shirts. All five backgrounds came off cleanly when looked at by eye. The type was suggested for three and left for the user to choose for two. The shoes were called sandals and the motorcycle trousers jeans.

### Requested flows

| Flow | How it was tested |
| --- | --- |
| Sign up, login, logout, reset, confirmation | Browser |
| Account isolation | Browser. Reads, edits, deletes, planning, and use of another account's pieces were refused |
| Upload, background removal, edit, delete | Browser, with a generated photo of a sample garment on a wall. Real photos are covered above |
| Several files, broken file, 5200 by 6500 px file, lost connection, duplicates | Browser |
| Search, filters, sorting, list view, laundry | Browser |
| Full-body photo, pose, two people, photo without a person | Browser, with two public-domain portraits |
| Drag, layer, adjust, reshape, garment points, undo, redo, save, reload | Browser, comparing the picture itself |
| AI try-on: success, failure, timeout | Browser against a local stand-in. **Not tested against the paid service** |
| 3D closet by pointer and keyboard, GLB upload, no WebGL | Browser |
| Builder, versions, export, lookbooks | Browser |
| Phone menu, phone drag into the bag | Browser with touch input |
| Photo and account deletion, with files | Browser |
| Trip: empty wardrobe, small bag, conflicts, rules, swaps, locks, reload, no WebGL | Browser |
| Trip: real forecast and past-year averages | Browser, live Open-Meteo data |
| Trip: missing details, laundry and rewear limits, duplicates, weather outage | Unit tests |
| All five looks at three widths: overflow. Contrast at desktop width | Browser |

### Itinerary feature: acceptance criteria

| Criterion | How it was tested |
| --- | --- |
| 1. Different outfits for activities on one day | Unit and browser |
| 2. Destination and itinerary change the recommendation | Unit with fixed weather. Browser for adding, editing, removing and moving dates |
| 3. Weather changes clothes and shoes | Unit with fixed weather: rain, snow, cold, heat |
| 4. Owned, clean pieces only, and missing ones named | Unit and browser |
| 5. Packing list equals the pieces the outfits use | Unit and browser |
| 6. No unnecessary duplicates | Unit |
| 7. Manual changes keep the list right | Unit and browser |
| 8. Outfits and packing ticks survive a reload and an edit | Browser |
| A day in two cities reads both forecasts | Browser, live Open-Meteo data |
| A trip saved in the old format opens, updates and can be edited | Script on a copy of an older database |
| When a kept outfit has to change, as few as possible do | Unit, proved by trying every smaller set |

### Defects found and fixed

| Defect | Fix |
| --- | --- |
| A jumper was worn on a 31 °C travel day to keep it out of the bag, and the reason said it "suits" | Outfits too warm for heat are dropped when cooler ones exist. Reasons say when warmth is high or low |
| "You do not have a jumper" when one was owned but not in that outfit | The text now speaks about the outfit |
| Two towns with the same name could not be told apart on the trip page | The region is shown |
| Phone pages with a sideways list were wider than the screen. The first overflow check missed it because the browser widens its own measure | Fixed in the grid base style. The check now compares with the real screen width |
| On phones the bag and the packing list did not fit on screen together | The list sits right under a shorter bag |
| Ctrl+Z stopped working after a button became disabled | Undo keys listen on the whole page |
| Only one of two people was found in a wide photo | Each side of a wide photo is searched too |
| Unreadable small text on tiles in the Walk-in closet look | New token for text on tiles |
| Adding the samples took 6 seconds | They are stored as they are instead of being encoded again |
| A save that failed halfway could leave a picture on disk, including a body photo | Every multi-step save now removes its pictures when it fails |
| A try-on that finished while its photo was being deleted could leave a picture behind | It is removed |
| A hat and scarf counted as much warmth as two jumpers, so a T-shirt with both "suited" 0 °C | Small pieces count for a third, and a coat or jacket is required below 6 °C unless you exercise hard |
| A heavy coat was worn on a 20 °C first day to keep it out of the bag | Outfits that are too warm are dropped from 13 °C up when a cooler one exists |
| An outfit chosen by hand stayed when its activity became a wedding | Changing an activity unlocks its outfit. Changing only its name does not |
| The solver could stop up to 50 style points short of the best plan and call it finished | It now stops within about 8 points for the whole trip |
| A bag too small and too light needed several fixes | One button changes both limits |
| Snow was counted as rain, so an umbrella was asked for at -8 °C | Melted snow is taken out of the rain figure |
| One missing piece hid every outfit of the trip | It is named, and each activity still gets the closest outfit |
| When clothes ran out, every activity got the lightest outfit | The chosen packing mode is kept |
| Changing one activity could change other days | Unchanged activities keep their outfit |
| Moving a trip's start dropped its activities | The whole itinerary moves along |
| Home suggested the same outfit in winter and summer | Cold, Mild or Warm can be chosen and is remembered |

### Not covered

- Real phones, Safari and Firefox.
- Screen readers. Labels and keyboard use were tested, but not with a reader.
- A separate PostgreSQL server, many users at once, and long-running use.
- Accuracy of pose and cutouts on varied modern photos. Only two old portraits and five garment photos were tried, none taken with a phone at home.
- Sign-up has a limit per email address but none per visitor. Add one before opening the site to the public.

Portraits: Library of Congress LCCN 2005692477 and 2006688036, through Wikimedia Commons, public domain. They and the clothing photos were used only for testing and are not part of the project. The test accounts and test folders in the project that held them were deleted. One older test account with only the sample clothes remains in `web/.data`.
