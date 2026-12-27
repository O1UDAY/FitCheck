# FitCheck

A free digital wardrobe that dresses you from the clothes you already own. Inside the app it is called FitCheck.

![Planner](qa/screenshots/planner-1440.png)

- **Planner:** an outfit for today and tomorrow that suits the weather and the occasion. Plan any day of the week or month, mark what you wore and keep a photo of it.
- **Personal wardrobe:** photograph clothes one by one or many at once, or paste shop links. The background is removed and the type and colours are filled in.
- **Dress me:** shuffle tops, bottoms, shoes and layers. Keep one piece and shuffle the rest.
- **Outfit builder:** lay pieces out on a canvas, side by side. Move, resize and turn them, or step through whole outfits from your clothes.
- **Packing:** upload an itinerary or describe a trip, and get an outfit for every activity and one small packing list.
- **Stats:** what you wear most, what each wear costs, what gathers dust and what your clothes do not cover.
- **Ideas for what to add:** pick clothes you own and see which kinds and colours of layers, tops, bottoms and shoes would go with them, and which few pieces would open the most new outfits. Every suggestion is shown as a full outfit on a canvas, with your own clothes and an example picture of the suggested kind.
- **Wishlist and moodboards:** save pieces from any shop, see how many outfits they make with your clothes, and collect ideas.
- **Friends:** invite a friend by link, look through each other's clothes and make outfits for each other.

- **Your taste:** a small model learns from what each person wears, plans, saves, puts together by hand in trips, wishes for and turns down. It orders outfits, trips and the pieces in Ideas. It can be reset in Account.
- **What people wear together:** colours, kinds of clothes and accessories that real people combine count a little too. People here can choose to add their own combinations, as numbers only.

Nothing needs a paid service. Suggestions start from fixed rules about colour, weather, occasion and wear. The taste model (`web/src/lib/style/taste.ts`) is a logistic regression that runs on this server for one account at a time, and it can move an outfit by at most 10 points, so the weather rules stay ahead. `web/rules/people.json` holds how often colours, kinds and accessories are worn together compared with chance, counted from the photo labels of [Fashionpedia](https://fashionpedia.github.io/home) (CC BY 4.0). No photo is in this project. It can move an outfit by at most 8 points. People who turn on sharing in Account are counted the same way, from 5 people on and only for pairs that at least 3 of them wear. The season's trends are a short hand-written list with sources in `web/src/lib/style/trends.ts`. It stops counting after its last day, so write a new one each season.

## Run it

```
cd web
npm ci
node scripts/setup-assets.mjs
npm run dev
```

Setup, tests, hosting, licences and limits are in [web/README.md](web/README.md). Test evidence is in [QA_REPORT.md](QA_REPORT.md).
